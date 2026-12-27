import * as THREE from 'three';

interface TracerSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface SparkSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface FlameSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
}

const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();

export interface WeaponEffects {
  group: THREE.Group;
  spawnShot: (
    muzzlePos: THREE.Vector3,
    targetPos: THREE.Vector3,
    hasHit: boolean,
    isZombieHit?: boolean,
    isHeavy?: boolean,
  ) => void;
  spawnFlameJet: (muzzlePos: THREE.Vector3, targetPos: THREE.Vector3) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

export function createWeaponEffects(): WeaponEffects {
  const group = new THREE.Group();
  group.name = 'WeaponEffects';

  const tracerGeo = new THREE.CylinderGeometry(0.012, 0.006, 1, 6);
  const tracerPool: TracerSlot[] = [];
  const TRACER_COUNT = 16;

  for (let i = 0; i < TRACER_COUNT; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: '#ffe07d',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(tracerGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    group.add(mesh);
    tracerPool.push({ mesh, mat, life: 0, maxLife: 0.1 });
  }

  const sparkGeo = new THREE.BoxGeometry(0.06, 0.06, 0.06);
  const sparkPool: SparkSlot[] = [];
  const SPARK_COUNT = 48;

  for (let i = 0; i < SPARK_COUNT; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: '#ffbe55',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(sparkGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    group.add(mesh);
    sparkPool.push({
      mesh,
      mat,
      velocity: new THREE.Vector3(),
      life: 0,
      maxLife: 0.36,
    });
  }

  const flameGeo = new THREE.DodecahedronGeometry(0.18, 0);
  const flamePool: FlameSlot[] = [];
  const FLAME_COUNT = 72;

  for (let i = 0; i < FLAME_COUNT; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: '#ff7b1a',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(flameGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    group.add(mesh);
    flamePool.push({
      mesh,
      mat,
      velocity: new THREE.Vector3(),
      life: 0,
      maxLife: 0.28,
      startScale: 0.45,
    });
  }

  let nextTracerIdx = 0;
  let nextSparkIdx = 0;
  let nextFlameIdx = 0;

  const spawnShot = (
    muzzlePos: THREE.Vector3,
    targetPos: THREE.Vector3,
    hasHit: boolean,
    isZombieHit = false,
    isHeavy = false,
  ) => {
    const tracer = tracerPool[nextTracerIdx];
    nextTracerIdx = (nextTracerIdx + 1) % TRACER_COUNT;

    _dir.subVectors(targetPos, muzzlePos);
    const len = Math.max(0.2, _dir.length());
    _dir.normalize();

    _mid.addVectors(muzzlePos, targetPos).multiplyScalar(0.5);
    _quat.setFromUnitVectors(_up, _dir);

    tracer.mesh.position.copy(_mid);
    tracer.mesh.quaternion.copy(_quat);
    tracer.mesh.scale.set(isHeavy ? 2.4 : 1, len, isHeavy ? 2.4 : 1);
    tracer.mesh.visible = true;
    tracer.maxLife = isHeavy ? 0.24 : 0.1;
    tracer.life = tracer.maxLife;
    tracer.mat.color.setHex(isHeavy ? 0xfff3b0 : 0xffe07d);
    tracer.mat.opacity = 0.95;

    if (hasHit) {
      for (let i = 0; i < 6; i++) {
        const spark = sparkPool[nextSparkIdx];
        nextSparkIdx = (nextSparkIdx + 1) % SPARK_COUNT;

        spark.mesh.position.copy(targetPos);
        spark.mesh.scale.setScalar(0.8 + Math.random() * 0.7);
        spark.mesh.visible = true;
        spark.life = 0.24 + Math.random() * 0.16;
        spark.maxLife = spark.life;
        spark.mat.opacity = 1;
        if (isZombieHit) {
          spark.mat.color.setHex(i % 2 === 0 ? 0xef4444 : 0x991b1b);
        } else {
          spark.mat.color.setHex(i % 2 === 0 ? 0xffcb66 : 0xe5d3b3);
        }

        spark.velocity.set(
          (Math.random() - 0.5) * 5.2,
          1.4 + Math.random() * 3.8,
          (Math.random() - 0.5) * 5.2,
        );
      }
    }
  };

  const spawnFlameJet = (muzzlePos: THREE.Vector3, targetPos: THREE.Vector3) => {
    _dir.subVectors(targetPos, muzzlePos);
    const dist = Math.min(11.5, Math.max(1.5, _dir.length()));
    _dir.normalize();

    const puffCount = 9;
    for (let i = 0; i < puffCount; i++) {
      const f = flamePool[nextFlameIdx];
      nextFlameIdx = (nextFlameIdx + 1) % FLAME_COUNT;

      const t = (i / puffCount) * Math.min(dist, 3.2);
      f.mesh.position
        .copy(muzzlePos)
        .addScaledVector(_dir, t)
        .add(
          _mid.set(
            (Math.random() - 0.5) * 0.16,
            (Math.random() - 0.5) * 0.14,
            (Math.random() - 0.5) * 0.16,
          ),
        );

      const speed = 15 + Math.random() * 7;
      f.velocity.set(
        _dir.x * speed + (Math.random() - 0.5) * 2.4,
        _dir.y * speed + 1.1 + Math.random() * 1.6,
        _dir.z * speed + (Math.random() - 0.5) * 2.4,
      );
      f.startScale = 0.42 + Math.random() * 0.3;
      f.mesh.scale.setScalar(f.startScale);
      f.maxLife = 0.24 + Math.random() * 0.14;
      f.life = f.maxLife;
      f.mat.color.setHex(i < 3 ? 0xfef08a : i < 6 ? 0xf97316 : 0xef4444);
      f.mat.opacity = 0.88;
      f.mesh.visible = true;
    }
  };

  const update = (dt: number) => {
    for (let i = 0; i < TRACER_COUNT; i++) {
      const t = tracerPool[i];
      if (t.life > 0) {
        t.life -= dt;
        if (t.life <= 0) {
          t.mesh.visible = false;
          t.mat.opacity = 0;
        } else {
          t.mat.opacity = (t.life / t.maxLife) * 0.95;
        }
      }
    }

    for (let i = 0; i < SPARK_COUNT; i++) {
      const s = sparkPool[i];
      if (s.life > 0) {
        s.life -= dt;
        if (s.life <= 0) {
          s.mesh.visible = false;
          s.mat.opacity = 0;
        } else {
          s.velocity.y -= 12 * dt;
          s.mesh.position.addScaledVector(s.velocity, dt);
          const ratio = s.life / s.maxLife;
          s.mat.opacity = ratio;
          s.mesh.scale.setScalar(ratio);
        }
      }
    }

    for (let i = 0; i < FLAME_COUNT; i++) {
      const f = flamePool[i];
      if (f.life > 0) {
        f.life -= dt;
        if (f.life <= 0) {
          f.mesh.visible = false;
          f.mat.opacity = 0;
        } else {
          f.mesh.position.addScaledVector(f.velocity, dt);
          f.velocity.multiplyScalar(Math.exp(-3.5 * dt));
          f.velocity.y += 4.2 * dt;
          const progress = 1 - f.life / f.maxLife;
          f.mesh.scale.setScalar(f.startScale + progress * 1.45);
          f.mat.opacity = (1 - progress) * 0.85;
        }
      }
    }
  };

  const dispose = () => {
    tracerGeo.dispose();
    sparkGeo.dispose();
    flameGeo.dispose();
    for (const t of tracerPool) t.mat.dispose();
    for (const s of sparkPool) s.mat.dispose();
    for (const f of flamePool) f.mat.dispose();
  };

  return { group, spawnShot, spawnFlameJet, update, dispose };
}
