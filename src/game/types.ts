export type RealmId = 'forest' | 'mountains' | 'temple' | 'cave';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type ActiveModal = 'none' | 'inventory' | 'map' | 'missions' | 'settings';

export type WeaponType = 'blade' | 'energy_staff';

export type EnemyType = 'forest_guardian' | 'mountain_beast' | 'temple_protector';

export type EnemyAIState = 'patrol' | 'chase' | 'windup' | 'attack' | 'recover' | 'ko';

export type WeatherType = 'clear' | 'rain' | 'storm' | 'snow' | 'spores';

export type ItemId =
  | 'wood'
  | 'stone'
  | 'herb'
  | 'crystal'
  | 'ancient_key'
  | 'food'
  | 'water'
  | 'torch'
  | 'healing_potion'
  | 'survival_kit'
  | 'treasure_key'
  | 'ancient_map'
  | 'stone_moss'
  | 'stone_frost'
  | 'stone_solar';

export interface ItemDef {
  id: ItemId;
  name: string;
  category: 'resource' | 'consumable' | 'tool' | 'relic';
  description: string;
  usable: boolean;
  color: string;
  effects?: {
    health?: number;
    stamina?: number;
    hunger?: number;
    thirst?: number;
  };
}

export interface InventorySlot {
  itemId: ItemId;
  quantity: number;
}

export interface CraftingRecipe {
  id: string;
  outputId: ItemId;
  outputQty: number;
  name: string;
  description: string;
  ingredients: { itemId: ItemId; quantity: number }[];
}

export type MissionId =
  | 'm1_discovery'
  | 'm2_lost_forest'
  | 'm3_three_stones'
  | 'm4_frozen_pass'
  | 'm5_temple_guardian'
  | 'm6_lost_treasure'
  | 'm7_forgotten_kingdom';

export interface MissionDef {
  id: MissionId;
  number: number;
  title: string;
  summary: string;
  objectiveLabel: string;
  targetRealm: RealmId;
  requiredCount: number;
  rewardText: string;
  unlocksRealm?: RealmId;
}

export interface RealmDef {
  id: RealmId;
  name: string;
  subtitle: string;
  description: string;
  unlockRequirement: string;
  accentColor: string;
  spawnPos: [number, number, number];
  spawnYaw: number;
}

export interface WorldLandmark {
  id: string;
  name: string;
  realm: RealmId;
  x: number;
  z: number;
  kind: 'shrine' | 'camp' | 'ruins' | 'waterfall' | 'bridge' | 'temple' | 'treasure' | 'portal' | 'puzzle' | 'boss' | 'stone';
}

export interface InteractableState {
  id: string;
  kind:
    | 'pickup'
    | 'ancient_map'
    | 'camp_journal'
    | 'ancient_stone'
    | 'treasure_chest'
    | 'puzzle_pedestal'
    | 'realm_portal'
    | 'kingdom_altar'
    | 'water_source';
  realm: RealmId;
  label: string;
  x: number;
  y: number;
  z: number;
  itemId?: ItemId;
  quantity?: number;
  stoneId?: 'stone_moss' | 'stone_frost' | 'stone_solar';
  targetRealm?: RealmId;
  requiresKey?: boolean;
  puzzleIndex?: number;
  collected: boolean;
}

export interface EnemySimData {
  id: string;
  type: EnemyType;
  name: string;
  realm: RealmId;
  isBoss: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  homeX: number;
  homeZ: number;
  patrolAngle: number;
  hp: number;
  maxHp: number;
  aiState: EnemyAIState;
  stateTimer: number;
  hitFlashTimer: number;
  attackCooldown: number;
  hasDealtHit: boolean;
  chargeDirX: number;
  chargeDirZ: number;
  detectRadius: number;
  attackRange: number;
  moveSpeed: number;
  damage: number;
  rewardItem?: ItemId;
}

export interface PlayerStats {
  enemiesDefeated: number;
  resourcesCollected: number;
  treasuresOpened: number;
  itemsCrafted: number;
  distanceTraveled: number;
  playTimeSeconds: number;
}

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  masterVolume: number;
  ambientVolume: number;
  sfxVolume: number;
  muted: boolean;
  cameraDistance: number;
  showTouchControls: 'auto' | 'on' | 'off';
}

export interface SaveData {
  version: number;
  savedAt: number;
  currentRealm: RealmId;
  unlockedRealms: RealmId[];
  playerPos: [number, number, number];
  playerYaw: number;
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  hunger: number;
  thirst: number;
  equippedWeapon: WeaponType;
  torchActive: boolean;
  torchTimer: number;
  survivalKitEquipped: boolean;
  inventory: InventorySlot[];
  activeMissionIndex: number;
  completedMissions: MissionId[];
  missionProgress: Record<MissionId, number>;
  collectedIds: string[];
  defeatedBossIds: string[];
  puzzleSolved: boolean;
  puzzleNodesLit: number[];
  stats: PlayerStats;
  timeOfDay: number; // 0..1
  gameCompleted: boolean;
}

export interface MinimapBlip {
  x: number;
  z: number;
  kind: 'enemy' | 'boss' | 'interactable' | 'portal' | 'treasure';
  label?: string;
}

export interface HUDState {
  screenState: GameScreenState;
  activeModal: ActiveModal;
  realm: RealmId;
  unlockedRealms: RealmId[];
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  hunger: number;
  thirst: number;
  equippedWeapon: WeaponType;
  energyUnlocked: boolean;
  torchActive: boolean;
  isSwimming: boolean;
  isClimbing: boolean;
  isCrouching: boolean;
  isBlocking: boolean;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  timeOfDay: number;
  weather: WeatherType;
  activeMission: MissionDef;
  activeMissionProgress: number;
  completedMissions: MissionId[];
  inventory: InventorySlot[];
  nearbyPrompt: {
    id: string;
    label: string;
    actionText: string;
  } | null;
  lockedNotice: string | null;
  bannerNotification: {
    title: string;
    subtitle: string;
    kind: 'mission' | 'discovery' | 'realm' | 'warning';
  } | null;
  targetEnemy: {
    name: string;
    hp: number;
    maxHp: number;
    isBoss: boolean;
  } | null;
  minimapBlips: MinimapBlip[];
  stats: PlayerStats;
  outcome: 'victory' | 'defeat' | null;
  puzzleNodesLit: number[];
  puzzleSolved: boolean;
  gameCompleted: boolean;
}
