// Where no natural enemy lives in Story 3 (H7): round every place of the first half and along the ways between them.
import { STORY3_CALM_RADIUS, STORY3_CALM_WAY, WORLD_HEIGHT } from '../../game/config';
import type { CellBox } from '../areas';
import type { StoryArea } from '../layout';
import {
  STORY3_BROW,
  STORY3_CUT,
  STORY3_LOWFIRE,
  STORY3_OAK,
  STORY3_SEAT,
  STORY3_STONES,
  WORKS_CENTRE_Z,
  WORKS_GATE_X,
} from './site';

type Column = readonly [x: number, z: number];

const column = ([x, , z]: readonly [number, number, number]): Column => [x, z];

const SHORE = column(STORY3_LOWFIRE);
const BROW = column(STORY3_BROW);
const SEAT = column(STORY3_SEAT);
const OAK = column(STORY3_OAK);
const GATE: Column = [WORKS_GATE_X, WORKS_CENTRE_Z];
/** The bunkhouse, on the far side of the Works. */
const FAR_SIDE: Column = [WORKS_GATE_X + 56, WORKS_CENTRE_Z + 16];
const CUT = column(STORY3_CUT);
const STONES = column(STORY3_STONES);

const PLACES: readonly Column[] = [SHORE, BROW, SEAT, OAK, GATE, FAR_SIDE, CUT, STONES];

/** The straight ways a player takes between them, by the storybook's order. */
const WAYS: readonly (readonly [Column, Column])[] = [
  [SHORE, BROW],
  [SHORE, OAK],
  [SHORE, GATE],
  [BROW, OAK],
  [BROW, SEAT],
  [BROW, GATE],
  [OAK, GATE],
  [SEAT, GATE],
  [GATE, FAR_SIDE],
  [FAR_SIDE, CUT],
  [FAR_SIDE, STONES],
  [CUT, STONES],
];

function around([x, z]: Column, r: number): CellBox {
  return { from: [x - r, 0, z - r], to: [x + r, WORLD_HEIGHT - 1, z + r] };
}

/** Boxes along a way, close enough that none of it is nearer than `STORY3_CALM_WAY` to open land. */
function along([a, b]: readonly [Column, Column]): CellBox[] {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / STORY3_CALM_WAY);
  return Array.from({ length: n - 1 }, (_, i) => {
    const t = (i + 1) / n;
    const at = (k: 0 | 1): number => Math.round(a[k] + (b[k] - a[k]) * t);
    return around([at(0), at(1)], STORY3_CALM_WAY);
  });
}

export const CALM_AREA: StoryArea = {
  id: 'calm-land',
  boxes: [...PLACES.map((p) => around(p, STORY3_CALM_RADIUS)), ...WAYS.flatMap(along)],
};
