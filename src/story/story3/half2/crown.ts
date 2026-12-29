// The Tor's top: Merrin's third camp and its stone (B4), the stair from the Bar Room up to the crown and the level ground before its door (B6a).
import { Block } from '../../../world/blocks';
import type { StoryAppearing } from '../../appearing';
import type { StoryArea, StoryPlacement } from '../../layout';
import type { Trigger } from '../../triggers';
import { LAND_PALETTE } from '../palette';
import { WorksPlan, type WorkCell } from '../plan';
import { ROOM_FEET } from './fireRoom';
import { HallPlan, floor } from './hallPlan';
import { CHOSEN, CROWN_NOTICES, END_OPEN, END_SEALED } from './voicesEnd';

/** The camp's floor: level with the ledge one climbs up to from the west. */
const FLOOR = 89;
const FROM: WorkCell = [318, FLOOR, -40];
const TO: WorkCell = [320, FLOOR, -38];

export function torTopPlacement(): StoryPlacement {
  const k = new WorksPlan(
    'tor-top',
    [FROM[0] - 1, FLOOR, FROM[2]],
    [TO[0] + 1, FLOOR + 5, TO[2]],
    ',',
    [0, 0],
  );
  k.box([FROM[0], FLOOR + 1, FROM[2]], [TO[0], FLOOR + 5, TO[2]], '.');
  // A floor of old bricks round the ashes, as in the ore hall.
  k.box(FROM, TO, 's').set([FROM[0] + 1, FLOOR, FROM[2] + 1], 'c');
  const words: WorkCell = [TO[0] + 1, FLOOR + 2, -39];
  k.set([words[0], FLOOR + 1, words[2]], 'S').set(words, 'I');
  k.mark('words', words)
    .mark('all', FROM, [TO[0] + 1, FLOOR + 2, TO[2]])
    .mark('firm', [FROM[0] - 1, FLOOR + 1, FROM[2]]);
  return k.placement(k.template(LAND_PALETTE));
}

/**
 * The way out (B6a): from the Bar Room's south wall round a square core up to the crown. It stands from the
 * start; a stone at its foot and one at its head go with the last choice.
 */
const BAR = ROOM_FEET + 7;
/** The doorway in the Bar Room's wall; the room's template draws it. */
export const CROWN_WAY_X = [317, 318] as const;
const WAY_Z = -51;
/** The shaft inside its walls: two lanes wide on every side of the core. */
const IN = { x0: 322, x1: 327, z0: -47, z1: -42 } as const;
const LANE = { x0: CROWN_WAY_X[0], x1: IN.x1, z0: WAY_Z + 1, z1: WAY_Z + 2 } as const;
/** The first landing, the last one, and the land's own height before it. */
const [START, END] = [BAR + 3, 94];
/** Rounds of twelve steps, three to a side, so there is always room over one's head. */
const ROUND = 12;
const SIDE = 3;
/** From here on the shaft's walls stand in the open. */
const PEAK = 85;
/** The template ends here; the next one goes on above. */
const CUT = 60;
const ROOF = END + 4;

interface Flat {
  readonly x: readonly [number, number];
  readonly z: readonly [number, number];
}
/** The steps of one round from the landing at the foot: east, south, west, north; corners are steps two by two. */
const STEPS: readonly Flat[] = (() => {
  const { x0, x1, z0, z1 } = IN;
  const [west, east] = [[x0, x0 + 1] as const, [x1 - 1, x1] as const];
  const [north, south] = [[z0, z0 + 1] as const, [z1 - 1, z1] as const];
  const one = (v: number): readonly [number, number] => [v, v];
  return [
    { x: west, z: north },
    { x: one(x0 + 2), z: north },
    { x: one(x0 + 3), z: north },
    { x: east, z: north },
    { x: east, z: one(z0 + 2) },
    { x: east, z: one(z0 + 3) },
    { x: east, z: south },
    { x: one(x1 - 2), z: south },
    { x: one(x1 - 3), z: south },
    { x: west, z: south },
    { x: west, z: one(z1 - 2) },
    { x: west, z: one(z1 - 3) },
  ];
})();

/** Walls, core, steps and lamps of the shaft between two heights, whichever template they lie in. */
function drawShaft(k: HallPlan, from: number, to: number): void {
  const { x0, x1, z0, z1 } = IN;
  const box = (a: WorkCell, b: WorkCell, ch: string): void => {
    const [lo, hi] = [Math.max(a[1], from), Math.min(b[1], to)];
    if (lo <= hi) k.box([a[0], lo, a[2]], [b[0], hi, b[2]], ch);
  };
  box([x0 - 1, START, z0 - 1], [x1 + 1, ROOF, z1 + 1], 's');
  box([x0, START, z0], [x1, ROOF - 1, z1], '.');
  box([x0 + 2, START, z0 + 2], [x1 - 2, ROOF - 1, z1 - 2], 'S');
  for (let feet = START; feet <= END; feet++) {
    const { x, z } = STEPS[(feet - START) % ROUND];
    if (feet > START) box([x[0], feet - 1, z[0]], [x[1], feet - 1, z[1]], 's');
  }
  // Beyond the last landing the round before it lies eleven blocks lower: a wall, and no way down.
  box([x0, END - 1, z0], [x0 + 1, ROOF - 1, z1 - 2], 's');
  // Lamps in the core beside every other step.
  for (let feet = START; feet <= END; feet += 2) {
    const { x, z } = STEPS[(feet - START) % ROUND];
    const clamp = (v: number, a: number, b: number): number => Math.min(Math.max(v, a), b);
    const at: WorkCell = [clamp(x[0], x0 + 2, x1 - 2), feet + 2, clamp(z[0], z0 + 2, z1 - 2)];
    box(at, at, 'O');
  }
  // One more straight ahead wherever the stair turns (B8): it shows the wall before one stands at it.
  const ahead: readonly ((y: number) => WorkCell)[] = [
    (y) => [x0, y, z0 - 1],
    (y) => [x1 + 1, y, z0],
    (y) => [x1, y, z1 + 1],
    (y) => [x0 - 1, y, z1],
  ];
  for (let feet = START + SIDE; feet <= END; feet += SIDE) {
    const side = ((feet - START) / SIDE) % ahead.length;
    // In the peak the wall is all there is between stair and sky: there it lies in the step.
    const [x, , z] = ahead[side](feet);
    const at: WorkCell =
      feet < PEAK
        ? [x, feet + 1, z]
        : [Math.min(Math.max(x, x0), x1), feet - 1, Math.min(Math.max(z, z0), z1)];
    box(at, at, 'O');
  }
}

/** The way before the shaft, as deep as its walls on both sides. */
const LANE_STEPS = [
  { at: floor(LANE.x0, LANE.x0 + 1, LANE.z0, LANE.z1), feet: BAR },
  { at: floor(LANE.x0 + 2, LANE.x0 + 2, LANE.z0, LANE.z1), feet: BAR + 1 },
  { at: floor(LANE.x0 + 3, LANE.x0 + 3, LANE.z0, LANE.z1), feet: BAR + 2 },
  { at: floor(LANE.x0 + 4, IN.x0 + 1, LANE.z0, LANE.z1), feet: START },
];

/** From the doorway three steps up; a lamp in its wall. */
function crownWay(): StoryPlacement {
  const k = new HallPlan('crown-way', floor(LANE.x0 - 1, IN.x0 - 2, LANE.z0, LANE.z1 + 1), {
    from: BAR - 1,
    to: START + 3,
  });
  for (const { at, feet } of LANE_STEPS) k.shell(at, feet);
  for (const { at, feet } of LANE_STEPS) k.room(at, feet);
  k.set([LANE.x0 + 1, BAR + 1, LANE.z1 + 1], 'O');
  k.mark('lane', [LANE.x0, BAR, LANE.z0], [IN.x0 - 2, START + 2, LANE.z1]);
  return k.done();
}

/** The shaft's lower part. Its floor is the rock itself: the Hall's template reaches up to right under it. */
function crownFoot(): StoryPlacement {
  const ground = floor(IN.x0 - 1, IN.x1 + 1, LANE.z0, IN.z1 + 1);
  const k = new HallPlan('crown-foot', ground, { from: START, to: CUT });
  drawShaft(k, START, CUT);
  // Under the first round there is nowhere to go.
  STEPS.forEach(({ x, z }, i) => {
    if (i > 0) k.box([x[0], START, z[0]], [x[1], START + i - 1, z[1]], 's');
  });
  const { at, feet } = LANE_STEPS[LANE_STEPS.length - 1];
  k.box([IN.x0 - 1, START, LANE.z0], [IN.x0 + 2, START + 3, LANE.z1], 's').room(at, feet);
  k.room(floor(IN.x0, IN.x0 + 1, IN.z0 - 1, IN.z0 - 1), START);
  k.set([IN.x0 + 2, START + 1, LANE.z1], 'O');
  k.mark('foot', [IN.x0, START, IN.z0], [IN.x0 + 1, START + 2, IN.z0 + 1]);
  k.mark('mouth', [IN.x0 - 1, START, LANE.z0], [IN.x0 + 1, START + 2, IN.z0 - 1]);
  k.mark('shaft', [IN.x0, START, IN.z0], [IN.x1, CUT, IN.z1]);
  return k.done();
}

/** The shaft's upper part and its head, with the door out on to the crown. */
function crownStair(): StoryPlacement {
  const ground = floor(IN.x0 - 1, IN.x1 + 1, IN.z0 - 1, IN.z1 + 1);
  const k = new HallPlan('crown-stair', ground, { from: CUT + 1, to: ROOF + 1 });
  drawShaft(k, CUT + 1, ROOF);
  // The head stands out of the peak as its crown.
  const [x0, x1, z0, z1] = [IN.x0 - 1, IN.x1 + 1, IN.z0 - 1, IN.z1 + 1];
  for (let x = x0; x <= x1; x++)
    for (let z = z0; z <= z1; z++)
      if ((x === x0 || x === x1 || z === z0 || z === z1) && (x + z) % 2 === 0)
        k.set([x, ROOF + 1, z], 'W');
  k.box([x0, END, z1], [IN.x0 + 2, END + 3, z1], 'W');
  const [from, to] = [[IN.x0, END, z1] as const, [IN.x0 + 1, END + 2, z1] as const];
  k.box(from, to, 'w').mark('door', from, to);
  k.mark('landing', [IN.x0, END, IN.z1 - 1], [IN.x0 + 1, END + 2, IN.z1]);
  k.mark('shaft', [IN.x0, CUT + 1, IN.z0], [IN.x1, ROOF - 1, IN.z1]);
  k.mark('all', [x0, CUT + 1, z0], [x1, ROOF + 1, z1]);
  return k.done();
}

/** The cairn's parts by their markers, from below. */
export const CAIRN = ['cairn-foot', 'cairn-middle', 'cairn-top'] as const;

/** Level ground before the door, in the sun: the place of the cairn and its slate. */
function torCrown(): StoryPlacement {
  const [x0, x1, z0, z1] = [IN.x0, IN.x1 + 1, IN.z1 + 2, IN.z1 + 4];
  const k = new HallPlan('tor-crown', floor(x0, x1, z0, z1), { from: END - 4, to: END + 5 });
  k.box([x0, END - 4, z0], [x1, END - 1, z1], 'S').box([x0, END, z0], [x1, END + 5, z1], '.');
  const [cx, cz] = [x1 - 2, z0 + 1];
  // One cell deep: who stands in its place when it comes, or joins there later, walks out sideways.
  k.mark(CAIRN[0], [cx - 1, END, cz], [cx + 1, END, cz]);
  k.mark(CAIRN[1], [cx - 1, END + 1, cz], [cx + 1, END + 1, cz]);
  k.mark(CAIRN[2], [cx, END + 2, cz]);
  const slate: WorkCell = [cx - 2, END, cz];
  k.set(slate, 'L').mark('slate', slate);
  k.mark('ground', [x0, END, z0], [x1, END + 1, z1]).mark('before-door', [x0, END, z0]);
  // As deep as the land was dug away.
  k.mark('all', [x0, END - 4, z0], [x1, END + 5, z1]);
  return k.done();
}

export const crownPlacements = (): readonly StoryPlacement[] => [
  crownWay(),
  crownFoot(),
  crownStair(),
  torCrown(),
];

/** Both stones on the way: at the foot, and at the head, so that nobody comes down from outside before. */
export const CROWN_APPEARING: readonly StoryAppearing[] = [
  { id: 'crown-way', at: 'bar-room.crown-door', block: Block.AIR, when: { flag: CHOSEN } },
  { id: 'crown-door', at: 'crown-stair.door', block: Block.AIR, when: { flag: CHOSEN } },
];

const CROWN = 'tor-crown';
export const CROWN_AREAS: readonly StoryArea[] = [
  { id: CROWN, boxes: [{ marker: 'tor-crown.ground' }], secret: true },
];
/** The first step out of the dark says what one cannot know: whose stones these are, and the way down (B8). */
export const CROWN_TRIGGERS: readonly Trigger[] = (
  [
    ['open', END_OPEN],
    ['sealed', END_SEALED],
  ] as const
).map(([end, flag]) => ({
  id: `crown-${end}`,
  when: { all: [{ flag }, { anyIn: CROWN }] },
  once: true,
  say: CROWN_NOTICES[end],
}));
