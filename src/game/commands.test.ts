import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSlashCommand, resolveCommandItem } from './commands';

test('messages without "/" prefix are treated as regular chat, not commands', () => {
  const res = parseSlashCommand('gamemode creative');
  assert.equal(res.isCommand, false);
  if (!res.isCommand) {
    assert.equal(res.raw, 'gamemode creative');
  }
});

test('slash commands parse gamemode, time, weather, season, tp, give, locate, heal, clear', () => {
  const gm = parseSlashCommand('/gamemode creative');
  assert.equal(gm.isCommand, true);
  if (gm.isCommand && gm.kind === 'gamemode') {
    assert.equal(gm.mode, 'creative');
  } else {
    assert.fail('Expected gamemode command');
  }

  const tm = parseSlashCommand('/time set night');
  assert.equal(tm.isCommand, true);
  if (tm.isCommand && tm.kind === 'time') {
    assert.equal(tm.dayTime, 0.85);
  } else {
    assert.fail('Expected time command');
  }

  const w = parseSlashCommand('/weather storm');
  assert.equal(w.isCommand, true);
  if (w.isCommand && w.kind === 'weather') {
    assert.equal(w.weather, 'storm');
  } else {
    assert.fail('Expected weather command');
  }

  const s = parseSlashCommand('/season winter');
  assert.equal(s.isCommand, true);
  if (s.isCommand && s.kind === 'season') {
    assert.equal(s.season, 'winter');
  } else {
    assert.fail('Expected season command');
  }

  const g = parseSlashCommand('/give diamond 16');
  assert.equal(g.isCommand, true);
  if (g.isCommand && g.kind === 'give') {
    assert.equal(g.item, 'diamond');
    assert.equal(g.count, 16);
  } else {
    assert.fail('Expected give command');
  }

  const tp = parseSlashCommand('/tp 120 35 -80');
  assert.equal(tp.isCommand, true);
  if (tp.isCommand && tp.kind === 'tp') {
    assert.equal(tp.x, 120);
    assert.equal(tp.y, 35);
    assert.equal(tp.z, -80);
  } else {
    assert.fail('Expected tp command');
  }

  for (const target of ['village', 'ruin', 'river', 'ocean'] as const) {
    const loc = parseSlashCommand(`/locate ${target}`);
    assert.equal(loc.isCommand, true);
    if (loc.isCommand && loc.kind === 'locate') {
      assert.equal(loc.target, target);
    } else {
      assert.fail(`Expected locate ${target}`);
    }
  }

  const heal = parseSlashCommand('/heal');
  assert.equal(heal.isCommand && heal.kind, 'heal');

  const clear = parseSlashCommand('/clear');
  assert.equal(clear.isCommand && clear.kind, 'clear');
});

test('invalid slash commands and item aliases resolve properly', () => {
  assert.equal(resolveCommandItem('minecraft:planks'), 'oak_planks');
  assert.equal(resolveCommandItem('iron-pickaxe'), 'iron_pickaxe');
  assert.equal(resolveCommandItem('nonexistent_block'), null);

  const err = parseSlashCommand('/unknowncmd 123');
  assert.equal(err.isCommand, true);
  if (err.isCommand) {
    assert.equal(err.kind, 'error');
  }
});
