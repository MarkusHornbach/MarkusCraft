// Test helper: the hostile soak (Phase 9 part D1): the ring-1 hostile camps of a world,
// simulated with two scripted target players walking through them; the terrain rules each
// tick, and every strike within reach.
import { CreatureState } from '../creatures/brain';
import { type Camp, campPlanner } from '../creatures/camps';
import { CREATURE_DT, CreatureSim } from '../creatures/CreatureSim';
import { boxHitsSolid, creatureWorldOf } from '../creatures/creaturePhysics';
import { boxGap, isFighting } from '../enemies/hostile';
import { isHostileCampId } from '../enemies/hostileCamps';
import {
  CREATURE_LEASH_SLACK,
  CREATURE_MAX_DROP,
  HOSTILE_CHASE_LEASH,
  SAFE_RADIUS,
  SNARL_STRIKE_REACH,
  WALK_SPEED,
} from '../game/config';
import { toChunkCoord } from '../world/chunk';
import type { WorldGen } from '../world/generation/worldOptions';
import { World } from '../world/World';

export interface HostileSoakResult {
  camps: number;
  spawned: number;
  stuck: number;
  strikes: number;
  aggro: number;
  giveUps: number;
  /** Creature ticks checked. */
  ticks: number;
  lightErrors: number;
  violations: string[];
}

/** Hostile camps within this of the spawn take part (ring 1 starts at `SAFE_RADIUS`). */
const SOAK_RADIUS = SAFE_RADIUS + 96;
/** Chunks generated around each camp: the chase leash and a margin. */
const SOAK_CHUNK_REACH = HOSTILE_CHASE_LEASH + 24;
/** Simulated seconds the players spend at each camp before they go on to the next. */
const STAY_S = 180;
/** Seconds of every minute the near player stands still. */
const STAND_S = 20;
/** A float's slack on the strike reach. */
const EPS = 1e-6;

/** Runs the soak on one world for `minutes` of simulation time. */
export function soakHostile(seed: number, gen: WorldGen, minutes: number): HostileSoakResult {
  const planner = campPlanner(seed, gen);
  const { x: sx, z: sz } = planner.spawn;
  const r = SOAK_RADIUS;
  const all: Camp[] = [];
  planner.campsIn(sx - r, sz - r, sx + r, sz + r, all);
  const camps = all.filter(
    (c) => isHostileCampId(c.id) && Math.hypot(c.x - sx, c.z - sz) <= r && c.tier === 1,
  );
  const world = new World(seed, gen);
  for (const c of camps) {
    const cx0 = toChunkCoord(c.x - SOAK_CHUNK_REACH);
    const cx1 = toChunkCoord(c.x + SOAK_CHUNK_REACH);
    const cz0 = toChunkCoord(c.z - SOAK_CHUNK_REACH);
    const cz1 = toChunkCoord(c.z + SOAK_CHUNK_REACH);
    for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) world.generate(cx, cz);
  }
  const view = creatureWorldOf(world);
  const sim = new CreatureSim(planner, { cap: 512 });
  // Two targets: one circles close through the camp, one wider the other way round.
  const a = { x: 0, y: 70, z: 0, id: 1, target: true };
  const b = { x: 0, y: 70, z: 0, id: 2, target: true };
  const players = [a, b];
  const ticks = Math.round((minutes * 60) / CREATURE_DT);
  const violations: string[] = [];
  const lastGround = new Map<number, number>();
  let checked = 0;
  let strikes = 0;
  const note = (text: string): void => {
    if (violations.length < 20) violations.push(text);
  };
  const place = (p: { x: number; y: number; z: number }, x: number, z: number): void => {
    p.x = x;
    p.z = z;
    p.y = world.surfaceY(Math.floor(x), Math.floor(z)) + 1;
  };
  for (let t = 0; t < ticks && camps.length > 0; t++) {
    const s = t * CREATURE_DT;
    const at = Math.floor(s / STAY_S);
    const ca = camps[at % camps.length];
    const cb = camps[(at + 1) % camps.length];
    // Walking speed on the circle: the angle grows by speed / radius. The near player
    // stands still for the first `STAND_S` of every minute (on a camp change it moves on),
    // so slams land.
    const standing = s % 60 < STAND_S && Math.floor((s - (s % 60)) / STAY_S) === at;
    if (!standing || t === 0) {
      place(
        a,
        ca.x + 0.5 + Math.cos((s * WALK_SPEED) / 6) * 6,
        ca.z + 0.5 + Math.sin((s * WALK_SPEED) / 6) * 6,
      );
    }
    place(
      b,
      cb.x + 0.5 + Math.cos((-s * WALK_SPEED) / 14) * 14,
      cb.z + 0.5 + Math.sin((-s * WALK_SPEED) / 14) * 14,
    );
    sim.step((t + 1) * CREATURE_DT * 1000, players, view);
    for (let i = 0; i < sim.strikes.count; i++) {
      const strike = sim.strikes.items[i];
      strikes++;
      const p = strike.player === a.id ? a : b;
      let found = false;
      for (let k = 0; k < sim.count; k++) {
        const c = sim.creatures[k];
        if (c.id !== strike.creature) continue;
        found = true;
        const gap = boxGap(c, p.x, p.z);
        if (gap > SNARL_STRIKE_REACH + EPS)
          note(`strike beyond reach (${gap.toFixed(2)}) tick ${t}`);
      }
      if (!found) note(`strike by a creature not active, tick ${t}`);
    }
    for (let i = 0; i < sim.count; i++) {
      const c = sim.creatures[i];
      checked++;
      const fx = Math.floor(c.x);
      const fy = Math.floor(c.y + 1e-6);
      const fz = Math.floor(c.z);
      const where = `${c.species.name} ${c.id} at ${c.x.toFixed(2)},${c.y.toFixed(2)},${c.z.toFixed(2)} tick ${t}`;
      if (!world.hasChunk(toChunkCoord(c.x), toChunkCoord(c.z))) note(`unloaded: ${where}`);
      if (view.isWaterAt(fx, fy, fz)) note(`water: ${where}`);
      if (boxHitsSolid(view, c.x, c.y, c.z, c.width, c.height)) note(`inside a block: ${where}`);
      const home = Math.hypot(c.x - c.homeX, c.z - c.homeZ);
      const limit =
        isFighting(c) || c.state === CreatureState.RETURN
          ? HOSTILE_CHASE_LEASH + 1
          : c.species.leash + CREATURE_LEASH_SLACK + 0.5;
      if (home > limit) note(`beyond the leash (${home.toFixed(1)}): ${where}`);
      if (c.snapped || c.bornTick === sim.ticks) lastGround.delete(c.id);
      if (c.onGround) {
        const before = lastGround.get(c.id);
        if (before !== undefined && fy - before > 1) note(`stepped up ${fy - before}: ${where}`);
        if (before !== undefined && before - fy > CREATURE_MAX_DROP) {
          note(`dropped ${before - fy}: ${where}`);
        }
        lastGround.set(c.id, fy);
      }
    }
  }
  return {
    camps: camps.length,
    spawned: sim.stats.spawned,
    stuck: sim.stats.stuck,
    strikes,
    aggro: sim.stats.aggro,
    giveUps: sim.stats.giveUps,
    ticks: checked,
    lightErrors: world.verifyLight(),
    violations,
  };
}
