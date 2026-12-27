import * as THREE from 'three';
import {
  MAP_HALF,
  getPlayerSpawnPoint,
  getZombieSpawnPoints,
  groundHeightAt,
  resolveWorldObstacles,
} from '../shared/mapConstants';
import type { MapId, ServerZombieSnapshot, ZombieKind } from '../shared/mpProtocol';
import { ZOMBIE_VARIANTS, rollZombieKind } from '../shared/mpProtocol';

export const ZOMBIE_MAX_HP = 100;
export const ZOMBIE_ATTACK_DAMAGE = 30;
const MAX_ZOMBIES = 5;
const SPAWN_INTERVAL = 5.5;
const ATTACK_RANGE = 1.85;
const ATTACK_COOLDOWN = 1.35;

interface ZombieSlot {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  hpBarGroup: THREE.Group;
  hpFillMesh: THREE.Mesh;
  skinMat: THREE.MeshStandardMaterial;
  shirtMat: THREE.MeshStandardMaterial;
  eyeMat: THREE.MeshBasicMaterial;
  kind: ZombieKind;
  active: boolean;
  dying: boolean;
  deathTimer: number;
  hp: number;
  maxHp: number;
  walkPhase: number;
  attackCooldown: number;
  attackAnim: number;
  hitFlashTimer: number;
  burnTimer: number;
  burnDps: number;
  burnActive: boolean;
  flameMesh: THREE.Mesh;
  vx: number;
  vz: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetYaw: number;
}

export interface ZombieSystem {
  group: THREE.Group;
  raycastTargets: THREE.Object3D[];
  update: (
    dt: number,
    playerPos: THREE.Vector3,
    cameraPos: THREE.Vector3,
    onPlayerHit: (damage: number) => void,
    onBurnKill?: () => void,
  ) => void;
  applyServerSnapshot: (snapshots: ServerZombieSnapshot[]) => void;
  updateRemote: (dt: number, cameraPos: THREE.Vector3) => void;
  triggerLocalHitFlash: (index: number) => void;
  applyBurn: (index: number, dps: number, duration: number) => void;
  damageZombie: (index: number, amount: number, knockDir?: THREE.Vector3) => boolean;
  applyBlastDamage: (center: THREE.Vector3, radius: number, maxDamage: number) => number;
  pushAwayFromShop: () => void;
  resetAll: () => void;
  getActiveCount: () => number;
  dispose: () => void;
}

const _toPlayer = new THREE.Vector3();
const _sep = new THREE.Vector3();

export function createZombieSystem(mapId: MapId = 'hills'): ZombieSystem {
  const spawnPoints = getZombieSpawnPoints(mapId);
  const group = new THREE.Group();
  group.name = 'ZombieSystem';

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Shared geometries across pooled zombies
  const legGeo = track(new THREE.BoxGeometry(0.22, 0.78, 0.24));
  legGeo.translate(0, -0.39, 0); // hip pivot at top

  const bootGeo = track(new THREE.BoxGeometry(0.23, 0.14, 0.3));
  bootGeo.translate(0, -0.74, 0.03);

  const torsoGeo = track(new THREE.BoxGeometry(0.56, 0.72, 0.3));
  const headGeo = track(new THREE.BoxGeometry(0.36, 0.38, 0.36));
  const eyeGeo = track(new THREE.BoxGeometry(0.065, 0.05, 0.03));
  const jawGeo = track(new THREE.BoxGeometry(0.24, 0.1, 0.08));

  const armGeo = track(new THREE.BoxGeometry(0.18, 0.62, 0.18));
  armGeo.translate(0, -0.26, 0); // shoulder pivot

  const hpBgGeo = track(new THREE.PlaneGeometry(0.84, 0.11));
  const hpFillGeo = track(new THREE.PlaneGeometry(0.78, 0.065));

  const pantsMat = track(
    new THREE.MeshStandardMaterial({ color: '#2e3846', roughness: 0.9 }),
  );
  const bootMat = track(
    new THREE.MeshStandardMaterial({ color: '#1a1e24', roughness: 0.85 }),
  );
  const hpBgMat = track(
    new THREE.MeshBasicMaterial({
      color: '#0f172a',
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
    }),
  );
  const flameAuraGeo = track(new THREE.ConeGeometry(0.38, 1.05, 7));
  const flameAuraMat = track(
    new THREE.MeshBasicMaterial({
      color: '#fb923c',
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  const raycastTargets: THREE.Object3D[] = [];
  const pool: ZombieSlot[] = [];

  for (let i = 0; i < MAX_ZOMBIES; i++) {
    const root = new THREE.Group();
    root.visible = false;

    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    // Per-slot materials for independent hit flash & variant colors
    const skinMat = track(
      new THREE.MeshStandardMaterial({
        color: '#6f8f63',
        roughness: 0.76,
        metalness: 0.04,
      }),
    );
    const shirtMat = track(
      new THREE.MeshStandardMaterial({
        color: '#475569',
        roughness: 0.88,
        metalness: 0.02,
      }),
    );
    const eyeMat = track(
      new THREE.MeshBasicMaterial({ color: '#d9f99d' }),
    );

    // Legs (hip at y = 0.78)
    const leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(-0.15, 0.78, 0);
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    const leftBoot = new THREE.Mesh(bootGeo, bootMat);
    leftLeg.castShadow = true;
    leftLeg.userData = { zombieIndex: i, isHead: false };
    leftBoot.userData = { zombieIndex: i, isHead: false };
    leftLegPivot.add(leftLeg, leftBoot);

    const rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0.15, 0.78, 0);
    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    const rightBoot = new THREE.Mesh(bootGeo, bootMat);
    rightLeg.castShadow = true;
    rightLeg.userData = { zombieIndex: i, isHead: false };
    rightBoot.userData = { zombieIndex: i, isHead: false };
    rightLegPivot.add(rightLeg, rightBoot);

    bodyPivot.add(leftLegPivot, rightLegPivot);

    // Torso
    const torso = new THREE.Mesh(torsoGeo, shirtMat);
    torso.position.set(0, 1.14, 0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    torso.userData = { zombieIndex: i, isHead: false };
    bodyPivot.add(torso);

    // Head + glowing eyes + jaw (facing +Z locally)
    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.set(0, 1.69, 0.02);
    head.castShadow = true;
    head.userData = { zombieIndex: i, isHead: true };
    bodyPivot.add(head);

    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.085, 1.72, 0.2);
    eyeL.userData = { zombieIndex: i, isHead: true };
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.085, 1.72, 0.2);
    eyeR.userData = { zombieIndex: i, isHead: true };

    const jaw = new THREE.Mesh(jawGeo, skinMat);
    jaw.position.set(0, 1.56, 0.19);
    jaw.userData = { zombieIndex: i, isHead: true };
    bodyPivot.add(eyeL, eyeR, jaw);

    // Outstretched Arms (pivot at shoulder y = 1.4, reaching forward +Z)
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.37, 1.4, 0);
    leftArmPivot.rotation.x = -Math.PI / 2 + 0.18;
    const leftArm = new THREE.Mesh(armGeo, skinMat);
    leftArm.castShadow = true;
    leftArm.userData = { zombieIndex: i, isHead: false };
    leftArmPivot.add(leftArm);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.37, 1.4, 0);
    rightArmPivot.rotation.x = -Math.PI / 2 + 0.18;
    const rightArm = new THREE.Mesh(armGeo, skinMat);
    rightArm.castShadow = true;
    rightArm.userData = { zombieIndex: i, isHead: false };
    rightArmPivot.add(rightArm);

    bodyPivot.add(leftArmPivot, rightArmPivot);

    // Overhead HP bar
    const hpBarGroup = new THREE.Group();
    hpBarGroup.position.set(0, 2.15, 0);
    hpBarGroup.visible = false;

    const hpBg = new THREE.Mesh(hpBgGeo, hpBgMat);
    const hpFillMat = track(
      new THREE.MeshBasicMaterial({ color: '#ef4444', side: THREE.DoubleSide }),
    );
    const hpFillMesh = new THREE.Mesh(hpFillGeo, hpFillMat);
    hpFillMesh.position.z = 0.005;
    hpBarGroup.add(hpBg, hpFillMesh);
    root.add(hpBarGroup);

    const flameMesh = new THREE.Mesh(flameAuraGeo, flameAuraMat);
    flameMesh.position.set(0, 1.25, 0);
    flameMesh.visible = false;
    bodyPivot.add(flameMesh);

    group.add(root);
    raycastTargets.push(torso, head, leftLeg, rightLeg, leftArm, rightArm);

    pool.push({
      root,
      bodyPivot,
      leftArmPivot,
      rightArmPivot,
      leftLegPivot,
      rightLegPivot,
      hpBarGroup,
      hpFillMesh,
      skinMat,
      shirtMat,
      eyeMat,
      kind: 'normal',
      active: false,
      dying: false,
      deathTimer: 0,
      hp: ZOMBIE_MAX_HP,
      maxHp: ZOMBIE_MAX_HP,
      walkPhase: Math.random() * Math.PI * 2,
      attackCooldown: 0,
      attackAnim: 0,
      hitFlashTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      burnActive: false,
      flameMesh,
      vx: 0,
      vz: 0,
      targetX: 0,
      targetY: 0,
      targetZ: 0,
      targetYaw: 0,
    });
  }

  const applyVariantLook = (slot: ZombieSlot, kind: ZombieKind) => {
    const spec = ZOMBIE_VARIANTS[kind];
    slot.kind = kind;
    slot.maxHp = spec.maxHp;
    slot.bodyPivot.scale.set(spec.scaleX, spec.scaleY, spec.scaleZ);
    slot.hpBarGroup.position.y = 2.08 * spec.scaleY + 0.1;

    if (kind === 'fast') {
      slot.skinMat.color.set('#b86f58');
      slot.shirtMat.color.set('#7f1d1d');
      slot.eyeMat.color.set('#fb923c');
    } else if (kind === 'tank') {
      slot.skinMat.color.set('#4a6152');
      slot.shirtMat.color.set('#312e47');
      slot.eyeMat.color.set('#e879f9');
    } else {
      slot.skinMat.color.set('#6f8f63');
      slot.shirtMat.color.set('#475569');
      slot.eyeMat.color.set('#d9f99d');
    }
  };

  // Start spawn timer so first zombie spawns after ~2.5s, then every 9s
  let spawnTimer = SPAWN_INTERVAL - 2.5;
  let spawnCursor = 0;

  const trySpawnZombie = (playerPos: THREE.Vector3) => {
    const slot = pool.find((z) => !z.active && !z.dying);
    if (!slot) return;

    // Pick a spawn point sufficiently far from player
    let chosen: [number, number] = spawnPoints[spawnCursor % spawnPoints.length];
    for (let k = 0; k < spawnPoints.length; k++) {
      const candidate = spawnPoints[(spawnCursor + k) % spawnPoints.length];
      const dist = Math.hypot(candidate[0] - playerPos.x, candidate[1] - playerPos.z);
      if (dist > 8.5) {
        chosen = candidate;
        break;
      }
    }
    spawnCursor = (spawnCursor + 1) % spawnPoints.length;

    const [sx, sz] = chosen;
    const sy = groundHeightAt(sx, sz, mapId);
    const kind = rollZombieKind();
    applyVariantLook(slot, kind);

    slot.active = true;
    slot.dying = false;
    slot.deathTimer = 0;
    slot.hp = slot.maxHp;
    slot.attackCooldown = 0.4;
    slot.attackAnim = 0;
    slot.hitFlashTimer = 0;
    slot.burnTimer = 0;
    slot.burnDps = 0;
    slot.burnActive = false;
    slot.flameMesh.visible = false;
    slot.vx = 0;
    slot.vz = 0;
    slot.bodyPivot.rotation.set(0, 0, 0);
    slot.bodyPivot.position.set(0, 0, 0);
    slot.hpBarGroup.visible = false;
    slot.hpFillMesh.scale.x = 1;
    slot.hpFillMesh.position.x = 0;
    slot.skinMat.emissive.setHex(0x000000);
    slot.shirtMat.emissive.setHex(0x000000);

    slot.root.position.set(sx, sy, sz);
    slot.root.visible = true;
  };

  const updateHpVisual = (z: ZombieSlot) => {
    const ratio = THREE.MathUtils.clamp(z.hp / Math.max(1, z.maxHp), 0, 1);
    z.hpBarGroup.visible = z.active && !z.dying && z.hp < z.maxHp;
    z.hpFillMesh.scale.x = Math.max(0.01, ratio);
    z.hpFillMesh.position.x = -(1 - ratio) * 0.39;
  };

  const damageZombie = (
    index: number,
    amount: number,
    knockDir?: THREE.Vector3,
  ): boolean => {
    const z = pool[index];
    if (!z || !z.active || z.dying) return false;

    z.hp = Math.max(0, z.hp - amount);
    z.hitFlashTimer = 0.14;
    z.skinMat.emissive.setHex(0x7f1d1d);
    z.shirtMat.emissive.setHex(0x7f1d1d);

    if (knockDir) {
      z.vx += knockDir.x * 3.2;
      z.vz += knockDir.z * 3.2;
    }

    updateHpVisual(z);

    if (z.hp <= 0) {
      z.dying = true;
      z.deathTimer = 0;
      z.hpBarGroup.visible = false;
      return true; // killed
    }
    return false;
  };

  const applyBlastDamage = (
    center: THREE.Vector3,
    radius: number,
    maxDamage: number,
  ): number => {
    let kills = 0;
    for (let i = 0; i < pool.length; i++) {
      const z = pool[i];
      if (!z.active || z.dying) continue;
      const dx = z.root.position.x - center.x;
      const dz = z.root.position.z - center.z;
      const dist = Math.hypot(dx, dz);
      if (dist < radius) {
        const dmg = Math.round(maxDamage * (1 - dist / radius));
        if (dmg > 0) {
          _sep.set(dx, 0, dz).normalize();
          const killed = damageZombie(i, dmg, _sep.multiplyScalar(2.2));
          if (killed) kills++;
        }
      }
    }
    return kills;
  };

  const pushAwayFromShop = () => {
    const sp = getPlayerSpawnPoint(mapId);
    for (const z of pool) {
      if (!z.active || z.dying) continue;
      const dx = z.root.position.x - sp.x;
      const dz = z.root.position.z - sp.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 8.0) {
        const len = Math.max(0.01, dist);
        let nx = THREE.MathUtils.clamp(sp.x + (dx / len) * 9.5, -MAP_HALF + 1, MAP_HALF - 1);
        let nz = THREE.MathUtils.clamp(sp.z + (dz / len) * 9.5, -MAP_HALF + 1, MAP_HALF - 1);
        [nx, nz] = resolveWorldObstacles(nx, nz, mapId);
        z.root.position.x = nx;
        z.root.position.z = nz;
        z.root.position.y = groundHeightAt(nx, nz, mapId);
      }
    }
  };

  const resetAll = () => {
    for (const z of pool) {
      z.active = false;
      z.dying = false;
      z.root.visible = false;
    }
    spawnTimer = SPAWN_INTERVAL - 2.5;
  };

  const getActiveCount = () =>
    pool.reduce((acc, z) => acc + (z.active && !z.dying ? 1 : 0), 0);

  const update = (
    dt: number,
    playerPos: THREE.Vector3,
    cameraPos: THREE.Vector3,
    onPlayerHit: (damage: number) => void,
    onBurnKill?: () => void,
  ) => {
    // Low-frequency spawn cadence
    spawnTimer += dt;
    if (spawnTimer >= SPAWN_INTERVAL) {
      spawnTimer = 0;
      trySpawnZombie(playerPos);
    }

    for (let i = 0; i < pool.length; i++) {
      const z = pool[i];
      if (!z.active) continue;

      if (z.hitFlashTimer > 0) {
        z.hitFlashTimer -= dt;
        if (z.hitFlashTimer <= 0) {
          z.skinMat.emissive.setHex(z.burnTimer > 0 ? 0x9a3412 : 0x000000);
          z.shirtMat.emissive.setHex(z.burnTimer > 0 ? 0x9a3412 : 0x000000);
        }
      }

      if (z.dying) {
        z.flameMesh.visible = false;
        z.deathTimer += dt;
        const p = Math.min(1, z.deathTimer / 0.55);
        z.bodyPivot.rotation.x = -p * (Math.PI / 2);
        z.bodyPivot.position.y = p * 0.2;
        if (p >= 1) {
          z.active = false;
          z.dying = false;
          z.burnTimer = 0;
          z.burnActive = false;
          z.root.visible = false;
        }
        continue;
      }

      // Burn damage over time (10 dmg/sec)
      if (z.burnTimer > 0) {
        z.burnTimer = Math.max(0, z.burnTimer - dt);
        z.hp = Math.max(0, z.hp - z.burnDps * dt);
        z.flameMesh.visible = true;
        z.flameMesh.rotation.y += dt * 7.5;
        z.flameMesh.scale.setScalar(0.92 + Math.sin(z.burnTimer * 22) * 0.16);
        if (z.hitFlashTimer <= 0) {
          z.skinMat.emissive.setHex(0x9a3412);
          z.shirtMat.emissive.setHex(0x9a3412);
        }
        updateHpVisual(z);
        if (z.hp <= 0) {
          z.dying = true;
          z.deathTimer = 0;
          z.burnTimer = 0;
          z.burnActive = false;
          z.flameMesh.visible = false;
          z.hpBarGroup.visible = false;
          onBurnKill?.();
          continue;
        }
      } else {
        z.flameMesh.visible = false;
        if (z.hitFlashTimer <= 0) {
          z.skinMat.emissive.setHex(0x000000);
          z.shirtMat.emissive.setHex(0x000000);
        }
      }

      // Billboard HP bar toward camera
      if (z.hpBarGroup.visible) {
        z.hpBarGroup.lookAt(cameraPos);
      }

      if (z.attackCooldown > 0) z.attackCooldown -= dt;
      if (z.attackAnim > 0) z.attackAnim = Math.max(0, z.attackAnim - dt * 3.5);

      _toPlayer.set(
        playerPos.x - z.root.position.x,
        0,
        playerPos.z - z.root.position.z,
      );
      const distToPlayer = _toPlayer.length();

      if (distToPlayer > 0.01) {
        _toPlayer.divideScalar(distToPlayer);
        // Face player (+Z is zombie forward)
        const targetYaw = Math.atan2(_toPlayer.x, _toPlayer.z);
        z.root.rotation.y = targetYaw;
      }

      // Separation force from other zombies
      _sep.set(0, 0, 0);
      for (let j = 0; j < pool.length; j++) {
        if (i === j || !pool[j].active || pool[j].dying) continue;
        const dx = z.root.position.x - pool[j].root.position.x;
        const dz = z.root.position.z - pool[j].root.position.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > 0.0001 && d2 < 1.8) {
          const d = Math.sqrt(d2);
          const push = (1.35 - d) * 2.5;
          _sep.x += (dx / d) * push;
          _sep.z += (dz / d) * push;
        }
      }

      // Decay knockback velocity
      z.vx = THREE.MathUtils.damp(z.vx, 0, 8, dt);
      z.vz = THREE.MathUtils.damp(z.vz, 0, 8, dt);

      const variant = ZOMBIE_VARIANTS[z.kind];

      if (distToPlayer > ATTACK_RANGE * 0.85) {
        const moveX = (_toPlayer.x * variant.speed + _sep.x + z.vx) * dt;
        const moveZ = (_toPlayer.z * variant.speed + _sep.z + z.vz) * dt;

        let nx = THREE.MathUtils.clamp(
          z.root.position.x + moveX,
          -MAP_HALF + 0.9,
          MAP_HALF - 0.9,
        );
        let nz = THREE.MathUtils.clamp(
          z.root.position.z + moveZ,
          -MAP_HALF + 0.9,
          MAP_HALF - 0.9,
        );

        [nx, nz] = resolveWorldObstacles(nx, nz, mapId);

        z.root.position.x = nx;
        z.root.position.z = nz;
        z.root.position.y = groundHeightAt(nx, nz, mapId);

        // Shambling leg & sway animation
        z.walkPhase += dt * variant.walkFreq;
        const swing = Math.sin(z.walkPhase) * 0.55;
        z.leftLegPivot.rotation.x = swing;
        z.rightLegPivot.rotation.x = -swing;
        z.bodyPivot.rotation.z = Math.cos(z.walkPhase) * 0.06;
      }

      // Attack check
      if (distToPlayer <= ATTACK_RANGE && z.attackCooldown <= 0) {
        z.attackCooldown = ATTACK_COOLDOWN;
        z.attackAnim = 1.0;
        onPlayerHit(ZOMBIE_ATTACK_DAMAGE);
      }

      // Arm reach + attack lunge animation
      const lunge = Math.sin(z.attackAnim * Math.PI) * 0.65;
      const idleArm = Math.sin(z.walkPhase * 0.5) * 0.08;
      z.leftArmPivot.rotation.x = -Math.PI / 2 + 0.22 - lunge + idleArm;
      z.rightArmPivot.rotation.x = -Math.PI / 2 + 0.22 - lunge - idleArm;
    }
  };

  const triggerLocalHitFlash = (index: number) => {
    const z = pool[index];
    if (!z || !z.active || z.dying) return;
    z.hitFlashTimer = 0.14;
    z.skinMat.emissive.setHex(0x7f1d1d);
    z.shirtMat.emissive.setHex(0x7f1d1d);
  };

  const applyBurn = (index: number, dps: number, duration: number) => {
    const z = pool[index];
    if (!z || !z.active || z.dying) return;
    z.burnDps = dps;
    z.burnTimer = duration;
    z.burnActive = true;
    z.flameMesh.visible = true;
  };

  const applyServerSnapshot = (snapshots: ServerZombieSnapshot[]) => {
    for (const snap of snapshots) {
      const z = pool[snap.id];
      if (!z) continue;
      const wasActive = z.active;
      z.active = snap.active;
      z.hp = snap.hp;
      z.maxHp = snap.maxHp;
      z.burnActive = Boolean(snap.burning) && snap.active && !snap.dying;

      if (!snap.active) {
        z.dying = false;
        z.burnActive = false;
        z.flameMesh.visible = false;
        z.root.visible = false;
        continue;
      }

      if (!wasActive || z.kind !== snap.kind) {
        applyVariantLook(z, snap.kind);
      }

      if (!wasActive) {
        z.root.position.set(snap.x, snap.y, snap.z);
        z.root.rotation.y = snap.yaw;
        z.bodyPivot.rotation.set(0, 0, 0);
        z.bodyPivot.position.set(0, 0, 0);
        z.deathTimer = 0;
      }

      if (snap.dying && !z.dying) {
        z.dying = true;
        z.deathTimer = 0;
        z.flameMesh.visible = false;
        z.hpBarGroup.visible = false;
      } else if (!snap.dying) {
        z.dying = false;
        z.bodyPivot.rotation.x = 0;
        z.bodyPivot.position.y = 0;
      }

      z.targetX = snap.x;
      z.targetY = snap.y;
      z.targetZ = snap.z;
      z.targetYaw = snap.yaw;
      z.attackAnim = Math.max(z.attackAnim, snap.attackAnim);
      if (snap.hitFlash) {
        z.hitFlashTimer = Math.max(z.hitFlashTimer, 0.12);
        z.skinMat.emissive.setHex(0x7f1d1d);
        z.shirtMat.emissive.setHex(0x7f1d1d);
      }
      z.flameMesh.visible = z.burnActive;

      z.root.visible = true;
      updateHpVisual(z);
    }
  };

  const updateRemote = (dt: number, cameraPos: THREE.Vector3) => {
    for (let i = 0; i < pool.length; i++) {
      const z = pool[i];
      if (!z.active) continue;

      if (z.hitFlashTimer > 0) {
        z.hitFlashTimer -= dt;
        if (z.hitFlashTimer <= 0) {
          z.skinMat.emissive.setHex(z.burnActive ? 0x9a3412 : 0x000000);
          z.shirtMat.emissive.setHex(z.burnActive ? 0x9a3412 : 0x000000);
        }
      } else if (z.burnActive && !z.dying) {
        z.skinMat.emissive.setHex(0x9a3412);
        z.shirtMat.emissive.setHex(0x9a3412);
        z.flameMesh.rotation.y += dt * 7.5;
        z.flameMesh.scale.setScalar(0.92 + Math.sin(performance.now() * 0.02) * 0.16);
      } else {
        z.skinMat.emissive.setHex(0x000000);
        z.shirtMat.emissive.setHex(0x000000);
      }

      if (z.dying) {
        z.flameMesh.visible = false;
        z.deathTimer += dt;
        const p = Math.min(1, z.deathTimer / 0.55);
        z.bodyPivot.rotation.x = -p * (Math.PI / 2);
        z.bodyPivot.position.y = p * 0.2;
        if (p >= 1) {
          z.root.visible = false;
        }
        continue;
      }

      if (z.hpBarGroup.visible) {
        z.hpBarGroup.lookAt(cameraPos);
      }

      const prevX = z.root.position.x;
      const prevZ = z.root.position.z;
      z.root.position.x = THREE.MathUtils.damp(z.root.position.x, z.targetX, 12, dt);
      z.root.position.y = THREE.MathUtils.damp(z.root.position.y, z.targetY, 14, dt);
      z.root.position.z = THREE.MathUtils.damp(z.root.position.z, z.targetZ, 12, dt);

      let diff = z.targetYaw - z.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      z.root.rotation.y += diff * Math.min(1, dt * 12);

      const moved = Math.hypot(z.root.position.x - prevX, z.root.position.z - prevZ);
      const speed = dt > 0.0001 ? moved / dt : 0;
      if (speed > 0.25) {
        z.walkPhase += dt * ZOMBIE_VARIANTS[z.kind].walkFreq;
        const swing = Math.sin(z.walkPhase) * 0.55;
        z.leftLegPivot.rotation.x = swing;
        z.rightLegPivot.rotation.x = -swing;
        z.bodyPivot.rotation.z = Math.cos(z.walkPhase) * 0.06;
      }

      if (z.attackAnim > 0) z.attackAnim = Math.max(0, z.attackAnim - dt * 3.5);
      const lunge = Math.sin(z.attackAnim * Math.PI) * 0.65;
      const idleArm = Math.sin(z.walkPhase * 0.5) * 0.08;
      z.leftArmPivot.rotation.x = -Math.PI / 2 + 0.22 - lunge + idleArm;
      z.rightArmPivot.rotation.x = -Math.PI / 2 + 0.22 - lunge - idleArm;
    }
  };

  const dispose = () => {
    for (const item of disposables) {
      item.dispose();
    }
  };

  return {
    group,
    raycastTargets,
    update,
    applyServerSnapshot,
    updateRemote,
    triggerLocalHitFlash,
    applyBurn,
    damageZombie,
    applyBlastDamage,
    pushAwayFromShop,
    resetAll,
    getActiveCount,
    dispose,
  };
}
