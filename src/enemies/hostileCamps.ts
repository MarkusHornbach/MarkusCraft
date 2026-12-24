// Hostile camps (Phase 9 part D): their own grid in ring 1 and beyond, spaced from animal camps.
import { HOSTILE_CAMP_CELL, HOSTILE_CAMP_CHANCE, HOSTILE_CAMP_SPACING } from '../game/config';
import { deriveSeed, hash2, mulberry32 } from '../util/rng';
import type { SpawnPoint } from '../world/generation/spawn';
import type { TerrainSource } from '../world/generation/terrain';
import type { Camp } from '../creatures/camps';
import { groupCount, habitatFits } from '../creatures/habitat';
import { isKeptOut, keepOutOf } from '../creatures/keepOut';
import type { CellBox } from '../story/areas';
import { type Species, ringOf } from '../creatures/species';
import { tierOf } from './tiers';

const SALT_HOSTILE_CAMPS = 0xe7e3;
/** Grid cells whose camp is kept. A cache only: it never changes results. */
const HOSTILE_CACHE_CELLS = 2048;

/**
 * Hostile camp ids lie between the animal grid's (below 2⁴²) and the test camps' (from
 * 2⁴⁶): `2⁴³ + (cx + 2²⁰) · 2²¹ + (cz + 2²⁰)`, so a creature id stays below 2⁵³.
 */
export const HOSTILE_CAMP_BASE = 2 ** 43;
const CELL_OFFSET = 1 << 20;
const CELL_SPAN = 2 ** 21;

export function hostileCampId(cellX: number, cellZ: number): number {
  return HOSTILE_CAMP_BASE + (cellX + CELL_OFFSET) * CELL_SPAN + (cellZ + CELL_OFFSET);
}

/** Whether a camp id belongs to the hostile grid. */
export function isHostileCampId(id: number): boolean {
  return id >= HOSTILE_CAMP_BASE && id < HOSTILE_CAMP_BASE * 2;
}

/** Appends the animal camps of an area (the planner's own, for the spacing rule). */
export type AnimalCamps = (
  minX: number,
  minZ: number,
  maxX: number,
  maxZ: number,
  out: Camp[],
) => void;

/** The hostile camps of one world, derived at runtime and never saved. */
export class HostileGrid {
  private readonly cellSeed: number;
  private readonly cells = new Map<number, Camp | null>();
  private readonly scratch: Species[] = [];
  private readonly near: Camp[] = [];
  /** Story 3 H5: boxes no camp of this grid has its centre in. */
  private readonly keepOut: readonly CellBox[];

  constructor(
    seed: number,
    private readonly terrain: TerrainSource,
    private readonly spawn: SpawnPoint,
    private readonly table: readonly Species[],
    private readonly animalCamps: AnimalCamps,
  ) {
    this.cellSeed = deriveSeed(seed >>> 0, SALT_HOSTILE_CAMPS);
    this.keepOut = keepOutOf(terrain, 'enemiesKeepOut');
  }

  /** The hostile camp of grid cell (cx, cz), or null. */
  cellCamp(cellX: number, cellZ: number): Camp | null {
    const key = (cellX + 0x8000) * 0x10000 + (cellZ + 0x8000);
    let camp = this.cells.get(key);
    if (camp === undefined) {
      camp = this.computeCellCamp(cellX, cellZ);
      if (this.cells.size >= HOSTILE_CACHE_CELLS) {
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
    if (rng() >= HOSTILE_CAMP_CHANCE) return null;
    const x = cellX * HOSTILE_CAMP_CELL + Math.floor(rng() * HOSTILE_CAMP_CELL);
    const z = cellZ * HOSTILE_CAMP_CELL + Math.floor(rng() * HOSTILE_CAMP_CELL);
    if (isKeptOut(this.keepOut, x, z)) return null;
    const ring = ringOf(Math.hypot(x - this.spawn.x, z - this.spawn.z));
    if (ring < 1) return null;
    // The hostile species that fit, then a weighted pick by the cell's hash.
    const fits = this.scratch;
    fits.length = 0;
    let total = 0;
    const fitted: Partial<Record<string, boolean>> = {};
    for (const s of this.table) {
      if (!s.hostile || ring < s.rings.min || ring > s.rings.max) continue;
      const ok = (fitted[s.habitat] ??= habitatFits(this.terrain, x, z, s.habitat));
      if (!ok) continue;
      fits.push(s);
      total += s.weight;
    }
    if (fits.length === 0) return null;
    // Spacing: no animal camp's centre (the spawn camp included) within the spacing.
    const r = HOSTILE_CAMP_SPACING;
    const near = this.near;
    near.length = 0;
    this.animalCamps(x - r, z - r, x + r, z + r, near);
    for (const c of near) if (Math.hypot(c.x - x, c.z - z) <= r) return null;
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
    return {
      id: hostileCampId(cellX, cellZ),
      x,
      z,
      species: species.id,
      ring,
      count,
      tier: tierOf(ring),
    };
  }

  /** Appends the hostile camps whose centre lies in the area (inclusive), row by row. */
  campsIn(minX: number, minZ: number, maxX: number, maxZ: number, out: Camp[]): void {
    const gx0 = Math.floor(minX / HOSTILE_CAMP_CELL);
    const gx1 = Math.floor(maxX / HOSTILE_CAMP_CELL);
    const gz0 = Math.floor(minZ / HOSTILE_CAMP_CELL);
    const gz1 = Math.floor(maxZ / HOSTILE_CAMP_CELL);
    for (let gz = gz0; gz <= gz1; gz++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const c = this.cellCamp(gx, gz);
        if (c && c.x >= minX && c.x <= maxX && c.z >= minZ && c.z <= maxZ) out.push(c);
      }
    }
  }
}
