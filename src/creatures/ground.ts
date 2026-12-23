// A camp's closed ground (Trial 1b): the cells its creatures never leave and fight inside of only.
import {
  type CreatureWorld,
  NO_ENTRY,
  canEnter,
  isStandingCell,
  standingIn,
} from './creaturePhysics';

/** An inclusive cell box (`CellBox` of `src/story/areas.ts`, `from` ≤ `to`). */
export interface GroundBox {
  readonly from: readonly [number, number, number];
  readonly to: readonly [number, number, number];
}

/** The boxes of a camp's closed ground; null or absent: open land, no limit. */
export type CreatureGround = readonly GroundBox[];

/** Whether cell (x, y, z) belongs to the ground. Allocates nothing. */
export function inGround(ground: CreatureGround, x: number, y: number, z: number): boolean {
  for (let i = 0; i < ground.length; i++) {
    const { from, to } = ground[i];
    if (x >= from[0] && x <= to[0] && y >= from[1] && y <= to[1] && z >= from[2] && z <= to[2]) {
      return true;
    }
  }
  return false;
}

/** Whether two grounds share a cell. Allocates nothing. */
export function groundsMeet(a: CreatureGround, b: CreatureGround): boolean {
  for (const p of a)
    for (const q of b) {
      if (p.from[0] > q.to[0] || p.to[0] < q.from[0]) continue;
      if (p.from[1] > q.to[1] || p.to[1] < q.from[1]) continue;
      if (p.from[2] <= q.to[2] && p.to[2] >= q.from[2]) return true;
    }
  return false;
}

/** Whether feet at (x, y, z) stand in a cell of the ground. */
export function feetInGround(
  ground: CreatureGround,
  feet: { readonly x: number; readonly y: number; readonly z: number },
): boolean {
  // The epsilon keeps feet that rest on a block's top (51.9999999) in the cell above it.
  return inGround(ground, Math.floor(feet.x), Math.floor(feet.y + 1e-6), Math.floor(feet.z));
}

/** `canEnter`, and never a cell outside the ground (null: `canEnter` alone). */
export function canEnterGround(
  ground: CreatureGround | null,
  world: CreatureWorld,
  fromX: number,
  fromY: number,
  fromZ: number,
  toX: number,
  toZ: number,
  cells: number,
): number {
  const y = canEnter(world, fromX, fromY, fromZ, toX, toZ, cells);
  return y === NO_ENTRY || ground === null || inGround(ground, toX, y, toZ) ? y : NO_ENTRY;
}

/** `standingIn`, only cells of the ground (null: `standingIn` alone). */
export function standingInGround(
  ground: CreatureGround | null,
  world: CreatureWorld,
  x: number,
  z: number,
  top: number,
  bottom: number,
  cells: number,
): number {
  if (ground === null) return standingIn(world, x, z, top, bottom, cells);
  for (let y = top; y >= bottom; y--) {
    if (inGround(ground, x, y, z) && isStandingCell(world, x, y, z, cells)) return y;
  }
  return NO_ENTRY;
}

/**
 * The standing cell of column (x, z) nearest to height `y` (below before above), at most
 * `down` below or `up` above it: a camp at its own height never finds the roof over it.
 */
export function standingNear(
  ground: CreatureGround | null,
  world: CreatureWorld,
  x: number,
  z: number,
  y: number,
  up: number,
  down: number,
  cells: number,
): number {
  for (let d = 0; d <= Math.max(up, down); d++) {
    if (d <= down) {
      const at = standingInGround(ground, world, x, z, y - d, y - d, cells);
      if (at !== NO_ENTRY) return at;
    }
    if (d > 0 && d <= up) {
      const at = standingInGround(ground, world, x, z, y + d, y + d, cells);
      if (at !== NO_ENTRY) return at;
    }
  }
  return NO_ENTRY;
}
