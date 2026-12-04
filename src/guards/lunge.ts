// The Cragkeeper's lunge (Phase 9 part E): telegraph with a locked aim, a dash of fixed length, dazed.
import {
  CRAG_LUNGE_COOLDOWN_MS,
  CRAG_LUNGE_HIT_GAP,
  CRAG_LUNGE_MAX,
  CRAG_LUNGE_MAX_GAP,
  CRAG_LUNGE_MIN_GAP,
  CRAG_LUNGE_OVERSHOOT,
  CRAG_LUNGE_SPEED,
} from '../game/config';
import { type Creature, CreatureState, type PlayerPoint, planar } from '../creatures/brain';
import type { StrikeList } from '../enemies/strikes';

/** A dash may run this much longer than its length at full speed (ms). */
const DASH_SLACK_MS = 100;
/** A dash that moved less than this in a tick was stopped by a wall (blocks). */
const DASH_STOPPED = 0.05;

/** Counters of the lunge (tests, the bot's report). */
export interface LungeCounters {
  /** Telegraphs started, dashes that struck and dashes that missed. */
  lunges: number;
  lungeStrikes: number;
  lungeMisses: number;
}

/**
 * Whether a lunge starts now (from `chase`): the creature has one, the target's box gap is
 * within [`CRAG_LUNGE_MIN_GAP`, `CRAG_LUNGE_MAX_GAP`], `|dy|` within the strike height,
 * the cooldown has passed. Sight is the caller's last check (it costs a ray).
 */
export function lungeWanted(c: Creature, p: PlayerPoint, gap: number, nowMs: number): boolean {
  if (!c.fight.lunge || nowMs < c.lungeReadyMs) return false;
  if (gap < CRAG_LUNGE_MIN_GAP || gap > CRAG_LUNGE_MAX_GAP) return false;
  return Math.abs(p.y - c.y) <= c.fight.strikeDy;
}

/**
 * Starts the telegraph: planted, facing the target, the aim locked on its feet now; the
 * dash's line and length (to the aim plus `CRAG_LUNGE_OVERSHOOT`, at most
 * `CRAG_LUNGE_MAX`) are fixed here.
 */
export function startTelegraph(
  c: Creature,
  p: PlayerPoint,
  nowMs: number,
  counters: LungeCounters,
): void {
  const lunge = c.fight.lunge;
  if (!lunge) return;
  counters.lunges++;
  c.state = CreatureState.TELEGRAPH;
  c.telegraphStartMs = nowMs;
  c.stateUntilMs = nowMs + lunge.telegraphMs;
  c.lungeReadyMs = nowMs + CRAG_LUNGE_COOLDOWN_MS;
  c.aimX = p.x;
  c.aimZ = p.z;
  const dx = p.x - c.x;
  const dz = p.z - c.z;
  const d = planar(dx, dz);
  if (d > 1e-6) {
    c.dashDirX = dx / d;
    c.dashDirZ = dz / d;
    c.yaw = Math.atan2(dx, dz);
  } else {
    c.dashDirX = Math.sin(c.yaw);
    c.dashDirZ = Math.cos(c.yaw);
  }
  c.dashLength = Math.min(d + CRAG_LUNGE_OVERSHOOT, CRAG_LUNGE_MAX);
  c.targetX = c.x;
  c.targetZ = c.z;
  c.vx = c.vz = 0;
}

/**
 * Every tick in `telegraph`, `lunge` or `dazed`, before steering. Returns true when the
 * daze is over and the chase goes on (the caller restarts it). `gap` is the target's box
 * gap now; `p` the target.
 */
export function stepLunge(
  c: Creature,
  p: PlayerPoint,
  gap: number,
  nowMs: number,
  strikes: StrikeList,
  counters: LungeCounters,
): boolean {
  const lunge = c.fight.lunge;
  if (!lunge) return true;
  switch (c.state) {
    case CreatureState.TELEGRAPH:
      if (nowMs < c.stateUntilMs) return false;
      c.state = CreatureState.LUNGE;
      c.telegraphStartMs = -1;
      c.dashX = c.dashLastX = c.x;
      c.dashZ = c.dashLastZ = c.z;
      c.dashStartMs = nowMs;
      c.dashUntilMs = nowMs + (c.dashLength / CRAG_LUNGE_SPEED) * 1000 + DASH_SLACK_MS;
      c.blocked = 0;
      return false;
    case CreatureState.LUNGE: {
      const travelled = planar(c.x - c.dashX, c.z - c.dashZ);
      const moved = planar(c.x - c.dashLastX, c.z - c.dashLastZ);
      c.dashLastX = c.x;
      c.dashLastZ = c.z;
      const stopped = nowMs > c.dashStartMs && moved < DASH_STOPPED;
      if (travelled < c.dashLength - 1e-3 && nowMs < c.dashUntilMs && !stopped) return false;
      // The dash's end: it hits only a target still there.
      if (gap <= CRAG_LUNGE_HIT_GAP && Math.abs(p.y - c.y) <= c.fight.strikeDy) {
        strikes.push(c.id, c.targetId, lunge.damage);
        counters.lungeStrikes++;
      } else {
        counters.lungeMisses++;
      }
      c.state = CreatureState.DAZED;
      c.dashEndMs = nowMs;
      c.stateUntilMs = nowMs + lunge.dazedMs;
      c.vx = c.vz = 0;
      return false;
    }
    case CreatureState.DAZED:
      return nowMs >= c.stateUntilMs;
  }
  return false;
}
