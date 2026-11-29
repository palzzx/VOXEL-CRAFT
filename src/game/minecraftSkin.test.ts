import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMinecraftBoxUVs,
  isValidMinecraftSkinSize,
  MC_SKIN_REGIONS,
} from './minecraftSkin';

test('isValidMinecraftSkinSize accepts 64x64 and 64x32 only', () => {
  assert.equal(isValidMinecraftSkinSize(64, 64), true);
  assert.equal(isValidMinecraftSkinSize(64, 32), true);
  assert.equal(isValidMinecraftSkinSize(128, 128), false);
  assert.equal(isValidMinecraftSkinSize(32, 32), false);
  assert.equal(isValidMinecraftSkinSize(64, 48), false);
});

test('computeMinecraftBoxUVs produces 48 UV floats within 0..1 for each body part', () => {
  for (const region of Object.values(MC_SKIN_REGIONS)) {
    const uvs = computeMinecraftBoxUVs(region);
    assert.equal(uvs.length, 48);
    for (const coord of uvs) {
      assert.ok(coord >= 0 && coord <= 1, `UV coordinate out of range: ${coord}`);
    }
  }
});

test('head front face (-Z, index 40..47) maps to pixel rectangle (8,8)-(16,16)', () => {
  const uvs = computeMinecraftBoxUVs(MC_SKIN_REGIONS.head, 64, 64);
  // Face 5 (-Z front) starts at float index 5 * 8 = 40: [u0, v1, u1, v1, u0, v0, u1, v0]
  const u0 = uvs[40];
  const v1 = uvs[41];
  const u1 = uvs[42];
  const v0 = uvs[45];
  assert.ok(Math.abs(u0 - 8 / 64) < 0.005);
  assert.ok(Math.abs(u1 - 16 / 64) < 0.005);
  assert.ok(Math.abs(v1 - (1 - 8 / 64)) < 0.005);
  assert.ok(Math.abs(v0 - (1 - 16 / 64)) < 0.005);
});
