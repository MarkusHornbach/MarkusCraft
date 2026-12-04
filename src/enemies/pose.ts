// The drawn pose of a hostile creature (Phase 9 part D): how far it has wound up and swung.
import { SNARL_POSE_RAISE_MS, SNARL_POSE_REST_MS, SNARL_POSE_SLAM_MS } from '../game/config';
import { type Creature, CreatureState } from '../creatures/brain';

/** Wind-up and slam weights, 0..1 each; both 0 is the plain gait. */
export interface Pose {
  windup: number;
  slam: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * The pose at the time `shownMs` the screen draws: in the wind-up the arms rise over
 * `SNARL_POSE_RAISE_MS` and stay up; at the slam they swing forward and down over
 * `SNARL_POSE_SLAM_MS`, then sink back to hanging over `SNARL_POSE_REST_MS`. Writes into
 * `out` (no allocation).
 */
export function poseOf(c: Creature, shownMs: number, out: Pose): Pose {
  if (!c.species.hostile) {
    out.windup = 0;
    out.slam = 0;
    return out;
  }
  return poseAt(c.state, c.windupStartMs, c.slamMs, shownMs, out);
}

/**
 * The pose of a creature in brain state `state` whose wind-up started at `windupStartMs`
 * (−1: none) and whose last slam was at `slamMs` (−1: none), all on one clock: the host's
 * sim time, or a guest's arrival times (Phase 9 part D2).
 */
export function poseAt(
  state: number,
  windupStartMs: number,
  slamMs: number,
  shownMs: number,
  out: Pose,
): Pose {
  out.windup = 0;
  out.slam = 0;
  if (state === CreatureState.DYING) return out;
  if (state === CreatureState.WINDUP && windupStartMs >= 0) {
    out.windup = clamp01((shownMs - windupStartMs) / SNARL_POSE_RAISE_MS);
    return out;
  }
  if (slamMs < 0) return out;
  const since = shownMs - slamMs;
  if (since < 0) {
    // Drawn just before the slam's tick: still wound up.
    out.windup = 1;
  } else if (since < SNARL_POSE_SLAM_MS) {
    const t = since / SNARL_POSE_SLAM_MS;
    out.windup = 1 - t;
    out.slam = t;
  } else {
    out.slam = clamp01(1 - (since - SNARL_POSE_SLAM_MS) / SNARL_POSE_REST_MS);
  }
  return out;
}
