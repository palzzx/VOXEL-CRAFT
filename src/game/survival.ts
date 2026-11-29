import { AnimalSpecies, BiomeType, ItemId, PlayerVitals, SeasonType } from '../types/game';
import { ITEM_META } from './constants';

export interface SurvivalTickInput {
  vitals: PlayerVitals;
  dt: number;
  sprinting: boolean;
  swimming: boolean;
  sitting: boolean;
  crouching: boolean;
  isNight: boolean;
  nearCampfire: boolean;
  inRain: boolean;
  season?: SeasonType;
  biome?: BiomeType;
}

export function createInitialVitals(): PlayerVitals {
  return {
    hp: 100,
    maxHp: 100,
    hunger: 100,
    maxHunger: 100,
    thirst: 100,
    maxThirst: 100,
    stamina: 100,
    maxStamina: 100,
    temperature: 65,
    poisonTimer: 0,
  };
}

export function stepSurvivalVitals(input: SurvivalTickInput): PlayerVitals {
  const v = { ...input.vitals };
  const dt = Math.min(Math.max(input.dt, 0), 0.1);

  // Hunger & Thirst slow realistic decay
  const hungerDrain = (input.sprinting ? 0.55 : 0.18) * (input.swimming ? 1.4 : 1.0);
  const thirstDrain = (input.sprinting ? 0.72 : 0.24) * (input.nearCampfire ? 1.15 : 1.0);
  v.hunger = Math.max(0, v.hunger - hungerDrain * dt);
  v.thirst = Math.max(0, v.thirst - thirstDrain * dt);

  // Stamina drain & fast recovery when sitting!
  if (input.sprinting && !input.sitting && !input.crouching) {
    v.stamina = Math.max(0, v.stamina - 16 * dt);
  } else if (input.swimming) {
    v.stamina = Math.max(0, v.stamina - 6 * dt);
  } else {
    const regenRate = input.sitting ? 26 : 11;
    v.stamina = Math.min(v.maxStamina, v.stamina + regenRate * dt);
  }

  // Body temperature: season + biome + night + rain + campfire
  let targetTemp = 62;
  if (input.season === 'winter') targetTemp -= 18;
  else if (input.season === 'summer') targetTemp += 12;
  else if (input.season === 'autumn') targetTemp -= 6;
  if (input.biome === 'tundra' || input.biome === 'taiga') targetTemp -= 14;
  else if (input.biome === 'desert' || input.biome === 'savanna') targetTemp += 12;
  else if (input.biome === 'ocean' || input.biome === 'river') targetTemp -= 4;
  if (input.isNight) targetTemp -= 44;
  if (input.inRain) targetTemp -= 18;
  if (input.swimming) targetTemp -= 16;
  if (input.nearCampfire) targetTemp += 55;
  targetTemp = Math.max(0, Math.min(100, targetTemp));
  v.temperature += (targetTemp - v.temperature) * Math.min(1, dt * 0.28);

  // Poison tick from eating raw meat
  if (v.poisonTimer > 0) {
    v.poisonTimer = Math.max(0, v.poisonTimer - dt);
    v.hp = Math.max(1, v.hp - 2.2 * dt);
  }

  // Cold / starvation / dehydration damage
  if (v.temperature < 15) {
    v.hp = Math.max(0, v.hp - 1.6 * dt);
  }
  if (v.hunger <= 0 || v.thirst <= 0) {
    v.hp = Math.max(0, v.hp - 1.4 * dt);
  } else if (v.hunger > 70 && v.thirst > 60 && v.temperature >= 25 && v.poisonTimer <= 0) {
    // Natural regeneration when well-fed & warm
    v.hp = Math.min(v.maxHp, v.hp + 1.1 * dt);
  }

  return v;
}

export function consumeFoodItem(
  vitals: PlayerVitals,
  item: ItemId,
  rng = Math.random
): { vitals: PlayerVitals; consumed: boolean; poisoned: boolean } {
  const meta = ITEM_META[item];
  if (!meta || (!meta.foodHunger && !meta.foodThirst && !meta.foodHp)) {
    return { vitals, consumed: false, poisoned: false };
  }

  const next = { ...vitals };
  if (meta.foodHunger) next.hunger = Math.min(next.maxHunger, next.hunger + meta.foodHunger);
  if (meta.foodThirst) next.thirst = Math.min(next.maxThirst, next.thirst + meta.foodThirst);
  if (meta.foodHp) next.hp = Math.min(next.maxHp, next.hp + meta.foodHp);

  let poisoned = false;
  if (meta.isRawMeat && meta.poisonChance && rng() < meta.poisonChance) {
    next.poisonTimer = 6;
    poisoned = true;
  }

  return { vitals: next, consumed: true, poisoned };
}

export function getAnimalDrops(species: AnimalSpecies): { item: ItemId; count: number }[] {
  switch (species) {
    case 'cow':
      return [
        { item: 'raw_beef', count: 2 },
        { item: 'leather', count: 1 },
      ];
    case 'pig':
      return [{ item: 'raw_pork', count: 2 }];
    case 'chicken':
      return [
        { item: 'raw_chicken', count: 1 },
        { item: 'feather', count: 2 },
      ];
    case 'sheep':
      return [
        { item: 'raw_mutton', count: 1 },
        { item: 'wool', count: 1 },
      ];
    case 'horse':
      return [{ item: 'leather', count: 2 }];
    case 'fish':
      return [{ item: 'raw_chicken', count: 1 }];
    default:
      return [];
  }
}

export function detect32BitArchitecture(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/armeabi-v7a|armv7l|armv7|android.*32|arm32/i.test(ua)) return true;
  // Also check WebGL / platform hints
  if (typeof navigator.platform === 'string' && /armv7|arm32/i.test(navigator.platform)) {
    return true;
  }
  return false;
}
