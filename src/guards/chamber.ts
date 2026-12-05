// A guarded chamber: the box at the foot of a shaft, the guard's home cell and its feet range.
import type { Shaft } from '../world/generation/shafts';
import { BLOCK_SOLID, Block } from '../world/blocks';
import { RING, SHAFT_HALF } from '../world/generation/shafts';

/** The air layers of a chamber above its floor (the shaft's `CHAMBER_AIR`). */
export const CHAMBER_HEIGHT = 3;

/** Where a guard camp's chamber lies: the shaft's centre column and the floor stood on. */
export interface GuardSite {
  /** The shaft's centre (its log column). */
  shaftX: number;
  shaftZ: number;
  /** Y the chamber's floor is stood on. */
  floorY: number;
}

/** The guard's home: the chamber cell diagonal to the chest corner (x − 2, z + 2). */
export function guardHome(s: { x: number; z: number }): { x: number; z: number } {
  return { x: s.x - 2, z: s.z + 2 };
}

/** The site of a shaft's chamber. */
export function siteOf(s: Shaft): GuardSite {
  return { shaftX: s.x, shaftZ: s.z, floorY: s.floor };
}

/**
 * Whether feet at (x, y, z) lie in the chamber's box: the 7 × 7 footprint, from the floor
 * up to (not including) the floor plus `CHAMBER_HEIGHT`.
 */
export function inChamber(site: GuardSite, x: number, y: number, z: number): boolean {
  return (
    x >= site.shaftX - SHAFT_HALF &&
    x < site.shaftX + SHAFT_HALF + 1 &&
    z >= site.shaftZ - SHAFT_HALF &&
    z < site.shaftZ + SHAFT_HALF + 1 &&
    y >= site.floorY - 1e-6 &&
    y < site.floorY + CHAMBER_HEIGHT
  );
}

/** Whether column (x, z) lies in the chamber's footprint. */
export function inFootprint(site: GuardSite, x: number, z: number): boolean {
  return (
    Math.abs(Math.floor(x) - site.shaftX) <= SHAFT_HALF &&
    Math.abs(Math.floor(z) - site.shaftZ) <= SHAFT_HALF
  );
}

/** The band around the well that a guard walks: corners this far from the centre point. */
const BAND_CORNER = 2.5;
/** A corner counts as ahead when it lies at least this far (radians) past the guard. */
const CORNER_AHEAD = 0.15;
/** No detour while guard and goal lie within this angle of each other around the centre. */
const DIRECT_ANGLE = Math.PI / 4;

/** Wraps an angle into (−π, π]. */
function wrap(a: number): number {
  return a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
}

/** The waypoint a detour steers to (module state: the brain allocates nothing). */
export const detour = { x: 0, z: 0 };

/**
 * Around the chamber's pillar (the log column and the stair's well, which a guard's box
 * never fits): when the guard at (x, z) and its goal lie more than `DIRECT_ANGLE` apart
 * around the centre point (cx, cz), the next band corner towards the goal; writes it into
 * `detour` and returns true. Otherwise the goal is steered to directly (false).
 */
export function detourAround(
  cx: number,
  cz: number,
  x: number,
  z: number,
  goalX: number,
  goalZ: number,
): boolean {
  // Only inside the footprint: a test guard on open ground walks straight.
  if (Math.abs(x - cx) > SHAFT_HALF + 1 || Math.abs(z - cz) > SHAFT_HALF + 1) return false;
  const ag = Math.atan2(z - cz, x - cx);
  const d = wrap(Math.atan2(goalZ - cz, goalX - cx) - ag);
  if (Math.abs(d) <= DIRECT_ANGLE) return false;
  const sign = d > 0 ? 1 : -1;
  // The four corners lie at π/4 + k·π/2; the first one ahead in the turning direction.
  let best = 0;
  let bestAhead = Infinity;
  for (let k = 0; k < 4; k++) {
    const phi = Math.PI / 4 + (k * Math.PI) / 2;
    const ahead = sign * wrap(phi - ag);
    if (ahead > CORNER_AHEAD && ahead < bestAhead) {
      bestAhead = ahead;
      best = phi;
    }
  }
  const r = BAND_CORNER * Math.SQRT2;
  detour.x = cx + Math.cos(best) * r;
  detour.z = cz + Math.sin(best) * r;
  return true;
}

/**
 * The feet cell on the shaft's stair at height `y` (step k stands on `top − k` at ring cell
 * `entry + k`), or null outside the stair (above the first step or at the floor and below).
 */
export function stairCellAt(s: Shaft, y: number): { x: number; y: number; z: number } | null {
  const k = s.top - y;
  if (k < 0 || k >= s.top - s.floor) return null;
  const [dx, dz] = RING[(s.entry + k) % RING.length];
  return { x: s.x + dx, y, z: s.z + dz };
}

/** How deep `chamberEdits` fills a gap under the floor at most. */
const FILL_DEPTH = 8;

/**
 * The blocks that make a chamber at the site where there is none (Phase 9 part E1: the
 * bench's guard test camps on sloped ground): the 7 × 7 footprint cleared to air for
 * `CHAMBER_HEIGHT` layers from the floor up, and stone under every column down to solid
 * ground. Only blocks that differ; a level chamber gives none.
 */
export function chamberEdits(
  get: (x: number, y: number, z: number) => number,
  site: GuardSite,
): { x: number; y: number; z: number; id: number }[] {
  const out: { x: number; y: number; z: number; id: number }[] = [];
  for (let dz = -SHAFT_HALF; dz <= SHAFT_HALF; dz++) {
    for (let dx = -SHAFT_HALF; dx <= SHAFT_HALF; dx++) {
      const x = site.shaftX + dx;
      const z = site.shaftZ + dz;
      for (let y = site.floorY; y < site.floorY + CHAMBER_HEIGHT; y++) {
        if (get(x, y, z) !== Block.AIR) out.push({ x, y, z, id: Block.AIR });
      }
      for (let y = site.floorY - 1; y >= site.floorY - FILL_DEPTH; y--) {
        if (BLOCK_SOLID[get(x, y, z)]) break;
        out.push({ x, y, z, id: Block.STONE });
      }
    }
  }
  return out;
}
