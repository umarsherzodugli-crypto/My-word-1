import * as THREE from 'three';
import {
  MAP_HALF,
  MAP_SIZE,
  getMinecraftVoxelLevel,
  groundHeightAt,
  isMinecraftPondCell,
} from '../shared/mapConstants';

export interface MinecraftMapAssets {
  group: THREE.Group;
  raycastTargets: THREE.Object3D[];
  gridOverlay: THREE.LineSegments;
  dispose: () => void;
}

function createPixelTexture(
  drawFn: (ctx: CanvasRenderingContext2D) => void,
  maxAnisotropy: number,
  size = 16,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  drawFn(ctx);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function hash2d(x: number, y: number, seed = 1): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function fillPixelNoise(
  ctx: CanvasRenderingContext2D,
  palette: string[],
  seed: number,
  size = 16,
) {
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = Math.floor(hash2d(x, y, seed) * palette.length) % palette.length;
      ctx.fillStyle = palette[idx];
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

export function createMinecraftMap(maxAnisotropy = 4): MinecraftMapAssets {
  const group = new THREE.Group();
  group.name = 'MinecraftMapGroup';

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // 1. Procedural 16x16 Voxel Pixel Textures
  const grassTopTex = track(
    createPixelTexture((ctx) => {
      fillPixelNoise(ctx, ['#5da137', '#67ad3f', '#52932e', '#74b84a'], 11);
    }, maxAnisotropy),
  );

  const dirtTex = track(
    createPixelTexture((ctx) => {
      fillPixelNoise(ctx, ['#7c5438', '#885d3f', '#6d482f', '#926748'], 23);
    }, maxAnisotropy),
  );

  const grassSideTex = track(
    createPixelTexture((ctx) => {
      fillPixelNoise(ctx, ['#7c5438', '#885d3f', '#6d482f', '#926748'], 23);
      const greens = ['#5da137', '#67ad3f', '#52932e'];
      for (let x = 0; x < 16; x++) {
        const depth = 3 + Math.floor(hash2d(x, 0, 31) * 3);
        for (let y = 0; y < depth; y++) {
          ctx.fillStyle = greens[(x + y) % greens.length];
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }, maxAnisotropy),
  );

  const cobbleTex = track(
    createPixelTexture((ctx) => {
      fillPixelNoise(ctx, ['#7d8287', '#6c7075', '#8f949a', '#5b5f64'], 41);
      ctx.fillStyle = '#4e5257';
      ctx.fillRect(0, 4, 16, 1);
      ctx.fillRect(0, 11, 16, 1);
      ctx.fillRect(6, 0, 1, 4);
      ctx.fillRect(11, 5, 1, 6);
      ctx.fillRect(4, 12, 1, 4);
    }, maxAnisotropy),
  );

  const planksTex = track(
    createPixelTexture((ctx) => {
      fillPixelNoise(ctx, ['#b6894f', '#a77b43', '#c2955a', '#9c713b'], 53);
      ctx.fillStyle = '#735027';
      for (const y of [0, 4, 8, 12]) {
        ctx.fillRect(0, y, 16, 1);
      }
      ctx.fillRect(7, 1, 1, 3);
      ctx.fillRect(13, 5, 1, 3);
      ctx.fillRect(4, 9, 1, 3);
      ctx.fillRect(10, 13, 1, 3);
    }, maxAnisotropy),
  );

  const logSideTex = track(
    createPixelTexture((ctx) => {
      fillPixelNoise(ctx, ['#694c2d', '#583f24', '#765634', '#4d361d'], 67);
      ctx.fillStyle = '#3f2b16';
      for (const x of [2, 6, 10, 14]) {
        ctx.fillRect(x, 0, 1, 16);
      }
    }, maxAnisotropy),
  );

  const logTopTex = track(
    createPixelTexture((ctx) => {
      ctx.fillStyle = '#624729';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#b98f58';
      ctx.fillRect(2, 2, 12, 12);
      ctx.fillStyle = '#9e7542';
      ctx.fillRect(4, 4, 8, 8);
      ctx.fillStyle = '#c9a16b';
      ctx.fillRect(6, 6, 4, 4);
    }, maxAnisotropy),
  );

  const leavesTex = track(
    createPixelTexture((ctx) => {
      fillPixelNoise(ctx, ['#387623', '#2e651c', '#458a2c', '#235015'], 79);
    }, maxAnisotropy),
  );

  const sandTex = track(
    createPixelTexture((ctx) => {
      fillPixelNoise(ctx, ['#e2d39d', '#d8c890', '#ebdcab', '#cbb982'], 89);
    }, maxAnisotropy),
  );

  const waterTex = track(
    createPixelTexture((ctx) => {
      fillPixelNoise(ctx, ['#2b7de9', '#388cf5', '#236fd4', '#4a9df8'], 97);
    }, maxAnisotropy),
  );

  const diamondOreTex = track(
    createPixelTexture((ctx) => {
      fillPixelNoise(ctx, ['#7a7e82', '#6d7175', '#868a8e'], 103);
      ctx.fillStyle = '#3be8f5';
      for (const [ox, oy] of [
        [3, 3],
        [4, 4],
        [10, 4],
        [11, 5],
        [5, 10],
        [6, 11],
        [11, 11],
      ]) {
        ctx.fillRect(ox, oy, 2, 2);
      }
    }, maxAnisotropy),
  );

  const goldOreTex = track(
    createPixelTexture((ctx) => {
      fillPixelNoise(ctx, ['#7a7e82', '#6d7175', '#868a8e'], 109);
      ctx.fillStyle = '#facc15';
      for (const [ox, oy] of [
        [2, 5],
        [9, 3],
        [6, 11],
        [12, 9],
      ]) {
        ctx.fillRect(ox, oy, 2, 2);
      }
    }, maxAnisotropy),
  );

  const tntSideTex = track(
    createPixelTexture((ctx) => {
      ctx.fillStyle = '#c9342b';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#a52720';
      for (let x = 0; x < 16; x += 2) {
        ctx.fillRect(x, 0, 1, 16);
      }
      ctx.fillStyle = '#f3f4f6';
      ctx.fillRect(0, 5, 16, 6);
      ctx.fillStyle = '#18181b';
      // Pixel "TNT"
      ctx.fillRect(2, 6, 3, 1);
      ctx.fillRect(3, 7, 1, 3);
      ctx.fillRect(6, 6, 1, 4);
      ctx.fillRect(7, 7, 1, 1);
      ctx.fillRect(8, 8, 1, 1);
      ctx.fillRect(9, 6, 1, 4);
      ctx.fillRect(11, 6, 3, 1);
      ctx.fillRect(12, 7, 1, 3);
    }, maxAnisotropy),
  );

  const craftTopTex = track(
    createPixelTexture((ctx) => {
      ctx.fillStyle = '#9c6c39';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#5c3c1b';
      ctx.fillRect(0, 0, 16, 1);
      ctx.fillRect(0, 15, 16, 1);
      ctx.fillRect(0, 0, 1, 16);
      ctx.fillRect(15, 0, 1, 16);
      for (const p of [5, 10]) {
        ctx.fillRect(p, 2, 1, 12);
        ctx.fillRect(2, p, 12, 1);
      }
    }, maxAnisotropy),
  );

  // Materials
  const dirtMat = track(new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 0.94 }));
  const grassSideMat = track(
    new THREE.MeshStandardMaterial({ map: grassSideTex, roughness: 0.9 }),
  );
  const grassTopMat = track(
    new THREE.MeshStandardMaterial({ map: grassTopTex, roughness: 0.88 }),
  );
  const grassBlockMats = [
    grassSideMat,
    grassSideMat,
    grassTopMat,
    dirtMat,
    grassSideMat,
    grassSideMat,
  ];

  const cobbleMat = track(new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.9 }));
  const planksMat = track(new THREE.MeshStandardMaterial({ map: planksTex, roughness: 0.82 }));
  const logSideMat = track(new THREE.MeshStandardMaterial({ map: logSideTex, roughness: 0.88 }));
  const logTopMat = track(new THREE.MeshStandardMaterial({ map: logTopTex, roughness: 0.84 }));
  const logBlockMats = [
    logSideMat,
    logSideMat,
    logTopMat,
    logTopMat,
    logSideMat,
    logSideMat,
  ];
  const leavesMat = track(new THREE.MeshStandardMaterial({ map: leavesTex, roughness: 0.88 }));
  const sandMat = track(new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.92 }));
  const waterMat = track(
    new THREE.MeshStandardMaterial({
      map: waterTex,
      roughness: 0.18,
      metalness: 0.12,
      transparent: true,
      opacity: 0.84,
    }),
  );
  const diamondMat = track(
    new THREE.MeshStandardMaterial({
      map: diamondOreTex,
      roughness: 0.72,
      metalness: 0.18,
    }),
  );
  const goldMat = track(
    new THREE.MeshStandardMaterial({
      map: goldOreTex,
      roughness: 0.7,
      metalness: 0.22,
    }),
  );
  const tntMat = track(new THREE.MeshStandardMaterial({ map: tntSideTex, roughness: 0.8 }));
  const craftMat = track(new THREE.MeshStandardMaterial({ map: craftTopTex, roughness: 0.8 }));
  const glassMat = track(
    new THREE.MeshStandardMaterial({
      color: '#bfe6ff',
      roughness: 0.15,
      metalness: 0.1,
      transparent: true,
      opacity: 0.55,
    }),
  );
  const torchStickMat = track(
    new THREE.MeshStandardMaterial({ color: '#6b4726', roughness: 0.9 }),
  );
  const torchFlameMat = track(
    new THREE.MeshStandardMaterial({
      color: '#fde047',
      emissive: '#f59e0b',
      emissiveIntensity: 1.6,
      roughness: 0.3,
    }),
  );
  const cloudMat = track(
    new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.85,
    }),
  );

  // 2. Plinth Base Skirt (keeps the 600x600 diorama clean at edges)
  const skirtBottomY = -2.2;
  const skirtGeo = track(new THREE.BoxGeometry(MAP_SIZE, 2.1, MAP_SIZE));
  const skirtMat = track(
    new THREE.MeshStandardMaterial({ color: '#5c4028', roughness: 0.94 }),
  );
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.position.y = skirtBottomY + 1.05;
  skirtMesh.receiveShadow = true;
  group.add(skirtMesh);

  const plinthGeo = track(new THREE.BoxGeometry(MAP_SIZE + 0.5, 0.38, MAP_SIZE + 0.5));
  const plinthMat = track(
    new THREE.MeshStandardMaterial({ color: '#272c34', roughness: 0.65, metalness: 0.12 }),
  );
  const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
  plinthMesh.position.y = skirtBottomY - 0.16;
  plinthMesh.receiveShadow = true;
  group.add(plinthMesh);

  // 3. Collect Voxel Instances by Block Type
  interface BlockPlacement {
    x: number;
    y: number;
    z: number;
    sx?: number;
    sy?: number;
    sz?: number;
  }

  const grassTops: BlockPlacement[] = [];
  const dirts: BlockPlacement[] = [];
  const cobbles: BlockPlacement[] = [];
  const planks: BlockPlacement[] = [];
  const logs: BlockPlacement[] = [];
  const leaves: BlockPlacement[] = [];
  const sands: BlockPlacement[] = [];
  const waters: BlockPlacement[] = [];
  const diamonds: BlockPlacement[] = [];
  const golds: BlockPlacement[] = [];
  const tnts: BlockPlacement[] = [];
  const crafts: BlockPlacement[] = [];
  const glasses: BlockPlacement[] = [];

  // 3a. 32x32 Voxel Terrain Columns
  const STEP_H = 0.56;
  for (let gx = -16; gx < 16; gx++) {
    for (let gz = -16; gz < 16; gz++) {
      const cx = gx + 0.5;
      const cz = gz + 0.5;
      const level = getMinecraftVoxelLevel(gx, gz);
      const topY = 0.24 + level * STEP_H;

      // Pond cells: sandy bed + translucent blue water top
      if (isMinecraftPondCell(gx, gz)) {
        sands.push({ x: cx, y: -0.05, z: cz, sy: 0.38 });
        waters.push({ x: cx, y: 0.12, z: cz, sy: 0.16 });
        continue;
      }

      // Sand shoreline around the pond
      const nearPond = gx >= 6 && gx <= 13 && gz >= 3 && gz <= 10;
      // Cobblestone village path from spawn (0.5, 9.5) up to house/watchtower
      const onPath =
        (gx >= 0 && gx <= 1 && gz >= -5 && gz <= 9) ||
        (gz === -5 && gx >= -4 && gx <= 7);

      // Foundation dirt column beneath raised steps
      if (topY > 0.25) {
        const fillerH = topY - 0.24;
        dirts.push({ x: cx, y: -0.04 + fillerH / 2, z: cz, sy: fillerH + 0.24 });
      }

      if (nearPond) {
        sands.push({ x: cx, y: topY - 0.24, z: cz, sy: 0.48 });
      } else if (onPath) {
        cobbles.push({ x: cx, y: topY - 0.24, z: cz, sy: 0.48 });
      } else {
        grassTops.push({ x: cx, y: topY - 0.24, z: cz, sy: 0.48 });
      }
    }
  }

  // 3b. Oak & Cobblestone House (x: -6..-2, z: -10..-6, ground y = 0.24)
  const houseBase = 0.24;
  for (let gx = -6; gx < -2; gx++) {
    for (let gz = -10; gz < -6; gz++) {
      const isEdge = gx === -6 || gx === -3 || gz === -10 || gz === -7;
      const isCorner = (gx === -6 || gx === -3) && (gz === -10 || gz === -7);
      const isDoor = gz === -7 && (gx === -5 || gx === -4);
      const isWindow =
        (gx === -6 || gx === -3) && (gz === -9 || gz === -8);

      if (!isEdge) continue;

      const cx = gx + 0.5;
      const cz = gz + 0.5;
      // Layer 0 (Cobble foundation)
      if (!isDoor) cobbles.push({ x: cx, y: houseBase + 0.45, z: cz, sy: 0.9 });
      // Layers 1..2 (Walls: Oak log corners, planks + glass windows)
      for (let h = 1; h <= 2; h++) {
        const py = houseBase + 0.45 + h * 0.9;
        if (isDoor && h === 1) continue;
        if (isCorner) {
          logs.push({ x: cx, y: py, z: cz, sy: 0.9 });
        } else if (isWindow && h === 1) {
          glasses.push({ x: cx, y: py, z: cz, sy: 0.9 });
        } else {
          planks.push({ x: cx, y: py, z: cz, sy: 0.9 });
        }
      }
    }
  }
  // House stepped plank roof
  for (let gx = -6; gx < -2; gx++) {
    for (let gz = -10; gz < -6; gz++) {
      planks.push({ x: gx + 0.5, y: houseBase + 3.0, z: gz + 0.5, sy: 0.6 });
    }
  }
  for (let gx = -5; gx < -3; gx++) {
    for (let gz = -9; gz < -7; gz++) {
      planks.push({ x: gx + 0.5, y: houseBase + 3.6, z: gz + 0.5, sy: 0.6 });
    }
  }
  // Crafting table & chest block beside house ([-2..-1, -8..-6])
  crafts.push({ x: -1.5, y: houseBase + 0.45, z: -7.5, sy: 0.9 });
  planks.push({ x: -1.5, y: houseBase + 0.45, z: -6.5, sy: 0.9 });

  // 3c. Cobblestone Watchtower (x: 6..10, z: -11..-7, ground y = 0.24)
  for (let gx = 6; gx < 10; gx++) {
    for (let gz = -11; gz < -7; gz++) {
      const isEdge = gx === 6 || gx === 9 || gz === -11 || gz === -8;
      if (!isEdge) continue;
      const cx = gx + 0.5;
      const cz = gz + 0.5;
      for (let h = 0; h < 4; h++) {
        const isArch = h === 0 && gz === -8 && (gx === 7 || gx === 8);
        if (isArch) continue;
        cobbles.push({ x: cx, y: houseBase + 0.45 + h * 0.9, z: cz, sy: 0.9 });
      }
      // Battlement crenellations on corners
      if ((gx === 6 || gx === 9) && (gz === -11 || gz === -8)) {
        cobbles.push({ x: cx, y: houseBase + 4.0, z: cz, sy: 0.8 });
      }
    }
  }
  // TNT stack beside watchtower
  tnts.push({ x: 5.5, y: houseBase + 0.45, z: -7.5, sy: 0.9 });
  tnts.push({ x: 5.5, y: houseBase + 1.35, z: -7.5, sy: 0.9 });

  // 3d. North-West Stone & Diamond/Gold Ore Cliff ([-14..-11, -14..-11] on level 2)
  const cliffBase = groundHeightAt(-12.5, -12.5, 'minecraft');
  for (let gx = -14; gx < -11; gx++) {
    for (let gz = -14; gz < -11; gz++) {
      const cx = gx + 0.5;
      const cz = gz + 0.5;
      for (let h = 0; h < 3; h++) {
        if (h === 2 && gx === -14 && gz === -14) continue;
        const py = cliffBase + 0.45 + h * 0.9;
        if (h === 1 && gx === -12 && gz === -12) {
          diamonds.push({ x: cx, y: py, z: cz, sy: 0.9 });
        } else if (h === 0 && gx === -12 && gz === -13) {
          diamonds.push({ x: cx, y: py, z: cz, sy: 0.9 });
        } else if (h === 1 && gx === -13 && gz === -12) {
          golds.push({ x: cx, y: py, z: cz, sy: 0.9 });
        } else {
          cobbles.push({ x: cx, y: py, z: cz, sy: 0.9 });
        }
      }
    }
  }

  // 3e. Blocky Minecraft Oak Trees
  const treeCenters: Array<[number, number]> = [
    [-11.5, -2.5],
    [11.5, -12.5],
    [-9.5, 4.5],
    [4.5, 11.5],
    [-1.5, -13.5],
  ];
  for (const [tx, tz] of treeCenters) {
    const ty = groundHeightAt(tx, tz, 'minecraft');
    // 3-block tall trunk
    for (let h = 0; h < 3; h++) {
      logs.push({ x: tx, y: ty + 0.45 + h * 0.9, z: tz, sy: 0.9 });
    }
    // Lower 3x3 leaves canopy
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (dx === 0 && dz === 0) continue;
        leaves.push({ x: tx + dx, y: ty + 2.7, z: tz + dz, sy: 0.9 });
      }
    }
    // Mid 3x3 leaves + top cross
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        leaves.push({ x: tx + dx, y: ty + 3.6, z: tz + dz, sy: 0.9 });
      }
    }
    leaves.push({ x: tx, y: ty + 4.5, z: tz, sy: 0.9 });
    leaves.push({ x: tx + 1, y: ty + 4.5, z: tz, sy: 0.9 });
    leaves.push({ x: tx - 1, y: ty + 4.5, z: tz, sy: 0.9 });
    leaves.push({ x: tx, y: ty + 4.5, z: tz + 1, sy: 0.9 });
    leaves.push({ x: tx, y: ty + 4.5, z: tz - 1, sy: 0.9 });
  }

  // 4. Build InstancedMesh Batches
  const unitBoxGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const raycastTargets: THREE.Object3D[] = [];
  const dummy = new THREE.Object3D();

  const buildInstanced = (
    items: BlockPlacement[],
    material: THREE.Material | THREE.Material[],
    castShadow: boolean,
    raycastable: boolean,
  ) => {
    if (items.length === 0) return;
    const mesh = new THREE.InstancedMesh(unitBoxGeo, material, items.length);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    if (raycastable) {
      raycastTargets.push(mesh);
    }
  };

  buildInstanced(grassTops, grassBlockMats, false, true);
  buildInstanced(dirts, dirtMat, true, true);
  buildInstanced(cobbles, cobbleMat, true, true);
  buildInstanced(planks, planksMat, true, true);
  buildInstanced(logs, logBlockMats, true, true);
  buildInstanced(leaves, leavesMat, true, true);
  buildInstanced(sands, sandMat, false, true);
  buildInstanced(waters, waterMat, false, false);
  buildInstanced(diamonds, diamondMat, true, true);
  buildInstanced(golds, goldMat, true, true);
  buildInstanced(tnts, tntMat, true, true);
  buildInstanced(crafts, craftMat, true, true);
  buildInstanced(glasses, glassMat, false, true);

  // 5. Glowing Pixel Torches beside House Door & Watchtower
  const stickGeo = track(new THREE.BoxGeometry(0.14, 0.56, 0.14));
  const flameGeo = track(new THREE.BoxGeometry(0.18, 0.18, 0.18));
  const torchCoords: Array<[number, number, number]> = [
    [-5.4, houseBase + 2.1, -6.9],
    [-2.6, houseBase + 2.1, -6.9],
    [6.6, houseBase + 2.1, -7.9],
    [9.4, houseBase + 2.1, -7.9],
  ];
  for (const [tx, ty, tz] of torchCoords) {
    const stick = new THREE.Mesh(stickGeo, torchStickMat);
    stick.position.set(tx, ty, tz);
    const flame = new THREE.Mesh(flameGeo, torchFlameMat);
    flame.position.set(tx, ty + 0.34, tz);
    group.add(stick, flame);
  }

  // 6. Floating Blocky Minecraft Clouds high in the sky
  const cloudBlocks: Array<[number, number, number, number, number]> = [
    [-10, 18, -8, 6, 3],
    [4, 19, -12, 7, 4],
    [-6, 18.5, 9, 5, 3],
    [9, 19.5, 7, 6, 3],
  ];
  for (const [cx, cy, cz, cw, cd] of cloudBlocks) {
    const cloud = new THREE.Mesh(track(new THREE.BoxGeometry(cw, 0.7, cd)), cloudMat);
    cloud.position.set(cx, cy, cz);
    group.add(cloud);
  }

  // 7. Voxel Block Grid Overlay
  const gridLineVerts: number[] = [];
  for (let gx = -MAP_HALF; gx <= MAP_HALF; gx += 2) {
    for (let gz = -MAP_HALF; gz < MAP_HALF; gz += 1) {
      gridLineVerts.push(gx, groundHeightAt(gx, gz, 'minecraft') + 0.03, gz);
      gridLineVerts.push(gx, groundHeightAt(gx, gz + 1, 'minecraft') + 0.03, gz + 1);
    }
  }
  for (let gz = -MAP_HALF; gz <= MAP_HALF; gz += 2) {
    for (let gx = -MAP_HALF; gx < MAP_HALF; gx += 1) {
      gridLineVerts.push(gx, groundHeightAt(gx, gz, 'minecraft') + 0.03, gz);
      gridLineVerts.push(gx + 1, groundHeightAt(gx + 1, gz, 'minecraft') + 0.03, gz);
    }
  }
  const gridGeo = track(new THREE.BufferGeometry());
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridLineVerts, 3));
  const gridMat = track(
    new THREE.LineBasicMaterial({
      color: '#1e3a1e',
      transparent: true,
      opacity: 0.22,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const gridOverlay = new THREE.LineSegments(gridGeo, gridMat);
  gridOverlay.visible = false;
  group.add(gridOverlay);

  const dispose = () => {
    for (const item of disposables) {
      item.dispose();
    }
  };

  return { group, raycastTargets, gridOverlay, dispose };
}
