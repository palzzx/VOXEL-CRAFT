import { GameMode } from '../types/game';

export type MobStepResult = 'flat_or_fall' | 'step_up' | 'blocked';

export interface CreativeJumpResult {
  nextIsFlying: boolean;
  toggled: boolean;
  verticalImpulse: number;
  nextLastJumpPressMs: number;
}

/**
 * Handles Jump key/button press for both Survival and Creative modes.
 * Double-pressing jump within 340ms in Creative toggles flight.
 */
export function processCreativeJumpPress(params: {
  nowMs: number;
  lastJumpPressMs: number;
  gameMode: GameMode;
  isFlying: boolean;
  onGround: boolean;
}): CreativeJumpResult {
  const { nowMs, lastJumpPressMs, gameMode, isFlying, onGround } = params;
  if (gameMode !== 'creative') {
    return {
      nextIsFlying: false,
      toggled: false,
      verticalImpulse: onGround ? 7.8 : 0,
      nextLastJumpPressMs: nowMs,
    };
  }

  const delta = nowMs - lastJumpPressMs;
  if (lastJumpPressMs > 0 && delta > 0 && delta <= 340) {
    const nextIsFlying = !isFlying;
    return {
      nextIsFlying,
      toggled: true,
      verticalImpulse: nextIsFlying ? 3.4 : 0,
      nextLastJumpPressMs: 0,
    };
  }

  return {
    nextIsFlying: isFlying,
    toggled: false,
    verticalImpulse: !isFlying && onGround ? 7.8 : 0,
    nextLastJumpPressMs: nowMs,
  };
}

/**
 * Determines whether a walking player hitting a horizontal obstacle should auto-jump.
 * Triggers only when grounded, moving intentionally, not crouching/sitting/swimming,
 * the obstacle is <= 1 block tall, and there is 2-block headroom above the ledge.
 */
export function shouldAutoJump(params: {
  onGround: boolean;
  crouching: boolean;
  sitting: boolean;
  swimming: boolean;
  hasMovementInput: boolean;
  cooldownActive: boolean;
  collidesAtCurrentY: boolean;
  collidesAtStepUpY: boolean;
  headroomBlockedAbovePlayer: boolean;
}): boolean {
  if (!params.onGround || params.crouching || params.sitting || params.swimming) return false;
  if (!params.hasMovementInput || params.cooldownActive) return false;
  if (!params.collidesAtCurrentY) return false;
  if (params.collidesAtStepUpY || params.headroomBlockedAbovePlayer) return false;
  return true;
}

/**
 * Classifies ground height change for land animals so they can step up at most 1 block
 * and can never climb or teleport up 2+ blocks or onto tree canopies.
 */
export function classifyMobStep(currentY: number, nextGroundY: number): MobStepResult {
  const diff = nextGroundY - currentY;
  if (diff > 1.05) return 'blocked';
  if (diff > 0.05) return 'step_up';
  return 'flat_or_fall';
}
