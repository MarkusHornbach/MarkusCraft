// Template orientations (Kit 1b): four rotations about the vertical axis, each with or without a mirror.

/** Clockwise as seen from above (+x east, +z south): 90 turns east into south. */
export type Rotation = 0 | 90 | 180 | 270;

export interface Orientation {
  readonly rotation: Rotation;
  /** Mirror west ↔ east (x) before rotating. */
  readonly mirror: boolean;
}

export const ROTATIONS: readonly Rotation[] = [0, 90, 180, 270];

/** All eight orientations. */
export const ORIENTATIONS: readonly Orientation[] = ROTATIONS.flatMap((rotation) => [
  { rotation, mirror: false },
  { rotation, mirror: true },
]);

/** The footprint (x size, z size) of a template of `sx` × `sz` columns in an orientation. */
export function orientedSize(sx: number, sz: number, o: Orientation): [number, number] {
  return o.rotation === 90 || o.rotation === 270 ? [sz, sx] : [sx, sz];
}

/**
 * Where template column (x, z) lands in the oriented footprint: mirror first, then rotate.
 * Written into `out` (no allocation in the stamping loop).
 */
export function toPlaced(
  x: number,
  z: number,
  sx: number,
  sz: number,
  o: Orientation,
  out: [number, number],
): [number, number] {
  const mx = o.mirror ? sx - 1 - x : x;
  switch (o.rotation) {
    case 0:
      out[0] = mx;
      out[1] = z;
      break;
    case 90:
      out[0] = sz - 1 - z;
      out[1] = mx;
      break;
    case 180:
      out[0] = sx - 1 - mx;
      out[1] = sz - 1 - z;
      break;
    case 270:
      out[0] = z;
      out[1] = sx - 1 - mx;
      break;
  }
  return out;
}

/** The inverse of `toPlaced`: the template column of oriented column (px, pz), into `out`. */
export function toLocal(
  px: number,
  pz: number,
  sx: number,
  sz: number,
  o: Orientation,
  out: [number, number],
): [number, number] {
  let mx: number;
  let z: number;
  switch (o.rotation) {
    case 0:
      mx = px;
      z = pz;
      break;
    case 90:
      mx = pz;
      z = sz - 1 - px;
      break;
    case 180:
      mx = sx - 1 - px;
      z = sz - 1 - pz;
      break;
    case 270:
      mx = sx - 1 - pz;
      z = px;
      break;
  }
  out[0] = o.mirror ? sx - 1 - mx : mx;
  out[1] = z;
  return out;
}
