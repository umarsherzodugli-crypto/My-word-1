import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import {
  MAP_HALF,
  getFfaSpawnPoint,
  getPlayerSpawnPoint,
  getRandomCrateSpawns,
  getTeamSpawnPoint,
  getZombieSpawnPoints,
  groundHeightAt,
  resolveWorldObstacles,
  usesRandomCrates,
} from './src/shared/mapConstants.ts';
import {
  KNIFE_SKINS,
  MAX_PLAYER_ARMOR,
  MAX_PLAYER_HEALTH,
  OUTFITS,
  SKINS,
  SUPPLIES,
  WEAPONS,
  ZOMBIE_VARIANTS,
  rollZombieKind,
  type ClientToServerMessage,
  type KnifeSkinId,
  type MapId,
  type MpMode,
  type OutfitId,
  type RemotePlayerSnapshot,
  type ServerCrateSnapshot,
  type ServerToClientMessage,
  type ServerTraderSnapshot,
  type ServerZombieSnapshot,
  type SkinId,
  type TeamId,
  type WeaponId,
  type ZombieKind,
} from './src/shared/mpProtocol.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const TICK_HZ = 20;
const TICK_MS = 1000 / TICK_HZ;

const MAX_ZOMBIES = 5;
const ZOMBIE_MAX_HP = 100;
const ZOMBIE_ATTACK_DAMAGE = 30;
const ZOMBIE_SPAWN_INTERVAL = 5.5;
const ZOMBIE_ATTACK_RANGE = 1.85;
const ZOMBIE_ATTACK_COOLDOWN = 1.35;

const GRENADE_GRAVITY = 18.0;
const GRENADE_RADIUS = 0.11;
const GRENADE_FUSE = 1.9;
const GRENADE_BLAST_RADIUS = 6.5;
const GRENADE_ZOMBIE_DMG = 100;
const GRENADE_PLAYER_DMG = 45;

const TRADER_FIRST_DELAY = 7.0;
const TRADER_STAY_DURATION = 26.0;
const TRADER_AWAY_DURATION = 18.0;

const PLAYER_COLORS = [
  '#10b981',
  '#3b82f6',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#06b6d4',
  '#f97316',
  '#84cc16',
];

interface ServerPlayer {
  id: string;
  slotIdx: number;
  ws: WebSocket;
  name: string;
  color: string;
  team: TeamId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  weaponId: WeaponId;
  skinId: SkinId;
  outfitId: OutfitId;
  knifeSkinId: KnifeSkinId;
  unlockedWeapons: WeaponId[];
  unlockedSkins: SkinId[];
  unlockedOutfits: OutfitId[];
  unlockedKnifeSkins: KnifeSkinId[];
  hp: number;
  armor: number;
  burnTimer: number;
  burnDps: number;
  burnTickAccum: number;
  burnAttackerId?: string;
  alive: boolean;
  coins: number;
  kills: number;
}

interface ServerZombie {
  id: number;
  kind: ZombieKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  active: boolean;
  dying: boolean;
  deathTimer: number;
  attackCooldown: number;
  attackAnim: number;
  hitFlashTimer: number;
  burnTimer: number;
  burnDps: number;
  burnAttackerId?: string;
  vx: number;
  vz: number;
}

interface ServerGrenade {
  ownerId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuse: number;
}

interface ServerCrate {
  id: number;
  x: number;
  y: number;
  z: number;
  active: boolean;
  respawnTimer: number;
  spawnIndex: number;
}

interface RoomState {
  key: string;
  id: string;
  mapId: MapId;
  mpMode: MpMode;
  players: Map<string, ServerPlayer>;
  zombies: ServerZombie[];
  grenades: ServerGrenade[];
  crates: ServerCrate[];
  zombieSpawnTimer: number;
  nextSpawnIdx: number;
  traderPresent: boolean;
  traderTimer: number;
  nextColorIdx: number;
  playerCounter: number;
}

const rooms = new Map<string, RoomState>();

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function pickRandomFreeCrateSpawn(
  crates: ServerCrate[],
  spawnPool: Array<[number, number]>,
  avoidIdx: number,
): number {
  const used = new Set(crates.filter((c) => c.active && c.spawnIndex >= 0).map((c) => c.spawnIndex));
  const candidates: number[] = [];
  for (let i = 0; i < spawnPool.length; i++) {
    if (!used.has(i) && i !== avoidIdx) candidates.push(i);
  }
  if (candidates.length === 0) {
    for (let i = 0; i < spawnPool.length; i++) {
      if (!used.has(i)) candidates.push(i);
    }
  }
  if (candidates.length === 0) return 0;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function getOrCreateRoom(roomId: string, mapId: MapId, mpMode: MpMode): RoomState {
  const key = `${mapId}:${mpMode}:${roomId}`;
  let room = rooms.get(key);
  if (room) return room;

  const zombies: ServerZombie[] = [];
  if (mpMode === 'zombies') {
    for (let i = 0; i < MAX_ZOMBIES; i++) {
      zombies.push({
        id: i,
        kind: 'normal',
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        hp: ZOMBIE_MAX_HP,
        maxHp: ZOMBIE_MAX_HP,
        active: false,
        dying: false,
        deathTimer: 0,
        attackCooldown: 0,
        attackAnim: 0,
        hitFlashTimer: 0,
        burnTimer: 0,
        burnDps: 0,
        burnAttackerId: undefined,
        vx: 0,
        vz: 0,
      });
    }
  }

  const spawnPool = getRandomCrateSpawns(mapId);
  const crateCount = usesRandomCrates(mapId) ? 3 : 1;
  const crates: ServerCrate[] = [];
  for (let i = 0; i < crateCount; i++) {
    const idx = usesRandomCrates(mapId)
      ? pickRandomFreeCrateSpawn(crates, spawnPool, -1)
      : 0;
    const [cx, cz] = spawnPool[idx % spawnPool.length];
    crates.push({
      id: i,
      x: cx,
      y: groundHeightAt(cx, cz, mapId),
      z: cz,
      active: true,
      respawnTimer: 0,
      spawnIndex: idx,
    });
  }

  room = {
    key,
    id: roomId,
    mapId,
    mpMode,
    players: new Map(),
    zombies,
    grenades: [],
    crates,
    zombieSpawnTimer: ZOMBIE_SPAWN_INTERVAL - 2.0,
    nextSpawnIdx: 0,
    traderPresent: false,
    traderTimer: TRADER_FIRST_DELAY,
    nextColorIdx: 0,
    playerCounter: 1,
  };
  rooms.set(key, room);
  return room;
}

function sendJson(ws: WebSocket, msg: ServerToClientMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastRoom(
  room: RoomState,
  msg: ServerToClientMessage,
  excludePlayerId?: string,
) {
  const raw = JSON.stringify(msg);
  for (const [id, p] of room.players) {
    if (excludePlayerId && id === excludePlayerId) continue;
    if (p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(raw);
    }
  }
}

function serializePlayers(room: RoomState): RemotePlayerSnapshot[] {
  const list: RemotePlayerSnapshot[] = [];
  for (const p of room.players.values()) {
    list.push({
      id: p.id,
      name: p.name,
      color: p.color,
      team: p.team,
      x: Number(p.x.toFixed(3)),
      y: Number(p.y.toFixed(3)),
      z: Number(p.z.toFixed(3)),
      yaw: Number(p.yaw.toFixed(3)),
      pitch: Number(p.pitch.toFixed(3)),
      weaponId: p.weaponId,
      skinId: p.skinId,
      outfitId: p.outfitId,
      knifeSkinId: p.knifeSkinId,
      hp: p.hp,
      armor: p.armor,
      burning: p.burnTimer > 0,
      alive: p.alive,
      kills: p.kills,
    });
  }
  return list;
}

function serializeZombies(room: RoomState): ServerZombieSnapshot[] {
  if (room.mpMode !== 'zombies') return [];
  return room.zombies.map((z) => ({
    id: z.id,
    kind: z.kind,
    x: Number(z.x.toFixed(3)),
    y: Number(z.y.toFixed(3)),
    z: Number(z.z.toFixed(3)),
    yaw: Number(z.yaw.toFixed(3)),
    hp: Math.max(0, Math.round(z.hp)),
    maxHp: z.maxHp,
    active: z.active,
    dying: z.dying,
    attackAnim: Number(z.attackAnim.toFixed(2)),
    hitFlash: z.hitFlashTimer > 0,
    burning: z.burnTimer > 0,
  }));
}

function serializeTrader(room: RoomState): ServerTraderSnapshot {
  return {
    present: room.traderPresent,
    timeRemaining: Math.max(0, Math.ceil(room.traderTimer)),
  };
}

function serializeCrates(room: RoomState): ServerCrateSnapshot[] {
  return room.crates.map((c) => ({
    id: c.id,
    x: Number(c.x.toFixed(2)),
    y: Number(c.y.toFixed(2)),
    z: Number(c.z.toFixed(2)),
    active: c.active,
  }));
}

function sendEconomySync(player: ServerPlayer) {
  sendJson(player.ws, {
    type: 'economy_sync',
    coins: player.coins,
    kills: player.kills,
    hp: player.hp,
    armor: player.armor,
    unlockedWeapons: player.unlockedWeapons,
    equippedWeapon: player.weaponId,
    unlockedSkins: player.unlockedSkins,
    equippedSkin: player.skinId,
    unlockedOutfits: player.unlockedOutfits,
    equippedOutfit: player.outfitId,
    unlockedKnifeSkins: player.unlockedKnifeSkins,
    equippedKnifeSkin: player.knifeSkinId,
  });
}

function pushZombiesAwayFromSpawn(room: RoomState) {
  const sp = getPlayerSpawnPoint(room.mapId);
  for (const z of room.zombies) {
    if (!z.active || z.dying) continue;
    const dx = z.x - sp.x;
    const dz = z.z - sp.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 8.0) {
      const len = Math.max(0.01, dist);
      let nx = clamp(sp.x + (dx / len) * 9.5, -MAP_HALF + 1, MAP_HALF - 1);
      let nz = clamp(sp.z + (dz / len) * 9.5, -MAP_HALF + 1, MAP_HALF - 1);
      [nx, nz] = resolveWorldObstacles(nx, nz, room.mapId);
      z.x = nx;
      z.z = nz;
      z.y = groundHeightAt(nx, nz, room.mapId);
    }
  }
}

function resolveModeSpawnPoint(
  room: RoomState,
  team: TeamId,
  slotIdx: number,
): { x: number; z: number; yaw: number } {
  let raw: { x: number; z: number; yaw: number };
  if (room.mpMode === '5v5') {
    raw = getTeamSpawnPoint(room.mapId, team, slotIdx);
  } else if (room.mpMode === 'ffa') {
    raw = getFfaSpawnPoint(room.mapId, slotIdx);
  } else {
    const base = getPlayerSpawnPoint(room.mapId);
    const offsetX = ((slotIdx % 4) - 1.5) * 1.1;
    raw = { x: base.x + offsetX, z: base.z, yaw: base.yaw };
  }
  const [rx, rz] = resolveWorldObstacles(raw.x, raw.z, room.mapId);
  return { x: rx, z: rz, yaw: raw.yaw };
}

function damagePlayer(
  room: RoomState,
  target: ServerPlayer,
  amount: number,
  attackerId?: string,
): boolean {
  if (amount <= 0) return false;
  const absorbed = Math.min(target.armor, amount);
  target.armor = Math.max(0, target.armor - absorbed);
  const remaining = amount - absorbed;
  target.hp = Math.max(0, target.hp - remaining);
  let respawned = false;
  let respawnYaw = target.yaw;
  if (target.hp <= 0) {
    respawned = true;
    const sp = resolveModeSpawnPoint(room, target.team, target.slotIdx + Math.floor(Math.random() * 6));
    target.hp = MAX_PLAYER_HEALTH;
    target.armor = 0;
    target.burnTimer = 0;
    target.burnDps = 0;
    target.burnTickAccum = 0;
    target.burnAttackerId = undefined;
    target.x = sp.x;
    target.z = sp.z;
    target.y = groundHeightAt(target.x, target.z, room.mapId) + 1.68;
    respawnYaw = sp.yaw;
    if (room.mpMode === 'zombies') {
      pushZombiesAwayFromSpawn(room);
    }

    if (attackerId && attackerId !== target.id) {
      const killer = room.players.get(attackerId);
      if (killer) {
        killer.coins += 5;
        killer.kills += 1;
        sendEconomySync(killer);
        broadcastRoom(room, {
          type: 'player_killed',
          victimId: target.id,
          victimName: target.name,
          killerId: killer.id,
          killerName: killer.name,
        });
      }
    }
  }
  broadcastRoom(room, {
    type: 'player_damaged',
    playerId: target.id,
    hp: target.hp,
    armor: target.armor,
    respawned,
    x: target.x,
    y: target.y,
    z: target.z,
    yaw: respawned ? respawnYaw : undefined,
  });
  return respawned;
}

function killZombie(room: RoomState, z: ServerZombie, killerId?: string) {
  if (!z.active || z.dying) return;
  z.hp = 0;
  z.dying = true;
  z.deathTimer = 0;
  z.burnTimer = 0;
  z.burnDps = 0;
  z.burnAttackerId = undefined;

  if (killerId) {
    const killer = room.players.get(killerId);
    if (killer) {
      killer.coins += 5;
      killer.kills += 1;
      sendEconomySync(killer);
      broadcastRoom(room, {
        type: 'zombie_killed',
        zombieId: z.id,
        killerId: killer.id,
        killerName: killer.name,
      });
    }
  }
}

function trySpawnZombie(room: RoomState) {
  const slot = room.zombies.find((z) => !z.active && !z.dying);
  if (!slot) return;

  const spawnPoints = getZombieSpawnPoints(room.mapId);
  let chosenX = spawnPoints[0][0];
  let chosenZ = spawnPoints[0][1];

  for (let attempt = 0; attempt < spawnPoints.length; attempt++) {
    const idx = (room.nextSpawnIdx + attempt) % spawnPoints.length;
    const [sx, sz] = spawnPoints[idx];
    let minPlayerDist = Infinity;
    for (const p of room.players.values()) {
      const d = Math.hypot(sx - p.x, sz - p.z);
      if (d < minPlayerDist) minPlayerDist = d;
    }
    if (minPlayerDist > 7.5) {
      chosenX = sx;
      chosenZ = sz;
      room.nextSpawnIdx = (idx + 1) % spawnPoints.length;
      break;
    }
  }

  const kind = rollZombieKind();
  const spec = ZOMBIE_VARIANTS[kind];
  slot.kind = kind;
  slot.active = true;
  slot.dying = false;
  slot.deathTimer = 0;
  slot.maxHp = spec.maxHp;
  slot.hp = spec.maxHp;
  slot.attackCooldown = 0.6;
  slot.attackAnim = 0;
  slot.hitFlashTimer = 0;
  slot.burnTimer = 0;
  slot.burnDps = 0;
  slot.burnAttackerId = undefined;
  slot.vx = 0;
  slot.vz = 0;
  slot.x = chosenX;
  slot.z = chosenZ;
  slot.y = groundHeightAt(chosenX, chosenZ, room.mapId);
}

function stepRoom(room: RoomState, dt: number) {
  if (room.players.size === 0) return;

  // 1. Traveling weapon trader timer
  room.traderTimer -= dt;
  if (room.traderTimer <= 0) {
    room.traderPresent = !room.traderPresent;
    room.traderTimer = room.traderPresent
      ? TRADER_STAY_DURATION
      : TRADER_AWAY_DURATION;
  }

  // 1b. Random ammo crates respawn timer
  if (usesRandomCrates(room.mapId)) {
    const spawnPool = getRandomCrateSpawns(room.mapId);
    for (const c of room.crates) {
      if (!c.active) {
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) {
          const nextIdx = pickRandomFreeCrateSpawn(room.crates, spawnPool, c.spawnIndex);
          const [cx, cz] = spawnPool[nextIdx % spawnPool.length];
          c.spawnIndex = nextIdx;
          c.x = cx;
          c.z = cz;
          c.y = groundHeightAt(cx, cz, room.mapId);
          c.active = true;
        }
      }
    }
  }

  // 2. Zombie spawning (ONLY in zombies mode)
  if (room.mpMode === 'zombies') {
    room.zombieSpawnTimer += dt;
    if (room.zombieSpawnTimer >= ZOMBIE_SPAWN_INTERVAL) {
      room.zombieSpawnTimer = 0;
      trySpawnZombie(room);
    }
  }

  // 3. Grenade physics & authoritative blast resolution
  for (let i = room.grenades.length - 1; i >= 0; i--) {
    const g = room.grenades[i];
    g.fuse -= dt;
    g.vy -= GRENADE_GRAVITY * dt;
    let nx = clamp(g.x + g.vx * dt, -MAP_HALF + 0.5, MAP_HALF - 0.5);
    let nz = clamp(g.z + g.vz * dt, -MAP_HALF + 0.5, MAP_HALF - 0.5);
    let ny = g.y + g.vy * dt;

    [nx, nz] = resolveWorldObstacles(nx, nz, room.mapId);

    const floorY = groundHeightAt(nx, nz, room.mapId) + GRENADE_RADIUS;
    if (ny <= floorY) {
      ny = floorY;
      if (Math.abs(g.vy) > 1.4) {
        g.vy = -g.vy * 0.42;
      } else {
        g.vy = 0;
      }
      g.vx *= 0.72;
      g.vz *= 0.72;
    }

    g.x = nx;
    g.y = ny;
    g.z = nz;

    if (g.fuse <= 0) {
      // Blast zombies (only in zombies mode)
      if (room.mpMode === 'zombies') {
        for (const z of room.zombies) {
          if (!z.active || z.dying) continue;
          const dist = Math.hypot(z.x - g.x, z.y + 0.9 - g.y, z.z - g.z);
          if (dist <= GRENADE_BLAST_RADIUS) {
            const falloff = 1 - dist / GRENADE_BLAST_RADIUS;
            const dmg = Math.round(GRENADE_ZOMBIE_DMG * (0.45 + 0.55 * falloff));
            z.hp -= dmg;
            z.hitFlashTimer = 0.14;
            const len = Math.max(0.01, Math.hypot(z.x - g.x, z.z - g.z));
            z.vx += ((z.x - g.x) / len) * 6;
            z.vz += ((z.z - g.z) / len) * 6;
            if (z.hp <= 0) {
              killZombie(room, z, g.ownerId);
            }
          }
        }
      }
      // Blast players (prevent friendly fire on teammates in 5v5)
      const thrower = room.players.get(g.ownerId);
      for (const p of room.players.values()) {
        if (
          room.mpMode === '5v5' &&
          thrower &&
          p.id !== thrower.id &&
          p.team === thrower.team
        ) {
          continue;
        }
        const dist = Math.hypot(p.x - g.x, p.y - 0.8 - g.y, p.z - g.z);
        if (dist <= GRENADE_BLAST_RADIUS) {
          const falloff = 1 - dist / GRENADE_BLAST_RADIUS;
          const dmg = Math.round(GRENADE_PLAYER_DMG * falloff);
          if (dmg >= 3) {
            damagePlayer(room, p, dmg, g.ownerId);
          }
        }
      }
      room.grenades.splice(i, 1);
    }
  }

  // 4. Zombies AI & combat (ONLY in zombies mode)
  if (room.mpMode === 'zombies') {
    const playerList = Array.from(room.players.values());
    for (let i = 0; i < room.zombies.length; i++) {
      const z = room.zombies[i];
      if (!z.active) continue;

      if (z.hitFlashTimer > 0) z.hitFlashTimer = Math.max(0, z.hitFlashTimer - dt);

      if (z.dying) {
        z.deathTimer += dt;
        if (z.deathTimer >= 0.55) {
          z.active = false;
          z.dying = false;
        }
        continue;
      }

      if (z.burnTimer > 0) {
        z.burnTimer = Math.max(0, z.burnTimer - dt);
        z.hp -= z.burnDps * dt;
        if (z.hp <= 0) {
          killZombie(room, z, z.burnAttackerId);
          continue;
        }
        if (z.burnTimer <= 0) {
          z.burnDps = 0;
          z.burnAttackerId = undefined;
        }
      }

      if (z.attackCooldown > 0) z.attackCooldown -= dt;
      if (z.attackAnim > 0) z.attackAnim = Math.max(0, z.attackAnim - dt * 3.5);

      // Find nearest player
      let target: ServerPlayer | null = null;
      let bestDist = Infinity;
      for (const p of playerList) {
        const d = Math.hypot(p.x - z.x, p.z - z.z);
        if (d < bestDist) {
          bestDist = d;
          target = p;
        }
      }
      if (!target) continue;

      const toX = target.x - z.x;
      const toZ = target.z - z.z;
      const dist = Math.hypot(toX, toZ);
      const dirX = dist > 0.01 ? toX / dist : 0;
      const dirZ = dist > 0.01 ? toZ / dist : 0;
      if (dist > 0.01) {
        z.yaw = Math.atan2(dirX, dirZ);
      }

      // Separation between zombies
      let sepX = 0;
      let sepZ = 0;
      for (let j = 0; j < room.zombies.length; j++) {
        if (i === j || !room.zombies[j].active || room.zombies[j].dying) continue;
        const dx = z.x - room.zombies[j].x;
        const dz = z.z - room.zombies[j].z;
        const d2 = dx * dx + dz * dz;
        if (d2 > 0.0001 && d2 < 1.8) {
          const d = Math.sqrt(d2);
          const push = (1.35 - d) * 2.5;
          sepX += (dx / d) * push;
          sepZ += (dz / d) * push;
        }
      }

      // Damping knockback
      const dampFactor = Math.exp(-8 * dt);
      z.vx *= dampFactor;
      z.vz *= dampFactor;

      const speed = ZOMBIE_VARIANTS[z.kind].speed;
      if (dist > ZOMBIE_ATTACK_RANGE * 0.85) {
        let nx = clamp(
          z.x + (dirX * speed + sepX + z.vx) * dt,
          -MAP_HALF + 0.9,
          MAP_HALF - 0.9,
        );
        let nz = clamp(
          z.z + (dirZ * speed + sepZ + z.vz) * dt,
          -MAP_HALF + 0.9,
          MAP_HALF - 0.9,
        );
        [nx, nz] = resolveWorldObstacles(nx, nz, room.mapId);
        z.x = nx;
        z.z = nz;
        z.y = groundHeightAt(nx, nz, room.mapId);
      }

      if (dist <= ZOMBIE_ATTACK_RANGE && z.attackCooldown <= 0) {
        z.attackCooldown = ZOMBIE_ATTACK_COOLDOWN;
        z.attackAnim = 1.0;
        damagePlayer(room, target, ZOMBIE_ATTACK_DAMAGE);
      }
    }
  }

  // 4b. Burning DoT on players (10 dmg/sec from flamethrower)
  for (const p of room.players.values()) {
    if (p.burnTimer > 0) {
      p.burnTimer = Math.max(0, p.burnTimer - dt);
      p.burnTickAccum += dt;
      if (p.burnTickAccum >= 1.0) {
        p.burnTickAccum -= 1.0;
        damagePlayer(room, p, p.burnDps, p.burnAttackerId);
      }
      if (p.burnTimer <= 0) {
        p.burnDps = 0;
        p.burnTickAccum = 0;
        p.burnAttackerId = undefined;
      }
    }
  }

  // 5. Broadcast authoritative 20Hz snapshot
  broadcastRoom(room, {
    type: 'world_state',
    players: serializePlayers(room),
    zombies: serializeZombies(room),
    trader: serializeTrader(room),
    crates: serializeCrates(room),
  });
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  app.get('/api/health', (_req, res) => {
    let totalPlayers = 0;
    for (const r of rooms.values()) totalPlayers += r.players.size;
    res.json({ ok: true, rooms: rooms.size, players: totalPlayers });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.on('upgrade', (req, socket, head) => {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (reqUrl.pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
  });

  wss.on('connection', (ws) => {
    let currentRoom: RoomState | null = null;
    let currentPlayer: ServerPlayer | null = null;

    ws.on('message', (raw) => {
      let msg: ClientToServerMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientToServerMessage;
      } catch {
        return;
      }

      if (msg.type === 'join') {
        if (currentPlayer) return; // idempotent guard against duplicate join
        const roomId = (msg.roomId || 'arena-1').trim().slice(0, 24) || 'arena-1';
        const mapId: MapId =
          msg.mapId === 'mirage'
            ? 'mirage'
            : msg.mapId === 'minecraft'
              ? 'minecraft'
              : msg.mapId === 'school'
                ? 'school'
                : 'hills';
        const mpMode: MpMode =
          msg.mpMode === 'ffa'
            ? 'ffa'
            : msg.mpMode === '5v5'
              ? '5v5'
              : 'zombies';
        const room = getOrCreateRoom(roomId, mapId, mpMode);

        let team: TeamId = 'none';
        let color = PLAYER_COLORS[room.nextColorIdx % PLAYER_COLORS.length];
        if (mpMode === '5v5') {
          let alphaCount = 0;
          let bravoCount = 0;
          for (const existing of room.players.values()) {
            if (existing.team === 'alpha') alphaCount++;
            else if (existing.team === 'bravo') bravoCount++;
          }
          if (alphaCount >= 5 && bravoCount >= 5) {
            sendJson(ws, {
              type: 'room_full',
              message: 'Комната 5 на 5 заполнена (максимум 10 игроков)',
            });
            return;
          }
          team = alphaCount <= bravoCount ? 'alpha' : 'bravo';
          color = team === 'alpha' ? '#2563eb' : '#dc2626';
        } else {
          room.nextColorIdx++;
        }

        currentRoom = room;
        const playerIdx = room.playerCounter++;
        const playerId = `p_${Date.now().toString(36)}_${playerIdx}`;
        const cleanName = (msg.name || '').trim().slice(0, 18) || `Боец-${playerIdx}`;
        const sp = resolveModeSpawnPoint(room, team, playerIdx);

        const player: ServerPlayer = {
          id: playerId,
          slotIdx: playerIdx,
          ws,
          name: cleanName,
          color,
          team,
          x: sp.x,
          y: groundHeightAt(sp.x, sp.z, room.mapId) + 1.68,
          z: sp.z,
          yaw: sp.yaw,
          pitch: -0.04,
          weaponId: 'pistol',
          skinId: 'standard',
          outfitId: 'recruit',
          knifeSkinId: 'classic',
          unlockedWeapons: ['pistol', 'knife'],
          unlockedSkins: ['standard'],
          unlockedOutfits: ['recruit'],
          unlockedKnifeSkins: ['classic'],
          hp: MAX_PLAYER_HEALTH,
          armor: 0,
          burnTimer: 0,
          burnDps: 0,
          burnTickAccum: 0,
          alive: true,
          coins: 0,
          kills: 0,
        };
        currentPlayer = player;
        room.players.set(playerId, player);

        sendJson(ws, {
          type: 'welcome',
          playerId,
          roomId: room.id,
          mapId: room.mapId,
          mpMode: room.mpMode,
          team: player.team,
          name: player.name,
          color: player.color,
          hp: player.hp,
          armor: player.armor,
          coins: player.coins,
          kills: player.kills,
          unlockedWeapons: player.unlockedWeapons,
          equippedWeapon: player.weaponId,
          unlockedSkins: player.unlockedSkins,
          equippedSkin: player.skinId,
          unlockedOutfits: player.unlockedOutfits,
          equippedOutfit: player.outfitId,
          unlockedKnifeSkins: player.unlockedKnifeSkins,
          equippedKnifeSkin: player.knifeSkinId,
          players: serializePlayers(room),
          zombies: serializeZombies(room),
          trader: serializeTrader(room),
          crates: serializeCrates(room),
        });
        return;
      }

      if (!currentRoom || !currentPlayer) return;

      switch (msg.type) {
        case 'state': {
          currentPlayer.x = clamp(msg.x, -MAP_HALF + 0.5, MAP_HALF - 0.5);
          currentPlayer.y = clamp(msg.y, -2, 20);
          currentPlayer.z = clamp(msg.z, -MAP_HALF + 0.5, MAP_HALF - 0.5);
          currentPlayer.yaw = msg.yaw;
          currentPlayer.pitch = msg.pitch;
          if (currentPlayer.unlockedWeapons.includes(msg.weaponId)) {
            currentPlayer.weaponId = msg.weaponId;
          }
          if (currentPlayer.unlockedSkins.includes(msg.skinId)) {
            currentPlayer.skinId = msg.skinId;
          }
          if (currentPlayer.unlockedOutfits.includes(msg.outfitId)) {
            currentPlayer.outfitId = msg.outfitId;
          }
          if (currentPlayer.unlockedKnifeSkins.includes(msg.knifeSkinId)) {
            currentPlayer.knifeSkinId = msg.knifeSkinId;
          }
          break;
        }

        case 'shoot': {
          broadcastRoom(
            currentRoom,
            {
              type: 'fx_shot',
              playerId: currentPlayer.id,
              ox: msg.ox,
              oy: msg.oy,
              oz: msg.oz,
              tx: msg.tx,
              ty: msg.ty,
              tz: msg.tz,
              hitWorld: msg.hitWorld,
              hitFlesh: msg.hitFlesh,
              weaponId: msg.weaponId,
            },
            currentPlayer.id,
          );
          break;
        }

        case 'hit_zombie': {
          if (currentRoom.mpMode !== 'zombies') break;
          const z = currentRoom.zombies.find((slot) => slot.id === msg.zombieId);
          if (!z || !z.active || z.dying) break;
          const weapon = WEAPONS[currentPlayer.weaponId] || WEAPONS.pistol;
          if (weapon.isMelee && Math.hypot(z.x - currentPlayer.x, z.z - currentPlayer.z) > 4.2) {
            break;
          }
          const dmg = msg.isHead ? weapon.headDamage : weapon.bodyDamage;
          z.hp -= dmg;
          z.hitFlashTimer = 0.14;
          const dx = z.x - currentPlayer.x;
          const dz = z.z - currentPlayer.z;
          const len = Math.max(0.01, Math.hypot(dx, dz));
          z.vx += (dx / len) * 3.8;
          z.vz += (dz / len) * 3.8;
          if (z.hp <= 0) {
            killZombie(currentRoom, z, currentPlayer.id);
          } else if (weapon.burnDps && weapon.burnDuration) {
            z.burnTimer = weapon.burnDuration;
            z.burnDps = weapon.burnDps;
            z.burnAttackerId = currentPlayer.id;
          }
          break;
        }

        case 'hit_player': {
          if (currentRoom.mpMode === 'zombies') break;
          const target = currentRoom.players.get(msg.targetPlayerId);
          if (!target || target.id === currentPlayer.id || !target.alive) break;
          if (currentRoom.mpMode === '5v5' && target.team === currentPlayer.team) break;
          const weapon = WEAPONS[currentPlayer.weaponId] || WEAPONS.pistol;
          if (weapon.isMelee && Math.hypot(target.x - currentPlayer.x, target.z - currentPlayer.z) > 4.2) {
            break;
          }
          const dmg = msg.isHead ? weapon.headDamage : weapon.bodyDamage;
          const respawned = damagePlayer(currentRoom, target, dmg, currentPlayer.id);
          if (!respawned && weapon.burnDps && weapon.burnDuration) {
            target.burnTimer = weapon.burnDuration;
            target.burnDps = weapon.burnDps;
            target.burnAttackerId = currentPlayer.id;
          }
          break;
        }

        case 'throw_grenade': {
          const len = Math.max(0.001, Math.hypot(msg.dx, msg.dy, msg.dz));
          const ndx = msg.dx / len;
          const ndy = msg.dy / len;
          const ndz = msg.dz / len;
          currentRoom.grenades.push({
            ownerId: currentPlayer.id,
            x: msg.ox,
            y: msg.oy,
            z: msg.oz,
            vx: ndx * 16.5,
            vy: ndy * 16.5 + 4.4,
            vz: ndz * 16.5,
            fuse: GRENADE_FUSE,
          });
          broadcastRoom(
            currentRoom,
            {
              type: 'fx_grenade',
              playerId: currentPlayer.id,
              ox: msg.ox,
              oy: msg.oy,
              oz: msg.oz,
              dx: ndx,
              dy: ndy,
              dz: ndz,
            },
            currentPlayer.id,
          );
          break;
        }

        case 'use_crate': {
          if (usesRandomCrates(currentRoom.mapId)) {
            const crate = currentRoom.crates.find((c) => c.id === msg.crateId);
            if (crate && crate.active) {
              const dist = Math.hypot(currentPlayer.x - crate.x, currentPlayer.z - crate.z);
              if (dist <= 4.5) {
                crate.active = false;
                crate.respawnTimer = 4.0;
              }
            }
          }
          break;
        }

        case 'buy_weapon': {
          const wId = msg.weaponId;
          if (currentPlayer.unlockedWeapons.includes(wId)) {
            currentPlayer.weaponId = wId;
            sendEconomySync(currentPlayer);
            break;
          }
          const spec = WEAPONS[wId];
          if (spec && currentPlayer.coins >= spec.price) {
            currentPlayer.coins -= spec.price;
            currentPlayer.unlockedWeapons.push(wId);
            currentPlayer.weaponId = wId;
            sendEconomySync(currentPlayer);
          }
          break;
        }

        case 'buy_supply': {
          const spec = SUPPLIES[msg.supplyId];
          if (!spec || currentPlayer.coins < spec.price) break;
          if (msg.supplyId === 'helmet' || msg.supplyId === 'vest') {
            if (currentPlayer.armor >= MAX_PLAYER_ARMOR) break;
            currentPlayer.coins -= spec.price;
            currentPlayer.armor = Math.min(
              MAX_PLAYER_ARMOR,
              currentPlayer.armor + spec.amount,
            );
            sendEconomySync(currentPlayer);
          } else if (msg.supplyId === 'medkit') {
            if (currentPlayer.hp >= MAX_PLAYER_HEALTH) break;
            currentPlayer.coins -= spec.price;
            currentPlayer.hp = Math.min(
              MAX_PLAYER_HEALTH,
              currentPlayer.hp + spec.amount,
            );
            sendEconomySync(currentPlayer);
          }
          break;
        }

        case 'equip_weapon': {
          if (currentPlayer.unlockedWeapons.includes(msg.weaponId)) {
            currentPlayer.weaponId = msg.weaponId;
            sendEconomySync(currentPlayer);
          }
          break;
        }

        case 'buy_skin': {
          const sId = msg.skinId;
          if (currentPlayer.unlockedSkins.includes(sId)) {
            currentPlayer.skinId = sId;
            sendEconomySync(currentPlayer);
            break;
          }
          const spec = SKINS[sId];
          if (spec && currentPlayer.coins >= spec.price) {
            currentPlayer.coins -= spec.price;
            currentPlayer.unlockedSkins.push(sId);
            currentPlayer.skinId = sId;
            sendEconomySync(currentPlayer);
          }
          break;
        }

        case 'equip_skin': {
          if (currentPlayer.unlockedSkins.includes(msg.skinId)) {
            currentPlayer.skinId = msg.skinId;
            sendEconomySync(currentPlayer);
          }
          break;
        }

        case 'buy_outfit': {
          const oId = msg.outfitId;
          if (currentPlayer.unlockedOutfits.includes(oId)) {
            currentPlayer.outfitId = oId;
            sendEconomySync(currentPlayer);
            break;
          }
          const spec = OUTFITS[oId];
          if (spec && currentPlayer.coins >= spec.price) {
            currentPlayer.coins -= spec.price;
            currentPlayer.unlockedOutfits.push(oId);
            currentPlayer.outfitId = oId;
            sendEconomySync(currentPlayer);
          }
          break;
        }

        case 'equip_outfit': {
          if (currentPlayer.unlockedOutfits.includes(msg.outfitId)) {
            currentPlayer.outfitId = msg.outfitId;
            sendEconomySync(currentPlayer);
          }
          break;
        }

        case 'buy_knife_skin': {
          const kId = msg.knifeSkinId;
          if (currentPlayer.unlockedKnifeSkins.includes(kId)) {
            currentPlayer.knifeSkinId = kId;
            sendEconomySync(currentPlayer);
            break;
          }
          const spec = KNIFE_SKINS[kId];
          if (spec && currentPlayer.coins >= spec.price) {
            currentPlayer.coins -= spec.price;
            currentPlayer.unlockedKnifeSkins.push(kId);
            currentPlayer.knifeSkinId = kId;
            sendEconomySync(currentPlayer);
          }
          break;
        }

        case 'equip_knife_skin': {
          if (currentPlayer.unlockedKnifeSkins.includes(msg.knifeSkinId)) {
            currentPlayer.knifeSkinId = msg.knifeSkinId;
            sendEconomySync(currentPlayer);
          }
          break;
        }
      }
    });

    ws.on('close', () => {
      if (currentRoom && currentPlayer) {
        currentRoom.players.delete(currentPlayer.id);
        if (currentRoom.players.size === 0) {
          rooms.delete(currentRoom.key);
        }
      }
    });
  });

  setInterval(() => {
    const dt = 1 / TICK_HZ;
    for (const room of rooms.values()) {
      stepRoom(room, dt);
    }
  }, TICK_MS);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
