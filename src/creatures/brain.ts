// Creature behaviour: idle, wander, flee and return, decided a few times a second; the
// hostile states (chase, wind-up, recover) are decided in `src/enemies/hostile.ts`, the
// Cragkeeper's lunge in `src/guards/lunge.ts`.
import { CREATURE_LEASH_SLACK, CRAG_LUNGE_SPEED } from '../game/config';
import { TIER_STATS, type TierStats } from '../enemies/tiers';
import { hash2, hash32 } from '../util/rng';
import { toChunkCoord } from '../world/chunk';
import {
  type CreatureBody,
  type CreatureWorld,
  NO_ENTRY,
  boxHitsSolid,
  isStandingCell,
} from './creaturePhysics';
import { type CreatureGround, canEnterGround, standingInGround } from './ground';
import type { Species } from './species';
import { detour, detourAround } from '../guards/chamber';

/** Brain states; the numbers go into messages (9A2) for the gait. */
export const CreatureState = {
  IDLE: 0,
  WANDER: 1,
  FLEE: 2,
  RETURN: 3,
  /** Killed (Phase 9 part C): falls over, never moves or thinks, then is removed. */
  DYING: 4,
  /** Phase 9 part D (hostile species): after a target, at the tier's chase speed. */
  CHASE: 6,
  /** Standing still, rearing back, before the slam. */
  WINDUP: 7,
  /** Resting after a slam (the tier's cooldown). */
  RECOVER: 8,
  /** Phase 9 part E (the Cragkeeper): crouched, the aim locked, before the dash. */
  TELEGRAPH: 9,
  /** The dash along the locked line. */
  LUNGE: 10,
  /** Standing still after a dash. */
  DAZED: 11,
} as const;
export type CreatureStateId = (typeof CreatureState)[keyof typeof CreatureState];
/**
 * A room's creature row (Phase 9 part C2) says this instead of the brain state once per hit
 * since the last send: the guest tints it red. A kill is the brain state `DYING`.
 */
export const CREATURE_ROW_HURT = 5;
export const STATE_NAMES: readonly string[] = [
  'idle',
  'wander',
  'flee',
  'return',
  'dying',
  'hurt',
  'chase',
  'windup',
  'recover',
  'telegraph',
  'lunge',
  'dazed',
];

/** A position of a player, as the brain sees it. */
export interface PlayerPoint {
  x: number;
  y: number;
  z: number;
  /** The player's id for hostile creatures (Phase 9 part D); the solo player is 0. */
  id?: number;
  /**
   * Whether hostile creatures may notice and strike this player: Adventure, health on and
   * not dead (Phase 9 part D). Left out: false. Animals flee from every player.
   */
  target?: boolean;
}

/** Length of a horizontal vector (`Math.hypot` allocates in some tiers; this never does). */
export function planar(dx: number, dz: number): number {
  return Math.sqrt(dx * dx + dz * dz);
}

const SALT_MIND = 0x3b1d;
const IDLE_MIN_S = 2;
const IDLE_MAX_S = 6;
const WANDER_GIVE_UP_S = 8;
const WANDER_SHARE = 0.6;
const HEAD_TURN_CHANCE = 0.2;
const HEAD_TURN_MAX = 0.8;
const ARRIVED = 0.6;
/** Turning speed of the body, radians per second. */
const TURN_RATE = 6;
/** How far ahead a flee direction is judged (blocks). */
const FLEE_LOOK = 2;
const DIRECTIONS = 8;

/** One creature: physics body plus mind. Pooled by `CreatureSim`; never allocated per tick. */
export class Creature implements CreatureBody {
  id = 0;
  campId = 0;
  slot = 0;
  /** Index of the camp entry in the sim's list. */
  camp = -1;
  /** Camp centre (blocks). */
  homeX = 0;
  homeZ = 0;
  species!: Species; // set by `reset` before the creature is used
  life = 0;
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  width = 0;
  height = 0;
  hops = false;
  onGround = false;
  /** Position and yaw at the start of the last tick, for interpolation. */
  px = 0;
  py = 0;
  pz = 0;
  pyaw = 0;
  yaw = 0;
  headYaw = 0;
  headTarget = 0;
  /** Feet cell of the last ground the creature stood on. */
  groundY = 0;
  cells = 1;
  state: CreatureStateId = CreatureState.IDLE;
  /** Seconds left in the state (idle) or spent in it (wander). */
  timer = 0;
  targetX = 0;
  targetZ = 0;
  /** Flee direction (unit vector). */
  dirX = 0;
  dirZ = 0;
  blocked = 0;
  /** Blocked wanders in a row: the next target is chosen nearer the centre. */
  failures = 0;
  /** Where the creature stood when the stuck clock last restarted, and since when (ms). */
  stuckX = 0;
  stuckZ = 0;
  stuckSince = 0;
  rng = 0;
  /** The sim tick in which the creature appeared. */
  bornTick = 0;
  /** Whether the last tick snapped the creature (no interpolation, gait reset). */
  snapped = false;
  /** Health (Phase 9 part C); a new creature has its species' health. */
  health = 0;
  /**
   * Story 3 H1: the player ids that hit it since it was last whole (`CreatureSim.strikersOf`
   * reads them; a camp on a closed ground keeps its own).
   */
  readonly strikers = new Set<number>();
  /** Sim time (ms) until which the hit tint shows. */
  hurtUntilMs = -1;
  /** Sim time (ms) at which a dying creature is removed. */
  dyingUntilMs = -1;
  /** Sim time (ms) until which a hit creature flees from `panicX/Z`, whatever the distance. */
  panicUntilMs = -1;
  panicX = 0;
  panicZ = 0;
  /** Whether the panic is on in this tick (set by the sim before thinking). */
  panicking = false;
  /** A push from a hit: horizontal velocity until the creature lands again. */
  knocked = false;
  knockX = 0;
  knockZ = 0;
  /** Phase 9 part D: the camp's strength (animals 1) and a hostile creature's fight. */
  tier = 1;
  /** The player chased (`PlayerPoint.id`), or `NO_TARGET`. */
  targetId = NO_TARGET;
  /** Blocks per second while chasing (the tier's). */
  chaseSpeed = 0;
  /** Sim time (ms) at which the wind-up started (the bot's reaction, the drawn pose). */
  windupStartMs = -1;
  /** Sim time (ms) at which the wind-up or the rest ends. */
  stateUntilMs = -1;
  /** Sim time (ms) of the last slam (the drawn pose). */
  slamMs = -1;
  /** The nearest the chase came to its target (horizontal), and since when (ms). */
  bestDistance = 0;
  bestSinceMs = 0;
  /** The chase is lost beyond this horizontal distance to the target (blocks). */
  loseDistance = 0;
  /** The fight values of its species and tier (Phase 9 part E; set by `initHostile`). */
  fight: TierStats = TIER_STATS[1];
  /** Trial 1b: the closed ground of its camp, which it never leaves; null: open land. */
  ground: CreatureGround | null = null;
  /** A guard's chamber floor (feet y), or −1: it wanders only at that height (9E). */
  floorY = -1;
  /** A guard's chamber centre point (the log column's middle): it walks around it. */
  pillarX = 0;
  pillarZ = 0;
  /** Phase 9 part E, the lunge: when the telegraph started (−1: none), the locked aim. */
  telegraphStartMs = -1;
  aimX = 0;
  aimZ = 0;
  /** The dash: start, unit direction, length, its time limit and its last position. */
  dashX = 0;
  dashZ = 0;
  dashDirX = 0;
  dashDirZ = 0;
  dashLength = 0;
  dashStartMs = -1;
  dashUntilMs = -1;
  dashLastX = 0;
  dashLastZ = 0;
  /** When the last dash ended (the dazed pose), −1: none. */
  dashEndMs = -1;
  /** The next telegraph may start at this time (sim ms). */
  lungeReadyMs = 0;

  reset(
    species: Species,
    id: number,
    campId: number,
    slot: number,
    life: number,
    seed: number,
  ): void {
    this.species = species;
    this.id = id;
    this.campId = campId;
    this.slot = slot;
    this.life = life;
    this.width = species.box.width;
    this.height = species.box.height;
    this.cells = Math.ceil(species.box.height - 1e-6);
    this.hops = species.gait === 'hop';
    this.vx = this.vy = this.vz = 0;
    this.onGround = false;
    this.state = CreatureState.IDLE;
    this.timer = 0;
    this.blocked = 0;
    this.failures = 0;
    this.headYaw = this.headTarget = 0;
    this.snapped = true;
    this.health = species.health;
    this.hurtUntilMs = this.dyingUntilMs = this.panicUntilMs = -1;
    this.panicking = false;
    this.knocked = false;
    this.knockX = this.knockZ = 0;
    this.tier = 1;
    this.targetId = NO_TARGET;
    this.chaseSpeed = 0;
    this.windupStartMs = this.stateUntilMs = this.slamMs = -1;
    this.bestDistance = 0;
    this.bestSinceMs = 0;
    this.loseDistance = 0;
    this.fight = TIER_STATS[1];
    this.floorY = -1;
    this.ground = null;
    this.telegraphStartMs = this.dashStartMs = this.dashUntilMs = this.dashEndMs = -1;
    this.aimX = this.aimZ = 0;
    this.dashX = this.dashZ = this.dashDirX = this.dashDirZ = this.dashLength = 0;
    this.dashLastX = this.dashLastZ = 0;
    this.lungeReadyMs = 0;
    // Ids exceed 32 bits: both halves go into the seed.
    this.rng = hash32(
      hash2(seed ^ SALT_MIND, id % 2 ** 32, Math.floor(id / 2 ** 32)) ^
        Math.imul(life + 1, 0x9e3779b1),
    );
  }

  /** mulberry32 on the creature's own state: floats in [0, 1). */
  random(): number {
    this.rng = (this.rng + 0x6d2b79f5) >>> 0;
    let t = this.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

/** `Creature.targetId` of a creature that chases nobody. */
export const NO_TARGET = -1;

/** Index of the nearest player and its distance², through the out object (no allocation). */
const nearest = { index: -1, d2: Infinity };

function findNearest(c: Creature, players: readonly PlayerPoint[]): void {
  nearest.index = -1;
  nearest.d2 = Infinity;
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    const dz = p.z - c.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < nearest.d2) {
      nearest.d2 = d2;
      nearest.index = i;
    }
  }
}

function toIdle(c: Creature): void {
  c.state = CreatureState.IDLE;
  c.timer = IDLE_MIN_S + c.random() * (IDLE_MAX_S - IDLE_MIN_S);
}

/** A hashed standing point within the leash (nearer the centre after failures), or false. */
function pickWanderTarget(c: Creature, world: CreatureWorld): boolean {
  const leash = c.species.leash / (1 + c.failures);
  for (let attempt = 0; attempt < 4; attempt++) {
    const a = c.random() * Math.PI * 2;
    const r = Math.sqrt(c.random()) * leash;
    const tx = Math.floor(c.homeX + Math.cos(a) * r);
    const tz = Math.floor(c.homeZ + Math.sin(a) * r);
    if (!world.isLoaded(toChunkCoord(tx), toChunkCoord(tz))) continue;
    if (c.floorY >= 0) {
      // A guard (Phase 9 part E) wanders on its chamber's floor only, where its box fits.
      if (!isStandingCell(world, tx, c.floorY, tz, c.cells)) continue;
      if (boxHitsSolid(world, tx + 0.5, c.floorY, tz + 0.5, c.width, c.height)) continue;
    } else if (
      standingInGround(c.ground, world, tx, tz, c.groundY + 3, c.groundY - 4, c.cells) === NO_ENTRY
    ) {
      continue;
    }
    c.targetX = tx + 0.5;
    c.targetZ = tz + 0.5;
    return true;
  }
  return false;
}

/** The best of eight directions away from the player that the terrain rules allow. */
function chooseFlee(c: Creature, world: CreatureWorld, px: number, pz: number): void {
  const limit = c.species.leash + CREATURE_LEASH_SLACK;
  let best = -Infinity;
  c.dirX = 0;
  c.dirZ = 0;
  const fx = Math.floor(c.x);
  const fz = Math.floor(c.z);
  for (let k = 0; k < DIRECTIONS; k++) {
    const a = (k / DIRECTIONS) * Math.PI * 2;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const nx = c.x + dx * FLEE_LOOK;
    const nz = c.z + dz * FLEE_LOOK;
    if (planar(nx - c.homeX, nz - c.homeZ) > limit) continue;
    const sx = Math.floor(c.x + dx * 0.75);
    const sz = Math.floor(c.z + dz * 0.75);
    if (
      (sx !== fx || sz !== fz) &&
      canEnterGround(c.ground, world, fx, c.groundY, fz, sx, sz, c.cells) === NO_ENTRY
    ) {
      continue;
    }
    const score = planar(nx - px, nz - pz);
    if (score > best) {
      best = score;
      c.dirX = dx;
      c.dirZ = dz;
    }
  }
}

/**
 * Decides the state at `CREATURE_THINK_HZ`. `dt` is the time since the last decision.
 * Players are plain positions; a flying player counts as one who walks.
 */
export function think(
  c: Creature,
  players: readonly PlayerPoint[],
  world: CreatureWorld,
  dt: number,
): void {
  const sp = c.species;
  if (c.state === CreatureState.DYING) return;
  // A hit creature flees from where the hit came from, whatever the distance (9C).
  if (c.panicking) {
    c.state = CreatureState.FLEE;
    chooseFlee(c, world, c.panicX, c.panicZ);
    return;
  }
  findNearest(c, players);
  const d = Math.sqrt(nearest.d2);
  if (
    nearest.index >= 0 &&
    (d < sp.fleeRadius || (c.state === CreatureState.FLEE && d <= sp.calmRadius))
  ) {
    const p = players[nearest.index];
    c.state = CreatureState.FLEE;
    chooseFlee(c, world, p.x, p.z);
    return;
  }
  if (c.state === CreatureState.FLEE) toIdle(c);
  thinkCalm(c, world, dt);
}

/**
 * The calm part of a decision: back to the camp beyond the leash, idle and wander. Shared
 * by animals (after the flee check) and hostile creatures (after the aggro check).
 */
export function thinkCalm(c: Creature, world: CreatureWorld, dt: number): void {
  const sp = c.species;
  const home = planar(c.x - c.homeX, c.z - c.homeZ);
  if (c.state !== CreatureState.RETURN && home > sp.leash + CREATURE_LEASH_SLACK) {
    c.state = CreatureState.RETURN;
    c.targetX = c.homeX;
    c.targetZ = c.homeZ;
    c.blocked = 0;
    c.timer = 0;
  }
  switch (c.state) {
    case CreatureState.IDLE:
      c.timer -= dt;
      if (c.random() < HEAD_TURN_CHANCE) c.headTarget = (c.random() * 2 - 1) * HEAD_TURN_MAX;
      if (c.timer > 0) return;
      if (c.random() < WANDER_SHARE && pickWanderTarget(c, world)) {
        c.state = CreatureState.WANDER;
        c.timer = 0;
        c.blocked = 0;
        c.headTarget = 0;
      } else {
        toIdle(c);
      }
      return;
    case CreatureState.WANDER: {
      c.timer += dt;
      const arrived = planar(c.targetX - c.x, c.targetZ - c.z) < ARRIVED;
      if (arrived) c.failures = 0;
      if (c.blocked >= 2) c.failures = Math.min(c.failures + 1, 3);
      if (arrived || c.timer > WANDER_GIVE_UP_S || c.blocked >= 2) toIdle(c);
      return;
    }
    case CreatureState.RETURN:
      if (home < sp.leash / 2) toIdle(c);
      return;
  }
}

/** The push of a hit: its velocity, minus the axes that would enter a forbidden column. */
function steerKnock(c: Creature, world: CreatureWorld, dt: number): void {
  let vx = c.knockX;
  let vz = c.knockZ;
  const fx = Math.floor(c.x);
  const fz = Math.floor(c.z);
  const nx = Math.floor(c.x + vx * dt * 2);
  const nz = Math.floor(c.z + vz * dt * 2);
  if (nx !== fx && canEnterGround(c.ground, world, fx, c.groundY, fz, nx, fz, c.cells) === NO_ENTRY)
    vx = 0;
  if (nz !== fz && canEnterGround(c.ground, world, fx, c.groundY, fz, fx, nz, c.cells) === NO_ENTRY)
    vz = 0;
  if (
    vx !== 0 &&
    vz !== 0 &&
    nx !== fx &&
    nz !== fz &&
    canEnterGround(c.ground, world, fx, c.groundY, fz, nx, nz, c.cells) === NO_ENTRY
  ) {
    if (Math.abs(vx) > Math.abs(vz)) vz = 0;
    else vx = 0;
  }
  c.vx = vx;
  c.vz = vz;
}

/**
 * The dash (Phase 9 part E): along the locked line, never turning, no farther than its
 * length; a column the terrain rules forbid stops it (the lunge step then ends it).
 */
function steerDash(c: Creature, world: CreatureWorld, dt: number): void {
  const left = c.dashLength - planar(c.x - c.dashX, c.z - c.dashZ);
  const speed = left <= 0 ? 0 : Math.min(CRAG_LUNGE_SPEED, left / dt);
  let vx = c.dashDirX * speed;
  let vz = c.dashDirZ * speed;
  if (speed > 0 && c.onGround) {
    const fx = Math.floor(c.x);
    const fz = Math.floor(c.z);
    const nx = Math.floor(c.x + vx * dt);
    const nz = Math.floor(c.z + vz * dt);
    if (
      (nx !== fx &&
        canEnterGround(c.ground, world, fx, c.groundY, fz, nx, fz, c.cells) === NO_ENTRY) ||
      (nz !== fz &&
        canEnterGround(c.ground, world, fx, c.groundY, fz, fx, nz, c.cells) === NO_ENTRY) ||
      (nx !== fx &&
        nz !== fz &&
        canEnterGround(c.ground, world, fx, c.groundY, fz, nx, nz, c.cells) === NO_ENTRY)
    ) {
      vx = 0;
      vz = 0;
      c.blocked++;
    }
  }
  c.vx = vx;
  c.vz = vz;
}

/** Sets the creature's velocity for this tick from its state, within the terrain rules. */
export function steer(c: Creature, world: CreatureWorld, dt: number): void {
  let dx = 0;
  let dz = 0;
  let speed = 0;
  if (c.state === CreatureState.DYING) {
    // Falls over where it stands; gravity still holds it to the ground.
    c.vx = 0;
    c.vz = 0;
    return;
  }
  if (c.knocked) {
    // The push of a hit, by the in-air rule below: never into a forbidden column.
    steerKnock(c, world, dt);
    return;
  }
  if (
    c.state === CreatureState.WINDUP ||
    c.state === CreatureState.RECOVER ||
    c.state === CreatureState.TELEGRAPH ||
    c.state === CreatureState.DAZED
  ) {
    // Planted: no move (the hostile step turns it to face its target).
    c.vx = 0;
    c.vz = 0;
    return;
  }
  if (c.state === CreatureState.LUNGE) {
    steerDash(c, world, dt);
    return;
  }
  if (c.state === CreatureState.FLEE) {
    dx = c.dirX;
    dz = c.dirZ;
    speed = c.species.fleeSpeed;
  } else if (c.state === CreatureState.CHASE) {
    // Towards the target's last position (the hostile step sets it each tick); a guard
    // walks around its chamber's pillar (Phase 9 part E).
    let gx = c.targetX;
    let gz = c.targetZ;
    if (c.floorY >= 0 && detourAround(c.pillarX, c.pillarZ, c.x, c.z, gx, gz)) {
      gx = detour.x;
      gz = detour.z;
    }
    const tx = gx - c.x;
    const tz = gz - c.z;
    const len = planar(tx, tz);
    if (len > 1e-3) {
      dx = tx / len;
      dz = tz / len;
      speed = c.chaseSpeed;
    }
  } else if (c.state === CreatureState.WANDER || c.state === CreatureState.RETURN) {
    let gx = c.targetX;
    let gz = c.targetZ;
    if (c.floorY >= 0 && detourAround(c.pillarX, c.pillarZ, c.x, c.z, gx, gz)) {
      gx = detour.x;
      gz = detour.z;
    }
    const tx = gx - c.x;
    const tz = gz - c.z;
    const len = planar(tx, tz);
    if (len > 1e-3) {
      dx = tx / len;
      dz = tz / len;
      speed = c.species.walkSpeed * (len < 1 ? Math.max(0.3, len) : 1);
    }
  }
  let vx = dx * speed;
  let vz = dz * speed;
  if (speed > 0 && c.onGround) {
    // The column the centre would enter next tick must be allowed, per axis.
    const fx = Math.floor(c.x);
    const fz = Math.floor(c.z);
    const nx = Math.floor(c.x + vx * dt * 2);
    const nz = Math.floor(c.z + vz * dt * 2);
    let blocked = false;
    if (
      nx !== fx &&
      canEnterGround(c.ground, world, fx, c.groundY, fz, nx, fz, c.cells) === NO_ENTRY
    ) {
      vx = 0;
      blocked = true;
    }
    if (
      nz !== fz &&
      canEnterGround(c.ground, world, fx, c.groundY, fz, fx, nz, c.cells) === NO_ENTRY
    ) {
      vz = 0;
      blocked = true;
    }
    if (
      vx !== 0 &&
      vz !== 0 &&
      nx !== fx &&
      nz !== fz &&
      canEnterGround(c.ground, world, fx, c.groundY, fz, nx, nz, c.cells) === NO_ENTRY
    ) {
      // Diagonal: keep the larger axis.
      if (Math.abs(vx) > Math.abs(vz)) vz = 0;
      else vx = 0;
      blocked = true;
    }
    if (blocked) c.blocked++;
  } else if (!c.onGround) {
    // In the air (a hop, a fall): keep going, but never steer into a forbidden column.
    const fx = Math.floor(c.x);
    const fz = Math.floor(c.z);
    const nx = Math.floor(c.x + vx * dt * 2);
    const nz = Math.floor(c.z + vz * dt * 2);
    if (
      nx !== fx &&
      canEnterGround(c.ground, world, fx, c.groundY, fz, nx, fz, c.cells) === NO_ENTRY
    )
      vx = 0;
    if (
      nz !== fz &&
      canEnterGround(c.ground, world, fx, c.groundY, fz, fx, nz, c.cells) === NO_ENTRY
    )
      vz = 0;
    // Hostile species check the diagonal too: a fall off a ledge in a chase must not carry it
    // round a corner into a pit (Balance 1a; animals keep their 9A paths, report).
    if (
      c.species.hostile &&
      vx !== 0 &&
      vz !== 0 &&
      nx !== fx &&
      nz !== fz &&
      canEnterGround(c.ground, world, fx, c.groundY, fz, nx, nz, c.cells) === NO_ENTRY
    ) {
      if (Math.abs(vx) > Math.abs(vz)) vz = 0;
      else vx = 0;
    }
  }
  c.vx = vx;
  c.vz = vz;
  if (vx !== 0 || vz !== 0) {
    const want = Math.atan2(vx, vz);
    let delta = want - c.yaw;
    delta -= Math.round(delta / (Math.PI * 2)) * Math.PI * 2;
    const turn = TURN_RATE * dt;
    c.yaw += Math.max(-turn, Math.min(turn, delta));
    c.yaw -= Math.round(c.yaw / (Math.PI * 2)) * Math.PI * 2;
  }
  c.headYaw += (c.headTarget - c.headYaw) * Math.min(1, dt * 4);
}
