import { InteractableState, RealmId, WorldLandmark } from './types';

export interface CylinderCollider {
  x: number;
  z: number;
  radius: number;
  height?: number;
  baseY?: number;
}

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
}

export const REALM_PLAYABLE_RADIUS = 54;

export function getWaterSurfaceY(realm: RealmId): number {
  switch (realm) {
    case 'forest':
      return -0.55;
    case 'mountains':
      return -0.65; // Frozen lake surface
    case 'temple':
      return -3.0; // No standing water in temple
    case 'cave':
      return -0.6;
  }
}

export function isFrozenWater(realm: RealmId): boolean {
  return realm === 'mountains';
}

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 0.0001 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq)) : 0;
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

export function getForestPathDistance(x: number, z: number): number {
  // Main winding north-south woodland trail passing spawn (0,14), shrine (0,1), ruins (0,-17)
  let d = distToSegment(x, z, -1.5, 25, 0.2, 13);
  d = Math.min(d, distToSegment(x, z, 0.2, 13, -0.8, 6));
  d = Math.min(d, distToSegment(x, z, -0.8, 6, 0.2, 0.5));
  d = Math.min(d, distToSegment(x, z, 0.2, 0.5, 1.4, -7));
  d = Math.min(d, distToSegment(x, z, 1.4, -7, 0.0, -17));
  d = Math.min(d, distToSegment(x, z, 0.0, -17, 1.8, -26));

  // West trail crossing shallow valley toward Abandoned Camp (-20, 8)
  d = Math.min(d, distToSegment(x, z, -0.5, 7, -8, 5.5));
  d = Math.min(d, distToSegment(x, z, -8, 5.5, -14.5, 9.2));
  d = Math.min(d, distToSegment(x, z, -14.5, 9.2, -20, 8));

  // East trail toward Secret Stone Passage (24, -14) & Mountain Portal (28, 16)
  d = Math.min(d, distToSegment(x, z, 1.2, -5, 9.5, -8.5));
  d = Math.min(d, distToSegment(x, z, 9.5, -8.5, 17, -12.5));
  d = Math.min(d, distToSegment(x, z, 17, -12.5, 24, -14));

  d = Math.min(d, distToSegment(x, z, 9.5, -8.5, 16, 2));
  d = Math.min(d, distToSegment(x, z, 16, 2, 22, 10));
  d = Math.min(d, distToSegment(x, z, 22, 10, 28, 16));

  return d;
}

export function groundHeightAt(realm: RealmId, x: number, z: number): number {
  const r = Math.hypot(x, z);

  if (realm === 'forest') {
    // River channel meandering along the west valley with a waterfall pool at (0, -30)
    const riverCenterX = Math.sin(z * 0.085) * 6 - 14;
    const distToRiver = Math.abs(x - riverCenterX);
    const poolDist = Math.hypot(x - 0, z + 30);

    // Multi-octave natural forest hills, slopes, and woodland ridges
    let h =
      Math.sin(x * 0.055 + 0.4) * Math.cos(z * 0.052 - 0.3) * 2.15 +
      Math.sin(x * 0.11 - z * 0.085) * 0.95 +
      Math.cos(x * 0.19 + z * 0.16) * 0.38 +
      Math.sin(r * 0.09) * 0.45;

    // Scenic forested knolls flanking the trail & valley
    const eastRidge = Math.max(0, 1 - Math.hypot(x - 18, z - 2) / 15);
    const westHill = Math.max(0, 1 - Math.hypot(x + 26, z + 10) / 14);
    const northEastHill = Math.max(0, 1 - Math.hypot(x - 24, z + 26) / 16);
    h += eastRidge * eastRidge * 2.6 + westHill * westHill * 3.1 + northEastHill * northEastHill * 3.4;

    // Softly grade the winding dirt pathways for natural playable footing
    const pathDist = getForestPathDistance(x, z);
    if (pathDist < 4.5) {
      const pathT = Math.max(0, 1 - pathDist / 4.5);
      h *= 1 - pathT * pathT * 0.72;
    }

    // Flatten spawn clearing, shrine, ruins, and camp plazas for clean grounding
    const spawnDist = Math.hypot(x - 0, z - 12);
    const spawnFlatten = Math.max(0, 1 - spawnDist / 10);
    h *= 1 - spawnFlatten * 0.88;

    const shrineDist = Math.hypot(x - 0, z - 1);
    const shrineFlatten = Math.max(0, 1 - shrineDist / 6.5);
    h *= 1 - shrineFlatten * 0.92;

    const ruinsDist = Math.hypot(x - 0, z + 16);
    const ruinsFlatten = Math.max(0, 1 - ruinsDist / 9.5);
    h *= 1 - ruinsFlatten * 0.88;

    const campDist = Math.hypot(x + 20, z - 8);
    const campFlatten = Math.max(0, 1 - campDist / 6.5);
    h *= 1 - campFlatten * 0.85;

    // River depression
    if (z > -28 && z < 38 && distToRiver < 5.4) {
      const t = 1 - distToRiver / 5.4;
      h -= t * t * 1.85;
    }

    // Waterfall plunge pool
    if (poolDist < 9.5) {
      const t = 1 - poolDist / 9.5;
      h -= t * t * 1.75;
    }

    // Waterfall cliff wall north beyond z = -34
    if (z < -33) {
      const cliffT = Math.min(1, (-33 - z) / 14);
      h += cliffT * cliffT * 12.5;
    }

    // Outer perimeter mountain rim beyond r > 46
    if (r > 46) {
      const rim = Math.min(1, (r - 46) / 26);
      h += rim * rim * 15;
    }

    return h;
  }

  if (realm === 'mountains') {
    // Gorge runs across z = -10..0, crossed by wooden bridge at x in [-3, 3]
    let h =
      Math.sin(x * 0.06) * Math.cos(z * 0.06) * 1.8 +
      Math.cos(x * 0.12 - z * 0.09) * 0.7;

    // Southern plateau (spawn)
    const spawnDist = Math.hypot(x, z - 26);
    if (spawnDist < 12) {
      h *= 1 - (1 - spawnDist / 12) * 0.85;
    }

    // Gorge channel around z = -4
    const gorgeDist = Math.abs(z + 4);
    const onBridge = Math.abs(x) < 2.6 && z > -11 && z < 3;
    if (gorgeDist < 6.5 && !onBridge) {
      const t = 1 - gorgeDist / 6.5;
      h -= t * t * 4.2;
    }
    if (onBridge) {
      // Smooth bridge deck elevation
      return 0.65 + Math.cos(((z + 4) / 7) * Math.PI * 0.5) * 0.35;
    }

    // Frozen lake basin north-west (-14, -22)
    const lakeDist = Math.hypot(x + 14, z + 22);
    if (lakeDist < 12) {
      const t = 1 - lakeDist / 12;
      h = h * (1 - t) - 1.15 * t;
    }

    // Northern pass plateau where Alpha Mountain Beast waits
    const passDist = Math.hypot(x - 4, z + 28);
    if (passDist < 10) {
      const t = 1 - passDist / 10;
      h = h * (1 - t * 0.8) + 2.2 * t;
    }

    if (r > 46) {
      const rim = Math.min(1, (r - 46) / 26);
      h += rim * rim * 18;
    }
    return h;
  }

  if (realm === 'temple') {
    // Monumental stepped stone courtyard
    let h = 0;
    // Outer approach stairs & courtyard
    if (z < 12 && z > -10 && Math.abs(x) < 22) {
      h = 0.6;
    }
    // Inner sanctum raised dais
    if (z <= -10 && z > -38 && Math.abs(x) < 18) {
      h = 1.4;
    }
    // Secret northern treasure chamber
    if (z <= -38 && Math.abs(x) < 12) {
      h = 1.6;
    }
    // Slight natural stone roughness outside temple walls
    if (Math.abs(x) > 22 || z > 12) {
      h += Math.sin(x * 0.12) * Math.cos(z * 0.12) * 0.35;
    }
    if (r > 48) {
      const rim = Math.min(1, (r - 48) / 24);
      h += rim * rim * 14;
    }
    return h;
  }

  // Crystal Cave
  let h =
    Math.sin(x * 0.08) * Math.cos(z * 0.08) * 1.1 +
    Math.sin(x * 0.16) * 0.35;

  const spawnDist = Math.hypot(x, z - 26);
  if (spawnDist < 10) {
    h *= 1 - (1 - spawnDist / 10) * 0.85;
  }

  // Underground shimmering pool at (-12, -10)
  const poolDist = Math.hypot(x + 12, z + 10);
  if (poolDist < 10) {
    const t = 1 - poolDist / 10;
    h -= t * t * 1.75;
  }

  // Raised Forgotten Kingdom Altar dais at (0, -28)
  const altarDist = Math.hypot(x, z + 28);
  if (altarDist < 11) {
    const t = Math.min(1, Math.max(0, (11 - altarDist) / 4));
    h = h * (1 - t) + 1.4 * t;
  }

  if (r > 46) {
    const rim = Math.min(1, (r - 46) / 24);
    h += rim * rim * 16;
  }
  return h;
}

export function isWaterAt(realm: RealmId, x: number, z: number): boolean {
  if (isFrozenWater(realm)) return false; // Ice is walkable!
  const h = groundHeightAt(realm, x, z);
  return h < getWaterSurfaceY(realm) - 0.08;
}

export function resolveHorizontalCollisions(
  x: number,
  z: number,
  playerRadius: number,
  cylinders: CylinderCollider[],
  boxes: BoxCollider[],
  maxRadius = REALM_PLAYABLE_RADIUS
): { x: number; z: number; collided: boolean } {
  let nx = x;
  let nz = z;
  let collided = false;

  // Cylinder push-out
  for (let i = 0; i < cylinders.length; i++) {
    const c = cylinders[i];
    const dx = nx - c.x;
    const dz = nz - c.z;
    const minDist = playerRadius + c.radius;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist) {
      collided = true;
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = (minDist - dist) / dist;
        nx += dx * push;
        nz += dz * push;
      } else {
        nx += minDist;
      }
    }
  }

  // AABB push-out
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const closestX = Math.max(b.minX, Math.min(nx, b.maxX));
    const closestZ = Math.max(b.minZ, Math.min(nz, b.maxZ));
    const dx = nx - closestX;
    const dz = nz - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < playerRadius * playerRadius) {
      collided = true;
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = (playerRadius - dist) / dist;
        nx += dx * push;
        nz += dz * push;
      } else {
        // Inside box: push toward nearest edge
        const dLeft = Math.abs(nx - b.minX);
        const dRight = Math.abs(b.maxX - nx);
        const dTop = Math.abs(nz - b.minZ);
        const dBottom = Math.abs(b.maxZ - nz);
        const minEdge = Math.min(dLeft, dRight, dTop, dBottom);
        if (minEdge === dLeft) nx = b.minX - playerRadius;
        else if (minEdge === dRight) nx = b.maxX + playerRadius;
        else if (minEdge === dTop) nz = b.minZ - playerRadius;
        else nz = b.maxZ + playerRadius;
      }
    }
  }

  // Clamp to world perimeter
  const r = Math.hypot(nx, nz);
  if (r > maxRadius) {
    collided = true;
    const s = maxRadius / r;
    nx *= s;
    nz *= s;
  }

  return { x: nx, z: nz, collided };
}

export function getRealmLandmarks(realm: RealmId): WorldLandmark[] {
  if (realm === 'forest') {
    return [
      { id: 'lm_shrine', name: 'Ancient Map Shrine', realm, x: 0, z: 1, kind: 'shrine' },
      { id: 'lm_ruins', name: 'Overgrown Ruins', realm, x: 0, z: -17, kind: 'ruins' },
      { id: 'lm_waterfall', name: 'Whispering Waterfall', realm, x: 0, z: -33, kind: 'waterfall' },
      { id: 'lm_camp', name: 'Abandoned Camp', realm, x: -20, z: 8, kind: 'camp' },
      { id: 'lm_passage', name: 'Secret Stone Passage', realm, x: 24, z: -14, kind: 'treasure' },
      { id: 'lm_portal_mtn', name: 'Mountain Pass Portal', realm, x: 28, z: 16, kind: 'portal' },
    ];
  }
  if (realm === 'mountains') {
    return [
      { id: 'lm_bridge', name: 'Gorge Rope Bridge', realm, x: 0, z: -4, kind: 'bridge' },
      { id: 'lm_lake', name: 'Frozen Mirror Lake', realm, x: -14, z: -22, kind: 'waterfall' },
      { id: 'lm_icecave', name: 'Glacial Cavern', realm, x: 22, z: -16, kind: 'treasure' },
      { id: 'lm_alpha', name: 'Summit Pass', realm, x: 4, z: -28, kind: 'boss' },
      { id: 'lm_portal_temple', name: 'Temple Gate Portal', realm, x: -24, z: 14, kind: 'portal' },
    ];
  }
  if (realm === 'temple') {
    return [
      { id: 'lm_courtyard', name: 'Sun Courtyard', realm, x: 0, z: 2, kind: 'temple' },
      { id: 'lm_boss_t', name: 'Guardian Sanctum', realm, x: 0, z: -22, kind: 'boss' },
      { id: 'lm_puzzle', name: 'Triad Rune Chamber', realm, x: 0, z: -14, kind: 'puzzle' },
      { id: 'lm_vault', name: 'Secret Treasure Vault', realm, x: 0, z: -42, kind: 'treasure' },
      { id: 'lm_portal_cave', name: 'Crystal Descent Portal', realm, x: 24, z: 16, kind: 'portal' },
    ];
  }
  return [
    { id: 'lm_pool', name: 'Luminous Pool', realm, x: -12, z: -10, kind: 'waterfall' },
    { id: 'lm_tunnels', name: 'Whispering Tunnels', realm, x: 20, z: 4, kind: 'treasure' },
    { id: 'lm_altar', name: 'Forgotten Kingdom Altar', realm, x: 0, z: -28, kind: 'boss' },
    { id: 'lm_portal_home', name: 'Forest Return Portal', realm, x: -22, z: 18, kind: 'portal' },
  ];
}

export function createRealmInteractables(realm: RealmId, collectedIds: string[]): InteractableState[] {
  const list: Omit<InteractableState, 'collected' | 'y'>[] = [];

  if (realm === 'forest') {
    list.push(
      { id: 'f_map', kind: 'ancient_map', realm, label: 'Ancient Map of Aethelgard', x: 0, z: 1, itemId: 'ancient_map', quantity: 1 },
      { id: 'f_camp', kind: 'camp_journal', realm, label: 'Abandoned Explorer Camp', x: -20, z: 8 },
      { id: 'f_stone_1', kind: 'ancient_stone', realm, label: 'Verdant Runestone (Ruins)', x: -4, z: -18, stoneId: 'stone_moss', itemId: 'stone_moss', quantity: 1 },
      { id: 'f_stone_2', kind: 'ancient_stone', realm, label: 'Glacial Runestone (Waterfall)', x: 6, z: -29, stoneId: 'stone_frost', itemId: 'stone_frost', quantity: 1 },
      { id: 'f_stone_3', kind: 'ancient_stone', realm, label: 'Solar Runestone (Secret Passage)', x: 24, z: -14, stoneId: 'stone_solar', itemId: 'stone_solar', quantity: 1 },
      { id: 'f_chest_1', kind: 'treasure_chest', realm, label: 'Hidden Forest Chest', x: -26, z: -20, itemId: 'crystal', quantity: 2 },
      { id: 'f_chest_2', kind: 'treasure_chest', realm, label: 'Ruins Vault Chest', x: 18, z: -24, requiresKey: true, itemId: 'healing_potion', quantity: 2 },
      { id: 'f_water_1', kind: 'water_source', realm, label: 'Clear Spring Water', x: -7, z: -4, itemId: 'water', quantity: 2 },
      { id: 'f_wood_1', kind: 'pickup', realm, label: 'Fallen Timber', x: 8, z: 8, itemId: 'wood', quantity: 2 },
      { id: 'f_wood_2', kind: 'pickup', realm, label: 'Timber Bundle', x: -12, z: 15, itemId: 'wood', quantity: 2 },
      { id: 'f_stone_r1', kind: 'pickup', realm, label: 'Carved Flint', x: 11, z: -3, itemId: 'stone', quantity: 2 },
      { id: 'f_herb_1', kind: 'pickup', realm, label: 'Sunleaf Herbs', x: -6, z: 10, itemId: 'herb', quantity: 2 },
      { id: 'f_herb_2', kind: 'pickup', realm, label: 'Sunleaf Herbs', x: 14, z: -12, itemId: 'herb', quantity: 2 },
      { id: 'f_food_1', kind: 'pickup', realm, label: 'Wild Forest Berries', x: -14, z: -6, itemId: 'food', quantity: 2 },
      { id: 'f_food_2', kind: 'pickup', realm, label: 'Camp Trail Rations', x: -18, z: 11, itemId: 'food', quantity: 2 },
      { id: 'f_portal_mtn', kind: 'realm_portal', realm, label: 'Portal to Frozen Mountains', x: 28, z: 16, targetRealm: 'mountains' }
    );
  } else if (realm === 'mountains') {
    list.push(
      { id: 'm_chest_1', kind: 'treasure_chest', realm, label: 'Glacial Cave Treasure', x: 22, z: -16, itemId: 'ancient_key', quantity: 1 },
      { id: 'm_chest_2', kind: 'treasure_chest', realm, label: 'Frozen Cliff Chest', x: -20, z: -26, itemId: 'crystal', quantity: 2 },
      { id: 'm_crystal_1', kind: 'pickup', realm, label: 'Frost Crystal Shard', x: -14, z: -14, itemId: 'crystal', quantity: 1 },
      { id: 'm_wood_1', kind: 'pickup', realm, label: 'Pine Timber', x: 10, z: 14, itemId: 'wood', quantity: 2 },
      { id: 'm_stone_1', kind: 'pickup', realm, label: 'Alpine Flint', x: -10, z: 12, itemId: 'stone', quantity: 2 },
      { id: 'm_herb_1', kind: 'pickup', realm, label: 'Snowbloom Herb', x: 14, z: -4, itemId: 'herb', quantity: 2 },
      { id: 'm_water_1', kind: 'water_source', realm, label: 'Meltwater Flask', x: -8, z: -20, itemId: 'water', quantity: 2 },
      { id: 'm_food_1', kind: 'pickup', realm, label: 'Explorer Provisions', x: 6, z: 18, itemId: 'food', quantity: 2 },
      { id: 'm_portal_forest', kind: 'realm_portal', realm, label: 'Return to Mystery Forest', x: 22, z: 22, targetRealm: 'forest' },
      { id: 'm_portal_temple', kind: 'realm_portal', realm, label: 'Portal to Ancient Temple', x: -24, z: 14, targetRealm: 'temple' }
    );
  } else if (realm === 'temple') {
    list.push(
      { id: 't_puzzle_0', kind: 'puzzle_pedestal', realm, label: 'Dawn Rune Pedestal', x: -11, z: -14, puzzleIndex: 0 },
      { id: 't_puzzle_1', kind: 'puzzle_pedestal', realm, label: 'Zenith Rune Pedestal', x: 0, z: -10, puzzleIndex: 1 },
      { id: 't_puzzle_2', kind: 'puzzle_pedestal', realm, label: 'Dusk Rune Pedestal', x: 11, z: -14, puzzleIndex: 2 },
      { id: 't_vault_chest', kind: 'treasure_chest', realm, label: 'Royal Temple Vault Chest', x: 0, z: -42, itemId: 'treasure_key', quantity: 1 },
      { id: 't_chest_side', kind: 'treasure_chest', realm, label: 'Sanctum Relic Chest', x: -15, z: -26, itemId: 'crystal', quantity: 2 },
      { id: 't_herb_1', kind: 'pickup', realm, label: 'Temple Lotus', x: 16, z: 6, itemId: 'herb', quantity: 2 },
      { id: 't_stone_1', kind: 'pickup', realm, label: 'Engraved Slate', x: -15, z: 8, itemId: 'stone', quantity: 2 },
      { id: 't_food_1', kind: 'pickup', realm, label: 'Offering Fruits', x: 14, z: -2, itemId: 'food', quantity: 2 },
      { id: 't_water_1', kind: 'water_source', realm, label: 'Aqueduct Basin', x: -14, z: 2, itemId: 'water', quantity: 2 },
      { id: 't_portal_mtn', kind: 'realm_portal', realm, label: 'Return to Frozen Mountains', x: -24, z: 18, targetRealm: 'mountains' },
      { id: 't_portal_cave', kind: 'realm_portal', realm, label: 'Portal to Crystal Cave', x: 24, z: 16, targetRealm: 'cave' }
    );
  } else {
    list.push(
      { id: 'c_altar', kind: 'kingdom_altar', realm, label: 'Crown Altar of the Lost Kingdom', x: 0, z: -29 },
      { id: 'c_crystal_1', kind: 'pickup', realm, label: 'Luminous Crystal Cluster', x: 18, z: 6, itemId: 'crystal', quantity: 2 },
      { id: 'c_crystal_2', kind: 'pickup', realm, label: 'Pure Cave Crystal', x: -18, z: -2, itemId: 'crystal', quantity: 2 },
      { id: 'c_chest_1', kind: 'treasure_chest', realm, label: 'Subterranean Treasure', x: 22, z: -12, itemId: 'healing_potion', quantity: 2 },
      { id: 'c_water_1', kind: 'water_source', realm, label: 'Luminous Spring', x: -10, z: -10, itemId: 'water', quantity: 2 },
      { id: 'c_herb_1', kind: 'pickup', realm, label: 'Glowcap Herbs', x: 12, z: 16, itemId: 'herb', quantity: 2 },
      { id: 'c_food_1', kind: 'pickup', realm, label: 'Cavern Provisions', x: -8, z: 16, itemId: 'food', quantity: 2 },
      { id: 'c_portal_forest', kind: 'realm_portal', realm, label: 'Return to Mystery Forest', x: -22, z: 18, targetRealm: 'forest' }
    );
  }

  return list.map((item) => ({
    ...item,
    y: groundHeightAt(realm, item.x, item.z),
    collected: collectedIds.includes(item.id),
  }));
}
