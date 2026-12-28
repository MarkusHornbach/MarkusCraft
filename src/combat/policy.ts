// The fight policy (Balance 1): what a player does in one decision step, for the duel simulator and the bot.
import {
  HEALTH_MAX,
  type MeleeValues,
  PLAYER_EYE_HEIGHT,
  PLAYER_WIDTH,
  SNARL_STRIKE_REACH,
} from '../game/config';
import { CreatureState } from '../creatures/brain';
import { distanceToBox } from '../hunting/attack';

/** A foe as a player sees it: never hidden timers, only what is drawn and how long. */
export interface FoeView {
  id: number;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  /** The drawn state (`CreatureState`). */
  state: number;
  /** The drawn facing (radians; 0 looks along +z). */
  yaw: number;
  /** How long the player has seen this state (ms). */
  seenMs: number;
  /** Whether the foe fights the player (chases, winds up, rests, lunges). */
  fighting: boolean;
  /** Story 3 B4: a wall stands between: no hit gets there; absent: nothing does. */
  covered?: boolean;
}

/** A style's parameters (plan 6.7). */
export interface FightStyle {
  kind: 'attentive' | 'careless' | 'kiter';
  /** How long a wind-up or telegraph must have been seen before the player reacts (ms). */
  reactionMs: number;
  /** Whether the style eats food in the fight. */
  eats: boolean;
  /** Whether the style retreats below `retreatBelow` with no food. */
  retreats: boolean;
  retreatBelow: number;
  /** Eat below this health (when the style eats). */
  eatBelow: number;
}

/** What the player sees in one decision step. */
export interface FightView {
  x: number;
  y: number;
  z: number;
  /** The player's health (named `hp`: only the action layer gives records health). */
  hp: number;
  melee: MeleeValues;
  hitReadyMs: number;
  nowMs: number;
  /** The slot of a food on the bar, or -1. */
  foodSlot: number;
  foes: readonly FoeView[];
  /**
   * Free cells beside the player towards a side (+1 or −1 of a line), for the side-step;
   * absent: the side the player already stands on.
   */
  freeSide?: (sign: 1 | -1, fx: number, fz: number) => number;
}

/** One decision (plan 6.7). Directions are horizontal unit vectors. */
export type FightMove =
  | { kind: 'hit'; id: number }
  | { kind: 'moveTo'; x: number; z: number }
  | { kind: 'moveAway'; x: number; z: number }
  | { kind: 'sideStep'; dx: number; dz: number }
  | { kind: 'eat'; slot: number }
  | { kind: 'retreat'; x: number; z: number }
  | { kind: 'wait' };

/** The kiter's memory between decisions. */
export interface FightMemory {
  /** The kiter walks away after a hit until the nearest foe is this far (box gap). */
  kiting: boolean;
  /** Where the kiter stood at its first hit: its retreats bend back towards it. */
  anchorX: number;
  anchorZ: number;
}

export function freshMemory(): FightMemory {
  return { kiting: false, anchorX: NaN, anchorZ: NaN };
}

/** Beyond this distance from its anchor the kiter's retreat bends back (blocks). */
export const KITE_RADIUS = 12;
/** The bent retreat keeps at least this cosine with the straight one. */
const KITE_MIN_AWAY = 0.3;

/**
 * The kiter's retreat: straight away from the foe while within `KITE_RADIUS` of its anchor;
 * farther out it turns along the circle around the anchor (on the side away from the foe),
 * so the retreats circle the fight instead of drifting past the camp's leash (which would
 * end the chase and heal the camp).
 */
function kiteAway(view: FightView, foe: FoeView, memory: FightMemory): FightMove {
  // Away from every near foe, so two foes on either side do not pin it.
  let fx = 0;
  let fz = 0;
  let near = 0;
  for (const f of view.foes) {
    if (f.state === CreatureState.DYING || gapTo(view, f) > view.melee.reach + 1) continue;
    fx += f.x;
    fz += f.z;
    near++;
  }
  if (near === 0) {
    fx = foe.x;
    fz = foe.z;
    near = 1;
  }
  let ax = view.x - fx / near;
  let az = view.z - fz / near;
  const a = Math.hypot(ax, az) || 1;
  ax /= a;
  az /= a;
  const rx = view.x - memory.anchorX;
  const rz = view.z - memory.anchorZ;
  const r = Math.hypot(rx, rz);
  if (r > KITE_RADIUS) {
    // The tangent of the circle, turned to the foe's far side; the radial part pulls in.
    let tx = -rz / r;
    let tz = rx / r;
    if (tx * ax + tz * az < 0) {
      tx = -tx;
      tz = -tz;
    }
    const inward = Math.min(1, (r - KITE_RADIUS) / KITE_RADIUS);
    const cx = tx - (inward * rx) / r;
    const cz = tz - (inward * rz) / r;
    // Never bend so far that the retreat runs back into a pair of foes.
    if (near < 2 || (cx * ax + cz * az) / (Math.hypot(cx, cz) || 1) > KITE_MIN_AWAY) {
      ax = cx;
      az = cz;
    }
  }
  return { kind: 'moveTo', x: view.x + ax * 4, z: view.z + az * 4 };
}

/** The keep-away gap from a wind-up (box gap): the slam's reach plus half a block. */
export const DODGE_GAP = SNARL_STRIKE_REACH + 0.5;

/** Horizontal gap between a foe's box and the player's (0 when they touch). */
export function gapTo(view: { x: number; z: number }, f: FoeView): number {
  const reach = (f.width + PLAYER_WIDTH) / 2;
  const ax = Math.abs(view.x - f.x) - reach;
  const az = Math.abs(view.z - f.z) - reach;
  const gx = ax > 0 ? ax : 0;
  const gz = az > 0 ? az : 0;
  return Math.sqrt(gx * gx + gz * gz);
}

/** Whether the player's eye is within the held item's reach of the foe's box. */
export function inReach(view: FightView, f: FoeView): boolean {
  if (f.covered) return false;
  return distanceToBox(view.x, view.y + PLAYER_EYE_HEIGHT, view.z, f) <= view.melee.reach;
}

function nearest(view: FightView, test: (f: FoeView) => boolean): FoeView | null {
  let best: FoeView | null = null;
  let bestGap = Infinity;
  for (const f of view.foes) {
    if (f.state === CreatureState.DYING || !test(f)) continue;
    const g = gapTo(view, f);
    if (g < bestGap) {
      best = f;
      bestGap = g;
    }
  }
  return best;
}

const isWindup = (f: FoeView): boolean => f.state === CreatureState.WINDUP;
const isLunge = (f: FoeView): boolean =>
  f.state === CreatureState.TELEGRAPH || f.state === CreatureState.LUNGE;

/** The side-step away from a foe's drawn facing, towards more free cells. */
function sideStep(view: FightView, f: FoeView): FightMove {
  const fx = Math.sin(f.yaw);
  const fz = Math.cos(f.yaw);
  const off = (view.x - f.x) * fz - (view.z - f.z) * fx;
  let sign: 1 | -1 = off < 0 ? -1 : 1;
  if (view.freeSide) {
    const other = sign === 1 ? -1 : 1;
    if (view.freeSide(other, fx, fz) > view.freeSide(sign, fx, fz)) sign = other;
  }
  // Perpendicular to the facing, on the chosen side.
  return { kind: 'sideStep', dx: fz * sign, dz: -fx * sign };
}

/**
 * The step away from a wind-up: away from the threat and from every other foe within the
 * dodge gap plus one (the threat counts twice), so a dodge does not walk into a camp mate.
 */
function dodge(view: FightView, threat: FoeView): FightMove {
  let sx = 2 * threat.x;
  let sz = 2 * threat.z;
  let n = 2;
  for (const f of view.foes) {
    if (f === threat || f.state === CreatureState.DYING) continue;
    if (gapTo(view, f) > DODGE_GAP + 1) continue;
    sx += f.x;
    sz += f.z;
    n++;
  }
  return { kind: 'moveAway', x: sx / n, z: sz / n };
}

/** Hits the target when in reach and ready, else closes in (or waits in reach). */
function engage(view: FightView, target: FoeView): FightMove {
  if (inReach(view, target)) {
    return view.nowMs >= view.hitReadyMs ? { kind: 'hit', id: target.id } : { kind: 'wait' };
  }
  return { kind: 'moveTo', x: target.x, z: target.z };
}

/**
 * One decision of a style (plan 6.7). Attentive: steps away from a wind-up within the
 * dodge gap once it has seen it for its reaction time, side-steps a telegraph or dash,
 * eats below `eatBelow` when no wind-up is near (if it may), retreats below
 * `retreatBelow` with no food (if it may), else fights the nearest foe that is not winding
 * up. Careless: walks in and hits when ready. Kiter: hits, then walks straight away until
 * the nearest foe is its reach plus one away, then waits for it.
 */
export function decide(view: FightView, style: FightStyle, memory: FightMemory): FightMove {
  const anyFoe = nearest(view, () => true);
  if (!anyFoe) return { kind: 'wait' };
  if (style.kind === 'careless') return engage(view, anyFoe);
  if (style.kind === 'kiter') {
    if (memory.kiting) {
      if (gapTo(view, anyFoe) < view.melee.reach + 1) {
        return kiteAway(view, anyFoe, memory);
      }
      memory.kiting = false;
    }
    if (inReach(view, anyFoe) && view.nowMs >= view.hitReadyMs) {
      memory.kiting = true;
      if (Number.isNaN(memory.anchorX)) {
        memory.anchorX = view.x;
        memory.anchorZ = view.z;
      }
      return { kind: 'hit', id: anyFoe.id };
    }
    // Calm foes are walked up to; fighting ones come to the kiter.
    return anyFoe.fighting ? { kind: 'wait' } : { kind: 'moveTo', x: anyFoe.x, z: anyFoe.z };
  }
  // Attentive.
  const lunge = nearest(view, (f) => isLunge(f) && f.seenMs >= style.reactionMs);
  if (lunge && lunge.state === CreatureState.TELEGRAPH) return sideStep(view, lunge);
  const threat = nearest(
    view,
    (f) => isWindup(f) && f.seenMs >= style.reactionMs && gapTo(view, f) <= DODGE_GAP,
  );
  if (threat) return dodge(view, threat);
  const windupNear = nearest(view, (f) => isWindup(f) && gapTo(view, f) <= DODGE_GAP) !== null;
  if (style.eats && view.foodSlot >= 0 && view.hp < style.eatBelow) {
    // Hungry for health with a wind-up near: back off from the camp to make room to eat.
    const near = nearest(view, isWindup);
    if (windupNear && near) return dodge(view, near);
    return { kind: 'eat', slot: view.foodSlot };
  }
  if (style.retreats && view.foodSlot < 0 && view.hp < style.retreatBelow) {
    return { kind: 'retreat', x: anyFoe.x, z: anyFoe.z };
  }
  const target = nearest(view, (f) => !isWindup(f)) ?? anyFoe;
  // Never walk into a wind-up's reach to reach another foe: wait outside it.
  if (!inReach(view, target)) {
    const windup = nearest(view, isWindup);
    if (windup && gapTo(view, windup) <= DODGE_GAP + 0.5) return { kind: 'wait' };
  }
  return engage(view, target);
}

/** The attentive style of the bot (plan 6.9): fixed reaction, food and retreat allowed. */
export function botStyle(
  reactionMs: number,
  retreatBelow: number,
  full: number = HEALTH_MAX,
): FightStyle {
  return {
    kind: 'attentive',
    reactionMs,
    eats: true,
    retreats: true,
    retreatBelow,
    eatBelow: full - 6,
  };
}
