// The hostile brain (Phase 9 part D): aggro, chase, wind-up, slam, recover and give-up.
import {
  HOSTILE_CHASE_LEASH,
  HOSTILE_LOSE_SLACK,
  HOSTILE_SIGHT_DY,
  HOSTILE_STUCK_MS,
  PLAYER_EYE_HEIGHT,
  PLAYER_WIDTH,
  SNARL_ENGAGE_GAP,
  SNARL_STRIKE_DY,
  SNARL_STRIKE_REACH,
} from '../game/config';
import {
  type Creature,
  CreatureState,
  NO_TARGET,
  type PlayerPoint,
  planar,
  thinkCalm,
} from '../creatures/brain';
import type { CreatureWorld } from '../creatures/creaturePhysics';
import { canSee } from './sight';
import type { StrikeList } from './strikes';
import { tierStats } from './tiers';

/** A creature's eye, as a share of its box height. */
const CREATURE_EYE = 0.85;
/** Turning speed while planted, radians per second. */
const FACE_RATE = 8;
/** A chase counts as progress when it got this much closer (blocks). */
const PROGRESS_STEP = 1;

/** Counters of the hostile part (tests, the bot's report). */
export interface HostileStats {
  /** Chases started by sight or by a hit. */
  aggro: number;
  /** Slams that struck, and slams whose target was out of reach. */
  strikes: number;
  missed: number;
  /** Chases given up (leash, lost, stuck, no target). */
  giveUps: number;
}

export function emptyHostileStats(): HostileStats {
  return { aggro: 0, strikes: 0, missed: 0, giveUps: 0 };
}

/** Whether a creature is in one of the fight states (it has a target). */
export function isFighting(c: Creature): boolean {
  return (
    c.state === CreatureState.CHASE ||
    c.state === CreatureState.WINDUP ||
    c.state === CreatureState.RECOVER
  );
}

/** A new hostile creature of a camp's tier: health, chase speed and a box 1.2× at tier 2. */
export function initHostile(c: Creature, tier: number): void {
  const t = tierStats(tier);
  c.tier = tier === 2 ? 2 : 1;
  c.health = t.health;
  c.chaseSpeed = t.chaseSpeed;
  c.width = c.species.box.width * t.scale;
  c.height = c.species.box.height * t.scale;
  c.cells = Math.ceil(c.height - 1e-6);
}

/** Horizontal gap between the creature's box and a player's (0 when they touch). */
export function boxGap(c: Creature, px: number, pz: number): number {
  const reach = (c.width + PLAYER_WIDTH) / 2;
  const ax = Math.abs(px - c.x) - reach;
  const az = Math.abs(pz - c.z) - reach;
  const gx = ax > 0 ? ax : 0;
  const gz = az > 0 ? az : 0;
  return Math.sqrt(gx * gx + gz * gz);
}

/** The target player of a creature in this tick's list, or null (gone, dead, Creative). */
export function targetOf(c: Creature, players: readonly PlayerPoint[]): PlayerPoint | null {
  if (c.targetId === NO_TARGET) return null;
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if ((p.id ?? i) === c.targetId) return p.target === true ? p : null;
  }
  return null;
}

/** Gives up a chase: full health at once, back to the camp; it notices nobody on the way. */
export function giveUp(c: Creature, stats: HostileStats): void {
  stats.giveUps++;
  c.targetId = NO_TARGET;
  c.health = tierStats(c.tier).health;
  c.state = CreatureState.RETURN;
  c.targetX = c.homeX;
  c.targetZ = c.homeZ;
  c.blocked = 0;
  c.timer = 0;
  c.windupStartMs = -1;
}

function startChase(c: Creature, p: PlayerPoint, id: number, nowMs: number): void {
  c.state = CreatureState.CHASE;
  c.targetId = id;
  c.targetX = p.x;
  c.targetZ = p.z;
  c.bestDistance = planar(p.x - c.x, p.z - c.z);
  c.bestSinceMs = nowMs;
  c.headTarget = 0;
  c.loseDistance = tierStats(c.tier).aggroRadius + HOSTILE_LOSE_SLACK;
}

/**
 * A hit by player `by` (Phase 9 part D): it makes that player the target from any distance
 * in any state but dying. A wind-up and its rest go on (planted); other states chase.
 */
export function provoke(
  c: Creature,
  by: number,
  fromX: number,
  fromZ: number,
  nowMs: number,
  stats: HostileStats,
): void {
  if (c.state === CreatureState.DYING) return;
  if (c.targetId !== by) {
    if (!isFighting(c)) stats.aggro++;
    c.targetId = by;
  }
  if (c.state === CreatureState.WINDUP || c.state === CreatureState.RECOVER) return;
  c.state = CreatureState.CHASE;
  c.targetX = fromX;
  c.targetZ = fromZ;
  c.bestDistance = planar(fromX - c.x, fromZ - c.z);
  c.bestSinceMs = nowMs;
  // A hit from farther than the lose radius (a rewound hit, a test) is not lost at once.
  c.loseDistance = Math.max(tierStats(c.tier).aggroRadius, c.bestDistance) + HOSTILE_LOSE_SLACK;
}

/**
 * The decision at the think rate: in `idle`, `wander`, or `return` back within the wander
 * leash, the nearest target within the aggro radius, at most `HOSTILE_SIGHT_DY` up or down
 * and in sight (eye to eye) is chased; a tie goes to the lower player id. Otherwise the
 * calm states as an animal's, without fleeing.
 */
export function thinkHostile(
  c: Creature,
  players: readonly PlayerPoint[],
  world: CreatureWorld,
  dt: number,
  nowMs: number,
  stats: HostileStats,
): void {
  if (c.state === CreatureState.DYING || isFighting(c)) return;
  const watching =
    c.state !== CreatureState.RETURN || planar(c.x - c.homeX, c.z - c.homeZ) <= c.species.leash;
  if (watching) {
    const radius = tierStats(c.tier).aggroRadius;
    const eye = c.y + c.height * CREATURE_EYE;
    let best = -1;
    let bestD = Infinity;
    let bestId = 0;
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      if (p.target !== true) continue;
      const d = planar(p.x - c.x, p.z - c.z);
      if (d > radius || Math.abs(p.y - c.y) > HOSTILE_SIGHT_DY) continue;
      const id = p.id ?? i;
      if (d > bestD || (d === bestD && id > bestId)) continue;
      // The ray only for a player that passed the cheap checks.
      if (!canSee(world, c.x, eye, c.z, p.x, p.y + PLAYER_EYE_HEIGHT, p.z)) continue;
      best = i;
      bestD = d;
      bestId = id;
    }
    if (best >= 0) {
      stats.aggro++;
      startChase(c, players[best], bestId, nowMs);
      return;
    }
  }
  thinkCalm(c, world, dt);
}

/** Turns the body towards (x, z) by at most `FACE_RATE · dt`. */
function face(c: Creature, x: number, z: number, dt: number): void {
  const dx = x - c.x;
  const dz = z - c.z;
  if (dx * dx + dz * dz < 1e-6) return;
  let delta = Math.atan2(dx, dz) - c.yaw;
  delta -= Math.round(delta / (Math.PI * 2)) * Math.PI * 2;
  const turn = FACE_RATE * dt;
  c.yaw += delta > turn ? turn : delta < -turn ? -turn : delta;
  c.yaw -= Math.round(c.yaw / (Math.PI * 2)) * Math.PI * 2;
}

/**
 * Every tick, before steering: the fight. A target that is no target any more, the chase
 * leash, the lose radius and the stuck clock end it (`giveUp`); a gap of at most
 * `SNARL_ENGAGE_GAP` after the rest starts the wind-up; its end is the slam, which strikes
 * when the target is still within `SNARL_STRIKE_REACH` and `SNARL_STRIKE_DY`.
 */
export function stepHostile(
  c: Creature,
  players: readonly PlayerPoint[],
  nowMs: number,
  dt: number,
  strikes: StrikeList,
  stats: HostileStats,
): void {
  if (!isFighting(c)) return;
  const p = targetOf(c, players);
  if (!p) {
    giveUp(c, stats);
    return;
  }
  const t = tierStats(c.tier);
  const distance = planar(p.x - c.x, p.z - c.z);
  if (distance > c.loseDistance) {
    giveUp(c, stats);
    return;
  }
  const gap = boxGap(c, p.x, p.z);
  switch (c.state) {
    case CreatureState.CHASE: {
      if (planar(c.x - c.homeX, c.z - c.homeZ) > HOSTILE_CHASE_LEASH) {
        giveUp(c, stats);
        return;
      }
      if (distance <= c.bestDistance - PROGRESS_STEP) {
        c.bestDistance = distance;
        c.bestSinceMs = nowMs;
      } else if (nowMs - c.bestSinceMs >= HOSTILE_STUCK_MS) {
        giveUp(c, stats);
        return;
      }
      c.targetX = p.x;
      c.targetZ = p.z;
      if (gap <= SNARL_ENGAGE_GAP) {
        // Close enough: stand (no pushing into the player); the stuck clock is reset.
        c.bestDistance = distance;
        c.bestSinceMs = nowMs;
        c.targetX = c.x;
        c.targetZ = c.z;
        face(c, p.x, p.z, dt);
        if (nowMs >= c.stateUntilMs) {
          c.state = CreatureState.WINDUP;
          c.windupStartMs = nowMs;
          c.stateUntilMs = nowMs + t.windupMs;
          c.vx = c.vz = 0;
        }
      }
      return;
    }
    case CreatureState.WINDUP:
      face(c, p.x, p.z, dt);
      if (nowMs < c.stateUntilMs) return;
      // The slam.
      c.slamMs = nowMs;
      c.windupStartMs = -1;
      if (gap <= SNARL_STRIKE_REACH && Math.abs(p.y - c.y) <= SNARL_STRIKE_DY) {
        strikes.push(c.id, c.targetId, t.damage);
        stats.strikes++;
      } else {
        stats.missed++;
      }
      c.state = CreatureState.RECOVER;
      c.stateUntilMs = nowMs + t.cooldownMs;
      return;
    case CreatureState.RECOVER:
      face(c, p.x, p.z, dt);
      if (nowMs < c.stateUntilMs) return;
      startChase(c, p, c.targetId, nowMs);
      return;
  }
}

/** Ends every fight on a player at once (the player died, Phase 9 part D AC2.5). */
export function forgetPlayer(c: Creature, player: number, stats: HostileStats): void {
  if (isFighting(c) && c.targetId === player) giveUp(c, stats);
}
