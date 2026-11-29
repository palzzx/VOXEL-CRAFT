import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyMobStep, processCreativeJumpPress, shouldAutoJump } from './movement';

test('shouldAutoJump triggers only for clear 1-block obstacles while grounded and walking', () => {
  assert.equal(
    shouldAutoJump({
      onGround: true,
      crouching: false,
      sitting: false,
      swimming: false,
      hasMovementInput: true,
      cooldownActive: false,
      collidesAtCurrentY: true,
      collidesAtStepUpY: false,
      headroomBlockedAbovePlayer: false,
    }),
    true
  );

  assert.equal(
    shouldAutoJump({
      onGround: true,
      crouching: false,
      sitting: false,
      swimming: false,
      hasMovementInput: true,
      cooldownActive: false,
      collidesAtCurrentY: true,
      collidesAtStepUpY: true,
      headroomBlockedAbovePlayer: false,
    }),
    false
  );

  assert.equal(
    shouldAutoJump({
      onGround: true,
      crouching: true,
      sitting: false,
      swimming: false,
      hasMovementInput: true,
      cooldownActive: false,
      collidesAtCurrentY: true,
      collidesAtStepUpY: false,
      headroomBlockedAbovePlayer: false,
    }),
    false
  );
});

test('classifyMobStep limits animals to 1 block step-up and blocks 2+ block jumps', () => {
  assert.equal(classifyMobStep(20, 20), 'flat_or_fall');
  assert.equal(classifyMobStep(20, 18), 'flat_or_fall');
  assert.equal(classifyMobStep(20, 21), 'step_up');
  assert.equal(classifyMobStep(20, 22), 'blocked');
  assert.equal(classifyMobStep(20, 25), 'blocked');
});

test('processCreativeJumpPress toggles flying only on rapid double-press in Creative mode', () => {
  // Survival mode never enables flight on double-press
  const surv = processCreativeJumpPress({
    nowMs: 1150,
    lastJumpPressMs: 1000,
    gameMode: 'survival',
    isFlying: false,
    onGround: true,
  });
  assert.equal(surv.toggled, false);
  assert.equal(surv.nextIsFlying, false);

  // Creative first tap records timestamp without toggling
  const first = processCreativeJumpPress({
    nowMs: 1000,
    lastJumpPressMs: 0,
    gameMode: 'creative',
    isFlying: false,
    onGround: true,
  });
  assert.equal(first.toggled, false);
  assert.equal(first.nextIsFlying, false);
  assert.equal(first.nextLastJumpPressMs, 1000);

  // Creative second tap within 340ms enables flight
  const second = processCreativeJumpPress({
    nowMs: 1220,
    lastJumpPressMs: first.nextLastJumpPressMs,
    gameMode: 'creative',
    isFlying: false,
    onGround: false,
  });
  assert.equal(second.toggled, true);
  assert.equal(second.nextIsFlying, true);
  assert.ok(second.verticalImpulse > 0);

  // Slow second tap (> 340ms) does not toggle
  const slow = processCreativeJumpPress({
    nowMs: 1800,
    lastJumpPressMs: 1000,
    gameMode: 'creative',
    isFlying: false,
    onGround: false,
  });
  assert.equal(slow.toggled, false);

  // Double-tap while flying turns flight off
  const land = processCreativeJumpPress({
    nowMs: 2180,
    lastJumpPressMs: 2000,
    gameMode: 'creative',
    isFlying: true,
    onGround: false,
  });
  assert.equal(land.toggled, true);
  assert.equal(land.nextIsFlying, false);
});
