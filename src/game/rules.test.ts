import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addItemToInventory,
  advanceMissionProgress,
  canCraftRecipe,
  craftRecipe,
  createInitialSave,
  deserializeSave,
  getItemCount,
  RECIPES,
  serializeSave,
  stepSurvivalMeters,
  useInventoryItem,
} from './catalog';
import { applyDamageToEnemy, createRealmEnemies, stepEnemyAI } from './combatLogic';
import {
  createRealmInteractables,
  getWaterSurfaceY,
  groundHeightAt,
  isWaterAt,
  resolveHorizontalCollisions,
} from './terrain';

test('inventory add, craft, and item usage work deterministically', () => {
  let save = createInitialSave();
  assert.equal(getItemCount(save.inventory, 'food'), 2);
  assert.equal(getItemCount(save.inventory, 'wood'), 2);

  save = { ...save, inventory: addItemToInventory(save.inventory, 'stone', 2) };
  const torchRecipe = RECIPES.find((r) => r.id === 'craft_torch')!;
  assert.equal(canCraftRecipe(save.inventory, torchRecipe), true);

  const crafted = craftRecipe(save.inventory, torchRecipe);
  assert.equal(crafted.success, true);
  assert.equal(getItemCount(crafted.inventory, 'torch'), 1);
  assert.equal(getItemCount(crafted.inventory, 'wood'), 0);

  save = { ...save, inventory: crafted.inventory, health: 70, hunger: 50 };
  const eatResult = useInventoryItem(save, 'food');
  assert.equal(eatResult.used, true);
  assert.equal(eatResult.save.hunger, 86);
  assert.equal(eatResult.save.health, 78);

  const torchResult = useInventoryItem(eatResult.save, 'torch');
  assert.equal(torchResult.used, true);
  assert.equal(torchResult.save.torchActive, true);
  assert.equal(torchResult.save.torchTimer, 90);
});

test('survival meters decay over time and damage health when empty', () => {
  let save = createInitialSave();
  save = { ...save, hunger: 10, thirst: 10, health: 100 };
  const afterNormal = stepSurvivalMeters(save, 2, false);
  assert.ok(afterNormal.hunger < 10);
  assert.ok(afterNormal.thirst < 10);

  const depleted = { ...save, hunger: 0, thirst: 0, health: 50 };
  const afterStarve = stepSurvivalMeters(depleted, 2, false);
  assert.ok(afterStarve.health < 50);
});

test('mission progression unlocks Frozen Mountains, Ancient Temple, Crystal Cave, and Story Victory', () => {
  let save = createInitialSave();
  assert.deepEqual(save.unlockedRealms, ['forest']);

  let res = advanceMissionProgress(save, 'm1_discovery', 1);
  assert.equal(res.completedNow, true);
  save = res.save;
  assert.equal(save.activeMissionIndex, 1);

  res = advanceMissionProgress(save, 'm2_lost_forest', 1);
  assert.equal(res.completedNow, true);
  save = res.save;

  // Mission 3 requires 3 ancient stones
  res = advanceMissionProgress(save, 'm3_three_stones', 2);
  assert.equal(res.completedNow, false);
  res = advanceMissionProgress(res.save, 'm3_three_stones', 1);
  assert.equal(res.completedNow, true);
  assert.equal(res.unlockedRealm, 'mountains');
  save = res.save;
  assert.equal(save.unlockedRealms.includes('mountains'), true);

  res = advanceMissionProgress(save, 'm4_frozen_pass', 1);
  assert.equal(res.unlockedRealm, 'temple');
  save = res.save;

  res = advanceMissionProgress(save, 'm5_temple_guardian', 1);
  assert.equal(res.unlockedRealm, 'cave');
  save = res.save;

  res = advanceMissionProgress(save, 'm6_lost_treasure', 4);
  assert.equal(res.completedNow, true);
  save = res.save;

  res = advanceMissionProgress(save, 'm7_forgotten_kingdom', 1);
  assert.equal(res.completedNow, true);
  assert.equal(res.save.gameCompleted, true);
});

test('terrain heightmap, water detection, and collision push-out stay valid', () => {
  const spawnY = groundHeightAt('forest', 0, 12);
  assert.ok(Number.isFinite(spawnY));
  assert.equal(isWaterAt('forest', 0, 12), false);

  // Waterfall plunge pool should be below water surface
  const poolY = groundHeightAt('forest', 0, -30);
  assert.ok(poolY < getWaterSurfaceY('forest'));
  assert.equal(isWaterAt('forest', 0, -30), true);

  // Frozen lake in mountains is walkable ice (isWaterAt false)
  assert.equal(isWaterAt('mountains', -14, -22), false);

  // Cylinder & box push-out
  const resolved = resolveHorizontalCollisions(
    0.2,
    0,
    0.5,
    [{ x: 0, z: 0, radius: 1.0 }],
    [{ minX: 4, maxX: 6, minZ: -1, maxZ: 1 }]
  );
  assert.ok(resolved.collided);
  assert.ok(Math.hypot(resolved.x, resolved.z) >= 1.49);
});

test('enemy AI detects player, telegraphs attack, deals damage, and enters KO on lethal hit', () => {
  const enemies = createRealmEnemies('forest', []);
  assert.ok(enemies.length >= 3);
  const fg = enemies[0];
  fg.attackCooldown = 0;

  // Move player within detect radius -> chase
  stepEnemyAI(fg, enemies, fg.x, fg.z + 4, false, false, 0.1, [], []);
  assert.equal(fg.aiState, 'chase');

  // Move player within attack range -> windup telegraph
  const stepWindup = stepEnemyAI(fg, enemies, fg.x, fg.z + 1.5, false, false, 0.1, [], []);
  assert.equal(fg.aiState, 'windup');
  assert.equal(stepWindup.attackTelegraphStarted, true);

  // Advance windup duration -> attack & damage
  stepEnemyAI(fg, enemies, fg.x, fg.z + 1.5, false, false, 0.5, [], []);
  assert.equal(fg.aiState, 'attack');
  const stepHit = stepEnemyAI(fg, enemies, fg.x, fg.z + 1.5, false, false, 0.1, [], []);
  assert.ok(stepHit.playerDamaged > 0);

  // Player escapes beyond detection range -> returns to patrol near home
  const fgEscaper = enemies[1];
  stepEnemyAI(fgEscaper, enemies, fgEscaper.x, fgEscaper.z + 3, false, false, 0.1, [], []);
  assert.equal(fgEscaper.aiState, 'chase');
  stepEnemyAI(fgEscaper, enemies, fgEscaper.x + 80, fgEscaper.z + 80, false, false, 0.1, [], []);
  assert.equal(fgEscaper.aiState, 'patrol');

  // Lethal player strike -> KO
  const hitRes = applyDamageToEnemy(fg, 999, 0, -1);
  assert.equal(hitRes.killed, true);
  assert.equal(fg.aiState, 'ko');
});

test('save serialization roundtrip preserves progress and interactables', () => {
  let save = createInitialSave();
  save.currentRealm = 'mountains';
  save.unlockedRealms = ['forest', 'mountains'];
  save.collectedIds = ['f_map', 'f_camp'];
  const raw = serializeSave(save);
  const loaded = deserializeSave(raw);
  assert.ok(loaded);
  assert.equal(loaded.currentRealm, 'mountains');
  assert.deepEqual(loaded.collectedIds, ['f_map', 'f_camp']);

  const forestInteractables = createRealmInteractables('forest', loaded.collectedIds);
  const mapObj = forestInteractables.find((i) => i.id === 'f_map');
  assert.equal(mapObj?.collected, true);
});
