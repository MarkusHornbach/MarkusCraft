// The hostile brain (Phase 9 part D): aggro, chase, wind-up, slam, recover and give-up; the
// Cragkeeper's lunge (Phase 9 part E) through `src/guards/lunge.ts`.
import {
  CAMP_WINDUP_GAP_MS,
  GROUND_BACK_OFF,
  GUARD_LOSE_DY,
  HOSTILE_CHASE_LEASH,
  HOSTILE_LOSE_SLACK,
  HOSTILE_SIGHT_DY,
  HOSTILE_STUCK_MS,
  PLAYER_EYE_HEIGHT,
  PLAYER_WIDTH,
  SNARL_ENGAGE_GAP,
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
import { type CreatureGround, feetInGround } from '../creatures/ground';
import { fightStats } from '../guards/stats';
import { type LungeCounters, lungeWanted, startTelegraph, stepLunge } from '../guards/lunge';
import { canSee } from './sight';
import type { StrikeList } from './strikes';

/** A creature's eye, as a share of its box height. */
const CREATURE_EYE = 0.85;
/** Turning speed while planted, radians per second. */
const FACE_RATE = 8;
/** A chase counts as progress when it got this much closer (blocks). */
const PROGRESS_STEP = 1;

/** Trial 1b: what a story changes about hostile creatures (`StoryRules`); null: nothing. */
export interface HostileRules {
  /**
   * A chase without getting closer ends after this long (ms). With it a target out of strike
   * height counts as not reached, and a hit does not start the clock again: striking from a
   * pillar wins nothing.
   */
  readonly stuckMs: number;
}

/** Counters of the hostile part (tests, the bot's report); the lunge's since 9E. */
export interface HostileStats extends LungeCounters {
  /** Chases started by sight or by a hit. */
  aggro: number;
  /** The part of `aggro` started by guards (Phase 9 part E1). */
  guardAggro: number;
  /** Slams that struck, and slams whose target was out of reach. */
  strikes: number;
  missed: number;
  /** Chases given up (leash, lost, stuck, no target). */
  giveUps: number;
  /** The part of `aggro` started by a camp mate's fight (Balance 1, `pullMate`). */
  campPulls: number;
}

/**
 * What a camp shares in a fight (Balance 1): the time its last wind-up or telegraph
 * started, so the next waits `CAMP_WINDUP_GAP_MS`.
 */
export interface CampFight {
  lastWindupMs: number;
}

export function emptyHostileStats(): HostileStats {
  return {
    aggro: 0,
    guardAggro: 0,
    strikes: 0,
    missed: 0,
    giveUps: 0,
    campPulls: 0,
    lunges: 0,
    lungeStrikes: 0,
    lungeMisses: 0,
  };
}

/** Whether a creature is in one of the fight states (it has a target). */
export function isFighting(c: Creature): boolean {
  return (
    c.state === CreatureState.CHASE ||
    c.state === CreatureState.WINDUP ||
    c.state === CreatureState.RECOVER ||
    c.state === CreatureState.TELEGRAPH ||
    c.state === CreatureState.LUNGE ||
    c.state === CreatureState.DAZED
  );
}

/**
 * A new hostile creature of a camp's tier: its species' fight values (the Cragkeeper's from
 * `src/guards/stats.ts`), health, chase speed and its box (a Snarlstump 1.2× at tier 2).
 */
export function initHostile(c: Creature, tier: number): void {
  const t = fightStats(c.species.id, tier);
  c.fight = t;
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
  c.health = c.fight.health;
  c.state = CreatureState.RETURN;
  c.targetX = c.homeX;
  c.targetZ = c.homeZ;
  c.blocked = 0;
  c.timer = 0;
  c.windupStartMs = -1;
  c.telegraphStartMs = -1;
  c.vx = c.vz = 0;
}

function startChase(c: Creature, p: PlayerPoint, id: number, nowMs: number, resume = false): void {
  c.state = CreatureState.CHASE;
  c.targetId = id;
  c.targetX = p.x;
  c.targetZ = p.z;
  // A guard resuming its chase after a rest or a daze keeps its stuck clock (Phase 9 part E):
  // standing below a target it cannot reach must end in a give-up.
  if (!resume || c.fight.lunge === null) {
    c.bestDistance = planar(p.x - c.x, p.z - c.z);
    c.bestSinceMs = nowMs;
  }
  c.headTarget = 0;
  c.loseDistance = c.fight.aggroRadius + HOSTILE_LOSE_SLACK;
}

/**
 * Balance 1: a camp mate pulled into a fight its mate `leader` just started: an awake,
 * calm creature of the same camp chases the same target (counted as aggro and a pull). The
 * ordinary give-up rules hold from here on.
 */
export function pullMate(c: Creature, leader: Creature, nowMs: number, stats: HostileStats): void {
  if (c.state === CreatureState.DYING || isFighting(c)) return;
  stats.aggro++;
  stats.campPulls++;
  if (c.fight.lunge !== null) stats.guardAggro++;
  c.state = CreatureState.CHASE;
  c.targetId = leader.targetId;
  c.targetX = leader.targetX;
  c.targetZ = leader.targetZ;
  c.bestDistance = planar(c.targetX - c.x, c.targetZ - c.z);
  c.bestSinceMs = nowMs;
  c.headTarget = 0;
  c.loseDistance = Math.max(c.fight.aggroRadius, c.bestDistance) + HOSTILE_LOSE_SLACK;
}

/** Whether a camp lets one of its creatures start a wind-up or telegraph now (Balance 1). */
function campReady(camp: CampFight | null, nowMs: number): boolean {
  return camp === null || nowMs - camp.lastWindupMs >= CAMP_WINDUP_GAP_MS;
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
  rules: HostileRules | null = null,
): void {
  if (c.state === CreatureState.DYING) return;
  const retarget = c.targetId !== by;
  if (retarget) {
    if (!isFighting(c)) {
      stats.aggro++;
      if (c.fight.lunge !== null) stats.guardAggro++;
    }
    c.targetId = by;
  }
  // Planted states, the dash and the daze go on; only the calm states and a chase restart.
  if (c.state !== CreatureState.CHASE && isFighting(c)) return;
  // A guard's chase of the same hitter keeps its stuck clock: hits from a step it cannot
  // reach never hold it there (Phase 9 part E).
  const keepsClock = c.fight.lunge !== null || rules !== null;
  if (c.state === CreatureState.CHASE && keepsClock && !retarget) return;
  c.state = CreatureState.CHASE;
  c.targetX = fromX;
  c.targetZ = fromZ;
  c.bestDistance = planar(fromX - c.x, fromZ - c.z);
  c.bestSinceMs = nowMs;
  // A hit from farther than the lose radius (a rewound hit, a test) is not lost at once.
  c.loseDistance = Math.max(c.fight.aggroRadius, c.bestDistance) + HOSTILE_LOSE_SLACK;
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
    const radius = c.fight.aggroRadius;
    const eye = c.y + c.height * CREATURE_EYE;
    let best = -1;
    let bestD = Infinity;
    let bestId = 0;
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      if (p.target !== true) continue;
      if (c.ground !== null && !feetInGround(c.ground, p)) continue;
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
      if (c.fight.lunge !== null) stats.guardAggro++;
      startChase(c, players[best], bestId, nowMs);
      return;
    }
  }
  if (c.ground !== null && backsOff(c, c.ground, players)) return;
  thinkCalm(c, world, dt);
}

/**
 * Trial 1b: a calm creature of a closed ground does not stand at its edge before a player
 * outside it, whom it may not answer: it walks back to the camp's centre.
 */
function backsOff(c: Creature, ground: CreatureGround, players: readonly PlayerPoint[]): boolean {
  if (planar(c.x - c.homeX, c.z - c.homeZ) < c.species.leash / 2) return false;
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (p.target !== true || feetInGround(ground, p)) continue;
    if (planar(p.x - c.x, p.z - c.z) > GROUND_BACK_OFF) continue;
    c.state = CreatureState.RETURN;
    c.targetX = c.homeX;
    c.targetZ = c.homeZ;
    c.blocked = 0;
    return true;
  }
  return false;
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
 * when the target is still within `SNARL_STRIKE_REACH` and the species' strike height. A
 * creature with a lunge (the Cragkeeper) starts one from the chase in its gap band; a guard
 * gives up at once when its target climbs `GUARD_LOSE_DY` above its floor, and time with
 * the target out of strike height counts as no progress. A creature of a `camp` waits for
 * the camp's wind-up gap (Balance 1).
 */
export function stepHostile(
  c: Creature,
  players: readonly PlayerPoint[],
  nowMs: number,
  dt: number,
  strikes: StrikeList,
  stats: HostileStats,
  world: CreatureWorld | null = null,
  camp: CampFight | null = null,
  rules: HostileRules | null = null,
): void {
  if (!isFighting(c)) return;
  const p = targetOf(c, players);
  if (!p) {
    giveUp(c, stats);
    return;
  }
  // Trial 1b: out of its ground, out of the fight.
  if (c.ground !== null && !feetInGround(c.ground, p)) {
    giveUp(c, stats);
    return;
  }
  const t = c.fight;
  const distance = planar(p.x - c.x, p.z - c.z);
  if (distance > c.loseDistance) {
    giveUp(c, stats);
    return;
  }
  if (c.floorY >= 0 && p.y - c.floorY > GUARD_LOSE_DY) {
    giveUp(c, stats);
    return;
  }
  const gap = boxGap(c, p.x, p.z);
  // A Cragkeeper cannot reach a target out of its strike height: no progress (9E); nor can any
  // creature under a story's stuck rule (Trial 1b).
  const reachable = (t.lunge === null && rules === null) || Math.abs(p.y - c.y) <= t.strikeDy;
  switch (c.state) {
    case CreatureState.CHASE: {
      if (planar(c.x - c.homeX, c.z - c.homeZ) > HOSTILE_CHASE_LEASH) {
        giveUp(c, stats);
        return;
      }
      if (reachable && distance <= c.bestDistance - PROGRESS_STEP) {
        c.bestDistance = distance;
        c.bestSinceMs = nowMs;
      } else if (nowMs - c.bestSinceMs >= (rules?.stuckMs ?? HOSTILE_STUCK_MS)) {
        giveUp(c, stats);
        return;
      }
      c.targetX = p.x;
      c.targetZ = p.z;
      if (gap <= SNARL_ENGAGE_GAP) {
        // Close enough: stand (no pushing into the player); the stuck clock is reset.
        if (reachable) {
          c.bestDistance = distance;
          c.bestSinceMs = nowMs;
        }
        c.targetX = c.x;
        c.targetZ = c.z;
        face(c, p.x, p.z, dt);
        // Balance 1: one wind-up per camp per `CAMP_WINDUP_GAP_MS`; else it waits planted.
        if (nowMs >= c.stateUntilMs && reachable && campReady(camp, nowMs)) {
          if (camp !== null) camp.lastWindupMs = nowMs;
          c.state = CreatureState.WINDUP;
          c.windupStartMs = nowMs;
          c.stateUntilMs = nowMs + t.windupMs;
          c.vx = c.vz = 0;
        }
        return;
      }
      if (
        lungeWanted(c, p, gap, nowMs) &&
        campReady(camp, nowMs) &&
        (world === null ||
          canSee(world, c.x, c.y + c.height * CREATURE_EYE, c.z, p.x, p.y + PLAYER_EYE_HEIGHT, p.z))
      ) {
        startTelegraph(c, p, nowMs, stats);
        if (camp !== null) camp.lastWindupMs = nowMs;
        // The telegraph is a chance to strike: the stuck clock starts again after it.
        c.bestDistance = distance;
        c.bestSinceMs = nowMs;
      }
      return;
    }
    case CreatureState.WINDUP:
      face(c, p.x, p.z, dt);
      if (nowMs < c.stateUntilMs) return;
      // The slam.
      c.slamMs = nowMs;
      c.windupStartMs = -1;
      if (gap <= SNARL_STRIKE_REACH && Math.abs(p.y - c.y) <= t.strikeDy) {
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
      startChase(c, p, c.targetId, nowMs, true);
      return;
    case CreatureState.TELEGRAPH:
    case CreatureState.LUNGE:
    case CreatureState.DAZED:
      if (stepLunge(c, p, gap, nowMs, strikes, stats)) {
        startChase(c, p, c.targetId, nowMs, true);
        // A new wind-up may start at once.
        c.stateUntilMs = nowMs;
      }
      return;
  }
}

/** Ends every fight on a player at once (the player died, Phase 9 part D AC2.5). */
export function forgetPlayer(c: Creature, player: number, stats: HostileStats): void {
  if (isFighting(c) && c.targetId === player) giveUp(c, stats);
}
