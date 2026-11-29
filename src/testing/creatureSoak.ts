// Test helper: the creature soak (Phase 9A1 AC3.1): every camp near the spawn of a world,
// simulated for minutes with scripted players walking by, checking the terrain rules each tick.
import { CreatureState } from '../creatures/brain';
import { type Camp, campPlanner } from '../creatures/camps';
import { CREATURE_DT, CreatureSim } from '../creatures/CreatureSim';
import { boxHitsSolid, creatureWorldOf } from '../creatures/creaturePhysics';
import { CHUNK_SIZE, CREATURE_LEASH_SLACK, CREATURE_MAX_DROP } from '../game/config';
import { toChunkCoord } from '../world/chunk';
import type { WorldGen } from '../world/generation/worldOptions';
import { World } from '../world/World';

export interface SoakResult {
  camps: number;
  spawned: number;
  stuck: number;
  /** Creature ticks checked. */
  ticks: number;
  violations: string[];
}

const SOAK_CAMP_RADIUS = 128;
/** Chunks generated around each camp: its leash, the flee slack and a margin. */
const SOAK_CHUNK_REACH = 24;

/** Runs the soak on one world for `minutes` of simulation time. */
export function soakWorld(seed: number, gen: WorldGen, minutes: number): SoakResult {
  const planner = campPlanner(seed, gen);
  const { x: sx, z: sz } = planner.spawn;
  const r = SOAK_CAMP_RADIUS;
  const all: Camp[] = [];
  planner.campsIn(sx - r, sz - r, sx + r, sz + r, all);
  const camps = all.filter((c) => Math.hypot(c.x - sx, c.z - sz) <= r);
  const world = new World(seed, gen);
  for (const c of camps) {
    const cx0 = toChunkCoord(c.x - SOAK_CHUNK_REACH);
    const cx1 = toChunkCoord(c.x + SOAK_CHUNK_REACH);
    const cz0 = toChunkCoord(c.z - SOAK_CHUNK_REACH);
    const cz1 = toChunkCoord(c.z + SOAK_CHUNK_REACH);
    for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) world.generate(cx, cz);
  }
  const view = creatureWorldOf(world);
  // Room for every camp: the soak tests the rules, not the cap.
  const sim = new CreatureSim(planner, { cap: 512 });
  // Two walkers circle the spawn and pass the camps.
  const inner = { x: sx, y: 70, z: sz };
  const outer = { x: sx, y: 70, z: sz };
  // A still observer 30 from each camp keeps it awake the whole time (beyond every flee
  // radius of a creature within its leash and slack).
  const observers = camps.map((c) => ({
    x: c.x + 30.5,
    y: world.surfaceY(c.x + 30, c.z) + 1,
    z: c.z + 0.5,
  }));
  const players = [inner, outer, ...observers];
  const ticks = Math.round((minutes * 60) / CREATURE_DT);
  const violations: string[] = [];
  const lastGround = new Map<number, number>();
  let checked = 0;
  const note = (text: string): void => {
    if (violations.length < 20) violations.push(text);
  };
  for (let t = 0; t < ticks; t++) {
    const s = t * CREATURE_DT;
    inner.x = sx + Math.cos(s / 9) * 40;
    inner.z = sz + Math.sin(s / 9) * 40;
    outer.x = sx + Math.cos(-s / 23) * 100;
    outer.z = sz + Math.sin(-s / 23) * 100;
    inner.y = world.surfaceY(Math.floor(inner.x), Math.floor(inner.z)) + 1;
    outer.y = world.surfaceY(Math.floor(outer.x), Math.floor(outer.z)) + 1;
    sim.step((t + 1) * CREATURE_DT * 1000, players, view);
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
      if (c.state !== CreatureState.FLEE && home > c.species.leash + CREATURE_LEASH_SLACK + 0.5) {
        note(`beyond the leash (${home.toFixed(1)}): ${where}`);
      }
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
    ticks: checked,
    violations,
  };
}

/** Chunks a soak generates per camp (for the report). */
export const SOAK_CHUNKS_PER_CAMP = (Math.floor((2 * SOAK_CHUNK_REACH) / CHUNK_SIZE) + 1) ** 2;
