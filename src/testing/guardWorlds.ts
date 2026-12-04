// Test helper: guards in a flat test chamber (exact timings) and in generated chambers (geometry).
import { CampPlanner, type Camp, campPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { type Creature, CreatureState } from '../creatures/brain';
import { type CreatureWorld, creatureWorldOf } from '../creatures/creaturePhysics';
import { SpeciesId } from '../creatures/species';
import { CHUNK_SIZE } from '../game/config';
import type { GuardSite } from '../guards/chamber';
import { createChunk } from '../world/chunk';
import { RING, type Shaft } from '../world/generation/shafts';
import type { TerrainV4 } from '../world/generation/terrainV4';
import type { WorldGen } from '../world/generation/worldOptions';
import { World } from '../world/World';
import { flatSim } from './creatureWorlds';

/** The ground of the flat test chamber. */
export const FLAT_G = 40;

export interface GuardSetup {
  sim: CreatureSim;
  view: CreatureWorld;
  world: World;
  c: Creature;
}

/**
 * One Cragkeeper of a tier standing idle at the centre of cell (0, 0) on flat ground (no
 * walls, no pillar): a test guard camp whose floor is the ground.
 */
export function flatGuard(tier: 1 | 2, r = 3): GuardSetup {
  const { sim, view, world } = flatSim(FLAT_G, r);
  // No pillar on open ground: the site's centre lies far away, so the guard walks straight.
  const site: GuardSite = { shaftX: 1000, shaftZ: 1000, floorY: FLAT_G };
  sim.spawnCamp(SpeciesId.CRAGKEEPER, 0, 0, 1, tier, site);
  const far = [{ x: 40, y: FLAT_G, z: 0.5, id: 0, target: true }];
  for (let i = 0; i < 2; i++) sim.step(sim.nowMs + 50, far, view);
  const c = sim.creatures[0];
  c.x = c.px = 0.5;
  c.z = c.pz = 0.5;
  c.y = c.py = FLAT_G;
  c.vx = c.vy = c.vz = 0;
  c.groundY = FLAT_G;
  c.onGround = true;
  c.state = CreatureState.IDLE;
  c.timer = 1000;
  c.yaw = 0;
  return { sim, view, world, c };
}

/** A generated world of (2r + 1)² chunks around a column, lit. */
export function generatedWorld(terrain: TerrainV4, x: number, z: number, r = 2): World {
  const world = new World(terrain.seed);
  const cx0 = Math.floor(x / CHUNK_SIZE);
  const cz0 = Math.floor(z / CHUNK_SIZE);
  for (let cz = cz0 - r; cz <= cz0 + r; cz++) {
    for (let cx = cx0 - r; cx <= cx0 + r; cx++) {
      world.addChunk(createChunk(cx, cz, terrain.generateChunk(cx, cz)));
    }
  }
  for (let cz = cz0 - r + 1; cz <= cz0 + r - 1; cz++) {
    for (let cx = cx0 - r + 1; cx <= cx0 + r - 1; cx++) world.light(cx, cz);
  }
  return world;
}

/** A guarded chamber of a world: the camp, its shaft and the blocks around it. */
export interface ChamberSetup {
  camp: Camp;
  shaft: Shaft;
  terrain: TerrainV4;
  world: World;
  view: CreatureWorld;
  sim: CreatureSim;
}

/** The guard camps of a generator-4 world within `radius` of its spawn, nearest first. */
export function guardCampsNear(seed: number, gen: WorldGen, radius = 480): Camp[] {
  const planner = campPlanner(seed, gen);
  const { x, z } = planner.spawn;
  const out: Camp[] = [];
  planner.guards.campsIn(x - radius, z - radius, x + radius, z + radius, out);
  return out
    .filter((c) => Math.hypot(c.x - x, c.z - z) <= radius)
    .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
}

/** A sim with only this guard camp (a test camp with the natural camp's site) and its world. */
export function chamberSetup(seed: number, gen: WorldGen, camp: Camp): ChamberSetup {
  const planner = campPlanner(seed, gen);
  const terrain = planner.terrain as TerrainV4;
  const site = camp.guard;
  if (!site) throw new Error('not a guard camp');
  const shaft = terrain.shafts.shaftAt(site.shaftX, site.shaftZ);
  if (!shaft) throw new Error('no shaft');
  const world = generatedWorld(terrain, site.shaftX, site.shaftZ);
  const view = creatureWorldOf(world);
  const own = new CampPlanner(terrain, planner.spawn, undefined, false);
  const sim = new CreatureSim(own);
  sim.spawnCamp(SpeciesId.CRAGKEEPER, camp.x, camp.z, 1, camp.tier, site);
  return { camp, shaft, terrain, world, view, sim };
}

/**
 * The feet cells of the stair from the chamber's landing up to the collar: the landing
 * and the well cell beside it (on the floor), then each step from the lowest (floor + 1)
 * to the first (top).
 */
export function stairCells(s: Shaft): { x: number; y: number; z: number }[] {
  // The landing, then the well cell beside it on the floor.
  const cells = [
    { x: s.x + 2, y: s.floor, z: s.z - 2 },
    { x: s.x + 1, y: s.floor, z: s.z - 1 },
  ];
  const steps = s.top - s.floor;
  for (let k = steps - 1; k >= 0; k--) {
    const [dx, dz] = RING[(s.entry + k) % 8];
    cells.push({ x: s.x + dx, y: s.top - k, z: s.z + dz });
  }
  return cells;
}
