import * as THREE from 'three';
import {
  AMMO_CRATE_POS,
  getRandomCrateSpawns,
  groundHeightAt,
  usesRandomCrates,
} from '../shared/mapConstants';
import type { MapId, ServerCrateSnapshot } from '../shared/mpProtocol';

export { AMMO_CRATE_POS };

const CRATE_INTERACT_RADIUS = 3.6;
const RANDOM_CRATE_COUNT = 3;
const CRATE_RESPAWN_DELAY = 4.0;

interface CrateSlot {
  id: number;
  root: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
  oliveMat: THREE.MeshStandardMaterial;
  beaconMesh: THREE.Mesh;
  active: boolean;
  respawnTimer: number;
  spawnIndex: number;
  x: number;
  y: number;
  z: number;
}

export interface AmmoCrateSystem {
  group: THREE.Group;
  raycastTargets: THREE.Object3D[];
  update: (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    isServerControlled: boolean,
  ) => { nearCrateId: number | null };
  consumeCrate: (crateId: number) => void;
  applyServerCrates: (crates: ServerCrateSnapshot[]) => void;
  dispose: () => void;
}

function createCrateLabelTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3f4f36';
  ctx.fillRect(0, 0, 256, 128);

  ctx.strokeStyle = '#d4b45f';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 236, 108);

  ctx.fillStyle = '#ebd07a';
  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AMMO · GREN', 128, 46);

  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#f5e7b8';
  ctx.fillText('БОЕПРИПАСЫ [F]', 128, 86);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createAmmoCrateSystem(
  mapId: MapId,
  maxAnisotropy: number,
): AmmoCrateSystem {
  const group = new THREE.Group();
  group.name = 'AmmoCrateSystem';

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const labelTex = track(createCrateLabelTexture(maxAnisotropy));
  const topLabelMat = track(
    new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.7,
      metalness: 0.08,
    }),
  );
  const darkOliveMat = track(
    new THREE.MeshStandardMaterial({
      color: '#323f2a',
      roughness: 0.74,
      metalness: 0.14,
    }),
  );
  const steelMat = track(
    new THREE.MeshStandardMaterial({
      color: '#252a30',
      roughness: 0.34,
      metalness: 0.82,
    }),
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: '#d4a644',
      roughness: 0.28,
      metalness: 0.88,
    }),
  );
  const beaconMat = track(
    new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const bodyGeo = track(new THREE.BoxGeometry(1.16, 0.54, 0.72));
  const lidGeo = track(new THREE.BoxGeometry(1.2, 0.09, 0.76));
  const strapGeo = track(new THREE.BoxGeometry(0.08, 0.64, 0.78));
  const claspGeo = track(new THREE.BoxGeometry(0.11, 0.18, 0.05));
  const spareMagGeo = track(new THREE.BoxGeometry(0.08, 0.04, 0.2));
  const spareGrenadeBodyGeo = track(new THREE.SphereGeometry(0.075, 10, 10));
  spareGrenadeBodyGeo.scale(1, 1.25, 1);
  const fuseGeo = track(new THREE.CylinderGeometry(0.025, 0.03, 0.05, 8));
  const ringGeo = track(new THREE.RingGeometry(0.88, 1.02, 32));
  ringGeo.rotateX(-Math.PI / 2);
  const beaconGeo = track(new THREE.CylinderGeometry(0.05, 0.18, 2.2, 8, 1, true));

  const randomMode = usesRandomCrates(mapId);
  const spawnPool = getRandomCrateSpawns(mapId);
  const slotCount = randomMode ? RANDOM_CRATE_COUNT : 1;

  const slots: CrateSlot[] = [];
  const raycastTargets: THREE.Object3D[] = [];

  for (let i = 0; i < slotCount; i++) {
    const crateRoot = new THREE.Group();

    const oliveMat = track(
      new THREE.MeshStandardMaterial({
        color: '#46573b',
        roughness: 0.78,
        metalness: 0.08,
      }),
    );

    const body = new THREE.Mesh(bodyGeo, oliveMat);
    body.position.y = 0.27;
    body.castShadow = true;
    body.receiveShadow = true;
    crateRoot.add(body);
    raycastTargets.push(body);

    const lid = new THREE.Mesh(lidGeo, [
      darkOliveMat,
      darkOliveMat,
      topLabelMat,
      darkOliveMat,
      darkOliveMat,
      darkOliveMat,
    ]);
    lid.position.y = 0.58;
    lid.castShadow = true;
    lid.receiveShadow = true;
    crateRoot.add(lid);

    for (const sx of [-0.42, 0.42]) {
      const strap = new THREE.Mesh(strapGeo, steelMat);
      strap.position.set(sx, 0.32, 0);
      strap.castShadow = true;
      crateRoot.add(strap);
    }

    for (const cx of [-0.24, 0.24]) {
      const clasp = new THREE.Mesh(claspGeo, brassMat);
      clasp.position.set(cx, 0.48, 0.38);
      crateRoot.add(clasp);
    }

    const spareMag1 = new THREE.Mesh(spareMagGeo, steelMat);
    spareMag1.position.set(-0.32, 0.645, 0.12);
    spareMag1.rotation.y = 0.35;
    spareMag1.castShadow = true;
    crateRoot.add(spareMag1);

    const spareMag2 = new THREE.Mesh(spareMagGeo, steelMat);
    spareMag2.position.set(-0.2, 0.645, 0.15);
    spareMag2.rotation.y = 0.25;
    spareMag2.castShadow = true;
    crateRoot.add(spareMag2);

    const spareGrenade = new THREE.Mesh(spareGrenadeBodyGeo, darkOliveMat);
    spareGrenade.position.set(0.36, 0.71, -0.14);
    spareGrenade.castShadow = true;
    crateRoot.add(spareGrenade);

    const spareFuse = new THREE.Mesh(fuseGeo, brassMat);
    spareFuse.position.set(0.36, 0.81, -0.14);
    crateRoot.add(spareFuse);

    const ringMat = track(
      new THREE.MeshBasicMaterial({
        color: '#fbbf24',
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const proximityRing = new THREE.Mesh(ringGeo, ringMat);
    proximityRing.position.y = 0.03;
    crateRoot.add(proximityRing);

    const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
    beaconMesh.position.y = 1.9;
    beaconMesh.visible = randomMode;
    crateRoot.add(beaconMesh);

    crateRoot.rotation.y = -0.28 + i * 0.65;
    group.add(crateRoot);

    slots.push({
      id: i,
      root: crateRoot,
      ringMat,
      oliveMat,
      beaconMesh,
      active: false,
      respawnTimer: 0,
      spawnIndex: -1,
      x: 0,
      y: 0,
      z: 0,
    });
  }

  const pickFreeSpawnIndex = (avoidIndex: number): number => {
    const used = new Set(
      slots.filter((s) => s.active && s.spawnIndex >= 0).map((s) => s.spawnIndex),
    );
    const candidates: number[] = [];
    for (let idx = 0; idx < spawnPool.length; idx++) {
      if (!used.has(idx) && idx !== avoidIndex) {
        candidates.push(idx);
      }
    }
    if (candidates.length === 0) {
      for (let idx = 0; idx < spawnPool.length; idx++) {
        if (!used.has(idx)) candidates.push(idx);
      }
    }
    if (candidates.length === 0) return 0;
    return candidates[Math.floor(Math.random() * candidates.length)];
  };

  const placeSlotAt = (slot: CrateSlot, idx: number) => {
    const [sx, sz] = spawnPool[idx % spawnPool.length];
    const sy = groundHeightAt(sx, sz, mapId);
    slot.spawnIndex = idx;
    slot.x = sx;
    slot.y = sy;
    slot.z = sz;
    slot.active = true;
    slot.respawnTimer = 0;
    slot.root.position.set(sx, sy, sz);
    slot.root.visible = true;
  };

  if (randomMode) {
    for (const slot of slots) {
      placeSlotAt(slot, pickFreeSpawnIndex(-1));
    }
  } else {
    placeSlotAt(slots[0], 0);
  }

  const consumeCrate = (crateId: number) => {
    if (!randomMode) return;
    const slot = slots.find((s) => s.id === crateId);
    if (!slot || !slot.active) return;
    slot.active = false;
    slot.respawnTimer = CRATE_RESPAWN_DELAY;
    slot.root.visible = false;
  };

  const applyServerCrates = (serverCrates: ServerCrateSnapshot[]) => {
    for (const snap of serverCrates) {
      const slot = slots[snap.id];
      if (!slot) continue;
      slot.active = snap.active;
      slot.x = snap.x;
      slot.y = snap.y;
      slot.z = snap.z;
      slot.root.position.set(snap.x, snap.y, snap.z);
      slot.root.visible = snap.active;
    }
  };

  const update = (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    isServerControlled: boolean,
  ): { nearCrateId: number | null } => {
    let nearCrateId: number | null = null;
    let bestDist = Infinity;

    for (const slot of slots) {
      if (randomMode && !isServerControlled && !slot.active) {
        slot.respawnTimer -= dt;
        if (slot.respawnTimer <= 0) {
          placeSlotAt(slot, pickFreeSpawnIndex(slot.spawnIndex));
        }
      }

      if (!slot.active) continue;

      if (slot.beaconMesh.visible) {
        slot.beaconMesh.position.y = 1.9 + Math.sin(elapsed * 2.5 + slot.id) * 0.14;
      }

      const dist = Math.hypot(playerPos.x - slot.x, playerPos.z - slot.z);
      const inRange = dist <= CRATE_INTERACT_RADIUS;
      if (inRange && dist < bestDist) {
        bestDist = dist;
        nearCrateId = slot.id;
      }

      slot.ringMat.opacity = inRange ? 0.85 : 0.26;
      slot.ringMat.color.setHex(inRange ? 0x34d399 : 0xfbbf24);
      slot.oliveMat.emissive.setHex(inRange ? 0x163824 : 0x000000);
      slot.oliveMat.emissiveIntensity = inRange ? 0.35 : 0;
    }

    return { nearCrateId };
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
    consumeCrate,
    applyServerCrates,
    dispose,
  };
}
