export enum BlockType {
  Air = 0,
  Grass = 1,
  Dirt = 2,
  Stone = 3,
  Cobblestone = 4,
  Sand = 5,
  Water = 6,
  OakLog = 7,
  OakLeaves = 8,
  OakPlanks = 9,
  CoalOre = 10,
  CopperOre = 11,
  IronOre = 12,
  GoldOre = 13,
  DiamondOre = 14,
  Bedrock = 15,
  CraftingTable = 16,
  Furnace = 17,
  Chest = 18,
  Torch = 19,
  Lantern = 20,
  Campfire = 21,
  Bed = 22,
  Farmland = 23,
  FarmlandWet = 24,
  Wheat0 = 25,
  Wheat1 = 26,
  Wheat2 = 27,
  Wheat3 = 28,
  Carrot0 = 29,
  Carrot1 = 30,
  Carrot2 = 31,
  Potato0 = 32,
  Potato1 = 33,
  Potato2 = 34,
  Beetroot0 = 35,
  Beetroot1 = 36,
  Beetroot2 = 37,
  BerryBush = 38,
  FlowerRed = 39,
  FlowerYellow = 40,
  TallGrass = 41,
  Mud = 42,
  BirchLog = 43,
  BirchLeaves = 44,
  SpruceLog = 45,
  SpruceLeaves = 46,
  AcaciaLog = 47,
  AcaciaLeaves = 48,
  Cactus = 49,
  Sandstone = 50,
  StoneBricks = 51,
  Bricks = 52,
  Glass = 53,
  GrassPath = 54,
  SnowBlock = 55,
  Ice = 56,
  Bookshelf = 57,
}

export type ItemId =
  | 'grass'
  | 'dirt'
  | 'stone'
  | 'cobblestone'
  | 'sand'
  | 'sandstone'
  | 'stone_bricks'
  | 'bricks'
  | 'glass'
  | 'snow_block'
  | 'ice'
  | 'bookshelf'
  | 'oak_log'
  | 'oak_leaves'
  | 'birch_log'
  | 'birch_leaves'
  | 'spruce_log'
  | 'spruce_leaves'
  | 'acacia_log'
  | 'acacia_leaves'
  | 'cactus'
  | 'oak_planks'
  | 'stick'
  | 'coal'
  | 'raw_copper'
  | 'raw_iron'
  | 'raw_gold'
  | 'copper_ingot'
  | 'iron_ingot'
  | 'gold_ingot'
  | 'iron_nugget'
  | 'diamond'
  | 'crafting_table'
  | 'furnace'
  | 'chest'
  | 'torch'
  | 'lantern'
  | 'campfire'
  | 'bed'
  | 'wooden_pickaxe'
  | 'stone_pickaxe'
  | 'iron_pickaxe'
  | 'gold_pickaxe'
  | 'diamond_pickaxe'
  | 'wooden_axe'
  | 'wooden_sword'
  | 'wooden_hoe'
  | 'stone_hoe'
  | 'wool'
  | 'leather'
  | 'feather'
  | 'raw_beef'
  | 'steak'
  | 'raw_pork'
  | 'cooked_pork'
  | 'raw_chicken'
  | 'cooked_chicken'
  | 'raw_mutton'
  | 'cooked_mutton'
  | 'egg'
  | 'apple'
  | 'sweet_berry'
  | 'wheat_seeds'
  | 'wheat'
  | 'bread'
  | 'carrot'
  | 'potato'
  | 'baked_potato'
  | 'beetroot_seeds'
  | 'beetroot'
  | 'water_bottle'
  | 'leather_helmet'
  | 'leather_chestplate'
  | 'leather_leggings'
  | 'leather_boots'
  | 'iron_helmet'
  | 'iron_chestplate'
  | 'iron_leggings'
  | 'iron_boots'
  | 'gold_helmet'
  | 'gold_chestplate'
  | 'gold_leggings'
  | 'gold_boots'
  | 'diamond_helmet'
  | 'diamond_chestplate'
  | 'diamond_leggings'
  | 'diamond_boots';

export type ArmorSlotKey = 'helmet' | 'chestplate' | 'leggings' | 'boots';
export type ArmorTier = 'leather' | 'iron' | 'gold' | 'diamond';

export type ToolCategory = 'none' | 'pickaxe' | 'axe' | 'sword' | 'hoe' | 'shovel';

export interface ItemMeta {
  id: ItemId;
  name: string;
  maxStack: number;
  placeBlock?: BlockType;
  toolCategory?: ToolCategory;
  toolTier?: number; // 1=wood, 2=stone, 3=iron, 4=gold, 5=diamond
  attackDamage?: number;
  foodHunger?: number;
  foodHp?: number;
  foodThirst?: number;
  isRawMeat?: boolean;
  poisonChance?: number;
  fuelTime?: number; // seconds
  isLightSource?: 'torch' | 'lantern';
  plantCrop?: 'wheat' | 'carrot' | 'potato' | 'beetroot';
  tameFood?: boolean;
  armorSlot?: ArmorSlotKey;
  armorTier?: ArmorTier;
  armorDefense?: number;
  creativeCategory?: 'blocks' | 'nature' | 'tools' | 'food' | 'armor';
}

export interface InventorySlot {
  item: ItemId | null;
  count: number;
}

export type EquippedArmor = Record<ArmorSlotKey, InventorySlot>;

export interface ShapedRecipe {
  id: string;
  name: string;
  pattern: (ItemId | null)[][]; // rows x cols (1..3)
  output: { item: ItemId; count: number };
  requiresTable: boolean;
  hint: string;
}

export interface SmeltingRecipe {
  input: ItemId;
  output: ItemId;
  duration: number;
  name: string;
}

export type GameState = 'title' | 'playing' | 'paused' | 'gameover';
export type GameMode = 'survival' | 'creative';
export type SeasonType = 'spring' | 'summer' | 'autumn' | 'winter';
export type BiomeType =
  | 'plains'
  | 'forest'
  | 'taiga'
  | 'desert'
  | 'savanna'
  | 'mountains'
  | 'swamp'
  | 'tundra'
  | 'river'
  | 'ocean';

export interface WorldConfig {
  name: string;
  seed: number;
  gameMode: GameMode;
  cheatsEnabled: boolean;
  initialSeason: SeasonType;
}

export interface ChatMessage {
  id: number;
  sender: string;
  text: string;
  kind: 'chat' | 'system' | 'error';
}

export type GraphicsQuality = 'low' | 'medium' | 'ultra';
export type RenderDistance = 2 | 4 | 8 | 12;
export type CameraPOV = 'first' | 'third';
export type WeatherType = 'clear' | 'rain' | 'storm';

export type HairStyle = 'short' | 'long' | 'mohawk';
export type OutfitStyle = 'tshirt' | 'hoodie' | 'armor';
export type GenderType = 'male' | 'female';
export type SkinPresetId = 'pixelcraft' | 'steve' | 'alex' | 'custom';

export interface SkinConfig {
  presetId?: SkinPresetId;
  customSkinDataUrl?: string | null;
  gender: GenderType;
  skinColor: string;
  hairColor: string;
  hairStyle: HairStyle;
  eyeColor: string;
  outfitStyle: OutfitStyle;
  shirtColor: string;
  pantsColor: string;
  shoesColor: string;
}

export type AnimalSpecies =
  | 'cow'
  | 'sheep'
  | 'chicken'
  | 'pig'
  | 'horse'
  | 'cat'
  | 'dog'
  | 'fish'
  | 'bird'
  | 'butterfly'
  | 'bee';

export interface PlayerVitals {
  hp: number;
  maxHp: number;
  hunger: number;
  maxHunger: number;
  thirst: number;
  maxThirst: number;
  stamina: number;
  maxStamina: number;
  temperature: number; // 0 (freezing) to 100 (warm/cozy), 50 comfortable
  poisonTimer: number;
}

export interface FurnaceState {
  key: string;
  input: InventorySlot;
  fuel: InventorySlot;
  output: InventorySlot;
  burnProgress: number; // 0..1 remaining fuel
  burnMax: number;
  smeltProgress: number; // 0..1
}

export interface CampfireState {
  key: string;
  slots: { input: ItemId | null; progress: number; done: ItemId | null }[];
}

export interface ChestState {
  key: string;
  slots: InventorySlot[]; // 27 slots
}

export type TouchControlId =
  | 'joystick'
  | 'jump'
  | 'sprint'
  | 'crouch'
  | 'sit'
  | 'swap'
  | 'pov'
  | 'craft'
  | 'skin'
  | 'attack'
  | 'offhand';

export interface TouchButtonConfig {
  id: TouchControlId;
  label: string;
  xPct: number; // 0..100 from left
  yPct: number; // 0..100 from top
  scale: number; // 0.6..1.6
  opacity: number; // 0.2..1.0
}

export interface LayoutProfile {
  name: string;
  controls: Record<TouchControlId, TouchButtonConfig>;
}

export interface GameSettings {
  quality: GraphicsQuality;
  renderDistance: RenderDistance;
  is32BitMode: boolean;
  autoDetected32Bit: boolean;
  showTouchControls: boolean;
  muted: boolean;
  volume: number;
  fov: number;
}

export interface HudSnapshot {
  vitals: PlayerVitals;
  pov: CameraPOV;
  gameMode: GameMode;
  cheatsEnabled: boolean;
  worldName: string;
  seed: number;
  isFlying: boolean;
  season: SeasonType;
  biome: BiomeType;
  crouching: boolean;
  sitting: boolean;
  swimming: boolean;
  dayTime: number; // 0..1 (0.25 sunrise, 0.5 noon, 0.75 sunset, 0 midnight)
  dayCount: number;
  weather: WeatherType;
  hotbarIndex: number;
  inventory: InventorySlot[]; // 36 slots (0..8 hotbar, 9..35 bag)
  offhand: InventorySlot;
  armor: EquippedArmor;
  targetBlockName: string | null;
  targetAnimalName: string | null;
  breakProgress: number;
  activePrompt: string | null;
  loadedChunks: number;
  fps: number;
  coords: { x: number; y: number; z: number };
}
