import * as THREE from 'three';
import {
  KNIFE_SKINS,
  OUTFITS,
  SKINS,
  type KnifeSkinId,
  type OutfitId,
  type SkinId,
  type WeaponId,
} from './weaponsData';

export interface WeaponArsenal {
  root: THREE.Group;
  getMuzzleWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  setActiveWeapon: (weaponId: WeaponId) => void;
  applySkin: (skinId: SkinId) => void;
  applyOutfit: (outfitId: OutfitId) => void;
  applyKnifeSkin: (knifeSkinId: KnifeSkinId) => void;
  triggerShot: () => void;
  triggerKnifeSpin: () => void;
  update: (
    dt: number,
    elapsed: number,
    moveSpeedNorm: number,
    isReloading: boolean,
    reloadProgress: number,
  ) => void;
  dispose: () => void;
}

function createMuzzleFlashTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const cx = 64;
  const cy = 64;

  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 60);
  grad.addColorStop(0, 'rgba(255, 255, 240, 1)');
  grad.addColorStop(0.28, 'rgba(255, 210, 90, 0.92)');
  grad.addColorStop(0.65, 'rgba(255, 115, 20, 0.35)');
  grad.addColorStop(1, 'rgba(255, 80, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = 'rgba(255, 245, 200, 0.9)';
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((i * Math.PI) / 3);
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(58, 0);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createWeaponArsenal(): WeaponArsenal {
  const root = new THREE.Group();
  root.name = 'WeaponArsenalRoot';

  const basePos = new THREE.Vector3(0.24, -0.22, -0.44);
  root.position.copy(basePos);

  const weaponPivot = new THREE.Group();
  root.add(weaponPivot);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Skin-reactive PBR materials
  const primaryMat = track(
    new THREE.MeshStandardMaterial({
      color: SKINS.standard.primaryColor,
      roughness: SKINS.standard.roughness,
      metalness: SKINS.standard.metalness,
    }),
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: SKINS.standard.accentColor,
      roughness: 0.72,
      metalness: 0.08,
    }),
  );
  const metalMat = track(
    new THREE.MeshStandardMaterial({
      color: SKINS.standard.metalColor,
      roughness: 0.28,
      metalness: 0.88,
    }),
  );

  // Outfit-reactive first-person sleeves, cuffs & gloves
  const sleeveMat = track(
    new THREE.MeshStandardMaterial({
      color: OUTFITS.recruit.jacketColor,
      roughness: 0.82,
      metalness: 0.04,
    }),
  );
  const cuffMat = track(
    new THREE.MeshStandardMaterial({
      color: OUTFITS.recruit.vestColor,
      roughness: 0.72,
      metalness: 0.12,
    }),
  );
  const gloveMat = track(
    new THREE.MeshStandardMaterial({
      color: OUTFITS.recruit.gloveColor,
      roughness: 0.78,
      metalness: 0.08,
    }),
  );

  // Constant secondary materials
  const darkPolymerMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1b1e24',
      roughness: 0.76,
      metalness: 0.08,
    }),
  );
  const akWoodMat = track(
    new THREE.MeshStandardMaterial({
      color: '#8f4d28',
      roughness: 0.68,
      metalness: 0.05,
    }),
  );
  const boltSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: '#9aa2ad',
      roughness: 0.26,
      metalness: 0.88,
    }),
  );
  const opticGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#a8f0ff',
      roughness: 0.06,
      metalness: 0.1,
      transparent: true,
      opacity: 0.42,
      clearcoat: 1.0,
    }),
  );
  const reticleMat = track(new THREE.MeshBasicMaterial({ color: '#34d399' }));

  // ==========================================
  // 1. M4A4 VIEWMODEL
  // ==========================================
  const m4Group = new THREE.Group();
  weaponPivot.add(m4Group);

  const m4Upper = new THREE.Mesh(track(new THREE.BoxGeometry(0.056, 0.058, 0.26)), primaryMat);
  m4Upper.position.set(0, 0.015, 0.02);
  const m4Lower = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.046, 0.22)), primaryMat);
  m4Lower.position.set(0, -0.025, 0.03);
  const m4Magwell = new THREE.Mesh(track(new THREE.BoxGeometry(0.054, 0.055, 0.075)), primaryMat);
  m4Magwell.position.set(0, -0.046, -0.032);
  m4Group.add(m4Upper, m4Lower, m4Magwell);

  const m4Bolt = new THREE.Mesh(track(new THREE.BoxGeometry(0.008, 0.022, 0.072)), boltSteelMat);
  m4Bolt.position.set(-0.026, 0.016, 0.01);
  m4Group.add(m4Bolt);

  const m4Rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.012, 0.44)), metalMat);
  m4Rail.position.set(0, 0.049, -0.08);
  const m4OpticBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.02, 0.085)), darkPolymerMat);
  m4OpticBase.position.set(0, 0.062, 0.02);
  const m4HoodSideGeo = track(new THREE.BoxGeometry(0.007, 0.036, 0.058));
  const m4HoodL = new THREE.Mesh(m4HoodSideGeo, primaryMat);
  m4HoodL.position.set(-0.018, 0.088, 0.02);
  const m4HoodR = new THREE.Mesh(m4HoodSideGeo, primaryMat);
  m4HoodR.position.set(0.018, 0.088, 0.02);
  const m4HoodTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.043, 0.007, 0.058)), primaryMat);
  m4HoodTop.position.set(0, 0.106, 0.02);
  const m4Lens = new THREE.Mesh(track(new THREE.PlaneGeometry(0.03, 0.03)), opticGlassMat);
  m4Lens.position.set(0, 0.088, 0.02);
  const m4Reticle = new THREE.Mesh(track(new THREE.CircleGeometry(0.0022, 10)), reticleMat);
  m4Reticle.position.set(0, 0.088, 0.022);
  m4Group.add(m4Rail, m4OpticBase, m4HoodL, m4HoodR, m4HoodTop, m4Lens, m4Reticle);

  const m4HandguardGeo = track(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 8));
  m4HandguardGeo.rotateX(Math.PI / 2);
  const m4Handguard = new THREE.Mesh(m4HandguardGeo, darkPolymerMat);
  m4Handguard.position.set(0, 0.014, -0.22);
  const m4CoverSideGeo = track(new THREE.BoxGeometry(0.01, 0.024, 0.19));
  const m4CovL = new THREE.Mesh(m4CoverSideGeo, accentMat);
  m4CovL.position.set(-0.034, 0.014, -0.22);
  const m4CovR = new THREE.Mesh(m4CoverSideGeo, accentMat);
  m4CovR.position.set(0.034, 0.014, -0.22);
  const m4CovB = new THREE.Mesh(track(new THREE.BoxGeometry(0.024, 0.01, 0.19)), accentMat);
  m4CovB.position.set(0, -0.02, -0.22);
  m4Group.add(m4Handguard, m4CovL, m4CovR, m4CovB);

  const m4BarrelGeo = track(new THREE.CylinderGeometry(0.011, 0.012, 0.29, 10));
  m4BarrelGeo.rotateX(Math.PI / 2);
  const m4Barrel = new THREE.Mesh(m4BarrelGeo, metalMat);
  m4Barrel.position.set(0, 0.014, -0.45);
  const m4Gas = new THREE.Mesh(track(new THREE.BoxGeometry(0.026, 0.034, 0.044)), metalMat);
  m4Gas.position.set(0, 0.022, -0.37);
  const m4Sight = new THREE.Mesh(track(new THREE.BoxGeometry(0.014, 0.048, 0.022)), metalMat);
  m4Sight.position.set(0, 0.06, -0.37);
  m4Sight.rotation.x = 0.2;
  const m4MuzzleGeo = track(new THREE.CylinderGeometry(0.015, 0.014, 0.056, 10));
  m4MuzzleGeo.rotateX(Math.PI / 2);
  const m4MuzzleBrake = new THREE.Mesh(m4MuzzleGeo, metalMat);
  m4MuzzleBrake.position.set(0, 0.014, -0.6);
  m4Group.add(m4Barrel, m4Gas, m4Sight, m4MuzzleBrake);

  const m4MagGroup = new THREE.Group();
  m4MagGroup.position.set(0, -0.068, -0.032);
  const m4MagUp = new THREE.Mesh(track(new THREE.BoxGeometry(0.028, 0.085, 0.064)), primaryMat);
  m4MagUp.position.set(0, -0.035, 0);
  const m4MagLow = new THREE.Mesh(track(new THREE.BoxGeometry(0.028, 0.085, 0.064)), primaryMat);
  m4MagLow.position.set(0, -0.105, -0.014);
  m4MagLow.rotation.x = -0.22;
  m4MagGroup.add(m4MagUp, m4MagLow);
  m4Group.add(m4MagGroup);

  const m4Grip = new THREE.Mesh(track(new THREE.BoxGeometry(0.034, 0.115, 0.044)), darkPolymerMat);
  m4Grip.position.set(0, -0.088, 0.112);
  m4Grip.rotation.x = 0.36;
  const m4BufferGeo = track(new THREE.CylinderGeometry(0.02, 0.02, 0.19, 10));
  m4BufferGeo.rotateX(Math.PI / 2);
  const m4Buffer = new THREE.Mesh(m4BufferGeo, primaryMat);
  m4Buffer.position.set(0, 0.01, 0.22);
  const m4Stock = new THREE.Mesh(track(new THREE.BoxGeometry(0.046, 0.095, 0.16)), darkPolymerMat);
  m4Stock.position.set(0, -0.015, 0.27);
  m4Group.add(m4Grip, m4Buffer, m4Stock);

  const m4MuzzleAnchor = new THREE.Object3D();
  m4MuzzleAnchor.position.set(0, 0.014, -0.635);
  m4Group.add(m4MuzzleAnchor);

  // ==========================================
  // 2. AKM-47 VIEWMODEL
  // ==========================================
  const akGroup = new THREE.Group();
  akGroup.visible = false;
  weaponPivot.add(akGroup);

  const akReceiver = new THREE.Mesh(track(new THREE.BoxGeometry(0.054, 0.064, 0.27)), primaryMat);
  akReceiver.position.set(0, 0.0, 0.02);
  const akDustCover = new THREE.Mesh(track(new THREE.BoxGeometry(0.048, 0.026, 0.25)), metalMat);
  akDustCover.position.set(0, 0.042, 0.02);
  const akBolt = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 0.018, 0.065)), boltSteelMat);
  akBolt.position.set(-0.028, 0.02, -0.01);
  akGroup.add(akReceiver, akDustCover, akBolt);

  // Wooden/laminate or skinned handguard & gas tube
  const akHandguardLower = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.042, 0.2)), akWoodMat);
  akHandguardLower.position.set(0, -0.004, -0.21);
  const akHandguardUpper = new THREE.Mesh(track(new THREE.BoxGeometry(0.044, 0.032, 0.18)), akWoodMat);
  akHandguardUpper.position.set(0, 0.034, -0.205);
  const akGasTubeGeo = track(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 10));
  akGasTubeGeo.rotateX(Math.PI / 2);
  const akGasTube = new THREE.Mesh(akGasTubeGeo, metalMat);
  akGasTube.position.set(0, 0.038, -0.35);
  akGroup.add(akHandguardLower, akHandguardUpper, akGasTube);

  // AKM Barrel & iconic slanted muzzle brake & hooded front sight
  const akBarrelGeo = track(new THREE.CylinderGeometry(0.012, 0.014, 0.34, 10));
  akBarrelGeo.rotateX(Math.PI / 2);
  const akBarrel = new THREE.Mesh(akBarrelGeo, metalMat);
  akBarrel.position.set(0, 0.01, -0.46);
  const akFrontSight = new THREE.Mesh(track(new THREE.BoxGeometry(0.018, 0.044, 0.022)), metalMat);
  akFrontSight.position.set(0, 0.044, -0.55);
  const akRearSight = new THREE.Mesh(track(new THREE.BoxGeometry(0.026, 0.018, 0.042)), metalMat);
  akRearSight.position.set(0, 0.056, -0.09);
  const akMuzzleGeo = track(new THREE.CylinderGeometry(0.016, 0.015, 0.045, 10));
  akMuzzleGeo.rotateX(Math.PI / 2);
  const akMuzzleBrake = new THREE.Mesh(akMuzzleGeo, metalMat);
  akMuzzleBrake.position.set(0, 0.01, -0.64);
  akGroup.add(akBarrel, akFrontSight, akRearSight, akMuzzleBrake);

  // Iconic curved banana 7.62 magazine
  const akMagGroup = new THREE.Group();
  akMagGroup.position.set(0, -0.048, -0.045);
  const akMagTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.09, 0.072)), primaryMat);
  akMagTop.position.set(0, -0.04, 0);
  akMagTop.rotation.x = -0.14;
  const akMagMid = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.09, 0.072)), accentMat);
  akMagMid.position.set(0, -0.115, -0.022);
  akMagMid.rotation.x = -0.38;
  akMagGroup.add(akMagTop, akMagMid);
  akGroup.add(akMagGroup);

  // Bakelite grip & angled wood stock
  const akGrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.11, 0.042)), accentMat);
  akGrip.position.set(0, -0.078, 0.11);
  akGrip.rotation.x = 0.38;
  const akStock = new THREE.Mesh(track(new THREE.BoxGeometry(0.044, 0.092, 0.23)), akWoodMat);
  akStock.position.set(0, -0.035, 0.26);
  akStock.rotation.x = 0.14;
  akGroup.add(akGrip, akStock);

  const akMuzzleAnchor = new THREE.Object3D();
  akMuzzleAnchor.position.set(0, 0.01, -0.67);
  akGroup.add(akMuzzleAnchor);

  // ==========================================
  // 3. TACTICAL PISTOL VIEWMODEL
  // ==========================================
  const pistolGroup = new THREE.Group();
  pistolGroup.visible = false;
  pistolGroup.position.set(-0.02, 0.02, 0.08);
  weaponPivot.add(pistolGroup);

  const pFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.038, 0.032, 0.2)), darkPolymerMat);
  pFrame.position.set(0, -0.01, -0.05);
  const pSlide = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.036, 0.21)), primaryMat);
  pSlide.position.set(0, 0.024, -0.05);
  const pBarrelGeo = track(new THREE.CylinderGeometry(0.008, 0.008, 0.04, 10));
  pBarrelGeo.rotateX(Math.PI / 2);
  const pBarrel = new THREE.Mesh(pBarrelGeo, metalMat);
  pBarrel.position.set(0, 0.022, -0.165);

  const pRearSightL = new THREE.Mesh(track(new THREE.BoxGeometry(0.008, 0.012, 0.012)), metalMat);
  pRearSightL.position.set(-0.01, 0.046, 0.042);
  const pRearSightR = new THREE.Mesh(track(new THREE.BoxGeometry(0.008, 0.012, 0.012)), metalMat);
  pRearSightR.position.set(0.01, 0.046, 0.042);
  const pFrontSight = new THREE.Mesh(track(new THREE.BoxGeometry(0.006, 0.012, 0.012)), reticleMat);
  pFrontSight.position.set(0, 0.046, -0.142);

  const pGrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.034, 0.115, 0.048)), accentMat);
  pGrip.position.set(0, -0.068, 0.02);
  pGrip.rotation.x = 0.26;
  const pGuard = new THREE.Mesh(track(new THREE.BoxGeometry(0.014, 0.028, 0.048)), darkPolymerMat);
  pGuard.position.set(0, -0.036, -0.035);

  const pMagGroup = new THREE.Group();
  pMagGroup.position.set(0, -0.125, 0.005);
  const pMagPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.036, 0.014, 0.052)), metalMat);
  pMagGroup.add(pMagPlate);

  pistolGroup.add(
    pFrame,
    pSlide,
    pBarrel,
    pRearSightL,
    pRearSightR,
    pFrontSight,
    pGrip,
    pGuard,
    pMagGroup,
  );

  const pistolMuzzleAnchor = new THREE.Object3D();
  pistolMuzzleAnchor.position.set(0, 0.022, -0.195);
  pistolGroup.add(pistolMuzzleAnchor);

  // ==========================================
  // 4. AWP SNIPER RIFLE VIEWMODEL
  // ==========================================
  const awpOliveMat = track(
    new THREE.MeshStandardMaterial({
      color: '#46612d',
      roughness: 0.62,
      metalness: 0.14,
    }),
  );
  const awpGroup = new THREE.Group();
  awpGroup.visible = false;
  weaponPivot.add(awpGroup);

  const awpBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.056, 0.066, 0.34)), awpOliveMat);
  awpBody.position.set(0, -0.004, 0.01);
  const awpStock = new THREE.Mesh(track(new THREE.BoxGeometry(0.048, 0.088, 0.24)), awpOliveMat);
  awpStock.position.set(0, -0.022, 0.27);
  const awpCheek = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.024, 0.12)), darkPolymerMat);
  awpCheek.position.set(0, 0.024, 0.24);
  const awpReceiver = new THREE.Mesh(track(new THREE.BoxGeometry(0.046, 0.042, 0.22)), metalMat);
  awpReceiver.position.set(0, 0.038, 0.02);
  const awpBolt = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.016, 0.022)), boltSteelMat);
  awpBolt.position.set(-0.032, 0.042, 0.05);

  const awpBarrelGeo = track(new THREE.CylinderGeometry(0.013, 0.016, 0.48, 12));
  awpBarrelGeo.rotateX(Math.PI / 2);
  const awpBarrel = new THREE.Mesh(awpBarrelGeo, metalMat);
  awpBarrel.position.set(0, 0.034, -0.34);
  const awpBrake = new THREE.Mesh(track(new THREE.BoxGeometry(0.034, 0.032, 0.065)), metalMat);
  awpBrake.position.set(0, 0.034, -0.59);

  // Telescopic sniper scope
  const awpMount = new THREE.Mesh(track(new THREE.BoxGeometry(0.026, 0.024, 0.12)), darkPolymerMat);
  awpMount.position.set(0, 0.068, 0.0);
  const awpScopeTubeGeo = track(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 12));
  awpScopeTubeGeo.rotateX(Math.PI / 2);
  const awpScopeTube = new THREE.Mesh(awpScopeTubeGeo, darkPolymerMat);
  awpScopeTube.position.set(0, 0.094, -0.01);
  const awpScopeBellGeo = track(new THREE.CylinderGeometry(0.028, 0.02, 0.06, 12));
  awpScopeBellGeo.rotateX(Math.PI / 2);
  const awpScopeBell = new THREE.Mesh(awpScopeBellGeo, darkPolymerMat);
  awpScopeBell.position.set(0, 0.094, -0.15);
  const awpLens = new THREE.Mesh(track(new THREE.CircleGeometry(0.017, 14)), opticGlassMat);
  awpLens.position.set(0, 0.094, 0.112);

  const awpMagGroup = new THREE.Group();
  awpMagGroup.position.set(0, -0.048, -0.035);
  const awpMag = new THREE.Mesh(track(new THREE.BoxGeometry(0.034, 0.085, 0.095)), metalMat);
  awpMag.position.set(0, -0.035, 0);
  awpMagGroup.add(awpMag);

  awpGroup.add(
    awpBody,
    awpStock,
    awpCheek,
    awpReceiver,
    awpBolt,
    awpBarrel,
    awpBrake,
    awpMount,
    awpScopeTube,
    awpScopeBell,
    awpLens,
    awpMagGroup,
  );
  const awpMuzzleAnchor = new THREE.Object3D();
  awpMuzzleAnchor.position.set(0, 0.034, -0.635);
  awpGroup.add(awpMuzzleAnchor);

  // ==========================================
  // 5. NEGEV LMG VIEWMODEL
  // ==========================================
  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: '#d4a017',
      roughness: 0.3,
      metalness: 0.85,
    }),
  );
  const negevGroup = new THREE.Group();
  negevGroup.visible = false;
  weaponPivot.add(negevGroup);

  const negevBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.078, 0.082, 0.34)), primaryMat);
  negevBody.position.set(0, 0.005, 0.02);
  const negevShroud = new THREE.Mesh(track(new THREE.BoxGeometry(0.068, 0.064, 0.25)), darkPolymerMat);
  negevShroud.position.set(0, 0.012, -0.26);
  const negevRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.038, 0.016, 0.28)), metalMat);
  negevRail.position.set(0, 0.054, 0.01);
  const negevBolt = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 0.022, 0.075)), boltSteelMat);
  negevBolt.position.set(-0.042, 0.02, -0.01);

  const negevBarrelGeo = track(new THREE.CylinderGeometry(0.016, 0.018, 0.32, 10));
  negevBarrelGeo.rotateX(Math.PI / 2);
  const negevBarrel = new THREE.Mesh(negevBarrelGeo, metalMat);
  negevBarrel.position.set(0, 0.016, -0.49);
  const negevBrake = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.018, 0.05, 10)).rotateX(Math.PI / 2), metalMat);
  negevBrake.position.set(0, 0.016, -0.66);

  // 150-round box magazine + brass bullet belt
  const negevMagGroup = new THREE.Group();
  negevMagGroup.position.set(-0.035, -0.065, -0.05);
  const negevBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.11, 0.125)), accentMat);
  negevBox.position.set(0, -0.04, 0);
  const negevBelt = new THREE.Mesh(track(new THREE.BoxGeometry(0.045, 0.055, 0.07)), brassMat);
  negevBelt.position.set(0.035, 0.035, 0);
  negevBelt.rotation.z = -0.35;
  negevMagGroup.add(negevBox, negevBelt);

  const negevStock = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.088, 0.19)), darkPolymerMat);
  negevStock.position.set(0, -0.015, 0.27);
  const negevGrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.036, 0.11, 0.048)), darkPolymerMat);
  negevGrip.position.set(0, -0.085, 0.12);
  negevGrip.rotation.x = 0.32;

  negevGroup.add(
    negevBody,
    negevShroud,
    negevRail,
    negevBolt,
    negevBarrel,
    negevBrake,
    negevMagGroup,
    negevStock,
    negevGrip,
  );
  const negevMuzzleAnchor = new THREE.Object3D();
  negevMuzzleAnchor.position.set(0, 0.016, -0.695);
  negevGroup.add(negevMuzzleAnchor);

  // ==========================================
  // 6. FLAMETHROWER VIEWMODEL
  // ==========================================
  const tankRedMat = track(
    new THREE.MeshStandardMaterial({
      color: '#b91c1c',
      roughness: 0.42,
      metalness: 0.45,
    }),
  );
  const pilotGlowMat = track(new THREE.MeshBasicMaterial({ color: '#fb923c' }));
  const flameWeaponGroup = new THREE.Group();
  flameWeaponGroup.visible = false;
  weaponPivot.add(flameWeaponGroup);

  const fBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.072, 0.068, 0.34)), primaryMat);
  fBody.position.set(0, 0.015, -0.02);
  const fPipeGeo = track(new THREE.CylinderGeometry(0.018, 0.018, 0.38, 10));
  fPipeGeo.rotateX(Math.PI / 2);
  const fPipe = new THREE.Mesh(fPipeGeo, metalMat);
  fPipe.position.set(0, 0.02, -0.35);
  const fNozzleGeo = track(new THREE.CylinderGeometry(0.03, 0.022, 0.09, 10));
  fNozzleGeo.rotateX(Math.PI / 2);
  const fNozzle = new THREE.Mesh(fNozzleGeo, darkPolymerMat);
  fNozzle.position.set(0, 0.02, -0.56);
  const fPilot = new THREE.Mesh(track(new THREE.ConeGeometry(0.012, 0.04, 8)).rotateX(Math.PI / 2), pilotGlowMat);
  fPilot.position.set(0, -0.005, -0.61);

  const fTankGroup = new THREE.Group();
  fTankGroup.position.set(0, -0.065, -0.14);
  const fTankGeo = track(new THREE.CylinderGeometry(0.048, 0.048, 0.24, 12));
  fTankGeo.rotateX(Math.PI / 2);
  const fTank = new THREE.Mesh(fTankGeo, tankRedMat);
  const fGauge = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.012, 10)).rotateZ(Math.PI / 2), brassMat);
  fGauge.position.set(-0.046, 0.07, 0.08);
  fTankGroup.add(fTank, fGauge);

  const fHandle = new THREE.Mesh(track(new THREE.BoxGeometry(0.036, 0.11, 0.046)), darkPolymerMat);
  fHandle.position.set(0, -0.075, 0.11);
  fHandle.rotation.x = 0.28;

  flameWeaponGroup.add(fBody, fPipe, fNozzle, fPilot, fTankGroup, fHandle);
  const flameMuzzleAnchor = new THREE.Object3D();
  flameMuzzleAnchor.position.set(0, 0.02, -0.62);
  flameWeaponGroup.add(flameMuzzleAnchor);

  // ==========================================
  // 6B. KNIFE / DIAMOND SWORD / SCHOOL SCISSORS VIEWMODELS (SLOT 3)
  // ==========================================
  const knifeBladeMat = track(
    new THREE.MeshStandardMaterial({
      color: KNIFE_SKINS.classic.bladeColor,
      metalness: KNIFE_SKINS.classic.metalness,
      roughness: KNIFE_SKINS.classic.roughness,
    }),
  );
  const knifeHandleMat = track(
    new THREE.MeshStandardMaterial({
      color: KNIFE_SKINS.classic.handleColor,
      metalness: 0.12,
      roughness: 0.72,
    }),
  );
  const diamondCoreMat = track(
    new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.3, metalness: 0.28 }),
  );
  const diamondEdgeMat = track(
    new THREE.MeshStandardMaterial({ color: '#67e8f9', roughness: 0.22, metalness: 0.35 }),
  );
  const diamondOutlineMat = track(
    new THREE.MeshStandardMaterial({ color: '#0e7490', roughness: 0.42, metalness: 0.25 }),
  );
  const swordWoodMat = track(
    new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.85, metalness: 0.04 }),
  );
  const scissorBladeMat = track(
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.9, roughness: 0.2 }),
  );
  const scissorPlasticMat = track(
    new THREE.MeshStandardMaterial({ color: '#ef4444', metalness: 0.08, roughness: 0.48 }),
  );

  const knifeGroup = new THREE.Group();
  knifeGroup.visible = false;
  weaponPivot.add(knifeGroup);

  // A. Standard & Colored Tactical Combat Knife
  const tacticalKnifeSub = new THREE.Group();
  tacticalKnifeSub.position.set(-0.02, -0.04, -0.02);
  tacticalKnifeSub.rotation.set(0.24, 0.12, -0.14);

  const kHandle = new THREE.Mesh(track(new THREE.BoxGeometry(0.026, 0.115, 0.032)), knifeHandleMat);
  kHandle.position.set(0, -0.045, 0.02);
  const kGuard = new THREE.Mesh(track(new THREE.BoxGeometry(0.048, 0.016, 0.056)), metalMat);
  kGuard.position.set(0, 0.018, 0.014);
  const kBladeBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.01, 0.15, 0.036)), knifeBladeMat);
  kBladeBase.position.set(0, 0.1, 0.008);
  const kBladeTip = new THREE.Mesh(track(new THREE.ConeGeometry(0.022, 0.065, 4)), knifeBladeMat);
  kBladeTip.scale.set(0.28, 1, 0.85);
  kBladeTip.position.set(0, 0.205, 0.008);
  tacticalKnifeSub.add(kHandle, kGuard, kBladeBase, kBladeTip);

  // B. Minecraft Diamond Sword (Voxel / Stepped Pixel Geometry)
  const diamondSwordSub = new THREE.Group();
  diamondSwordSub.visible = false;
  diamondSwordSub.position.set(-0.03, -0.05, -0.05);
  diamondSwordSub.rotation.set(0.32, 0.18, -0.1);
  const px = 0.024;
  const pixelGeo = track(new THREE.BoxGeometry(px * 0.72, px, px));
  const addSwordPx = (gx: number, gy: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(pixelGeo, mat);
    m.position.set(0, gy * px, -gx * px);
    diamondSwordSub.add(m);
  };
  // Handle along diagonal
  addSwordPx(-1, -1, diamondOutlineMat);
  addSwordPx(0, 0, swordWoodMat);
  addSwordPx(1, 1, swordWoodMat);
  // Crossguard
  addSwordPx(0, 3, diamondOutlineMat);
  addSwordPx(1, 2, diamondOutlineMat);
  addSwordPx(2, 2, diamondCoreMat);
  addSwordPx(2, 1, diamondOutlineMat);
  addSwordPx(3, 0, diamondOutlineMat);
  // Diamond blade pixels
  for (let i = 3; i <= 10; i++) {
    addSwordPx(i, i, i % 2 === 0 ? diamondEdgeMat : diamondCoreMat);
    addSwordPx(i - 1, i, diamondOutlineMat);
    addSwordPx(i, i - 1, diamondOutlineMat);
  }
  addSwordPx(11, 11, diamondEdgeMat);
  addSwordPx(10, 11, diamondOutlineMat);
  addSwordPx(11, 10, diamondOutlineMat);

  // C. School Scissors (Two crossing silver blades + red plastic finger rings)
  const scissorsSub = new THREE.Group();
  scissorsSub.visible = false;
  scissorsSub.position.set(-0.02, -0.03, -0.04);
  scissorsSub.rotation.set(0.45, 0.14, -0.2);

  const scBladeGeo = track(new THREE.BoxGeometry(0.007, 0.024, 0.2));
  const scBladeA = new THREE.Mesh(scBladeGeo, scissorBladeMat);
  scBladeA.position.set(-0.004, 0.018, -0.1);
  scBladeA.rotation.x = 0.09;
  const scBladeB = new THREE.Mesh(scBladeGeo, scissorBladeMat);
  scBladeB.position.set(0.004, -0.018, -0.1);
  scBladeB.rotation.x = -0.09;

  const scPivot = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.008, 0.008, 0.022, 8)).rotateZ(Math.PI / 2),
    brassMat,
  );
  scPivot.position.set(0, 0, -0.015);

  const ringGeo = track(new THREE.TorusGeometry(0.028, 0.008, 8, 16));
  const scRingTop = new THREE.Mesh(ringGeo, scissorPlasticMat);
  scRingTop.rotation.y = Math.PI / 2;
  scRingTop.scale.set(1.25, 0.85, 1);
  scRingTop.position.set(-0.004, 0.032, 0.052);

  const scRingBot = new THREE.Mesh(ringGeo, scissorPlasticMat);
  scRingBot.rotation.y = Math.PI / 2;
  scRingBot.scale.set(1.25, 0.85, 1);
  scRingBot.position.set(0.004, -0.032, 0.052);

  const scStemGeo = track(new THREE.BoxGeometry(0.01, 0.016, 0.048));
  const scStemTop = new THREE.Mesh(scStemGeo, scissorPlasticMat);
  scStemTop.position.set(-0.004, 0.016, 0.014);
  const scStemBot = new THREE.Mesh(scStemGeo, scissorPlasticMat);
  scStemBot.position.set(0.004, -0.016, 0.014);

  scissorsSub.add(scBladeA, scBladeB, scPivot, scRingTop, scRingBot, scStemTop, scStemBot);

  knifeGroup.add(tacticalKnifeSub, diamondSwordSub, scissorsSub);
  const knifeMuzzleAnchor = new THREE.Object3D();
  knifeMuzzleAnchor.position.set(0, 0.04, -0.25);
  knifeGroup.add(knifeMuzzleAnchor);

  // ==========================================
  // SHARED MUZZLE FLASH GROUP
  // ==========================================
  const flashTex = track(createMuzzleFlashTexture());
  const flashMat = track(
    new THREE.MeshBasicMaterial({
      map: flashTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );
  const flashPlaneGeo = track(new THREE.PlaneGeometry(0.28, 0.28));
  const flashGroup = new THREE.Group();
  const fp1 = new THREE.Mesh(flashPlaneGeo, flashMat);
  const fp2 = new THREE.Mesh(flashPlaneGeo, flashMat);
  fp2.rotation.y = Math.PI / 2;
  const fp3 = new THREE.Mesh(flashPlaneGeo, flashMat);
  fp3.rotation.x = Math.PI / 2;
  flashGroup.add(fp1, fp2, fp3);
  flashGroup.visible = false;
  m4MuzzleAnchor.add(flashGroup);

  // ==========================================
  // 7. FIRST-PERSON ARMS, SLEEVES & GLOVES
  // ==========================================
  const armsGroup = new THREE.Group();
  weaponPivot.add(armsGroup);

  const rightArmGroup = new THREE.Group();
  rightArmGroup.position.set(0.055, -0.145, 0.22);
  rightArmGroup.rotation.set(0.18, 0.28, -0.08);
  const rightSleeve = new THREE.Mesh(track(new THREE.BoxGeometry(0.072, 0.072, 0.24)), sleeveMat);
  rightSleeve.position.set(0, 0, 0.08);
  const rightCuff = new THREE.Mesh(track(new THREE.BoxGeometry(0.076, 0.076, 0.03)), cuffMat);
  rightCuff.position.set(0, 0, -0.055);
  const rightGlove = new THREE.Mesh(track(new THREE.BoxGeometry(0.056, 0.06, 0.09)), gloveMat);
  rightGlove.position.set(-0.015, 0.018, -0.11);
  rightArmGroup.add(rightSleeve, rightCuff, rightGlove);

  const leftArmGroup = new THREE.Group();
  leftArmGroup.position.set(-0.145, -0.145, 0.1);
  leftArmGroup.rotation.set(0.24, -0.52, 0.16);
  const leftSleeve = new THREE.Mesh(track(new THREE.BoxGeometry(0.068, 0.068, 0.24)), sleeveMat);
  leftSleeve.position.set(0, 0, 0.06);
  const leftCuff = new THREE.Mesh(track(new THREE.BoxGeometry(0.072, 0.072, 0.028)), cuffMat);
  leftCuff.position.set(0, 0, -0.075);
  const leftGlove = new THREE.Mesh(track(new THREE.BoxGeometry(0.054, 0.054, 0.085)), gloveMat);
  leftGlove.position.set(0.012, 0.014, -0.13);
  leftArmGroup.add(leftSleeve, leftCuff, leftGlove);

  armsGroup.add(rightArmGroup, leftArmGroup);

  // Disable shadows on viewmodels
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
    }
  });

  let activeWeapon: WeaponId = 'm4a4';
  let activeSkin: SkinId = 'standard';
  let activeOutfit: OutfitId = 'recruit';
  let activeKnifeSkin: KnifeSkinId = 'classic';
  let recoilZ = 0;
  let recoilPitch = 0;
  let boltBlowback = 0;
  let flashTimer = 0;
  let meleeSwingTimer = 0;
  let knifeSpinTimer = 0;
  const KNIFE_SPIN_DURATION = 0.85;

  const _tempVec = new THREE.Vector3();

  const applyKnifeSkin = (knifeSkinId: KnifeSkinId) => {
    activeKnifeSkin = knifeSkinId;
    const spec = KNIFE_SKINS[knifeSkinId] || KNIFE_SKINS.classic;
    tacticalKnifeSub.visible = spec.modelType === 'knife';
    diamondSwordSub.visible = spec.modelType === 'diamond_sword';
    scissorsSub.visible = spec.modelType === 'scissors';

    knifeBladeMat.color.set(spec.bladeColor);
    knifeBladeMat.metalness = spec.metalness;
    knifeBladeMat.roughness = spec.roughness;
    knifeHandleMat.color.set(spec.handleColor);
  };

  const setActiveWeapon = (weaponId: WeaponId) => {
    activeWeapon = weaponId;
    m4Group.visible = weaponId === 'm4a4';
    akGroup.visible = weaponId === 'akm47';
    pistolGroup.visible = weaponId === 'pistol';
    awpGroup.visible = weaponId === 'awp';
    negevGroup.visible = weaponId === 'negev';
    flameWeaponGroup.visible = weaponId === 'flamethrower';
    knifeGroup.visible = weaponId === 'knife';
    leftArmGroup.visible = weaponId !== 'knife';

    const anchor =
      weaponId === 'm4a4'
        ? m4MuzzleAnchor
        : weaponId === 'akm47'
          ? akMuzzleAnchor
          : weaponId === 'awp'
            ? awpMuzzleAnchor
            : weaponId === 'negev'
              ? negevMuzzleAnchor
              : weaponId === 'flamethrower'
                ? flameMuzzleAnchor
                : weaponId === 'knife'
                  ? knifeMuzzleAnchor
                  : pistolMuzzleAnchor;
    anchor.add(flashGroup);

    recoilZ = 0;
    recoilPitch = 0;
    boltBlowback = 0;
    flashTimer = 0;
    meleeSwingTimer = 0;
    knifeSpinTimer = 0;
    knifeGroup.rotation.set(0, 0, 0);
    flashGroup.visible = false;

    applySkin(activeSkin);
    applyKnifeSkin(activeKnifeSkin);
    applyOutfit(activeOutfit);
  };

  const applySkin = (skinId: SkinId) => {
    activeSkin = skinId;
    const spec = SKINS[skinId];
    primaryMat.color.set(spec.primaryColor);
    primaryMat.metalness = spec.metalness;
    primaryMat.roughness = spec.roughness;

    accentMat.color.set(spec.accentColor);
    metalMat.color.set(spec.metalColor);

    if (skinId === 'standard') {
      akWoodMat.color.set('#8f4d28');
      akWoodMat.metalness = 0.05;
      akWoodMat.roughness = 0.68;
      awpOliveMat.color.set('#46612d');
      awpOliveMat.metalness = 0.14;
      awpOliveMat.roughness = 0.62;
    } else {
      akWoodMat.color.set(spec.accentColor);
      akWoodMat.metalness = spec.metalness * 0.6;
      akWoodMat.roughness = spec.roughness;
      awpOliveMat.color.set(spec.primaryColor);
      awpOliveMat.metalness = spec.metalness;
      awpOliveMat.roughness = spec.roughness;
    }
  };

  const applyOutfit = (outfitId: OutfitId) => {
    activeOutfit = outfitId;
    const outfit = OUTFITS[outfitId] || OUTFITS.recruit;
    sleeveMat.color.set(outfit.jacketColor);
    cuffMat.color.set(outfit.vestColor);
    gloveMat.color.set(outfit.gloveColor);
  };

  const getMuzzleWorldPosition = (out: THREE.Vector3): THREE.Vector3 => {
    const anchor =
      activeWeapon === 'm4a4'
        ? m4MuzzleAnchor
        : activeWeapon === 'akm47'
          ? akMuzzleAnchor
          : activeWeapon === 'awp'
            ? awpMuzzleAnchor
            : activeWeapon === 'negev'
              ? negevMuzzleAnchor
              : activeWeapon === 'flamethrower'
                ? flameMuzzleAnchor
                : activeWeapon === 'knife'
                  ? knifeMuzzleAnchor
                  : pistolMuzzleAnchor;
    return anchor.getWorldPosition(out);
  };

  const triggerKnifeSpin = () => {
    if (activeWeapon !== 'knife') return;
    knifeSpinTimer = KNIFE_SPIN_DURATION;
  };

  const triggerShot = () => {
    if (activeWeapon === 'knife') {
      knifeSpinTimer = 0;
      knifeGroup.rotation.set(0, 0, 0);
      meleeSwingTimer = 0.28;
      return;
    }
    const kick =
      activeWeapon === 'awp'
        ? 0.095
        : activeWeapon === 'akm47'
          ? 0.058
          : activeWeapon === 'negev'
            ? 0.036
            : activeWeapon === 'flamethrower'
              ? 0.018
              : activeWeapon === 'pistol'
                ? 0.04
                : 0.045;
    const pitchAmt =
      activeWeapon === 'awp'
        ? 0.15
        : activeWeapon === 'akm47'
          ? 0.095
          : activeWeapon === 'negev'
            ? 0.048
            : activeWeapon === 'flamethrower'
              ? 0.02
              : activeWeapon === 'pistol'
                ? 0.11
                : 0.065;
    recoilZ = Math.min(recoilZ + kick, 0.13);
    recoilPitch = Math.min(recoilPitch + pitchAmt, 0.2);
    boltBlowback = activeWeapon === 'pistol' ? 0.048 : activeWeapon === 'awp' ? 0.075 : 0.042;
    flashTimer = activeWeapon === 'flamethrower' ? 0.08 : 0.048;
    flashGroup.visible = true;
    flashGroup.rotation.z = Math.random() * Math.PI * 2;
    flashMat.opacity = 1.0;
  };

  const update = (
    dt: number,
    elapsed: number,
    moveSpeedNorm: number,
    isReloading: boolean,
    reloadProgress: number,
  ) => {
    recoilZ = THREE.MathUtils.damp(recoilZ, 0, 18, dt);
    recoilPitch = THREE.MathUtils.damp(recoilPitch, 0, 16, dt);
    boltBlowback = THREE.MathUtils.damp(boltBlowback, 0, 26, dt);
    if (meleeSwingTimer > 0) {
      meleeSwingTimer = Math.max(0, meleeSwingTimer - dt);
    }
    if (knifeSpinTimer > 0) {
      knifeSpinTimer = Math.max(0, knifeSpinTimer - dt);
    }

    m4Bolt.position.z = 0.01 + boltBlowback;
    akBolt.position.z = -0.01 + boltBlowback;
    pSlide.position.z = -0.05 + boltBlowback;
    awpBolt.position.z = 0.05 + boltBlowback;
    negevBolt.position.z = -0.01 + boltBlowback;
    fPilot.scale.setScalar(0.85 + Math.sin(elapsed * 28) * 0.2);

    if (flashTimer > 0) {
      flashTimer -= dt;
      if (flashTimer <= 0) {
        flashGroup.visible = false;
        flashMat.opacity = 0;
      } else {
        flashMat.opacity = flashTimer / (activeWeapon === 'flamethrower' ? 0.08 : 0.048);
      }
    }

    const idleX = Math.cos(elapsed * 1.4) * 0.0022;
    const idleY = Math.sin(elapsed * 2.2) * 0.0022;
    const walkBobX = Math.cos(elapsed * 8.5) * 0.012 * moveSpeedNorm;
    const walkBobY = Math.abs(Math.sin(elapsed * 8.5)) * -0.012 * moveSpeedNorm;

    let reloadRoll = 0;
    let reloadPitch = 0;
    let magOffsetY = 0;
    if (isReloading) {
      const env = Math.sin(reloadProgress * Math.PI);
      reloadRoll = env * 0.42;
      reloadPitch = env * -0.25;
      if (reloadProgress < 0.45) {
        magOffsetY = -(reloadProgress / 0.45) * 0.22;
      } else if (reloadProgress < 0.75) {
        magOffsetY = -0.22;
      } else {
        magOffsetY = -((1 - reloadProgress) / 0.25) * 0.22;
      }
    }

    let swingX = 0;
    let swingZ = 0;
    let swingPitch = 0;
    let swingYaw = 0;
    let swingRoll = 0;
    if (meleeSwingTimer > 0) {
      const p = 1 - meleeSwingTimer / 0.28;
      const env = Math.sin(p * Math.PI);
      swingX = -env * 0.14;
      swingZ = -env * 0.11;
      swingPitch = -env * 0.58;
      swingYaw = env * 0.65;
      swingRoll = env * 0.75;
    }

    let spinX = 0;
    let spinY = 0;
    let spinRoll = 0;
    if (knifeSpinTimer > 0 && activeWeapon === 'knife') {
      const p = 1 - knifeSpinTimer / KNIFE_SPIN_DURATION;
      const eased = 1 - Math.pow(1 - p, 2.2);
      const env = Math.sin(p * Math.PI);
      knifeGroup.rotation.set(-eased * Math.PI * 4, env * 0.26, env * 0.36);
      spinX = -env * 0.045;
      spinY = env * 0.04;
      spinRoll = env * 0.18;
    } else {
      knifeGroup.rotation.set(0, 0, 0);
    }

    m4MagGroup.position.y = -0.068 + magOffsetY;
    akMagGroup.position.y = -0.048 + magOffsetY;
    pMagGroup.position.y = -0.125 + magOffsetY;
    awpMagGroup.position.y = -0.048 + magOffsetY;
    negevMagGroup.position.y = -0.065 + magOffsetY;
    fTankGroup.position.y = -0.065 + magOffsetY;

    weaponPivot.position.set(
      idleX + walkBobX + swingX + spinX,
      idleY + walkBobY + spinY,
      recoilZ + swingZ,
    );
    weaponPivot.rotation.set(
      recoilPitch + reloadPitch + swingPitch,
      swingYaw,
      reloadRoll + swingRoll + spinRoll,
    );
    void _tempVec;
  };

  const dispose = () => {
    for (const item of disposables) {
      item.dispose();
    }
  };

  return {
    root,
    getMuzzleWorldPosition,
    setActiveWeapon,
    applySkin,
    applyOutfit,
    applyKnifeSkin,
    triggerShot,
    triggerKnifeSpin,
    update,
    dispose,
  };
}
