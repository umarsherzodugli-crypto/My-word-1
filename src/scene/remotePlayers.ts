import * as THREE from 'three';
import {
  KNIFE_SKINS,
  OUTFITS,
  SKINS,
  type KnifeSkinId,
  type OutfitId,
  type RemotePlayerSnapshot,
  type SkinId,
  type TeamId,
  type WeaponId,
} from '../shared/mpProtocol';

const EYE_HEIGHT = 1.68;

interface RemoteAvatarSlot {
  id: string;
  name: string;
  color: string;
  team: TeamId;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  pistolMesh: THREE.Group;
  rifleMesh: THREE.Group;
  akMesh: THREE.Group;
  awpMesh: THREE.Group;
  negevMesh: THREE.Group;
  flameMesh: THREE.Group;
  knifeMesh: THREE.Group;
  tacticalKnifeSub: THREE.Group;
  diamondSwordSub: THREE.Group;
  scissorsSub: THREE.Group;
  flameAuraMesh: THREE.Mesh;
  burning: boolean;
  accentMat: THREE.MeshStandardMaterial;
  jacketMat: THREE.MeshStandardMaterial;
  vestMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  gloveMat: THREE.MeshStandardMaterial;
  visorMat: THREE.MeshStandardMaterial;
  weaponPrimaryMat: THREE.MeshStandardMaterial;
  knifeBladeMat: THREE.MeshStandardMaterial;
  hpBarGroup: THREE.Group;
  hpFillMesh: THREE.Mesh;
  nameSprite: THREE.Sprite;
  nameTex: THREE.CanvasTexture;
  hitboxes: THREE.Object3D[];
  hitFlashTimer: number;
  targetPos: THREE.Vector3;
  targetYaw: number;
  targetPitch: number;
  walkPhase: number;
  lastX: number;
  lastZ: number;
  weaponId: WeaponId;
  skinId: SkinId;
  outfitId: OutfitId;
  knifeSkinId: KnifeSkinId;
}

export interface RemotePlayersSystem {
  group: THREE.Group;
  raycastTargets: THREE.Object3D[];
  syncPlayers: (players: RemotePlayerSnapshot[], localPlayerId: string | null) => void;
  getPlayerTeam: (playerId: string) => TeamId | null;
  triggerHitFlash: (playerId: string) => void;
  update: (dt: number, cameraPos: THREE.Vector3) => void;
  dispose: () => void;
}

function createNameLabelTexture(name: string, color: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 64);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.beginPath();
  ctx.roundRect(16, 12, 224, 40, 10);
  ctx.fill();

  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.slice(0, 16), 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createRemotePlayersSystem(): RemotePlayersSystem {
  const group = new THREE.Group();
  group.name = 'RemotePlayersSystem';

  const sharedDisposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    sharedDisposables.push(item);
    return item;
  };

  // Shared geometries across all remote avatars
  const legGeo = track(new THREE.BoxGeometry(0.2, 0.76, 0.22));
  legGeo.translate(0, -0.38, 0);
  const bootGeo = track(new THREE.BoxGeometry(0.21, 0.14, 0.28));
  bootGeo.translate(0, -0.72, 0.03);
  const torsoGeo = track(new THREE.BoxGeometry(0.52, 0.72, 0.28));
  const vestGeo = track(new THREE.BoxGeometry(0.55, 0.44, 0.31));
  const headGeo = track(new THREE.BoxGeometry(0.34, 0.34, 0.34));
  const visorGeo = track(new THREE.BoxGeometry(0.28, 0.09, 0.04));
  const armGeo = track(new THREE.BoxGeometry(0.16, 0.44, 0.16));
  armGeo.translate(0, -0.16, 0);
  const gloveGeo = track(new THREE.BoxGeometry(0.17, 0.14, 0.17));
  gloveGeo.translate(0, -0.44, 0);
  const bandGeo = track(new THREE.BoxGeometry(0.18, 0.1, 0.18));
  bandGeo.translate(0, -0.1, 0);

  const hpBgGeo = track(new THREE.PlaneGeometry(0.76, 0.09));
  const hpFillGeo = track(new THREE.PlaneGeometry(0.7, 0.055));

  // Shared 3rd-person weapon geometries
  const pSlideGeo = track(new THREE.BoxGeometry(0.05, 0.05, 0.24));
  const pGripGeo = track(new THREE.BoxGeometry(0.04, 0.12, 0.05));
  const rifleBodyGeo = track(new THREE.BoxGeometry(0.06, 0.08, 0.46));
  const rifleBarrelGeo = track(new THREE.CylinderGeometry(0.015, 0.015, 0.32, 8));
  rifleBarrelGeo.rotateX(Math.PI / 2);
  const rifleMagGeo = track(new THREE.BoxGeometry(0.04, 0.15, 0.08));

  const awpBodyGeo = track(new THREE.BoxGeometry(0.065, 0.085, 0.62));
  const awpBarrelGeo = track(new THREE.CylinderGeometry(0.014, 0.016, 0.56, 8));
  awpBarrelGeo.rotateX(Math.PI / 2);
  const awpScopeGeo = track(new THREE.CylinderGeometry(0.024, 0.024, 0.24, 8));
  awpScopeGeo.rotateX(Math.PI / 2);

  const negevBodyGeo = track(new THREE.BoxGeometry(0.095, 0.1, 0.56));
  const negevDrumGeo = track(new THREE.BoxGeometry(0.13, 0.12, 0.12));
  const flameTankGeo = track(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 8));
  const flameAuraGeo = track(new THREE.ConeGeometry(0.45, 1.35, 7, 1, true));

  const pantsMat = track(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.88 }));
  const bootMat = track(new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.84 }));
  const skinMat = track(new THREE.MeshStandardMaterial({ color: '#e6b894', roughness: 0.72 }));
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.35, metalness: 0.8 }),
  );
  const akWoodMat = track(new THREE.MeshStandardMaterial({ color: '#8f4d28', roughness: 0.68 }));
  const awpOliveMat = track(new THREE.MeshStandardMaterial({ color: '#3b5332', roughness: 0.55 }));
  const brassMat = track(
    new THREE.MeshStandardMaterial({ color: '#ca8a04', roughness: 0.28, metalness: 0.82 }),
  );
  const redTankMat = track(new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.45 }));
  const diamondSwordMat = track(new THREE.MeshStandardMaterial({ color: '#22d3ee', roughness: 0.35 }));
  const swordHandleMat = track(new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.85 }));
  const scissorSteelMat = track(
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.25, metalness: 0.88 }),
  );
  const scissorRedMat = track(new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.45 }));
  const flameAuraMat = track(
    new THREE.MeshBasicMaterial({
      color: '#ff6b1a',
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const hpBgMat = track(new THREE.MeshBasicMaterial({ color: '#0f172a', side: THREE.DoubleSide }));
  const hpFillMat = track(new THREE.MeshBasicMaterial({ color: '#10b981', side: THREE.DoubleSide }));

  const slots = new Map<string, RemoteAvatarSlot>();
  const raycastTargets: THREE.Object3D[] = [];

  const rebuildRaycastTargets = () => {
    raycastTargets.length = 0;
    for (const slot of slots.values()) {
      raycastTargets.push(...slot.hitboxes);
    }
  };

  const createAvatar = (snap: RemotePlayerSnapshot): RemoteAvatarSlot => {
    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const outfitSpec = OUTFITS[snap.outfitId] || OUTFITS.recruit;
    const accentMat = new THREE.MeshStandardMaterial({
      color: snap.color,
      roughness: 0.65,
      metalness: 0.08,
    });
    const jacketMat = new THREE.MeshStandardMaterial({
      color: outfitSpec.jacketColor,
      roughness: 0.72,
      metalness: 0.06,
    });
    const vestMat = new THREE.MeshStandardMaterial({
      color: outfitSpec.vestColor,
      roughness: 0.68,
      metalness: 0.14,
    });
    const avatarPantsMat = new THREE.MeshStandardMaterial({
      color: outfitSpec.pantsColor,
      roughness: 0.86,
    });
    const gloveMat = new THREE.MeshStandardMaterial({
      color: outfitSpec.gloveColor,
      roughness: 0.78,
    });
    const visorMat = new THREE.MeshStandardMaterial({
      color: outfitSpec.visorColor,
      roughness: 0.25,
      metalness: 0.5,
    });
    const weaponPrimaryMat = new THREE.MeshStandardMaterial({
      color: SKINS[snap.skinId].primaryColor,
      roughness: SKINS[snap.skinId].roughness,
      metalness: SKINS[snap.skinId].metalness,
    });
    const initKnifeSkin = KNIFE_SKINS[snap.knifeSkinId || 'classic'] || KNIFE_SKINS.classic;
    const knifeBladeMat = new THREE.MeshStandardMaterial({
      color: initKnifeSkin.bladeColor,
      roughness: initKnifeSkin.roughness,
      metalness: initKnifeSkin.metalness,
    });

    // Legs
    const leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(-0.13, 0.76, 0);
    const legL = new THREE.Mesh(legGeo, avatarPantsMat);
    const bootL = new THREE.Mesh(bootGeo, bootMat);
    legL.castShadow = true;
    legL.userData = { playerId: snap.id, isHead: false };
    bootL.userData = { playerId: snap.id, isHead: false };
    leftLegPivot.add(legL, bootL);

    const rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0.13, 0.76, 0);
    const legR = new THREE.Mesh(legGeo, avatarPantsMat);
    const bootR = new THREE.Mesh(bootGeo, bootMat);
    legR.castShadow = true;
    legR.userData = { playerId: snap.id, isHead: false };
    bootR.userData = { playerId: snap.id, isHead: false };
    rightLegPivot.add(legR, bootR);

    // Torso & tactical vest
    const torso = new THREE.Mesh(torsoGeo, jacketMat);
    torso.position.set(0, 1.12, 0);
    torso.castShadow = true;
    torso.userData = { playerId: snap.id, isHead: false };
    const vest = new THREE.Mesh(vestGeo, vestMat);
    vest.position.set(0, 1.15, 0);
    vest.castShadow = true;
    vest.userData = { playerId: snap.id, isHead: false };

    // Head + tactical visor
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.52, 0);
    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.y = 0.18;
    head.castShadow = true;
    head.userData = { playerId: snap.id, isHead: true };
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0, 0.21, -0.17);
    visor.userData = { playerId: snap.id, isHead: true };
    headPivot.add(head, visor);

    // Arms (jacket sleeves + team armband + tactical gloves)
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.34, 1.4, 0);
    const armL = new THREE.Mesh(armGeo, jacketMat);
    armL.castShadow = true;
    armL.userData = { playerId: snap.id, isHead: false };
    const bandL = new THREE.Mesh(bandGeo, accentMat);
    const gloveL = new THREE.Mesh(gloveGeo, gloveMat);
    leftArmPivot.add(armL, bandL, gloveL);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.34, 1.4, 0);
    rightArmPivot.rotation.x = Math.PI / 2 - 0.15;
    const armR = new THREE.Mesh(armGeo, jacketMat);
    armR.castShadow = true;
    armR.userData = { playerId: snap.id, isHead: false };
    const bandR = new THREE.Mesh(bandGeo, accentMat);
    const gloveR = new THREE.Mesh(gloveGeo, gloveMat);
    rightArmPivot.add(armR, bandR, gloveR);

    // 3rd-person weapon models attached to right hand
    const handAnchor = new THREE.Group();
    handAnchor.position.set(0, -0.46, 0);
    handAnchor.rotation.x = -Math.PI / 2 + 0.15;
    rightArmPivot.add(handAnchor);

    const pistolMesh = new THREE.Group();
    const pSlide = new THREE.Mesh(pSlideGeo, weaponPrimaryMat);
    pSlide.position.set(0, 0.04, -0.08);
    const pGrip = new THREE.Mesh(pGripGeo, darkMetalMat);
    pGrip.position.set(0, -0.03, 0);
    pistolMesh.add(pSlide, pGrip);

    const rifleMesh = new THREE.Group();
    const rBody = new THREE.Mesh(rifleBodyGeo, weaponPrimaryMat);
    rBody.position.set(0, 0.04, -0.16);
    const rBarrel = new THREE.Mesh(rifleBarrelGeo, darkMetalMat);
    rBarrel.position.set(0, 0.04, -0.52);
    const rMag = new THREE.Mesh(rifleMagGeo, darkMetalMat);
    rMag.position.set(0, -0.06, -0.18);
    rifleMesh.add(rBody, rBarrel, rMag);

    const akMesh = new THREE.Group();
    const aBody = new THREE.Mesh(rifleBodyGeo, weaponPrimaryMat);
    aBody.position.set(0, 0.04, -0.16);
    const aWood = new THREE.Mesh(rifleBarrelGeo, akWoodMat);
    aWood.scale.set(2.2, 2.2, 0.55);
    aWood.position.set(0, 0.04, -0.42);
    const aBarrel = new THREE.Mesh(rifleBarrelGeo, darkMetalMat);
    aBarrel.position.set(0, 0.04, -0.54);
    const aMag = new THREE.Mesh(rifleMagGeo, akWoodMat);
    aMag.position.set(0, -0.07, -0.2);
    aMag.rotation.x = -0.24;
    akMesh.add(aBody, aWood, aBarrel, aMag);

    const awpMesh = new THREE.Group();
    const awpStock = new THREE.Mesh(awpBodyGeo, awpOliveMat);
    awpStock.position.set(0, 0.035, -0.18);
    const awpBrl = new THREE.Mesh(awpBarrelGeo, darkMetalMat);
    awpBrl.position.set(0, 0.055, -0.68);
    const awpScp = new THREE.Mesh(awpScopeGeo, darkMetalMat);
    awpScp.position.set(0, 0.11, -0.24);
    awpMesh.add(awpStock, awpBrl, awpScp);

    const negevMesh = new THREE.Group();
    const nBody = new THREE.Mesh(negevBodyGeo, weaponPrimaryMat);
    nBody.position.set(0, 0.04, -0.22);
    const nBarrel = new THREE.Mesh(rifleBarrelGeo, darkMetalMat);
    nBarrel.position.set(0, 0.045, -0.58);
    const nDrum = new THREE.Mesh(negevDrumGeo, brassMat);
    nDrum.position.set(0.02, -0.07, -0.22);
    negevMesh.add(nBody, nBarrel, nDrum);

    const flameMesh = new THREE.Group();
    const fBody = new THREE.Mesh(rifleBodyGeo, darkMetalMat);
    fBody.position.set(0, 0.04, -0.18);
    const fBarrel = new THREE.Mesh(rifleBarrelGeo, darkMetalMat);
    fBarrel.position.set(0, 0.04, -0.52);
    const fTank = new THREE.Mesh(flameTankGeo, redTankMat);
    fTank.position.set(0, -0.09, -0.22);
    flameMesh.add(fBody, fBarrel, fTank);

    const knifeMesh = new THREE.Group();
    const tacticalKnifeSub = new THREE.Group();
    const tkHandle = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.12, 0.035)), darkMetalMat);
    tkHandle.position.set(0, -0.02, 0);
    const tkBlade = new THREE.Mesh(track(new THREE.BoxGeometry(0.015, 0.22, 0.045)), knifeBladeMat);
    tkBlade.position.set(0, 0.14, -0.02);
    tkBlade.rotation.x = -0.35;
    tacticalKnifeSub.add(tkHandle, tkBlade);

    const diamondSwordSub = new THREE.Group();
    const dsHandle = new THREE.Mesh(track(new THREE.BoxGeometry(0.035, 0.14, 0.035)), swordHandleMat);
    dsHandle.position.set(0, -0.02, 0);
    const dsGuard = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.04, 0.04)), diamondSwordMat);
    dsGuard.position.set(0, 0.06, -0.03);
    const dsBlade = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, 0.44, 0.035)), diamondSwordMat);
    dsBlade.position.set(0, 0.27, -0.14);
    dsBlade.rotation.x = -0.45;
    diamondSwordSub.add(dsHandle, dsGuard, dsBlade);

    const scissorsSub = new THREE.Group();
    const scB1 = new THREE.Mesh(track(new THREE.BoxGeometry(0.012, 0.03, 0.24)), scissorSteelMat);
    scB1.position.set(-0.008, 0.04, -0.12);
    scB1.rotation.x = 0.12;
    const scB2 = new THREE.Mesh(track(new THREE.BoxGeometry(0.012, 0.03, 0.24)), scissorSteelMat);
    scB2.position.set(0.008, 0, -0.12);
    scB2.rotation.x = -0.12;
    const scH = new THREE.Mesh(track(new THREE.BoxGeometry(0.035, 0.09, 0.08)), scissorRedMat);
    scH.position.set(0, 0.02, 0.03);
    scissorsSub.add(scB1, scB2, scH);

    knifeMesh.add(tacticalKnifeSub, diamondSwordSub, scissorsSub);

    handAnchor.add(pistolMesh, rifleMesh, akMesh, awpMesh, negevMesh, flameMesh, knifeMesh);

    const flameAuraMesh = new THREE.Mesh(flameAuraGeo, flameAuraMat);
    flameAuraMesh.position.set(0, 1.15, 0);
    flameAuraMesh.visible = false;

    // Floating Name & HP Bar
    const nameTex = createNameLabelTexture(snap.name, snap.color);
    const nameMat = new THREE.SpriteMaterial({
      map: nameTex,
      transparent: true,
      depthTest: false,
    });
    const nameSprite = new THREE.Sprite(nameMat);
    nameSprite.position.set(0, 2.34, 0);
    nameSprite.scale.set(1.35, 0.34, 1);

    const hpBarGroup = new THREE.Group();
    hpBarGroup.position.set(0, 2.08, 0);
    const hpBg = new THREE.Mesh(hpBgGeo, hpBgMat);
    const hpFillMesh = new THREE.Mesh(hpFillGeo, hpFillMat);
    hpFillMesh.position.z = 0.005;
    hpBarGroup.add(hpBg, hpFillMesh);

    bodyPivot.add(
      leftLegPivot,
      rightLegPivot,
      torso,
      vest,
      headPivot,
      leftArmPivot,
      rightArmPivot,
      flameAuraMesh,
    );
    root.add(bodyPivot, hpBarGroup, nameSprite);

    const feetY = snap.y - EYE_HEIGHT;
    root.position.set(snap.x, feetY, snap.z);
    bodyPivot.rotation.y = snap.yaw;

    group.add(root);

    const hitboxes: THREE.Object3D[] = [
      torso,
      vest,
      head,
      visor,
      legL,
      bootL,
      legR,
      bootR,
      armL,
      armR,
    ];

    const slot: RemoteAvatarSlot = {
      id: snap.id,
      name: snap.name,
      color: snap.color,
      team: snap.team,
      root,
      bodyPivot,
      headPivot,
      leftArmPivot,
      rightArmPivot,
      leftLegPivot,
      rightLegPivot,
      pistolMesh,
      rifleMesh,
      akMesh,
      awpMesh,
      negevMesh,
      flameMesh,
      knifeMesh,
      tacticalKnifeSub,
      diamondSwordSub,
      scissorsSub,
      flameAuraMesh,
      burning: Boolean(snap.burning),
      accentMat,
      jacketMat,
      vestMat,
      pantsMat: avatarPantsMat,
      gloveMat,
      visorMat,
      weaponPrimaryMat,
      knifeBladeMat,
      hpBarGroup,
      hpFillMesh,
      nameSprite,
      nameTex,
      hitboxes,
      hitFlashTimer: 0,
      targetPos: new THREE.Vector3(snap.x, feetY, snap.z),
      targetYaw: snap.yaw,
      targetPitch: snap.pitch,
      walkPhase: 0,
      lastX: snap.x,
      lastZ: snap.z,
      weaponId: snap.weaponId,
      skinId: snap.skinId,
      outfitId: snap.outfitId || 'recruit',
      knifeSkinId: snap.knifeSkinId || 'classic',
    };

    applyAvatarGear(
      slot,
      snap.weaponId,
      snap.skinId,
      snap.outfitId || 'recruit',
      snap.knifeSkinId || 'classic',
    );
    return slot;
  };

  const applyAvatarGear = (
    slot: RemoteAvatarSlot,
    weaponId: WeaponId,
    skinId: SkinId,
    outfitId: OutfitId,
    knifeSkinId: KnifeSkinId,
  ) => {
    slot.weaponId = weaponId;
    slot.pistolMesh.visible = weaponId === 'pistol';
    slot.rifleMesh.visible = weaponId === 'm4a4';
    slot.akMesh.visible = weaponId === 'akm47';
    slot.awpMesh.visible = weaponId === 'awp';
    slot.negevMesh.visible = weaponId === 'negev';
    slot.flameMesh.visible = weaponId === 'flamethrower';
    slot.knifeMesh.visible = weaponId === 'knife';

    const kSpec = KNIFE_SKINS[knifeSkinId] || KNIFE_SKINS.classic;
    slot.tacticalKnifeSub.visible = kSpec.modelType === 'knife';
    slot.diamondSwordSub.visible = kSpec.modelType === 'diamond_sword';
    slot.scissorsSub.visible = kSpec.modelType === 'scissors';
    if (slot.knifeSkinId !== knifeSkinId) {
      slot.knifeSkinId = knifeSkinId;
      slot.knifeBladeMat.color.set(kSpec.bladeColor);
      slot.knifeBladeMat.metalness = kSpec.metalness;
      slot.knifeBladeMat.roughness = kSpec.roughness;
    }

    if (slot.skinId !== skinId) {
      slot.skinId = skinId;
      const spec = SKINS[skinId] || SKINS.standard;
      slot.weaponPrimaryMat.color.set(spec.primaryColor);
      slot.weaponPrimaryMat.metalness = spec.metalness;
      slot.weaponPrimaryMat.roughness = spec.roughness;
    }

    if (slot.outfitId !== outfitId) {
      slot.outfitId = outfitId;
      const outfit = OUTFITS[outfitId] || OUTFITS.recruit;
      slot.jacketMat.color.set(outfit.jacketColor);
      slot.vestMat.color.set(outfit.vestColor);
      slot.pantsMat.color.set(outfit.pantsColor);
      slot.gloveMat.color.set(outfit.gloveColor);
      slot.visorMat.color.set(outfit.visorColor);
    }
  };

  const disposeSlot = (slot: RemoteAvatarSlot) => {
    group.remove(slot.root);
    slot.accentMat.dispose();
    slot.jacketMat.dispose();
    slot.vestMat.dispose();
    slot.pantsMat.dispose();
    slot.gloveMat.dispose();
    slot.visorMat.dispose();
    slot.weaponPrimaryMat.dispose();
    slot.knifeBladeMat.dispose();
    slot.nameTex.dispose();
    (slot.nameSprite.material as THREE.SpriteMaterial).dispose();
  };

  const syncPlayers = (players: RemotePlayerSnapshot[], localPlayerId: string | null) => {
    const activeIds = new Set<string>();
    let targetsChanged = false;
    for (const snap of players) {
      if (snap.id === localPlayerId) continue;
      activeIds.add(snap.id);

      let slot = slots.get(snap.id);
      if (!slot) {
        slot = createAvatar(snap);
        slots.set(snap.id, slot);
        targetsChanged = true;
      }

      if (slot.color !== snap.color || slot.name !== snap.name) {
        slot.color = snap.color;
        slot.name = snap.name;
        slot.accentMat.color.set(snap.color);
        slot.nameTex.dispose();
        slot.nameTex = createNameLabelTexture(snap.name, snap.color);
        const spriteMat = slot.nameSprite.material as THREE.SpriteMaterial;
        spriteMat.map = slot.nameTex;
        spriteMat.needsUpdate = true;
      }

      slot.team = snap.team;
      slot.burning = Boolean(snap.burning);
      slot.flameAuraMesh.visible = slot.burning;
      slot.targetPos.set(snap.x, snap.y - EYE_HEIGHT, snap.z);
      slot.targetYaw = snap.yaw;
      slot.targetPitch = snap.pitch;
      applyAvatarGear(
        slot,
        snap.weaponId,
        snap.skinId,
        snap.outfitId || 'recruit',
        snap.knifeSkinId || 'classic',
      );

      const hpRatio = THREE.MathUtils.clamp(snap.hp / 100, 0, 1);
      slot.hpFillMesh.scale.x = Math.max(0.001, hpRatio);
      slot.hpFillMesh.position.x = -(1 - hpRatio) * 0.35;
    }

    for (const [id, slot] of slots) {
      if (!activeIds.has(id)) {
        disposeSlot(slot);
        slots.delete(id);
        targetsChanged = true;
      }
    }

    if (targetsChanged) {
      rebuildRaycastTargets();
    }
  };

  const getPlayerTeam = (playerId: string): TeamId | null => {
    return slots.get(playerId)?.team ?? null;
  };

  const triggerHitFlash = (playerId: string) => {
    const slot = slots.get(playerId);
    if (!slot) return;
    slot.hitFlashTimer = 0.14;
    slot.jacketMat.emissive.setHex(0x7f1d1d);
  };

  const update = (dt: number, cameraPos: THREE.Vector3) => {
    for (const slot of slots.values()) {
      if (slot.hitFlashTimer > 0) {
        slot.hitFlashTimer -= dt;
        if (slot.hitFlashTimer <= 0) {
          slot.jacketMat.emissive.setHex(slot.burning ? 0x7c2d12 : 0x000000);
        }
      } else if (slot.burning) {
        slot.jacketMat.emissive.setHex(0x7c2d12);
      } else {
        slot.jacketMat.emissive.setHex(0x000000);
      }

      if (slot.burning) {
        slot.flameAuraMesh.visible = true;
        slot.flameAuraMesh.rotation.y += dt * 7;
        const pulse = 0.92 + Math.sin(performance.now() * 0.018) * 0.12;
        slot.flameAuraMesh.scale.set(pulse, 0.95 + (pulse - 0.92), pulse);
      } else {
        slot.flameAuraMesh.visible = false;
      }

      slot.root.position.x = THREE.MathUtils.damp(slot.root.position.x, slot.targetPos.x, 14, dt);
      slot.root.position.y = THREE.MathUtils.damp(slot.root.position.y, slot.targetPos.y, 16, dt);
      slot.root.position.z = THREE.MathUtils.damp(slot.root.position.z, slot.targetPos.z, 14, dt);

      // Shortest-angle yaw interpolation
      let diff = slot.targetYaw - slot.bodyPivot.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      slot.bodyPivot.rotation.y += diff * Math.min(1, dt * 14);

      slot.headPivot.rotation.x = THREE.MathUtils.damp(
        slot.headPivot.rotation.x,
        slot.targetPitch * 0.65,
        14,
        dt,
      );
      slot.rightArmPivot.rotation.x = Math.PI / 2 - 0.15 + slot.headPivot.rotation.x;

      const movedDist = Math.hypot(
        slot.root.position.x - slot.lastX,
        slot.root.position.z - slot.lastZ,
      );
      slot.lastX = slot.root.position.x;
      slot.lastZ = slot.root.position.z;

      const speed = dt > 0.0001 ? movedDist / dt : 0;
      if (speed > 0.35) {
        slot.walkPhase += dt * Math.min(11, speed * 1.9);
        const swing = Math.sin(slot.walkPhase) * 0.55;
        slot.leftLegPivot.rotation.x = swing;
        slot.rightLegPivot.rotation.x = -swing;
        slot.leftArmPivot.rotation.x = -swing * 0.45;
      } else {
        slot.leftLegPivot.rotation.x = THREE.MathUtils.damp(slot.leftLegPivot.rotation.x, 0, 10, dt);
        slot.rightLegPivot.rotation.x = THREE.MathUtils.damp(slot.rightLegPivot.rotation.x, 0, 10, dt);
        slot.leftArmPivot.rotation.x = THREE.MathUtils.damp(slot.leftArmPivot.rotation.x, 0.12, 10, dt);
      }

      slot.hpBarGroup.lookAt(cameraPos);
    }
  };

  const dispose = () => {
    for (const slot of slots.values()) {
      disposeSlot(slot);
    }
    slots.clear();
    raycastTargets.length = 0;
    for (const item of sharedDisposables) {
      item.dispose();
    }
  };

  return {
    group,
    raycastTargets,
    syncPlayers,
    getPlayerTeam,
    triggerHitFlash,
    update,
    dispose,
  };
}
