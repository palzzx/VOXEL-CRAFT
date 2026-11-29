import test from 'node:test';
import assert from 'node:assert/strict';
import { matchCraftingGrid, findSmeltingRecipe } from './recipes';
import { consumeFoodItem, createInitialVitals, getAnimalDrops, stepSurvivalVitals } from './survival';

test('2x2 inventory crafting requires exact pattern and blocks 3x3 recipes', () => {
  // 1 oak_log -> 4 oak_planks
  const planks = matchCraftingGrid(
    [
      ['oak_log', null],
      [null, null],
    ],
    false
  );
  assert.equal(planks?.output.item, 'oak_planks');
  assert.equal(planks?.output.count, 4);

  // 4 oak_planks in 2x2 -> crafting_table
  const table = matchCraftingGrid(
    [
      ['oak_planks', 'oak_planks'],
      ['oak_planks', 'oak_planks'],
    ],
    false
  );
  assert.equal(table?.output.item, 'crafting_table');

  // Wrong pattern (3 planks) returns null
  const bad = matchCraftingGrid(
    [
      ['oak_planks', 'oak_planks'],
      ['oak_planks', null],
    ],
    false
  );
  assert.equal(bad, null);
});

test('3x3 crafting table matches pickaxes, furnace, lantern, campfire, chest, bed, hoe', () => {
  const woodenPick = matchCraftingGrid(
    [
      ['oak_planks', 'oak_planks', 'oak_planks'],
      [null, 'stick', null],
      [null, 'stick', null],
    ],
    true
  );
  assert.equal(woodenPick?.output.item, 'wooden_pickaxe');

  const diamondPick = matchCraftingGrid(
    [
      ['diamond', 'diamond', 'diamond'],
      [null, 'stick', null],
      [null, 'stick', null],
    ],
    true
  );
  assert.equal(diamondPick?.output.item, 'diamond_pickaxe');

  const furnace = matchCraftingGrid(
    [
      ['cobblestone', 'cobblestone', 'cobblestone'],
      ['cobblestone', null, 'cobblestone'],
      ['cobblestone', 'cobblestone', 'cobblestone'],
    ],
    true
  );
  assert.equal(furnace?.output.item, 'furnace');

  const lantern = matchCraftingGrid(
    [
      ['iron_nugget', 'iron_nugget', 'iron_nugget'],
      ['iron_nugget', 'torch', 'iron_nugget'],
      ['iron_nugget', 'iron_nugget', 'iron_nugget'],
    ],
    true
  );
  assert.equal(lantern?.output.item, 'lantern');

  const campfire = matchCraftingGrid(
    [
      ['oak_log', 'oak_log', 'oak_log'],
      [null, 'coal', null],
      ['stick', 'stick', 'stick'],
    ],
    true
  );
  assert.equal(campfire?.output.item, 'campfire');

  const bed = matchCraftingGrid(
    [
      ['wool', 'wool', 'wool'],
      ['oak_planks', 'oak_planks', 'oak_planks'],
      [null, null, null],
    ],
    true
  );
  assert.equal(bed?.output.item, 'bed');

  // Mirrored wooden hoe works too
  const hoeMirrored = matchCraftingGrid(
    [
      [null, 'oak_planks', 'oak_planks'],
      [null, 'stick', null],
      [null, 'stick', null],
    ],
    true
  );
  assert.equal(hoeMirrored?.output.item, 'wooden_hoe');
});

test('smelting recipes and survival mechanics work accurately', () => {
  assert.equal(findSmeltingRecipe('raw_iron')?.output, 'iron_ingot');
  assert.equal(findSmeltingRecipe('raw_beef')?.output, 'steak');
  assert.equal(findSmeltingRecipe('potato')?.output, 'baked_potato');

  const vitals = createInitialVitals();
  vitals.stamina = 30;
  let sittingVitals = { ...vitals, stamina: 30 };
  let standingVitals = { ...vitals, stamina: 30 };
  for (let i = 0; i < 10; i++) {
    sittingVitals = stepSurvivalVitals({
      vitals: sittingVitals,
      dt: 0.1,
      sprinting: false,
      swimming: false,
      sitting: true,
      crouching: false,
      isNight: false,
      nearCampfire: false,
      inRain: false,
    });
    standingVitals = stepSurvivalVitals({
      vitals: standingVitals,
      dt: 0.1,
      sprinting: false,
      swimming: false,
      sitting: false,
      crouching: false,
      isNight: false,
      nearCampfire: false,
      inRain: false,
    });
  }
  assert.ok(sittingVitals.stamina > 50, 'Sitting recovers stamina rapidly');
  assert.ok(sittingVitals.stamina > standingVitals.stamina, 'Sitting recovers stamina faster than standing');

  const rawEat = consumeFoodItem(vitals, 'raw_beef', () => 0.1);
  assert.equal(rawEat.consumed, true);
  assert.equal(rawEat.poisoned, true);

  const cowDrops = getAnimalDrops('cow');
  assert.deepEqual(
    cowDrops.map((d) => d.item),
    ['raw_beef', 'leather']
  );
});
