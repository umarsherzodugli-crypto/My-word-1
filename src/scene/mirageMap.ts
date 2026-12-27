import * as THREE from 'three';
import {
  MAP_HALF,
  MAP_SIZE,
  groundHeightAt,
} from '../shared/mapConstants';

export interface MirageMapAssets {
  group: THREE.Group;
  raycastTargets: THREE.Object3D[];
  gridOverlay: THREE.LineSegments;
  dispose: () => void;
}

function createSandstoneTileTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d6bc93';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle weathered sandstone blocks
  const tileW = 64;
  const tileH = 32;
  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * 32;
    for (let col = -1; col < 5; col++) {
      const shade = 205 + ((row * 17 + col * 29) % 24) - 12;
      ctx.fillStyle = `rgb(${shade}, ${Math.round(shade * 0.87)}, ${Math.round(shade * 0.67)})`;
      ctx.fillRect(col * tileW + offset + 2, row * tileH + 2, tileW - 4, tileH - 4);
    }
  }

  // Subtle dusty grain
  ctx.fillStyle = 'rgba(120, 92, 58, 0.08)';
  for (let i = 0; i < 160; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillRect(x, y, 3, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createSiteMarkerTexture(letter: 'A' | 'B'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d9be95';
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = '#a83c2b';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 104, 104);

  ctx.fillStyle = '#a83c2b';
  ctx.font = '800 72px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 64, 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createAwningTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const stripes = 6;
  const w = 128 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#b84a32' : '#f1e4ce';
    ctx.fillRect(i * w, 0, w, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createMirageMap(maxAnisotropy = 4): MirageMapAssets {
  const group = new THREE.Group();
  group.name = 'MirageMapGroup';

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const raycastTargets: THREE.Object3D[] = [];

  // 1. Sculpted Mirage Floor (A-Site & B-Site elevated platforms + ramps + Stairs)
  const segments = 64;
  const groundGeo = track(new THREE.PlaneGeometry(MAP_SIZE, MAP_SIZE, segments, segments));
  groundGeo.rotateX(-Math.PI / 2);

  const posAttr = groundGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const sandColor = new THREE.Color('#dec59e');
  const midColor = new THREE.Color('#d4b990');
  const siteColor = new THREE.Color('#cdb086');
  const tempColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = groundHeightAt(x, z, 'mirage');
    posAttr.setY(i, y);

    if (y > 0.5) {
      tempColor.copy(siteColor);
    } else if (Math.abs(x) < 3.4 && z >= -12 && z <= 4) {
      tempColor.copy(midColor);
    } else {
      tempColor.copy(sandColor);
    }
    colors[i * 3] = tempColor.r;
    colors[i * 3 + 1] = tempColor.g;
    colors[i * 3 + 2] = tempColor.b;
  }
  groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  groundGeo.computeVertexNormals();

  const floorTex = track(createSandstoneTileTexture(maxAnisotropy));
  const groundMat = track(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.02,
    }),
  );
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);
  raycastTargets.push(groundMesh);

  // Tabletop sandstone plinth skirt (consistent with diorama presentation)
  const skirtBottomY = -2.2;
  const skirtGeo = track(new THREE.BoxGeometry(MAP_SIZE, 2.44, MAP_SIZE));
  const skirtMat = track(
    new THREE.MeshStandardMaterial({ color: '#9c7c57', roughness: 0.92 }),
  );
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.position.y = skirtBottomY + 1.22;
  skirtMesh.receiveShadow = true;
  group.add(skirtMesh);

  const plinthGeo = track(new THREE.BoxGeometry(MAP_SIZE + 0.5, 0.38, MAP_SIZE + 0.5));
  const plinthMat = track(
    new THREE.MeshStandardMaterial({ color: '#343b44', roughness: 0.65, metalness: 0.12 }),
  );
  const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
  plinthMesh.position.y = skirtBottomY - 0.16;
  plinthMesh.receiveShadow = true;
  group.add(plinthMesh);

  // Shared Architectural Materials
  const adobeWallMat = track(
    new THREE.MeshStandardMaterial({ color: '#e2caa4', roughness: 0.86, metalness: 0.02 }),
  );
  const trimStoneMat = track(
    new THREE.MeshStandardMaterial({ color: '#bfa179', roughness: 0.88, metalness: 0.02 }),
  );
  const timberMat = track(
    new THREE.MeshStandardMaterial({ color: '#5c3b24', roughness: 0.84, metalness: 0.04 }),
  );
  const woodCrateMat = track(
    new THREE.MeshStandardMaterial({ color: '#9f6c3d', roughness: 0.78, metalness: 0.05 }),
  );
  const milCrateMat = track(
    new THREE.MeshStandardMaterial({ color: '#4c5c48', roughness: 0.74, metalness: 0.12 }),
  );
  const darkRecessMat = track(
    new THREE.MeshStandardMaterial({ color: '#261e19', roughness: 0.92 }),
  );
  const vanBodyMat = track(
    new THREE.MeshStandardMaterial({ color: '#536270', roughness: 0.52, metalness: 0.4 }),
  );
  const vanTireMat = track(
    new THREE.MeshStandardMaterial({ color: '#1b1f24', roughness: 0.88 }),
  );
  const awningTex = track(createAwningTexture(maxAnisotropy));
  const awningMat = track(
    new THREE.MeshStandardMaterial({
      map: awningTex,
      roughness: 0.85,
      side: THREE.DoubleSide,
    }),
  );

  // Helper to add solid raycastable sandstone block aligned to minX..maxX, minZ..maxZ
  const addBox = (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    bottomY: number,
    height: number,
    mat: THREE.Material,
    castShadow = true,
  ) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(w, height, d)), mat);
    mesh.position.set((minX + maxX) / 2, bottomY + height / 2, (minZ + maxZ) / 2);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    raycastTargets.push(mesh);
    return mesh;
  };

  // Visual Mirage Stairs steps (x: -6.0..-3.6, z: -8.5..-6.3)
  const stairSteps = 6;
  for (let s = 0; s < stairSteps; s++) {
    const x0 = -6.0 + (s / stairSteps) * 2.4;
    const x1 = -6.0 + ((s + 1) / stairSteps) * 2.4;
    const h = 0.78 * (1 - s / stairSteps);
    addBox(x0, x1, -8.5, -6.3, 0.24, Math.max(0.12, h), trimStoneMat);
  }

  // 2. Palace / A-Site Walls & A-Site Cover (Triple Box & Firebox)
  // Palace back wall & North A wall
  addBox(-15.6, -13.9, -14.8, -5.2, 0.24, 4.1, adobeWallMat);
  addBox(-15.6, -5.2, -15.5, -13.9, 0.24, 4.1, adobeWallMat);
  // Decorative timber lintels & dark palace doorway arch
  addBox(-13.95, -13.75, -11.5, -8.2, 1.02, 2.2, darkRecessMat, false);
  addBox(-14.0, -13.7, -11.8, -7.9, 3.2, 0.25, timberMat);
  // Terracotta parapet cap
  addBox(-15.7, -13.8, -14.9, -5.1, 4.34, 0.22, trimStoneMat);
  addBox(-15.7, -5.1, -15.6, -13.8, 4.34, 0.22, trimStoneMat);

  // Site A painted sign on north A-site wall
  const signAMat = track(
    new THREE.MeshStandardMaterial({ map: track(createSiteMarkerTexture('A')), roughness: 0.8 }),
  );
  const signA = new THREE.Mesh(track(new THREE.PlaneGeometry(1.1, 1.1)), signAMat);
  signA.position.set(-10.4, 2.55, -13.86);
  group.add(signA);

  // A-Site Triple Box (two-tier cover stack at [-11.4..-9.5, -9.2..-7.5])
  const aSiteY = 1.02;
  addBox(-11.4, -9.5, -9.2, -7.5, aSiteY, 1.12, woodCrateMat);
  addBox(-11.2, -9.7, -9.0, -7.9, aSiteY + 1.12, 0.92, milCrateMat);
  // A-Site Firebox ([-8.2..-6.9, -11.6..-10.3])
  addBox(-8.2, -6.9, -11.6, -10.3, aSiteY, 1.18, woodCrateMat);

  // Connector / Jungle dividing wall (gap at z: -8.5..-6.3 for Stairs, and z: -4.2..-1.8 for Connector)
  addBox(-5.8, -4.6, -12.2, -8.6, 0.24, 3.2, adobeWallMat);
  addBox(-5.8, -4.6, -6.2, -4.2, 0.24, 3.2, adobeWallMat);
  addBox(-5.9, -4.5, -12.3, -8.5, 3.44, 0.2, trimStoneMat);
  addBox(-5.9, -4.5, -6.3, -4.1, 3.44, 0.2, trimStoneMat);

  // 3. Mid Sniper's Nest (Window) Fortress Wall & Top-Mid Crates
  // Left & right pillars + lower sill + top lintel forming iconic Sniper Window
  addBox(-3.2, -1.0, -15.4, -13.2, 0.24, 4.2, adobeWallMat);
  addBox(1.4, 3.6, -15.4, -13.2, 0.24, 4.2, adobeWallMat);
  addBox(-1.0, 1.4, -15.4, -13.2, 0.24, 1.85, adobeWallMat); // window sill wall
  addBox(-1.0, 1.4, -15.4, -13.2, 3.35, 1.09, adobeWallMat); // top lintel
  addBox(-1.05, 1.45, -15.35, -15.1, 2.09, 1.26, darkRecessMat, false); // window shadow interior
  addBox(-3.3, 3.7, -15.5, -13.1, 4.44, 0.24, trimStoneMat);

  // Top-Mid stacked crates ([-2.2..-0.6, -6.2..-4.8])
  addBox(-2.2, -0.6, -6.2, -4.8, 0.24, 1.08, woodCrateMat);
  addBox(-2.0, -0.9, -6.0, -5.0, 1.32, 0.84, milCrateMat);

  // 4. Mid-to-B Short Divider & B-Site Market / Van
  addBox(4.8, 5.9, -11.8, -8.0, 0.24, 3.2, adobeWallMat);
  addBox(4.7, 6.0, -11.9, -7.9, 3.44, 0.2, trimStoneMat);

  // B-Site Market / Apartments Perimeter Walls
  addBox(6.2, 15.5, -15.5, -13.8, 0.24, 4.1, adobeWallMat);
  addBox(13.8, 15.5, -14.0, -4.2, 0.24, 4.1, adobeWallMat);
  addBox(6.1, 15.6, -15.6, -13.7, 4.34, 0.22, trimStoneMat);
  addBox(13.7, 15.6, -14.1, -4.1, 4.34, 0.22, trimStoneMat);

  // Site B painted marker
  const signBMat = track(
    new THREE.MeshStandardMaterial({ map: track(createSiteMarkerTexture('B')), roughness: 0.8 }),
  );
  const signB = new THREE.Mesh(track(new THREE.PlaneGeometry(1.1, 1.1)), signBMat);
  signB.position.set(13.76, 2.5, -9.2);
  signB.rotation.y = -Math.PI / 2;
  group.add(signB);

  // B-Site Armored Van ([9.2..12.2, -9.8..-7.9] on B-Site y = 0.92)
  const bSiteY = 0.92;
  // Cargo box + Cab
  addBox(9.9, 12.15, -9.75, -7.95, bSiteY + 0.28, 1.32, vanBodyMat);
  addBox(9.2, 9.95, -9.65, -8.05, bSiteY + 0.28, 0.96, vanBodyMat);
  // Dark windshield
  addBox(9.18, 9.5, -9.55, -8.15, bSiteY + 0.82, 0.36, darkRecessMat, false);
  // 4 Wheels
  const wheelGeo = track(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 12));
  wheelGeo.rotateX(Math.PI / 2);
  const wheelPositions: Array<[number, number]> = [
    [9.65, -7.92],
    [11.6, -7.92],
    [9.65, -9.78],
    [11.6, -9.78],
  ];
  for (const [wx, wz] of wheelPositions) {
    const wheel = new THREE.Mesh(wheelGeo, vanTireMat);
    wheel.position.set(wx, bSiteY + 0.28, wz);
    wheel.castShadow = true;
    group.add(wheel);
  }

  // B-Site Cover Crates ([7.4..8.8, -7.0..-5.7])
  addBox(7.4, 8.8, -7.0, -5.7, bSiteY, 1.08, woodCrateMat);
  addBox(7.6, 8.5, -6.8, -5.9, bSiteY + 1.08, 0.72, milCrateMat);

  // Market Canvas Awning near B-Site wall
  const bAwning = new THREE.Mesh(track(new THREE.PlaneGeometry(3.2, 1.5)), awningMat);
  bAwning.position.set(10.8, 3.05, -13.15);
  bAwning.rotation.x = Math.PI / 2 - 0.32;
  bAwning.castShadow = true;
  group.add(bAwning);

  // 5. Courtyard Side Colonnade Walls, Awning & Cover Crates
  addBox(-11.6, -9.8, 7.4, 9.0, 0.24, 1.15, woodCrateMat);
  addBox(-11.3, -10.2, 7.7, 8.7, 1.39, 0.82, milCrateMat);
  addBox(7.6, 9.4, 6.8, 8.5, 0.24, 1.15, woodCrateMat);

  // West & East Side Walls with market awnings
  addBox(-15.4, -13.8, 3.5, 12.8, 0.24, 3.5, adobeWallMat);
  addBox(-15.5, -13.7, 3.4, 12.9, 3.74, 0.2, trimStoneMat);
  addBox(13.8, 15.4, 3.5, 12.8, 0.24, 3.5, adobeWallMat);
  addBox(13.7, 15.5, 3.4, 12.9, 3.74, 0.2, trimStoneMat);

  const westAwning = new THREE.Mesh(track(new THREE.PlaneGeometry(3.8, 1.4)), awningMat);
  westAwning.position.set(-13.2, 2.75, 8.1);
  westAwning.rotation.y = Math.PI / 2;
  westAwning.rotation.order = 'YXZ';
  westAwning.rotation.x = Math.PI / 2 - 0.34;
  group.add(westAwning);

  // 6. Desert Palm Trees (positioned right alongside perimeter walls)
  const trunkGeo = track(new THREE.CylinderGeometry(0.14, 0.22, 3.4, 7));
  const palmMat = track(
    new THREE.MeshStandardMaterial({ color: '#7e5a3c', roughness: 0.9 }),
  );
  const frondGeo = track(new THREE.ConeGeometry(1.15, 0.65, 6));
  const frondMat = track(
    new THREE.MeshStandardMaterial({ color: '#4f7a38', roughness: 0.82 }),
  );
  const palmLocations: Array<[number, number]> = [
    [-12.8, 13.8],
    [12.8, 13.8],
    [-4.2, -14.2],
    [4.4, -14.2],
  ];
  for (const [px, pz] of palmLocations) {
    const py = groundHeightAt(px, pz, 'mirage');
    const trunk = new THREE.Mesh(trunkGeo, palmMat);
    trunk.position.set(px, py + 1.7, pz);
    trunk.castShadow = true;
    const crown = new THREE.Mesh(frondGeo, frondMat);
    crown.position.set(px, py + 3.45, pz);
    crown.castShadow = true;
    group.add(trunk, crown);
  }

  // 7. Toggleable Tactical Grid Overlay
  const gridLineVerts: number[] = [];
  const step = 2;
  const subStep = 1;
  for (let gx = -MAP_HALF; gx <= MAP_HALF; gx += step) {
    for (let gz = -MAP_HALF; gz < MAP_HALF; gz += subStep) {
      gridLineVerts.push(gx, groundHeightAt(gx, gz, 'mirage') + 0.03, gz);
      gridLineVerts.push(gx, groundHeightAt(gx, gz + subStep, 'mirage') + 0.03, gz + subStep);
    }
  }
  for (let gz = -MAP_HALF; gz <= MAP_HALF; gz += step) {
    for (let gx = -MAP_HALF; gx < MAP_HALF; gx += subStep) {
      gridLineVerts.push(gx, groundHeightAt(gx, gz, 'mirage') + 0.03, gz);
      gridLineVerts.push(gx + subStep, groundHeightAt(gx + subStep, gz, 'mirage') + 0.03, gz);
    }
  }
  const gridGeo = track(new THREE.BufferGeometry());
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridLineVerts, 3));
  const gridMat = track(
    new THREE.LineBasicMaterial({
      color: '#4a3723',
      transparent: true,
      opacity: 0.2,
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
