// Guard camps (Phase 9 part E): one Cragkeeper in the chamber of every generator-4 grid shaft in ring ≥ 1.
import { SHAFT_GRID } from '../game/config';
import type { Camp } from '../creatures/camps';
import { isKeptOut, keepOutOf } from '../creatures/keepOut';
import { SpeciesId, ringOf } from '../creatures/species';
import { tierOf } from '../enemies/tiers';
import type { Shaft } from '../world/generation/shafts';
import { SHAFT_HALF, shaftYRange } from '../world/generation/shafts';
import type { SpawnPoint } from '../world/generation/spawn';
import type { TerrainSource } from '../world/generation/terrain';
import { TerrainV4 } from '../world/generation/terrainV4';
import { TerrainV5 } from '../world/generation/terrainV5';
import type { CellBox } from '../story/areas';
import type { StoryLayout } from '../story/layout';
import { guardHome, siteOf } from './chamber';

/**
 * Guard camp ids lie between the hostile grid's (below 2⁴⁴) and the test camps' (from
 * 2⁴⁶): `2⁴⁴ + (gx + 2²⁰) · 2²¹ + (gz + 2²⁰)` from the shaft's grid cell.
 */
export const GUARD_CAMP_BASE = 2 ** 44;
const CELL_OFFSET = 1 << 20;
const CELL_SPAN = 2 ** 21;
/** Grid cells whose camp is kept. A cache only: it never changes results. */
const GUARD_CACHE_CELLS = 1024;

export function guardCampId(gx: number, gz: number): number {
  return GUARD_CAMP_BASE + (gx + CELL_OFFSET) * CELL_SPAN + (gz + CELL_OFFSET);
}

/** Whether a camp id belongs to a guard camp. */
export function isGuardCampId(id: number): boolean {
  return id >= GUARD_CAMP_BASE && id < GUARD_CAMP_BASE * 2;
}

/** Whether a world's generator has guard camps (generator 4: loot chests). */
/** Whether worlds of a generator have guard camps (generator 4: loot chests in shafts). */
export function generatorHasGuards(gen: number): boolean {
  return gen >= 4;
}

export function hasGuards(terrain: TerrainSource): boolean {
  return guardBase(terrain) !== null;
}

/**
 * The generator-4 terrain whose shafts hold guard camps: a `TerrainV4`, or (Story 2a, plan
 * 6.2) the base of a story world on generator 4 with natural camps; else null.
 */
function guardBase(terrain: TerrainSource): TerrainV4 | null {
  if (terrain instanceof TerrainV4) return terrain;
  if (
    terrain instanceof TerrainV5 &&
    terrain.story.naturalCamps &&
    terrain.base instanceof TerrainV4
  )
    return terrain.base;
  return null;
}

/**
 * Story 2a: whether a shaft reaches into a placed template's box (its 7 × 7 footprint from
 * the chamber's bricks up to the frame's top). Such a shaft holds no guard camp, as the
 * base's places inside a placement are left out.
 */
function shaftInPlacement(layout: StoryLayout, s: Shaft): boolean {
  const x0 = s.x - SHAFT_HALF;
  const x1 = s.x + SHAFT_HALF;
  const z0 = s.z - SHAFT_HALF;
  const z1 = s.z + SHAFT_HALF;
  const ys = shaftYRange(s);
  for (const p of layout.placed) {
    const b = p.box;
    if (
      b.from[0] <= x1 &&
      x0 <= b.to[0] &&
      b.from[2] <= z1 &&
      z0 <= b.to[2] &&
      b.from[1] <= ys.to &&
      ys.from <= b.to[1]
    )
      return true;
  }
  return false;
}

/** The guard camps of one world, derived from its shafts; none on generators 1–3. */
export class GuardGrid {
  private readonly cells = new Map<number, Camp | null>();
  private readonly v4: TerrainV4 | null;
  /** Story 2a: a story world's layout (its placements drop guard camps), else null. */
  private readonly layout: StoryLayout | null;
  /** Story 3 H5: boxes no guard camp has its centre in. */
  private readonly keepOut: readonly CellBox[];

  constructor(
    terrain: TerrainSource,
    private readonly spawn: SpawnPoint,
  ) {
    this.v4 = guardBase(terrain);
    this.layout = terrain instanceof TerrainV5 ? terrain.layout : null;
    this.keepOut = keepOutOf(terrain, 'enemiesKeepOut');
  }

  /** Whether the world has guard camps at all. */
  get active(): boolean {
    return this.v4 !== null;
  }

  /** The guard camp of shaft grid cell (gx, gz), or null. */
  cellCamp(gx: number, gz: number): Camp | null {
    if (!this.v4) return null;
    const key = (gx + 0x8000) * 0x10000 + (gz + 0x8000);
    let camp = this.cells.get(key);
    if (camp === undefined) {
      const s = this.v4.shafts.gridShaft(gx, gz);
      camp = s ? this.campOf(s, gx, gz) : null;
      if (this.cells.size >= GUARD_CACHE_CELLS) {
        for (const oldest of this.cells.keys()) {
          this.cells.delete(oldest);
          break;
        }
      }
      this.cells.set(key, camp);
    }
    return camp;
  }

  private campOf(s: Shaft, gx: number, gz: number): Camp | null {
    if (s.spawn) return null;
    if (this.layout && this.layout.placed.length > 0 && shaftInPlacement(this.layout, s))
      return null;
    const ring = ringOf(Math.hypot(s.x - this.spawn.x, s.z - this.spawn.z));
    if (ring < 1) return null;
    const home = guardHome(s);
    if (isKeptOut(this.keepOut, home.x, home.z)) return null;
    return {
      id: guardCampId(gx, gz),
      x: home.x,
      z: home.z,
      species: SpeciesId.CRAGKEEPER,
      ring,
      count: 1,
      tier: tierOf(ring),
      guard: siteOf(s),
    };
  }

  /** The shaft a guard camp guards (the bot walks its stair), or null. */
  shaftOf(camp: Camp): Shaft | null {
    if (!this.v4 || !camp.guard) return null;
    return this.v4.shafts.shaftAt(camp.guard.shaftX, camp.guard.shaftZ);
  }

  /** The guard camp of the shaft whose footprint holds column (x, z), or null. */
  campAt(x: number, z: number): Camp | null {
    if (!this.v4) return null;
    const s = this.v4.shafts.shaftAt(x, z);
    if (!s || s.spawn) return null;
    return this.cellCamp(Math.floor(s.x / SHAFT_GRID), Math.floor(s.z / SHAFT_GRID));
  }

  /** Appends the guard camps whose home cell lies in the area (inclusive), row by row. */
  campsIn(minX: number, minZ: number, maxX: number, maxZ: number, out: Camp[]): void {
    if (!this.v4) return;
    // A home lies within `SHAFT_HALF` of its shaft's centre, which lies in its own cell.
    const gx0 = Math.floor((minX - SHAFT_HALF) / SHAFT_GRID);
    const gx1 = Math.floor((maxX + SHAFT_HALF) / SHAFT_GRID);
    const gz0 = Math.floor((minZ - SHAFT_HALF) / SHAFT_GRID);
    const gz1 = Math.floor((maxZ + SHAFT_HALF) / SHAFT_GRID);
    for (let gz = gz0; gz <= gz1; gz++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const c = this.cellCamp(gx, gz);
        if (c && c.x >= minX && c.x <= maxX && c.z >= minZ && c.z <= maxZ) out.push(c);
      }
    }
  }
}

/**
 * The guard camp nearest to column (x, z) within `radius` (horizontal distance to its home),
 * ties by id; null if there is none.
 */
export function nearestGuardCamp(
  guards: GuardGrid,
  x: number,
  z: number,
  radius: number,
): Camp | null {
  const out: Camp[] = [];
  guards.campsIn(x - radius, z - radius, x + radius, z + radius, out);
  let best: Camp | null = null;
  let bestD2 = 0;
  for (const c of out) {
    const d2 = (c.x - x) ** 2 + (c.z - z) ** 2;
    if (d2 > radius * radius) continue;
    if (best === null || d2 < bestD2 || (d2 === bestD2 && c.id < best.id)) {
      best = c;
      bestD2 = d2;
    }
  }
  return best;
}
