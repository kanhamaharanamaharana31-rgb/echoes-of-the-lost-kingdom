import {
  CraftingRecipe,
  InventorySlot,
  ItemDef,
  ItemId,
  MissionDef,
  MissionId,
  RealmDef,
  RealmId,
  SaveData,
} from './types';

export const SAVE_STORAGE_KEY = 'echoes_lost_kingdom_save_v1';
export const SETTINGS_STORAGE_KEY = 'echoes_lost_kingdom_settings_v1';

export const ITEMS: Record<ItemId, ItemDef> = {
  wood: {
    id: 'wood',
    name: 'Ancient Timber',
    category: 'resource',
    description: 'Seasoned forest timber used for crafting torches and expedition gear.',
    usable: false,
    color: '#9c6b43',
  },
  stone: {
    id: 'stone',
    name: 'Carved Flint',
    category: 'resource',
    description: 'Dense mineral stone chipped from ancient ruins and mountain ridges.',
    usable: false,
    color: '#8e969d',
  },
  herb: {
    id: 'herb',
    name: 'Sunleaf Herb',
    category: 'resource',
    description: 'Aromatic medicinal leaves that soothe wounds when chewed or brewed.',
    usable: true,
    color: '#57b875',
    effects: { health: 14 },
  },
  crystal: {
    id: 'crystal',
    name: 'Luminous Crystal',
    category: 'resource',
    description: 'Resonant shard pulsing with ancient kingdom energy.',
    usable: false,
    color: '#4de2e6',
  },
  ancient_key: {
    id: 'ancient_key',
    name: 'Relic Fragment',
    category: 'relic',
    description: 'Engraved bronze key fragment used to forge special treasure keys.',
    usable: false,
    color: '#e5b85c',
  },
  food: {
    id: 'food',
    name: 'Wild Rations',
    category: 'consumable',
    description: 'Foraged forest berries and smoked trail provisions. Restores Hunger.',
    usable: true,
    color: '#d97848',
    effects: { hunger: 36, health: 8 },
  },
  water: {
    id: 'water',
    name: 'Spring Flask',
    category: 'consumable',
    description: 'Pure mountain and waterfall spring water. Restores Thirst and Stamina.',
    usable: true,
    color: '#52b6e8',
    effects: { thirst: 42, stamina: 25 },
  },
  torch: {
    id: 'torch',
    name: 'Explorer Torch',
    category: 'tool',
    description: 'Lights dark temple halls and crystal tunnels for 90 seconds.',
    usable: true,
    color: '#f59e0b',
  },
  healing_potion: {
    id: 'healing_potion',
    name: 'Elixir of Renewal',
    category: 'consumable',
    description: 'Concentrated herbal tonic that rapidly restores 55 Health.',
    usable: true,
    color: '#ef4444',
    effects: { health: 55, stamina: 20 },
  },
  survival_kit: {
    id: 'survival_kit',
    name: 'Ranger Survival Kit',
    category: 'tool',
    description: 'Precision compass, grappling spike, and canteen filter. Permanently boosts stamina efficiency.',
    usable: true,
    color: '#84cc16',
  },
  treasure_key: {
    id: 'treasure_key',
    name: 'Kingdom Vault Key',
    category: 'relic',
    description: 'Ornate crystal-bronze key forged to unlock sealed treasure chambers.',
    usable: false,
    color: '#fbbf24',
  },
  ancient_map: {
    id: 'ancient_map',
    name: 'Map of Aethelgard',
    category: 'relic',
    description: 'Weathered parchment charting the forgotten kingdom beyond the four realms.',
    usable: false,
    color: '#e6c88a',
  },
  stone_moss: {
    id: 'stone_moss',
    name: 'Verdant Runestone',
    category: 'relic',
    description: 'One of three ancient stones humming with the life of the Mystery Forest.',
    usable: false,
    color: '#34d399',
  },
  stone_frost: {
    id: 'stone_frost',
    name: 'Glacial Runestone',
    category: 'relic',
    description: 'One of three ancient stones encased in eternal mountain rime.',
    usable: false,
    color: '#38bdf8',
  },
  stone_solar: {
    id: 'stone_solar',
    name: 'Solar Runestone',
    category: 'relic',
    description: 'One of three ancient stones forged in the Forgotten Kingdom’s sun sanctum.',
    usable: false,
    color: '#fbbf24',
  },
};

export const RECIPES: CraftingRecipe[] = [
  {
    id: 'craft_torch',
    outputId: 'torch',
    outputQty: 1,
    name: 'Explorer Torch',
    description: 'Ignites a warm flame to illuminate caves, storms, and nightfall.',
    ingredients: [
      { itemId: 'wood', quantity: 2 },
      { itemId: 'stone', quantity: 1 },
    ],
  },
  {
    id: 'craft_healing_potion',
    outputId: 'healing_potion',
    outputQty: 1,
    name: 'Elixir of Renewal',
    description: 'Restores 55 Health and 20 Stamina in the heat of combat.',
    ingredients: [
      { itemId: 'herb', quantity: 2 },
      { itemId: 'water', quantity: 1 },
    ],
  },
  {
    id: 'craft_survival_kit',
    outputId: 'survival_kit',
    outputQty: 1,
    name: 'Ranger Survival Kit',
    description: 'Permanently slows hunger & thirst drain and aids climbing.',
    ingredients: [
      { itemId: 'wood', quantity: 2 },
      { itemId: 'stone', quantity: 2 },
      { itemId: 'herb', quantity: 1 },
    ],
  },
  {
    id: 'craft_treasure_key',
    outputId: 'treasure_key',
    outputQty: 1,
    name: 'Kingdom Vault Key',
    description: 'Unlocks sealed ancient treasure vaults across the realms.',
    ingredients: [
      { itemId: 'ancient_key', quantity: 1 },
      { itemId: 'crystal', quantity: 2 },
    ],
  },
];

export const REALMS: Record<RealmId, RealmDef> = {
  forest: {
    id: 'forest',
    name: 'Mystery Forest',
    subtitle: 'Realm I · Overgrown Sanctuary',
    description: 'Towering ancient canopy, roaring waterfall, sunken stone ruins, and prowling Forest Guardians.',
    unlockRequirement: 'Unlocked at start',
    accentColor: '#34d399',
    spawnPos: [0, 0, 12],
    spawnYaw: Math.PI, // Facing north (-Z) toward the Ancient Map shrine & ruins
  },
  mountains: {
    id: 'mountains',
    name: 'Frozen Mountains',
    subtitle: 'Realm II · High Alpine Pass',
    description: 'Snow-swept cliffs, frozen lake, wooden gorge bridge, ice cavern, and fierce Mountain Beasts.',
    unlockRequirement: 'Complete Mission 3 (Three Ancient Stones)',
    accentColor: '#38bdf8',
    spawnPos: [0, 0, 26],
    spawnYaw: Math.PI,
  },
  temple: {
    id: 'temple',
    name: 'Ancient Temple',
    subtitle: 'Realm III · Sanctum of Trials',
    description: 'Monumental stone colonnades, ancient sentinel statues, rune-lock puzzle, and the Temple Protector.',
    unlockRequirement: 'Complete Mission 4 (The Frozen Pass)',
    accentColor: '#f59e0b',
    spawnPos: [0, 0, 28],
    spawnYaw: Math.PI,
  },
  cave: {
    id: 'cave',
    name: 'Crystal Cave',
    subtitle: 'Realm IV · Heart of the Kingdom',
    description: 'Bioluminescent crystal vaults, subterranean waterfall, rare shards, and the Forgotten Kingdom.',
    unlockRequirement: 'Complete Mission 5 (The Temple Guardian)',
    accentColor: '#a78bfa',
    spawnPos: [0, 0, 26],
    spawnYaw: Math.PI,
  },
};

export const MISSIONS: MissionDef[] = [
  {
    id: 'm1_discovery',
    number: 1,
    title: 'The Discovery',
    summary: 'Inspect the stone pedestal north of your landing trail to claim the Ancient Map.',
    objectiveLabel: 'Find the Ancient Map at the forest shrine',
    targetRealm: 'forest',
    requiredCount: 1,
    rewardText: '+1 Relic Fragment · Unlocks Forest Trail Clues',
  },
  {
    id: 'm2_lost_forest',
    number: 2,
    title: 'Lost in the Forest',
    summary: 'Follow the trail west past the river to locate the abandoned explorer camp.',
    objectiveLabel: 'Discover the abandoned camp in Mystery Forest',
    targetRealm: 'forest',
    requiredCount: 1,
    rewardText: '+2 Wild Rations · +1 Spring Flask · Energy Staff Unlocked',
  },
  {
    id: 'm3_three_stones',
    number: 3,
    title: 'Three Ancient Stones',
    summary: 'Seek out three scattered runestones hidden by the ruins, waterfall, and secret cave passage.',
    objectiveLabel: 'Collect the 3 Ancient Runestones',
    targetRealm: 'forest',
    requiredCount: 3,
    rewardText: 'Unlocks Realm II: Frozen Mountains',
    unlocksRealm: 'mountains',
  },
  {
    id: 'm4_frozen_pass',
    number: 4,
    title: 'The Frozen Pass',
    summary: 'Cross the wooden bridge in the Frozen Mountains, brave the storm, and defeat the Mountain Alpha.',
    objectiveLabel: 'Cross the pass and defeat the Mountain Beast Alpha',
    targetRealm: 'mountains',
    requiredCount: 1,
    rewardText: 'Unlocks Realm III: Ancient Temple · +2 Luminous Crystals',
    unlocksRealm: 'temple',
  },
  {
    id: 'm5_temple_guardian',
    number: 5,
    title: 'The Temple Guardian',
    summary: 'Enter the Ancient Temple courtyard and defeat the awakened Temple Protector.',
    objectiveLabel: 'Defeat the Ancient Temple Protector',
    targetRealm: 'temple',
    requiredCount: 1,
    rewardText: 'Unlocks Realm IV: Crystal Cave · +1 Relic Fragment',
    unlocksRealm: 'cave',
  },
  {
    id: 'm6_lost_treasure',
    number: 6,
    title: 'The Lost Treasure',
    summary: 'Activate the three ancient rune pedestals inside the Ancient Temple to open the sealed treasure chamber.',
    objectiveLabel: 'Activate the 3 Temple Rune Pedestals & claim the vault chest',
    targetRealm: 'temple',
    requiredCount: 4, // 3 rune pedestals + 1 vault treasure chest
    rewardText: '+1 Kingdom Vault Key · Royal Relic Awakening',
  },
  {
    id: 'm7_forgotten_kingdom',
    number: 7,
    title: 'The Forgotten Kingdom',
    summary: 'Descend into the Crystal Cave, conquer the Kingdom Warden, and awaken the Crown Altar.',
    objectiveLabel: 'Awaken the Forgotten Kingdom Altar in Crystal Cave',
    targetRealm: 'cave',
    requiredCount: 1,
    rewardText: 'Story Complete · Echoes of the Lost Kingdom',
  },
];

export function createInitialInventory(): InventorySlot[] {
  return [
    { itemId: 'food', quantity: 2 },
    { itemId: 'water', quantity: 2 },
    { itemId: 'herb', quantity: 1 },
    { itemId: 'wood', quantity: 2 },
  ];
}

export function createInitialSave(): SaveData {
  return {
    version: 1,
    savedAt: Date.now(),
    currentRealm: 'forest',
    unlockedRealms: ['forest'],
    playerPos: [0, 0, 12],
    playerYaw: Math.PI,
    health: 100,
    maxHealth: 100,
    stamina: 100,
    maxStamina: 100,
    hunger: 92,
    thirst: 92,
    equippedWeapon: 'blade',
    torchActive: false,
    torchTimer: 0,
    survivalKitEquipped: false,
    inventory: createInitialInventory(),
    activeMissionIndex: 0,
    completedMissions: [],
    missionProgress: {
      m1_discovery: 0,
      m2_lost_forest: 0,
      m3_three_stones: 0,
      m4_frozen_pass: 0,
      m5_temple_guardian: 0,
      m6_lost_treasure: 0,
      m7_forgotten_kingdom: 0,
    },
    collectedIds: [],
    defeatedBossIds: [],
    puzzleSolved: false,
    puzzleNodesLit: [],
    stats: {
      enemiesDefeated: 0,
      resourcesCollected: 0,
      treasuresOpened: 0,
      itemsCrafted: 0,
      distanceTraveled: 0,
      playTimeSeconds: 0,
    },
    timeOfDay: 0.34, // Crisp morning-noon golden sunlight
    gameCompleted: false,
  };
}

export function getItemCount(inventory: InventorySlot[], itemId: ItemId): number {
  return inventory.find((s) => s.itemId === itemId)?.quantity ?? 0;
}

export function addItemToInventory(
  inventory: InventorySlot[],
  itemId: ItemId,
  quantity: number
): InventorySlot[] {
  if (quantity <= 0) return inventory;
  const next = inventory.map((s) => ({ ...s }));
  const existing = next.find((s) => s.itemId === itemId);
  if (existing) {
    existing.quantity += quantity;
  } else {
    next.push({ itemId, quantity });
  }
  return next;
}

export function removeItemFromInventory(
  inventory: InventorySlot[],
  itemId: ItemId,
  quantity: number
): InventorySlot[] {
  if (quantity <= 0) return inventory;
  const next: InventorySlot[] = [];
  for (const slot of inventory) {
    if (slot.itemId === itemId) {
      const remaining = slot.quantity - quantity;
      if (remaining > 0) {
        next.push({ itemId: slot.itemId, quantity: remaining });
      }
    } else {
      next.push({ ...slot });
    }
  }
  return next;
}

export function canCraftRecipe(inventory: InventorySlot[], recipe: CraftingRecipe): boolean {
  return recipe.ingredients.every((ing) => getItemCount(inventory, ing.itemId) >= ing.quantity);
}

export function craftRecipe(
  inventory: InventorySlot[],
  recipe: CraftingRecipe
): { success: boolean; inventory: InventorySlot[] } {
  if (!canCraftRecipe(inventory, recipe)) {
    return { success: false, inventory };
  }
  let updated = inventory;
  for (const ing of recipe.ingredients) {
    updated = removeItemFromInventory(updated, ing.itemId, ing.quantity);
  }
  updated = addItemToInventory(updated, recipe.outputId, recipe.outputQty);
  return { success: true, inventory: updated };
}

export function useInventoryItem(
  save: SaveData,
  itemId: ItemId
): { used: boolean; save: SaveData; message: string } {
  const count = getItemCount(save.inventory, itemId);
  const def = ITEMS[itemId];
  if (count <= 0 || !def || !def.usable) {
    return { used: false, save, message: 'Item cannot be used.' };
  }

  let next = {
    ...save,
    inventory: removeItemFromInventory(save.inventory, itemId, 1),
  };

  if (itemId === 'torch') {
    next.torchActive = true;
    next.torchTimer = 90;
    return { used: true, save: next, message: 'Explorer Torch ignited (90s).' };
  }

  if (itemId === 'survival_kit') {
    next.survivalKitEquipped = true;
    next.maxStamina = 125;
    next.stamina = Math.min(125, next.stamina + 35);
    return { used: true, save: next, message: 'Ranger Survival Kit equipped (+Max Stamina).' };
  }

  if (def.effects) {
    if (def.effects.health) {
      next.health = Math.min(next.maxHealth, next.health + def.effects.health);
    }
    if (def.effects.stamina) {
      next.stamina = Math.min(next.maxStamina, next.stamina + def.effects.stamina);
    }
    if (def.effects.hunger) {
      next.hunger = Math.min(100, next.hunger + def.effects.hunger);
    }
    if (def.effects.thirst) {
      next.thirst = Math.min(100, next.thirst + def.effects.thirst);
    }
  }

  return { used: true, save: next, message: `Used ${def.name}.` };
}

export function stepSurvivalMeters(
  save: SaveData,
  dt: number,
  isSprinting: boolean
): SaveData {
  const kitMult = save.survivalKitEquipped ? 0.65 : 1.0;
  const sprintMult = isSprinting ? 1.55 : 1.0;

  const hunger = Math.max(0, save.hunger - dt * 0.28 * kitMult * sprintMult);
  const thirst = Math.max(0, save.thirst - dt * 0.36 * kitMult * sprintMult);

  let health = save.health;
  if (hunger <= 0 || thirst <= 0) {
    health = Math.max(0, health - dt * 1.4);
  } else if (hunger > 65 && thirst > 65 && health < save.maxHealth) {
    // Gentle passive recovery when well-fed & hydrated
    health = Math.min(save.maxHealth, health + dt * 0.6);
  }

  let torchActive = save.torchActive;
  let torchTimer = save.torchTimer;
  if (torchActive) {
    torchTimer = Math.max(0, torchTimer - dt);
    if (torchTimer <= 0) {
      torchActive = false;
    }
  }

  return {
    ...save,
    hunger,
    thirst,
    health,
    torchActive,
    torchTimer,
  };
}

export function advanceMissionProgress(
  save: SaveData,
  missionId: MissionId,
  increment = 1
): {
  save: SaveData;
  completedNow: boolean;
  unlockedRealm?: RealmId;
  mission: MissionDef;
} {
  const missionIdx = MISSIONS.findIndex((m) => m.id === missionId);
  const mission = MISSIONS[missionIdx];
  if (!mission || save.completedMissions.includes(missionId)) {
    return { save, completedNow: false, mission };
  }

  const prevCount = save.missionProgress[missionId] ?? 0;
  const nextCount = Math.min(mission.requiredCount, prevCount + increment);
  const nextProgress = {
    ...save.missionProgress,
    [missionId]: nextCount,
  };

  let completedMissions = [...save.completedMissions];
  let activeMissionIndex = save.activeMissionIndex;
  let unlockedRealms = [...save.unlockedRealms];
  let inventory = save.inventory;
  let completedNow = false;
  let unlockedRealm: RealmId | undefined;
  let gameCompleted = save.gameCompleted;

  if (nextCount >= mission.requiredCount) {
    completedNow = true;
    completedMissions.push(missionId);
    if (activeMissionIndex < MISSIONS.length - 1 && activeMissionIndex === missionIdx) {
      activeMissionIndex = missionIdx + 1;
    }
    if (mission.unlocksRealm && !unlockedRealms.includes(mission.unlocksRealm)) {
      unlockedRealms.push(mission.unlocksRealm);
      unlockedRealm = mission.unlocksRealm;
    }
    // Mission rewards
    if (missionId === 'm1_discovery') {
      inventory = addItemToInventory(inventory, 'ancient_key', 1);
    } else if (missionId === 'm2_lost_forest') {
      inventory = addItemToInventory(inventory, 'food', 2);
      inventory = addItemToInventory(inventory, 'water', 1);
    } else if (missionId === 'm4_frozen_pass') {
      inventory = addItemToInventory(inventory, 'crystal', 2);
    } else if (missionId === 'm5_temple_guardian') {
      inventory = addItemToInventory(inventory, 'ancient_key', 1);
    } else if (missionId === 'm6_lost_treasure') {
      inventory = addItemToInventory(inventory, 'treasure_key', 1);
    } else if (missionId === 'm7_forgotten_kingdom') {
      gameCompleted = true;
    }
  }

  return {
    save: {
      ...save,
      missionProgress: nextProgress,
      completedMissions,
      activeMissionIndex,
      unlockedRealms,
      inventory,
      gameCompleted,
    },
    completedNow,
    unlockedRealm,
    mission,
  };
}

export function serializeSave(save: SaveData): string {
  return JSON.stringify({ ...save, savedAt: Date.now() });
}

export function deserializeSave(raw: string | null): SaveData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (!parsed || typeof parsed !== 'object' || parsed.version !== 1) return null;
    const base = createInitialSave();
    return {
      ...base,
      ...parsed,
      missionProgress: { ...base.missionProgress, ...(parsed.missionProgress ?? {}) },
      stats: { ...base.stats, ...(parsed.stats ?? {}) },
      inventory: Array.isArray(parsed.inventory) ? parsed.inventory : base.inventory,
      unlockedRealms: Array.isArray(parsed.unlockedRealms) && parsed.unlockedRealms.length > 0
        ? parsed.unlockedRealms
        : base.unlockedRealms,
      completedMissions: Array.isArray(parsed.completedMissions) ? parsed.completedMissions : [],
      collectedIds: Array.isArray(parsed.collectedIds) ? parsed.collectedIds : [],
      defeatedBossIds: Array.isArray(parsed.defeatedBossIds) ? parsed.defeatedBossIds : [],
      puzzleNodesLit: Array.isArray(parsed.puzzleNodesLit) ? parsed.puzzleNodesLit : [],
    };
  } catch {
    return null;
  }
}
