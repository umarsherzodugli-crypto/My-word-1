import * as THREE from 'three';
import { SHOP_POS, groundHeightAt } from './terrain';

export interface ShopAssets {
  group: THREE.Group;
  hitProxy: THREE.Mesh;
  porchLight: THREE.PointLight;
  setHighlight: (active: boolean) => void;
  setSunsetMode: (isSunset: boolean) => void;
  dispose: () => void;
}

function createSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  // Rich painted timber background
  ctx.fillStyle = '#243447';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Inner brass border
  ctx.strokeStyle = '#e5b96f';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

  // Subtle corner rivets
  ctx.fillStyle = '#e5b96f';
  for (const [rx, ry] of [
    [28, 28],
    [canvas.width - 28, 28],
    [28, canvas.height - 28],
    [canvas.width - 28, canvas.height - 28],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp Russian shop title
  ctx.fillStyle = '#fdf8ef';
  ctx.font = '700 62px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('МАГАЗИН', canvas.width / 2, canvas.height / 2 + 3);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createAwningTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const stripeCount = 10;
  const stripeW = canvas.width / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#c84b31' : '#f7f1e5';
    ctx.fillRect(i * stripeW, 0, stripeW + 1, canvas.height);
  }

  // Subtle fabric shadow gradient
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, 'rgba(0,0,0,0.08)');
  grad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 30, 128, 128, 124);
  grad.addColorStop(0, 'rgba(15, 23, 20, 0.55)');
  grad.addColorStop(0.55, 'rgba(15, 23, 20, 0.28)');
  grad.addColorStop(1, 'rgba(15, 23, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createShop(isSoftwareGl: boolean, maxAnisotropy: number): ShopAssets {
  const group = new THREE.Group();
  group.name = 'CenterShop';

  const groundY = groundHeightAt(SHOP_POS.x, SHOP_POS.z);
  group.position.set(SHOP_POS.x, groundY, SHOP_POS.z);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Materials with varied roughness & metalness
  const stoneMat = track(
    new THREE.MeshStandardMaterial({
      color: '#9ca3af',
      roughness: 0.9,
      metalness: 0.04,
    }),
  );
  const wallMat = track(
    new THREE.MeshStandardMaterial({
      color: '#f5efe6',
      roughness: 0.82,
      metalness: 0.02,
    }),
  );
  const timberMat = track(
    new THREE.MeshStandardMaterial({
      color: '#5b402d',
      roughness: 0.72,
      metalness: 0.05,
    }),
  );
  const roofMat = track(
    new THREE.MeshStandardMaterial({
      color: '#b84a32',
      roughness: 0.65,
      metalness: 0.08,
    }),
  );
  const ironMat = track(
    new THREE.MeshStandardMaterial({
      color: '#272c33',
      roughness: 0.35,
      metalness: 0.85,
    }),
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: '#d9a441',
      roughness: 0.24,
      metalness: 0.9,
    }),
  );
  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#cfe9ff',
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );
  const warmInteriorMat = track(
    new THREE.MeshStandardMaterial({
      color: '#f6d186',
      emissive: '#f59e0b',
      emissiveIntensity: 0.45,
      roughness: 0.6,
    }),
  );

  // Soft contact shadow directly under shop
  const shadowTex = track(createContactShadowTexture());
  const contactPlaneGeo = track(new THREE.PlaneGeometry(6.2, 5.4));
  contactPlaneGeo.rotateX(-Math.PI / 2);
  const contactPlaneMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    }),
  );
  const contactShadow = new THREE.Mesh(contactPlaneGeo, contactPlaneMat);
  contactShadow.position.y = 0.02;
  group.add(contactShadow);

  // 1. Stone foundation plinth & front doorstep
  const plinthGeo = track(new THREE.BoxGeometry(4.35, 0.34, 3.55));
  const plinth = new THREE.Mesh(plinthGeo, stoneMat);
  plinth.position.y = 0.17;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const stepGeo = track(new THREE.BoxGeometry(1.45, 0.18, 0.65));
  const step = new THREE.Mesh(stepGeo, stoneMat);
  step.position.set(-0.75, 0.09, 2.02);
  step.castShadow = true;
  step.receiveShadow = true;
  group.add(step);

  // 2. Main building body + timber corner pilasters
  const bodyGeo = track(new THREE.BoxGeometry(3.95, 2.35, 3.15));
  const body = new THREE.Mesh(bodyGeo, wallMat);
  body.position.y = 0.34 + 2.35 / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const pilasterGeo = track(new THREE.BoxGeometry(0.18, 2.4, 0.18));
  const cornerOffsets: Array<[number, number]> = [
    [-1.94, -1.54],
    [1.94, -1.54],
    [-1.94, 1.54],
    [1.94, 1.54],
  ];
  for (const [cx, cz] of cornerOffsets) {
    const pilaster = new THREE.Mesh(pilasterGeo, timberMat);
    pilaster.position.set(cx, 0.34 + 1.2, cz);
    pilaster.castShadow = true;
    pilaster.receiveShadow = true;
    group.add(pilaster);
  }

  // 3. Pitched gable roof (ExtrudeGeometry with bevels) + ridge beam + chimney
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-2.35, 0);
  roofShape.lineTo(0, 1.48);
  roofShape.lineTo(2.35, 0);
  roofShape.lineTo(2.12, -0.18);
  roofShape.lineTo(0, 1.18);
  roofShape.lineTo(-2.12, -0.18);
  roofShape.closePath();

  const roofGeo = track(
    new THREE.ExtrudeGeometry(roofShape, {
      depth: 3.6,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 2,
    }),
  );
  roofGeo.translate(0, 0, -1.8);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 2.66;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  // Gable end wall triangles filling under the roof
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-1.96, 0);
  gableShape.lineTo(0, 1.2);
  gableShape.lineTo(1.96, 0);
  gableShape.closePath();
  const gableGeo = track(
    new THREE.ExtrudeGeometry(gableShape, { depth: 3.12, bevelEnabled: false }),
  );
  gableGeo.translate(0, 0, -1.56);
  const gableWall = new THREE.Mesh(gableGeo, wallMat);
  gableWall.position.y = 2.68;
  gableWall.castShadow = true;
  gableWall.receiveShadow = true;
  group.add(gableWall);

  // Ridge beam
  const ridgeGeo = track(new THREE.BoxGeometry(0.16, 0.16, 3.74));
  const ridge = new THREE.Mesh(ridgeGeo, timberMat);
  ridge.position.set(0, 4.14, 0);
  ridge.castShadow = true;
  group.add(ridge);

  // Brick chimney
  const chimneyMat = track(
    new THREE.MeshStandardMaterial({ color: '#8f4739', roughness: 0.88 }),
  );
  const chimneyGeo = track(new THREE.BoxGeometry(0.46, 1.15, 0.46));
  const chimney = new THREE.Mesh(chimneyGeo, chimneyMat);
  chimney.position.set(1.05, 3.85, -0.78);
  chimney.castShadow = true;
  group.add(chimney);

  const chimneyCapGeo = track(new THREE.BoxGeometry(0.56, 0.1, 0.56));
  const chimneyCap = new THREE.Mesh(chimneyCapGeo, stoneMat);
  chimneyCap.position.set(1.05, 4.45, -0.78);
  chimneyCap.castShadow = true;
  group.add(chimneyCap);

  // 4. Recessed wooden front door + brass handle
  const doorFrameGeo = track(new THREE.BoxGeometry(0.98, 1.62, 0.14));
  const doorFrame = new THREE.Mesh(doorFrameGeo, timberMat);
  doorFrame.position.set(-0.75, 0.34 + 0.81, 1.56);
  group.add(doorFrame);

  const doorLeafMat = track(
    new THREE.MeshStandardMaterial({ color: '#6e472b', roughness: 0.65, metalness: 0.06 }),
  );
  const doorLeafGeo = track(new THREE.BoxGeometry(0.78, 1.48, 0.12));
  const doorLeaf = new THREE.Mesh(doorLeafGeo, doorLeafMat);
  doorLeaf.position.set(-0.75, 0.34 + 0.74, 1.59);
  group.add(doorLeaf);

  const doorWindowGeo = track(new THREE.BoxGeometry(0.44, 0.48, 0.04));
  const doorWindow = new THREE.Mesh(doorWindowGeo, warmInteriorMat);
  doorWindow.position.set(-0.75, 0.34 + 1.1, 1.65);
  group.add(doorWindow);

  const handleGeo = track(new THREE.SphereGeometry(0.045, 12, 12));
  const handle = new THREE.Mesh(handleGeo, brassMat);
  handle.position.set(-0.46, 0.34 + 0.72, 1.67);
  group.add(handle);

  // 5. Large storefront display window + side window
  const frontFrameGeo = track(new THREE.BoxGeometry(1.56, 1.24, 0.14));
  const frontFrame = new THREE.Mesh(frontFrameGeo, timberMat);
  frontFrame.position.set(0.84, 0.34 + 1.06, 1.56);
  group.add(frontFrame);

  const frontBackGeo = track(new THREE.BoxGeometry(1.38, 1.04, 0.06));
  const frontBack = new THREE.Mesh(frontBackGeo, warmInteriorMat);
  frontBack.position.set(0.84, 0.34 + 1.06, 1.57);
  group.add(frontBack);

  const frontGlassGeo = track(new THREE.BoxGeometry(1.38, 1.04, 0.04));
  const frontGlass = new THREE.Mesh(frontGlassGeo, glassMat);
  frontGlass.position.set(0.84, 0.34 + 1.06, 1.62);
  group.add(frontGlass);

  // Window mullion crossbars
  const mullionVGeo = track(new THREE.BoxGeometry(0.06, 1.06, 0.06));
  const mullionV = new THREE.Mesh(mullionVGeo, timberMat);
  mullionV.position.set(0.84, 0.34 + 1.06, 1.63);
  group.add(mullionV);

  // Side display window (East wall)
  const sideFrameGeo = track(new THREE.BoxGeometry(0.14, 1.0, 1.16));
  const sideFrame = new THREE.Mesh(sideFrameGeo, timberMat);
  sideFrame.position.set(1.96, 0.34 + 1.12, 0.15);
  group.add(sideFrame);

  const sideBackGeo = track(new THREE.BoxGeometry(0.06, 0.84, 0.98));
  const sideBack = new THREE.Mesh(sideBackGeo, warmInteriorMat);
  sideBack.position.set(1.97, 0.34 + 1.12, 0.15);
  group.add(sideBack);

  const sideGlassGeo = track(new THREE.BoxGeometry(0.04, 0.84, 0.98));
  const sideGlass = new THREE.Mesh(sideGlassGeo, glassMat);
  sideGlass.position.set(2.01, 0.34 + 1.12, 0.15);
  group.add(sideGlass);

  // 6. Striped storefront awning over front facade
  const awningTex = track(createAwningTexture(maxAnisotropy));
  const awningMat = track(
    new THREE.MeshStandardMaterial({
      map: awningTex,
      roughness: 0.75,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  const awningGeo = track(new THREE.BoxGeometry(3.45, 0.08, 0.92));
  const awning = new THREE.Mesh(awningGeo, awningMat);
  awning.position.set(0.06, 2.26, 1.98);
  awning.rotation.x = 0.34;
  awning.castShadow = true;
  group.add(awning);

  // Awning support rods
  const rodGeo = track(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 8));
  for (const rx of [-1.52, 1.64]) {
    const rod = new THREE.Mesh(rodGeo, ironMat);
    rod.position.set(rx, 2.1, 1.95);
    rod.rotation.x = Math.PI / 2 - 0.34;
    group.add(rod);
  }

  // 7. Painted "МАГАЗИН" wooden signboard on roof fascia
  const signTex = track(createSignTexture(maxAnisotropy));
  const signBoardMat = track(
    new THREE.MeshStandardMaterial({
      map: signTex,
      roughness: 0.48,
      metalness: 0.1,
    }),
  );
  const signBackMat = track(
    new THREE.MeshStandardMaterial({ color: '#243447', roughness: 0.6 }),
  );
  const signGeo = track(new THREE.BoxGeometry(1.95, 0.58, 0.1));
  const signMesh = new THREE.Mesh(signGeo, [
    signBackMat,
    signBackMat,
    signBackMat,
    signBackMat,
    signBoardMat,
    signBackMat,
  ]);
  signMesh.position.set(0.05, 3.05, 1.72);
  signMesh.castShadow = true;
  group.add(signMesh);

  // Iron bracket posts for the sign
  const bracketGeo = track(new THREE.BoxGeometry(0.08, 0.08, 0.25));
  for (const bx of [-0.65, 0.75]) {
    const bracket = new THREE.Mesh(bracketGeo, ironMat);
    bracket.position.set(bx, 3.05, 1.6);
    group.add(bracket);
  }

  // 8. Outdoor wooden crates & planter box beside storefront
  const crateMat = track(
    new THREE.MeshStandardMaterial({ color: '#a47148', roughness: 0.82 }),
  );
  const crateGeo1 = track(new THREE.BoxGeometry(0.46, 0.44, 0.46));
  const crate1 = new THREE.Mesh(crateGeo1, crateMat);
  crate1.position.set(1.42, 0.22, 1.94);
  crate1.rotation.y = 0.14;
  crate1.castShadow = true;
  crate1.receiveShadow = true;
  group.add(crate1);

  const crateGeo2 = track(new THREE.BoxGeometry(0.36, 0.32, 0.36));
  const crate2 = new THREE.Mesh(crateGeo2, crateMat);
  crate2.position.set(0.95, 0.16, 1.96);
  crate2.rotation.y = -0.18;
  crate2.castShadow = true;
  crate2.receiveShadow = true;
  group.add(crate2);

  // Decorative barrel by left corner
  const barrelGeo = track(new THREE.CylinderGeometry(0.22, 0.2, 0.54, 12));
  const barrel = new THREE.Mesh(barrelGeo, timberMat);
  barrel.position.set(-1.72, 0.27, 1.92);
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  group.add(barrel);

  // 9. Warm porch lantern + subtle PointLight
  const lanternBodyGeo = track(new THREE.BoxGeometry(0.16, 0.24, 0.16));
  const lanternBodyMat = track(
    new THREE.MeshStandardMaterial({
      color: '#fde68a',
      emissive: '#f59e0b',
      emissiveIntensity: 1.2,
      roughness: 0.3,
    }),
  );
  const lantern = new THREE.Mesh(lanternBodyGeo, lanternBodyMat);
  lantern.position.set(-1.38, 1.92, 1.68);
  group.add(lantern);

  const lanternCapGeo = track(new THREE.ConeGeometry(0.15, 0.12, 4));
  const lanternCap = new THREE.Mesh(lanternCapGeo, ironMat);
  lanternCap.position.set(-1.38, 2.09, 1.68);
  lanternCap.rotation.y = Math.PI / 4;
  group.add(lanternCap);

  const porchLight = new THREE.PointLight('#ffb74d', 1.2, 9, 2);
  porchLight.position.set(-1.38, 1.85, 1.95);
  porchLight.castShadow = false; // keep shadow casters <= 3
  group.add(porchLight);

  // 10. Simplified raycast proxy box
  const hitProxyGeo = track(new THREE.BoxGeometry(4.6, 4.4, 4.2));
  const hitProxyMat = track(new THREE.MeshBasicMaterial({ visible: false }));
  const hitProxy = new THREE.Mesh(hitProxyGeo, hitProxyMat);
  hitProxy.position.y = 2.2;
  hitProxy.userData = { isShop: true };
  group.add(hitProxy);

  const setHighlight = (active: boolean) => {
    wallMat.emissive.setHex(active ? 0x2b3a2e : 0x000000);
    wallMat.emissiveIntensity = active ? 0.22 : 0;
  };

  const setSunsetMode = (isSunset: boolean) => {
    warmInteriorMat.emissiveIntensity = isSunset ? 1.45 : 0.45;
    lanternBodyMat.emissiveIntensity = isSunset ? 2.4 : 1.1;
    porchLight.intensity = isSunset ? 4.2 : 1.0;
  };

  const dispose = () => {
    for (const item of disposables) {
      item.dispose();
    }
  };

  return { group, hitProxy, porchLight, setHighlight, setSunsetMode, dispose };
}
