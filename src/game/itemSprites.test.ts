import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEM_META } from './constants';
import { ItemId } from '../types/game';
import {
  createMinecraftItemMesh,
  getBlockItemVisual,
  getItemSpriteSpec,
  getItemVoxelGeometry,
} from './itemSprites';

test('every ItemId in ITEM_META has a valid Minecraft sprite or block visual', () => {
  const allItems = Object.keys(ITEM_META) as ItemId[];
  assert.ok(allItems.length > 50, 'Expected full catalog of items');

  for (const id of allItems) {
    const sprite = getItemSpriteSpec(id);
    const blockVis = getBlockItemVisual(id);
    assert.ok(sprite || blockVis, `Missing sprite/block visual for item: ${id}`);

    if (sprite) {
      assert.equal(sprite.grid.length, 16, `${id} grid must have 16 rows`);
      for (let r = 0; r < 16; r++) {
        assert.equal(sprite.grid[r].length, 16, `${id} row ${r} must be 16 chars`);
        for (const ch of sprite.grid[r]) {
          if (ch !== '.') {
            assert.ok(sprite.palette[ch], `${id} missing palette color for '${ch}'`);
          }
        }
      }

      const geo = getItemVoxelGeometry(id);
      assert.ok(geo, `Missing voxel geometry for ${id}`);
      const pos = geo.getAttribute('position');
      assert.ok(pos && pos.count >= 24, `Expected extruded voxel geometry for ${id}`);
    }
  }
});

test('createMinecraftItemMesh produces valid 3D groups for tools, items, and blocks', () => {
  const sample: ItemId[] = [
    'wooden_pickaxe',
    'diamond_pickaxe',
    'wooden_axe',
    'wooden_sword',
    'stone_hoe',
    'apple',
    'water_bottle',
    'oak_planks',
    'crafting_table',
    'furnace',
    'torch',
    'diamond_chestplate',
  ];
  for (const id of sample) {
    const held = createMinecraftItemMesh(id, false);
    const drop = createMinecraftItemMesh(id, true);
    assert.ok(held.children.length > 0, `Held mesh empty for ${id}`);
    assert.ok(drop.children.length > 0, `Drop mesh empty for ${id}`);
  }
});
