import * as THREE from 'three';

import {
  MAP_HALF,
  MAP_SIZE,
  SHOP_POS,
  groundHeightAt,
} from '../shared/mapConstants';

export { MAP_HALF, MAP_SIZE, SHOP_POS, groundHeightAt };

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Path centerline X coordinate as a function of Z for z in [1.7, 15.6].
 */
export function pathCenterXAtZ(z: number): number {
  const t = THREE.MathUtils.clamp((z - 1.7) / (15.6 - 1.7), 0, 1);
  // Starts at shop front (x = 1.0) and winds gently toward (x = 2.8) at south border
  return 1.0 + Math.sin(t * Math.PI * 1.15) * 1.9 + t * 1.2;
}

export interface TerrainAssets {
  group: THREE.Group;
  terrainMesh: THREE.Mesh;
  gridOverlay: THREE.LineSegments;
  dispose: () => void;
}

export function createTerrain(): TerrainAssets {
  const group = new THREE.Group();
  group.name = 'TerrainGroup';

  const segments = 56;
  const terrainGeo = new THREE.PlaneGeometry(MAP_SIZE, MAP_SIZE, segments, segments);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const vertexCount = posAttr.count;
  const colors = new Float32Array(vertexCount * 3);

  const valleyColor = new THREE.Color('#6ca856');
  const meadowColor = new THREE.Color('#5a9648');
  const slopeColor = new THREE.Color('#4a7e3f');
  const peakColor = new THREE.Color('#8e9a6b');
  const rockTint = new THREE.Color('#8b8678');
  const pathTint = new THREE.Color('#c9b28a');
  const tempColor = new THREE.Color();

  for (let i = 0; i < vertexCount; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = groundHeightAt(x, z);
    posAttr.setY(i, y);

    // Height-based gradient
    const hNorm = THREE.MathUtils.clamp((y - 0.24) / 5.3, 0, 1);
    if (hNorm < 0.25) {
      tempColor.copy(valleyColor).lerp(meadowColor, hNorm / 0.25);
    } else if (hNorm < 0.68) {
      tempColor.copy(meadowColor).lerp(slopeColor, (hNorm - 0.25) / 0.43);
    } else {
      tempColor.copy(slopeColor).lerp(peakColor, (hNorm - 0.68) / 0.32);
    }

    // Blend subtle rocky tint on steep upper hills
    if (hNorm > 0.72) {
      tempColor.lerp(rockTint, (hNorm - 0.72) * 1.15);
    }

    // Subtle dirt blend along the footpath & shop apron
    if (z >= 1.3 && z <= 15.8) {
      const px = pathCenterXAtZ(z);
      const dPath = Math.abs(x - px);
      if (dPath < 1.35) {
        const blend = 1 - smoothstep(0.45, 1.35, dPath);
        tempColor.lerp(pathTint, blend * 0.65);
      }
    }

    const dShopApron = Math.hypot(x - SHOP_POS.x, z - (SHOP_POS.z + 1.9));
    if (dShopApron < 2.8) {
      const apronBlend = 1 - smoothstep(1.2, 2.8, dShopApron);
      tempColor.lerp(pathTint, apronBlend * 0.75);
    }

    colors[i * 3] = tempColor.r;
    colors[i * 3 + 1] = tempColor.g;
    colors[i * 3 + 2] = tempColor.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: false,
  });

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = false;
  group.add(terrainMesh);

  // Tabletop diorama earth skirt (sides + base cap down to y = -2.2)
  const skirtBottomY = -2.2;
  const skirtPositions: number[] = [];
  const skirtIndices: number[] = [];

  const gridStride = segments + 1;
  let vIdx = 0;

  const addSkirtStrip = (sampleCoords: Array<{ x: number; z: number }>) => {
    const startIdx = vIdx;
    for (let i = 0; i < sampleCoords.length; i++) {
      const { x, z } = sampleCoords[i];
      const topY = groundHeightAt(x, z);
      skirtPositions.push(x, topY, z);
      skirtPositions.push(x, skirtBottomY, z);
      if (i > 0) {
        const a = startIdx + (i - 1) * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        skirtIndices.push(a, b, c, c, b, d);
      }
      vIdx += 2;
    }
  };

  // Sample perimeter edges in clockwise order (outward normals)
  const northEdge: Array<{ x: number; z: number }> = [];
  const eastEdge: Array<{ x: number; z: number }> = [];
  const southEdge: Array<{ x: number; z: number }> = [];
  const westEdge: Array<{ x: number; z: number }> = [];

  for (let i = 0; i < gridStride; i++) {
    const t = -MAP_HALF + (i / segments) * MAP_SIZE;
    northEdge.push({ x: t, z: -MAP_HALF });
    eastEdge.push({ x: MAP_HALF, z: t });
    southEdge.push({ x: -t, z: MAP_HALF });
    westEdge.push({ x: -MAP_HALF, z: -t });
  }

  addSkirtStrip(northEdge);
  addSkirtStrip(eastEdge);
  addSkirtStrip(southEdge);
  addSkirtStrip(westEdge);

  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPositions, 3));
  skirtGeo.setIndex(skirtIndices);
  skirtGeo.computeVertexNormals();

  const skirtMat = new THREE.MeshStandardMaterial({
    color: '#6b5340',
    roughness: 0.94,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.receiveShadow = true;
  group.add(skirtMesh);

  // Bottom cap plate
  const basePlateGeo = new THREE.PlaneGeometry(MAP_SIZE, MAP_SIZE);
  basePlateGeo.rotateX(Math.PI / 2);
  const basePlateMat = new THREE.MeshStandardMaterial({
    color: '#4e3c2e',
    roughness: 0.95,
  });
  const basePlate = new THREE.Mesh(basePlateGeo, basePlateMat);
  basePlate.position.y = skirtBottomY;
  group.add(basePlate);

  // Subtle map border tray frame around the base
  const plinthGeo = new THREE.BoxGeometry(MAP_SIZE + 0.5, 0.38, MAP_SIZE + 0.5);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: '#343b44',
    roughness: 0.65,
    metalness: 0.12,
  });
  const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
  plinthMesh.position.y = skirtBottomY - 0.16;
  plinthMesh.receiveShadow = true;
  group.add(plinthMesh);

  // Stepping stone slabs along the footpath (offset >= 0.03 above terrain)
  const stoneGeo = new THREE.CylinderGeometry(0.42, 0.48, 0.08, 7);
  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#b5afa4',
    roughness: 0.88,
    metalness: 0.02,
  });

  const stoneCount = 14;
  const stonesInstanced = new THREE.InstancedMesh(stoneGeo, stoneMat, stoneCount);
  stonesInstanced.receiveShadow = true;
  stonesInstanced.castShadow = true;
  const dummy = new THREE.Object3D();
  const stoneTint = new THREE.Color();

  for (let i = 0; i < stoneCount; i++) {
    const z = 2.4 + (i / (stoneCount - 1)) * 12.6;
    const x = pathCenterXAtZ(z) + (i % 2 === 0 ? -0.18 : 0.18);
    const y = groundHeightAt(x, z) + 0.035;

    dummy.position.set(x, y, z);
    dummy.rotation.set(0, (i * 1.1) % Math.PI, 0);
    const sx = 0.85 + ((i * 37) % 30) / 100;
    const sz = 0.72 + ((i * 53) % 28) / 100;
    dummy.scale.set(sx, 1, sz);
    dummy.updateMatrix();
    stonesInstanced.setMatrixAt(i, dummy.matrix);

    stoneTint.setHex(i % 3 === 0 ? 0xc2bcb0 : i % 3 === 1 ? 0xb0aaa0 : 0xa59f94);
    stonesInstanced.setColorAt(i, stoneTint);
  }
  stonesInstanced.instanceMatrix.needsUpdate = true;
  if (stonesInstanced.instanceColor) stonesInstanced.instanceColor.needsUpdate = true;
  stonesInstanced.computeBoundingSphere();
  group.add(stonesInstanced);

  // Toggleable terrain grid/topography wireframe overlay
  const gridLineVerts: number[] = [];
  const step = 2; // every 2 world units
  const subStep = 1;
  for (let gx = -MAP_HALF; gx <= MAP_HALF; gx += step) {
    for (let gz = -MAP_HALF; gz < MAP_HALF; gz += subStep) {
      gridLineVerts.push(gx, groundHeightAt(gx, gz) + 0.03, gz);
      gridLineVerts.push(gx, groundHeightAt(gx, gz + subStep) + 0.03, gz + subStep);
    }
  }
  for (let gz = -MAP_HALF; gz <= MAP_HALF; gz += step) {
    for (let gx = -MAP_HALF; gx < MAP_HALF; gx += subStep) {
      gridLineVerts.push(gx, groundHeightAt(gx, gz) + 0.03, gz);
      gridLineVerts.push(gx + subStep, groundHeightAt(gx + subStep, gz) + 0.03, gz);
    }
  }

  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridLineVerts, 3));
  const gridMat = new THREE.LineBasicMaterial({
    color: '#1e293b',
    transparent: true,
    opacity: 0.22,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const gridOverlay = new THREE.LineSegments(gridGeo, gridMat);
  gridOverlay.visible = false;
  group.add(gridOverlay);

  const dispose = () => {
    terrainGeo.dispose();
    terrainMat.dispose();
    skirtGeo.dispose();
    skirtMat.dispose();
    basePlateGeo.dispose();
    basePlateMat.dispose();
    plinthGeo.dispose();
    plinthMat.dispose();
    stoneGeo.dispose();
    stoneMat.dispose();
    gridGeo.dispose();
    gridMat.dispose();
  };

  return { group, terrainMesh, gridOverlay, dispose };
}
