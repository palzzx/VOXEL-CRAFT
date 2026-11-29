import test from 'node:test';
import assert from 'node:assert/strict';
import { AnimalSpecies } from '../types/game';
import { createAnimalMesh } from './animalSystem';
import { soundEngine, StepSurface } from './audio';

const ALL_SPECIES: AnimalSpecies[] = [
  'cow',
  'sheep',
  'chicken',
  'pig',
  'horse',
  'cat',
  'dog',
  'fish',
  'bird',
  'butterfly',
  'bee',
];

test('all 11 animal species build structured 3D meshes cleanly', () => {
  for (const species of ALL_SPECIES) {
    const built = createAnimalMesh(species);
    assert.ok(built.mesh.children.length >= 2, `${species} mesh should have multiple anatomical parts`);
    if (species === 'bird' || species === 'butterfly' || species === 'bee') {
      assert.equal(built.wings.length, 2, `${species} should have 2 wings`);
    } else if (species === 'fish') {
      assert.ok(built.tailPivot !== null, 'fish should have animated tail fin');
    } else if (species === 'chicken') {
      assert.equal(built.legs.length, 2, 'chicken should have 2 legs');
      assert.equal(built.wings.length, 2, 'chicken should have 2 wings');
    } else {
      assert.equal(built.legs.length, 4, `${species} should have 4 legs`);
      assert.ok(built.tailPivot !== null, `${species} should have tailPivot`);
    }
  }
});

test('soundEngine supports all 11 animal vocalizations and action SFX safely', () => {
  const surfaces: StepSurface[] = ['grass', 'stone', 'wood', 'water', 'sand'];
  for (const surf of surfaces) {
    assert.doesNotThrow(() => soundEngine.playStep(surf));
  }
  assert.doesNotThrow(() => {
    soundEngine.playEatOrDrink(false);
    soundEngine.playEatOrDrink(true);
    soundEngine.playPunchSwing();
    soundEngine.playMeleeHit();
    soundEngine.playBlockHit(false);
    soundEngine.playBlockHit(true);
    soundEngine.playBlockBreak('grass');
    soundEngine.playBlockBreak('stone');
    soundEngine.playBlockBreak('wood');
  });
  for (const species of ALL_SPECIES) {
    assert.doesNotThrow(() => {
      soundEngine.playAnimalSound(species, false);
      soundEngine.playAnimalSound(species, true);
    });
  }
});
