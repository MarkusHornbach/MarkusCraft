// The Count Yard of the Old Works (Trial 1a, finished in 1e): walls, plates, the panel, the door, the well.
import { Block } from '../../world/blocks';
import { COUNT_PLACES } from './count';
import { WORKS_PALETTE } from './palette';
import { FEET_Y, WorksPlan, type WorkCell } from './plan';
import { SIGN_CELLS } from './signCells';

const FLOOR_Y = FEET_Y - 1;
/** Free floor cells between two plates plus the plate itself: "two steps apart". */
const PLATE_STEP = 3;
/** The walls: the gateway's row, the door's row, the sides; the plates' middle. */
const NEAR = 3;
const FAR = 19;
const SIDE = 8;
const MIDDLE = 11;
const WALL_TOP = FEET_Y + 4;
/** The panel above the door: its lowest row. */
const PANEL_Y = FEET_Y + 4;
/** The way to the keepers' stair, in the left wall. */
const STAIR_AHEAD = [14, 15] as const;

const plateCell = (row: number, col: number): WorkCell => [
  MIDDLE + (1 - row) * PLATE_STEP,
  FLOOR_Y,
  (col - 1) * PLATE_STEP,
];
/** The far row of the square is the top row of the panel. */
const stoneCell = (row: number, col: number): WorkCell => [FAR, PANEL_Y + 2 - row, col - 1];

function draw(): WorksPlan {
  const k = new WorksPlan('yard', [NEAR, FLOOR_Y - 1, -SIDE], [FAR, PANEL_Y + 4, SIDE], '.');
  k.box([NEAR, FLOOR_Y - 1, -SIDE], [FAR, FLOOR_Y - 1, SIDE], 's');
  k.box([NEAR, FLOOR_Y, -SIDE], [FAR, FLOOR_Y, SIDE], 'S');
  // The walls with a course of old stone, higher over the door for the panel.
  k.box([NEAR, FEET_Y, -SIDE], [FAR, WALL_TOP, SIDE], 's');
  k.box([NEAR, FEET_Y + 3, -SIDE], [FAR, FEET_Y + 3, SIDE], 'W');
  k.box([NEAR + 1, FEET_Y, -SIDE + 1], [FAR - 1, WALL_TOP, SIDE - 1], '.');
  k.box([FAR, FEET_Y, -3], [FAR, PANEL_Y + 3, 3], 's');
  k.box([NEAR, FEET_Y, -1], [NEAR, FEET_Y + 3, 1], '.');
  // The door without a handle: of wood, so nobody takes it for a piece of the wall.
  k.box([FAR, FEET_Y, -1], [FAR, FEET_Y + 2, 1], 'p');
  k.box([STAIR_AHEAD[0], FEET_Y, -SIDE], [STAIR_AHEAD[1], FEET_Y + 2, -SIDE], '.');
  k.mark('walls', [NEAR, FLOOR_Y, -SIDE], [FAR, PANEL_Y + 4, SIDE], true)
    .mark('inner', [NEAR + 1, FEET_Y, -SIDE + 1], [FAR - 1, FEET_Y + 2, SIDE - 1])
    .mark('door', [FAR, FEET_Y, -1], [FAR, FEET_Y + 2, 1])
    .mark('camp', [MIDDLE + 1, FEET_Y, 0]);
  for (const { place, row, col } of COUNT_PLACES) {
    const plate = plateCell(row, col);
    const stone = stoneCell(row, col);
    k.set(plate, 'P').set(stone, 'o');
    k.mark(`plate-${place}`, plate)
      .mark(`on-${place}`, [plate[0], FEET_Y, plate[2]])
      .mark(`stone-${place}`, stone);
  }
  // An iron post stands at the near left corner of the plates, an iron stone at the panel's.
  const [pa, , pr] = plateCell(2, 0);
  const [sa, sy, sr] = stoneCell(2, 0);
  k.set([pa - 1, FEET_Y, pr - 1], 'i').set([sa, sy - 1, sr - 1], 'i');
  // The well in the near right corner, the cut stone on its ring.
  k.box([NEAR + 1, FEET_Y, SIDE - 3], [NEAR + 3, FEET_Y, SIDE - 1], 's');
  k.set([NEAR + 2, FEET_Y, SIDE - 2], '.').set([NEAR + 2, FLOOR_Y, SIDE - 2], 'w');
  // A roof on two posts: from the gate it is a well and no step.
  k.box([NEAR + 1, FEET_Y + 1, SIDE - 2], [NEAR + 1, FEET_Y + 2, SIDE - 2], 'l');
  k.box([NEAR + 3, FEET_Y + 1, SIDE - 2], [NEAR + 3, FEET_Y + 2, SIDE - 2], 'l');
  k.box([NEAR + 1, FEET_Y + 3, SIDE - 3], [NEAR + 3, FEET_Y + 3, SIDE - 1], 'p');
  k.set(SIGN_CELLS['well-stone'], 'I');
  // The slate beside the door.
  k.set(SIGN_CELLS['yard-slate'], 'L');
  return k.mark('well', SIGN_CELLS['well-stone']);
}

const plan = draw();
export const S3_COUNT_YARD = plan.template(WORKS_PALETTE, Block.STONE_BRICKS);
export const COUNT_YARD_PLACEMENT = plan.placement(S3_COUNT_YARD);
