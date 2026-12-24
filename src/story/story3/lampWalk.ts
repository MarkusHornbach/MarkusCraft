// The Lamp Walk, the cleft, the Undercroft and the far side of the Old Works (Trial 1e), and the keepers' stair.
import { Block } from '../../world/blocks';
import { ASKING, drawFarYard } from './farYard';
import { FULL_PALETTE, WORKS_PALETTE } from './palette';
import { FEET_Y, WorksPlan, type WorkCell } from './plan';
import { SIGN_CELLS } from './signCells';

const FLOOR_Y = FEET_Y - 1;
/** Inside the wall, seen from above: behind the yard's far wall to the back wall, and the sides. */
const NEAR = 20;
const BACK = 60;
const SIDE = 23;
/** Nobody climbs from the yard's walls onto this one: it is the yard door's wall too. */
const CROSS_TOP = FEET_Y + 10;
/** One more than two above the tallest tree beside it: nobody jumps onto it (AC5.5). */
const WALL_TOP = FEET_Y + 9;

/** The cleft's first and last step, and its floor: 12 below, so a fall costs 8. */
const CLEFT = [27, 50] as const;
const CLEFT_FEET = FEET_Y - 12;
/** The spans are five long: a jump on the level clears less than four. */
const SPAN_1 = [27, 31] as const;
const PIER_1 = [32, 33] as const;
const SPAN_2 = [34, 38] as const;
/** The second pier is a tower with the stair in it; behind it the third span fell. */
const PIER_2 = [39, 43] as const;

/** The Undercroft's floor lies under the cleft's: three high, two blocks of roof. */
const UNDER = FEET_Y - 17;
const UNDER_TOP = UNDER + 2;
/** Lowest layer of the template: the Undercroft's floor. */
const BASE = UNDER - 1;
/** The first run goes to the right under the cleft, the second ahead under the far side. */
const RUN_1_AHEAD = 40;
const RUN_2_RIGHT = 21;
const CUP_1_RIGHT = 4;
const CUP_2_AHEAD = 57;

/** The ledge under the window: five below the walk. */
const LEDGE = FEET_Y - 5;

/** The keepers' stair: two wide, one up each step from the cleft's near side to the yard. */
const STAIR_RIGHT = [-11, -10] as const;
const STAIR_TOP_AHEAD = 15;

/** A lamp cup: a foot of old stone, the open cell for the fire above it. */
function cup(k: WorksPlan, name: string, foot: WorkCell): void {
  k.set(foot, 'o').mark(name, [foot[0], foot[1] + 1, foot[2]]);
}

function groundAndWalls(k: WorksPlan): void {
  k.box([NEAR, FLOOR_Y - 3, -SIDE], [BACK, FLOOR_Y - 1, SIDE], 'd');
  k.box([NEAR, FLOOR_Y, -SIDE], [BACK, FLOOR_Y, SIDE], 'm');
  k.box([NEAR, FEET_Y, -SIDE], [BACK, CROSS_TOP + 1, SIDE], '.');
  for (const [from, to, top] of [
    [[NEAR, -SIDE], [NEAR, SIDE], CROSS_TOP],
    [[BACK, -SIDE], [BACK, SIDE], WALL_TOP],
    [[NEAR, -SIDE], [BACK, -SIDE], WALL_TOP],
    [[NEAR, SIDE], [BACK, SIDE], WALL_TOP],
  ] as const) {
    k.box([from[0], FLOOR_Y - 3, from[1]], [to[0], top, to[1]], 's');
    k.box([from[0], FEET_Y + 3, from[1]], [to[0], FEET_Y + 3, to[1]], 'W');
    k.box([from[0], top, from[1]], [to[0], top, to[1]], 'W');
  }
}

function cleft(k: WorksPlan): void {
  const [near, far] = CLEFT;
  k.box([near - 1, CLEFT_FEET - 1, -SIDE], [far + 1, FLOOR_Y - 1, SIDE], 'S');
  k.box([near, CLEFT_FEET, -SIDE + 1], [far, FLOOR_Y, SIDE - 1], '.');
  // Fallen stone at the foot of both faces, and what is left of the third span under its gap.
  for (let r = -SIDE + 1; r < SIDE; r++) {
    const high = (r * r * 7 + 23 * SIDE + r * 5) % 4;
    if (r < -12 || (r > -9 && r < 18)) {
      if (high > 1) k.box([near, CLEFT_FEET, r], [near, CLEFT_FEET + high - 2, r], 'S');
      if (high < 2) k.box([far, CLEFT_FEET, r], [far, CLEFT_FEET + high, r], 'S');
    }
  }
  for (const [a, r] of [
    [46, -1],
    [46, 0],
    [47, 1],
    [48, -1],
    [49, 0],
  ])
    k.set([a, CLEFT_FEET, r], 's');
}

function walk(k: WorksPlan): void {
  const top = FEET_Y + 4;
  // Roofed and walled as far as the ground goes; one block of the roof still reaches out.
  k.box([NEAR + 1, FLOOR_Y, -2], [CLEFT[0] - 1, FLOOR_Y, 2], 's');
  k.box([NEAR + 1, FEET_Y, -2], [CLEFT[0] - 1, top, 2], 's');
  k.box([NEAR, FEET_Y, -1], [CLEFT[0] - 1, FEET_Y + 2, 1], '.');
  k.box([NEAR + 1, FEET_Y + 3, -1], [CLEFT[0] - 1, FEET_Y + 3, 1], '.');
  k.box([CLEFT[0], top, -2], [CLEFT[0], top, 2], 's');
  cup(k, 'walk-cup-1', [CLEFT[0] - 1, FEET_Y, 1]);
  // The bay on the right with the window in its sunk floor, and the third cup beside it.
  k.box([21, FLOOR_Y - 1, 2], [25, top, 5], 's');
  k.box([22, FEET_Y - 1, 2], [24, FEET_Y + 2, 4], '.');
  k.box([22, FLOOR_Y, 2], [24, FLOOR_Y, 2], 's');
  k.box([22, FLOOR_Y - 1, 3], [23, FLOOR_Y - 1, 4], 'G');
  cup(k, 'window-cup', [24, FLOOR_Y, 3]);
  k.set([24, FLOOR_Y, 4], 's');
  k.set(SIGN_CELLS['walk-slate'], 'L').set(SIGN_CELLS['window-slate'], 'L');
  // The ledge below: a dark chamber nobody can enter.
  k.box([20, LEDGE - 1, 1], [26, LEDGE + 2, 13], 'S');
  k.box([21, LEDGE, 2], [25, LEDGE + 2, 12], '.');
  k.mark('ledge', [21, LEDGE, 2], [25, LEDGE + 1, 12]);
  k.mark('ledge-lit', [23, LEDGE, 3]).mark('window', [23, FLOOR_Y, 3]);
}

function piers(k: WorksPlan, full: boolean): void {
  const foot = CLEFT_FEET;
  k.box([PIER_1[0], foot, -2], [PIER_1[1], FLOOR_Y, 2], 's');
  cup(k, 'walk-cup-2', [PIER_1[1], FEET_Y, 1]);
  k.box([PIER_1[0], FEET_Y, -2], [PIER_1[1], FEET_Y, -2], 's');
  k.box([PIER_1[0], FEET_Y, 2], [PIER_1[1], FEET_Y, 2], 's');
  k.mark('span-1', [SPAN_1[0], FLOOR_Y, -1], [SPAN_1[1], FLOOR_Y, 1]);
  k.mark('span-2', [SPAN_2[0], FLOOR_Y, -1], [SPAN_2[1], FLOOR_Y, 1]);

  // The tower: a stair round a core, 17 steps down to the Undercroft.
  k.box([PIER_2[0], BASE, -3], [PIER_2[1], FEET_Y + 4, 3], 's');
  k.box([PIER_2[0], FEET_Y + 3, -3], [PIER_2[1], FEET_Y + 3, 3], 'W');
  k.box([PIER_2[0] + 1, UNDER, -2], [PIER_2[1] - 1, FEET_Y + 2, 2], '.');
  k.box([PIER_2[0] + 2, UNDER, -1], [PIER_2[0] + 2, FEET_Y + 2, 1], 's');
  const ring: (readonly [number, number])[] = [
    [40, 1],
    [40, 0],
    [40, -1],
    [40, -2],
    [41, -2],
    [42, -2],
    [42, -1],
    [42, 0],
    [42, 1],
    [42, 2],
    [41, 2],
    [40, 2],
  ];
  // Level as far as the seventh cell, then one down each cell.
  for (let i = 0; i < 24; i++) {
    const [a, r] = ring[i % ring.length];
    const step = FLOOR_Y - Math.max(0, i - 6);
    k.set([a, step, r], full && i > 6 ? 'W' : 's');
    // H13: no way on under the last turn: who ran past the way out went round and round there.
    if (full && i >= ring.length && step > UNDER) k.box([a, UNDER, r], [a, step - 1, r], 's');
  }
  // Nobody steps off the landing into the turn below it.
  k.box([40, FEET_Y, 2], [40, FEET_Y + 2, 2], 's');
  k.box([PIER_2[0], FEET_Y, -1], [PIER_2[0], FEET_Y + 2, 1], '.');
  // Two slits for the day, and one that looks at the far side.
  k.box([PIER_2[1], FEET_Y - 6, 0], [PIER_2[1], FEET_Y - 4, 0], 'G');
  k.box([41, FEET_Y - 6, -3], [41, FEET_Y - 4, -3], 'G');
  k.box([PIER_2[1], FEET_Y + 1, -1], [PIER_2[1], FEET_Y + 1, -1], 'G');
  // The tower's foot opens into the first run.
  k.box([RUN_1_AHEAD, UNDER, 3], [RUN_1_AHEAD, UNDER + 1, 3], '.');
  // Merrin's stone in the core: whoever comes off the walk has it before them.
  k.set(SIGN_CELLS['stair-stone'], 'I');
  if (full) towerByDay(k);
  k.mark('stair-head', [40, FEET_Y, 0]).mark('stair-foot', [40, UNDER, 2]);
}

/**
 * Story 3 H13, the full story only (players took the stair for a dead end): a slit at each turn down
 * to the cleft's floor, so that by day its light falls to the foot, and pale stone round the way out.
 * The pale steps, and the stone under the last turn, are set with the stair.
 */
function towerByDay(k: WorksPlan): void {
  const [near, far] = PIER_2;
  k.box([41, FEET_Y - 4, 3], [41, FEET_Y - 3, 3], 'G');
  k.box([near, FEET_Y - 7, 0], [near, FEET_Y - 5, 0], 'G');
  k.box([41, CLEFT_FEET + 2, -3], [41, CLEFT_FEET + 3, -3], 'G');
  k.box([far, CLEFT_FEET + 1, 0], [far, CLEFT_FEET + 2, 0], 'G');
  k.box([41, CLEFT_FEET + 1, 3], [41, CLEFT_FEET + 3, 3], 'G');
  for (const a of [RUN_1_AHEAD - 1, RUN_1_AHEAD + 1]) k.box([a, UNDER, 3], [a, UNDER + 2, 3], 'W');
  k.set([RUN_1_AHEAD, UNDER + 2, 3], 'W').set([RUN_1_AHEAD, UNDER - 1, 3], 'W');
}

function undercroft(k: WorksPlan): void {
  const a = RUN_1_AHEAD;
  const r = RUN_2_RIGHT;
  // The shells first: the rooms cut into each other.
  const rooms: [WorkCell, WorkCell][] = [
    [
      [a - 1, UNDER, CUP_1_RIGHT],
      [a + 1, UNDER_TOP, r + 1],
    ],
    [
      [a - 1, UNDER, r - 1],
      [CUP_2_AHEAD + 1, UNDER_TOP, r + 1],
    ],
    // A dark place beside each run, from where one reaches the runner in time.
    [
      [a - 8, UNDER, 10],
      [a - 2, UNDER_TOP, 11],
    ],
    [
      [50, UNDER, r - 8],
      [51, UNDER_TOP, r - 2],
    ],
  ];
  for (const [from, to] of rooms) {
    k.box(
      [from[0] - 1, from[1] - 1, from[2] - 1],
      [to[0] + 1, Math.min(to[1] + 1, CLEFT_FEET - 1), to[2] + 1],
      's',
    );
  }
  for (const [from, to] of rooms) k.box(from, to, '.');
  k.mark('run-1', ...rooms[0]).mark('run-2', ...rooms[1]);
  k.mark('niche-1', ...rooms[2]).mark('niche-2', ...rooms[3]);
  cup(k, 'under-cup-1', [a + 1, UNDER, CUP_1_RIGHT]);
  cup(k, 'under-cup-2', [CUP_2_AHEAD, UNDER, r + 1]);
  // The old shaft: glass in the cleft's floor, open to the sun.
  k.box([a - 1, UNDER_TOP + 1, r - 1], [a + 1, UNDER_TOP + 1, r + 1], '.');
  k.box([a - 1, CLEFT_FEET - 1, r - 1], [a + 1, CLEFT_FEET - 1, r + 1], 'G');
  k.mark('sun', [a, UNDER, r]);
}

function farStair(k: WorksPlan): void {
  // Up to the left in nine steps, a landing, and back to the right in eight.
  k.box([54, BASE, 7], [59, FLOOR_Y - 1, 19], 's');
  for (let i = 0; i < 9; i++) {
    k.box([55, UNDER + 1 + i, 18 - i], [56, UNDER + 4 + i, 18 - i], '.');
  }
  k.box([55, UNDER + 9, 8], [59, UNDER + 12, 9], '.');
  for (let i = 0; i < 8; i++) {
    const top = Math.min(UNDER + 13 + i, FEET_Y);
    k.box([58, UNDER + 10 + i, 10 + i], [59, top, 10 + i], '.');
  }
  k.box([55, UNDER, 19], [56, UNDER_TOP, 19], '.');
}

function bunkhouse(k: WorksPlan): void {
  const top = FEET_Y + 4;
  k.box([51, FLOOR_Y, 8], [59, FLOOR_Y, 22], 's');
  k.box([51, FEET_Y, 8], [59, top - 1, 22], 's').box([51, top, 8], [59, top, 22], 'p');
  k.box([52, FEET_Y, 9], [59, top - 1, 22], '.');
  // The stair comes up along the back wall, a low wall round its opening.
  k.box([58, FLOOR_Y, 13], [59, FLOOR_Y, 16], '.');
  k.box([57, FEET_Y, 12], [57, FEET_Y, 16], 's').box([58, FEET_Y, 12], [59, FEET_Y, 12], 's');
  // Windows to the cleft and the yard, and the shut door.
  for (const r of [10, 13, 16, 19]) k.box([51, FEET_Y + 1, r], [51, FEET_Y + 2, r + 1], 'G');
  k.box([56, FEET_Y + 1, 8], [57, FEET_Y + 2, 8], 'G');
  k.box([53, FEET_Y, 8], [54, FEET_Y + 2, 8], 'p');
  // Two panes in the roof: day falls on the stair, so its top is no black hole, and on the stones.
  k.box([58, top, 14], [59, top, 15], 'G').box([58, top, 20], [59, top, 21], 'G');
  // Six beds: five with the cover on the floor, one made.
  const beds: [WorkCell, WorkCell, WorkCell | null][] = [
    [[52, FEET_Y, 9], [53, FEET_Y, 9], null],
    [
      [52, FEET_Y, 12],
      [53, FEET_Y, 12],
      [53, FLOOR_Y, 13],
    ],
    [
      [52, FEET_Y, 15],
      [53, FEET_Y, 15],
      [54, FLOOR_Y, 15],
    ],
    [
      [52, FEET_Y, 18],
      [53, FEET_Y, 18],
      [53, FLOOR_Y, 17],
    ],
    [
      [52, FEET_Y, 21],
      [53, FEET_Y, 21],
      [54, FLOOR_Y, 21],
    ],
    [
      [57, FEET_Y, 22],
      [57, FEET_Y, 21],
      [56, FLOOR_Y, 21],
    ],
  ];
  for (const [head, foot, cover] of beds) {
    k.set(head, 't').set(foot, cover ? 'p' : 't');
    if (cover) k.set(cover, 't');
  }
  // The table and, over it, the lamp that went out.
  k.box([55, FEET_Y, 17], [55, FEET_Y, 19], 'p');
  k.set([55, top - 1, 18], 'o');
  // The two voices on feet of stone, never in the outer walls: they would be read from outside.
  for (const [id, ch] of [
    ['bunk-stone', 'I'],
    ['bunk-slate', 'L'],
  ] as const) {
    const [a, y, r] = SIGN_CELLS[id];
    k.set([a, y - 1, r], 's').set([a, y, r], ch);
  }
  k.mark('bunkhouse', [52, FEET_Y, 9], [59, FEET_Y + 2, 22]);
  k.mark('stair-top', [58, FEET_Y, 18]);
  // What is left of the walk on this side.
  k.box([51, FLOOR_Y, -2], [53, FLOOR_Y, 2], 's');
  k.set([51, FEET_Y, -2], 's').set([51, FEET_Y, 2], 's').set([52, FEET_Y, 2], 's');
  k.mark('far-yard', [CLEFT[1] + 1, FEET_Y, -SIDE + 1], [BACK - 1, FEET_Y + 2, 7]);
}

/**
 * Story 3 H9, the full story only: the small door in the bunkhouse's back wall with its cup and
 * Merrin's stone over it, and the stone beside the door in its side (the inner door). Outside the
 * ground lies one lower: the wall's foot is the threshold.
 */
function doors(k: WorksPlan): void {
  k.box([BACK, FEET_Y, 19], [BACK, FEET_Y + 1, 20], 'p');
  k.mark('small-door', [BACK, FEET_Y, 19], [BACK, FEET_Y + 1, 20]);
  k.mark('threshold', [BACK, FEET_Y, 19]);
  const foot: WorkCell = [BACK - 1, FEET_Y, 21];
  cup(k, 'small-cup', foot);
  // Over the cup, inside: in the outer wall it would be read from outside.
  const words: WorkCell = [foot[0], foot[1] + 2, foot[2]];
  k.set(words, 'I').mark('small-words', words);
  const inner: WorkCell = [55, FEET_Y + 1, 8];
  k.set(inner, 'I').mark('inner-words', inner);
  k.mark('inner-door', [53, FEET_Y, 8], [54, FEET_Y + 2, 8]);
  k.mark('inner-front', [53, FEET_Y, 9], [55, FEET_Y + 2, 11]);
}

/** The keepers' stair from step `from` down to step `to`, cut into whatever is there. */
function keepersStair(k: WorksPlan, from: number, to: number): void {
  const [r0, r1] = STAIR_RIGHT;
  for (let a = from; a <= to; a++) {
    const feet = Math.min(FEET_Y, FEET_Y + STAIR_TOP_AHEAD - a);
    k.box([a, feet - 1, r0 - 1], [a, feet + 4, r1 + 1], 's');
    k.box([a, feet, r0], [a, feet + 3, r1], '.');
  }
}

function drawWorks(full = false): WorksPlan {
  const k = new WorksPlan('works', [NEAR, BASE, -SIDE], [BACK, CROSS_TOP + 1, SIDE], ',');
  groundAndWalls(k);
  cleft(k);
  walk(k);
  undercroft(k);
  farStair(k);
  piers(k, full);
  bunkhouse(k);
  if (full) {
    doors(k);
    drawFarYard(k);
    k.mark('asking', ASKING);
  }
  keepersStair(k, NEAR, CLEFT[0] - 1);
  return k
    .mark('all', [NEAR, BASE, -SIDE], [BACK, CROSS_TOP + 1, SIDE], true)
    .mark('cleft', [CLEFT[0], CLEFT_FEET, -SIDE + 1], [CLEFT[1], CLEFT_FEET + 2, SIDE - 1])
    .mark('cleft-floor', [36, CLEFT_FEET, -8]);
}

function drawStair(): WorksPlan {
  const [r0, r1] = STAIR_RIGHT;
  const near = STAIR_TOP_AHEAD - 2;
  const far = NEAR - 1;
  const lowest = FEET_Y + STAIR_TOP_AHEAD - far - 1;
  const k = new WorksPlan('stair', [near - 1, lowest, r0 - 1], [far, FEET_Y + 4, r1 + 1], 's');
  keepersStair(k, near, far);
  // The top is a small house against the yard's wall.
  k.box([near, FEET_Y, r0], [STAIR_TOP_AHEAD + 1, FEET_Y + 3, r1], '.');
  k.box([near + 1, FEET_Y, r1 + 1], [STAIR_TOP_AHEAD, FEET_Y + 2, r1 + 1], '.');
  k.box([near - 1, FEET_Y + 4, r0 - 1], [far, FEET_Y + 4, r1 + 1], 's');
  return k
    .mark('all', [near - 1, lowest, r0 - 1], [far, FEET_Y + 4, r1 + 1], true)
    .mark('top', [STAIR_TOP_AHEAD - 1, FEET_Y, r1]);
}

const works = drawWorks();
export const S3_WORKS = works.template(WORKS_PALETTE);
export const WORKS_BODY_PLACEMENT = works.placement(S3_WORKS);

/** The full story's Works: the same template with two doors and the yard's end open, by the same id and markers. */
const fullWorks = drawWorks(true);
export const FULL_WORKS_PLACEMENT = fullWorks.placement(fullWorks.template(FULL_PALETTE));

const stair = drawStair();
export const S3_KEEPERS_STAIR = stair.template(WORKS_PALETTE, Block.STONE_BRICKS);
export const KEEPERS_STAIR_PLACEMENT = stair.placement(S3_KEEPERS_STAIR);
