// Line of sight for hostile creatures: a voxel walk from eye to eye, without allocation.
import type { CreatureWorld } from '../creatures/creaturePhysics';

/** Cells a walk visits at most (aggro radius 12 and 4 up or down need about 30). */
export const SIGHT_MAX_CELLS = 48;

/**
 * Whether the line from (ax, ay, az) to (bx, by, bz) is free: no solid cell (leaves are
 * solid for creatures; water and air are not) between the two points, the start cell left
 * out. An unloaded chunk blocks the view. Amanatides–Woo grid traversal on scalars.
 */
export function canSee(
  world: CreatureWorld,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): boolean {
  let x = Math.floor(ax);
  let y = Math.floor(ay);
  let z = Math.floor(az);
  const ex = Math.floor(bx);
  const ey = Math.floor(by);
  const ez = Math.floor(bz);
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const sx = dx > 0 ? 1 : dx < 0 ? -1 : 0;
  const sy = dy > 0 ? 1 : dy < 0 ? -1 : 0;
  const sz = dz > 0 ? 1 : dz < 0 ? -1 : 0;
  // Parameter t along the line (0 at a, 1 at b) at which the next cell border is crossed.
  const tdx = sx !== 0 ? Math.abs(1 / dx) : Infinity;
  const tdy = sy !== 0 ? Math.abs(1 / dy) : Infinity;
  const tdz = sz !== 0 ? Math.abs(1 / dz) : Infinity;
  let tx = sx > 0 ? (x + 1 - ax) * tdx : sx < 0 ? (ax - x) * tdx : Infinity;
  let ty = sy > 0 ? (y + 1 - ay) * tdy : sy < 0 ? (ay - y) * tdy : Infinity;
  let tz = sz > 0 ? (z + 1 - az) * tdz : sz < 0 ? (az - z) * tdz : Infinity;
  for (let i = 0; i < SIGHT_MAX_CELLS; i++) {
    if (x === ex && y === ey && z === ez) return true;
    if (tx <= ty && tx <= tz) {
      x += sx;
      tx += tdx;
    } else if (ty <= tz) {
      y += sy;
      ty += tdy;
    } else {
      z += sz;
      tz += tdz;
    }
    if (world.isSolidAt(x, y, z)) return false;
  }
  // Farther than any aggro radius: not seen.
  return false;
}
