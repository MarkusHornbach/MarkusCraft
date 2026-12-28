// Behind the Tor Gate (B4): a stair in the Tor down to a small lit room with a bowl; its last wall shuts off the Quiet Hall until B5a.
import type { StoryPlacement } from '../../layout';
import { LAND_PALETTE } from '../palette';
import { WorksPlan, type WorkCell } from '../plan';

/** The first cells behind the gate, and the feet's height there: the court's own. */
const X = 285;
const TOP = 49;
/** The first flight's lowest step is the second landing. */
const LANDING = 42;
export const ROOM_FEET = 39;
const ROOF = ROOM_FEET + 4;
/** The room seen from above: west to east, north to south; the mouth of the Hall is in its east wall. */
const ROOM = { x0: X + 1, x1: X + 6, z0: -37, z1: -31 } as const;
const MOUTH_Z = [-35, -33] as const;
/** Free air over each step. */
const HEAD = 4;

export function fireRoomPlacement(): StoryPlacement {
  const k = new WorksPlan('fire-room', [X, ROOM_FEET - 2, -43], [X + 8, TOP + 5, -29], ',', [0, 0]);
  const { x0, x1, z0, z1 } = ROOM;
  // The shells first: the rooms are cut into them.
  k.box([X, TOP - 1, -33], [X + 3, TOP + 5, -29], 's');
  k.box([X, LANDING - 1, -40], [X + 3, TOP + 4, -33], 's');
  k.box([X, LANDING - 1, -43], [X + 6, LANDING + 4, -39], 's');
  k.box([X, ROOM_FEET - 1, -40], [x1 + 1, ROOF, z1 + 1], 's');
  const air = (from: WorkCell, to: WorkCell): void => {
    k.box(from, to, '.');
  };
  air([X, TOP, -32], [X + 2, TOP + 4, -30]);
  // North along the gate's wall, back south beside itself, a step lower each cell.
  for (let i = 0; i <= TOP - LANDING - 1; i++)
    air([X + 1, TOP - 1 - i, -33 - i], [X + 2, TOP - 2 - i + HEAD, -33 - i]);
  air([X + 1, LANDING, -42], [X + 5, LANDING + 2, -40]);
  for (let i = 1; i <= LANDING - ROOM_FEET - 1; i++)
    air([X + 4, LANDING - i, -40 + i], [X + 5, LANDING - i + HEAD - 1, -40 + i]);
  air([x0, ROOM_FEET, z0], [x1, ROOF - 1, z1]);
  // The bowl in the floor, as at the shore: it always burns.
  const fire: WorkCell = [x0 + 2, ROOM_FEET, -34];
  k.box([fire[0] - 1, ROOM_FEET - 1, -35], [fire[0] + 1, ROOM_FEET - 1, -33], 'S');
  k.set([fire[0], ROOM_FEET - 1, -34], 'd').set(fire, 'F');
  // The Hall's mouth: a frame of wardstone bricks, shut with wardstone.
  const wall = x1 + 1;
  k.box([wall, ROOM_FEET, MOUTH_Z[0] - 1], [wall, ROOF - 1, MOUTH_Z[1] + 1], 'W');
  k.box([wall, ROOM_FEET, MOUTH_Z[0]], [wall, ROOF - 2, MOUTH_Z[1]], 'w');
  const slate: WorkCell = [wall, ROOM_FEET + 1, z1];
  const words: WorkCell = [wall, ROOM_FEET + 1, z0];
  k.set(slate, 'L').set(words, 'I');
  // Keepers' lamps in the walls, close enough that no step lies in the dark.
  for (const lamp of [
    [X + 3, TOP + 2, -31],
    [X, TOP - 3, -35],
    [X, LANDING + 2, -38],
    [X + 2, LANDING + 1, -43],
    [X + 4, LANDING + 1, -43],
    [X + 3, LANDING + 1, -39],
    [X, ROOM_FEET + 2, -34],
    [X + 5, ROOM_FEET + 2, z1 + 1],
    [X + 6, ROOM_FEET + 2, -38],
  ] as const)
    k.set(lamp, 'O');
  k.mark('fire', fire)
    .mark('slate', slate)
    .mark('words', words)
    .mark('top', [X, TOP, -31])
    .mark('mouth', [wall, ROOM_FEET, MOUTH_Z[0]], [wall, ROOF - 2, MOUTH_Z[1]])
    .mark('room', [x0, ROOM_FEET, z0], [x1, ROOF - 1, z1]);
  // The slope above stays as it is.
  return k.placement({ ...k.template(LAND_PALETTE), clearAbove: false });
}
