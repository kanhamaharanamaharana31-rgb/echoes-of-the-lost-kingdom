import * as THREE from 'three';
import {
  BoxCollider,
  CylinderCollider,
  getForestPathDistance,
  getWaterSurfaceY,
  groundHeightAt,
} from './terrain';
import {
  createBirchTreeGeometries,
  createCraggyRockGeometry,
  createForestGrassTuftGeometry,
  createOakTreeGeometries,
  createPineTreeGeometries,
  createUnderstoryShrubGeometry,
  TreeArchetypeGeometries,
} from './foliageModels';
import {
  createCampfireMesh,
  createPortalArchMesh,
  createShrinePedestalMesh,
  createTreasureChestMesh,
} from './models';
import { ProceduralTexturePack } from './textures';
import { GraphicsQuality, InteractableState, RealmId, WeatherType } from './types';

export interface BuiltWorld {
  root: THREE.Group;
  cylinders: CylinderCollider[];
  boxes: BoxCollider[];
  interactableMeshes: Map<string, THREE.Object3D>;
  raycastMeshes: THREE.Object3D[];
  waterMesh: THREE.Mesh | null;
  waterfallMesh: THREE.Mesh | null;
  clouds: THREE.Group;
  swayFoliage: THREE.InstancedMesh | null;
  weatherPoints: THREE.Points | null;
  weatherType: WeatherType;
  templeVaultDoor: THREE.Mesh | null;
  puzzleCrystalMeshes: THREE.Mesh[];
  portalLights: THREE.PointLight[];
  update: (elapsed: number, dt: number, weather: WeatherType, camPos?: THREE.Vector3) => void;
  dispose: () => void;
}

function qualityCounts(q: GraphicsQuality) {
  switch (q) {
    case 'low':
      return { terrainSegs: 96, trees: 64, grass: 220, shrubs: 44, rocks: 36, weather: 180, clouds: 4 };
    case 'medium':
      return { terrainSegs: 120, trees: 96, grass: 440, shrubs: 76, rocks: 54, weather: 360, clouds: 6 };
    case 'high':
      return { terrainSegs: 148, trees: 132, grass: 720, shrubs: 112, rocks: 74, weather: 560, clouds: 8 };
    case 'ultra':
      return { terrainSegs: 172, trees: 168, grass: 1020, shrubs: 148, rocks: 96, weather: 850, clouds: 10 };
  }
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

interface TreeInstanceRecord {
  x: number;
  z: number;
  matrix: THREE.Matrix4;
  color: THREE.Color;
}

interface TreeLODGroup {
  records: TreeInstanceRecord[];
  lod0Trunk: THREE.InstancedMesh;
  lod0Crown: THREE.InstancedMesh;
  lod1Trunk: THREE.InstancedMesh;
  lod1Crown: THREE.InstancedMesh;
}

const TREE_LOD_DISTANCE_SQ = 40 * 40;


export function buildRealmWorld(
  realm: RealmId,
  quality: GraphicsQuality,
  textures: ProceduralTexturePack,
  interactables: InteractableState[],
  puzzleNodesLit: number[],
  puzzleSolved: boolean,
  isSoftwareGl: boolean
): BuiltWorld {
  const root = new THREE.Group();
  const cylinders: CylinderCollider[] = [];
  const boxes: BoxCollider[] = [];
  const interactableMeshes = new Map<string, THREE.Object3D>();
  const raycastMeshes: THREE.Object3D[] = [];
  const disposables: { dispose: () => void }[] = [];
  const portalLights: THREE.PointLight[] = [];
  const puzzleCrystalMeshes: THREE.Mesh[] = [];

  const counts = qualityCounts(quality);
  const rand = seededRand(
    realm === 'forest' ? 111 : realm === 'mountains' ? 222 : realm === 'temple' ? 333 : 444
  );

  // 1. Extended Terrain Mesh (180m x 180m) with multi-zone soil, dirt trails, slope rock & moss shading
  const terrainSize = 180;
  const segs = counts.terrainSegs;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const c = new THREE.Color();
  const cSoil = new THREE.Color(0x7c5e3f);
  const cShoulder = new THREE.Color(0x5e5339);
  const cMoss = new THREE.Color(0x4a6938);
  const cDeepLoam = new THREE.Color(0x3a4f2d);
  const cRock = new THREE.Color(0x5a5f58);
  const cMud = new THREE.Color(0x4b4130);

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const vy = groundHeightAt(realm, vx, vz);
    posAttr.setY(i, vy);

    if (realm === 'forest') {
      const hDx = groundHeightAt(realm, vx + 0.8, vz) - vy;
      const hDz = groundHeightAt(realm, vx, vz + 0.8) - vy;
      const slope = Math.hypot(hDx, hDz) / 0.8;
      const pathDist = getForestPathDistance(vx, vz);
      const patchNoise =
        0.5 +
        0.3 * Math.sin(vx * 0.14 + vz * 0.11) +
        0.2 * Math.cos(vx * 0.27 - vz * 0.22);

      // Base organic woodland floor blend
      c.copy(cDeepLoam).lerp(cMoss, THREE.MathUtils.clamp(patchNoise, 0, 1));

      // Steep slopes & cliffs turn rocky
      if (slope > 0.34 || vy > 3.6) {
        const rockT = THREE.MathUtils.clamp(Math.max((slope - 0.34) / 0.45, (vy - 3.6) / 4.5), 0, 1);
        c.lerp(cRock, rockT * 0.88);
      }

      // Riverbank / plunge pool wet mud & silt
      if (vy < -0.22) {
        const wetT = THREE.MathUtils.clamp((-0.22 - vy) / 0.65, 0, 1);
        c.lerp(cMud, wetT * 0.92);
      }

      // Winding dirt trails & soft grassy shoulders
      if (pathDist < 3.4) {
        const edgeJitter = Math.sin(vx * 0.85 + vz * 0.7) * 0.25;
        const pd = Math.max(0, pathDist + edgeJitter);
        if (pd < 1.55) {
          c.lerp(cSoil, 0.92);
        } else if (pd < 3.1) {
          const t = 1 - (pd - 1.55) / 1.55;
          c.lerp(cShoulder, t * 0.85);
        }
      }
    } else if (realm === 'mountains') {
      if (vy < -0.8) c.setHex(0x52657a);
      else if (vy > 4.2) c.setHex(0x6b7785);
      else c.setHex(0xd6e4f0);
    } else if (realm === 'temple') {
      if (Math.abs(vx) < 22 && vz > -44 && vz < 14) c.setHex(0x9b927c);
      else c.setHex(0x5b6154);
    } else {
      if (vy < -0.5) c.setHex(0x1f2b3d);
      else if (vy > 3.2) c.setHex(0x2a263a);
      else c.setHex(0x353148);
    }
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  disposables.push(terrainGeo);

  const terrainMat = new THREE.MeshStandardMaterial({
    map:
      realm === 'forest'
        ? textures.forestGroundMap
        : realm === 'mountains'
          ? textures.snowMap
          : textures.stoneMap,
    bumpMap:
      realm === 'forest'
        ? textures.forestGroundBump
        : realm === 'mountains'
          ? textures.snowBump
          : textures.stoneBump,
    bumpScale: realm === 'forest' ? 0.22 : 0.14,
    vertexColors: true,
    roughness: realm === 'mountains' ? 0.68 : 0.92,
    metalness: 0.03,
  });
  disposables.push(terrainMat);

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);
  raycastMeshes.push(terrainMesh);

  // 2. Water / Frozen Lake / Subterranean Pool
  let waterMesh: THREE.Mesh | null = null;
  let waterfallMesh: THREE.Mesh | null = null;

  if (realm !== 'temple') {
    const waterY = getWaterSurfaceY(realm);
    const waterGeo = new THREE.PlaneGeometry(140, 140, 1, 1);
    waterGeo.rotateX(-Math.PI / 2);
    disposables.push(waterGeo);

    const waterMat =
      realm === 'mountains'
        ? new THREE.MeshPhysicalMaterial({
            color: 0x8ccbe8,
            roughness: 0.22,
            metalness: 0.1,
            clearcoat: 0.45,
            clearcoatRoughness: 0.2,
            envMapIntensity: 0.45,
            bumpMap: textures.waterBump,
            bumpScale: 0.04,
          })
        : new THREE.MeshPhysicalMaterial({
            color: realm === 'cave' ? 0x1aa8bd : 0x196973,
            roughness: 0.28,
            metalness: 0.08,
            bumpMap: textures.waterBump,
            bumpScale: 0.08,
            transparent: true,
            opacity: 0.86,
            clearcoat: 0.28,
            clearcoatRoughness: 0.25,
            envMapIntensity: 0.42,
          });
    disposables.push(waterMat);
    waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.y = waterY;
    waterMesh.receiveShadow = true;
    root.add(waterMesh);
  }

  // 3. Realm-Specific Hero Architecture & Landmarks
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneMap,
    bumpMap: textures.stoneBump,
    bumpScale: 0.15,
    color: realm === 'temple' ? 0xc2b69c : 0x9fa39c,
    roughness: 0.82,
    metalness: 0.06,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankMap,
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.05,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.85,
    roughness: 0.12,
    metalness: 0.25,
  });
  disposables.push(stoneMat, woodMat, crystalMat);

  let templeVaultDoor: THREE.Mesh | null = null;

  if (realm === 'forest') {
    // Waterfall cascade & cliff arch at (0, -34)
    const wfGeo = new THREE.PlaneGeometry(6.8, 12.5, 8, 12);
    const wfMat = new THREE.MeshStandardMaterial({
      color: 0xbbeeff,
      emissive: 0x2a7b96,
      emissiveIntensity: 0.55,
      bumpMap: textures.waterBump,
      bumpScale: 0.12,
      transparent: true,
      opacity: 0.82,
      roughness: 0.15,
      side: THREE.DoubleSide,
    });
    disposables.push(wfGeo, wfMat);
    waterfallMesh = new THREE.Mesh(wfGeo, wfMat);
    waterfallMesh.position.set(0, 5.1, -34.2);
    waterfallMesh.rotation.x = 0.18;
    root.add(waterfallMesh);

    // Foam ring at plunge pool base
    const foamRing = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 4.4, 24),
      new THREE.MeshBasicMaterial({
        color: 0xe0f7ff,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    foamRing.rotation.x = -Math.PI / 2;
    foamRing.position.set(0, getWaterSurfaceY('forest') + 0.03, -32.2);
    root.add(foamRing);
    disposables.push(foamRing.geometry, foamRing.material as THREE.Material);

    // Overgrown Ancient Ruins Plaza at (0, -17)
    const ruinOffsets: [number, number, number][] = [
      [-6.5, -15, 4.4],
      [6.5, -15, 4.8],
      [-6.5, -21, 5.2],
      [6.5, -21, 3.8],
    ];
    const pGeo = new THREE.CylinderGeometry(0.62, 0.72, 1, 10);
    disposables.push(pGeo);
    ruinOffsets.forEach(([px, pz, ph]) => {
      const baseY = groundHeightAt('forest', px, pz);
      const pillar = new THREE.Mesh(pGeo, stoneMat);
      pillar.scale.set(1, ph, 1);
      pillar.position.set(px, baseY + ph / 2, pz);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      root.add(pillar);
      raycastMeshes.push(pillar);
      cylinders.push({ x: px, z: pz, radius: 0.75 });
    });

    // Broken lintel beam over ruins entrance
    const lintelGeo = new THREE.BoxGeometry(14.5, 0.9, 1.4);
    disposables.push(lintelGeo);
    const lintel = new THREE.Mesh(lintelGeo, stoneMat);
    lintel.position.set(0, groundHeightAt('forest', 0, -15) + 4.7, -15);
    lintel.rotation.z = 0.03;
    lintel.castShadow = true;
    root.add(lintel);

    // Abandoned Camp at (-20, 8)
    const campGroup = createCampfireMesh();
    campGroup.position.set(-20, groundHeightAt('forest', -20, 8), 8);
    root.add(campGroup);
    const campLight = new THREE.PointLight(0xff8c32, 2.6, 14, 1.8);
    campLight.position.set(-20, groundHeightAt('forest', -20, 8) + 1.1, 8);
    root.add(campLight);

    // Secret Stone Passage cave archway at (24, -14)
    const archGroup = new THREE.Group();
    const archY = groundHeightAt('forest', 24, -14);
    archGroup.position.set(24, archY, -14);
    archGroup.rotation.y = -Math.PI / 3;
    const archWallL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.6, 2.2), stoneMat);
    archWallL.position.set(-1.6, 1.8, 0);
    const archWallR = archWallL.clone();
    archWallR.position.x = 1.6;
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.1, 2.4), stoneMat);
    archTop.position.set(0, 3.8, 0);
    archGroup.add(archWallL, archWallR, archTop);
    root.add(archGroup);
    cylinders.push({ x: 24, z: -15.5, radius: 0.9 });

    // Volumetric sun shafts (High/Ultra on GPU)
    if (!isSoftwareGl && (quality === 'high' || quality === 'ultra')) {
      const rayGeo = new THREE.ConeGeometry(3.2, 18, 12, 1, true);
      const rayMat = new THREE.MeshBasicMaterial({
        color: 0xffe4a0,
        transparent: true,
        opacity: 0.055,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      disposables.push(rayGeo, rayMat);
      [
        [-3, -10],
        [4, -20],
        [-8, 2],
      ].forEach(([rx, rz]) => {
        const shaft = new THREE.Mesh(rayGeo, rayMat);
        shaft.position.set(rx, 8, rz);
        shaft.rotation.z = -0.22;
        root.add(shaft);
      });
    }
  } else if (realm === 'mountains') {
    // Wooden Bridge across gorge at x=0, z=-11..3
    const bridgeDeckGeo = new THREE.BoxGeometry(4.6, 0.28, 14.5);
    disposables.push(bridgeDeckGeo);
    const bridgeDeck = new THREE.Mesh(bridgeDeckGeo, woodMat);
    bridgeDeck.position.set(0, 0.65, -4);
    bridgeDeck.castShadow = true;
    bridgeDeck.receiveShadow = true;
    root.add(bridgeDeck);
    raycastMeshes.push(bridgeDeck);

    // Bridge posts & rails
    const postGeo = new THREE.CylinderGeometry(0.1, 0.12, 1.4, 8);
    disposables.push(postGeo);
    for (let z = -10; z <= 2; z += 3) {
      for (const sx of [-2.1, 2.1]) {
        const post = new THREE.Mesh(postGeo, woodMat);
        post.position.set(sx, 1.35, z);
        post.castShadow = true;
        root.add(post);
      }
    }

    // Ice Cave entrance at (22, -16)
    const iceMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      roughness: 0.18,
      metalness: 0.15,
    });
    disposables.push(iceMat);
    const iceArch = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.85, 8, 16, Math.PI), iceMat);
    iceArch.position.set(22, groundHeightAt('mountains', 22, -16), -16);
    iceArch.rotation.y = -0.5;
    iceArch.castShadow = true;
    root.add(iceArch);
  } else if (realm === 'temple') {
    // Temple outer boundary walls + inner sanctum + sealed vault door
    const wallMat = stoneMat;
    const addWall = (cx: number, cz: number, w: number, h: number, d: number) => {
      const y = groundHeightAt('temple', cx, cz);
      const geo = new THREE.BoxGeometry(w, h, d);
      disposables.push(geo);
      const mesh = new THREE.Mesh(geo, wallMat);
      mesh.position.set(cx, y + h / 2 - 0.2, cz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      root.add(mesh);
      raycastMeshes.push(mesh);
      boxes.push({
        minX: cx - w / 2,
        maxX: cx + w / 2,
        minZ: cz - d / 2,
        maxZ: cz + d / 2,
      });
    };

    // Side temple walls
    addWall(-20, -14, 1.8, 6.5, 52);
    addWall(20, -14, 1.8, 6.5, 52);
    // North back wall behind treasure vault
    addWall(0, -47, 26, 7.0, 2.0);
    // Treasure chamber doorway framing walls at z = -37
    addWall(-11, -37, 15, 6.5, 1.6);
    addWall(11, -37, 15, 6.5, 1.6);

    // Sealed Vault Door (slides open when Mission 6 puzzle solved!)
    const doorGeo = new THREE.BoxGeometry(7.0, 5.2, 0.9);
    const doorMat = new THREE.MeshStandardMaterial({
      color: 0x8a6d3b,
      roughness: 0.35,
      metalness: 0.72,
    });
    disposables.push(doorGeo, doorMat);
    templeVaultDoor = new THREE.Mesh(doorGeo, doorMat);
    const doorY = groundHeightAt('temple', 0, -37);
    templeVaultDoor.position.set(0, puzzleSolved ? doorY + 7.2 : doorY + 2.6, -37);
    templeVaultDoor.castShadow = true;
    root.add(templeVaultDoor);
    if (!puzzleSolved) {
      boxes.push({ minX: -3.5, maxX: 3.5, minZ: -37.6, maxZ: -36.4 });
    }

    // Colonnade pillars & Ancient Statues
    const colGeo = new THREE.CylinderGeometry(0.7, 0.85, 5.8, 12);
    disposables.push(colGeo);
    for (let z = 8; z >= -32; z -= 10) {
      for (const sx of [-13, 13]) {
        const py = groundHeightAt('temple', sx, z);
        const col = new THREE.Mesh(colGeo, wallMat);
        col.position.set(sx, py + 2.9, z);
        col.castShadow = true;
        col.receiveShadow = true;
        root.add(col);
        raycastMeshes.push(col);
        cylinders.push({ x: sx, z, radius: 0.9 });
      }
    }

    // Braziers with warm flickering flames
    for (const [bx, bz] of [
      [-5, 6],
      [5, 6],
      [-5, -18],
      [5, -18],
    ]) {
      const by = groundHeightAt('temple', bx, bz);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.32, 0.9, 8), wallMat);
      bowl.position.set(bx, by + 0.45, bz);
      const fire = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.75, 7),
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xf97316,
          emissiveIntensity: 3.0,
        })
      );
      fire.position.set(bx, by + 1.15, bz);
      root.add(bowl, fire);
      cylinders.push({ x: bx, z: bz, radius: 0.6 });
    }
  } else {
    // Crystal Cave: Underground waterfall + vaulted cavern ceiling arches + Forgotten Kingdom Crown Altar
    const wfGeo = new THREE.PlaneGeometry(5.5, 11, 6, 8);
    const wfMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x0891b2,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    });
    disposables.push(wfGeo, wfMat);
    waterfallMesh = new THREE.Mesh(wfGeo, wfMat);
    waterfallMesh.position.set(-14, 4.4, -18);
    waterfallMesh.rotation.y = 0.55;
    root.add(waterfallMesh);

    // Giant glowing crystal spires framing the cave
    const spireGeo = new THREE.ConeGeometry(1.1, 6.2, 6);
    disposables.push(spireGeo);
    const spireCoords: [number, number, number, number][] = [
      [-16, 4, 1.3, 0.2],
      [16, -2, 1.5, -0.25],
      [-18, -22, 1.8, 0.15],
      [18, -22, 1.7, -0.18],
      [-8, -34, 2.0, 0.1],
      [8, -34, 2.0, -0.1],
    ];
    spireCoords.forEach(([sx, sz, sc, tilt], idx) => {
      const sy = groundHeightAt('cave', sx, sz);
      const spire = new THREE.Mesh(spireGeo, crystalMat);
      spire.scale.setScalar(sc);
      spire.position.set(sx, sy + sc * 2.4, sz);
      spire.rotation.z = tilt;
      root.add(spire);
      cylinders.push({ x: sx, z: sz, radius: 0.95 * sc });
      if (idx < 4) {
        const pl = new THREE.PointLight(0x22d3ee, 2.2, 20, 1.6);
        pl.position.set(sx, sy + 2.5, sz);
        root.add(pl);
        portalLights.push(pl);
      }
    });
  }

  // 4. Instanced Realistic Trees (Multi-Species + 2-Tier LOD), Rocks, and Woodland Undergrowth
  let swayFoliage: THREE.InstancedMesh | null = null;
  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();
  const treeLodGroups: TreeLODGroup[] = [];
  let lastLodCamX = 9999;
  let lastLodCamZ = 9999;

  const updateTreeLOD = (camX: number, camZ: number, force = false) => {
    if (treeLodGroups.length === 0) return;
    const moveSq = (camX - lastLodCamX) * (camX - lastLodCamX) + (camZ - lastLodCamZ) * (camZ - lastLodCamZ);
    if (!force && moveSq < 6.25) return; // Only repartition when camera moves >= 2.5m
    lastLodCamX = camX;
    lastLodCamZ = camZ;

    for (let g = 0; g < treeLodGroups.length; g++) {
      const grp = treeLodGroups[g];
      let n0 = 0;
      let n1 = 0;
      for (let i = 0; i < grp.records.length; i++) {
        const rec = grp.records[i];
        const dx = rec.x - camX;
        const dz = rec.z - camZ;
        if (dx * dx + dz * dz < TREE_LOD_DISTANCE_SQ) {
          grp.lod0Trunk.setMatrixAt(n0, rec.matrix);
          grp.lod0Crown.setMatrixAt(n0, rec.matrix);
          grp.lod0Crown.setColorAt(n0, rec.color);
          n0++;
        } else {
          grp.lod1Trunk.setMatrixAt(n1, rec.matrix);
          grp.lod1Crown.setMatrixAt(n1, rec.matrix);
          grp.lod1Crown.setColorAt(n1, rec.color);
          n1++;
        }
      }
      grp.lod0Trunk.count = n0;
      grp.lod0Crown.count = n0;
      grp.lod1Trunk.count = n1;
      grp.lod1Crown.count = n1;
      grp.lod0Trunk.instanceMatrix.needsUpdate = true;
      grp.lod0Crown.instanceMatrix.needsUpdate = true;
      grp.lod1Trunk.instanceMatrix.needsUpdate = true;
      grp.lod1Crown.instanceMatrix.needsUpdate = true;
      if (grp.lod0Crown.instanceColor) grp.lod0Crown.instanceColor.needsUpdate = true;
      if (grp.lod1Crown.instanceColor) grp.lod1Crown.instanceColor.needsUpdate = true;
    }
  };

  if (realm === 'forest' || realm === 'mountains') {
    const barkMat = new THREE.MeshStandardMaterial({
      map: textures.barkMap,
      bumpMap: textures.barkBump,
      bumpScale: 0.22,
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.02,
    });
    const birchBarkMat = new THREE.MeshStandardMaterial({
      map: textures.barkMap,
      bumpMap: textures.barkBump,
      bumpScale: 0.16,
      color: 0xcabaa5,
      roughness: 0.88,
      metalness: 0.02,
    });
    const broadleafCrownMat = new THREE.MeshStandardMaterial({
      map: textures.leafClusterMap,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.02,
    });
    const pineCrownMat = new THREE.MeshStandardMaterial({
      map: textures.pineNeedleMap,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      vertexColors: true,
      color: realm === 'mountains' ? 0xd2e4e1 : 0xffffff,
      roughness: 0.86,
      metalness: 0.02,
    });
    disposables.push(barkMat, birchBarkMat, broadleafCrownMat, pineCrownMat);

    // Build species archetypes
    const specs: {
      geos: TreeArchetypeGeometries;
      tMat: THREE.Material;
      cMat: THREE.Material;
      records: TreeInstanceRecord[];
    }[] =
      realm === 'mountains'
        ? [
            {
              geos: createPineTreeGeometries(true),
              tMat: barkMat,
              cMat: pineCrownMat,
              records: [],
            },
          ]
        : [
            {
              geos: createOakTreeGeometries(),
              tMat: barkMat,
              cMat: broadleafCrownMat,
              records: [],
            },
            {
              geos: createBirchTreeGeometries(),
              tMat: birchBarkMat,
              cMat: broadleafCrownMat,
              records: [],
            },
            {
              geos: createPineTreeGeometries(false),
              tMat: barkMat,
              cMat: pineCrownMat,
              records: [],
            },
          ];

    specs.forEach((sp) => {
      disposables.push(sp.geos.lod0Trunk, sp.geos.lod0Crown, sp.geos.lod1Trunk, sp.geos.lod1Crown);
    });

    // Organic forest grove placement (avoiding trails, water, camp, ruins & portals)
    const groveCenters: [number, number][] = [];
    for (let g = 0; g < 9; g++) {
      const ga = (g / 9) * Math.PI * 2 + rand() * 0.5;
      const gd = 16 + rand() * 26;
      groveCenters.push([Math.cos(ga) * gd, Math.sin(ga) * gd]);
    }

    const placedTrees: { x: number; z: number }[] = [];
    for (let i = 0; i < counts.trees * 5 && placedTrees.length < counts.trees; i++) {
      let tx: number;
      let tz: number;
      if (i % 3 !== 0) {
        const gc = groveCenters[i % groveCenters.length];
        const la = rand() * Math.PI * 2;
        const ld = 2.5 + rand() * 14;
        tx = gc[0] + Math.cos(la) * ld;
        tz = gc[1] + Math.sin(la) * ld;
      } else {
        const ang = rand() * Math.PI * 2;
        const dist = 10 + rand() * 44;
        tx = Math.cos(ang) * dist;
        tz = Math.sin(ang) * dist;
      }
      if (Math.hypot(tx, tz) > 54) continue;

      const ty = groundHeightAt(realm, tx, tz);
      if (ty < getWaterSurfaceY(realm) + 0.4) continue;
      if (realm === 'forest' && getForestPathDistance(tx, tz) < 3.65) continue;
      if (Math.hypot(tx, tz - 12) < 6.5) continue; // Spawn clearing
      if (Math.hypot(tx, tz - 1) < 5.2) continue; // Shrine
      if (Math.hypot(tx - 15, tz - 14) < 5.8) continue; // Title camera framing arc
      if (Math.hypot(tx, tz + 17) < 8.5) continue; // Ruins
      if (Math.hypot(tx + 20, tz - 8) < 6.0) continue; // Camp
      if (Math.hypot(tx - 24, tz + 14) < 5.0) continue; // Secret passage
      if (Math.hypot(tx - 28, tz - 16) < 4.8) continue; // Portal
      if (realm === 'mountains' && Math.abs(tx) < 5.5 && tz > -13 && tz < 5) continue; // Bridge

      // Minimum spacing between tree trunks so canopies layer cleanly without trunk overlap
      let tooClose = false;
      for (let k = 0; k < placedTrees.length; k++) {
        const dx = placedTrees[k].x - tx;
        const dz = placedTrees[k].z - tz;
        if (dx * dx + dz * dz < 11.5) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;
      placedTrees.push({ x: tx, z: tz });

      // Pick species with natural forest clustering
      const specIdx =
        specs.length === 1
          ? 0
          : ty > 1.8 && rand() < 0.52
            ? 2
            : rand() < 0.45
              ? 0
              : rand() < 0.72
                ? 1
                : 2;

      const sXZ = 0.8 + rand() * 0.48;
      const sY = sXZ * (0.88 + rand() * 0.34);
      dummy.position.set(tx, ty - 0.12, tz);
      dummy.rotation.set((rand() - 0.5) * 0.08, rand() * Math.PI * 2, (rand() - 0.5) * 0.08);
      dummy.scale.set(sXZ, sY, sXZ);
      dummy.updateMatrix();

      const lum = 0.84 + rand() * 0.3;
      const warm = 0.94 + rand() * 0.14;
      tintColor.setRGB(lum * warm, lum * (0.98 + rand() * 0.12), lum * 0.9);

      specs[specIdx].records.push({
        x: tx,
        z: tz,
        matrix: dummy.matrix.clone(),
        color: tintColor.clone(),
      });
      cylinders.push({ x: tx, z: tz, radius: 0.45 * sXZ });
    }

    specs.forEach((sp) => {
      const total = sp.records.length;
      if (total === 0) return;
      const lod0Trunk = new THREE.InstancedMesh(sp.geos.lod0Trunk, sp.tMat, total);
      const lod0Crown = new THREE.InstancedMesh(sp.geos.lod0Crown, sp.cMat, total);
      const lod1Trunk = new THREE.InstancedMesh(sp.geos.lod1Trunk, sp.tMat, total);
      const lod1Crown = new THREE.InstancedMesh(sp.geos.lod1Crown, sp.cMat, total);

      lod0Trunk.castShadow = true;
      lod0Trunk.receiveShadow = true;
      lod0Crown.castShadow = true;
      lod0Crown.receiveShadow = true;
      lod1Trunk.castShadow = false;
      lod1Crown.castShadow = false;

      // Dynamic LOD count changes require disabling static bounding-sphere culling
      lod0Trunk.frustumCulled = false;
      lod0Crown.frustumCulled = false;
      lod1Trunk.frustumCulled = false;
      lod1Crown.frustumCulled = false;

      root.add(lod0Trunk, lod0Crown, lod1Trunk, lod1Crown);
      treeLodGroups.push({
        records: sp.records,
        lod0Trunk,
        lod0Crown,
        lod1Trunk,
        lod1Crown,
      });
    });

    // Initial LOD partition around spawn
    updateTreeLOD(0, 14, true);
  }

  // Instanced Grass Tufts / Shrubs / Cave Crystals (strictly on dry land & outside dirt trails!)
  if (counts.grass > 0) {
    const bladeGeo =
      realm === 'cave'
        ? new THREE.OctahedronGeometry(0.28, 0)
        : createForestGrassTuftGeometry();
    const bladeMat = new THREE.MeshStandardMaterial({
      color: realm === 'mountains' ? 0x8ea3aa : realm === 'cave' ? 0x38bdf8 : 0x527a3d,
      emissive: realm === 'cave' ? 0x0e7490 : 0x000000,
      emissiveIntensity: realm === 'cave' ? 0.85 : 0,
      roughness: realm === 'cave' ? 0.2 : 0.9,
      side: realm === 'cave' ? THREE.FrontSide : THREE.DoubleSide,
    });
    disposables.push(bladeGeo, bladeMat);
    swayFoliage = new THREE.InstancedMesh(bladeGeo, bladeMat, counts.grass);
    const waterCeiling = getWaterSurfaceY(realm) + 0.28;
    let placed = 0;
    for (let i = 0; i < counts.grass * 4 && placed < counts.grass; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 3 + rand() * 46;
      const gx = Math.cos(ang) * dist;
      const gz = Math.sin(ang) * dist;
      const gy = groundHeightAt(realm, gx, gz);
      if (realm !== 'temple' && gy < waterCeiling) continue;
      if (realm === 'forest' && getForestPathDistance(gx, gz) < 2.15) continue;
      dummy.position.set(gx, gy - 0.04, gz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      const sc = 0.72 + rand() * 0.55;
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      swayFoliage.setMatrixAt(placed, dummy.matrix);
      tintColor.setHSL(
        realm === 'cave' ? 0.52 + rand() * 0.14 : 0.24 + rand() * 0.07,
        realm === 'mountains' ? 0.16 : 0.34,
        0.32 + rand() * 0.18
      );
      swayFoliage.setColorAt(placed, tintColor);
      placed++;
    }
    swayFoliage.count = placed;
    swayFoliage.instanceMatrix.needsUpdate = true;
    if (swayFoliage.instanceColor) swayFoliage.instanceColor.needsUpdate = true;
    swayFoliage.computeBoundingSphere();
    root.add(swayFoliage);
  }

  // Woodland Ferns & Understory Bushes (Forest only)
  if (realm === 'forest' && counts.shrubs > 0) {
    const shrubGeo = createUnderstoryShrubGeometry();
    const shrubMat = new THREE.MeshStandardMaterial({
      map: textures.leafClusterMap,
      alphaTest: 0.38,
      side: THREE.DoubleSide,
      vertexColors: true,
      roughness: 0.88,
    });
    disposables.push(shrubGeo, shrubMat);
    const shrubInst = new THREE.InstancedMesh(shrubGeo, shrubMat, counts.shrubs);
    let sPlaced = 0;
    for (let i = 0; i < counts.shrubs * 4 && sPlaced < counts.shrubs; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 5 + rand() * 44;
      const sx = Math.cos(ang) * dist;
      const sz = Math.sin(ang) * dist;
      const sy = groundHeightAt('forest', sx, sz);
      if (sy < getWaterSurfaceY('forest') + 0.35) continue;
      if (getForestPathDistance(sx, sz) < 2.65) continue;
      dummy.position.set(sx, sy - 0.05, sz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      const sc = 0.75 + rand() * 0.7;
      dummy.scale.set(sc * 1.15, sc, sc * 1.15);
      dummy.updateMatrix();
      shrubInst.setMatrixAt(sPlaced, dummy.matrix);
      const shade = 0.78 + rand() * 0.34;
      tintColor.setRGB(shade * 0.94, shade * 1.04, shade * 0.86);
      shrubInst.setColorAt(sPlaced, tintColor);
      sPlaced++;
    }
    shrubInst.count = sPlaced;
    shrubInst.instanceMatrix.needsUpdate = true;
    if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;
    shrubInst.computeBoundingSphere();
    root.add(shrubInst);
  }

  // Craggy Natural Rocks, Waterfall Gorge Outcrops & Boulders
  const rockGeoA = createCraggyRockGeometry(911);
  const rockGeoB = createCraggyRockGeometry(955);
  const rockMat = new THREE.MeshStandardMaterial({
    map: realm === 'temple' ? textures.stoneMap : textures.rockMap,
    bumpMap: realm === 'temple' ? textures.stoneBump : textures.rockBump,
    bumpScale: 0.18,
    color: realm === 'mountains' ? 0xd2dde8 : realm === 'cave' ? 0x625f7a : 0x9aa096,
    roughness: 0.9,
    metalness: 0.04,
  });
  disposables.push(rockGeoA, rockGeoB, rockMat);

  // Waterfall cliff framing stone outcrops in Mystery Forest
  if (realm === 'forest') {
    const cliffRocks: [number, number, number, number, number][] = [
      [-6.5, -33.5, 2.8, 3.6, 2.5],
      [6.5, -33.5, 3.0, 3.8, 2.6],
      [-10.2, -31.5, 2.2, 2.4, 2.2],
      [10.2, -31.5, 2.4, 2.5, 2.2],
      [-23.5, 11.5, 1.4, 1.1, 1.3],
      [27.2, -13.5, 2.2, 2.2, 2.0],
    ];
    cliffRocks.forEach(([cx, cz, sx, sy, sz], idx) => {
      const cy = groundHeightAt('forest', cx, cz);
      const m = new THREE.Mesh(idx % 2 === 0 ? rockGeoA : rockGeoB, rockMat);
      m.position.set(cx, cy + sy * 0.2, cz);
      m.scale.set(sx, sy, sz);
      m.rotation.y = idx * 0.9;
      m.castShadow = true;
      m.receiveShadow = true;
      root.add(m);
      raycastMeshes.push(m);
      cylinders.push({ x: cx, z: cz, radius: Math.max(sx, sz) * 0.72 });
    });
  }

  const rockCountA = Math.ceil(counts.rocks * 0.55);
  const rockCountB = counts.rocks - rockCountA;
  const rockInstA = new THREE.InstancedMesh(rockGeoA, rockMat, rockCountA);
  const rockInstB = new THREE.InstancedMesh(rockGeoB, rockMat, rockCountB);
  rockInstA.castShadow = true;
  rockInstA.receiveShadow = true;
  rockInstB.castShadow = true;
  rockInstB.receiveShadow = true;

  let rPlacedA = 0;
  let rPlacedB = 0;
  for (let i = 0; i < counts.rocks * 4 && rPlacedA + rPlacedB < counts.rocks; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 7 + rand() * 42;
    const rx = Math.cos(ang) * dist;
    const rz = Math.sin(ang) * dist;
    if (realm === 'forest' && getForestPathDistance(rx, rz) < 3.4) continue;
    if (Math.hypot(rx, rz - 12) < 5.5) continue;
    if (Math.hypot(rx, rz - 1) < 4.5) continue;
    if (Math.hypot(rx, rz + 17) < 7.8) continue;
    if (Math.hypot(rx + 20, rz - 8) < 5.2) continue;
    if (realm === 'temple' && Math.abs(rx) < 20 && rz > -45 && rz < 12) continue;

    const ry = groundHeightAt(realm, rx, rz);
    const rs = 0.45 + rand() * 1.15;
    dummy.position.set(rx, ry + rs * 0.16, rz);
    dummy.rotation.set((rand() - 0.5) * 0.4, rand() * Math.PI * 2, (rand() - 0.5) * 0.4);
    dummy.scale.set(rs * (1.05 + rand() * 0.45), rs * (0.65 + rand() * 0.35), rs * (0.95 + rand() * 0.4));
    dummy.updateMatrix();
    const shade = 0.8 + rand() * 0.34;
    tintColor.setRGB(shade, shade * (0.98 + rand() * 0.06), shade * 0.96);

    if (rPlacedA < rockCountA && (i % 2 === 0 || rPlacedB >= rockCountB)) {
      rockInstA.setMatrixAt(rPlacedA, dummy.matrix);
      rockInstA.setColorAt(rPlacedA, tintColor);
      rPlacedA++;
    } else if (rPlacedB < rockCountB) {
      rockInstB.setMatrixAt(rPlacedB, dummy.matrix);
      rockInstB.setColorAt(rPlacedB, tintColor);
      rPlacedB++;
    }
    if (rs > 0.72) {
      cylinders.push({ x: rx, z: rz, radius: rs * 0.74 });
    }
  }
  rockInstA.count = rPlacedA;
  rockInstB.count = rPlacedB;
  rockInstA.instanceMatrix.needsUpdate = true;
  rockInstB.instanceMatrix.needsUpdate = true;
  if (rockInstA.instanceColor) rockInstA.instanceColor.needsUpdate = true;
  if (rockInstB.instanceColor) rockInstB.instanceColor.needsUpdate = true;
  rockInstA.computeBoundingSphere();
  rockInstB.computeBoundingSphere();
  root.add(rockInstA, rockInstB);

  // 5. Interactable 3D Objects
  interactables.forEach((item) => {
    let mesh: THREE.Object3D;

    if (item.kind === 'ancient_map') {
      mesh = createShrinePedestalMesh(textures.stoneMap, 0xfbbf24);
    } else if (item.kind === 'ancient_stone') {
      const col =
        item.stoneId === 'stone_moss'
          ? 0x34d399
          : item.stoneId === 'stone_frost'
            ? 0x38bdf8
            : 0xfbbf24;
      mesh = createShrinePedestalMesh(textures.stoneMap, col);
    } else if (item.kind === 'treasure_chest') {
      mesh = createTreasureChestMesh(textures.stoneMap);
    } else if (item.kind === 'realm_portal') {
      const pCol =
        item.targetRealm === 'mountains'
          ? 0x38bdf8
          : item.targetRealm === 'temple'
            ? 0xf59e0b
            : item.targetRealm === 'cave'
              ? 0xa78bfa
              : 0x34d399;
      mesh = createPortalArchMesh(textures.stoneMap, pCol);
      const pl = new THREE.PointLight(pCol, 2.4, 15, 1.5);
      pl.position.set(0, 2.1, 0);
      mesh.add(pl);
      portalLights.push(pl);
    } else if (item.kind === 'puzzle_pedestal') {
      const lit = item.puzzleIndex !== undefined && puzzleNodesLit.includes(item.puzzleIndex);
      mesh = createShrinePedestalMesh(textures.stoneMap, lit ? 0x34d399 : 0xf59e0b);
      const orb = mesh.getObjectByName('floatingOrb') as THREE.Mesh | undefined;
      if (orb) puzzleCrystalMeshes[item.puzzleIndex ?? 0] = orb;
    } else if (item.kind === 'kingdom_altar') {
      mesh = createShrinePedestalMesh(textures.stoneMap, 0xfde047);
      mesh.scale.setScalar(1.55);
    } else if (item.kind === 'camp_journal') {
      // Glowing explorer lantern post beside the camp
      const g = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.5, 8), woodMat);
      post.position.y = 0.75;
      const lantern = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.22, 0),
        new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          emissive: 0xf59e0b,
          emissiveIntensity: 2.0,
        })
      );
      lantern.position.y = 1.65;
      lantern.name = 'floatingOrb';
      g.add(post, lantern);
      mesh = g;
    } else {
      // Resource / food / water pickup
      const color =
        item.itemId === 'wood'
          ? 0x9c6b43
          : item.itemId === 'stone'
            ? 0x9ca3af
            : item.itemId === 'herb'
              ? 0x4ade80
              : item.itemId === 'food'
                ? 0xf97316
                : item.itemId === 'water'
                  ? 0x38bdf8
                  : 0x22d3ee;
      const g = new THREE.Group();
      const baseRing = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.48, 16),
        new THREE.MeshBasicMaterial({
          color,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        })
      );
      baseRing.rotation.x = -Math.PI / 2;
      baseRing.position.y = 0.04;
      const pickupOrb = new THREE.Mesh(
        item.itemId === 'wood'
          ? new THREE.CylinderGeometry(0.14, 0.14, 0.65, 7)
          : new THREE.OctahedronGeometry(0.3, 0),
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.75,
          roughness: 0.28,
        })
      );
      pickupOrb.position.y = 0.52;
      pickupOrb.rotation.z = item.itemId === 'wood' ? 0.6 : 0;
      pickupOrb.name = 'floatingOrb';
      g.add(baseRing, pickupOrb);
      mesh = g;
    }

    mesh.position.set(item.x, item.y, item.z);
    if (item.collected && item.kind !== 'realm_portal' && item.kind !== 'puzzle_pedestal') {
      mesh.visible = false;
    }
    root.add(mesh);
    interactableMeshes.set(item.id, mesh);
  });

  // 6. Dynamic Clouds Overhead (for outdoor realms)
  const clouds = new THREE.Group();
  if (realm !== 'cave') {
    const cloudGeo = new THREE.SphereGeometry(4.2, 8, 6);
    const cloudMat = new THREE.MeshStandardMaterial({
      color: realm === 'mountains' ? 0xe2e8f0 : 0xffffff,
      roughness: 0.95,
      transparent: true,
      opacity: 0.75,
    });
    disposables.push(cloudGeo, cloudMat);
    for (let i = 0; i < counts.clouds; i++) {
      const cluster = new THREE.Group();
      const cx = (rand() - 0.5) * 140;
      const cz = (rand() - 0.5) * 140;
      cluster.position.set(cx, 38 + rand() * 10, cz);
      for (let p = 0; p < 3; p++) {
        const puff = new THREE.Mesh(cloudGeo, cloudMat);
        puff.position.set((p - 1) * 3.8, rand() * 1.2, (rand() - 0.5) * 2.5);
        puff.scale.set(1.4, 0.52, 1.1);
        cluster.add(puff);
      }
      clouds.add(cluster);
    }
    root.add(clouds);
  }

  // 7. Atmospheric Weather & Particle System (Leaves / Rain / Snow / Cave Spores)
  const initialWeather: WeatherType =
    realm === 'mountains' ? 'snow' : realm === 'cave' ? 'spores' : 'clear';
  const wPositions = new Float32Array(counts.weather * 3);
  for (let i = 0; i < counts.weather; i++) {
    wPositions[i * 3] = (rand() - 0.5) * 80;
    wPositions[i * 3 + 1] = rand() * 24 + 1;
    wPositions[i * 3 + 2] = (rand() - 0.5) * 80;
  }
  const wGeo = new THREE.BufferGeometry();
  wGeo.setAttribute('position', new THREE.BufferAttribute(wPositions, 3));
  const wMat = new THREE.PointsMaterial({
    map: textures.particleGlowMap,
    color: realm === 'mountains' ? 0xe0f2fe : realm === 'cave' ? 0x67e8f9 : 0xa3e635,
    size: realm === 'mountains' ? 0.32 : 0.26,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  disposables.push(wGeo, wMat);
  const weatherPoints = new THREE.Points(wGeo, wMat);
  root.add(weatherPoints);

  const update = (elapsed: number, dt: number, activeWeather: WeatherType, camPos?: THREE.Vector3) => {
    if (camPos) {
      updateTreeLOD(camPos.x, camPos.z);
    }

    // Animate water ripples & waterfall flow
    if (waterMesh) {
      textures.waterBump.offset.x = (elapsed * 0.03) % 1;
      textures.waterBump.offset.y = (elapsed * 0.02) % 1;
    }
    if (waterfallMesh) {
      const mat = waterfallMesh.material as THREE.MeshStandardMaterial;
      if (mat.bumpMap) {
        mat.bumpMap.offset.y = -(elapsed * 0.9) % 1;
      }
    }

    // Drift clouds gently
    clouds.children.forEach((cl, idx) => {
      cl.position.x += dt * (1.2 + (idx % 3) * 0.35);
      if (cl.position.x > 80) cl.position.x = -80;
    });

    // Animate floating orbs on shrines/pickups
    interactableMeshes.forEach((obj) => {
      if (!obj.visible) return;
      const orb = obj.getObjectByName('floatingOrb');
      if (orb) {
        orb.rotation.y += dt * 1.4;
        orb.position.y += Math.sin(elapsed * 2.5 + obj.position.x) * dt * 0.14;
      }
      const portal = obj.getObjectByName('portalVortex');
      if (portal) {
        portal.rotation.z = Math.sin(elapsed * 1.5) * 0.08;
      }
    });

    // Update weather particle drift
    const pos = wGeo.attributes.position as THREE.BufferAttribute;
    const isRain = activeWeather === 'rain' || activeWeather === 'storm';
    const isSnow = activeWeather === 'snow';
    wMat.color.setHex(
      isRain ? 0x93c5fd : isSnow ? 0xf0f9ff : realm === 'cave' ? 0x67e8f9 : 0xbef264
    );
    wMat.size = isRain ? 0.22 : isSnow ? 0.34 : 0.26;
    const fallSpeed = isRain ? 18 : isSnow ? 3.5 : 1.4;
    const windSpeed = isRain ? 3.2 : isSnow ? 1.8 : 0.8;

    for (let i = 0; i < counts.weather; i++) {
      let x = pos.getX(i) + Math.sin(elapsed + i) * dt * windSpeed;
      let y = pos.getY(i) - dt * fallSpeed;
      let z = pos.getZ(i) + Math.cos(elapsed * 0.7 + i) * dt * 0.4;
      if (y < 0.2) {
        y = 22 + (i % 5);
      }
      if (x > 40) x = -40;
      if (x < -40) x = 40;
      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return {
    root,
    cylinders,
    boxes,
    interactableMeshes,
    raycastMeshes,
    waterMesh,
    waterfallMesh,
    clouds,
    swayFoliage,
    weatherPoints,
    weatherType: initialWeather,
    templeVaultDoor,
    puzzleCrystalMeshes,
    portalLights,
    update,
    dispose,
  };
}
