import * as THREE from 'three';
import { MAP_HALF, SHOP_POS, groundHeightAt, pathCenterXAtZ } from './terrain';

export interface EnvironmentPropsAssets {
  group: THREE.Group;
  dispose: () => void;
}

// Deterministic pseudo-random generator for reproducible scenic placement
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createEnvironmentProps(): EnvironmentPropsAssets {
  const group = new THREE.Group();
  group.name = 'EnvironmentProps';

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const rand = mulberry32(4219);

  // 1. Collect valid tree spots (avoiding shop clearing and footpath)
  const treeSpots: Array<{ x: number; z: number; scale: number; rot: number }> = [];
  let attempts = 0;
  while (treeSpots.length < 34 && attempts < 500) {
    attempts++;
    const x = (rand() - 0.5) * (MAP_HALF * 1.82);
    const z = (rand() - 0.5) * (MAP_HALF * 1.82);

    // Keep clear of central shop & front yard
    const dShop = Math.hypot(x - SHOP_POS.x, z - SHOP_POS.z);
    if (dShop < 4.8) continue;

    // Keep clear of winding footpath
    if (z > 0.5) {
      const px = pathCenterXAtZ(z);
      if (Math.abs(x - px) < 2.1) continue;
    }

    // Ensure minimum spacing between trees
    let tooClose = false;
    for (const s of treeSpots) {
      if (Math.hypot(x - s.x, z - s.z) < 2.2) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    treeSpots.push({
      x,
      z,
      scale: 0.85 + rand() * 0.3, // +-15% around 1.0
      rot: rand() * Math.PI * 2,
    });
  }

  // Composite 4-part pine/spruce trees rendered with InstancedMesh (trunk + 3 foliage tiers)
  const treeCount = treeSpots.length;
  const trunkGeo = track(new THREE.CylinderGeometry(0.11, 0.17, 0.9, 7));
  trunkGeo.translate(0, 0.45, 0); // bottom-center pivot
  const trunkMat = track(
    new THREE.MeshStandardMaterial({ color: '#6b4c35', roughness: 0.9 }),
  );

  const tier1Geo = track(new THREE.ConeGeometry(0.86, 1.35, 7));
  tier1Geo.translate(0, 1.35, 0);
  const tier2Geo = track(new THREE.ConeGeometry(0.68, 1.15, 7));
  tier2Geo.translate(0, 2.0, 0);
  const tier3Geo = track(new THREE.ConeGeometry(0.46, 0.92, 7));
  tier3Geo.translate(0, 2.58, 0);

  const foliageMat = track(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.84,
      metalness: 0.02,
      flatShading: true,
    }),
  );

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const tier1 = new THREE.InstancedMesh(tier1Geo, foliageMat, treeCount);
  const tier2 = new THREE.InstancedMesh(tier2Geo, foliageMat, treeCount);
  const tier3 = new THREE.InstancedMesh(tier3Geo, foliageMat, treeCount);

  for (const inst of [trunks, tier1, tier2, tier3]) {
    inst.castShadow = true;
    inst.receiveShadow = true;
    group.add(inst);
  }

  const dummy = new THREE.Object3D();
  const foliagePalette = [0x3d7a47, 0x478a4e, 0x346b3e, 0x529452];
  const tempColor = new THREE.Color();

  for (let i = 0; i < treeCount; i++) {
    const spot = treeSpots[i];
    const y = groundHeightAt(spot.x, spot.z) - 0.05; // seat trunk slightly into slope
    dummy.position.set(spot.x, y, spot.z);
    dummy.rotation.set(0, spot.rot, 0);
    dummy.scale.setScalar(spot.scale);
    dummy.updateMatrix();

    trunks.setMatrixAt(i, dummy.matrix);
    tier1.setMatrixAt(i, dummy.matrix);
    tier2.setMatrixAt(i, dummy.matrix);
    tier3.setMatrixAt(i, dummy.matrix);

    const baseHex = foliagePalette[i % foliagePalette.length];
    tempColor.setHex(baseHex);
    tier1.setColorAt(i, tempColor);
    tempColor.offsetHSL(0, 0.02, 0.03);
    tier2.setColorAt(i, tempColor);
    tempColor.offsetHSL(0, 0.02, 0.04);
    tier3.setColorAt(i, tempColor);
  }

  for (const inst of [trunks, tier1, tier2, tier3]) {
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
  }

  // 2. Faceted hillside boulders (InstancedMesh)
  const rockSpots: Array<{ x: number; z: number; sx: number; sy: number; sz: number; rot: number }> = [];
  let rockAttempts = 0;
  while (rockSpots.length < 24 && rockAttempts < 400) {
    rockAttempts++;
    const x = (rand() - 0.5) * (MAP_HALF * 1.8);
    const z = (rand() - 0.5) * (MAP_HALF * 1.8);

    const dShop = Math.hypot(x - SHOP_POS.x, z - SHOP_POS.z);
    if (dShop < 4.5) continue;

    if (z > 0.5 && Math.abs(x - pathCenterXAtZ(z)) < 1.8) continue;

    const h = groundHeightAt(x, z);
    // Prefer hillsides and ridges
    if (h < 0.7 && rand() < 0.65) continue;

    rockSpots.push({
      x,
      z,
      sx: 0.42 + rand() * 0.45,
      sy: 0.32 + rand() * 0.38,
      sz: 0.4 + rand() * 0.44,
      rot: rand() * Math.PI * 2,
    });
  }

  const rockGeo = track(new THREE.DodecahedronGeometry(0.68, 0));
  const rockMat = track(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true,
    }),
  );
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockSpots.length);
  rocks.castShadow = true;
  rocks.receiveShadow = true;

  const rockPalette = [0x8c8d8f, 0x7b7e82, 0x99958c, 0x6f7479];
  for (let i = 0; i < rockSpots.length; i++) {
    const r = rockSpots[i];
    const y = groundHeightAt(r.x, r.z) + r.sy * 0.16;
    dummy.position.set(r.x, y, r.z);
    dummy.rotation.set(rand() * 0.4, r.rot, rand() * 0.4);
    dummy.scale.set(r.sx, r.sy, r.sz);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);

    tempColor.setHex(rockPalette[i % rockPalette.length]);
    rocks.setColorAt(i, tempColor);
  }
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  group.add(rocks);

  // 3. Wooden trail signpost near the path curve
  const signZ = 6.8;
  const signX = pathCenterXAtZ(signZ) - 1.35;
  const signY = groundHeightAt(signX, signZ);
  const signpostGroup = new THREE.Group();
  signpostGroup.position.set(signX, signY, signZ);

  const woodMat = track(new THREE.MeshStandardMaterial({ color: '#6b4930', roughness: 0.8 }));
  const plankMat = track(new THREE.MeshStandardMaterial({ color: '#d8b484', roughness: 0.75 }));

  const postGeo = track(new THREE.CylinderGeometry(0.06, 0.075, 1.35, 8));
  const post = new THREE.Mesh(postGeo, woodMat);
  post.position.y = 0.67;
  post.castShadow = true;
  signpostGroup.add(post);

  const arrowGeo = track(new THREE.BoxGeometry(0.75, 0.2, 0.06));
  const arrow1 = new THREE.Mesh(arrowGeo, plankMat);
  arrow1.position.set(0.24, 1.15, 0);
  arrow1.rotation.y = -0.35;
  arrow1.castShadow = true;
  signpostGroup.add(arrow1);

  const arrow2 = new THREE.Mesh(arrowGeo, plankMat);
  arrow2.position.set(-0.2, 0.88, 0.04);
  arrow2.rotation.y = 0.5;
  arrow2.castShadow = true;
  signpostGroup.add(arrow2);

  group.add(signpostGroup);

  // 4. Low timber fence segments flanking the shop clearing entrance
  const fenceGroup = new THREE.Group();
  const fencePostGeo = track(new THREE.BoxGeometry(0.11, 0.65, 0.11));
  const fenceRailGeo = track(new THREE.BoxGeometry(1.5, 0.08, 0.06));

  const fencePositions: Array<{ x: number; z: number; rotY: number }> = [
    { x: -1.75, z: 2.35, rotY: 0.12 },
    { x: 3.35, z: 2.35, rotY: -0.14 },
  ];

  for (const fp of fencePositions) {
    const seg = new THREE.Group();
    const fy = groundHeightAt(fp.x, fp.z);
    seg.position.set(fp.x, fy, fp.z);
    seg.rotation.y = fp.rotY;

    const pLeft = new THREE.Mesh(fencePostGeo, woodMat);
    pLeft.position.set(-0.68, 0.32, 0);
    pLeft.castShadow = true;
    const pRight = new THREE.Mesh(fencePostGeo, woodMat);
    pRight.position.set(0.68, 0.32, 0);
    pRight.castShadow = true;

    const rTop = new THREE.Mesh(fenceRailGeo, plankMat);
    rTop.position.set(0, 0.5, 0);
    rTop.castShadow = true;
    const rBot = new THREE.Mesh(fenceRailGeo, plankMat);
    rBot.position.set(0, 0.26, 0);
    rBot.castShadow = true;

    seg.add(pLeft, pRight, rTop, rBot);
    fenceGroup.add(seg);
  }
  group.add(fenceGroup);

  const dispose = () => {
    for (const item of disposables) {
      item.dispose();
    }
  };

  return { group, dispose };
}
