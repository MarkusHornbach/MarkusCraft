// The foot of the Works' back wall (Story 3 H13): a natural ditch in protected ground, filled so that nobody is caught in it.
import type { WorksPlan } from './plan';

/** The first row the ditch reaches, along z. */
export const WALL_FOOT_Z = 38;
/** Its deepest cell. */
const DEEPEST = 48;
/** The columns from the wall outwards (x from 199), row by row: their new ground; 0: as it is. */
const GROUND: readonly (readonly number[])[] = [
  [0, 53, 52, 52, 0],
  [0, 53, 52, 52, 52],
  [0, 53, 52, 52, 52],
  [0, 53, 52, 52, 0],
  [53, 53, 52, 52, 0],
  [53, 52, 52, 0, 0],
  [53, 52, 53, 52, 0],
  [53, 52, 52, 0, 0],
  [52, 52, 52, 0, 0],
  [52, 52, 0, 0, 0],
  [52, 52, 0, 0, 0],
];

/** Drawn with the way behind the Works, whose box reaches over it; the caves under it too. */
export function wallFoot(k: WorksPlan): void {
  GROUND.forEach((row, dz) =>
    row.forEach((ground, dx) => {
      if (ground === 0) return;
      const [x, z] = [199 + dx, WALL_FOOT_Z + dz];
      k.box([x, DEEPEST, z], [x, ground - 1, z], 'd').set([x, ground, z], 'm');
    }),
  );
}
