// The foot of the Works' back wall (Story 3 H13): a natural ditch in protected ground, filled so that nobody is caught in it.
import type { WorksPlan } from './plan';

/** The ditch's columns with their new ground, level with the slopes beside it. */
const COLUMNS: readonly (readonly [x: number, z: number, ground: number])[] = [
  [200, 41, 51],
  [201, 41, 51],
  [199, 42, 51],
  [200, 42, 51],
  [201, 42, 51],
  [199, 43, 52],
  [200, 43, 52],
  [201, 43, 52],
  [199, 44, 52],
  [200, 44, 52],
  [200, 45, 52],
  [199, 46, 52],
];
/** Its deepest ground. */
const DEEPEST = 48;

/** Drawn with the way behind the Works, whose box reaches over it. */
export function wallFoot(k: WorksPlan): void {
  for (const [x, z, ground] of COLUMNS) {
    k.box([x, DEEPEST, z], [x, ground - 1, z], 'd');
    k.set([x, ground, z], 'm');
  }
}
