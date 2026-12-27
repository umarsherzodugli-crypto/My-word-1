import * as THREE from 'three';
import {
  MAP_HALF,
  MAP_SIZE,
  SCHOOL_WALLS,
  groundHeightAt,
} from '../shared/mapConstants';

export interface SchoolMapAssets {
  group: THREE.Group;
  raycastTargets: THREE.Object3D[];
  gridOverlay: THREE.LineSegments;
  dispose: () => void;
}

function createCyanDiamondTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#29b6f6';
  ctx.fillRect(0, 0, 128, 128);

  // Subtle rotated light-blue squares matching the reference exterior tiles
  ctx.fillStyle = '#5fd0ff';
  const centers = [
    [32, 32],
    [96, 96],
    [96, 32],
    [32, 96],
  ];
  for (let i = 0; i < centers.length; i++) {
    const [cx, cy] = centers[i];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = i % 2 === 0 ? '#5fd0ff' : '#3fc1f9';
    ctx.fillRect(-10, -10, 20, 20);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createTerrazzoTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d3b888';
  ctx.fillRect(0, 0, 256, 256);

  const specks = ['#b59766', '#e4cca0', '#8c6f47', '#f0dec0', '#9f8258'];
  for (let i = 0; i < 650; i++) {
    const x = (i * 73 + (i % 7) * 19) % 256;
    const y = (i * 137 + (i % 5) * 23) % 256;
    const size = 2 + (i % 3);
    ctx.fillStyle = specks[i % specks.length];
    ctx.fillRect(x, y, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 8);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createBlueCarpetTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0d2238';
  ctx.fillRect(0, 0, 128, 128);

  const dots = ['#122d4a', '#091829', '#17385c'];
  for (let i = 0; i < 260; i++) {
    const x = (i * 53) % 128;
    const y = (i * 89) % 128;
    ctx.fillStyle = dots[i % dots.length];
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createGrassYardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1b5a1e';
  ctx.fillRect(0, 0, 128, 128);

  const blades = ['#246d27', '#154718', '#2d8230'];
  for (let i = 0; i < 320; i++) {
    const x = (i * 41) % 128;
    const y = (i * 79) % 128;
    ctx.fillStyle = blades[i % blades.length];
    ctx.fillRect(x, y, 2, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createSchoolWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#dde2e7';
  ctx.fillRect(0, 0, 256, 128);

  // Faint brick/cinderblock courses
  ctx.strokeStyle = 'rgba(130, 142, 155, 0.28)';
  ctx.lineWidth = 1.5;
  for (let y = 0; y < 128; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
    const offset = ((y / 16) % 2) * 16;
    for (let x = offset; x < 256; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 16);
      ctx.stroke();
    }
  }

  // Classic light-green/gray lower school baseboard stripe
  ctx.fillStyle = '#c4ccd4';
  ctx.fillRect(0, 102, 256, 26);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(2, 1);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createLockerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c62828';
  ctx.fillRect(0, 0, 128, 128);

  // 4 locker doors across texture width
  for (let i = 0; i < 4; i++) {
    const x = i * 32;
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 2, 3, 28, 122);

    // Top & bottom louver vents
    ctx.fillStyle = '#450a0a';
    for (let v = 0; v < 4; v++) {
      ctx.fillRect(x + 8, 14 + v * 5, 16, 2);
      ctx.fillRect(x + 8, 96 + v * 5, 16, 2);
    }

    // Metallic handle
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x + 23, 58, 3, 12);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createChalkboardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1b4332';
  ctx.fillRect(0, 0, 256, 128);

  ctx.strokeStyle = '#7c4a24';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('2 + 2 = 4', 24, 52);
  ctx.font = 'bold 20px monospace';
  ctx.fillText('7 × 3 = 21', 36, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSchoolMap(maxAnisotropy = 4): SchoolMapAssets {
  const group = new THREE.Group();
  group.name = 'SchoolMapGroup';

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const raycastTargets: THREE.Object3D[] = [];
  const baseFloorY = groundHeightAt(0, 0, 'school'); // 0.24

  // 1. Base Plinth & Cyan Diamond-Tiled Ground (32x32)
  const cyanTex = track(createCyanDiamondTexture(maxAnisotropy));
  const cyanMat = track(
    new THREE.MeshStandardMaterial({
      map: cyanTex,
      roughness: 0.82,
      metalness: 0.04,
    }),
  );
  const groundGeo = track(new THREE.BoxGeometry(MAP_SIZE, 0.48, MAP_SIZE));
  const groundMesh = new THREE.Mesh(groundGeo, cyanMat);
  groundMesh.position.y = baseFloorY - 0.24;
  groundMesh.receiveShadow = true;
  group.add(groundMesh);
  raycastTargets.push(groundMesh);

  // Tabletop plinth skirt
  const skirtBottomY = -2.2;
  const skirtGeo = track(new THREE.BoxGeometry(MAP_SIZE, 2.2, MAP_SIZE));
  const skirtMat = track(
    new THREE.MeshStandardMaterial({ color: '#1b6f9c', roughness: 0.9 }),
  );
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.position.y = skirtBottomY + 1.1;
  skirtMesh.receiveShadow = true;
  group.add(skirtMesh);

  const plinthGeo = track(new THREE.BoxGeometry(MAP_SIZE + 0.5, 0.38, MAP_SIZE + 0.5));
  const plinthMat = track(
    new THREE.MeshStandardMaterial({ color: '#27313d', roughness: 0.65, metalness: 0.14 }),
  );
  const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
  plinthMesh.position.y = skirtBottomY - 0.16;
  plinthMesh.receiveShadow = true;
  group.add(plinthMesh);

  // 2. Floor Zones (Terrazzo hallways & cafeteria, navy-blue classroom carpets, 4 grass yards)
  const terrazzoTex = track(createTerrazzoTexture(maxAnisotropy));
  const terrazzoMat = track(
    new THREE.MeshStandardMaterial({
      map: terrazzoTex,
      roughness: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const blueCarpetTex = track(createBlueCarpetTexture(maxAnisotropy));
  const blueCarpetMat = track(
    new THREE.MeshStandardMaterial({
      map: blueCarpetTex,
      roughness: 0.92,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );

  const grassTex = track(createGrassYardTexture(maxAnisotropy));
  const grassMat = track(
    new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const addFloorZone = (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    yOffset: number,
    mat: THREE.Material,
  ) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const mesh = new THREE.Mesh(track(new THREE.PlaneGeometry(w, d)), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((minX + maxX) / 2, baseFloorY + yOffset, (minZ + maxZ) / 2);
    mesh.receiveShadow = true;
    group.add(mesh);
    raycastTargets.push(mesh);
    return mesh;
  };

  // Main Schoolhouse Terrazzo Foundation Floor (covers all corridors + Cafeteria)
  addFloorZone(-11.0, 11.0, -14.0, 11.5, 0.015, terrazzoMat);

  // Blue-Carpeted Classrooms
  const classroomFloors: Array<[number, number, number, number]> = [
    [-15.2, -11.0, -10.6, -6.0], // Upper-left Annex Classroom
    [3.8, 8.6, -11.8, -7.2], // North-East Classroom
    [3.8, 8.6, -5.4, -1.0], // Mid-East Classroom
    [-8.6, -3.0, -4.2, -0.8], // Mid-West Classroom
    [-1.0, 2.0, -4.2, -0.8], // Central Classroom
    [-8.6, -1.2, 1.2, 9.1], // South-West Split Classrooms
    [1.2, 4.8, 1.2, 4.6], // South-Center Top Classroom
    [1.2, 4.8, 5.8, 9.1], // South-Center Bottom Classroom
    [5.2, 8.6, 1.2, 9.1], // South-East Globe Classroom
  ];
  for (const [x0, x1, z0, z1] of classroomFloors) {
    addFloorZone(x0, x1, z0, z1, 0.03, blueCarpetMat);
  }

  // 4 Green Grass Courtyards at Cardinal Exits
  const grassYards: Array<[number, number, number, number]> = [
    [-3.0, 3.0, 11.5, 15.5], // South Main Entrance Yard
    [-15.4, -11.0, -2.4, 2.4], // West Grass Yard
    [11.0, 15.4, -2.4, 2.4], // East Grass Yard
    [-3.2, 3.2, -15.6, -14.0], // North Back Grass Strip
  ];
  for (const [x0, x1, z0, z1] of grassYards) {
    addFloorZone(x0, x1, z0, z1, 0.018, grassMat);
  }

  // Yard perimeter picket/stone border trim
  const yardFenceMat = track(
    new THREE.MeshStandardMaterial({ color: '#cfd8dc', roughness: 0.85 }),
  );
  const addFencePosts = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    count: number,
  ) => {
    const postGeo = track(new THREE.BoxGeometry(0.18, 0.72, 0.18));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const post = new THREE.Mesh(postGeo, yardFenceMat);
      post.position.set(
        x0 + (x1 - x0) * t,
        baseFloorY + 0.36,
        z0 + (z1 - z0) * t,
      );
      post.castShadow = true;
      group.add(post);
    }
  };
  addFencePosts(-2.9, 15.4, 2.9, 15.4, 10);
  addFencePosts(-3.1, -15.5, 3.1, -15.5, 10);
  addFencePosts(-15.3, -2.3, -15.3, 2.3, 8);
  addFencePosts(15.3, -2.3, 15.3, 2.3, 8);

  // 3. School Walls (1:1 synchronized with SCHOOL_WALLS in mapConstants.ts)
  const wallTex = track(createSchoolWallTexture(maxAnisotropy));
  const wallMat = track(
    new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.82,
      metalness: 0.03,
    }),
  );
  const wallCapMat = track(
    new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.8 }),
  );

  const WALL_HEIGHT = 2.95;
  for (const w of SCHOOL_WALLS) {
    const width = w.maxX - w.minX;
    const depth = w.maxZ - w.minZ;
    const wallMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(width, WALL_HEIGHT, depth)),
      wallMat,
    );
    wallMesh.position.set(
      (w.minX + w.maxX) / 2,
      baseFloorY + WALL_HEIGHT / 2,
      (w.minZ + w.maxZ) / 2,
    );
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    group.add(wallMesh);
    raycastTargets.push(wallMesh);

    // Subtle top cornice trim for crisp top-down diorama silhouette
    const capMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(width + 0.04, 0.1, depth + 0.04)),
      wallCapMat,
    );
    capMesh.position.set(
      (w.minX + w.maxX) / 2,
      baseFloorY + WALL_HEIGHT + 0.05,
      (w.minZ + w.maxZ) / 2,
    );
    group.add(capMesh);
  }

  // Cafeteria North Gray Overhang Roof (matches top-left gray roof band in photo)
  const roofMat = track(
    new THREE.MeshStandardMaterial({ color: '#b4bcc4', roughness: 0.84 }),
  );
  const cafeteriaOverhang = new THREE.Mesh(
    track(new THREE.BoxGeometry(13.2, 0.24, 2.1)),
    roofMat,
  );
  cafeteriaOverhang.position.set(-4.4, baseFloorY + WALL_HEIGHT + 0.12, -13.0);
  cafeteriaOverhang.castShadow = true;
  cafeteriaOverhang.receiveShadow = true;
  group.add(cafeteriaOverhang);

  // 4. Colorful School Doorway Lintels & Frames (wide unobstructed openings)
  const addDoorFrame = (
    cx: number,
    cz: number,
    span: number,
    axis: 'x' | 'z',
    color: string,
  ) => {
    const frameMat = track(
      new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.08 }),
    );
    const lintel = new THREE.Mesh(
      track(
        axis === 'x'
          ? new THREE.BoxGeometry(span, 0.55, 0.46)
          : new THREE.BoxGeometry(0.46, 0.55, span),
      ),
      frameMat,
    );
    lintel.position.set(cx, baseFloorY + 2.65, cz);
    group.add(lintel);

    const postGeo = track(new THREE.BoxGeometry(0.14, 2.4, 0.48));
    const offset = span / 2 - 0.07;
    for (const dir of [-1, 1]) {
      const jamb = new THREE.Mesh(postGeo, frameMat);
      if (axis === 'x') {
        jamb.position.set(cx + dir * offset, baseFloorY + 1.2, cz);
      } else {
        jamb.position.set(cx, baseFloorY + 1.2, cz + dir * offset);
      }
      group.add(jamb);
    }
  };

  // Iconic colorful school doors (yellow swinging corridor headers, blue/green/pink room frames)
  addDoorFrame(0.0, 11.3, 2.6, 'x', '#eab308'); // South Entrance double door
  addDoorFrame(0.0, -13.8, 2.4, 'x', '#eab308'); // North Exit
  addDoorFrame(-10.8, 0.0, 2.2, 'z', '#eab308'); // West Exit
  addDoorFrame(10.8, 0.0, 2.2, 'z', '#eab308'); // East Exit
  addDoorFrame(0.0, 0.2, 2.2, 'x', '#eab308'); // Central yellow swinging corridor frame
  addDoorFrame(-10.8, -8.2, 2.0, 'z', '#2563eb'); // Annex blue door
  addDoorFrame(-3.4, -6.2, 2.4, 'x', '#2563eb'); // Cafeteria south blue door
  addDoorFrame(1.8, -9.1, 2.2, 'z', '#ec4899'); // Cafeteria east pink door
  addDoorFrame(6.4, -11.6, 2.0, 'x', '#16a34a'); // NE Classroom green door
  addDoorFrame(-5.3, -1.0, 2.2, 'x', '#2563eb'); // Mid-West Classroom door
  addDoorFrame(-4.7, 5.2, 2.2, 'x', '#eab308'); // SW Classroom divider door
  addDoorFrame(5.4, 3.2, 2.0, 'z', '#7c3aed'); // Globe room door

  // 5. Red Metal Locker Banks along School Corridors (signature red lines in the reference!)
  const lockerTex = track(createLockerTexture(maxAnisotropy));
  const lockerMat = track(
    new THREE.MeshStandardMaterial({
      map: lockerTex,
      roughness: 0.45,
      metalness: 0.35,
    }),
  );
  const addLockerBank = (
    cx: number,
    cz: number,
    length: number,
    axis: 'x' | 'z',
  ) => {
    const geo = track(
      axis === 'x'
        ? new THREE.BoxGeometry(length, 1.85, 0.32)
        : new THREE.BoxGeometry(0.32, 1.85, length),
    );
    const mesh = new THREE.Mesh(geo, lockerMat);
    mesh.position.set(cx, baseFloorY + 0.925, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    raycastTargets.push(mesh);
  };

  addLockerBank(-8.82, -10.8, 2.0, 'z'); // West Hall upper lockers
  addLockerBank(-8.82, 5.2, 2.8, 'z'); // West Hall lower lockers
  addLockerBank(8.82, -9.4, 2.2, 'z'); // East Hall upper lockers
  addLockerBank(8.82, -3.2, 2.4, 'z'); // East Hall mid lockers
  addLockerBank(-6.6, 1.0, 2.8, 'x'); // Mid-West Hallway red lockers
  addLockerBank(-6.4, 10.9, 3.0, 'x'); // South Hallway west lockers
  addLockerBank(6.4, 10.9, 3.0, 'x'); // South Hallway east lockers

  // 6. Cafeteria Long Wooden Tables & Benches
  const woodMat = track(
    new THREE.MeshStandardMaterial({ color: '#9c6631', roughness: 0.78 }),
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.65 }),
  );

  const cafeTables: Array<[number, number]> = [
    [-5.4, -10.95],
    [-1.5, -10.95],
    [-5.4, -8.35],
    [-1.5, -8.35],
  ];
  const tableTopGeo = track(new THREE.BoxGeometry(2.0, 0.1, 0.72));
  const benchGeo = track(new THREE.BoxGeometry(1.9, 0.08, 0.24));
  const legGeo = track(new THREE.BoxGeometry(0.1, 0.72, 0.6));
  for (const [tx, tz] of cafeTables) {
    const tableGroup = new THREE.Group();
    tableGroup.position.set(tx, baseFloorY, tz);

    const top = new THREE.Mesh(tableTopGeo, woodMat);
    top.position.y = 0.74;
    top.castShadow = true;
    top.receiveShadow = true;
    tableGroup.add(top);
    raycastTargets.push(top);

    for (const side of [-0.52, 0.52]) {
      const bench = new THREE.Mesh(benchGeo, woodMat);
      bench.position.set(0, 0.42, side);
      bench.castShadow = true;
      tableGroup.add(bench);
    }
    for (const lx of [-0.75, 0.75]) {
      const leg = new THREE.Mesh(legGeo, darkMetalMat);
      leg.position.set(lx, 0.36, 0);
      tableGroup.add(leg);
    }
    group.add(tableGroup);
  }

  // 7. Instanced Classroom Student Desks + White Notebooks
  const deskPositions: Array<{ x: number; z: number; rotY: number; hasPaper?: boolean }> = [
    // Upper-left Annex
    { x: -13.6, z: -9.0, rotY: 0, hasPaper: true },
    { x: -12.2, z: -9.0, rotY: 0 },
    { x: -13.6, z: -7.4, rotY: 0 },
    { x: -12.2, z: -7.4, rotY: 0, hasPaper: true },
    // NE Classroom
    { x: 5.2, z: -10.4, rotY: 0.25 },
    { x: 6.8, z: -10.1, rotY: -0.2, hasPaper: true },
    { x: 5.4, z: -8.8, rotY: 0.1 },
    { x: 7.0, z: -8.7, rotY: -0.35 },
    // Mid-East Classroom
    { x: 5.1, z: -4.1, rotY: 0, hasPaper: true },
    { x: 6.3, z: -4.1, rotY: 0 },
    { x: 7.4, z: -4.1, rotY: 0, hasPaper: true },
    { x: 5.1, z: -2.4, rotY: 0 },
    { x: 6.3, z: -2.4, rotY: 0, hasPaper: true },
    { x: 7.4, z: -2.4, rotY: 0 },
    // Mid-West Classroom
    { x: -7.2, z: -3.0, rotY: 0.12 },
    { x: -5.4, z: -2.8, rotY: -0.1, hasPaper: true },
    { x: -4.4, z: -2.2, rotY: 0.18 },
    // SW Classrooms
    { x: -7.0, z: 2.8, rotY: 0.15, hasPaper: true },
    { x: -5.2, z: 3.4, rotY: -0.1 },
    { x: -3.0, z: 3.0, rotY: 0.08 },
    { x: -7.0, z: 7.0, rotY: -0.14 },
    { x: -4.8, z: 7.2, rotY: 0.1, hasPaper: true },
    { x: -2.8, z: 7.0, rotY: -0.05 },
    // South-Center Rooms
    { x: 2.6, z: 2.9, rotY: 0, hasPaper: true },
    { x: 3.6, z: 2.9, rotY: 0 },
    { x: 2.6, z: 7.4, rotY: 0 },
    { x: 3.6, z: 7.4, rotY: 0, hasPaper: true },
    // SE Globe Room mini desks
    { x: 6.4, z: 6.2, rotY: 0 },
    { x: 7.4, z: 6.2, rotY: 0 },
    { x: 6.4, z: 7.4, rotY: 0, hasPaper: true },
    { x: 7.4, z: 7.4, rotY: 0 },
  ];

  const deskTopGeo = track(new THREE.BoxGeometry(0.72, 0.08, 0.5));
  const deskBaseGeo = track(new THREE.BoxGeometry(0.56, 0.62, 0.38));
  const paperGeo = track(new THREE.BoxGeometry(0.24, 0.03, 0.3));
  const paperMat = track(
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65 }),
  );
  const deskBaseMat = track(
    new THREE.MeshStandardMaterial({ color: '#5c3c22', roughness: 0.85 }),
  );

  const deskTopInst = new THREE.InstancedMesh(deskTopGeo, woodMat, deskPositions.length);
  const deskBaseInst = new THREE.InstancedMesh(deskBaseGeo, deskBaseMat, deskPositions.length);
  deskTopInst.castShadow = true;
  deskTopInst.receiveShadow = true;
  deskBaseInst.castShadow = true;

  const paperSpots = deskPositions.filter((d) => d.hasPaper);
  const paperInst = new THREE.InstancedMesh(paperGeo, paperMat, paperSpots.length);

  const dummy = new THREE.Object3D();
  deskPositions.forEach((d, idx) => {
    dummy.position.set(d.x, baseFloorY + 0.64, d.z);
    dummy.rotation.set(0, d.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    deskTopInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(d.x, baseFloorY + 0.31, d.z);
    dummy.updateMatrix();
    deskBaseInst.setMatrixAt(idx, dummy.matrix);
  });
  deskTopInst.instanceMatrix.needsUpdate = true;
  deskBaseInst.instanceMatrix.needsUpdate = true;
  deskTopInst.computeBoundingSphere();
  deskBaseInst.computeBoundingSphere();

  paperSpots.forEach((d, idx) => {
    dummy.position.set(d.x, baseFloorY + 0.695, d.z);
    dummy.rotation.set(0, d.rotY + 0.15, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    paperInst.setMatrixAt(idx, dummy.matrix);
  });
  paperInst.instanceMatrix.needsUpdate = true;
  paperInst.computeBoundingSphere();

  group.add(deskTopInst, deskBaseInst, paperInst);
  raycastTargets.push(deskTopInst);

  // 8. Classroom Chalkboards & SE Room 3D Globe on Stand
  const chalkMat = track(
    new THREE.MeshStandardMaterial({ map: track(createChalkboardTexture()), roughness: 0.72 }),
  );
  const chalkGeo = track(new THREE.BoxGeometry(1.9, 1.05, 0.08));
  const chalkLocations: Array<[number, number, number]> = [
    [-14.74, -8.3, Math.PI / 2],
    [6.2, -7.66, Math.PI],
    [6.2, -4.94, 0],
    [-5.8, -3.74, 0],
    [6.9, 1.66, 0],
  ];
  for (const [bx, bz, ry] of chalkLocations) {
    const board = new THREE.Mesh(chalkGeo, chalkMat);
    board.position.set(bx, baseFloorY + 1.55, bz);
    board.rotation.y = ry;
    group.add(board);
  }

  // Iconic Classroom Globe on a Pedestal in the SE Classroom (x: 6.9, z: 3.1)
  const globeGroup = new THREE.Group();
  globeGroup.position.set(6.9, baseFloorY, 3.1);
  const globeStand = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.14, 0.32, 1.05, 10)),
    darkMetalMat,
  );
  globeStand.position.y = 0.525;
  globeStand.castShadow = true;
  const globeSphere = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.42, 14, 12)),
    track(new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.45, metalness: 0.1 })),
  );
  globeSphere.position.y = 1.38;
  globeSphere.castShadow = true;
  globeGroup.add(globeStand, globeSphere);
  group.add(globeGroup);

  // 9. Toggleable Tactical Grid Overlay
  const gridLineVerts: number[] = [];
  for (let gx = -MAP_HALF; gx <= MAP_HALF; gx += 2) {
    gridLineVerts.push(gx, baseFloorY + 0.04, -MAP_HALF);
    gridLineVerts.push(gx, baseFloorY + 0.04, MAP_HALF);
  }
  for (let gz = -MAP_HALF; gz <= MAP_HALF; gz += 2) {
    gridLineVerts.push(-MAP_HALF, baseFloorY + 0.04, gz);
    gridLineVerts.push(MAP_HALF, baseFloorY + 0.04, gz);
  }
  const gridGeo = track(new THREE.BufferGeometry());
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridLineVerts, 3));
  const gridMat = track(
    new THREE.LineBasicMaterial({
      color: '#1e293b',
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
