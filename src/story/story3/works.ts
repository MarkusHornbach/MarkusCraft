// The Old Works of Story 3 (Trial 1a: the Waygate's floor and the Count Yard, rough): templates and data.
import { SpeciesId } from '../../creatures/species';
import { Block } from '../../world/blocks';
import type { StoryAppearing } from '../appearing';
import type { StoryCamp } from '../camps';
import type { Condition } from '../conditions';
import type { StoryArea, StoryPlacement } from '../layout';
import { Sketch } from '../story2/sketch';
import type { Cell3, Template, TemplateMarker } from '../templates/template';
import type { Trigger } from '../triggers';
import { STORY3_ROTATION, WORKS_CENTRE_Z, WORKS_GATE_X } from './site';

/**
 * The morning count, as the player walking in from the gate sees it: rows far to near, `X` a
 * keeper who stood (a glowing lamp, a plate to press). It has no symmetry, so only the iron
 * posts' corner tells how it lies over the plates.
 */
export const MORNING_COUNT: readonly string[] = ['X.X', '.XX', '..X'];

/** The nine places of the square, 1 to 9: far row first, each row left to right. */
export const COUNT_PLACES: readonly { place: number; row: number; col: number; stood: boolean }[] =
  MORNING_COUNT.flatMap((line, row) =>
    [...line].map((c, col) => ({ place: row * 3 + col + 1, row, col, stood: c === 'X' })),
  );

/** Free floor cells between two plates plus the plate itself: "two steps apart". */
const PLATE_STEP = 3;

/** The floor blocks' layer of both templates; feet stand in the layer above. */
const FLOOR = 1;
const FEET = FLOOR + 1;
/** The ground the Works' floor lies level with (measured at the yard's middle). */
const GROUND_Y = 51;

// The yard, seen from above: the door in the north (z 0), the gateway in the south.
const YARD = 17;
const YARD_Y = 11;
const LAST = YARD - 1;
const MID = 8;
const WALL_TOP = FEET + 4;
/** The panel above the door: its lowest row. */
const PANEL_Y = FEET + 4;

// The Waygate before it: an arch three wide and three deep, then the ground in front.
const GATE_X = 5;
const GATE_MID = 2;
const GATE_DEEP = 3;
const FRONT = 4;

const plateCell = (row: number, col: number): Cell3 => [
  MID + (col - 1) * PLATE_STEP,
  FLOOR,
  MID + (row - 1) * PLATE_STEP,
];
/** The far row of the square is the top row of the panel. */
const stoneCell = (row: number, col: number): Cell3 => [MID + col - 1, PANEL_Y + 2 - row, 0];
const lampCell = (row: number, col: number): Cell3 => [GATE_MID + col - 1, FLOOR, row];

const at = (cell: Cell3): TemplateMarker => ({ at: cell });

const PALETTE = {
  '.': 'air',
  s: Block.STONE_BRICKS,
  S: Block.STONE,
  W: Block.WARDSTONE_BRICKS,
  w: Block.WARDSTONE,
  g: Block.GLOWING_WARDSTONE,
  P: Block.PLATE,
  i: Block.IRON_BLOCK,
  I: Block.INSCRIBED_STONE,
} as const;

function yard(): Template {
  const k = new Sketch(YARD, YARD_Y, YARD, '.');
  k.box([0, 0, 0], [LAST, 0, LAST], 's').box([0, FLOOR, 0], [LAST, FLOOR, LAST], 'S');
  // The walls, higher over the door for the panel; the open gateway in the south.
  k.box([0, FEET, 0], [LAST, WALL_TOP, LAST], 's');
  k.box([1, FEET, 1], [LAST - 1, WALL_TOP, LAST - 1], '.');
  k.box([MID - 3, WALL_TOP, 0], [MID + 3, PANEL_Y + 3, 0], 's');
  k.box([MID - 1, FEET, LAST], [MID + 1, FEET + 3, LAST], '.');
  // The door without a handle.
  k.box([MID - 1, FEET, 0], [MID + 1, FEET + 2, 0], 'W');
  const markers: Record<string, TemplateMarker> = {
    walls: { from: [0, FLOOR, 0], to: [LAST, YARD_Y - 1, LAST], closed: true },
    inner: { from: [1, FEET, 1], to: [LAST - 1, FEET + 2, LAST - 1] },
    door: { from: [MID - 1, FEET, 0], to: [MID + 1, FEET + 2, 0] },
    camp: at([MID, FEET, MID - 1]),
  };
  for (const { place, row, col } of COUNT_PLACES) {
    const plate = plateCell(row, col);
    k.set(...plate, 'P').set(...stoneCell(row, col), 'w');
    markers[`plate-${place}`] = at(plate);
    markers[`on-${place}`] = at([plate[0], FEET, plate[2]]);
    markers[`stone-${place}`] = at(stoneCell(row, col));
  }
  // An iron post stands at the near left corner of the plates, an iron stone at the panel's.
  const [px, , pz] = plateCell(2, 0);
  const [sx, sy] = stoneCell(2, 0);
  k.set(px - 1, FEET, pz + 1, 'i').set(sx - 1, sy - 1, 0, 'i');
  // The well in the near right corner, the cut stone on its ring.
  k.box([LAST - 3, FEET, LAST - 3], [LAST - 1, FEET, LAST - 1], 's');
  k.set(LAST - 2, FEET, LAST - 2, '.').set(LAST - 2, FLOOR, LAST - 2, 'w');
  k.set(LAST - 3, FEET + 1, LAST - 2, 'I');
  markers.well = at([LAST - 3, FEET + 1, LAST - 2]);
  return {
    id: 's3-count-yard',
    palette: PALETTE,
    layers: k.layers(),
    foundation: Block.STONE_BRICKS,
    clearAbove: true,
    markers,
  };
}

function waygate(): Template {
  const deep = GATE_DEEP + FRONT;
  const k = new Sketch(GATE_X, WALL_TOP + 2, deep, '.');
  k.box([0, 0, 0], [GATE_X - 1, 0, deep - 1], 's');
  k.box([0, FLOOR, 0], [GATE_X - 1, FLOOR, deep - 1], 'S');
  k.box([0, FEET, 0], [GATE_X - 1, WALL_TOP + 1, GATE_DEEP - 1], 's');
  k.box([1, FEET, 0], [GATE_X - 2, FEET + 3, GATE_DEEP - 1], '.');
  for (const { row, col, stood } of COUNT_PLACES) k.set(...lampCell(row, col), stood ? 'g' : 'w');
  // The same iron post at the same corner as in the yard.
  const [lx, , lz] = lampCell(2, 0);
  k.set(lx - 1, FEET, lz + 1, 'i');
  return {
    id: 's3-waygate',
    palette: PALETTE,
    layers: k.layers(),
    foundation: Block.STONE_BRICKS,
    clearAbove: true,
    markers: {
      all: { from: [0, FLOOR, 0], to: [GATE_X - 1, WALL_TOP + 1, deep - 1] },
      lamps: { from: lampCell(0, 0), to: lampCell(2, 2) },
      start: at([GATE_MID, FEET, deep - 2]),
    },
  };
}

export const S3_COUNT_YARD: Template = yard();
export const S3_WAYGATE: Template = waygate();

// A template's south end is the world's low x; both floors lie level.
export const WORKS_PLACEMENTS: readonly StoryPlacement[] = [
  {
    id: 'gate',
    template: S3_WAYGATE,
    at: [WORKS_GATE_X - FRONT, GROUND_Y - FLOOR, WORKS_CENTRE_Z - GATE_MID],
    rotation: STORY3_ROTATION,
  },
  {
    id: 'yard',
    template: S3_COUNT_YARD,
    at: [WORKS_GATE_X + GATE_DEEP, GROUND_Y - FLOOR, WORKS_CENTRE_Z - MID],
    rotation: STORY3_ROTATION,
  },
];

export const WORKS_AREAS: readonly StoryArea[] = [
  { id: 'count-yard', boxes: [{ marker: 'yard.inner' }] },
  {
    id: 'yard-zone',
    // The gate and the ground before it too, not only the closed yard.
    boxes: [
      { marker: 'yard.walls', margin: 5, top: true },
      { marker: 'gate.all', margin: 5, top: true },
    ],
    protect: { always: true },
    open: COUNT_PLACES.map(({ place }) => ({ at: `yard.on-${place}`, blocks: 'any' as const })),
  },
];

const pressed = (place: number): Condition => ({ pressed: `yard.plate-${place}` });

/** The five plates of the keepers who stood, and none of the others. */
export const MORNING_COUNT_PRESSED: Condition = {
  all: COUNT_PLACES.map(({ place, stood }) => (stood ? pressed(place) : { not: pressed(place) })),
};

/** The plates feel nothing while a stump of the yard lives (Trial 1b). */
const YARD_BEATEN: Condition = { campBeaten: 'count-yard' };

/** The flag of the open yard door. */
export const YARD_OPEN = 'yard.open';

export const WORKS_TRIGGERS: readonly Trigger[] = [
  {
    id: 'morning-count',
    when: { all: [YARD_BEATEN, MORNING_COUNT_PRESSED] },
    set: [YARD_OPEN],
    once: true,
  },
];

export const WORKS_APPEARING: readonly StoryAppearing[] = [
  ...COUNT_PLACES.map(({ place }) => ({
    id: `stone-${place}`,
    at: `yard.stone-${place}`,
    block: Block.GLOWING_WARDSTONE,
    when: { all: [YARD_BEATEN, pressed(place)] },
  })),
  { id: 'yard-door', at: 'yard.door', block: Block.AIR, when: { flag: YARD_OPEN } },
];

export const WORKS_CAMPS: readonly StoryCamp[] = [
  {
    id: 'count-yard',
    species: SpeciesId.SNARLSTUMP,
    count: 2,
    tier: 1,
    at: 'yard.camp',
    ground: 'count-yard',
    height: 'marker',
  },
];
