// Camps: fixed spawn points of creature groups, derived from the seed at runtime (never saved).
import type { CreatureGround } from './ground';
import { CAMP_CELL, CAMP_CHANCE } from '../game/config';
import { HostileGrid } from '../enemies/hostileCamps';
import type { GuardSite } from '../guards/chamber';
import { GuardGrid } from '../guards/guardCamps';
import { deriveSeed, hash2, mulberry32 } from '../util/rng';
import { type SpawnPoint, findSpawn } from '../world/generation/spawn';
import { type TerrainSource, getTerrain } from '../world/generation/terrain';
import { type WorldGen, worldGenKey } from '../world/generation/worldOptions';
import { TerrainV5 } from '../world/generation/terrainV5';
import { type CellBox, inBox } from '../story/areas';
import { groupCount, habitatFits } from './habitat';
import { SPECIES, type Species, SpeciesId, ringOf, speciesById } from './species';

export { habitatFits } from './habitat';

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

/**
 * Cells are bounded by the coordinate range (`POSE_LIMIT_XZ` = 3·10⁷ blocks is 625 000
 * cells, below 2²⁰), so a grid camp's id is below 2⁴² and a creature id (camp id · 8 +
 * slot) below 2⁴⁵: JSON-safe integers. 0 is the spawn camp.
 */
const CELL_OFFSET = 1 << 20;
const CELL_SPAN = 2 ** 21;
/**
 * Story camps (Kit 1b) are this plus their index in the story's `camps`: above every grid
 * camp (below 2⁴²), below the test camps.
 */
export const STORY_CAMP_BASE = 2 ** 45;
/** A story's dark areas (Trial 1d) count from here, between the story and the test camps. */
export const DARK_CAMP_BASE = STORY_CAMP_BASE + 2 ** 20;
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
  /** Strength of a hostile camp's creatures (Phase 9 part D, `tierOf(ring)`); animals 1. */
  tier: number;
  /**
   * A guard camp's chamber (Phase 9 part E): then `x`, `z` is the guard's home cell and
   * its creatures stand on the chamber's floor, never on the surface above.
   */
  guard?: GuardSite;
  /** Trial 1b: the closed ground of a story camp: its creatures never leave it. */
  ground?: CreatureGround;
  /** Trial 1b: a story camp at its own height: the feet cell its creatures are placed near. */
  floorY?: number;
}

export function gridCampId(cellX: number, cellZ: number): number {
  return 1 + (cellX + CELL_OFFSET) * CELL_SPAN + (cellZ + CELL_OFFSET);
}

export function creatureIdOf(campId: number, slot: number): number {
  return campId * CAMP_SLOTS + slot;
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
  /** Work counters (docs/test-tiers.md, "Counters"): windows asked, grid cells worked out. */
  readonly stats = { windows: 0, cellsComputed: 0 };
  private readonly scratch: Species[] = [];
  /** The hostile camps (Phase 9 part D): their own grid, spaced from the animal camps. */
  readonly hostile: HostileGrid;
  /** The guard camps (Phase 9 part E): one per generator-4 grid shaft in ring ≥ 1. */
  readonly guards: GuardGrid;

  /** False: no spawn or grid camps, only the sim's test camps (unit tests, the bench). */
  readonly natural: boolean;
  /** Trial 1h: boxes no spawn or grid camp has its centre in (a story's `campsKeepOut`). */
  private readonly keepOut: readonly CellBox[];

  constructor(
    terrain: TerrainSource,
    spawn: SpawnPoint,
    table: readonly Species[] = SPECIES,
    natural = true,
  ) {
    this.natural = natural;
    this.keepOut = keepOutOf(terrain);
    this.seed = terrain.seed >>> 0;
    this.terrain = terrain;
    this.spawn = spawn;
    this.table = table;
    this.cellSeed = deriveSeed(this.seed, SALT_CAMPS);
    this.hostile = new HostileGrid(this.seed, terrain, spawn, table, (x0, z0, x1, z1, out) =>
      this.animalCampsIn(x0, z0, x1, z1, out),
    );
    this.guards = new GuardGrid(terrain, spawn);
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
        if (!habitatFits(this.terrain, x, z, 'meadow') || this.keptOut(x, z)) continue;
        const ring = ringOf(Math.hypot(x - spawn.x, z - spawn.z));
        const count = groupCount(species, hash2(this.seed ^ SALT_SPAWN_CAMP, x, z));
        return { id: SPAWN_CAMP_ID, x, z, species: species.id, ring, count, tier: 1 };
      }
    }
    return null;
  }

  private keptOut(x: number, z: number): boolean {
    return this.keepOut.some((b) => inBox(b, x, b.from[1], z));
  }

  /** The camp of grid cell (cx, cz), or null. */
  cellCamp(cellX: number, cellZ: number): Camp | null {
    const key = (cellX + 0x8000) * 0x10000 + (cellZ + 0x8000);
    let camp = this.cells.get(key);
    if (camp === undefined) {
      this.stats.cellsComputed++;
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
    if (this.keptOut(x, z)) return null;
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
      // Hostile species live on their own grid (Phase 9 part D, `src/enemies/hostileCamps.ts`).
      if (s.hostile) continue;
      if (s.habitat === 'open') continue;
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
    return { id: gridCampId(cellX, cellZ), x, z, species: species.id, ring, count, tier: 1 };
  }

  /**
   * Appends the camps whose centre lies in the area (inclusive): the animal camps (the
   * spawn camp first, then the grid row by row), then the hostile camps row by row, then
   * the guard camps (Phase 9 part E). Works from terrain data only, without generating
   * blocks.
   */
  campsIn(minX: number, minZ: number, maxX: number, maxZ: number, out: Camp[]): void {
    if (!this.natural) return;
    this.stats.windows++;
    this.animalCampsIn(minX, minZ, maxX, maxZ, out);
    this.hostile.campsIn(minX, minZ, maxX, maxZ, out);
    this.guards.campsIn(minX, minZ, maxX, maxZ, out);
  }

  /** The animal camps only, in `campsIn`'s order (their checksum, the hostile spacing). */
  animalCampsIn(minX: number, minZ: number, maxX: number, maxZ: number, out: Camp[]): void {
    if (!this.natural) return;
    const own = this.spawnCamp();
    if (own && inArea(own, minX, minZ, maxX, maxZ)) out.push(own);
    const gx0 = Math.floor(minX / CAMP_CELL);
    const gx1 = Math.floor(maxX / CAMP_CELL);
    const gz0 = Math.floor(minZ / CAMP_CELL);
    const gz1 = Math.floor(maxZ / CAMP_CELL);
    for (let gz = gz0; gz <= gz1; gz++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const c = this.cellCamp(gx, gz);
        if (c && inArea(c, minX, minZ, maxX, maxZ)) out.push(c);
      }
    }
  }
}

/** The boxes of the areas a story keeps free of natural animal camps. */
function keepOutOf(terrain: TerrainSource): readonly CellBox[] {
  if (!(terrain instanceof TerrainV5)) return [];
  const ids = terrain.story.campsKeepOut;
  if (!ids) return [];
  return terrain.layout.areas.filter((a) => ids.includes(a.id)).flatMap((a) => a.boxes);
}

/** Whether a camp's centre lies in the area (inclusive). */
export function inArea(c: Camp, minX: number, minZ: number, maxX: number, maxZ: number): boolean {
  return c.x >= minX && c.x <= maxX && c.z >= minZ && c.z <= maxZ;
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
    // Kit 1a: a story world has natural camps only if its story says so.
    const natural = terrain instanceof TerrainV5 ? terrain.story.naturalCamps : true;
    planner = new CampPlanner(terrain, findSpawn(terrain), SPECIES, natural);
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
    new CampPlanner(planner.terrain, spawn, SPECIES, planner.natural).campsIn(
      minX,
      minZ,
      maxX,
      maxZ,
      out,
    );
    return;
  }
  planner.campsIn(minX, minZ, maxX, maxZ, out);
}
