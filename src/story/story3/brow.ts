// The two lookouts of Story 3 (H7): the Brow with its slate, the Stone Seat with Merrin's cold camp.
import { Block } from '../../world/blocks';
import type { StoryArea, StoryPlacement } from '../layout';
import { LAND_PALETTE } from './palette';
import { WorksPlan, type WorkCell } from './plan';
import { STORY3_BROW, STORY3_SEAT } from './site';

const [BROW_X, BROW_Y, BROW_Z] = STORY3_BROW;

/** The top stone: old paving in the grass, a cairn with the slate at its edge, seen from the shore. */
function drawBrow(): WorksPlan {
  const slate: WorkCell = [BROW_X, BROW_Y + 2, BROW_Z - 6];
  const k = new WorksPlan(
    'brow',
    [BROW_X - 2, BROW_Y, BROW_Z - 7],
    [BROW_X + 2, BROW_Y + 5, BROW_Z + 1],
    ',',
    [0, 0],
  );
  k.box([BROW_X - 2, BROW_Y + 1, BROW_Z - 7], [BROW_X + 2, BROW_Y + 5, BROW_Z + 1], '.');
  k.box([BROW_X - 1, BROW_Y, BROW_Z - 5], [BROW_X + 1, BROW_Y, BROW_Z], 'S');
  k.box([BROW_X - 2, BROW_Y, BROW_Z - 4], [BROW_X + 2, BROW_Y, BROW_Z - 1], 'S');
  k.box([BROW_X - 1, BROW_Y, BROW_Z - 4], [BROW_X + 1, BROW_Y, BROW_Z - 1], 's');
  // The cairn.
  const [x, y, z] = slate;
  k.box([x - 1, y - 2, z - 1], [x + 1, y - 2, z], 'S');
  k.box([x - 1, y - 1, z], [x + 1, y - 1, z], 'S').set([x, y - 1, z - 1], 'S');
  k.set([x, y - 1, z], 'w')
    .set(slate, 'L')
    .set([x, y + 1, z], 'S');
  return k
    .mark('slate', slate)
    .mark('cairn', [x, y - 1, z], [x, y + 1, z])
    .mark('stand', [BROW_X, BROW_Y + 1, BROW_Z - 3])
    .mark('top', [BROW_X - 2, BROW_Y + 1, BROW_Z - 7], [BROW_X + 2, BROW_Y + 5, BROW_Z + 1]);
}

const [SEAT_X, SEAT_Y, SEAT_Z] = STORY3_SEAT;
/** The tower's height, one step each. */
const SEAT_HIGH = 12;
/** The columns around the 3 × 3 tower in walking order; the side of the seat's view stays free. */
const SEAT_STEPS: readonly (readonly [number, number])[] = [
  ...[-2, -1, 0, 1].map((d) => [d, 2] as const),
  ...[2, 1, 0, -1].map((d) => [2, d] as const),
  ...[2, 1, 0, -1].map((d) => [d, -2] as const),
];

function drawSeat(): WorksPlan {
  const k = new WorksPlan(
    'seat',
    [SEAT_X - 8, SEAT_Y, SEAT_Z - 5],
    [SEAT_X + 2, SEAT_Y + SEAT_HIGH + 4, SEAT_Z + 5],
    ',',
    [0, 0],
  );
  const top = SEAT_Y + SEAT_HIGH;
  k.box([SEAT_X - 2, SEAT_Y + 1, SEAT_Z - 2], [SEAT_X + 2, top + 4, SEAT_Z + 2], '.');
  k.box([SEAT_X - 2, SEAT_Y, SEAT_Z - 2], [SEAT_X + 2, SEAT_Y, SEAT_Z + 2], 'S');
  k.box([SEAT_X - 1, SEAT_Y + 1, SEAT_Z - 1], [SEAT_X + 1, top, SEAT_Z + 1], 's');
  for (const y of [4, 8, SEAT_HIGH]) {
    k.box([SEAT_X - 1, SEAT_Y + y, SEAT_Z - 1], [SEAT_X + 1, SEAT_Y + y, SEAT_Z + 1], 'S');
  }
  SEAT_STEPS.forEach(([dx, dz], i) => {
    k.set([SEAT_X + dx, SEAT_Y + 1 + i, SEAT_Z + dz], 'S');
  });
  // The seat looks at the Brow and the shore: a back and two arms.
  k.box([SEAT_X + 1, top + 1, SEAT_Z - 1], [SEAT_X + 1, top + 2, SEAT_Z + 1], 's');
  k.set([SEAT_X, top + 1, SEAT_Z - 1], 's').set([SEAT_X, top + 1, SEAT_Z + 1], 's');
  const small: WorkCell = [SEAT_X + 1, top + 2, SEAT_Z];
  k.set(small, 'I');
  // The camp below: a ring of stones round old ashes, a cairn, two cut stones on feet.
  const camp: WorkCell = [SEAT_X - 5, SEAT_Y, SEAT_Z];
  const [cx, cy, cz] = camp;
  k.box([cx - 3, cy + 1, cz - 5], [cx + 2, cy + 5, cz + 5], '.');
  k.box([cx - 3, cy, cz - 5], [cx + 2, cy, cz + 5], 'm');
  k.box([cx - 1, cy, cz - 1], [cx + 1, cy, cz + 1], 'S').set(camp, 'c');
  k.box([cx - 1, cy + 1, cz - 4], [cx, cy + 1, cz - 3], 'S').set([cx, cy + 2, cz - 3], 'S');
  const words: WorkCell = [cx + 1, cy + 2, cz + 3];
  const sketch: WorkCell = [cx + 1, cy + 2, cz - 3];
  for (const [x, y, z] of [words, sketch]) k.set([x, y - 1, z], 's').set([x, y, z], 'I');
  return k
    .mark('words', words)
    .mark('sketch', sketch)
    .mark('top-words', small)
    .mark('camp', [cx, cy + 1, cz])
    .mark('top', [SEAT_X, top + 1, SEAT_Z])
    .mark('tower', [SEAT_X - 1, SEAT_Y + 1, SEAT_Z - 1], [SEAT_X + 1, top + 2, SEAT_Z + 1]);
}

const brow = drawBrow();
const seat = drawSeat();
/**
 * Two way stones between the shore and the Brow, each where a tree stood on the line: without
 * them only a slit between trunk and leaves shows the cairn.
 */
function wayStone(id: string, [x, y, z]: WorkCell): StoryPlacement {
  const k = new WorksPlan(id, [x - 3, y, z - 3], [x + 3, y + 8, z + 3], ',', [0, 0]);
  k.box([x - 3, y + 2, z - 3], [x + 3, y + 8, z + 3], '.');
  k.set([x, y, z], 'S').set([x, y + 1, z], 'S');
  return k.placement(k.template(LAND_PALETTE));
}

export const LOOKOUT_PLACEMENTS: readonly StoryPlacement[] = [
  wayStone('way-1', [17, 56, 6]),
  wayStone('way-2', [34, 59, 9]),
  brow.placement(brow.template(LAND_PALETTE, Block.STONE)),
  seat.placement(seat.template(LAND_PALETTE, Block.STONE)),
];

/** The Brow's top: who stands there has looked over the valley. */
export const BROW_AREAS: readonly StoryArea[] = [
  { id: 'brow-top', boxes: [{ marker: 'brow.top' }] },
];
