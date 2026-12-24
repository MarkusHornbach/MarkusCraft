// The Waygate of the Old Works (Trial 1e): the arch with its nine lamps, two high lamps, the fire bowl, the shed.
import { Block } from '../../world/blocks';
import { COUNT_PLACES } from './count';
import { WORKS_PALETTE } from './palette';
import { FEET_Y, WorksPlan } from './plan';
import { SIGN_CELLS } from './signCells';

const FLOOR_Y = FEET_Y - 1;
/** The arch is three deep: steps 0 to 2. The forecourt lies before it. */
const DEEP = 2;
const FRONT = -7;
const SIDE = 9;
/** The lanterns' lowest glowing block: 12 above the floor. */
const LANTERN_Y = FEET_Y + 12;

/** `trialSlate`: the trial's own slate beside the arch; the full story has its first words at the shore. */
function draw(trialSlate: boolean): WorksPlan {
  const k = new WorksPlan('gate', [FRONT, FLOOR_Y - 1, -SIDE], [DEEP, LANTERN_Y + 2, SIDE], '.');
  k.box([FRONT, FLOOR_Y - 1, -SIDE], [DEEP, FLOOR_Y - 1, SIDE], 'd');
  k.box([FRONT, FLOOR_Y, -SIDE], [DEEP, FLOOR_Y, SIDE], 'm');
  // The way in, and the arch over it.
  k.box([FRONT, FLOOR_Y, -1], [-1, FLOOR_Y, 1], 'S');
  k.box([0, FLOOR_Y - 1, -5], [DEEP, FLOOR_Y, 5], 's');
  k.box([0, FEET_Y, -5], [DEEP, FEET_Y + 5, 5], 's');
  k.box([0, FEET_Y, -1], [DEEP, FEET_Y + 3, 1], '.');
  k.box([0, FEET_Y + 5, -2], [DEEP, FEET_Y + 5, 2], 'W');
  // Two towers with a lantern on top, seen from far.
  for (const r of [-4, 4]) {
    k.box([0, FEET_Y + 6, r - 1], [DEEP, LANTERN_Y - 2, r + 1], 's');
    k.box([0, LANTERN_Y - 1, r - 1], [DEEP, LANTERN_Y - 1, r + 1], 'W');
    k.box([0, LANTERN_Y, r - 1], [DEEP, LANTERN_Y + 1, r + 1], 'O');
    k.box([0, LANTERN_Y + 2, r - 1], [DEEP, LANTERN_Y + 2, r + 1], 'W');
  }
  // The keepers' lamps in the arch's floor: the far row of the square lies farthest in.
  for (const { row, col, stood } of COUNT_PLACES) {
    k.set([DEEP - row, FLOOR_Y, col - 1], stood ? 'O' : 'o');
  }
  // The same iron post at the same corner as in the yard: near, left.
  k.set([-1, FEET_Y, -2], 'i');
  // The fire bowl on the left: a square of stone in the ground, the fire in its middle.
  k.box([-5, FLOOR_Y, -6], [-3, FLOOR_Y, -4], 's').set([-4, FEET_Y, -5], 'F');
  // The two voices: slates and stones in the arch, two on feet of their own.
  if (trialSlate) k.set([-1, FEET_Y, 2], 'w').set(SIGN_CELLS['trial-slate'], 'L');
  k.set(SIGN_CELLS['gate-slate'], 'L').set(SIGN_CELLS['gate-stone'], 'I');
  k.set([-4, FEET_Y, -7], 's').set(SIGN_CELLS['fire-stone'], 'I');
  k.set(SIGN_CELLS['sketch-stone'], 'I');
  // The gatekeeper's shed on the right, its door to the way, the bench inside.
  k.box([-6, FLOOR_Y, 3], [-1, FLOOR_Y, 8], 'p');
  k.box([-6, FEET_Y, 3], [-1, FEET_Y + 2, 8], 'p').box([-5, FEET_Y, 4], [-2, FEET_Y + 2, 7], '.');
  for (const [a, r] of [
    [-6, 3],
    [-6, 8],
    [-1, 3],
    [-1, 8],
  ]) {
    k.box([a, FEET_Y, r], [a, FEET_Y + 2, r], 'l');
  }
  k.box([-6, FEET_Y + 3, 3], [-1, FEET_Y + 3, 8], 'l');
  k.box([-4, FEET_Y, 3], [-3, FEET_Y + 1, 3], '.');
  k.box([-4, FEET_Y + 1, 8], [-3, FEET_Y + 1, 8], 'G').set([-6, FEET_Y + 1, 6], 'G');
  // Its lamp in the roof burns: bench and chest are found at night too.
  k.set([-3, FEET_Y + 3, 6], 'O');
  // Trial 1g: the gatekeeper's chest beside it: who makes a blade here sees it.
  k.set([-2, FEET_Y, 6], 'b').set([-2, FEET_Y, 5], 'C');
  return k
    .mark('all', [FRONT, FLOOR_Y, -SIDE], [DEEP, LANTERN_Y + 2, SIDE])
    .mark('lamps', [0, FLOOR_Y, -1], [DEEP, FLOOR_Y, 1])
    .mark('start', [-4, FEET_Y, 0])
    .mark('fire', [-4, FEET_Y, -5])
    .mark('bench', [-2, FEET_Y, 6])
    .mark('larder', [-2, FEET_Y, 5])
    .mark('shed', [-5, FEET_Y, 4], [-2, FEET_Y + 2, 7]);
}

const plan = draw(true);
export const S3_WAYGATE = plan.template(WORKS_PALETTE, Block.STONE_BRICKS);
export const WAYGATE_PLACEMENT = plan.placement(S3_WAYGATE);

/** The gate of the full story, by the same id and markers. */
const full = draw(false);
export const FULL_WAYGATE_PLACEMENT = full.placement(
  full.template(WORKS_PALETTE, Block.STONE_BRICKS),
);

/** Trial 1h: the crown of a tree whose trunk the shed took: without this it hangs in the air. */
const crown = new WorksPlan('crown', [-10, FEET_Y + 3, 2], [FRONT - 1, FEET_Y + 7, 8], '.');
export const S3_CROWN = crown.template(WORKS_PALETTE);
export const CROWN_PLACEMENT = crown.placement(S3_CROWN);
