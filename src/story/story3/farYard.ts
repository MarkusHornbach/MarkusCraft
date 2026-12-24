// The far yard of the Old Works (Story 3 H10): its walls, the five keepers' works and their fires, the asking lever.
import { Block } from '../../world/blocks';
import type { StoryPlacement } from '../layout';
import { drawLeverHouse, markLeverHouse } from './leverHouse';
import { FULL_PALETTE } from './palette';
import { FEET_Y, WorksPlan, type WorkCell } from './plan';

const FLOOR_Y = FEET_Y - 1;
/** The Works' own back wall: where the yard goes through it, it is left out. */
const OLD_BACK = 60;
/** The yard's new back wall and its two sides; the bunkhouse stands outside the right one. */
const BACK = 75;
const LEFT = -23;
const RIGHT = 7;
/** The cleft's far edge: the yard begins here. */
const EDGE = 51;
/** As high as the Works' other walls (10 blocks). */
const WALL_TOP = FEET_Y + 9;
const SKY = FEET_Y + 11;
const BOTTOM = FLOOR_Y - 3;
/** Every fire mouth lies at eye height. */
const MOUTH_Y = FEET_Y + 1;

export type MaterialId = 'wood' | 'clay' | 'stone' | 'glass' | 'iron';
/** The way a work's front looks: one step ahead or back, or one to the right or left. */
type Side = readonly [ahead: number, right: number];

export interface KeepersWork {
  readonly id: MaterialId;
  /** The block it is built of; its lever stands on the same one. */
  readonly block: number;
  /** Still warm: its lever goes up. */
  readonly warm: boolean;
  /** The middle of its five by five cells. */
  readonly centre: readonly [ahead: number, right: number];
  readonly front: Side;
  /** Its real fire mouth is on the other side: the front lies under rubble. */
  readonly mouthBehind?: true;
}

/** In the slate's order: wood, clay, stone, glass, iron. */
export const FIVE_WORKS: readonly KeepersWork[] = [
  { id: 'wood', block: Block.PLANKS, warm: false, centre: [55, -1], front: [1, 0] },
  { id: 'clay', block: Block.BRICKS, warm: true, centre: [62, -20], front: [0, 1] },
  { id: 'stone', block: Block.STONE_BRICKS, warm: false, centre: [72, -13], front: [-1, 0] },
  {
    id: 'glass',
    block: Block.GLASS,
    warm: true,
    centre: [56, -11],
    front: [0, 1],
    mouthBehind: true,
  },
  { id: 'iron', block: Block.IRON_BLOCK, warm: true, centre: [69, -20], front: [0, 1] },
];

/** What each work is drawn with: its body, its edges, and the pile beside it. */
const LOOKS: Readonly<Record<MaterialId, { body: string; edge: string }>> = {
  wood: { body: 'p', edge: 'l' },
  clay: { body: 'r', edge: 'r' },
  stone: { body: 's', edge: 's' },
  glass: { body: 'S', edge: 'G' },
  iron: { body: 'S', edge: 'i' },
};

/** The asking lever at the yard's end: far from the five (AC: 40 steps there and back at least). */
export const ASKING: WorkCell = [52, MOUTH_Y, -21];
/** Merrin's stone beside the rubble before the glass oven. */
export const OVEN_WORDS: WorkCell = [59, MOUTH_Y, -8];

/** The cell of a work's fire (or of the cold stone in its place) and the open mouth before it. */
export function fireOf(w: KeepersWork): { fire: WorkCell; mouth: WorkCell; out: Side } {
  const [a, r] = w.centre;
  const turn = w.mouthBehind ? -1 : 1;
  const out: Side = [w.front[0] * turn, w.front[1] * turn];
  return {
    fire: [a + out[0], MOUTH_Y, r + out[1]],
    mouth: [a + 2 * out[0], MOUTH_Y, r + 2 * out[1]],
    out,
  };
}

/** Seen from above, `along` steps out of the middle to a side and `across` to its left. */
const from = ({ centre }: KeepersWork, side: Side, along: number, across: number, y: number) =>
  [
    centre[0] + side[0] * along - side[1] * across,
    y,
    centre[1] + side[1] * along + side[0] * across,
  ] as const satisfies WorkCell;

function work(k: WorksPlan, w: KeepersWork): void {
  const [a, r] = w.centre;
  const { body, edge } = LOOKS[w.id];
  k.box([a - 2, FLOOR_Y, r - 2], [a + 2, FLOOR_Y, r + 2], 's');
  k.box([a - 2, FEET_Y, r - 2], [a + 2, FEET_Y + 2, r + 2], body);
  for (const da of [-2, 2])
    for (const dr of [-2, 2]) k.box([a + da, FEET_Y, r + dr], [a + da, FEET_Y + 2, r + dr], edge);
  // What a stone body does not tell: a band of the material above the mouth, with stone behind it.
  if (body === 'S') {
    k.box([a - 2, FEET_Y + 2, r - 2], [a + 2, FEET_Y + 2, r + 2], edge);
    k.box([a - 1, FEET_Y + 2, r - 1], [a + 1, FEET_Y + 2, r + 1], 'S');
  }
  // A roof one step in, and on it the chimney, or what is left of it.
  k.box([a - 1, FEET_Y + 3, r - 1], [a + 1, FEET_Y + 3, r + 1], edge);
  k.box([a, FEET_Y + 4, r], [a, FEET_Y + (w.mouthBehind ? 4 : 6), r], 's');
  const { fire, mouth } = fireOf(w);
  k.set(mouth, '.').set(fire, w.warm ? 'e' : 'S');
  // H13: a lamp behind the glass: without it a warm oven looked as brown as a cold one by day.
  if (w.warm) k.set([a, MOUTH_Y, r], 'O');
  // Its goods beside the front, so that one sees what was made here.
  const goods = w.id === 'glass' ? 'G' : w.id === 'iron' ? 'i' : body;
  k.set(from(w, w.front, 3, -2, FEET_Y), goods);
}

/** The oven's chimney fell over its front: no fire is seen from there, and nobody gets to the wall. */
function rubble(k: WorksPlan): void {
  const oven = FIVE_WORKS.find((w) => w.mouthBehind);
  if (!oven) return;
  const heights = [
    [1, 2, 3, 2, 1],
    [1, 3, 2, 1, 1],
    [0, 1, 2, 1, 0],
  ];
  heights.forEach((row, i) =>
    row.forEach((high, j) => {
      const at = from(oven, oven.front, 3 + i, j - 2, FEET_Y);
      if (high > 0) k.box(at, [at[0], FEET_Y + high - 1, at[2]], (i + j) % 2 === 0 ? 's' : 'S');
    }),
  );
  const [a, y, r] = OVEN_WORDS;
  k.set([a, y - 1, r], 'S').set(OVEN_WORDS, 'I');
}

/** Everything of the far yard; each of the two templates takes the cells that lie in its box. */
export function drawFarYard(k: WorksPlan): void {
  // The ground goes on where the old back wall stood, from the left wall to the bunkhouse's.
  k.box([OLD_BACK, BOTTOM, LEFT + 1], [BACK, FLOOR_Y - 1, RIGHT - 1], 'd');
  k.box([OLD_BACK, FLOOR_Y, LEFT + 1], [BACK, FLOOR_Y, RIGHT - 1], 'm');
  k.box([OLD_BACK, FEET_Y, LEFT + 1], [BACK, SKY, RIGHT - 1], '.');
  for (const [a, b] of [
    [
      [OLD_BACK + 1, LEFT],
      [BACK, LEFT],
    ],
    [
      [OLD_BACK + 1, RIGHT],
      [BACK, RIGHT],
    ],
    [
      [BACK, LEFT],
      [BACK, RIGHT],
    ],
  ] as const) {
    k.box([a[0], BOTTOM, a[1]], [b[0], WALL_TOP, b[1]], 's');
    k.box([a[0], WALL_TOP + 1, a[1]], [b[0], SKY, b[1]], '.');
    for (const y of [FEET_Y + 3, WALL_TOP]) k.box([a[0], y, a[1]], [b[0], y, b[1]], 'W');
  }
  // A low wall at the cleft's edge, open where the walk came over.
  k.box([EDGE, FEET_Y, LEFT + 1], [EDGE, FEET_Y, -2], 's').box(
    [EDGE, FEET_Y, 2],
    [EDGE, FEET_Y, RIGHT],
    's',
  );
  // Old paving: from the inner door past the works to the asking lever, and along the house.
  const paved = (a: number, r: number): boolean => (a * 5 + r * 3 + a * r) % 7 !== 0;
  for (let r = LEFT + 1; r < RIGHT; r++)
    for (let a = 59; a <= 60; a++) if (paved(a, r)) k.set([a, FLOOR_Y, r], 's');
  for (let a = 53; a <= 60; a++)
    for (let r = 4; r <= 6; r++) if (paved(a, r)) k.set([a, FLOOR_Y, r], 's');
  for (let a = 61; a <= 74; a++)
    for (let r = -8; r <= -7; r++) if (paved(a, r)) k.set([a, FLOOR_Y, r], 's');
  for (let a = 53; a <= 59; a++)
    for (let r = -18; r <= -17; r++) if (paved(a, r)) k.set([a, FLOOR_Y, r], 's');
  for (const w of FIVE_WORKS) work(k, w);
  rubble(k);
  k.set([ASKING[0], FEET_Y, ASKING[2]], 'w').set(ASKING, 'k');
  k.box([ASKING[0], FLOOR_Y, ASKING[2] - 1], [ASKING[0] + 1, FLOOR_Y, ASKING[2] + 1], 's');
  drawLeverHouse(k);
}

function draw(): WorksPlan {
  const k = new WorksPlan('far', [OLD_BACK + 1, BOTTOM, LEFT], [BACK, SKY, RIGHT], ',');
  drawFarYard(k);
  markLeverHouse(k);
  return k.mark('all', [OLD_BACK + 1, BOTTOM, LEFT], [BACK, SKY, RIGHT], true);
}

const plan = draw();
/** The far yard behind the Works' old back wall. */
export const FAR_YARD_PLACEMENT: StoryPlacement = plan.placement(
  plan.template(FULL_PALETTE, Block.STONE),
);
