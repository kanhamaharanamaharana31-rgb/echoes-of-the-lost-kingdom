import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface TreeArchetypeGeometries {
  lod0Trunk: THREE.BufferGeometry;
  lod0Crown: THREE.BufferGeometry;
  lod1Trunk: THREE.BufferGeometry;
  lod1Crown: THREE.BufferGeometry;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeLimbSegment(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  rBottom: number,
  rTop: number,
  radialSegs = 6
): THREE.BufferGeometry {
  const start = new THREE.Vector3(x0, y0, z0);
  const end = new THREE.Vector3(x1, y1, z1);
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(rTop, rBottom, len, radialSegs, 1);
  geo.translate(0, len * 0.5, 0);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );
  geo.applyQuaternion(quat);
  geo.translate(x0, y0, z0);
  return geo;
}

function addCrownVertexAO(
  geo: THREE.BufferGeometry,
  centerY: number,
  radiusX: number,
  minShade = 0.52,
  maxShade = 1.08
): void {
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const radial = Math.min(1.2, Math.hypot(x, z) / Math.max(0.5, radiusX));
    const heightNorm = THREE.MathUtils.clamp((y - (centerY - radiusX * 0.7)) / (radiusX * 1.6), 0, 1);
    const ao = THREE.MathUtils.lerp(minShade, maxShade, radial * 0.45 + heightNorm * 0.55);
    colors[i * 3] = ao;
    colors[i * 3 + 1] = Math.min(1.12, ao * 1.03);
    colors[i * 3 + 2] = ao * 0.94;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

function addCrossedFoliageCluster(
  parts: THREE.BufferGeometry[],
  cx: number,
  cy: number,
  cz: number,
  size: number,
  rand: () => number
): void {
  const angles = [rand() * Math.PI, rand() * Math.PI + Math.PI * 0.34, rand() * Math.PI + Math.PI * 0.68];
  angles.forEach((yaw, idx) => {
    const card = new THREE.PlaneGeometry(size, size * (0.85 + rand() * 0.25));
    card.rotateX((idx === 2 ? 0.65 : 0.22) + (rand() - 0.5) * 0.35);
    card.rotateY(yaw);
    card.rotateZ((rand() - 0.5) * 0.35);
    card.translate(
      cx + (rand() - 0.5) * size * 0.16,
      cy + (rand() - 0.5) * size * 0.12,
      cz + (rand() - 0.5) * size * 0.16
    );
    parts.push(card);
  });
}

export function createOakTreeGeometries(): TreeArchetypeGeometries {
  const rand = seededRand(701);

  // LOD0 Trunk + flared buttress roots + primary & secondary limbs
  const trunkParts: THREE.BufferGeometry[] = [
    makeLimbSegment(0, -0.15, 0, 0.12, 1.8, 0.06, 0.44, 0.31, 8),
    makeLimbSegment(0.12, 1.75, 0.06, -0.04, 3.6, -0.05, 0.31, 0.21, 7),
    makeLimbSegment(-0.04, 3.55, -0.05, 0.05, 4.9, 0.04, 0.2, 0.1, 6),
  ];

  // Buttress roots anchoring into soil
  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + 0.35;
    trunkParts.push(
      makeLimbSegment(
        Math.cos(a) * 0.58,
        -0.18,
        Math.sin(a) * 0.58,
        Math.cos(a) * 0.16,
        0.75,
        Math.sin(a) * 0.16,
        0.2,
        0.11,
        5
      )
    );
  }

  // Main spreading limbs + secondary fork shoots
  const limbTargets: [number, number, number, number][] = [
    [1.65, 4.45, 0.85, 2.75],
    [-1.75, 4.65, 0.65, 2.95],
    [0.55, 4.8, -1.7, 3.1],
    [-0.9, 5.2, -1.25, 3.4],
    [0.2, 5.65, 0.45, 3.7],
  ];
  limbTargets.forEach(([lx, ly, lz, startY]) => {
    trunkParts.push(makeLimbSegment(0, startY, 0, lx, ly, lz, 0.14, 0.06, 5));
    // Secondary branch twig
    trunkParts.push(
      makeLimbSegment(
        lx * 0.58,
        startY + (ly - startY) * 0.58,
        lz * 0.58,
        lx * 1.12 + (rand() - 0.5) * 0.6,
        ly + 0.55,
        lz * 1.12 + (rand() - 0.5) * 0.6,
        0.075,
        0.032,
        4
      )
    );
  });

  const lod0Trunk = mergeGeometries(trunkParts);
  trunkParts.forEach((g) => g.dispose());

  // LOD0 Leaf-spray canopy clusters wrapped around limb tips
  const crownParts: THREE.BufferGeometry[] = [];
  const clusterCenters: [number, number, number, number][] = [
    [1.55, 4.65, 0.85, 2.65],
    [-1.65, 4.85, 0.7, 2.7],
    [0.55, 4.95, -1.65, 2.65],
    [-0.85, 5.45, -1.15, 2.5],
    [0.15, 5.95, 0.25, 2.85],
    [0.95, 5.55, 1.35, 2.35],
    [-1.15, 5.5, 1.25, 2.35],
    [0.0, 4.55, 0.05, 2.6],
    [1.35, 5.2, -0.85, 2.25],
    [-0.35, 5.15, 1.55, 2.2],
  ];
  clusterCenters.forEach(([cx, cy, cz, sz]) => {
    addCrossedFoliageCluster(crownParts, cx, cy, cz, sz, rand);
  });

  const lod0Crown = mergeGeometries(crownParts);
  crownParts.forEach((g) => g.dispose());
  addCrownVertexAO(lod0Crown, 5.1, 2.4, 0.5, 1.08);

  // LOD1 Distant simplified oak
  const lod1Trunk = makeLimbSegment(0, -0.15, 0, 0, 4.3, 0, 0.42, 0.18, 5);
  const lod1Cards: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const card = new THREE.PlaneGeometry(4.4, 3.6);
    card.rotateX(i === 3 ? 1.15 : 0.15);
    card.rotateY((i / 3) * Math.PI);
    card.translate(0, 4.95, 0);
    lod1Cards.push(card);
  }
  const lod1Crown = mergeGeometries(lod1Cards);
  lod1Cards.forEach((g) => g.dispose());
  addCrownVertexAO(lod1Crown, 4.95, 2.3, 0.55, 1.05);

  return { lod0Trunk, lod0Crown, lod1Trunk, lod1Crown };
}

export function createBirchTreeGeometries(): TreeArchetypeGeometries {
  const rand = seededRand(733);

  const trunkParts: THREE.BufferGeometry[] = [
    makeLimbSegment(0, -0.15, 0, -0.1, 2.2, 0.08, 0.3, 0.21, 7),
    makeLimbSegment(-0.1, 2.15, 0.08, 0.1, 4.5, -0.06, 0.21, 0.13, 6),
    makeLimbSegment(0.1, 4.45, -0.06, 0.04, 6.2, 0.02, 0.13, 0.055, 5),
  ];

  for (let r = 0; r < 3; r++) {
    const a = (r / 3) * Math.PI * 2 + 0.6;
    trunkParts.push(
      makeLimbSegment(
        Math.cos(a) * 0.42,
        -0.15,
        Math.sin(a) * 0.42,
        Math.cos(a) * 0.12,
        0.55,
        Math.sin(a) * 0.12,
        0.14,
        0.08,
        4
      )
    );
  }

  const limbs: [number, number, number, number][] = [
    [1.25, 5.4, 0.55, 3.4],
    [-1.2, 5.6, 0.65, 3.6],
    [0.35, 5.9, -1.2, 3.9],
    [-0.55, 6.45, -0.45, 4.5],
  ];
  limbs.forEach(([lx, ly, lz, sy]) => {
    trunkParts.push(makeLimbSegment(0.03, sy, 0, lx, ly, lz, 0.095, 0.04, 4));
  });

  const lod0Trunk = mergeGeometries(trunkParts);
  trunkParts.forEach((g) => g.dispose());

  const crownParts: THREE.BufferGeometry[] = [];
  const centers: [number, number, number, number][] = [
    [1.1, 5.45, 0.5, 2.1],
    [-1.1, 5.65, 0.6, 2.1],
    [0.35, 5.95, -1.1, 2.15],
    [-0.4, 6.55, -0.35, 2.25],
    [0.15, 6.9, 0.3, 2.1],
    [0.0, 5.15, 0.05, 1.9],
  ];
  centers.forEach(([cx, cy, cz, sz]) => {
    addCrossedFoliageCluster(crownParts, cx, cy, cz, sz, rand);
  });

  const lod0Crown = mergeGeometries(crownParts);
  crownParts.forEach((g) => g.dispose());
  addCrownVertexAO(lod0Crown, 5.9, 1.95, 0.56, 1.08);

  const lod1Trunk = makeLimbSegment(0, -0.15, 0, 0.04, 5.4, 0, 0.28, 0.12, 5);
  const lod1Cards: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const card = new THREE.PlaneGeometry(3.4, 3.8);
    card.rotateY((i / 3) * Math.PI);
    card.translate(0, 5.8, 0);
    lod1Cards.push(card);
  }
  const lod1Crown = mergeGeometries(lod1Cards);
  lod1Cards.forEach((g) => g.dispose());
  addCrownVertexAO(lod1Crown, 5.8, 1.9, 0.58, 1.05);

  return { lod0Trunk, lod0Crown, lod1Trunk, lod1Crown };
}

export function createPineTreeGeometries(isAlpine: boolean): TreeArchetypeGeometries {
  const rand = seededRand(isAlpine ? 769 : 787);

  const trunkParts: THREE.BufferGeometry[] = [
    makeLimbSegment(0, -0.2, 0, 0.05, 3.4, 0.02, 0.36, 0.22, 7),
    makeLimbSegment(0.05, 3.35, 0.02, 0, 7.1, 0, 0.22, 0.05, 6),
  ];

  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + 0.2;
    trunkParts.push(
      makeLimbSegment(
        Math.cos(a) * 0.48,
        -0.18,
        Math.sin(a) * 0.48,
        Math.cos(a) * 0.14,
        0.65,
        Math.sin(a) * 0.14,
        0.16,
        0.09,
        4
      )
    );
  }

  // Visible inner conifer bough arms (tucked neatly inside needle whorls)
  for (let tier = 0; tier < 4; tier++) {
    const y = 2.6 + tier * 1.1;
    const reach = 0.92 - tier * 0.14;
    for (let b = 0; b < 3; b++) {
      const a = tier * 0.8 + (b / 3) * Math.PI * 2;
      trunkParts.push(
        makeLimbSegment(0, y, 0, Math.cos(a) * reach, y - 0.14, Math.sin(a) * reach, 0.055, 0.02, 4)
      );
    }
  }

  const lod0Trunk = mergeGeometries(trunkParts);
  trunkParts.forEach((g) => g.dispose());

  // Layered conifer bough fans ascending in natural whorls
  const crownParts: THREE.BufferGeometry[] = [];
  const tiers = 7;
  for (let t = 0; t < tiers; t++) {
    const frac = t / (tiers - 1);
    const y = 2.45 + frac * 4.55;
    const width = THREE.MathUtils.lerp(2.7, 1.05, frac);
    const radialOffset = THREE.MathUtils.lerp(0.85, 0.24, frac);
    const boughsInTier = t < 4 ? 5 : 4;
    for (let b = 0; b < boughsInTier; b++) {
      const yaw = (b / boughsInTier) * Math.PI * 2 + t * 0.55 + (rand() - 0.5) * 0.25;
      const frond = new THREE.PlaneGeometry(width, width * 0.92);
      // Drooping evergreen bough tilt
      frond.rotateX(-Math.PI * 0.34 - (1 - frac) * 0.12);
      frond.rotateY(yaw);
      frond.translate(
        Math.sin(yaw) * radialOffset,
        y,
        Math.cos(yaw) * radialOffset
      );
      crownParts.push(frond);
    }
  }
  // Crown spire tip
  for (let k = 0; k < 2; k++) {
    const tip = new THREE.PlaneGeometry(1.15, 1.5);
    tip.rotateY(k * Math.PI * 0.5);
    tip.translate(0, 7.25, 0);
    crownParts.push(tip);
  }

  const lod0Crown = mergeGeometries(crownParts);
  crownParts.forEach((g) => g.dispose());
  addCrownVertexAO(lod0Crown, 4.9, 2.1, 0.5, 1.08);

  // LOD1 Simplified conifer
  const lod1Trunk = makeLimbSegment(0, -0.2, 0, 0, 6.4, 0, 0.34, 0.07, 5);
  const lod1Cards: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    const p = new THREE.PlaneGeometry(3.4, 5.2);
    p.rotateY((k / 3) * Math.PI);
    p.translate(0, 4.9, 0);
    lod1Cards.push(p);
  }
  const lod1Crown = mergeGeometries(lod1Cards);
  lod1Cards.forEach((g) => g.dispose());
  addCrownVertexAO(lod1Crown, 4.9, 1.8, 0.54, 1.04);

  return { lod0Trunk, lod0Crown, lod1Trunk, lod1Crown };
}

export function createCraggyRockGeometry(seed: number): THREE.BufferGeometry {
  const rand = seededRand(seed);
  const base = new THREE.IcosahedronGeometry(1.0, 1);
  // Generate 5 cleavage planes for angular natural rock facets
  const planes: { nx: number; ny: number; nz: number; freq: number; amp: number }[] = [];
  for (let i = 0; i < 5; i++) {
    const v = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
    planes.push({ nx: v.x, ny: v.y, nz: v.z, freq: 1.8 + rand() * 2.4, amp: 0.14 + rand() * 0.14 });
  }

  const pos = base.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    let disp = 1.0;
    for (const p of planes) {
      const dot = x * p.nx + y * p.ny + z * p.nz;
      disp += Math.sin(dot * p.freq + seed) * p.amp;
    }
    x *= disp;
    y *= disp * (y < 0 ? 0.55 : 0.85);
    z *= disp;
    pos.setXYZ(i, x, y, z);
  }
  base.computeVertexNormals();
  return base;
}

export function createForestGrassTuftGeometry(): THREE.BufferGeometry {
  const blades: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const b = new THREE.PlaneGeometry(0.14, 0.52 + (i % 3) * 0.1, 1, 2);
    const p = b.attributes.position;
    // Slight organic arch on upper grass blade vertices
    for (let v = 0; v < p.count; v++) {
      const py = p.getY(v);
      if (py > 0.15) {
        p.setZ(v, p.getZ(v) + 0.14);
      }
    }
    b.translate(0, 0.25, 0);
    b.rotateX(0.14 + (i % 2) * 0.1);
    b.rotateY((i / 6) * Math.PI * 2 + (i % 2) * 0.3);
    b.translate(Math.cos(i * 1.3) * 0.08, 0, Math.sin(i * 1.3) * 0.08);
    blades.push(b);
  }
  const merged = mergeGeometries(blades);
  blades.forEach((b) => b.dispose());
  merged.computeVertexNormals();
  return merged;
}

export function createUnderstoryShrubGeometry(): THREE.BufferGeometry {
  const rand = seededRand(811);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const card = new THREE.PlaneGeometry(1.15, 0.95);
    card.rotateX(-0.35 - rand() * 0.3);
    card.rotateY((i / 5) * Math.PI * 2);
    card.translate(0, 0.42, 0);
    parts.push(card);
  }
  const merged = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  addCrownVertexAO(merged, 0.45, 0.65, 0.6, 1.05);
  return merged;
}
