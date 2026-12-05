// The drawn pose of the lunge (Phase 9 part E1): the telegraph's crouch, the dash, the daze.
import { CRAG_POSE_CROUCH_MS, CRAG_POSE_DAZE_MS } from '../game/config';
import { type Creature, CreatureState } from '../creatures/brain';

/** Telegraph, dash and dazed weights, 0..1 each; all 0 outside the lunge. */
export interface LungePose {
  telegraph: number;
  dash: number;
  dazed: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * The lunge's pose at the time `shownMs` the screen draws: the crouch grows over
 * `CRAG_POSE_CROUCH_MS` from the telegraph's start and holds; the dash is drawn whole while
 * it lasts; the slump eases in over `CRAG_POSE_DAZE_MS` from the dash's end. Writes into
 * `out` (no allocation).
 */
export function lungePoseOf(c: Creature, shownMs: number, out: LungePose): LungePose {
  out.telegraph = 0;
  out.dash = 0;
  out.dazed = 0;
  if (c.fight.lunge === null) return out;
  switch (c.state) {
    case CreatureState.TELEGRAPH:
      out.telegraph = clamp01((shownMs - c.telegraphStartMs) / CRAG_POSE_CROUCH_MS);
      break;
    case CreatureState.LUNGE:
      out.dash = 1;
      break;
    case CreatureState.DAZED:
      out.dazed = clamp01((shownMs - c.dashEndMs) / CRAG_POSE_DAZE_MS);
      break;
  }
  return out;
}
