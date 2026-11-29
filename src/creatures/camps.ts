// Camps: fixed spawn points of creature groups, derived from the seed at runtime (never saved).
import { CAMP_CELL, CAMP_CHANCE, SEA_LEVEL } from '../game/config';
import { deriveSeed, hash2, hash32, mulberry32 } from '../util/rng';
import { type SpawnPoint, findSpawn } from '../world/generation/spawn';
import { type TerrainSource, getTerrain } from '../world/generation/terrain';
import { type WorldGen, worldGenKey } from '../world/generation/worldOptions';
import { type Habitat, SPECIES, type Species, SpeciesId, ringOf, speciesById } from './species';

const SALT_CAMPS = 0xca3b;
const SALT_SPAWN_CAMP = 0xca3c;

/** The spawn camp: the first meadow on these rings around the spawn (blocks, step). */
export const SPAWN_CAMP_MIN = 12;
export const SPAWN_CAMP_MAX = 64;
const SPAWN_CAMP_STEP = 4;
/** Grid camps this close to the spawn camp are left out. */
export const SPAWN_CAMP_CLEARANCE = 24;
/** Grid cells whose camp is kept. A cache only: it never changes results. */
const CAMP_CACHE_CELLS = 4096;

/** Habitat tests (blocks, Chebyshev): water, height spread, trees. */
const WATER_CLEAR = 3;
const FLAT_HALF = 2;
const FLAT_SPREAD = 2;
const MEADOW_TREE_CLEAR = 4;
const EDGE_TREE_CLEAR = 2;
const EDGE_TREE_REACH = 8;

/**
 * Cells are bounded by the coordinate range (`POSE_LIMIT_XZ` = 3·10⁷ blocks is 625 000
 * cells, below 2²⁰), so a grid camp's id is below 2⁴² and a creature id (camp id · 8 +
 * slot) below 2⁴⁵: JSON-safe integers. 0 is the spawn camp.
 */
const CELL_OFFSET = 1 << 20;
const CELL_SPAN = 2 ** 21;
/** Test camps (test API, bench) count from here, above every grid camp. */
export const TEST_CAMP_BASE = 2 ** 46;
/** Slots of a camp: a creature id is `campId * CAMP_SLOTS + slot`. */
export const CAMP_SLOTS = 8;

export const SPAWN_CAMP_ID = 0;

export interface Camp {
  id: number;
  /** The centre column. */
  x: number;
  z: number;
  species: number;
  ring: number;
  /** Creatures the camp holds when full. */
  count: number;
}

export function gridCampId(cellX: number, cellZ: number): number {
  return 1 + (cellX + CELL_OFFSET) * CELL_SPAN + (cellZ + CELL_OFFSET);
}

export function creatureIdOf(campId: number, slot: number): number {
  return campId * CAMP_SLOTS + slot;
}

/** Heights of the 7 × 7 columns around a candidate, reused by its tests. */
const AROUND = 2 * WATER_CLEAR + 1;
const aroundHeights = new Int16Array(AROUND * AROUND);

/** Whether column (x, z) suits a camp of the habitat; reads terrain data only. */
export function habitatFits(
  terrain: TerrainSource,
  x: number,
  z: number,
  habitat: Habitat,
): boolean {
  if (!terrain.isGrass(x, z)) return false;
  // Every generator's "under water" is a ground height below the sea.
  const heights = aroundHeights;
  for (let dz = -WATER_CLEAR; dz <= WATER_CLEAR; dz++) {
    for (let dx = -WATER_CLEAR; dx <= WATER_CLEAR; dx++) {
      const h = terrain.heightAt(x + dx, z + dz);
      if (h < SEA_LEVEL) return false;
      heights[dx + WATER_CLEAR + (dz + WATER_CLEAR) * AROUND] = h;
    }
  }
  let min = Infinity;
  let max = -Infinity;
  for (let dz = -FLAT_HALF; dz <= FLAT_HALF; dz++) {
    for (let dx = -FLAT_HALF; dx <= FLAT_HALF; dx++) {
      const h = heights[dx + WATER_CLEAR + (dz + WATER_CLEAR) * AROUND];
      if (h < min) min = h;
      if (h > max) max = h;
    }
  }
  if (max - min > FLAT_SPREAD) return false;
  return habitat === 'meadow' ? meadowTrees(terrain, x, z) : edgeTrees(terrain, x, z);
}

function meadowTrees(terrain: TerrainSource, x: number, z: number): boolean {
  const r = MEADOW_TREE_CLEAR;
  for (let dz = -r; dz <= r; dz++) {
    for (let dx = -r; dx <= r; dx++) if (terrain.treeAt(x + dx, z + dz) > 0) return false;
  }
  return true;
}

/** At least one trunk 3–8 away (Chebyshev), none within 2. */
function edgeTrees(terrain: TerrainSource, x: number, z: number): boolean {
  const r = EDGE_TREE_REACH;
  let found = false;
  for (let dz = -r; dz <= r; dz++) {
    for (let dx = -r; dx <= r; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dz));
      if (found && d > EDGE_TREE_CLEAR) continue;
      if (terrain.treeAt(x + dx, z + dz) === 0) continue;
      if (d <= EDGE_TREE_CLEAR) return false;
      found = true;
    }
  }
  return found;
}

/** Group size of a camp: hashed within the species' range. */
function groupCount(species: Species, hash: number): number {
  const span = species.group.max - species.group.min + 1;
  return species.group.min + (hash32(hash ^ 0x6c8e9cf5) % span);
}

/** The camps of one world: the spawn camp and the grid camps, cached per cell. */
export class CampPlanner {
  readonly seed: number;
  readonly terrain: TerrainSource;
  readonly spawn: SpawnPoint;
  readonly table: readonly Species[];
  private readonly cellSeed: number;
  private spawnCampCache: Camp | null | undefined;
  private readonly cells = new Map<number, Camp | null>();
  private readonly scratch: Species[] = [];

  /** False: no spawn or grid camps, only the sim's test camps (unit tests, the bench). */
  readonly natural: boolean;

  constructor(
    terrain: TerrainSource,
    spawn: SpawnPoint,
    table: readonly Species[] = SPECIES,
    natural = true,
  ) {
    this.natural = natural;
    this.seed = terrain.seed >>> 0;
    this.terrain = terrain;
    this.spawn = spawn;
    this.table = table;
    this.cellSeed = deriveSeed(this.seed, SALT_CAMPS);
  }

  /** The Tufthop camp near the spawn, or null if no meadow fits on its rings. */
  spawnCamp(): Camp | null {
    if (!this.natural) return null;
    if (this.spawnCampCache === undefined) this.spawnCampCache = this.findSpawnCamp();
    return this.spawnCampCache;
  }

  private findSpawnCamp(): Camp | null {
    const species = speciesById(SpeciesId.TUFTHOP, this.table);
    if (!species) return null;
    const spawn = this.spawn;
    const hash = hash2(this.seed ^ SALT_SPAWN_CAMP, 0, 0);
    const offset = (hash / 4294967296) * Math.PI * 2;
    for (let d = SPAWN_CAMP_MIN; d <= SPAWN_CAMP_MAX; d += SPAWN_CAMP_STEP) {
      const n = Math.ceil((2 * Math.PI * d) / 6);
      for (let i = 0; i < n; i++) {
        const a = offset + (i / n) * Math.PI * 2;
        const x = spawn.x + Math.round(Math.cos(a) * d);
        const z = spawn.z + Math.round(Math.sin(a) * d);
        if (!habitatFits(this.terrain, x, z, 'meadow')) continue;
        const ring = ringOf(Math.hypot(x - spawn.x, z - spawn.z));
        const count = groupCount(species, hash2(this.seed ^ SALT_SPAWN_CAMP, x, z));
        return { id: SPAWN_CAMP_ID, x, z, species: species.id, ring, count };
      }
    }
    return null;
  }

  /** The camp of grid cell (cx, cz), or null. */
  cellCamp(cellX: number, cellZ: number): Camp | null {
    const key = (cellX + 0x8000) * 0x10000 + (cellZ + 0x8000);
    let camp = this.cells.get(key);
    if (camp === undefined) {
      camp = this.computeCellCamp(cellX, cellZ);
      if (this.cells.size >= CAMP_CACHE_CELLS) {
        for (const oldest of this.cells.keys()) {
          this.cells.delete(oldest);
          break;
        }
      }
      this.cells.set(key, camp);
    }
    return camp;
  }

  private computeCellCamp(cellX: number, cellZ: number): Camp | null {
    const hash = hash2(this.cellSeed, cellX, cellZ);
    const rng = mulberry32(hash);
    if (rng() >= CAMP_CHANCE) return null;
    const x = cellX * CAMP_CELL + Math.floor(rng() * CAMP_CELL);
    const z = cellZ * CAMP_CELL + Math.floor(rng() * CAMP_CELL);
    const own = this.spawnCamp();
    if (own && Math.hypot(x - own.x, z - own.z) < SPAWN_CAMP_CLEARANCE) return null;
    const ring = ringOf(Math.hypot(x - this.spawn.x, z - this.spawn.z));
    // The species that fit, then a weighted pick by the cell's hash.
    const fits = this.scratch;
    fits.length = 0;
    let total = 0;
    let meadow: boolean | undefined;
    let edge: boolean | undefined;
    for (const s of this.table) {
      if (ring < s.rings.min || ring > s.rings.max) continue;
      let ok: boolean;
      if (s.habitat === 'meadow') ok = meadow ??= habitatFits(this.terrain, x, z, 'meadow');
      else ok = edge ??= habitatFits(this.terrain, x, z, 'forestEdge');
      if (!ok) continue;
      fits.push(s);
      total += s.weight;
    }
    if (fits.length === 0) return null;
    let pick = rng() * total;
    let species = fits[fits.length - 1];
    for (const s of fits) {
      pick -= s.weight;
      if (pick < 0) {
        species = s;
        break;
      }
    }
    const count = groupCount(species, hash);
    return { id: gridCampId(cellX, cellZ), x, z, species: species.id, ring, count };
  }

  /**
   * Appends the camps whose centre lies in the area (inclusive): the spawn camp first, then
   * the grid camps row by row. Works from terrain data only, without generating blocks.
   */
  campsIn(minX: number, minZ: number, maxX: number, maxZ: number, out: Camp[]): void {
    if (!this.natural) return;
    const inside = (c: Camp): boolean => c.x >= minX && c.x <= maxX && c.z >= minZ && c.z <= maxZ;
    const own = this.spawnCamp();
    if (own && inside(own)) out.push(own);
    const gx0 = Math.floor(minX / CAMP_CELL);
    const gx1 = Math.floor(maxX / CAMP_CELL);
    const gz0 = Math.floor(minZ / CAMP_CELL);
    const gz1 = Math.floor(maxZ / CAMP_CELL);
    for (let gz = gz0; gz <= gz1; gz++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const c = this.cellCamp(gx, gz);
        if (c && inside(c)) out.push(c);
      }
    }
  }
}

const planners = new Map<string, CampPlanner>();
const PLANNER_CACHE_SIZE = 4;

/** The (cached) camp planner of a world with the real species table. */
export function campPlanner(seed: number, gen: WorldGen): CampPlanner {
  const key = `${seed >>> 0}/${worldGenKey(gen)}`;
  let planner = planners.get(key);
  if (!planner) {
    if (planners.size >= PLANNER_CACHE_SIZE) {
      for (const oldest of planners.keys()) {
        planners.delete(oldest);
        break;
      }
    }
    const terrain = getTerrain(seed, gen);
    planner = new CampPlanner(terrain, findSpawn(terrain));
    planners.set(key, planner);
  }
  return planner;
}

/**
 * Appends the camps of a world whose centre lies in the area (inclusive), in a fixed order.
 * `spawn` is the world's spawn point (the one `findSpawn` gives).
 */
export function campsIn(
  seed: number,
  gen: WorldGen,
  spawn: SpawnPoint,
  minX: number,
  minZ: number,
  maxX: number,
  maxZ: number,
  out: Camp[],
): void {
  const planner = campPlanner(seed, gen);
  if (planner.spawn.x !== spawn.x || planner.spawn.z !== spawn.z) {
    new CampPlanner(planner.terrain, spawn).campsIn(minX, minZ, maxX, maxZ, out);
    return;
  }
  planner.campsIn(minX, minZ, maxX, maxZ, out);
}
