import test from 'node:test';
import assert from 'node:assert/strict';
import { BiomeType, BlockType } from '../types/game';
import { CHUNK_HEIGHT, CHUNK_SIZE, WATER_LEVEL } from './constants';
import {
  blockIndex,
  findNearestOcean,
  findNearestRiver,
  findNearestRuin,
  findNearestVillage,
  generateChunkData,
  getBiome,
  getOreAt,
  getTerrainHeight,
  getTreeAtCell,
  WORLD_SEED,
} from './worldGen';

test('chunk generation produces 16x16x64 deterministic blocks with bedrock and dry spawn', () => {
  const chunk = generateChunkData(0, 0);
  assert.equal(chunk.length, CHUNK_SIZE * CHUNK_SIZE * CHUNK_HEIGHT);
  assert.equal(chunk[blockIndex(0, 0, 0)], BlockType.Bedrock);

  const h = getTerrainHeight(0, 0);
  assert.ok(h >= WATER_LEVEL && h <= 34, 'Spawn height is above water');
  assert.equal(chunk[blockIndex(0, h, 0)], BlockType.Grass);
});

test('layered ore generation restricts diamond to deep layers and coal to upper layers', () => {
  let foundDiamondShallow = false;
  let foundDiamondDeep = false;
  let foundCoal = false;

  for (let x = -30; x <= 30; x++) {
    for (let z = -30; z <= 30; z++) {
      const shallow = getOreAt(x, 28, z);
      if (shallow === BlockType.DiamondOre) foundDiamondShallow = true;
      if (shallow === BlockType.CoalOre) foundCoal = true;

      const deep = getOreAt(x, 5, z);
      if (deep === BlockType.DiamondOre) foundDiamondDeep = true;
    }
  }

  assert.equal(foundDiamondShallow, false, 'Diamond should never spawn at y=28');
  assert.equal(foundCoal, true, 'Coal should spawn in shallow stone layers');
  assert.equal(foundDiamondDeep, true, 'Diamond should spawn in deep stone layers (y=5)');
});

test('world generates diverse vast biomes, long rivers, and a wide deep ocean', () => {
  const seenBiomes = new Set<BiomeType>();
  for (let x = -1200; x <= 1200; x += 60) {
    for (let z = -1200; z <= 1200; z += 60) {
      seenBiomes.add(getBiome(x, z, WORLD_SEED));
    }
  }
  assert.ok(seenBiomes.size >= 6, `Expected >=6 biomes across large span, got ${seenBiomes.size}`);
  assert.ok(seenBiomes.has('ocean'), 'Should include wide ocean biome');

  const river = findNearestRiver(0, 0, WORLD_SEED);
  assert.ok(river !== null, 'Should locate a river channel');
  if (river) {
    assert.equal(getBiome(river.x, river.z, WORLD_SEED), 'river');
    assert.ok(
      getTerrainHeight(river.x, river.z, WORLD_SEED) < WATER_LEVEL,
      'Riverbed must sit below water level'
    );
  }

  const ocean = findNearestOcean(0, 0, WORLD_SEED);
  assert.ok(ocean !== null, 'Should locate a wide deep ocean');
  if (ocean) {
    assert.equal(getBiome(ocean.x, ocean.z, WORLD_SEED), 'ocean');
    const floorY = getTerrainHeight(ocean.x, ocean.z, WORLD_SEED);
    assert.ok(
      floorY <= WATER_LEVEL - 9,
      `Ocean seafloor should be deep (<= ${WATER_LEVEL - 9}, got ${floorY})`
    );
  }
});

test('world spawns far-apart villages, random ruins, and varied tree shapes', () => {
  const v1 = findNearestVillage(0, 0, WORLD_SEED);
  assert.ok(v1 !== null, 'Should locate at least one village');
  if (v1) {
    const v2 = findNearestVillage(v1.cx + 300, v1.cz + 300, WORLD_SEED);
    if (v2 && (v2.cx !== v1.cx || v2.cz !== v1.cz)) {
      const dist = Math.hypot(v2.cx - v1.cx, v2.cz - v1.cz);
      assert.ok(dist >= 150, `Villages should be spaced far apart, got ${dist}`);
    }
  }

  const ruin = findNearestRuin(0, 0, WORLD_SEED);
  assert.ok(ruin !== null, 'Should locate a ruin structure');

  const treeShapes = new Set<string>();
  for (let x = -400; x <= 400; x += 5) {
    for (let z = -400; z <= 400; z += 5) {
      const t = getTreeAtCell(x, z, WORLD_SEED);
      if (t) treeShapes.add(t.shape);
      if (treeShapes.size >= 4) break;
    }
    if (treeShapes.size >= 4) break;
  }
  assert.ok(treeShapes.size >= 3, `Expected varied tree/flora shapes, found: ${[...treeShapes]}`);
});
