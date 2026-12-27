import * as THREE from 'three';
import {
  MAP_HALF,
  SHOP_POS,
  groundHeightAt,
  hasShopOnMap,
  resolveWorldObstacles,
} from '../shared/mapConstants';
import type { MapId } from '../shared/mpProtocol';

interface GrenadeSlot {
  group: THREE.Group;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
  active: boolean;
  fuse: number;
}

interface ExplosionFlashSlot {
  sphere: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface DebrisSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
}

export interface DetonationEvent {
  position: THREE.Vector3;
  distanceToPlayer: number;
  damageToPlayer: number;
}

export interface GrenadeSystem {
  group: THREE.Group;
  throwGrenade: (origin: THREE.Vector3, forwardDir: THREE.Vector3) => boolean;
  update: (
    dt: number,
    playerPos: THREE.Vector3,
    onDetonate: (ev: DetonationEvent) => void,
  ) => void;
  dispose: () => void;
}

const GRAVITY = 18.0;
const GRENADE_RADIUS = 0.11;
const GRENADE_FUSE = 1.9;
const BLAST_RADIUS = 6.5;
const MAX_BLAST_DAMAGE = 45;

const _detonatePos = new THREE.Vector3();

export function createGrenadeSystem(mapId: MapId = 'hills'): GrenadeSystem {
  const group = new THREE.Group();
  group.name = 'GrenadeSystem';

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Shared composite grenade geometries & materials
  const bodyGeo = track(new THREE.SphereGeometry(0.085, 12, 10));
  bodyGeo.scale(1, 1.25, 1);
  const bodyMat = track(
    new THREE.MeshStandardMaterial({
      color: '#3e4e35',
      roughness: 0.68,
      metalness: 0.18,
    }),
  );

  const bandGeo = track(new THREE.CylinderGeometry(0.088, 0.088, 0.028, 12));
  const bandMat = track(
    new THREE.MeshStandardMaterial({
      color: '#d4a644',
      roughness: 0.35,
      metalness: 0.85,
    }),
  );

  const fuseGeo = track(new THREE.CylinderGeometry(0.028, 0.034, 0.055, 8));
  const fuseMat = track(
    new THREE.MeshStandardMaterial({
      color: '#2b3038',
      roughness: 0.35,
      metalness: 0.85,
    }),
  );

  const leverGeo = track(new THREE.BoxGeometry(0.022, 0.095, 0.015));

  // Pool of 4 active grenade slots
  const grenadePool: GrenadeSlot[] = [];
  for (let i = 0; i < 4; i++) {
    const gGroup = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.castShadow = true;
    const band = new THREE.Mesh(bandGeo, bandMat);
    const fuse = new THREE.Mesh(fuseGeo, fuseMat);
    fuse.position.y = 0.115;
    const lever = new THREE.Mesh(leverGeo, fuseMat);
    lever.position.set(0.036, 0.075, 0);
    lever.rotation.z = -0.25;

    gGroup.add(body, band, fuse, lever);
    gGroup.visible = false;
    group.add(gGroup);

    grenadePool.push({
      group: gGroup,
      velocity: new THREE.Vector3(),
      spin: new THREE.Vector3(),
      active: false,
      fuse: 0,
    });
  }

  // Explosion flash + shockwave pool
  const flashSphereGeo = track(new THREE.SphereGeometry(1, 16, 14));
  const shockRingGeo = track(new THREE.RingGeometry(0.75, 1, 32));
  shockRingGeo.rotateX(-Math.PI / 2);

  const explosionPool: ExplosionFlashSlot[] = [];
  for (let i = 0; i < 3; i++) {
    const mat = track(
      new THREE.MeshBasicMaterial({
        color: '#ff9e2c',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const sphere = new THREE.Mesh(flashSphereGeo, mat);
    sphere.visible = false;
    sphere.frustumCulled = false;

    const ringMat = track(
      new THREE.MeshBasicMaterial({
        color: '#ffe082',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const ring = new THREE.Mesh(shockRingGeo, ringMat);
    ring.visible = false;
    ring.frustumCulled = false;

    group.add(sphere, ring);

    explosionPool.push({
      sphere,
      mat,
      ring,
      ringMat,
      life: 0,
      maxLife: 0.42,
    });
  }

  // Explosion debris & smoke cubes pool
  const debrisGeo = track(new THREE.BoxGeometry(0.14, 0.14, 0.14));
  const debrisPool: DebrisSlot[] = [];
  const DEBRIS_COUNT = 60;
  for (let i = 0; i < DEBRIS_COUNT; i++) {
    const mat = track(
      new THREE.MeshBasicMaterial({
        color: '#ff9933',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    const mesh = new THREE.Mesh(debrisGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    group.add(mesh);
    debrisPool.push({
      mesh,
      mat,
      velocity: new THREE.Vector3(),
      life: 0,
      maxLife: 0.7,
    });
  }

  let nextExplosionIdx = 0;
  let nextDebrisIdx = 0;

  const spawnExplosion = (pos: THREE.Vector3) => {
    const exp = explosionPool[nextExplosionIdx];
    nextExplosionIdx = (nextExplosionIdx + 1) % explosionPool.length;

    exp.sphere.position.copy(pos);
    exp.sphere.scale.setScalar(0.4);
    exp.sphere.visible = true;
    exp.mat.opacity = 0.95;

    exp.ring.position.set(pos.x, groundHeightAt(pos.x, pos.z, mapId) + 0.08, pos.z);
    exp.ring.scale.setScalar(0.5);
    exp.ring.visible = true;
    exp.ringMat.opacity = 0.85;
    exp.life = exp.maxLife;

    for (let i = 0; i < 20; i++) {
      const d = debrisPool[nextDebrisIdx];
      nextDebrisIdx = (nextDebrisIdx + 1) % DEBRIS_COUNT;

      d.mesh.position.copy(pos);
      d.mesh.position.y += 0.15;
      d.mesh.scale.setScalar(0.9 + Math.random() * 1.1);
      d.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      d.mesh.visible = true;
      d.life = 0.45 + Math.random() * 0.35;
      d.maxLife = d.life;
      d.mat.opacity = 1;
      d.mat.color.setHex(
        i % 3 === 0 ? 0xffa726 : i % 3 === 1 ? 0xff5722 : 0x4b5563,
      );

      const angle = Math.random() * Math.PI * 2;
      const speed = 2.8 + Math.random() * 7.5;
      d.velocity.set(
        Math.cos(angle) * speed,
        3.5 + Math.random() * 7.5,
        Math.sin(angle) * speed,
      );
    }
  };

  const throwGrenade = (origin: THREE.Vector3, forwardDir: THREE.Vector3): boolean => {
    const slot = grenadePool.find((g) => !g.active);
    if (!slot) return false;

    slot.active = true;
    slot.fuse = GRENADE_FUSE;
    slot.group.visible = true;
    slot.group.position.copy(origin);
    slot.group.rotation.set(0, 0, 0);

    // Arc forward + upward lob
    slot.velocity.copy(forwardDir).multiplyScalar(14.5);
    slot.velocity.y += 4.2;

    slot.spin.set(
      (Math.random() - 0.5) * 10,
      (Math.random() - 0.5) * 10,
      (Math.random() - 0.5) * 10,
    );
    return true;
  };

  const update = (
    dt: number,
    playerPos: THREE.Vector3,
    onDetonate: (ev: DetonationEvent) => void,
  ) => {
    // Update active grenades
    for (let i = 0; i < grenadePool.length; i++) {
      const g = grenadePool[i];
      if (!g.active) continue;

      g.fuse -= dt;
      g.velocity.y -= GRAVITY * dt;

      g.group.position.addScaledVector(g.velocity, dt);
      g.group.rotation.x += g.spin.x * dt;
      g.group.rotation.y += g.spin.y * dt;
      g.group.rotation.z += g.spin.z * dt;

      // Map edge bounds bounce
      if (g.group.position.x < -MAP_HALF + 0.5) {
        g.group.position.x = -MAP_HALF + 0.5;
        g.velocity.x *= -0.5;
      } else if (g.group.position.x > MAP_HALF - 0.5) {
        g.group.position.x = MAP_HALF - 0.5;
        g.velocity.x *= -0.5;
      }
      if (g.group.position.z < -MAP_HALF + 0.5) {
        g.group.position.z = -MAP_HALF + 0.5;
        g.velocity.z *= -0.5;
      } else if (g.group.position.z > MAP_HALF - 0.5) {
        g.group.position.z = MAP_HALF - 0.5;
        g.velocity.z *= -0.5;
      }

      // Simple shop wall bounce (Hills only)
      if (hasShopOnMap(mapId)) {
        const minX = SHOP_POS.x - 2.15;
        const maxX = SHOP_POS.x + 2.15;
        const minZ = SHOP_POS.z - 1.75;
        const maxZ = SHOP_POS.z + 1.85;
        const gx = g.group.position.x;
        const gz = g.group.position.z;
        const gy = g.group.position.y;
        if (gx > minX && gx < maxX && gz > minZ && gz < maxZ && gy < groundHeightAt(SHOP_POS.x, SHOP_POS.z) + 3.6) {
          const dLeft = Math.abs(gx - minX);
          const dRight = Math.abs(maxX - gx);
          const dTop = Math.abs(gz - minZ);
          const dBot = Math.abs(maxZ - gz);
          const m = Math.min(dLeft, dRight, dTop, dBot);
          if (m === dLeft) {
            g.group.position.x = minX;
            g.velocity.x = -Math.abs(g.velocity.x) * 0.45;
          } else if (m === dRight) {
            g.group.position.x = maxX;
            g.velocity.x = Math.abs(g.velocity.x) * 0.45;
          } else if (m === dTop) {
            g.group.position.z = minZ;
            g.velocity.z = -Math.abs(g.velocity.z) * 0.45;
          } else {
            g.group.position.z = maxZ;
            g.velocity.z = Math.abs(g.velocity.z) * 0.45;
          }
        }
      }

      if (mapId === 'mirage' || mapId === 'minecraft' || mapId === 'school') {
        const [rx, rz] = resolveWorldObstacles(g.group.position.x, g.group.position.z, mapId);
        if (rx !== g.group.position.x) {
          g.group.position.x = rx;
          g.velocity.x *= -0.45;
        }
        if (rz !== g.group.position.z) {
          g.group.position.z = rz;
          g.velocity.z *= -0.45;
        }
      }

      // Ground bounce
      const groundY = groundHeightAt(g.group.position.x, g.group.position.z, mapId) + GRENADE_RADIUS;
      if (g.group.position.y <= groundY) {
        g.group.position.y = groundY;
        if (Math.abs(g.velocity.y) > 1.1) {
          g.velocity.y = -g.velocity.y * 0.36;
          g.velocity.x *= 0.68;
          g.velocity.z *= 0.68;
          g.spin.multiplyScalar(0.6);
        } else {
          g.velocity.y = 0;
          g.velocity.x *= 0.85;
          g.velocity.z *= 0.85;
          g.spin.multiplyScalar(0.8);
        }
      }

      if (g.fuse <= 0) {
        g.active = false;
        g.group.visible = false;
        _detonatePos.copy(g.group.position);
        spawnExplosion(_detonatePos);

        const dist = _detonatePos.distanceTo(playerPos);
        const dmg =
          dist < BLAST_RADIUS
            ? Math.round(MAX_BLAST_DAMAGE * (1 - dist / BLAST_RADIUS))
            : 0;
        onDetonate({
          position: _detonatePos,
          distanceToPlayer: dist,
          damageToPlayer: dmg,
        });
      }
    }

    // Update explosion flashes
    for (let i = 0; i < explosionPool.length; i++) {
      const exp = explosionPool[i];
      if (exp.life > 0) {
        exp.life -= dt;
        if (exp.life <= 0) {
          exp.sphere.visible = false;
          exp.ring.visible = false;
        } else {
          const progress = 1 - exp.life / exp.maxLife;
          exp.sphere.scale.setScalar(0.4 + progress * 3.4);
          exp.mat.opacity = (1 - progress) * 0.9;
          exp.ring.scale.setScalar(0.5 + progress * 5.8);
          exp.ringMat.opacity = (1 - progress) * 0.75;
        }
      }
    }

    // Update explosion debris particles
    for (let i = 0; i < DEBRIS_COUNT; i++) {
      const d = debrisPool[i];
      if (d.life > 0) {
        d.life -= dt;
        if (d.life <= 0) {
          d.mesh.visible = false;
          d.mat.opacity = 0;
        } else {
          d.velocity.y -= GRAVITY * dt;
          d.mesh.position.addScaledVector(d.velocity, dt);
          const ratio = d.life / d.maxLife;
          d.mat.opacity = ratio;
          d.mesh.scale.setScalar(ratio * 1.4);
        }
      }
    }
  };

  const dispose = () => {
    for (const item of disposables) {
      item.dispose();
    }
  };

  return { group, throwGrenade, update, dispose };
}
