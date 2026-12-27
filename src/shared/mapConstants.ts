import type { MapId, TeamId } from './mpProtocol.ts';

export const MAP_SIZE = 32;
export const MAP_HALF = MAP_SIZE / 2;

export const SHOP_POS = {
  x: 1.0,
  z: -0.8,
};

export const AMMO_CRATE_POS = {
  x: SHOP_POS.x + 2.85,
  z: SHOP_POS.z + 1.45,
};

export const TRADER_POS = {
  x: SHOP_POS.x - 3.1,
  z: SHOP_POS.z + 2.5,
};

export interface Aabb2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface HillSpec {
  x: number;
  z: number;
  height: number;
  sigma: number;
  elongX?: number;
  elongZ?: number;
}

const HILLS: HillSpec[] = [
  { x: -9.5, z: -8.6, height: 5.5, sigma: 4.8, elongX: 1.15, elongZ: 0.95 },
  { x: 9.6, z: -9.2, height: 4.4, sigma: 4.4, elongX: 1.0, elongZ: 1.2 },
  { x: -10.4, z: 7.8, height: 3.7, sigma: 4.3, elongX: 1.1, elongZ: 1.0 },
  { x: 10.2, z: 8.4, height: 3.1, sigma: 3.9, elongX: 0.95, elongZ: 1.1 },
  { x: -0.6, z: -12.0, height: 2.8, sigma: 3.7, elongX: 1.35, elongZ: 0.85 },
  { x: 12.2, z: -0.4, height: 2.2, sigma: 3.2, elongX: 0.9, elongZ: 1.2 },
];

export function hasShopOnMap(mapId: MapId): boolean {
  return mapId === 'hills';
}

export function usesRandomCrates(mapId: MapId): boolean {
  return mapId !== 'hills';
}

export function getPlayerSpawnPoint(mapId: MapId): { x: number; z: number; yaw: number } {
  if (mapId === 'mirage') {
    return { x: 0.6, z: 9.8, yaw: 0.0 };
  }
  if (mapId === 'minecraft') {
    return { x: 0.5, z: 9.5, yaw: 0.0 };
  }
  if (mapId === 'school') {
    return { x: 0.0, z: 12.6, yaw: 0.0 };
  }
  return { x: SHOP_POS.x - 0.5, z: SHOP_POS.z + 3.6, yaw: 0.25 };
}

export function getTeamSpawnPoint(
  mapId: MapId,
  team: TeamId,
  slotIdx: number,
): { x: number; z: number; yaw: number } {
  const spread = [-2.2, -1.1, 0, 1.1, 2.2][Math.abs(slotIdx) % 5];
  if (team === 'bravo') {
    if (mapId === 'mirage') {
      return { x: 0.2 + spread, z: -11.2, yaw: Math.PI };
    }
    if (mapId === 'minecraft') {
      return { x: 2.0 + spread * 0.85, z: -11.4, yaw: Math.PI };
    }
    if (mapId === 'school') {
      return { x: 5.5 + spread * 0.75, z: -12.7, yaw: Math.PI };
    }
    return { x: spread, z: -11.4, yaw: Math.PI };
  }
  if (mapId === 'mirage') {
    return { x: 0.6 + spread, z: 10.6, yaw: 0.0 };
  }
  if (mapId === 'minecraft') {
    return { x: 0.2 + spread * 0.85, z: 10.4, yaw: 0.0 };
  }
  if (mapId === 'school') {
    return { x: spread * 0.75, z: 13.0, yaw: 0.0 };
  }
  return { x: spread, z: 11.4, yaw: 0.0 };
}

export function getFfaSpawnPoint(
  mapId: MapId,
  slotIdx: number,
): { x: number; z: number; yaw: number } {
  const pool: Array<{ x: number; z: number; yaw: number }> =
    mapId === 'mirage'
      ? [
          { x: -12.2, z: 10.5, yaw: -0.6 },
          { x: 12.0, z: 10.5, yaw: 0.6 },
          { x: -8.5, z: -2.5, yaw: -1.4 },
          { x: 8.5, z: -2.5, yaw: 1.4 },
          { x: 0.2, z: -11.2, yaw: Math.PI },
          { x: 0.6, z: 10.2, yaw: 0.0 },
        ]
      : mapId === 'minecraft'
        ? [
            { x: -11.5, z: 10.5, yaw: -0.6 },
            { x: 3.0, z: 9.5, yaw: 0.4 },
            { x: -12.5, z: 1.0, yaw: -1.5 },
            { x: 4.0, z: -2.5, yaw: 1.3 },
            { x: 2.0, z: -11.2, yaw: Math.PI },
            { x: 12.5, z: -3.5, yaw: 1.6 },
          ]
        : mapId === 'school'
          ? [
              { x: -5.8, z: -10.0, yaw: 0.4 },
              { x: 6.2, z: -9.5, yaw: -0.6 },
              { x: -13.0, z: -8.3, yaw: -1.5 },
              { x: 13.0, z: 0.0, yaw: 1.57 },
              { x: -13.0, z: 0.0, yaw: -1.57 },
              { x: 0.0, z: 12.8, yaw: 0.0 },
            ]
          : [
              { x: -11.5, z: 10.5, yaw: -0.6 },
              { x: 11.5, z: 10.5, yaw: 0.6 },
              { x: -11.5, z: -10.5, yaw: -2.4 },
              { x: 11.5, z: -10.5, yaw: 2.4 },
              { x: 0.5, z: -12.0, yaw: Math.PI },
              { x: 0.5, z: 4.2, yaw: 0.0 },
            ];
  return pool[Math.abs(slotIdx) % pool.length];
}

export function getTraderPos(mapId: MapId): { x: number; z: number } {
  if (mapId === 'mirage') {
    return { x: 2.2, z: 2.0 };
  }
  if (mapId === 'minecraft') {
    return { x: -2.4, z: 2.2 };
  }
  if (mapId === 'school') {
    return { x: 0.0, z: 0.2 };
  }
  return TRADER_POS;
}

// Mirage tactical obstacles (walls, crates, pillars, armored van)
export const MIRAGE_OBSTACLES: Aabb2D[] = [
  // A-Site Triple Box & Firebox cover
  { minX: -11.4, maxX: -9.5, minZ: -9.2, maxZ: -7.5 },
  { minX: -8.2, maxX: -6.9, minZ: -11.6, maxZ: -10.3 },
  // Palace back wall & side divider
  { minX: -15.6, maxX: -13.9, minZ: -14.8, maxZ: -5.2 },
  { minX: -15.6, maxX: -5.2, minZ: -15.5, maxZ: -13.9 },
  // Connector / Jungle dividing wall (open archway gap at z: -4.2..-1.8)
  { minX: -5.8, maxX: -4.6, minZ: -12.2, maxZ: -8.6 },
  { minX: -5.8, maxX: -4.6, minZ: -6.2, maxZ: -4.2 },
  // Mid Sniper's Nest (Window) wall & pillars
  { minX: -3.2, maxX: 3.6, minZ: -15.4, maxZ: -13.2 },
  // Top-Mid stacked crates (iconic Mid cover)
  { minX: -2.2, maxX: -0.6, minZ: -6.2, maxZ: -4.8 },
  // B-Site Apartments / Market wall
  { minX: 6.2, maxX: 15.5, minZ: -15.5, maxZ: -13.8 },
  { minX: 13.8, maxX: 15.5, minZ: -14.0, maxZ: -4.2 },
  // B-Site Armored Van & B-Crates
  { minX: 9.2, maxX: 12.2, minZ: -9.8, maxZ: -7.9 },
  { minX: 7.4, maxX: 8.8, minZ: -7.0, maxZ: -5.7 },
  // Mid-to-B Short divider wall
  { minX: 4.8, maxX: 5.9, minZ: -11.8, maxZ: -8.0 },
  // T-Spawn / Ramp courtyard cover crates & side arch walls
  { minX: -11.6, maxX: -9.8, minZ: 7.4, maxZ: 9.0 },
  { minX: 7.6, maxX: 9.4, minZ: 6.8, maxZ: 8.5 },
  { minX: -15.4, maxX: -13.8, minZ: 3.5, maxZ: 12.8 },
  { minX: 13.8, maxX: 15.4, minZ: 3.5, maxZ: 12.8 },
];

// Minecraft voxel obstacles (Oak house, watchtower, diamond cliff, tree trunks, workbench/TNT)
export const MINECRAFT_OBSTACLES: Aabb2D[] = [
  // Oak Villager Outpost House
  { minX: -6, maxX: -2, minZ: -10, maxZ: -6 },
  // Crafting table & chest pair beside house
  { minX: -2, maxX: -1, minZ: -8, maxZ: -6 },
  // Cobblestone Watchtower
  { minX: 6, maxX: 10, minZ: -11, maxZ: -7 },
  // TNT stack beside watchtower
  { minX: 5, maxX: 6, minZ: -8, maxZ: -7 },
  // North-West Stone & Diamond Ore Cliff
  { minX: -14, maxX: -11, minZ: -14, maxZ: -11 },
  // Blocky Oak Tree Trunks
  { minX: -12, maxX: -11, minZ: -3, maxZ: -2 },
  { minX: 11, maxX: 12, minZ: -13, maxZ: -12 },
  { minX: -10, maxX: -9, minZ: 4, maxZ: 5 },
  { minX: 4, maxX: 5, minZ: 11, maxZ: 12 },
  { minX: -2, maxX: -1, minZ: -14, maxZ: -13 },
];

// School walls & solid obstacles (used 1:1 by schoolMap.ts and server/client collision)
export const SCHOOL_WALLS: Aabb2D[] = [
  // Outer North wall (North exit gap: x -1.2..1.2)
  { minX: -11.0, maxX: -1.2, minZ: -14.0, maxZ: -13.6 },
  { minX: 1.2, maxX: 11.0, minZ: -14.0, maxZ: -13.6 },
  // Outer South wall (South entrance gap: x -1.3..1.3)
  { minX: -11.0, maxX: -1.3, minZ: 11.1, maxZ: 11.5 },
  { minX: 1.3, maxX: 11.0, minZ: 11.1, maxZ: 11.5 },
  // Outer West wall (Annex doorway: z -9.2..-7.2; West exit: z -1.1..1.1)
  { minX: -11.0, maxX: -10.6, minZ: -13.6, maxZ: -9.2 },
  { minX: -11.0, maxX: -10.6, minZ: -7.2, maxZ: -1.1 },
  { minX: -11.0, maxX: -10.6, minZ: 1.1, maxZ: 11.1 },
  // Outer East wall (East exit: z -1.1..1.1)
  { minX: 10.6, maxX: 11.0, minZ: -13.6, maxZ: -1.1 },
  { minX: 10.6, maxX: 11.0, minZ: 1.1, maxZ: 11.1 },

  // Upper-Left Annex Room (x: -15.2..-11.0, z: -10.6..-6.0)
  { minX: -15.2, maxX: -11.0, minZ: -10.6, maxZ: -10.2 },
  { minX: -15.2, maxX: -14.8, minZ: -10.2, maxZ: -6.4 },
  { minX: -15.2, maxX: -11.0, minZ: -6.4, maxZ: -6.0 },

  // Cafeteria (Top-Left, x: -8.6..2.0, z: -13.6..-6.0)
  { minX: -8.6, maxX: -8.2, minZ: -13.6, maxZ: -11.8 },
  { minX: -8.6, maxX: -8.2, minZ: -9.6, maxZ: -6.0 },
  { minX: 1.6, maxX: 2.0, minZ: -13.6, maxZ: -10.2 },
  { minX: 1.6, maxX: 2.0, minZ: -8.0, maxZ: -6.0 },
  { minX: -8.2, maxX: -4.6, minZ: -6.4, maxZ: -6.0 },
  { minX: -2.2, maxX: 1.6, minZ: -6.4, maxZ: -6.0 },

  // North-East Classroom (x: 3.8..8.6, z: -11.8..-7.2)
  { minX: 3.8, maxX: 5.4, minZ: -11.8, maxZ: -11.4 },
  { minX: 7.4, maxX: 8.6, minZ: -11.8, maxZ: -11.4 },
  { minX: 3.8, maxX: 8.6, minZ: -7.6, maxZ: -7.2 },
  { minX: 3.8, maxX: 4.2, minZ: -11.4, maxZ: -10.4 },
  { minX: 3.8, maxX: 4.2, minZ: -8.4, maxZ: -7.6 },
  { minX: 8.2, maxX: 8.6, minZ: -11.4, maxZ: -10.4 },
  { minX: 8.2, maxX: 8.6, minZ: -8.4, maxZ: -7.6 },

  // Mid-East Classroom (x: 3.8..8.6, z: -5.4..-1.0)
  { minX: 3.8, maxX: 8.6, minZ: -5.4, maxZ: -5.0 },
  { minX: 3.8, maxX: 8.6, minZ: -1.4, maxZ: -1.0 },
  { minX: 3.8, maxX: 4.2, minZ: -5.0, maxZ: -4.2 },
  { minX: 3.8, maxX: 4.2, minZ: -2.2, maxZ: -1.4 },
  { minX: 8.2, maxX: 8.6, minZ: -5.0, maxZ: -4.2 },
  { minX: 8.2, maxX: 8.6, minZ: -2.2, maxZ: -1.4 },

  // Mid-West Classroom (x: -8.6..-3.0, z: -4.2..-0.8)
  { minX: -8.6, maxX: -6.4, minZ: -4.2, maxZ: -3.8 },
  { minX: -4.2, maxX: -3.0, minZ: -4.2, maxZ: -3.8 },
  { minX: -8.6, maxX: -6.4, minZ: -1.2, maxZ: -0.8 },
  { minX: -4.2, maxX: -3.0, minZ: -1.2, maxZ: -0.8 },
  { minX: -8.6, maxX: -8.2, minZ: -3.8, maxZ: -1.2 },
  { minX: -3.4, maxX: -3.0, minZ: -3.8, maxZ: -1.2 },

  // Central Classroom (x: -1.0..2.0, z: -4.2..-0.8)
  { minX: -1.0, maxX: 2.0, minZ: -4.2, maxZ: -3.8 },
  { minX: -1.0, maxX: 2.0, minZ: -1.2, maxZ: -0.8 },
  { minX: -1.0, maxX: -0.6, minZ: -3.8, maxZ: -1.2 },
  { minX: 1.6, maxX: 2.0, minZ: -3.8, maxZ: -3.3 },
  { minX: 1.6, maxX: 2.0, minZ: -1.3, maxZ: -1.2 },

  // South-West Split Classrooms (x: -8.6..-1.2, z: 1.2..9.1)
  { minX: -8.6, maxX: -8.2, minZ: 1.2, maxZ: 2.2 },
  { minX: -8.6, maxX: -8.2, minZ: 4.2, maxZ: 6.1 },
  { minX: -8.6, maxX: -8.2, minZ: 8.1, maxZ: 9.1 },
  { minX: -8.2, maxX: -5.8, minZ: 1.2, maxZ: 1.6 },
  { minX: -3.6, maxX: -1.2, minZ: 1.2, maxZ: 1.6 },
  { minX: -8.2, maxX: -5.8, minZ: 5.0, maxZ: 5.4 },
  { minX: -3.6, maxX: -1.2, minZ: 5.0, maxZ: 5.4 },
  { minX: -8.2, maxX: -5.8, minZ: 8.7, maxZ: 9.1 },
  { minX: -3.6, maxX: -1.2, minZ: 8.7, maxZ: 9.1 },
  { minX: -1.6, maxX: -1.2, minZ: 1.6, maxZ: 2.4 },
  { minX: -1.6, maxX: -1.2, minZ: 4.4, maxZ: 6.2 },
  { minX: -1.6, maxX: -1.2, minZ: 8.2, maxZ: 8.7 },

  // South-Center Top & Bottom Rooms (x: 1.2..4.8, z: 1.2..4.6 and 5.8..9.1)
  { minX: 1.2, maxX: 2.0, minZ: 1.2, maxZ: 1.6 },
  { minX: 4.0, maxX: 4.8, minZ: 1.2, maxZ: 1.6 },
  { minX: 1.2, maxX: 2.0, minZ: 4.2, maxZ: 4.6 },
  { minX: 4.0, maxX: 4.8, minZ: 4.2, maxZ: 4.6 },
  { minX: 1.2, maxX: 1.6, minZ: 1.6, maxZ: 4.2 },
  { minX: 4.4, maxX: 4.8, minZ: 1.6, maxZ: 4.2 },

  { minX: 1.2, maxX: 2.0, minZ: 5.8, maxZ: 6.2 },
  { minX: 4.0, maxX: 4.8, minZ: 5.8, maxZ: 6.2 },
  { minX: 1.2, maxX: 2.0, minZ: 8.7, maxZ: 9.1 },
  { minX: 4.0, maxX: 4.8, minZ: 8.7, maxZ: 9.1 },
  { minX: 1.2, maxX: 1.6, minZ: 6.2, maxZ: 6.6 },
  { minX: 1.2, maxX: 1.6, minZ: 8.6, maxZ: 8.7 },
  { minX: 4.4, maxX: 4.8, minZ: 6.2, maxZ: 8.7 },

  // South-East Globe Classroom (x: 5.2..8.6, z: 1.2..9.1)
  { minX: 5.2, maxX: 5.9, minZ: 1.2, maxZ: 1.6 },
  { minX: 7.9, maxX: 8.6, minZ: 1.2, maxZ: 1.6 },
  { minX: 5.2, maxX: 5.9, minZ: 8.7, maxZ: 9.1 },
  { minX: 7.9, maxX: 8.6, minZ: 8.7, maxZ: 9.1 },
  { minX: 5.2, maxX: 5.6, minZ: 1.6, maxZ: 2.2 },
  { minX: 5.2, maxX: 5.6, minZ: 4.2, maxZ: 8.7 },
  { minX: 8.2, maxX: 8.6, minZ: 1.6, maxZ: 4.0 },
  { minX: 8.2, maxX: 8.6, minZ: 6.2, maxZ: 8.7 },
];

export const SCHOOL_FURNITURE_OBSTACLES: Aabb2D[] = [
  // Cafeteria long bench tables (leave wide aisles)
  { minX: -6.4, maxX: -4.4, minZ: -11.4, maxZ: -10.5 },
  { minX: -2.6, maxX: -0.4, minZ: -11.4, maxZ: -10.5 },
  { minX: -6.4, maxX: -4.4, minZ: -8.8, maxZ: -7.9 },
  { minX: -2.6, maxX: -0.4, minZ: -8.8, maxZ: -7.9 },
];

export const SCHOOL_OBSTACLES: Aabb2D[] = [
  ...SCHOOL_WALLS,
  ...SCHOOL_FURNITURE_OBSTACLES,
];

export const MIRAGE_CRATE_SPAWNS: Array<[number, number]> = [
  [-9.0, -11.8],
  [-12.5, -6.2],
  [0.6, -9.8],
  [1.5, -2.5],
  [10.4, -12.0],
  [11.8, -5.6],
  [-7.5, 8.6],
  [10.8, 9.2],
];

export const MINECRAFT_CRATE_SPAWNS: Array<[number, number]> = [
  [-8.5, -9.5],
  [8.5, -5.5],
  [1.5, -10.5],
  [-12.5, 0.5],
  [11.5, -1.5],
  [-6.5, 9.5],
  [5.5, 6.5],
  [1.5, 2.5],
];

export const SCHOOL_CRATE_SPAWNS: Array<[number, number]> = [
  [-5.5, -12.6],
  [-13.0, -8.3],
  [6.2, -9.5],
  [6.2, -3.2],
  [-5.8, -2.5],
  [-5.0, 3.2],
  [6.9, 5.2],
  [0.0, 14.0],
];

export function getRandomCrateSpawns(mapId: MapId): Array<[number, number]> {
  if (mapId === 'mirage') return MIRAGE_CRATE_SPAWNS;
  if (mapId === 'minecraft') return MINECRAFT_CRATE_SPAWNS;
  if (mapId === 'school') return SCHOOL_CRATE_SPAWNS;
  return [[AMMO_CRATE_POS.x, AMMO_CRATE_POS.z]];
}

export const HILLS_ZOMBIE_SPAWNS: Array<[number, number]> = [
  [-12.5, -11.5],
  [12.2, -11.8],
  [-13.0, 10.5],
  [12.8, 10.2],
  [-1.2, -13.8],
  [13.4, -0.5],
];

export const MIRAGE_ZOMBIE_SPAWNS: Array<[number, number]> = [
  [-11.8, -12.0], // A-Site back
  [11.8, -11.8], // B-Site back
  [-12.0, 11.4], // A-Ramp / T-Side left
  [11.8, 11.2], // B-Apartments / T-Side right
  [0.2, -11.4], // Under Mid Window
  [-8.0, 3.2], // Underpass / Connector entrance
];

export const MINECRAFT_ZOMBIE_SPAWNS: Array<[number, number]> = [
  [-13.5, -5.5],
  [13.5, -12.5],
  [-13.5, 12.5],
  [13.5, 12.5],
  [2.5, -13.5],
  [-4.5, 13.5],
];

export const SCHOOL_ZOMBIE_SPAWNS: Array<[number, number]> = [
  [-13.2, 0.0], // West Grass Yard
  [13.2, 0.0], // East Grass Yard
  [-7.2, -12.4], // Cafeteria NW
  [6.4, -9.5], // NE Classroom
  [-6.8, 7.2], // SW Classroom
  [6.8, 7.0], // SE Globe Classroom
];

export function getZombieSpawnPoints(mapId: MapId): Array<[number, number]> {
  if (mapId === 'mirage') return MIRAGE_ZOMBIE_SPAWNS;
  if (mapId === 'minecraft') return MINECRAFT_ZOMBIE_SPAWNS;
  if (mapId === 'school') return SCHOOL_ZOMBIE_SPAWNS;
  return HILLS_ZOMBIE_SPAWNS;
}

export function isMinecraftPondCell(gx: number, gz: number): boolean {
  return gx >= 7 && gx <= 12 && gz >= 4 && gz <= 9;
}

export function getMinecraftVoxelLevel(gx: number, gz: number): number {
  if (isMinecraftPondCell(gx, gz)) {
    return -0.25;
  }
  // North-West stepped grass hill leading up to the stone cliff
  if (gx >= -15 && gx <= -8 && gz >= -15 && gz <= -8) {
    if (gx >= -14 && gx <= -10 && gz >= -14 && gz <= -10) return 2;
    return 1;
  }
  // South-West gentle stepped grass knoll
  if (gx >= -14 && gx <= -8 && gz >= 6 && gz <= 12) {
    if (gx >= -13 && gx <= -10 && gz >= 8 && gz <= 10) return 2;
    return 1;
  }
  // North-East grassy ridge
  if (gx >= 9 && gx <= 14 && gz >= -6 && gz <= 1) {
    return 1;
  }
  return 0;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic heightmap shared between client Three.js scenes and server simulation.
 */
export function groundHeightAt(x: number, z: number, mapId: MapId = 'hills'): number {
  const baseHeight = 0.24;

  if (mapId === 'school') {
    return baseHeight;
  }

  if (mapId === 'minecraft') {
    const gx = Math.max(-16, Math.min(15, Math.floor(x)));
    const gz = Math.max(-16, Math.min(15, Math.floor(z)));
    const level = getMinecraftVoxelLevel(gx, gz);
    return baseHeight + level * 0.56;
  }

  if (mapId === 'mirage') {
    // Raised A-Site platform (West / North-West)
    const inASite = x >= -13.8 && x <= -6.0 && z >= -13.6 && z <= -4.6;
    if (inASite) return baseHeight + 0.78;

    // A-Ramp sloping smoothly from south courtyard up onto A-Site
    if (x >= -10.8 && x <= -7.2 && z > -4.6 && z <= -1.4) {
      const t = 1 - clamp01((z - -4.6) / 3.2);
      return baseHeight + 0.78 * t;
    }

    // Iconic Mirage Stairs connecting Mid/Jungle up onto A-Site
    if (x > -6.0 && x <= -3.6 && z >= -8.5 && z <= -6.3) {
      const t = 1 - clamp01((x - -6.0) / 2.4);
      return baseHeight + 0.78 * t;
    }

    // Raised B-Site platform (East / North-East)
    const inBSite = x >= 6.4 && x <= 13.6 && z >= -13.4 && z <= -4.4;
    if (inBSite) return baseHeight + 0.68;

    // B-Ramp sloping smoothly up onto B-Site
    if (x >= 7.2 && x <= 10.6 && z > -4.4 && z <= -1.4) {
      const t = 1 - clamp01((z - -4.4) / 3.0);
      return baseHeight + 0.68 * t;
    }

    return baseHeight;
  }

  let hillSum = 0;

  for (const hill of HILLS) {
    const dx = (x - hill.x) / (hill.sigma * (hill.elongX ?? 1));
    const dz = (z - hill.z) / (hill.sigma * (hill.elongZ ?? 1));
    const d2 = dx * dx + dz * dz;
    hillSum += hill.height * Math.exp(-d2);
  }

  const ripple =
    0.16 * Math.sin(x * 0.42 + 0.4) * Math.cos(z * 0.36 - 0.3) +
    0.08 * Math.sin(x * 0.85 - z * 0.72);

  const distToPlaza = Math.hypot(x - 0.6, z - 0.1);
  const plateauMask = smoothstep(3.4, 7.6, distToPlaza);

  return baseHeight + (hillSum + Math.max(0, ripple)) * plateauMask;
}

export function resolveAabbCollision(
  x: number,
  z: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): [number, number] {
  if (x > minX && x < maxX && z > minZ && z < maxZ) {
    const dLeft = Math.abs(x - minX);
    const dRight = Math.abs(maxX - x);
    const dTop = Math.abs(z - minZ);
    const dBot = Math.abs(maxZ - z);
    const minPen = Math.min(dLeft, dRight, dTop, dBot);
    if (minPen === dLeft) return [minX, z];
    if (minPen === dRight) return [maxX, z];
    if (minPen === dTop) return [x, minZ];
    return [x, maxZ];
  }
  return [x, z];
}

export function resolveWorldObstacles(
  x: number,
  z: number,
  mapId: MapId = 'hills',
): [number, number] {
  let rx = x;
  let rz = z;

  if (hasShopOnMap(mapId)) {
    [rx, rz] = resolveAabbCollision(
      rx,
      rz,
      SHOP_POS.x - 2.45,
      SHOP_POS.x + 2.45,
      SHOP_POS.z - 2.05,
      SHOP_POS.z + 2.15,
    );
    [rx, rz] = resolveAabbCollision(
      rx,
      rz,
      AMMO_CRATE_POS.x - 0.85,
      AMMO_CRATE_POS.x + 0.85,
      AMMO_CRATE_POS.z - 0.72,
      AMMO_CRATE_POS.z + 0.72,
    );
  }

  if (mapId === 'mirage') {
    const pad = 0.38;
    for (const box of MIRAGE_OBSTACLES) {
      [rx, rz] = resolveAabbCollision(
        rx,
        rz,
        box.minX - pad,
        box.maxX + pad,
        box.minZ - pad,
        box.maxZ + pad,
      );
    }
  } else if (mapId === 'minecraft') {
    const pad = 0.38;
    for (const box of MINECRAFT_OBSTACLES) {
      [rx, rz] = resolveAabbCollision(
        rx,
        rz,
        box.minX - pad,
        box.maxX + pad,
        box.minZ - pad,
        box.maxZ + pad,
      );
    }
  } else if (mapId === 'school') {
    const pad = 0.38;
    for (const box of SCHOOL_OBSTACLES) {
      [rx, rz] = resolveAabbCollision(
        rx,
        rz,
        box.minX - pad,
        box.maxX + pad,
        box.minZ - pad,
        box.maxZ + pad,
      );
    }
  }

  return [rx, rz];
}
