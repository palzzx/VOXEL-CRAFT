import { ItemId, ShapedRecipe, SmeltingRecipe } from '../types/game';

export const CRAFTING_RECIPES: ShapedRecipe[] = [
  {
    id: 'oak_planks',
    name: 'Wooden Planks (x4)',
    pattern: [['oak_log']],
    output: { item: 'oak_planks', count: 4 },
    requiresTable: false,
    hint: '1 Oak Log anywhere',
  },
  {
    id: 'birch_planks',
    name: 'Birch Planks (x4)',
    pattern: [['birch_log']],
    output: { item: 'oak_planks', count: 4 },
    requiresTable: false,
    hint: '1 Birch Log anywhere',
  },
  {
    id: 'spruce_planks',
    name: 'Spruce Planks (x4)',
    pattern: [['spruce_log']],
    output: { item: 'oak_planks', count: 4 },
    requiresTable: false,
    hint: '1 Spruce Log anywhere',
  },
  {
    id: 'acacia_planks',
    name: 'Acacia Planks (x4)',
    pattern: [['acacia_log']],
    output: { item: 'oak_planks', count: 4 },
    requiresTable: false,
    hint: '1 Acacia Log anywhere',
  },
  {
    id: 'sticks',
    name: 'Stick (x4)',
    pattern: [['oak_planks'], ['oak_planks']],
    output: { item: 'stick', count: 4 },
    requiresTable: false,
    hint: '2 Planks stacked vertically',
  },
  {
    id: 'crafting_table_planks',
    name: 'Crafting Table',
    pattern: [
      ['oak_planks', 'oak_planks'],
      ['oak_planks', 'oak_planks'],
    ],
    output: { item: 'crafting_table', count: 1 },
    requiresTable: false,
    hint: '2x2 Wooden Planks (or 2x2 Logs)',
  },
  {
    id: 'crafting_table_logs',
    name: 'Crafting Table (Logs)',
    pattern: [
      ['oak_log', 'oak_log'],
      ['oak_log', 'oak_log'],
    ],
    output: { item: 'crafting_table', count: 1 },
    requiresTable: false,
    hint: '2x2 Oak Logs',
  },
  {
    id: 'torch',
    name: 'Torch (x4)',
    pattern: [['coal'], ['stick']],
    output: { item: 'torch', count: 4 },
    requiresTable: false,
    hint: '1 Coal above 1 Stick',
  },
  {
    id: 'wooden_pickaxe',
    name: 'Wooden Pickaxe',
    pattern: [
      ['oak_planks', 'oak_planks', 'oak_planks'],
      [null, 'stick', null],
      [null, 'stick', null],
    ],
    output: { item: 'wooden_pickaxe', count: 1 },
    requiresTable: true,
    hint: '3 Planks top row + 2 Sticks center',
  },
  {
    id: 'stone_pickaxe',
    name: 'Stone Pickaxe',
    pattern: [
      ['cobblestone', 'cobblestone', 'cobblestone'],
      [null, 'stick', null],
      [null, 'stick', null],
    ],
    output: { item: 'stone_pickaxe', count: 1 },
    requiresTable: true,
    hint: '3 Cobblestone top + 2 Sticks center',
  },
  {
    id: 'iron_pickaxe',
    name: 'Iron Pickaxe',
    pattern: [
      ['iron_ingot', 'iron_ingot', 'iron_ingot'],
      [null, 'stick', null],
      [null, 'stick', null],
    ],
    output: { item: 'iron_pickaxe', count: 1 },
    requiresTable: true,
    hint: '3 Iron Ingots top + 2 Sticks center',
  },
  {
    id: 'gold_pickaxe',
    name: 'Gold Pickaxe',
    pattern: [
      ['gold_ingot', 'gold_ingot', 'gold_ingot'],
      [null, 'stick', null],
      [null, 'stick', null],
    ],
    output: { item: 'gold_pickaxe', count: 1 },
    requiresTable: true,
    hint: '3 Gold Ingots top + 2 Sticks center',
  },
  {
    id: 'diamond_pickaxe',
    name: 'Diamond Pickaxe',
    pattern: [
      ['diamond', 'diamond', 'diamond'],
      [null, 'stick', null],
      [null, 'stick', null],
    ],
    output: { item: 'diamond_pickaxe', count: 1 },
    requiresTable: true,
    hint: '3 Diamonds top + 2 Sticks center',
  },
  {
    id: 'wooden_axe',
    name: 'Wooden Axe',
    pattern: [
      ['oak_planks', 'oak_planks'],
      ['oak_planks', 'stick'],
      [null, 'stick'],
    ],
    output: { item: 'wooden_axe', count: 1 },
    requiresTable: true,
    hint: '3 Planks L-shape + 2 Sticks',
  },
  {
    id: 'wooden_sword',
    name: 'Wooden Sword',
    pattern: [['oak_planks'], ['oak_planks'], ['stick']],
    output: { item: 'wooden_sword', count: 1 },
    requiresTable: true,
    hint: '2 Planks above 1 Stick',
  },
  {
    id: 'wooden_hoe',
    name: 'Wooden Hoe',
    pattern: [
      ['oak_planks', 'oak_planks'],
      [null, 'stick'],
      [null, 'stick'],
    ],
    output: { item: 'wooden_hoe', count: 1 },
    requiresTable: true,
    hint: '2 Planks top + 2 Sticks',
  },
  {
    id: 'stone_hoe',
    name: 'Stone Hoe',
    pattern: [
      ['cobblestone', 'cobblestone'],
      [null, 'stick'],
      [null, 'stick'],
    ],
    output: { item: 'stone_hoe', count: 1 },
    requiresTable: true,
    hint: '2 Cobblestone top + 2 Sticks',
  },
  {
    id: 'furnace',
    name: 'Furnace',
    pattern: [
      ['cobblestone', 'cobblestone', 'cobblestone'],
      ['cobblestone', null, 'cobblestone'],
      ['cobblestone', 'cobblestone', 'cobblestone'],
    ],
    output: { item: 'furnace', count: 1 },
    requiresTable: true,
    hint: '8 Cobblestone ring (empty center)',
  },
  {
    id: 'iron_nugget',
    name: 'Iron Nugget (x9)',
    pattern: [['iron_ingot']],
    output: { item: 'iron_nugget', count: 9 },
    requiresTable: false,
    hint: '1 Iron Ingot anywhere',
  },
  {
    id: 'lantern',
    name: 'Lantern',
    pattern: [
      ['iron_nugget', 'iron_nugget', 'iron_nugget'],
      ['iron_nugget', 'torch', 'iron_nugget'],
      ['iron_nugget', 'iron_nugget', 'iron_nugget'],
    ],
    output: { item: 'lantern', count: 1 },
    requiresTable: true,
    hint: '1 Torch center + 8 Iron Nuggets ring',
  },
  {
    id: 'campfire',
    name: 'Campfire',
    pattern: [
      ['oak_log', 'oak_log', 'oak_log'],
      [null, 'coal', null],
      ['stick', 'stick', 'stick'],
    ],
    output: { item: 'campfire', count: 1 },
    requiresTable: true,
    hint: '3 Logs top + 1 Coal mid + 3 Sticks bottom',
  },
  {
    id: 'campfire_classic',
    name: 'Campfire (Classic)',
    pattern: [
      [null, 'stick', null],
      ['stick', 'coal', 'stick'],
      ['oak_log', 'oak_log', 'oak_log'],
    ],
    output: { item: 'campfire', count: 1 },
    requiresTable: true,
    hint: 'Classic Stick teepee + Coal + 3 Logs',
  },
  {
    id: 'chest',
    name: 'Chest',
    pattern: [
      ['oak_planks', 'oak_planks', 'oak_planks'],
      ['oak_planks', null, 'oak_planks'],
      ['oak_planks', 'oak_planks', 'oak_planks'],
    ],
    output: { item: 'chest', count: 1 },
    requiresTable: true,
    hint: '8 Wooden Planks ring',
  },
  {
    id: 'bed',
    name: 'Bed',
    pattern: [
      ['wool', 'wool', 'wool'],
      ['oak_planks', 'oak_planks', 'oak_planks'],
    ],
    output: { item: 'bed', count: 1 },
    requiresTable: true,
    hint: '3 Wool row above 3 Planks row',
  },
  {
    id: 'bread',
    name: 'Bread',
    pattern: [['wheat', 'wheat', 'wheat']],
    output: { item: 'bread', count: 1 },
    requiresTable: true,
    hint: '3 Wheat in a horizontal row',
  },
  ...(['leather', 'iron', 'gold', 'diamond'] as const).flatMap((tier): ShapedRecipe[] => {
    const mat: ItemId =
      tier === 'leather'
        ? 'leather'
        : tier === 'iron'
          ? 'iron_ingot'
          : tier === 'gold'
            ? 'gold_ingot'
            : 'diamond';
    const label = tier.charAt(0).toUpperCase() + tier.slice(1);
    return [
      {
        id: `${tier}_helmet`,
        name: `${label} Helmet`,
        pattern: [
          [mat, mat, mat],
          [mat, null, mat],
        ],
        output: { item: `${tier}_helmet` as ItemId, count: 1 },
        requiresTable: true,
        hint: `5 ${label} in U-arch top`,
      },
      {
        id: `${tier}_chestplate`,
        name: `${label} Chestplate`,
        pattern: [
          [mat, null, mat],
          [mat, mat, mat],
          [mat, mat, mat],
        ],
        output: { item: `${tier}_chestplate` as ItemId, count: 1 },
        requiresTable: true,
        hint: `8 ${label} vest shape`,
      },
      {
        id: `${tier}_leggings`,
        name: `${label} Leggings`,
        pattern: [
          [mat, mat, mat],
          [mat, null, mat],
          [mat, null, mat],
        ],
        output: { item: `${tier}_leggings` as ItemId, count: 1 },
        requiresTable: true,
        hint: `7 ${label} pants shape`,
      },
      {
        id: `${tier}_boots`,
        name: `${label} Boots`,
        pattern: [
          [mat, null, mat],
          [mat, null, mat],
        ],
        output: { item: `${tier}_boots` as ItemId, count: 1 },
        requiresTable: true,
        hint: `4 ${label} in 2 columns`,
      },
    ];
  }),
];

export const SMELTING_RECIPES: SmeltingRecipe[] = [
  { input: 'raw_copper', output: 'copper_ingot', duration: 5, name: 'Copper Ingot' },
  { input: 'raw_iron', output: 'iron_ingot', duration: 6, name: 'Iron Ingot' },
  { input: 'raw_gold', output: 'gold_ingot', duration: 7, name: 'Gold Ingot' },
  { input: 'raw_beef', output: 'steak', duration: 4.5, name: 'Cooked Steak' },
  { input: 'raw_pork', output: 'cooked_pork', duration: 4.5, name: 'Cooked Porkchop' },
  { input: 'raw_chicken', output: 'cooked_chicken', duration: 4, name: 'Roast Chicken' },
  { input: 'raw_mutton', output: 'cooked_mutton', duration: 4.5, name: 'Cooked Mutton' },
  { input: 'potato', output: 'baked_potato', duration: 4, name: 'Baked Potato' },
];

export function findSmeltingRecipe(input: ItemId | null): SmeltingRecipe | null {
  if (!input) return null;
  return SMELTING_RECIPES.find((r) => r.input === input) ?? null;
}

/**
 * Normalizes a 2D crafting grid (2x2 or 3x3) by trimming empty outer rows/cols
 * and matches against exact shaped recipes (including horizontal mirror for asymmetric tools).
 */
export function matchCraftingGrid(
  grid: (ItemId | null)[][],
  isTableOpen: boolean
): ShapedRecipe | null {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;

  let minR = rows;
  let maxR = -1;
  let minC = cols;
  let maxC = -1;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] !== null) {
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      }
    }
  }

  if (maxR < minR || maxC < minC) return null;

  const h = maxR - minR + 1;
  const w = maxC - minC + 1;

  const matchesPattern = (pat: (ItemId | null)[][], mirror: boolean): boolean => {
    const pH = pat.length;
    const pW = pat[0].length;
    if (pH !== h || pW !== w) return false;
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const gridItem = grid[minR + r][minC + c];
        const patItem = pat[r][mirror ? pW - 1 - c : c];
        if (gridItem !== patItem) return false;
      }
    }
    return true;
  };

  for (const recipe of CRAFTING_RECIPES) {
    if (recipe.requiresTable && !isTableOpen) continue;
    if (matchesPattern(recipe.pattern, false) || matchesPattern(recipe.pattern, true)) {
      return recipe;
    }
  }
  return null;
}
