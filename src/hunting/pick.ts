// The crosshair against creature boxes (Phase 9 part C): the nearest box along the view ray.
import { CREATURE_PICK_MARGIN, CREATURE_PICK_MARGIN_PAD } from '../game/config';

/** Floats per box in the buffer `pickCreature` reads: feet x, y, z, width, height. */
export const PICK_STRIDE = 5;

/** The result of a pick, written into a caller's object (no allocation). */
export interface PickResult {
  /** Index of the box (0-based), or -1. */
  index: number;
  /** Distance along the ray to the box. */
  distance: number;
}

/**
 * The nearest of `count` boxes (feet at the bottom centre, each grown by `margin`:
 * `CREATURE_PICK_MARGIN` with the mouse, `CREATURE_PICK_MARGIN_PAD` with touch or a
 * controller, Balance 1) that the ray from `eye` along the unit vector `dir` enters
 * within `maxDistance`; none behind the eye. An eye inside a box picks it at distance 0.
 * Allocates nothing.
 */
export function pickCreature(
  eyeX: number,
  eyeY: number,
  eyeZ: number,
  dirX: number,
  dirY: number,
  dirZ: number,
  maxDistance: number,
  boxes: ArrayLike<number>,
  count: number,
  out: PickResult,
  margin = CREATURE_PICK_MARGIN,
): PickResult {
  out.index = -1;
  out.distance = Infinity;
  const m = margin;
  for (let i = 0; i < count; i++) {
    const o = i * PICK_STRIDE;
    const half = boxes[o + 3] / 2 + m;
    const t = slab(
      eyeX,
      eyeY,
      eyeZ,
      dirX,
      dirY,
      dirZ,
      boxes[o] - half,
      boxes[o + 1] - m,
      boxes[o + 2] - half,
      boxes[o] + half,
      boxes[o + 1] + boxes[o + 4] + m,
      boxes[o + 2] + half,
    );
    if (t >= 0 && t <= maxDistance && t < out.distance) {
      out.distance = t;
      out.index = i;
    }
  }
  return out;
}

/** Where the ray enters the box (0 if it starts inside), or -1 if it misses. */
function slab(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
): number {
  let near = -Infinity;
  let far = Infinity;
  // One axis at a time; a ray parallel to an axis must start between its planes.
  if (dx === 0) {
    if (ox < x0 || ox > x1) return -1;
  } else {
    let a = (x0 - ox) / dx;
    let b = (x1 - ox) / dx;
    if (a > b) {
      const t = a;
      a = b;
      b = t;
    }
    if (a > near) near = a;
    if (b < far) far = b;
  }
  if (dy === 0) {
    if (oy < y0 || oy > y1) return -1;
  } else {
    let a = (y0 - oy) / dy;
    let b = (y1 - oy) / dy;
    if (a > b) {
      const t = a;
      a = b;
      b = t;
    }
    if (a > near) near = a;
    if (b < far) far = b;
  }
  if (dz === 0) {
    if (oz < z0 || oz > z1) return -1;
  } else {
    let a = (z0 - oz) / dz;
    let b = (z1 - oz) / dz;
    if (a > b) {
      const t = a;
      a = b;
      b = t;
    }
    if (a > near) near = a;
    if (b < far) far = b;
  }
  if (near > far || far < 0) return -1;
  return near < 0 ? 0 : near;
}

/** The pick margin of an input (Balance 1): wider with touch or a controller. */
export function pickMarginOf(touchOrPad: boolean): number {
  return touchOrPad ? CREATURE_PICK_MARGIN_PAD : CREATURE_PICK_MARGIN;
}

/**
 * What a pick means for the held item's reach (Balance 1): the creature is the target
 * within reach; beyond it, nearer than any block, it blocks the view (no target at all, so a
 * press never breaks the block behind it); no creature leaves the block target.
 */
export function creatureAim(
  pickDistance: number | null,
  reach: number,
): 'creature' | 'blocked' | 'none' {
  if (pickDistance === null) return 'none';
  return pickDistance <= reach ? 'creature' : 'blocked';
}
