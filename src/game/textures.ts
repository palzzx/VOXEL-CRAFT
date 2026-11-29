import * as THREE from 'three';
import { BlockType, ItemId } from '../types/game';
import { renderItemIconDataUrl } from './itemSprites';

export const TILE_PX = 16;
export const ATLAS_GRID = 16; // 16x16 tiles -> 256x256
export const ATLAS_SIZE = TILE_PX * ATLAS_GRID;

export enum TileId {
  GrassTop = 0,
  GrassSide = 1,
  Dirt = 2,
  Stone = 3,
  Cobblestone = 4,
  Sand = 5,
  OakBark = 6,
  OakLogTop = 7,
  OakLeaves = 8,
  OakPlanks = 9,
  CoalOre = 10,
  CopperOre = 11,
  IronOre = 12,
  GoldOre = 13,
  DiamondOre = 14,
  Bedrock = 15,
  CraftingTop = 16,
  CraftingSide = 17,
  FurnaceFront = 18,
  FurnaceSide = 19,
  ChestFront = 20,
  ChestSide = 21,
  FarmlandDry = 22,
  FarmlandWet = 23,
  Mud = 24,
  BedTop = 25,
  BedSide = 26,
  CampfireLog = 27,
  BerryBush = 28,
  FlowerRed = 29,
  FlowerYellow = 30,
  TallGrass = 31,
  Wheat0 = 32,
  Wheat1 = 33,
  Wheat2 = 34,
  Wheat3 = 35,
  Carrot0 = 36,
  Carrot1 = 37,
  Carrot2 = 38,
  Potato0 = 39,
  Potato1 = 40,
  Potato2 = 41,
  Beetroot0 = 42,
  Beetroot1 = 43,
  Beetroot2 = 44,
  BirchBark = 45,
  BirchLogTop = 46,
  BirchLeaves = 47,
  SpruceBark = 48,
  SpruceLogTop = 49,
  SpruceLeaves = 50,
  AcaciaBark = 51,
  AcaciaLogTop = 52,
  AcaciaLeaves = 53,
  CactusSide = 54,
  CactusTop = 55,
  SandstoneTop = 56,
  SandstoneSide = 57,
  StoneBricks = 58,
  Bricks = 59,
  Glass = 60,
  GrassPathTop = 61,
  GrassPathSide = 62,
  SnowBlock = 63,
  Ice = 64,
  Bookshelf = 65,
}

function seededRand(x: number, y: number, s: number): number {
  let h = Math.imul(x ^ s, 374761393) + Math.imul(y ^ (s * 7), 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export interface AtlasTextures {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  crackTextures: THREE.CanvasTexture[];
  waterNormal: THREE.CanvasTexture;
}

export function createWorldTextures(maxAnisotropy = 4): AtlasTextures {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = ATLAS_SIZE;
  colorCanvas.height = ATLAS_SIZE;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = ATLAS_SIZE;
  bumpCanvas.height = ATLAS_SIZE;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = ATLAS_SIZE;
  roughCanvas.height = ATLAS_SIZE;
  const rCtx = roughCanvas.getContext('2d')!;

  const setPx = (
    tile: TileId,
    x: number,
    y: number,
    r: number,
    g: number,
    b: number,
    a = 255,
    bump = 128,
    rough = 215
  ) => {
    const tx = (tile % ATLAS_GRID) * TILE_PX + x;
    const ty = Math.floor(tile / ATLAS_GRID) * TILE_PX + y;
    cCtx.fillStyle = `rgba(${clampByte(r)},${clampByte(g)},${clampByte(b)},${a / 255})`;
    cCtx.fillRect(tx, ty, 1, 1);

    bCtx.fillStyle = `rgb(${clampByte(bump)},${clampByte(bump)},${clampByte(bump)})`;
    bCtx.fillRect(tx, ty, 1, 1);

    rCtx.fillStyle = `rgb(${clampByte(rough)},${clampByte(rough)},${clampByte(rough)})`;
    rCtx.fillRect(tx, ty, 1, 1);
  };

  const fillNoise = (
    tile: TileId,
    baseHex: string,
    variance: number,
    seed: number,
    roughBase = 215
  ) => {
    const [br, bg, bb] = hexToRgb(baseHex);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const n = (seededRand(x, y, seed) - 0.5) * 2 * variance;
        setPx(tile, x, y, br + n, bg + n, bb + n * 0.85, 255, 128 + n * 1.4, roughBase + n * 0.5);
      }
    }
  };

  // Grass Top (#4CAF50 lush saturated Minecraft Java green)
  fillNoise(TileId.GrassTop, '#4CAF50', 16, 11, 205);
  for (let i = 0; i < 48; i++) {
    const x = Math.floor(seededRand(i, 1, 12) * 16);
    const y = Math.floor(seededRand(i, 2, 12) * 16);
    const bright = i % 2 === 0;
    setPx(
      TileId.GrassTop,
      x,
      y,
      bright ? 92 : 54,
      bright ? 196 : 146,
      bright ? 96 : 60,
      255,
      150,
      195
    );
  }

  // Dirt & Mud (warm earthy brown)
  fillNoise(TileId.Dirt, '#734b2d', 16, 21, 232);
  fillNoise(TileId.Mud, '#463223', 14, 22, 150);

  // Grass Side (#4CAF50 grass overhang)
  fillNoise(TileId.GrassSide, '#734b2d', 16, 25, 225);
  for (let x = 0; x < 16; x++) {
    const drop = 3 + Math.floor(seededRand(x, 0, 26) * 3);
    for (let y = 0; y < drop; y++) {
      const n = (seededRand(x, y, 27) - 0.5) * 18;
      setPx(TileId.GrassSide, x, y, 76 + n, 175 + n, 80 + n, 255, 150, 200);
    }
  }

  // Stone & Cobblestone (crisp high-contrast grey)
  fillNoise(TileId.Stone, '#6b7177', 17, 31, 210);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const border = x % 4 === 0 || (y + (x > 7 ? 2 : 0)) % 4 === 0;
      const n = (seededRand(x, y, 41) - 0.5) * 24;
      const base = border ? 62 : 114;
      setPx(TileId.Cobblestone, x, y, base + n, base + n, base + 5 + n, 255, border ? 75 : 155, 205);
    }
  }

  // Sand (warm golden beach sand)
  fillNoise(TileId.Sand, '#dfc888', 13, 51, 218);

  // Realistic Bark (warm deep brown ridges)
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const ridge = Math.sin(x * 1.45 + seededRand(x, y, 61) * 0.9) * 20;
      const streak = (seededRand(Math.floor(x / 1), Math.floor(y / 3), 62) - 0.5) * 20;
      setPx(TileId.OakBark, x, y, 94 + ridge + streak, 58 + ridge * 0.68 + streak, 30 + ridge * 0.35, 255, 128 + ridge * 2.5, 230);
    }
  }

  // Log Top (rings)
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5);
      if (d > 6.4) {
        setPx(TileId.OakLogTop, x, y, 76, 48, 25, 255, 145, 225);
      } else {
        const ring = Math.sin(d * 2.7) * 15;
        setPx(TileId.OakLogTop, x, y, 176 + ring, 126 + ring, 72 + ring * 0.5, 255, 135, 205);
      }
    }
  }

  // Oak Leaves (deep vibrant Minecraft emerald foliage with alpha cutouts)
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const r = seededRand(x, y, 71);
      if (r < 0.22) {
        setPx(TileId.OakLeaves, x, y, 0, 0, 0, 0, 128, 220);
      } else {
        const shade = (seededRand(x, y, 72) - 0.5) * 32;
        setPx(TileId.OakLeaves, x, y, 42 + shade * 0.7, 138 + shade, 44 + shade * 0.55, 255, 145 + shade, 195);
      }
    }
  }

  // Oak Planks (warm golden oak)
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const seam = y % 4 === 0 || (x === (y < 8 ? 8 : 3) && y % 4 !== 0);
      const n = (seededRand(x, y, 81) - 0.5) * 14;
      const b = seam ? -38 : 0;
      setPx(TileId.OakPlanks, x, y, 184 + n + b, 124 + n + b, 64 + n + b, 255, seam ? 85 : 140, 198);
    }
  }

  const clearTile = (tile: TileId) => {
    const tx = (tile % ATLAS_GRID) * TILE_PX;
    const ty = Math.floor(tile / ATLAS_GRID) * TILE_PX;
    cCtx.clearRect(tx, ty, TILE_PX, TILE_PX);
  };

  // Birch Bark, Top & Leaves
  fillNoise(TileId.BirchBark, '#ebe7dd', 10, 211, 222);
  for (let i = 0; i < 16; i++) {
    const x = Math.floor(seededRand(i, 1, 212) * 12);
    const y = Math.floor(seededRand(i, 2, 212) * 15);
    const len = 2 + Math.floor(seededRand(i, 3, 212) * 3);
    for (let dx = 0; dx < len; dx++) {
      setPx(TileId.BirchBark, (x + dx) % 16, y, 42, 42, 44, 255, 90, 235);
    }
  }
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5);
      if (d > 6.4) setPx(TileId.BirchLogTop, x, y, 224, 220, 210, 255, 145, 220);
      else {
        const ring = Math.sin(d * 2.7) * 10;
        setPx(TileId.BirchLogTop, x, y, 206 + ring, 178 + ring, 128 + ring * 0.5, 255, 135, 205);
      }
    }
  }
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (seededRand(x, y, 213) < 0.22) setPx(TileId.BirchLeaves, x, y, 0, 0, 0, 0, 128, 220);
      else {
        const shade = (seededRand(x, y, 214) - 0.5) * 26;
        setPx(TileId.BirchLeaves, x, y, 96 + shade * 0.7, 162 + shade, 68 + shade * 0.55, 255, 145 + shade, 195);
      }
    }
  }

  // Spruce Bark, Top & Leaves
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const ridge = Math.sin(x * 1.45 + seededRand(x, y, 221) * 0.9) * 14;
      setPx(TileId.SpruceBark, x, y, 64 + ridge, 41 + ridge * 0.65, 22 + ridge * 0.4, 255, 128 + ridge * 2, 230);
      const d = Math.hypot(x - 7.5, y - 7.5);
      if (d > 6.4) setPx(TileId.SpruceLogTop, x, y, 54, 34, 18, 255, 145, 225);
      else {
        const ring = Math.sin(d * 2.8) * 12;
        setPx(TileId.SpruceLogTop, x, y, 146 + ring, 106 + ring, 62 + ring * 0.5, 255, 135, 205);
      }
      if (seededRand(x, y, 223) < 0.18) setPx(TileId.SpruceLeaves, x, y, 0, 0, 0, 0, 128, 220);
      else {
        const shade = (seededRand(x, y, 224) - 0.5) * 24;
        setPx(TileId.SpruceLeaves, x, y, 36 + shade * 0.5, 96 + shade, 54 + shade * 0.6, 255, 145 + shade, 195);
      }
    }
  }

  // Acacia Bark, Top & Leaves
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const ridge = Math.sin(x * 1.6 + seededRand(x, y, 231) * 0.8) * 14;
      setPx(TileId.AcaciaBark, x, y, 108 + ridge, 102 + ridge * 0.9, 94 + ridge * 0.85, 255, 128 + ridge * 2, 228);
      const d = Math.hypot(x - 7.5, y - 7.5);
      if (d > 6.4) setPx(TileId.AcaciaLogTop, x, y, 92, 86, 78, 255, 145, 225);
      else {
        const ring = Math.sin(d * 2.7) * 12;
        setPx(TileId.AcaciaLogTop, x, y, 192 + ring, 100 + ring * 0.6, 56 + ring * 0.4, 255, 135, 205);
      }
      if (seededRand(x, y, 233) < 0.22) setPx(TileId.AcaciaLeaves, x, y, 0, 0, 0, 0, 128, 220);
      else {
        const shade = (seededRand(x, y, 234) - 0.5) * 26;
        setPx(TileId.AcaciaLeaves, x, y, 114 + shade * 0.8, 152 + shade, 48 + shade * 0.5, 255, 145 + shade, 195);
      }
    }
  }

  // Cactus Top & Side
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const edge = x === 0 || x === 15 || y === 0 || y === 15;
      const rib = x % 4 === 0;
      const n = (seededRand(x, y, 265) - 0.5) * 14;
      setPx(TileId.CactusTop, x, y, edge ? 44 : 84 + n, edge ? 98 : 158 + n, edge ? 32 : 62 + n, 255, 140, 200);
      setPx(TileId.CactusSide, x, y, rib ? 36 : 64 + n, rib ? 92 : 148 + n, rib ? 24 : 44 + n, 255, rib ? 90 : 150, 205);
      if (!rib && ((x + y * 3) % 11 === 0)) setPx(TileId.CactusSide, x, y, 24, 58, 18, 255, 180, 180);
    }
  }

  // Sandstone, Stone Bricks, Bricks, Glass, GrassPath, Snow, Ice, Bookshelf
  fillNoise(TileId.SandstoneTop, '#ead9a4', 12, 241, 210);
  fillNoise(TileId.SandstoneSide, '#dec98e', 12, 242, 210);
  for (let x = 0; x < 16; x++) {
    setPx(TileId.SandstoneSide, x, 2, 188, 166, 112, 255, 110, 215);
    setPx(TileId.SandstoneSide, x, 8, 188, 166, 112, 255, 110, 215);
  }
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const row = Math.floor(y / 8);
      const mortar = y % 8 === 0 || (x + row * 8) % 16 === 0;
      const n = (seededRand(x, y, 255) - 0.5) * 14;
      const base = mortar ? 76 : 126;
      setPx(TileId.StoneBricks, x, y, base + n, base + n, base + 3 + n, 255, mortar ? 80 : 148, 200);
      const bRow = Math.floor(y / 4);
      const bMortar = y % 4 === 0 || (x + bRow * 4) % 8 === 0;
      if (bMortar) setPx(TileId.Bricks, x, y, 186 + n * 0.5, 180 + n * 0.5, 170 + n * 0.5, 255, 85, 220);
      else setPx(TileId.Bricks, x, y, 154 + n, 72 + n * 0.7, 56 + n * 0.6, 255, 145, 205);
    }
  }
  clearTile(TileId.Glass);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const border = x === 0 || x === 15 || y === 0 || y === 15;
      const glare = (x >= 2 && x <= 5 && x + y === 7) || (x >= 10 && x <= 13 && x + y === 23) || (x === 3 && y === 3) || (x === 12 && y === 12);
      if (border) setPx(TileId.Glass, x, y, 168, 224, 244, 235, 140, 40);
      else if (glare) setPx(TileId.Glass, x, y, 240, 252, 255, 220, 130, 20);
      else setPx(TileId.Glass, x, y, 190, 236, 252, 28, 128, 20);
    }
  }
  fillNoise(TileId.GrassPathTop, '#b59259', 14, 271, 220);
  fillNoise(TileId.GrassPathSide, '#734b2d', 15, 272, 225);
  for (let x = 0; x < 16; x++) {
    setPx(TileId.GrassPathSide, x, 0, 178, 144, 88, 255, 135, 210);
    setPx(TileId.GrassPathSide, x, 1, 164, 132, 78, 255, 135, 215);
  }
  fillNoise(TileId.SnowBlock, '#eef6fc', 8, 281, 225);
  fillNoise(TileId.Ice, '#9ad3ff', 10, 282, 42);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (y <= 1 || y >= 14 || y === 7 || y === 8) {
        const n = (seededRand(x, y, 283) - 0.5) * 12;
        setPx(TileId.Bookshelf, x, y, 180 + n, 122 + n, 62 + n, 255, 140, 200);
      } else {
        const bookIdx = Math.floor(x / 3);
        const colors: [number, number, number][] = [[165, 42, 42], [46, 120, 72], [44, 86, 152], [176, 138, 46], [116, 62, 132]];
        const c = colors[(bookIdx + (y > 7 ? 2 : 0)) % colors.length];
        const edge = x % 3 === 0 ? -18 : 0;
        setPx(TileId.Bookshelf, x, y, c[0] + edge, c[1] + edge, c[2] + edge, 255, 130, 195);
      }
    }
  }

  // High-contrast Ores on stone base
  const drawOre = (tile: TileId, hex: string, highlightHex: string, seed: number, roughOre = 100) => {
    fillNoise(tile, '#6b7177', 16, 31, 212);
    const [or, og, ob] = hexToRgb(hex);
    const [hr, hg, hb] = hexToRgb(highlightHex);
    for (let i = 0; i < 22; i++) {
      const x = 2 + Math.floor(seededRand(i, 1, seed) * 12);
      const y = 2 + Math.floor(seededRand(i, 2, seed) * 12);
      setPx(tile, x, y, or, og, ob, 255, 195, roughOre);
      if (x + 1 < 15 && seededRand(i, 3, seed) > 0.4) {
        setPx(tile, x + 1, y, hr, hg, hb, 255, 185, roughOre);
      }
    }
  };
  drawOre(TileId.CoalOre, '#16181c', '#2c3038', 101, 185);
  drawOre(TileId.CopperOre, '#e86a24', '#ff944d', 102, 110);
  drawOre(TileId.IronOre, '#dfc6b4', '#f7e7da', 103, 95);
  drawOre(TileId.GoldOre, '#ffcf1a', '#fff066', 104, 65);
  drawOre(TileId.DiamondOre, '#1ce6ff', '#8af7ff', 105, 45);

  fillNoise(TileId.Bedrock, '#222428', 24, 110, 240);

  // Crafting Table
  fillNoise(TileId.CraftingTop, '#b3804c', 12, 120, 200);
  for (let i = 0; i < 16; i++) {
    if (i === 5 || i === 10) {
      for (let j = 1; j < 15; j++) {
        setPx(TileId.CraftingTop, i, j, 75, 48, 26);
        setPx(TileId.CraftingTop, j, i, 75, 48, 26);
      }
    }
  }
  fillNoise(TileId.CraftingSide, '#9a6b3d', 14, 121, 205);
  for (let x = 3; x <= 12; x++) {
    for (let y = 3; y <= 11; y++) {
      if (x === 3 || x === 12 || y === 3) setPx(TileId.CraftingSide, x, y, 56, 38, 22);
    }
  }

  // Furnace
  fillNoise(TileId.FurnaceSide, '#6b7075', 14, 130, 210);
  fillNoise(TileId.FurnaceFront, '#6b7075', 14, 131, 210);
  for (let x = 4; x <= 11; x++) {
    for (let y = 3; y <= 7; y++) setPx(TileId.FurnaceFront, x, y, 30, 30, 34);
    for (let y = 10; y <= 14; y++) setPx(TileId.FurnaceFront, x, y, 32, 26, 22);
  }
  for (let x = 5; x <= 10; x++) {
    setPx(TileId.FurnaceFront, x, 13, 255, 145, 40);
    setPx(TileId.FurnaceFront, x, 12, 245, 95, 25);
  }

  // Chest
  fillNoise(TileId.ChestSide, '#a87232', 12, 140, 195);
  fillNoise(TileId.ChestFront, '#a87232', 12, 141, 195);
  for (let x = 0; x < 16; x++) {
    setPx(TileId.ChestFront, x, 5, 58, 38, 16);
    setPx(TileId.ChestSide, x, 5, 58, 38, 16);
  }
  setPx(TileId.ChestFront, 7, 5, 215, 220, 230, 255, 190, 70);
  setPx(TileId.ChestFront, 8, 5, 215, 220, 230, 255, 190, 70);
  setPx(TileId.ChestFront, 7, 6, 215, 220, 230, 255, 190, 70);
  setPx(TileId.ChestFront, 8, 6, 215, 220, 230, 255, 190, 70);

  // Farmland Dry / Wet
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const furrow = y % 4 === 0 ? -18 : 6;
      const n = (seededRand(x, y, 150) - 0.5) * 14;
      setPx(TileId.FarmlandDry, x, y, 118 + furrow + n, 82 + furrow + n, 52 + furrow, 255, 128 + furrow * 2, 230);
      setPx(TileId.FarmlandWet, x, y, 68 + furrow + n, 45 + furrow + n, 28 + furrow, 255, 128 + furrow * 2, 110);
    }
  }

  // Bed
  fillNoise(TileId.BedTop, '#c93b3b', 10, 160, 220);
  for (let y = 0; y < 5; y++) {
    for (let x = 1; x < 15; x++) setPx(TileId.BedTop, x, y, 238, 236, 230);
  }
  fillNoise(TileId.BedSide, '#9a6b3d', 10, 161, 210);

  // Campfire log
  fillNoise(TileId.CampfireLog, '#5c3c22', 14, 165, 220);

  // Crossed plants (transparent background!)
  const drawCrossPlant = (
    tile: TileId,
    fn: (x: number, y: number) => [number, number, number] | null
  ) => {
    clearTile(tile);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const rgb = fn(x, y);
        if (rgb) setPx(tile, x, y, rgb[0], rgb[1], rgb[2], 255, 140, 200);
      }
    }
  };

  // Berry Bush (lush rounded shrub with vivid berries)
  drawCrossPlant(TileId.BerryBush, (x, y) => {
    const dx = x - 7.5;
    const dy = y - 10.0;
    if (dx * dx * 0.9 + dy * dy * 1.1 > 34 || y < 3) return null;
    if ((x === 5 && y === 8) || (x === 10 && y === 9) || (x === 7 && y === 12) || (x === 9 && y === 6)) {
      return [225, 34, 54];
    }
    const n = seededRand(x, y, 170);
    if (n < 0.16) return null;
    return n > 0.68 ? [66, 152, 54] : [36, 108, 40];
  });

  // Poppy (green upright stem + leaves + rounded red blossom with dark/black center)
  drawCrossPlant(TileId.FlowerRed, (x, y) => {
    // Stem & leaves
    if (y >= 8 && (x === 7 || x === 8)) return y % 2 === 0 ? [48, 134, 42] : [60, 152, 50];
    if ((y === 12 && (x === 5 || x === 6 || x === 9 || x === 10)) || (y === 11 && (x === 6 || x === 9))) {
      return [64, 162, 52];
    }
    // Rounded red flower head centered around (7.5, 5.2)
    const dx = x - 7.5;
    const dy = y - 5.2;
    const dist = Math.hypot(dx, dy);
    if (dist <= 1.25) return [24, 18, 22]; // Dark/black poppy center
    if (dist <= 3.65) {
      return dist > 2.7 ? [196, 28, 34] : [238, 48, 46];
    }
    return null;
  });

  // Dandelion (slender green stem + small rounded bright yellow flower)
  drawCrossPlant(TileId.FlowerYellow, (x, y) => {
    // Stem & small leaf
    if (y >= 9 && (x === 7 || x === 8)) return y % 2 === 0 ? [54, 144, 44] : [68, 164, 54];
    if (y === 13 && (x === 5 || x === 6 || x === 9 || x === 10)) return [68, 164, 54];
    // Small rounded yellow flower centered around (7.5, 6.6)
    const dx = x - 7.5;
    const dy = y - 6.6;
    const dist = Math.hypot(dx, dy);
    if (dist <= 1.1) return [224, 162, 24];
    if (dist <= 2.75) return [252, 224, 46];
    return null;
  });

  // Wild Grass (4-5 spreading deep-green blades fanning upward from ground)
  drawCrossPlant(TileId.TallGrass, (x, y) => {
    const blades = [
      { baseX: 4, topY: 6, lean: -0.28, col: [48, 138, 44] as [number, number, number] },
      { baseX: 6, topY: 4, lean: -0.1, col: [66, 166, 52] as [number, number, number] },
      { baseX: 8, topY: 3, lean: 0.08, col: [56, 154, 48] as [number, number, number] },
      { baseX: 10, topY: 5, lean: 0.22, col: [78, 182, 58] as [number, number, number] },
      { baseX: 12, topY: 7, lean: 0.3, col: [46, 132, 42] as [number, number, number] },
    ];
    for (const b of blades) {
      if (y < b.topY) continue;
      const t = 15 - y;
      const cx = Math.round(b.baseX + t * b.lean);
      const thick = y > 11 ? 1 : 0;
      if (Math.abs(x - cx) <= thick) {
        if (y <= b.topY + 1) {
          return [Math.min(255, b.col[0] + 24), Math.min(255, b.col[1] + 28), Math.min(255, b.col[2] + 18)];
        }
        return b.col;
      }
    }
    return null;
  });

  // Crops (Wheat 0..3, Carrot 0..2, Potato 0..2, Beetroot 0..2)
  const drawCrop = (tile: TileId, height: number, stemRgb: [number, number, number], tipRgb: [number, number, number]) => {
    drawCrossPlant(tile, (x, y) => {
      if (y < 16 - height) return null;
      if (x === 3 || x === 7 || x === 11 || x === 13) {
        return y < 16 - height + 3 ? tipRgb : stemRgb;
      }
      return null;
    });
  };
  drawCrop(TileId.Wheat0, 4, [72, 165, 55], [90, 185, 65]);
  drawCrop(TileId.Wheat1, 8, [82, 168, 52], [135, 178, 60]);
  drawCrop(TileId.Wheat2, 11, [148, 165, 58], [198, 182, 68]);
  drawCrop(TileId.Wheat3, 14, [215, 178, 62], [242, 205, 86]);

  drawCrop(TileId.Carrot0, 4, [65, 158, 52], [80, 180, 62]);
  drawCrop(TileId.Carrot1, 8, [58, 148, 48], [230, 125, 36]);
  drawCrop(TileId.Carrot2, 11, [48, 145, 42], [245, 128, 30]);

  drawCrop(TileId.Potato0, 4, [72, 158, 56], [96, 178, 72]);
  drawCrop(TileId.Potato1, 8, [64, 148, 48], [215, 198, 145]);
  drawCrop(TileId.Potato2, 11, [54, 140, 42], [218, 178, 108]);

  drawCrop(TileId.Beetroot0, 4, [68, 150, 52], [140, 52, 68]);
  drawCrop(TileId.Beetroot1, 8, [60, 142, 46], [175, 42, 68]);
  drawCrop(TileId.Beetroot2, 11, [52, 134, 42], [198, 34, 72]);

  const configureAtlas = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.anisotropy = maxAnisotropy;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  // Crack overlay textures (0..9)
  const crackTextures: THREE.CanvasTexture[] = [];
  for (let stage = 0; stage < 10; stage++) {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const ctx = c.getContext('2d')!;
    ctx.strokeStyle = `rgba(15, 15, 18, ${0.45 + stage * 0.05})`;
    ctx.lineWidth = 1;
    const branches = 2 + stage * 2;
    for (let i = 0; i < branches; i++) {
      const x1 = Math.floor(seededRand(i, stage, 901) * 14) + 1;
      const y1 = Math.floor(seededRand(i, stage, 902) * 14) + 1;
      const x2 = x1 + Math.floor((seededRand(i, stage, 903) - 0.5) * 8);
      const y2 = y1 + Math.floor((seededRand(i, stage, 904) - 0.5) * 8);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.needsUpdate = true;
    crackTextures.push(t);
  }

  // Water normal map
  const wCanvas = document.createElement('canvas');
  wCanvas.width = 64;
  wCanvas.height = 64;
  const wCtx = wCanvas.getContext('2d')!;
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const nx = Math.sin(x * 0.35 + y * 0.15) * 40 + 128;
      const ny = Math.cos(y * 0.35 - x * 0.2) * 40 + 128;
      wCtx.fillStyle = `rgb(${Math.round(nx)},${Math.round(ny)},255)`;
      wCtx.fillRect(x, y, 1, 1);
    }
  }
  const waterNormal = new THREE.CanvasTexture(wCanvas);
  waterNormal.wrapS = THREE.RepeatWrapping;
  waterNormal.wrapT = THREE.RepeatWrapping;
  waterNormal.needsUpdate = true;

  return {
    map: configureAtlas(colorCanvas, true),
    bumpMap: configureAtlas(bumpCanvas, false),
    roughnessMap: configureAtlas(roughCanvas, false),
    crackTextures,
    waterNormal,
  };
}

export function getBlockTile(block: BlockType, face: 'top' | 'bottom' | 'side'): TileId {
  switch (block) {
    case BlockType.Grass:
      return face === 'top' ? TileId.GrassTop : face === 'bottom' ? TileId.Dirt : TileId.GrassSide;
    case BlockType.Dirt:
      return TileId.Dirt;
    case BlockType.Mud:
      return TileId.Mud;
    case BlockType.Stone:
      return TileId.Stone;
    case BlockType.Cobblestone:
      return TileId.Cobblestone;
    case BlockType.Sand:
      return TileId.Sand;
    case BlockType.OakLog:
      return face === 'top' || face === 'bottom' ? TileId.OakLogTop : TileId.OakBark;
    case BlockType.OakLeaves:
      return TileId.OakLeaves;
    case BlockType.OakPlanks:
      return TileId.OakPlanks;
    case BlockType.CoalOre:
      return TileId.CoalOre;
    case BlockType.CopperOre:
      return TileId.CopperOre;
    case BlockType.IronOre:
      return TileId.IronOre;
    case BlockType.GoldOre:
      return TileId.GoldOre;
    case BlockType.DiamondOre:
      return TileId.DiamondOre;
    case BlockType.Bedrock:
      return TileId.Bedrock;
    case BlockType.CraftingTable:
      return face === 'top' ? TileId.CraftingTop : TileId.CraftingSide;
    case BlockType.Furnace:
      return face === 'side' ? TileId.FurnaceFront : TileId.FurnaceSide;
    case BlockType.Chest:
      return face === 'side' ? TileId.ChestFront : TileId.ChestSide;
    case BlockType.Farmland:
      return TileId.FarmlandDry;
    case BlockType.FarmlandWet:
      return TileId.FarmlandWet;
    case BlockType.Bed:
      return face === 'top' ? TileId.BedTop : TileId.BedSide;
    case BlockType.Campfire:
      return TileId.CampfireLog;
    case BlockType.BerryBush:
      return TileId.BerryBush;
    case BlockType.FlowerRed:
      return TileId.FlowerRed;
    case BlockType.FlowerYellow:
      return TileId.FlowerYellow;
    case BlockType.TallGrass:
      return TileId.TallGrass;
    case BlockType.Wheat0:
      return TileId.Wheat0;
    case BlockType.Wheat1:
      return TileId.Wheat1;
    case BlockType.Wheat2:
      return TileId.Wheat2;
    case BlockType.Wheat3:
      return TileId.Wheat3;
    case BlockType.Carrot0:
      return TileId.Carrot0;
    case BlockType.Carrot1:
      return TileId.Carrot1;
    case BlockType.Carrot2:
      return TileId.Carrot2;
    case BlockType.Potato0:
      return TileId.Potato0;
    case BlockType.Potato1:
      return TileId.Potato1;
    case BlockType.Potato2:
      return TileId.Potato2;
    case BlockType.Beetroot0:
      return TileId.Beetroot0;
    case BlockType.Beetroot1:
      return TileId.Beetroot1;
    case BlockType.Beetroot2:
      return TileId.Beetroot2;
    case BlockType.BirchLog:
      return face === 'side' ? TileId.BirchBark : TileId.BirchLogTop;
    case BlockType.BirchLeaves:
      return TileId.BirchLeaves;
    case BlockType.SpruceLog:
      return face === 'side' ? TileId.SpruceBark : TileId.SpruceLogTop;
    case BlockType.SpruceLeaves:
      return TileId.SpruceLeaves;
    case BlockType.AcaciaLog:
      return face === 'side' ? TileId.AcaciaBark : TileId.AcaciaLogTop;
    case BlockType.AcaciaLeaves:
      return TileId.AcaciaLeaves;
    case BlockType.Cactus:
      return face === 'top' ? TileId.CactusTop : TileId.CactusSide;
    case BlockType.Sandstone:
      return face === 'top' ? TileId.SandstoneTop : TileId.SandstoneSide;
    case BlockType.StoneBricks:
      return TileId.StoneBricks;
    case BlockType.Bricks:
      return TileId.Bricks;
    case BlockType.Glass:
      return TileId.Glass;
    case BlockType.GrassPath:
      return face === 'top' ? TileId.GrassPathTop : TileId.GrassPathSide;
    case BlockType.SnowBlock:
      return TileId.SnowBlock;
    case BlockType.Ice:
      return TileId.Ice;
    case BlockType.Bookshelf:
      return face === 'side' ? TileId.Bookshelf : TileId.OakPlanks;
    default:
      return TileId.Stone;
  }
}

const iconCache = new Map<ItemId, string>();

export function getItemIconUrl(item: ItemId): string {
  const cached = iconCache.get(item);
  if (cached) return cached;

  const spriteUrl = renderItemIconDataUrl(item);
  if (spriteUrl) {
    iconCache.set(item, spriteUrl);
    return spriteUrl;
  }

  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const drawBlockIcon = (topHex: string, frontHex: string, sideHex: string, accentHex?: string) => {
    // Isometric-style pixel block
    ctx.fillStyle = topHex;
    ctx.fillRect(6, 4, 20, 8);
    ctx.fillStyle = frontHex;
    ctx.fillRect(4, 12, 12, 14);
    ctx.fillStyle = sideHex;
    ctx.fillRect(16, 12, 12, 14);
    if (accentHex) {
      ctx.fillStyle = accentHex;
      ctx.fillRect(8, 15, 4, 4);
      ctx.fillRect(19, 17, 4, 4);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(4.5, 11.5, 23, 15);
  };

  const drawTool = (headHex: string, type: 'pickaxe' | 'axe' | 'sword' | 'hoe') => {
    ctx.fillStyle = '#6f4b28';
    for (let i = 0; i < 16; i++) {
      ctx.fillRect(7 + i, 23 - i, 2, 2);
    }
    ctx.fillStyle = headHex;
    if (type === 'pickaxe') {
      ctx.fillRect(10, 4, 14, 3);
      ctx.fillRect(21, 7, 3, 12);
      ctx.fillRect(8, 6, 3, 3);
    } else if (type === 'axe') {
      ctx.fillRect(14, 4, 10, 9);
      ctx.fillRect(18, 13, 4, 3);
    } else if (type === 'sword') {
      ctx.fillStyle = '#4a3219';
      ctx.fillRect(9, 17, 6, 6);
      ctx.fillStyle = headHex;
      for (let i = 0; i < 14; i++) {
        ctx.fillRect(13 + i, 17 - i, 3, 3);
      }
    } else {
      ctx.fillRect(12, 5, 12, 3);
      ctx.fillRect(21, 8, 3, 5);
    }
  };

  switch (item) {
    case 'grass': drawBlockIcon('#62b842', '#7c5538', '#63422b', '#62b842'); break;
    case 'dirt': drawBlockIcon('#875d3f', '#7c5538', '#63422b'); break;
    case 'stone': drawBlockIcon('#8e9499', '#7d8387', '#676c70'); break;
    case 'cobblestone': drawBlockIcon('#93989c', '#767b80', '#5e6266', '#4c5054'); break;
    case 'sand': drawBlockIcon('#ebd9a4', '#decb92', '#c8b67d'); break;
    case 'oak_log': drawBlockIcon('#c99c62', '#6e4a2c', '#54381f'); break;
    case 'oak_leaves': drawBlockIcon('#56aa3c', '#408c2c', '#337222'); break;
    case 'oak_planks': drawBlockIcon('#c9995a', '#b38046', '#9a6b35'); break;
    case 'crafting_table': drawBlockIcon('#c28b4e', '#8e5d2d', '#734a22', '#4a2e14'); break;
    case 'furnace': drawBlockIcon('#7d8287', '#666b70', '#54585c', '#ff7b24'); break;
    case 'chest': drawBlockIcon('#bd833c', '#a67030', '#8c5d26', '#dfe4ea'); break;
    case 'bed': drawBlockIcon('#dc4646', '#f2efe9', '#9a6b3d'); break;
    case 'campfire': drawBlockIcon('#ff8d24', '#694322', '#4d3017', '#ffdd59'); break;
    case 'stick':
      ctx.fillStyle = '#8b5e34';
      for (let i = 0; i < 18; i++) ctx.fillRect(6 + i, 24 - i, 3, 3);
      break;
    case 'coal':
      ctx.fillStyle = '#26292e';
      ctx.fillRect(8, 8, 16, 16);
      ctx.fillStyle = '#40454d';
      ctx.fillRect(10, 10, 6, 5);
      break;
    case 'raw_copper':
    case 'copper_ingot':
      ctx.fillStyle = '#e07b39';
      ctx.fillRect(7, 10, 18, 12);
      ctx.fillStyle = '#f5a268';
      ctx.fillRect(9, 12, 12, 4);
      break;
    case 'raw_iron':
    case 'iron_ingot':
      ctx.fillStyle = '#d8dce0';
      ctx.fillRect(7, 10, 18, 12);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(9, 12, 12, 4);
      break;
    case 'iron_nugget':
      ctx.fillStyle = '#c5ccd4';
      ctx.fillRect(11, 11, 10, 10);
      ctx.fillStyle = '#eef2f5';
      ctx.fillRect(13, 13, 4, 4);
      break;
    case 'raw_gold':
    case 'gold_ingot':
      ctx.fillStyle = '#f4c531';
      ctx.fillRect(7, 10, 18, 12);
      ctx.fillStyle = '#ffe985';
      ctx.fillRect(9, 12, 12, 4);
      break;
    case 'diamond':
      ctx.fillStyle = '#38d9eb';
      ctx.fillRect(9, 7, 14, 18);
      ctx.fillRect(7, 10, 18, 12);
      ctx.fillStyle = '#aef7ff';
      ctx.fillRect(11, 10, 6, 6);
      break;
    case 'torch':
      ctx.fillStyle = '#7c532c';
      ctx.fillRect(14, 12, 4, 16);
      ctx.fillStyle = '#ff9d2e';
      ctx.fillRect(13, 6, 6, 6);
      ctx.fillStyle = '#fff08a';
      ctx.fillRect(14, 7, 4, 4);
      break;
    case 'lantern':
      ctx.fillStyle = '#363b42';
      ctx.fillRect(10, 6, 12, 3);
      ctx.fillRect(10, 23, 12, 3);
      ctx.fillStyle = '#ffd15c';
      ctx.fillRect(11, 9, 10, 14);
      ctx.fillStyle = '#fff7bd';
      ctx.fillRect(14, 12, 4, 8);
      break;
    case 'wooden_pickaxe': drawTool('#b38046', 'pickaxe'); break;
    case 'stone_pickaxe': drawTool('#8b9096', 'pickaxe'); break;
    case 'iron_pickaxe': drawTool('#dce2e8', 'pickaxe'); break;
    case 'gold_pickaxe': drawTool('#ffd23f', 'pickaxe'); break;
    case 'diamond_pickaxe': drawTool('#42e3f5', 'pickaxe'); break;
    case 'wooden_axe': drawTool('#b38046', 'axe'); break;
    case 'wooden_sword': drawTool('#b38046', 'sword'); break;
    case 'wooden_hoe': drawTool('#b38046', 'hoe'); break;
    case 'stone_hoe': drawTool('#8b9096', 'hoe'); break;
    case 'wool':
      ctx.fillStyle = '#f2f2f2';
      ctx.fillRect(7, 7, 18, 18);
      ctx.fillStyle = '#d9dde0';
      ctx.fillRect(9, 16, 14, 7);
      break;
    case 'leather':
      ctx.fillStyle = '#9a542e';
      ctx.fillRect(7, 7, 18, 18);
      break;
    case 'feather':
      ctx.fillStyle = '#f7f8fa';
      ctx.fillRect(10, 6, 12, 16);
      ctx.fillStyle = '#cbd2d9';
      ctx.fillRect(14, 10, 3, 16);
      break;
    case 'raw_beef':
    case 'raw_pork':
    case 'raw_chicken':
    case 'raw_mutton':
      ctx.fillStyle = '#d95b5b';
      ctx.fillRect(7, 9, 18, 14);
      ctx.fillStyle = '#f5b8b8';
      ctx.fillRect(10, 12, 8, 5);
      break;
    case 'steak':
    case 'cooked_pork':
    case 'cooked_chicken':
    case 'cooked_mutton':
      ctx.fillStyle = '#8c4927';
      ctx.fillRect(7, 9, 18, 14);
      ctx.fillStyle = '#b8693b';
      ctx.fillRect(10, 12, 10, 5);
      break;
    case 'egg':
      ctx.fillStyle = '#f5eedc';
      ctx.fillRect(10, 7, 12, 18);
      ctx.fillRect(12, 5, 8, 22);
      break;
    case 'apple':
      ctx.fillStyle = '#dc3535';
      ctx.fillRect(8, 9, 16, 16);
      ctx.fillStyle = '#ff7878';
      ctx.fillRect(11, 11, 4, 4);
      ctx.fillStyle = '#4ea836';
      ctx.fillRect(15, 5, 4, 4);
      break;
    case 'sweet_berry':
      ctx.fillStyle = '#c42348';
      ctx.fillRect(9, 10, 7, 7);
      ctx.fillRect(16, 13, 7, 7);
      ctx.fillStyle = '#4ea836';
      ctx.fillRect(12, 6, 8, 4);
      break;
    case 'wheat_seeds':
    case 'beetroot_seeds':
      ctx.fillStyle = '#73b848';
      ctx.fillRect(8, 10, 5, 5);
      ctx.fillRect(18, 12, 5, 5);
      ctx.fillRect(13, 18, 5, 5);
      break;
    case 'wheat':
      ctx.fillStyle = '#e8c448';
      ctx.fillRect(9, 6, 4, 20);
      ctx.fillRect(15, 4, 4, 22);
      ctx.fillRect(21, 8, 4, 18);
      break;
    case 'bread':
      ctx.fillStyle = '#d49a48';
      ctx.fillRect(6, 10, 20, 12);
      ctx.fillStyle = '#f0c478';
      ctx.fillRect(9, 12, 14, 5);
      break;
    case 'carrot':
      ctx.fillStyle = '#f07c22';
      ctx.fillRect(10, 11, 12, 15);
      ctx.fillStyle = '#46a838';
      ctx.fillRect(13, 5, 6, 6);
      break;
    case 'potato':
    case 'baked_potato':
      ctx.fillStyle = item === 'baked_potato' ? '#b87d36' : '#d6b376';
      ctx.fillRect(8, 10, 16, 12);
      break;
    case 'beetroot':
      ctx.fillStyle = '#9c2046';
      ctx.fillRect(10, 12, 12, 14);
      ctx.fillStyle = '#48a83c';
      ctx.fillRect(12, 5, 8, 7);
      break;
    case 'water_bottle':
      ctx.fillStyle = '#a8d8f0';
      ctx.fillRect(10, 10, 12, 16);
      ctx.fillStyle = '#3898e8';
      ctx.fillRect(11, 14, 10, 11);
      ctx.fillStyle = '#7c5530';
      ctx.fillRect(13, 6, 6, 4);
      break;
    default: {
      const armorMatch = item.match(/^(leather|iron|gold|diamond)_(helmet|chestplate|leggings|boots)$/);
      if (armorMatch) {
        const [, tier, slot] = armorMatch;
        const mainColor =
          tier === 'leather' ? '#9e5a2e' : tier === 'iron' ? '#d4dbe3' : tier === 'gold' ? '#ffd23f' : '#32dcf0';
        const hiColor =
          tier === 'leather' ? '#c27948' : tier === 'iron' ? '#f4f7fa' : tier === 'gold' ? '#fff08a' : '#9cf8ff';
        ctx.fillStyle = mainColor;
        if (slot === 'helmet') {
          ctx.fillRect(6, 7, 20, 15);
          ctx.clearRect(10, 14, 12, 8);
          ctx.fillStyle = hiColor;
          ctx.fillRect(8, 9, 14, 3);
        } else if (slot === 'chestplate') {
          ctx.fillRect(5, 6, 22, 9);
          ctx.fillRect(9, 15, 14, 11);
          ctx.fillStyle = hiColor;
          ctx.fillRect(7, 8, 6, 4);
          ctx.fillRect(19, 8, 6, 4);
        } else if (slot === 'leggings') {
          ctx.fillRect(7, 6, 18, 8);
          ctx.fillRect(7, 14, 7, 13);
          ctx.fillRect(18, 14, 7, 13);
          ctx.fillStyle = hiColor;
          ctx.fillRect(9, 8, 14, 3);
        } else {
          ctx.fillRect(6, 12, 8, 14);
          ctx.fillRect(18, 12, 8, 14);
          ctx.fillRect(4, 21, 10, 5);
          ctx.fillRect(18, 21, 10, 5);
          ctx.fillStyle = hiColor;
          ctx.fillRect(7, 14, 5, 3);
          ctx.fillRect(19, 14, 5, 3);
        }
      } else {
        ctx.fillStyle = '#9aa0a6';
        ctx.fillRect(8, 8, 16, 16);
      }
      break;
    }
  }

  const url = c.toDataURL();
  iconCache.set(item, url);
  return url;
}
