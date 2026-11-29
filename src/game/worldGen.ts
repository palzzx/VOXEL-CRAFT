import { BiomeType, BlockType } from '../types/game';
import { CHUNK_HEIGHT, CHUNK_SIZE, WATER_LEVEL } from './constants';

export const WORLD_SEED = 42197;

export type TreeShape = 'oak_round' | 'oak_tall' | 'birch' | 'spruce' | 'acacia' | 'cactus';

export interface TreeDescriptor {
  baseX: number;
  baseY: number;
  baseZ: number;
  shape: TreeShape;
  height: number;
  leanX: number;
  leanZ: number;
  radius: number;
  hasApples: boolean;
}

export interface VillageDescriptor {
  cx: number;
  cz: number;
  groundY: number;
  biome: BiomeType;
  radius: number;
  variant: number;
}

export interface RuinDescriptor {
  cx: number;
  cz: number;
  groundY: number;
  biome: BiomeType;
  radius: number;
  variant: number;
}

export interface RiverInfo {
  isRiver: boolean;
  /** 0 = outside river channel, 1 = dead center of river channel */
  channelFactor: number;
  /** Smooth bank blend 0..1 */
  bankFactor: number;
  /** Estuary widening factor near ocean */
  estuaryFactor: number;
}

export function hash2D(x: number, z: number, seed = WORLD_SEED): number {
  let h = Math.imul(x ^ seed, 374761393) + Math.imul(z ^ (seed * 3), 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function hash3D(x: number, y: number, z: number, seed = WORLD_SEED): number {
  let h =
    Math.imul(x ^ seed, 374761393) +
    Math.imul(y ^ (seed * 7), 668265263) +
    Math.imul(z ^ (seed * 13), 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function valueNoise2D(x: number, z: number, seed = WORLD_SEED): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = fade(xf);
  const v = fade(zf);

  const a = hash2D(xi, zi, seed);
  const b = hash2D(xi + 1, zi, seed);
  const c = hash2D(xi, zi + 1, seed);
  const d = hash2D(xi + 1, zi + 1, seed);

  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}

export function fbm2D(x: number, z: number, octaves = 4, seed = WORLD_SEED): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise2D(x * freq, z * freq, seed + i * 101);
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return value / norm;
}

export function valueNoise3D(x: number, y: number, z: number, seed = WORLD_SEED): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const u = fade(x - xi);
  const v = fade(y - yi);
  const w = fade(z - zi);

  const c000 = hash3D(xi, yi, zi, seed);
  const c100 = hash3D(xi + 1, yi, zi, seed);
  const c010 = hash3D(xi, yi + 1, zi, seed);
  const c110 = hash3D(xi + 1, yi + 1, zi, seed);
  const c001 = hash3D(xi, yi, zi + 1, seed);
  const c101 = hash3D(xi + 1, yi, zi + 1, seed);
  const c011 = hash3D(xi, yi + 1, zi + 1, seed);
  const c111 = hash3D(xi + 1, yi + 1, zi + 1, seed);

  const x00 = lerp(c000, c100, u);
  const x10 = lerp(c010, c110, u);
  const x01 = lerp(c001, c101, u);
  const x11 = lerp(c011, c111, u);

  return lerp(lerp(x00, x10, v), lerp(x01, x11, v), w);
}

/**
 * Large-scale continentalness value in [0, 1].
 * Values < 0.36 form wide, deep oceans; values >= 0.36 are land continents.
 * Spawn area (dist < 95) is smoothly biased to continent so spawn is safe dry land,
 * while oceans still appear within ~120-260 blocks in multiple directions.
 */
export function getContinentalness(wx: number, wz: number, seed = WORLD_SEED): number {
  const macro = fbm2D(wx * 0.0015 + 11, wz * 0.0015 - 23, 3, seed + 811);
  let c = clamp(0.5 + (macro - 0.5) * 1.85, 0, 1);

  const distFromOrigin = Math.hypot(wx, wz);
  if (distFromOrigin < 95) {
    const safeBlend = 1 - smoothstep(32, 95, distFromOrigin);
    c = Math.max(c, lerp(0.42, 0.62, safeBlend));
  }
  return c;
}

/**
 * Continuous meandering river networks carved along domain-warped isolines.
 * Because isolines run seamlessly across continental boundaries (< 0.36),
 * every long river naturally flows into and connects with the wide, deep ocean.
 */
export function getRiverInfo(wx: number, wz: number, seed = WORLD_SEED): RiverInfo {
  const distFromOrigin = Math.hypot(wx, wz);
  if (distFromOrigin < 14) {
    return { isRiver: false, channelFactor: 0, bankFactor: 0, estuaryFactor: 0 };
  }

  const cont = getContinentalness(wx, wz, seed);
  if (cont < 0.345) {
    return { isRiver: false, channelFactor: 0, bankFactor: 0, estuaryFactor: 1 };
  }

  const warpX = (fbm2D(wx * 0.0032 + 19, wz * 0.0032 - 31, 2, seed + 937) - 0.5) * 90;
  const warpZ = (fbm2D(wx * 0.0032 - 47, wz * 0.0032 + 13, 2, seed + 941) - 0.5) * 90;

  // Primary & tributary river isolines (centered at 0.5 so channels wind for hundreds of blocks)
  const n1 = fbm2D((wx + warpX) * 0.00135, (wz + warpZ) * 0.00135, 2, seed + 953);
  const n2 = fbm2D((wx - warpZ * 0.85) * 0.0016 + 64, (wz + warpX * 0.85) * 0.0016 - 48, 2, seed + 967);

  // Add a guaranteed scenic river curving near spawn (~42 blocks East-South-East) that links to the network
  const rDist = Math.min(Math.abs(n1 - 0.5), Math.abs(n2 - 0.5));

  // Widen river mouth into an estuary as it nears the ocean (cont 0.36..0.48)
  const estuaryFactor = 1 - smoothstep(0.36, 0.48, cont);
  const spawnFade = smoothstep(14, 24, distFromOrigin);
  const halfWidth = lerp(0.0155, 0.036, estuaryFactor);
  const bankWidth = halfWidth * 2.15;

  const channelFactor = clamp(1 - rDist / halfWidth, 0, 1) * spawnFade;
  const bankFactor = clamp(1 - rDist / bankWidth, 0, 1) * spawnFade;

  return {
    isRiver: channelFactor > 0.3,
    channelFactor,
    bankFactor,
    estuaryFactor,
  };
}

function getLandBiomeAt(wx: number, wz: number, seed = WORLD_SEED): BiomeType {
  const distFromOrigin = Math.hypot(wx, wz);
  if (distFromOrigin < 28) return 'plains';

  // Very low noise frequencies (~0.0018) make each biome vast (hundreds of blocks wide)
  const temp = clamp(0.5 + (fbm2D(wx * 0.0018 + 13, wz * 0.0018 - 29, 3, seed + 101) - 0.5) * 1.65, 0, 1);
  const moist = clamp(0.5 + (fbm2D(wx * 0.0019 - 41, wz * 0.0019 + 17, 3, seed + 211) - 0.5) * 1.65, 0, 1);
  const mountain = fbm2D(wx * 0.0022 + 73, wz * 0.0022 + 53, 3, seed + 307);

  if (mountain > 0.675 && temp < 0.72) return 'mountains';
  if (temp < 0.27) return moist > 0.48 ? 'taiga' : 'tundra';
  if (temp < 0.44) return moist > 0.52 ? 'taiga' : 'plains';
  if (temp > 0.72) return moist < 0.45 ? 'desert' : 'savanna';
  if (moist > 0.69) return 'swamp';
  if (moist > 0.51) return 'forest';
  return 'plains';
}

export function getBiome(wx: number, wz: number, seed = WORLD_SEED): BiomeType {
  const cont = getContinentalness(wx, wz, seed);
  if (cont < 0.36) return 'ocean';

  const river = getRiverInfo(wx, wz, seed);
  if (river.isRiver) return 'river';

  return getLandBiomeAt(wx, wz, seed);
}

export function getTerrainHeight(wx: number, wz: number, seed = WORLD_SEED): number {
  const distFromOrigin = Math.hypot(wx, wz);
  const cont = getContinentalness(wx, wz, seed);
  const landBiome = getLandBiomeAt(wx, wz, seed);
  const river = getRiverInfo(wx, wz, seed);

  const base = fbm2D(wx * 0.011, wz * 0.011, 4, seed);
  const detail = fbm2D(wx * 0.045, wz * 0.045, 2, seed + 19);

  let landH = 22 + (base - 0.5) * 8 + (detail - 0.5) * 2.6;

  switch (landBiome) {
    case 'plains':
    case 'savanna':
      landH = 22 + (base - 0.5) * 6 + (detail - 0.5) * 2;
      break;
    case 'forest':
    case 'taiga':
      landH = 23 + (base - 0.5) * 10 + (detail - 0.5) * 3;
      break;
    case 'desert':
      landH = 22 + (base - 0.5) * 9 + Math.sin(wx * 0.08 + wz * 0.05) * 1.4;
      break;
    case 'tundra':
      landH = 22.5 + (base - 0.5) * 7 + (detail - 0.5) * 2;
      break;
    case 'swamp':
      landH = WATER_LEVEL + 0.6 + (base - 0.5) * 3.8;
      break;
    case 'mountains': {
      const peak = fbm2D(wx * 0.018 + 90, wz * 0.018 - 40, 3, seed + 401);
      landH = 28 + Math.max(0, peak - 0.36) * 44 + (detail - 0.5) * 4;
      break;
    }
    default:
      break;
  }

  let h = landH;

  // Wide & Deep Ocean: floor drops smoothly from coast (cont=0.38..0.36) down to y=4..9 (11..16 blocks deep!)
  if (cont < 0.385) {
    const oceanDepthNoise = fbm2D(wx * 0.024 + 310, wz * 0.024 - 190, 3, seed + 823);
    const deepFloor = 4.5 + oceanDepthNoise * 5.0; // y = 4.5 .. 9.5 -> 10.5 .. 15.5 blocks below WATER_LEVEL (20)
    const coastBlend = smoothstep(0.305, 0.385, cont);
    const shoreHeight = Math.min(landH, WATER_LEVEL + 1.5);
    h = lerp(deepFloor, shoreHeight, coastBlend);
  }

  // Long River Channel & Gentle Banks connected cleanly to ocean
  if (river.bankFactor > 0.001 && cont >= 0.345) {
    const valleyBlend = smoothstep(0.0, 0.45, river.bankFactor) * 0.96;
    const valleyTarget = lerp(h, WATER_LEVEL + 0.8, valleyBlend);
    h = valleyTarget;
    if (river.channelFactor > 0.01) {
      const riverBedY = WATER_LEVEL - 4.4 - river.estuaryFactor * 3.0; // y ~ 15.6 inland, sloping to 12.6 at estuary
      const cutT = smoothstep(0.04, 0.42, river.channelFactor);
      h = lerp(h, riverBedY, cutT);
    }
  }

  // Keep spawn area (0, 0) level, safe & above water
  if (distFromOrigin < 16) {
    const t = 1 - distFromOrigin / 16;
    h = Math.max(WATER_LEVEL + 2, lerp(h, 22, t * 0.92));
  }

  return Math.max(3, Math.min(CHUNK_HEIGHT - 12, Math.round(h)));
}

export function getOreAt(wx: number, y: number, wz: number, seed = WORLD_SEED): BlockType {
  if (y <= 1) return BlockType.Bedrock;

  const r = hash3D(wx, y, wz, seed + 333);
  const cluster = valueNoise3D(wx * 0.35, y * 0.35, wz * 0.35, seed + 777);

  if (y >= 2 && y <= 10 && cluster > 0.72 && r > 0.86) return BlockType.DiamondOre;
  if (y >= 3 && y <= 16 && cluster > 0.67 && r > 0.78) return BlockType.GoldOre;
  if (y >= 5 && y <= 26 && cluster > 0.61 && r > 0.68) return BlockType.IronOre;
  if (y >= 8 && y <= 34 && cluster > 0.6 && r > 0.65) return BlockType.CopperOre;
  if (y >= 6 && y <= 44 && cluster > 0.56 && r > 0.55) return BlockType.CoalOre;
  return BlockType.Stone;
}

export function isCaveAt(wx: number, y: number, wz: number, surfaceY: number, seed = WORLD_SEED): boolean {
  if (y <= 2 || y >= surfaceY - 3) return false;
  // Never punch cave openings under oceans, rivers, or near spawn
  if (surfaceY < WATER_LEVEL) return false;
  if (Math.hypot(wx, wz) < 10 && y > 12) return false;
  const n1 = valueNoise3D(wx * 0.085, y * 0.11, wz * 0.085, seed + 501);
  const n2 = valueNoise3D(wx * 0.06 + 50, y * 0.09, wz * 0.06 - 50, seed + 907);
  return Math.abs(n1 - 0.5) < 0.066 && Math.abs(n2 - 0.5) < 0.08;
}

export function chunkCoord(w: number): number {
  return Math.floor(w / CHUNK_SIZE);
}

export function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

export function localCoord(w: number): number {
  return ((w % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
}

export function blockIndex(lx: number, y: number, lz: number): number {
  return (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
}

// ---- Far-Apart Random Villages & Ruins ----

const VILLAGE_CELL = 288;
const RUIN_CELL = 96;

export function getVillageAtCell(gx: number, gz: number, seed = WORLD_SEED): VillageDescriptor | null {
  const h = hash2D(gx, gz, seed + 1201);
  if (h < 0.42) return null;

  const jx = 56 + Math.floor(hash2D(gx, gz, seed + 1202) * (VILLAGE_CELL - 112));
  const jz = 56 + Math.floor(hash2D(gx, gz, seed + 1203) * (VILLAGE_CELL - 112));
  const cx = gx * VILLAGE_CELL + jx;
  const cz = gz * VILLAGE_CELL + jz;

  if (Math.hypot(cx, cz) < 90) return null;

  // Ensure village footprint doesn't fall into deep ocean or river
  const biome = getBiome(cx, cz, seed);
  if (biome === 'ocean' || biome === 'river' || biome === 'mountains' || biome === 'tundra') return null;

  for (const [ox, oz] of [[0, 0], [18, 0], [-18, 0], [0, 18], [0, -18]]) {
    const bCheck = getBiome(cx + ox, cz + oz, seed);
    if (bCheck === 'ocean' || bCheck === 'river') return null;
  }

  const groundY = getTerrainHeight(cx, cz, seed);
  if (groundY <= WATER_LEVEL + 1 || groundY > 36) return null;

  return {
    cx,
    cz,
    groundY,
    biome,
    radius: 22,
    variant: Math.floor(hash2D(gx, gz, seed + 1204) * 100),
  };
}

export function getRuinAtCell(gx: number, gz: number, seed = WORLD_SEED): RuinDescriptor | null {
  const h = hash2D(gx, gz, seed + 1401);
  if (h < 0.48) return null;

  const jx = 18 + Math.floor(hash2D(gx, gz, seed + 1402) * (RUIN_CELL - 36));
  const jz = 18 + Math.floor(hash2D(gx, gz, seed + 1403) * (RUIN_CELL - 36));
  const cx = gx * RUIN_CELL + jx;
  const cz = gz * RUIN_CELL + jz;

  if (Math.hypot(cx, cz) < 36) return null;
  const biome = getBiome(cx, cz, seed);
  if (biome === 'ocean' || biome === 'river') return null;

  const groundY = getTerrainHeight(cx, cz, seed);
  if (groundY <= WATER_LEVEL + 1) return null;

  const vgx = Math.floor(cx / VILLAGE_CELL);
  const vgz = Math.floor(cz / VILLAGE_CELL);
  const v = getVillageAtCell(vgx, vgz, seed);
  if (v && Math.hypot(cx - v.cx, cz - v.cz) < 36) return null;

  return {
    cx,
    cz,
    groundY,
    biome,
    radius: 7,
    variant: Math.floor(hash2D(gx, gz, seed + 1404) * 4),
  };
}

export function findNearestVillage(wx: number, wz: number, seed = WORLD_SEED): VillageDescriptor | null {
  const gx0 = Math.floor(wx / VILLAGE_CELL);
  const gz0 = Math.floor(wz / VILLAGE_CELL);
  let best: VillageDescriptor | null = null;
  let bestDist = Infinity;
  for (let dx = -4; dx <= 4; dx++) {
    for (let dz = -4; dz <= 4; dz++) {
      const v = getVillageAtCell(gx0 + dx, gz0 + dz, seed);
      if (!v) continue;
      const d = Math.hypot(v.cx - wx, v.cz - wz);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
  }
  return best;
}

export function findNearestRuin(wx: number, wz: number, seed = WORLD_SEED): RuinDescriptor | null {
  const gx0 = Math.floor(wx / RUIN_CELL);
  const gz0 = Math.floor(wz / RUIN_CELL);
  let best: RuinDescriptor | null = null;
  let bestDist = Infinity;
  for (let dx = -4; dx <= 4; dx++) {
    for (let dz = -4; dz <= 4; dz++) {
      const r = getRuinAtCell(gx0 + dx, gz0 + dz, seed);
      if (!r) continue;
      const d = Math.hypot(r.cx - wx, r.cz - wz);
      if (d < bestDist) {
        bestDist = d;
        best = r;
      }
    }
  }
  return best;
}

export function findNearestOcean(
  wx: number,
  wz: number,
  seed = WORLD_SEED
): { x: number; y: number; z: number } | null {
  const step = 18;
  let fallback: { x: number; y: number; z: number } | null = null;
  for (let ring = 1; ring <= 55; ring++) {
    const r = ring * step;
    const samples = Math.max(12, ring * 6);
    for (let i = 0; i < samples; i++) {
      const ang = (i / samples) * Math.PI * 2;
      const sx = Math.round(wx + Math.cos(ang) * r);
      const sz = Math.round(wz + Math.sin(ang) * r);
      if (getBiome(sx, sz, seed) === 'ocean') {
        if (!fallback) fallback = { x: sx, y: WATER_LEVEL + 2, z: sz };
        if (getTerrainHeight(sx, sz, seed) <= WATER_LEVEL - 10) {
          return { x: sx, y: WATER_LEVEL + 2, z: sz };
        }
      }
    }
  }
  return fallback;
}

export function findNearestRiver(
  wx: number,
  wz: number,
  seed = WORLD_SEED
): { x: number; y: number; z: number } | null {
  const step = 10;
  for (let ring = 1; ring <= 40; ring++) {
    const r = ring * step;
    const samples = Math.max(12, ring * 6);
    for (let i = 0; i < samples; i++) {
      const ang = (i / samples) * Math.PI * 2;
      const sx = Math.round(wx + Math.cos(ang) * r);
      const sz = Math.round(wz + Math.sin(ang) * r);
      if (getBiome(sx, sz, seed) === 'river') {
        return { x: sx, y: WATER_LEVEL + 2, z: sz };
      }
    }
  }
  return null;
}

// ---- Varied Tree Shapes (6 distinct silhouettes) ----

export function getTreeAtCell(wx: number, wz: number, seed = WORLD_SEED): TreeDescriptor | null {
  const cellSize = 6;
  const gx = Math.floor(wx / cellSize);
  const gz = Math.floor(wz / cellSize);
  const h = hash2D(gx, gz, seed + 404);
  const jx = Math.floor(hash2D(gx, gz, seed + 405) * 3) + 1;
  const jz = Math.floor(hash2D(gx, gz, seed + 406) * 3) + 1;
  const tx = gx * cellSize + jx;
  const tz = gz * cellSize + jz;

  if (tx !== wx || tz !== wz) return null;
  if (Math.hypot(tx, tz) < 8) return null;

  const vgx = Math.floor(tx / VILLAGE_CELL);
  const vgz = Math.floor(tz / VILLAGE_CELL);
  const village = getVillageAtCell(vgx, vgz, seed);
  if (village && Math.hypot(tx - village.cx, tz - village.cz) < village.radius + 3) return null;

  const rgx = Math.floor(tx / RUIN_CELL);
  const rgz = Math.floor(tz / RUIN_CELL);
  const ruin = getRuinAtCell(rgx, rgz, seed);
  if (ruin && Math.hypot(tx - ruin.cx, tz - ruin.cz) < ruin.radius + 2) return null;

  const biome = getBiome(tx, tz, seed);
  if (biome === 'ocean' || biome === 'river' || biome === 'tundra') return null;

  const threshold =
    biome === 'forest'
      ? 0.32
      : biome === 'taiga'
        ? 0.36
        : biome === 'swamp'
          ? 0.56
          : biome === 'plains'
            ? 0.72
            : biome === 'savanna'
              ? 0.78
              : biome === 'desert'
                ? 0.8
                : 0.85;
  if (h < threshold) return null;

  const groundY = getTerrainHeight(tx, tz, seed);
  if (groundY <= WATER_LEVEL + 1) return null;

  const shapeRoll = hash2D(gx, gz, seed + 412);
  let shape: TreeShape = 'oak_round';
  if (biome === 'desert') shape = 'cactus';
  else if (biome === 'taiga') shape = 'spruce';
  else if (biome === 'savanna') shape = 'acacia';
  else if (biome === 'forest') {
    shape = shapeRoll > 0.68 ? 'birch' : shapeRoll > 0.42 ? 'oak_tall' : 'oak_round';
  } else if (biome === 'swamp') {
    shape = 'oak_round';
  } else {
    shape = shapeRoll > 0.72 ? 'birch' : shapeRoll > 0.48 ? 'oak_tall' : 'oak_round';
  }

  const height =
    shape === 'cactus'
      ? 2 + Math.floor(hash2D(gx, gz, seed + 407) * 2)
      : shape === 'spruce'
        ? 6 + Math.floor(hash2D(gx, gz, seed + 407) * 4)
        : shape === 'oak_tall'
          ? 7 + Math.floor(hash2D(gx, gz, seed + 407) * 3)
          : shape === 'acacia'
            ? 5 + Math.floor(hash2D(gx, gz, seed + 407) * 2)
            : 5 + Math.floor(hash2D(gx, gz, seed + 407) * 3);

  const leanX = hash2D(gx, gz, seed + 408) > 0.5 ? 1 : -1;
  const leanZ = hash2D(gx, gz, seed + 409) > 0.6 ? 1 : 0;
  const radius =
    shape === 'oak_tall'
      ? 2.8 + hash2D(gx, gz, seed + 410) * 0.6
      : 2.3 + hash2D(gx, gz, seed + 410) * 0.65;
  const hasApples = (shape === 'oak_round' || shape === 'oak_tall') && hash2D(gx, gz, seed + 411) > 0.55;

  return { baseX: tx, baseY: groundY + 1, baseZ: tz, shape, height, leanX, leanZ, radius, hasApples };
}

function setWorldBlockInChunk(
  blocks: Uint8Array,
  startX: number,
  startZ: number,
  wx: number,
  wy: number,
  wz: number,
  type: BlockType
) {
  if (
    wx < startX ||
    wx >= startX + CHUNK_SIZE ||
    wz < startZ ||
    wz >= startZ + CHUNK_SIZE ||
    wy <= 0 ||
    wy >= CHUNK_HEIGHT
  ) {
    return;
  }
  blocks[blockIndex(wx - startX, wy, wz - startZ)] = type;
}

function carveVillageIntoChunk(
  blocks: Uint8Array,
  startX: number,
  startZ: number,
  v: VillageDescriptor
) {
  const setB = (wx: number, wy: number, wz: number, b: BlockType) =>
    setWorldBlockInChunk(blocks, startX, startZ, wx, wy, wz, b);

  const y0 = v.groundY;
  const wallMat = v.biome === 'desert' ? BlockType.Sandstone : BlockType.OakPlanks;
  const baseMat = v.biome === 'desert' ? BlockType.Sandstone : BlockType.Cobblestone;
  const roofMat = v.biome === 'desert' ? BlockType.Sandstone : BlockType.StoneBricks;
  const postMat = v.biome === 'savanna' ? BlockType.AcaciaLog : BlockType.OakLog;

  for (let wx = v.cx - 20; wx <= v.cx + 20; wx++) {
    for (let wz = v.cz - 20; wz <= v.cz + 20; wz++) {
      if (wx < startX || wx >= startX + CHUNK_SIZE || wz < startZ || wz >= startZ + CHUNK_SIZE) continue;
      if (Math.hypot(wx - v.cx, wz - v.cz) > 20) continue;
      for (let y = Math.max(2, y0 - 2); y <= y0; y++) {
        setB(wx, y, wz, y === y0 ? BlockType.Grass : BlockType.Dirt);
      }
      for (let y = y0 + 1; y <= Math.min(CHUNK_HEIGHT - 1, y0 + 9); y++) {
        setB(wx, y, wz, BlockType.Air);
      }
    }
  }

  // Crossroads Dirt Path
  for (let d = -18; d <= 18; d++) {
    for (let w = -1; w <= 1; w++) {
      setB(v.cx + d, y0, v.cz + w, BlockType.GrassPath);
      setB(v.cx + w, y0, v.cz + d, BlockType.GrassPath);
    }
  }

  // Central Village Well
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      const edge = Math.abs(dx) === 2 || Math.abs(dz) === 2;
      if (edge) {
        setB(v.cx + dx, y0, v.cz + dz, BlockType.StoneBricks);
        setB(v.cx + dx, y0 + 1, v.cz + dz, BlockType.StoneBricks);
      } else {
        setB(v.cx + dx, y0 - 2, v.cz + dz, BlockType.Cobblestone);
        setB(v.cx + dx, y0 - 1, v.cz + dz, BlockType.Water);
        setB(v.cx + dx, y0, v.cz + dz, BlockType.Water);
      }
      if (Math.abs(dx) === 2 && Math.abs(dz) === 2) {
        setB(v.cx + dx, y0 + 2, v.cz + dz, postMat);
        setB(v.cx + dx, y0 + 3, v.cz + dz, postMat);
      }
      setB(v.cx + dx, y0 + 4, v.cz + dz, roofMat);
    }
  }
  setB(v.cx, y0 + 2, v.cz + 2, BlockType.Torch);
  setB(v.cx, y0 + 2, v.cz - 2, BlockType.Torch);

  const buildHouse = (
    hx: number,
    hz: number,
    w: number,
    d: number,
    h: number,
    doorSide: 'n' | 's' | 'e' | 'w',
    isLibrary = false,
    isSmith = false
  ) => {
    for (let dx = 0; dx < w; dx++) {
      for (let dz = 0; dz < d; dz++) {
        const wx = hx + dx;
        const wz = hz + dz;
        setB(wx, y0, wz, baseMat);
        const isEdgeX = dx === 0 || dx === w - 1;
        const isEdgeZ = dz === 0 || dz === d - 1;
        const isCorner = isEdgeX && isEdgeZ;

        for (let dy = 1; dy <= h; dy++) {
          const isDoor =
            dy <= 2 &&
            ((doorSide === 's' && dz === d - 1 && dx === Math.floor(w / 2)) ||
              (doorSide === 'n' && dz === 0 && dx === Math.floor(w / 2)) ||
              (doorSide === 'e' && dx === w - 1 && dz === Math.floor(d / 2)) ||
              (doorSide === 'w' && dx === 0 && dz === Math.floor(d / 2)));
          if (isDoor) continue;
          if (isCorner) {
            setB(wx, y0 + dy, wz, postMat);
          } else if (isEdgeX || isEdgeZ) {
            const isWin =
              dy === 2 &&
              ((isEdgeX && dz === Math.floor(d / 2)) || (isEdgeZ && dx === Math.floor(w / 2)));
            setB(wx, y0 + dy, wz, isWin ? BlockType.Glass : dy === 1 ? baseMat : wallMat);
          }
        }
        setB(wx, y0 + h + 1, wz, roofMat);
      }
    }
    for (let dx = 1; dx < w - 1; dx++) {
      for (let dz = 1; dz < d - 1; dz++) {
        setB(hx + dx, y0 + h + 2, hz + dz, roofMat);
      }
    }
    setB(hx + 1, y0 + 1, hz + 1, BlockType.Bed);
    setB(hx + w - 2, y0 + 1, hz + 1, isSmith ? BlockType.Furnace : isLibrary ? BlockType.Bookshelf : BlockType.Chest);
    setB(hx + w - 2, y0 + 2, hz + 1, isLibrary ? BlockType.Bookshelf : BlockType.Torch);
    setB(hx + 1, y0 + 1, hz + d - 2, BlockType.CraftingTable);
  };

  buildHouse(v.cx - 11, v.cz - 11, 6, 6, 3, 's', false, false);
  buildHouse(v.cx + 5, v.cz - 12, 7, 6, 4, 's', true, false);
  buildHouse(v.cx - 12, v.cz + 5, 7, 6, 3, 'n', false, true);

  // Farmland Garden Plot
  for (let dx = 5; dx <= 11; dx++) {
    for (let dz = 5; dz <= 10; dz++) {
      const wx = v.cx + dx;
      const wz = v.cz + dz;
      if (dx === 8) {
        setB(wx, y0, wz, BlockType.Water);
      } else {
        setB(wx, y0, wz, BlockType.FarmlandWet);
        setB(wx, y0 + 1, wz, (dx + dz) % 3 === 0 ? BlockType.Carrot2 : BlockType.Wheat3);
      }
    }
  }
}

function carveRuinIntoChunk(
  blocks: Uint8Array,
  startX: number,
  startZ: number,
  r: RuinDescriptor
) {
  const setB = (wx: number, wy: number, wz: number, b: BlockType) =>
    setWorldBlockInChunk(blocks, startX, startZ, wx, wy, wz, b);

  const y0 = r.groundY;
  const mat = r.biome === 'desert' ? BlockType.Sandstone : BlockType.StoneBricks;
  const alt = r.biome === 'desert' ? BlockType.Sandstone : BlockType.Cobblestone;

  for (let dx = -3; dx <= 3; dx++) {
    for (let dz = -3; dz <= 3; dz++) {
      setB(r.cx + dx, y0, r.cz + dz, (dx + dz) % 3 === 0 ? alt : mat);
      const edge = Math.abs(dx) === 3 || Math.abs(dz) === 3;
      if (edge) {
        const colH = Math.abs(dx) === 3 && Math.abs(dz) === 3 ? 3 : ((Math.abs(dx * 7 + dz * 13) + r.variant) % 3);
        for (let dy = 1; dy <= colH; dy++) {
          setB(r.cx + dx, y0 + dy, r.cz + dz, dy % 2 === 0 ? alt : mat);
        }
      }
    }
  }
  setB(r.cx, y0 + 1, r.cz, BlockType.Chest);
  setB(r.cx - 1, y0 + 1, r.cz, r.variant % 2 === 0 ? BlockType.Campfire : BlockType.Torch);
}

export function generateChunkData(cx: number, cz: number, seed = WORLD_SEED): Uint8Array {
  const blocks = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE * CHUNK_HEIGHT);
  const startX = cx * CHUNK_SIZE;
  const startZ = cz * CHUNK_SIZE;

  for (let lx = 0; lx < CHUNK_SIZE; lx++) {
    const wx = startX + lx;
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      const wz = startZ + lz;
      const biome = getBiome(wx, wz, seed);
      const surfaceY = getTerrainHeight(wx, wz, seed);

      for (let y = 0; y < CHUNK_HEIGHT; y++) {
        let block = BlockType.Air;

        if (y === 0) {
          block = BlockType.Bedrock;
        } else if (y < surfaceY - 3) {
          block = isCaveAt(wx, y, wz, surfaceY, seed) ? BlockType.Air : getOreAt(wx, y, wz, seed);
        } else if (y < surfaceY) {
          if (isCaveAt(wx, y, wz, surfaceY, seed)) {
            block = BlockType.Air;
          } else if (biome === 'desert') {
            block = BlockType.Sandstone;
          } else if (biome === 'ocean' || biome === 'river' || surfaceY <= WATER_LEVEL + 1) {
            block = BlockType.Sand;
          } else {
            block = BlockType.Dirt;
          }
        } else if (y === surfaceY) {
          if (biome === 'ocean') {
            if (surfaceY <= 7) {
              block = hash2D(wx, wz, seed + 913) > 0.55 ? BlockType.Stone : BlockType.Sand;
            } else {
              block = hash2D(wx, wz, seed + 911) > 0.65 ? BlockType.Mud : BlockType.Sand;
            }
          } else if (biome === 'river' || surfaceY < WATER_LEVEL) {
            block = hash2D(wx, wz, seed + 911) > 0.52 ? BlockType.Mud : BlockType.Sand;
          } else if (surfaceY === WATER_LEVEL) {
            block = BlockType.Sand;
          } else if (biome === 'desert') {
            block = BlockType.Sand;
          } else if (biome === 'tundra') {
            block = BlockType.SnowBlock;
          } else if (biome === 'mountains' && surfaceY >= 34) {
            block = surfaceY >= 40 ? BlockType.SnowBlock : BlockType.Stone;
          } else if (biome === 'swamp' && hash2D(wx, wz, seed + 912) > 0.72) {
            block = BlockType.Mud;
          } else {
            block = BlockType.Grass;
          }
        } else if (y <= WATER_LEVEL) {
          block = biome === 'tundra' && y === WATER_LEVEL ? BlockType.Ice : BlockType.Water;
        }

        blocks[blockIndex(lx, y, lz)] = block;
      }

      // Surface Flora
      if (
        biome !== 'desert' &&
        biome !== 'tundra' &&
        biome !== 'ocean' &&
        biome !== 'river' &&
        surfaceY > WATER_LEVEL + 1 &&
        surfaceY + 1 < CHUNK_HEIGHT
      ) {
        const floraRand = hash2D(wx, wz, seed + 888);
        const topIdx = blockIndex(lx, surfaceY + 1, lz);
        if (floraRand > 0.968 && (biome === 'taiga' || biome === 'forest' || biome === 'plains')) {
          blocks[topIdx] = BlockType.BerryBush;
        } else if (floraRand > 0.945 && biome !== 'mountains') {
          blocks[topIdx] = BlockType.FlowerRed;
        } else if (floraRand > 0.92 && biome !== 'mountains') {
          blocks[topIdx] = BlockType.FlowerYellow;
        } else if (floraRand > (biome === 'plains' || biome === 'savanna' ? 0.72 : 0.82)) {
          blocks[topIdx] = BlockType.TallGrass;
        }
      } else if (biome === 'ocean' && surfaceY < WATER_LEVEL - 3 && surfaceY > 8 && hash2D(wx, wz, seed + 889) > 0.93) {
        // Seafloor kelp-like underwater flora on mid-depth ocean shelves
        blocks[blockIndex(lx, surfaceY + 1, lz)] = BlockType.TallGrass;
      }
    }
  }

  // Varied Trees & Cacti
  for (let tx = startX - 5; tx <= startX + CHUNK_SIZE + 5; tx++) {
    for (let tz = startZ - 5; tz <= startZ + CHUNK_SIZE + 5; tz++) {
      const tree = getTreeAtCell(tx, tz, seed);
      if (!tree) continue;

      if (tree.shape === 'cactus') {
        for (let ty = 0; ty < tree.height; ty++) {
          setWorldBlockInChunk(blocks, startX, startZ, tree.baseX, tree.baseY + ty, tree.baseZ, BlockType.Cactus);
        }
        continue;
      }

      const logBlock =
        tree.shape === 'birch'
          ? BlockType.BirchLog
          : tree.shape === 'spruce'
            ? BlockType.SpruceLog
            : tree.shape === 'acacia'
              ? BlockType.AcaciaLog
              : BlockType.OakLog;
      const leafBlock =
        tree.shape === 'birch'
          ? BlockType.BirchLeaves
          : tree.shape === 'spruce'
            ? BlockType.SpruceLeaves
            : tree.shape === 'acacia'
              ? BlockType.AcaciaLeaves
              : BlockType.OakLeaves;

      const setLeaf = (wx: number, wy: number, wz: number) => {
        if (wx < startX || wx >= startX + CHUNK_SIZE || wz < startZ || wz >= startZ + CHUNK_SIZE || wy <= 1 || wy >= CHUNK_HEIGHT) return;
        const idx = blockIndex(wx - startX, wy, wz - startZ);
        if (blocks[idx] === BlockType.Air) blocks[idx] = leafBlock;
      };

      if (tree.shape === 'spruce') {
        for (let ty = 0; ty < tree.height; ty++) {
          setWorldBlockInChunk(blocks, startX, startZ, tree.baseX, tree.baseY + ty, tree.baseZ, logBlock);
        }
        for (let wy = tree.baseY + 2; wy <= tree.baseY + tree.height + 1; wy++) {
          const progress = (wy - (tree.baseY + 2)) / Math.max(1, tree.height - 1);
          const layerR = Math.max(0, Math.round((1 - progress) * 2.8));
          for (let dx = -layerR; dx <= layerR; dx++) {
            for (let dz = -layerR; dz <= layerR; dz++) {
              if (Math.abs(dx) + Math.abs(dz) <= layerR + (wy % 2 === 0 ? 1 : 0)) {
                setLeaf(tree.baseX + dx, wy, tree.baseZ + dz);
              }
            }
          }
        }
        setLeaf(tree.baseX, tree.baseY + tree.height + 2, tree.baseZ);
      } else if (tree.shape === 'acacia') {
        const bendStart = 2;
        for (let ty = 0; ty < tree.height; ty++) {
          const shift = ty >= bendStart ? ty - bendStart + 1 : 0;
          setWorldBlockInChunk(blocks, startX, startZ, tree.baseX + shift * tree.leanX, tree.baseY + ty, tree.baseZ, logBlock);
          if (ty === bendStart) {
            setWorldBlockInChunk(blocks, startX, startZ, tree.baseX, tree.baseY + ty, tree.baseZ, logBlock);
          }
        }
        const topX = tree.baseX + (tree.height - bendStart) * tree.leanX;
        const topY = tree.baseY + tree.height - 1;
        for (let dy = 0; dy <= 1; dy++) {
          const rad = dy === 0 ? 3 : 2;
          for (let dx = -rad; dx <= rad; dx++) {
            for (let dz = -rad; dz <= rad; dz++) {
              if (Math.hypot(dx, dz) <= rad + 0.35) setLeaf(topX + dx, topY + dy, tree.baseZ + dz);
            }
          }
        }
      } else {
        const bendY = Math.floor(tree.height * 0.55);
        for (let ty = 0; ty < tree.height; ty++) {
          const bend = ty >= bendY ? 1 : 0;
          const wx = tree.baseX + bend * tree.leanX;
          const wz = tree.baseZ + (ty >= tree.height - 1 ? tree.leanZ : 0);
          const wy = tree.baseY + ty;
          setWorldBlockInChunk(blocks, startX, startZ, wx, wy, wz, logBlock);
          if (ty === bendY) setWorldBlockInChunk(blocks, startX, startZ, tree.baseX, wy, tree.baseZ, logBlock);
        }

        const crownCenterX = tree.baseX + tree.leanX * 0.7;
        const crownCenterY = tree.baseY + tree.height;
        const crownCenterZ = tree.baseZ + tree.leanZ * 0.5;
        const rCeil = Math.ceil(tree.radius + 1);
        for (let dy = -rCeil; dy <= rCeil; dy++) {
          for (let dx = -rCeil; dx <= rCeil; dx++) {
            for (let dz = -rCeil; dz <= rCeil; dz++) {
              const wx = Math.round(crownCenterX + dx);
              const wy = Math.round(crownCenterY + dy);
              const wz = Math.round(crownCenterZ + dz);
              const dist = Math.hypot(dx * 0.95, dy * (tree.shape === 'oak_tall' ? 0.9 : 1.15), dz * 0.95);
              const jitter = hash3D(wx, wy, wz, seed + 707) * 0.35;
              if (dist <= tree.radius - jitter) setLeaf(wx, wy, wz);
            }
          }
        }
      }
    }
  }

  // Carve Villages & Ruins intersecting this chunk
  const vgx0 = Math.floor((startX - 24) / VILLAGE_CELL);
  const vgx1 = Math.floor((startX + CHUNK_SIZE + 24) / VILLAGE_CELL);
  const vgz0 = Math.floor((startZ - 24) / VILLAGE_CELL);
  const vgz1 = Math.floor((startZ + CHUNK_SIZE + 24) / VILLAGE_CELL);
  for (let gx = vgx0; gx <= vgx1; gx++) {
    for (let gz = vgz0; gz <= vgz1; gz++) {
      const v = getVillageAtCell(gx, gz, seed);
      if (v && v.cx + 22 >= startX && v.cx - 22 < startX + CHUNK_SIZE && v.cz + 22 >= startZ && v.cz - 22 < startZ + CHUNK_SIZE) {
        carveVillageIntoChunk(blocks, startX, startZ, v);
      }
    }
  }

  const rgx0 = Math.floor((startX - 10) / RUIN_CELL);
  const rgx1 = Math.floor((startX + CHUNK_SIZE + 10) / RUIN_CELL);
  const rgz0 = Math.floor((startZ - 10) / RUIN_CELL);
  const rgz1 = Math.floor((startZ + CHUNK_SIZE + 10) / RUIN_CELL);
  for (let gx = rgx0; gx <= rgx1; gx++) {
    for (let gz = rgz0; gz <= rgz1; gz++) {
      const r = getRuinAtCell(gx, gz, seed);
      if (r && r.cx + 6 >= startX && r.cx - 6 < startX + CHUNK_SIZE && r.cz + 6 >= startZ && r.cz - 6 < startZ + CHUNK_SIZE) {
        carveRuinIntoChunk(blocks, startX, startZ, r);
      }
    }
  }

  return blocks;
}
