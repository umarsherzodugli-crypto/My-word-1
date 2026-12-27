import * as THREE from 'three';
import { getTraderPos, groundHeightAt } from '../shared/mapConstants';
import type { MapId } from '../shared/mpProtocol';

const TRADER_INTERACT_RADIUS = 3.8;
const FIRST_ARRIVE_DELAY = 7.0;
const STAY_DURATION = 26.0;
const AWAY_DURATION = 18.0;

export interface TraderStateSnapshot {
  present: boolean;
  inRange: boolean;
  timeRemaining: number;
}

export interface TraderSystem {
  group: THREE.Group;
  position: { x: number; z: number };
  update: (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    onStateChange: (snap: TraderStateSnapshot) => void,
    serverState?: { present: boolean; timeRemaining: number } | null,
  ) => void;
  isPresent: () => boolean;
  isInRange: () => boolean;
  dispose: () => void;
}

export function createTraderSystem(mapId: MapId = 'hills'): TraderSystem {
  const traderPos = getTraderPos(mapId);
  const group = new THREE.Group();
  group.name = 'WeaponTrader';

  const groundY = groundHeightAt(traderPos.x, traderPos.z, mapId);
  group.position.set(traderPos.x, groundY, traderPos.z);
  group.visible = false;
  group.scale.setScalar(0.01);

  const npcPivot = new THREE.Group();
  group.add(npcPivot);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const coatMat = track(
    new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.85, metalness: 0.04 }),
  );
  const pantsMat = track(
    new THREE.MeshStandardMaterial({ color: '#2b3440', roughness: 0.88 }),
  );
  const skinMat = track(
    new THREE.MeshStandardMaterial({ color: '#eab68b', roughness: 0.72 }),
  );
  const hatMat = track(
    new THREE.MeshStandardMaterial({ color: '#3b2820', roughness: 0.82 }),
  );
  const packMat = track(
    new THREE.MeshStandardMaterial({ color: '#795548', roughness: 0.86 }),
  );
  const rollMat = track(
    new THREE.MeshStandardMaterial({ color: '#d7ccc8', roughness: 0.9 }),
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.3, metalness: 0.85 }),
  );
  const eyeMat = track(new THREE.MeshBasicMaterial({ color: '#1e293b' }));

  // 1. Boots & legs
  const legGeo = track(new THREE.BoxGeometry(0.2, 0.72, 0.22));
  const legL = new THREE.Mesh(legGeo, pantsMat);
  legL.position.set(-0.14, 0.36, 0);
  legL.castShadow = true;
  const legR = new THREE.Mesh(legGeo, pantsMat);
  legR.position.set(0.14, 0.36, 0);
  legR.castShadow = true;
  npcPivot.add(legL, legR);

  // 2. Traveler coat torso + brass belt buckle
  const coatGeo = track(new THREE.BoxGeometry(0.58, 0.88, 0.34));
  const coat = new THREE.Mesh(coatGeo, coatMat);
  coat.position.set(0, 1.08, 0);
  coat.castShadow = true;
  coat.receiveShadow = true;
  npcPivot.add(coat);

  const beltGeo = track(new THREE.BoxGeometry(0.6, 0.08, 0.36));
  const belt = new THREE.Mesh(beltGeo, hatMat);
  belt.position.set(0, 0.9, 0);
  const buckle = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.1, 0.04)), brassMat);
  buckle.position.set(0, 0.9, 0.19);
  npcPivot.add(belt, buckle);

  // 3. Large merchant backpack & rolled tarp
  const packGeo = track(new THREE.BoxGeometry(0.46, 0.56, 0.24));
  const pack = new THREE.Mesh(packGeo, packMat);
  pack.position.set(0, 1.18, -0.27);
  pack.castShadow = true;
  const rollGeo = track(new THREE.CylinderGeometry(0.1, 0.1, 0.54, 10));
  rollGeo.rotateZ(Math.PI / 2);
  const roll = new THREE.Mesh(rollGeo, rollMat);
  roll.position.set(0, 1.5, -0.27);
  roll.castShadow = true;
  npcPivot.add(pack, roll);

  // 4. Head, eyes & wide traveler hat
  const head = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.36, 0.34)), skinMat);
  head.position.set(0, 1.72, 0);
  head.castShadow = true;
  const eyeGeo = track(new THREE.BoxGeometry(0.055, 0.05, 0.03));
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.08, 1.75, 0.175);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.08, 1.75, 0.175);

  const hatBrim = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.38, 0.4, 0.05, 14)),
    hatMat,
  );
  hatBrim.position.set(0, 1.9, 0);
  hatBrim.castShadow = true;
  const hatCrown = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.2, 0.23, 0.22, 12)),
    hatMat,
  );
  hatCrown.position.set(0, 2.01, 0);
  hatCrown.castShadow = true;
  npcPivot.add(head, eyeL, eyeR, hatBrim, hatCrown);

  // 5. Arms (right arm waves gently)
  const armGeo = track(new THREE.BoxGeometry(0.16, 0.58, 0.16));
  armGeo.translate(0, -0.24, 0);
  const leftArm = new THREE.Mesh(armGeo, coatMat);
  leftArm.position.set(-0.37, 1.44, 0);
  leftArm.castShadow = true;

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.37, 1.44, 0);
  const rightArm = new THREE.Mesh(armGeo, coatMat);
  rightArm.castShadow = true;
  rightArmPivot.add(rightArm);
  npcPivot.add(leftArm, rightArmPivot);

  // 6. Proximity ground ring
  const ringGeo = track(new THREE.RingGeometry(0.88, 1.02, 32));
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = track(
    new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.03;
  group.add(ring);

  let present = false;
  let inRange = false;
  let phaseTimer = FIRST_ARRIVE_DELAY;
  let currentScale = 0.01;
  let lastReportedPresent = false;
  let lastReportedInRange = false;
  let lastReportedSeconds = -1;

  const update = (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    onStateChange: (snap: TraderStateSnapshot) => void,
    serverState?: { present: boolean; timeRemaining: number } | null,
  ) => {
    if (serverState) {
      present = serverState.present;
      phaseTimer = serverState.timeRemaining;
      if (present) {
        group.visible = true;
      } else {
        inRange = false;
      }
    } else {
      phaseTimer -= dt;
      if (phaseTimer <= 0) {
        present = !present;
        phaseTimer = present ? STAY_DURATION : AWAY_DURATION;
        if (present) {
          group.visible = true;
        } else {
          inRange = false;
        }
      }
    }

    const targetScale = present ? 1 : 0.01;
    currentScale = THREE.MathUtils.damp(currentScale, targetScale, 8, dt);
    group.scale.setScalar(currentScale);
    if (!present && currentScale < 0.04) {
      group.visible = false;
    }

    if (present) {
      const dx = playerPos.x - traderPos.x;
      const dz = playerPos.z - traderPos.z;
      const dist = Math.hypot(dx, dz);
      inRange = dist <= TRADER_INTERACT_RADIUS;

      // Face toward player smoothly
      const desiredYaw = Math.atan2(dx, dz);
      npcPivot.rotation.y = desiredYaw;

      // Subtle breathing & friendly wave when player approaches
      npcPivot.position.y = Math.sin(elapsed * 2.2) * 0.02;
      if (inRange) {
        rightArmPivot.rotation.z = -2.2 + Math.sin(elapsed * 6.5) * 0.25;
        ringMat.color.setHex(0x34d399);
        ringMat.opacity = 0.85;
      } else {
        rightArmPivot.rotation.z = THREE.MathUtils.damp(rightArmPivot.rotation.z, -0.1, 8, dt);
        ringMat.color.setHex(0xf59e0b);
        ringMat.opacity = 0.35;
      }
    }

    const secs = Math.max(0, Math.ceil(phaseTimer));
    if (
      present !== lastReportedPresent ||
      inRange !== lastReportedInRange ||
      (present && secs !== lastReportedSeconds)
    ) {
      lastReportedPresent = present;
      lastReportedInRange = inRange;
      lastReportedSeconds = secs;
      onStateChange({ present, inRange, timeRemaining: secs });
    }
  };

  const dispose = () => {
    for (const item of disposables) {
      item.dispose();
    }
  };

  return {
    group,
    position: traderPos,
    update,
    isPresent: () => present,
    isInRange: () => inRange,
    dispose,
  };
}
