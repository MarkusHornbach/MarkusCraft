// A guest's drawing of a Cragkeeper's lunge (Phase 9 part E2): telegraph, dash and daze as their rows arrive.
import {
  CRAG_LUNGE_MAX,
  CRAG_LUNGE_SPEED,
  CRAG_POSE_CROUCH_MS,
  CRAG_POSE_DAZE_MS,
  CREATURE_EARLY_GLIDE_MS,
} from '../game/config';
import { CreatureState } from '../creatures/brain';

/**
 * What a guest knows of one creature's lunge. Times are on the guest's own clock when the
 * row arrived (−1: not yet); `holdUntilMs` is the daze row's place on the samples' time
 * line (the late drawing takes over from there).
 */
export interface EarlyLunge {
  telegraphAtMs: number;
  lungeAtMs: number;
  dazedAtMs: number;
  holdUntilMs: number;
  /** Where it stands planted for the telegraph, and its facing (the locked aim's line). */
  fromX: number;
  fromY: number;
  fromZ: number;
  yaw: number;
  /** The dash's end (the daze row's position). */
  toX: number;
  toY: number;
  toZ: number;
}

export function newEarlyLunge(): EarlyLunge {
  return {
    telegraphAtMs: -1,
    lungeAtMs: -1,
    dazedAtMs: -1,
    holdUntilMs: -Infinity,
    fromX: 0,
    fromY: 0,
    fromZ: 0,
    yaw: 0,
    toX: 0,
    toY: 0,
    toZ: 0,
  };
}

/**
 * A row arrived at `nowMs` (placed at `rowAtMs` on the samples' time line) with brain
 * `state` and the position and facing in it; `before` is the brain state before it.
 */
export function noteLungeRow(
  e: EarlyLunge,
  before: number,
  state: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  nowMs: number,
  rowAtMs: number,
): void {
  if (state === before) return;
  switch (state) {
    case CreatureState.TELEGRAPH:
      e.telegraphAtMs = nowMs;
      e.lungeAtMs = -1;
      e.dazedAtMs = -1;
      e.holdUntilMs = Infinity;
      setFrom(e, x, y, z, yaw);
      return;
    case CreatureState.LUNGE:
      // A guest that never saw the telegraph (it just came into range) starts here.
      if (e.telegraphAtMs < 0 || before !== CreatureState.TELEGRAPH) {
        e.telegraphAtMs = nowMs;
        setFrom(e, x, y, z, yaw);
      }
      e.lungeAtMs = nowMs;
      e.dazedAtMs = -1;
      e.holdUntilMs = Infinity;
      return;
    case CreatureState.DAZED:
      if (e.lungeAtMs < 0) {
        // No dash seen: it is simply drawn dazed where it stands.
        e.telegraphAtMs = e.lungeAtMs = nowMs;
        setFrom(e, x, y, z, yaw);
      }
      e.dazedAtMs = nowMs;
      e.toX = x;
      e.toY = y;
      e.toZ = z;
      e.holdUntilMs = rowAtMs;
      return;
    default:
      // Anything else (a kill in the telegraph, a give-up) ends the early drawing.
      e.telegraphAtMs = e.lungeAtMs = e.dazedAtMs = -1;
      e.holdUntilMs = -Infinity;
  }
}

function setFrom(e: EarlyLunge, x: number, y: number, z: number, yaw: number): void {
  e.fromX = x;
  e.fromY = y;
  e.fromZ = z;
  e.yaw = yaw;
}

/** The drawn creature a guest writes into (position, facing and the lunge's weights). */
export interface LungeDrawn {
  x: number;
  y: number;
  z: number;
  yaw: number;
  telegraph: number;
  dash: number;
  dazed: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Draws the lunge at `nowMs` (the guest's clock), the late drawing being at `t`: the
 * telegraph's crouch from its row's arrival, the drawn creature gliding to its planted
 * place within `CREATURE_EARLY_GLIDE_MS`; the dash from the `lunge` row's arrival along the
 * facing at `CRAG_LUNGE_SPEED`, ending at the daze row's position once that is known; the
 * slump from the dash's drawn end. `o` holds the late position on entry; outside a lunge
 * it is left as it is and the weights are 0.
 */
export function drawLunge(
  e: EarlyLunge,
  brain: number,
  nowMs: number,
  t: number,
  o: LungeDrawn,
): void {
  o.telegraph = 0;
  o.dash = 0;
  o.dazed = 0;
  const inLunge =
    brain === CreatureState.TELEGRAPH ||
    brain === CreatureState.LUNGE ||
    brain === CreatureState.DAZED;
  if (!inLunge || e.telegraphAtMs < 0) return;
  // Where the drawn dash is: travelled along the facing, up to the end once known.
  let along = 0;
  let length = CRAG_LUNGE_MAX;
  let reachedAtMs = Infinity;
  if (e.lungeAtMs >= 0) {
    along = (CRAG_LUNGE_SPEED * Math.max(0, nowMs - e.lungeAtMs)) / 1000;
    if (e.dazedAtMs >= 0) {
      length = Math.hypot(e.toX - e.fromX, e.toZ - e.fromZ);
      reachedAtMs = Math.max(e.dazedAtMs, e.lungeAtMs + (length / CRAG_LUNGE_SPEED) * 1000);
    }
    along = Math.min(along, length);
  }
  if (brain === CreatureState.TELEGRAPH) {
    o.telegraph = clamp01((nowMs - e.telegraphAtMs) / CRAG_POSE_CROUCH_MS);
  } else if (nowMs < reachedAtMs) {
    o.dash = 1;
  } else {
    o.dazed = clamp01((nowMs - reachedAtMs) / CRAG_POSE_DAZE_MS);
  }
  // The late drawing has reached the daze row: it stands where the rows say.
  if (t >= e.holdUntilMs) return;
  if (e.lungeAtMs < 0) {
    const f = clamp01((nowMs - e.telegraphAtMs) / CREATURE_EARLY_GLIDE_MS);
    o.x += (e.fromX - o.x) * f;
    o.y += (e.fromY - o.y) * f;
    o.z += (e.fromZ - o.z) * f;
    o.yaw = e.yaw;
    return;
  }
  if (e.dazedAtMs >= 0 && length > 1e-6) {
    const f = along / length;
    o.x = e.fromX + (e.toX - e.fromX) * f;
    o.y = e.fromY + (e.toY - e.fromY) * f;
    o.z = e.fromZ + (e.toZ - e.fromZ) * f;
  } else if (e.dazedAtMs >= 0) {
    o.x = e.toX;
    o.y = e.toY;
    o.z = e.toZ;
  } else {
    // The yaw faces the aim: x along sin, z along cos (as the sim's `atan2(dx, dz)`).
    o.x = e.fromX + Math.sin(e.yaw) * along;
    o.y = e.fromY;
    o.z = e.fromZ + Math.cos(e.yaw) * along;
  }
  o.yaw = e.yaw;
}
