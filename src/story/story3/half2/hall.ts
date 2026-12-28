// The Quiet Hall as drawn (B5a): two dark halves with two rows of cups each, a lit rest room between them, the side stair, the last stretch.
import { CAMP_SLEEP_RADIUS, WORLD_HEIGHT } from '../../../game/config';
import { Block } from '../../../world/blocks';
import type { CellBox } from '../../areas';
import type { StoryAppearing } from '../../appearing';
import type { StoryDark } from '../../dark';
import type { StoryOneFlame } from '../../flames';
import type { StoryArea, StoryPlacement } from '../../layout';
import type { StoryLever } from '../../levers';
import type { Trigger } from '../../triggers';
import { HALL_PALETTE } from '../palette';
import { WorksPlan, type WorkCell } from '../plan';
import { RESERVED_AREAS } from '../reserved';
import { MOUTH_Z, ROOM_BOX_END, ROOM_FEET, ROOM_WALL, STAIR_X } from './fireRoom';
import {
  type Row,
  type RowLight,
  type Spot,
  around,
  nicheBeside,
  nicheStart,
  nicheWidth,
  rowLength,
  rowLights,
  wayThrough,
} from './row';
import type { HallHalf, Half2Values } from './values';
import { HALL_CROSSED } from './voicesHall';

const FEET = ROOM_FEET;
const FLOOR = FEET - 1;
const ROOF = FEET + 3;
/** The templates' heights: rock under the floor, and room for the side stair's run. */
const [LOW, HIGH] = [FLOOR - 1, FEET + 9];

/** As long as a middle row may be; its aisle is a detour of so many steps more. */
export const MIDDLE_LONGEST = 40;
export const DETOUR = { least: 5, most: 14 } as const;
/** The middle of the rows' western legs: where the first half begins and the second ends. */
const WEST = ROOM_WALL + 2;
const EAST = WEST + MIDDLE_LONGEST;
const DOORWAY = EAST + 1;
/** The middle rows' lines: the first half's leads on from the fire room's mouth. */
const MIDDLE_Z = { 1: MOUTH_Z[0] + 1, 2: -50 } as const;
/** From the last cup west, then north to the wall that will hold the Dusk Door (B5b). */
const STRETCH = { x: WEST - 5, z: -57 } as const;
/** The rest room: every doorway of the longest detours opens into it. */
const REST = { x0: DOORWAY + 1, x1: DOORWAY + 5, z0: -65, z1: -19 } as const;
const REST_DOOR = { x0: REST.x0, x1: REST.x0 + 1, z: REST.z1 + 1 } as const;
/** The side stair runs beside the first half's aisle, higher than the rows. */
const RUN = { feet: FEET + 4, z0: -14, z1: -13 } as const;

/** A room seen from above, both corners within. */
interface Floor {
  readonly from: Spot;
  readonly to: Spot;
}

interface RowPlan {
  readonly way: readonly Spot[];
  readonly lights: readonly RowLight[];
  readonly niches: readonly Floor[];
  /** The lamp in a wall that lights the row's first steps as a cup would, together with one in the floor. */
  readonly lamp: Spot;
}

/** The names of a half's two rows. */
export const HALL_ROWS = ['middle', 'aisle'] as const;
export type HallRow = (typeof HALL_ROWS)[number];
export type HallPart = 1 | 2;

interface PartPlan {
  readonly rows: Readonly<Record<HallRow, RowPlan>>;
  /** Everything that is dug out beside the niches, by its marker. */
  readonly lanes: Readonly<Record<string, Floor>>;
  /** Lamps in the floor of the piece between a shorter row and the rest room. */
  readonly gap: readonly Spot[];
}

const floor = (x0: number, x1: number, z0: number, z1: number): Floor => ({
  from: [x0, z0],
  to: [x1, z1],
});
const within = ({ from, to }: Floor, x: number, z: number): boolean =>
  x >= from[0] && x <= to[0] && z >= from[1] && z <= to[1];

/** How far a half's aisle lies beside its middle row. */
function detour({ middle, aisle }: HallHalf): number {
  const [long, longer] = [rowLength(middle), rowLength(aisle)];
  const more = longer - long;
  if (long > MIDDLE_LONGEST || more < DETOUR.least || more > DETOUR.most)
    throw new Error(`rows of ${long} and ${longer} steps have no room in the Hall`);
  return more;
}

/** The niches of the two rows, the middle's first; rock stays between all rooms. */
function nichesOf(
  half: HallHalf,
  rows: Record<HallRow, Omit<RowPlan, 'niches'>>,
  lanes: readonly Floor[],
  bounds: Floor,
): Record<HallRow, Floor[]> {
  const dug: Floor[] = [];
  const lamps = HALL_ROWS.map((r) => rows[r].lamp);
  const free = (x: number, z: number): boolean =>
    within(bounds, x, z) &&
    !lanes.some((lane) => within(lane, x, z)) &&
    !dug.some((niche) => within(niche, x, z)) &&
    !lamps.some(([lx, lz]) => lx === x && lz === z);
  const of = (name: HallRow): Floor[] => {
    const [row, { way, lights }] = [half[name], rows[name]];
    // The last cup stands on the other side in the second half: it does not decide.
    const spots = lights.slice(0, -1).map((l) => l.spot);
    return Array.from({ length: row.runs }, (_, k) => {
      const niche = around(nicheBeside(way, nicheStart(row, k), nicheWidth(row), spots, free));
      dug.push(niche);
      return niche;
    });
  };
  return { middle: of('middle'), aisle: of('aisle') };
}

/** Lamps from the rest room's doorway back to the row's end, if it is shorter than the longest. */
const every4 = (end: number, z: number): Spot[] =>
  Array.from({ length: Math.ceil((EAST - end) / 4) }, (_, i): Spot => [EAST - 4 * i, z]);

/** From the mouth: the middle row straight on, the aisle round a corner; cups in the south, niches in the north. */
function firstPart(half: HallHalf): PartPlan {
  const z = MIDDLE_Z[1];
  const side = z + detour(half);
  const end = WEST + rowLength(half.middle);
  const ways = {
    middle: wayThrough([WEST, z], [end, z]),
    aisle: wayThrough([WEST, z], [WEST, side], [end, side]),
  };
  const rows = {
    middle: {
      way: ways.middle,
      lights: rowLights(half.middle, ways.middle, 1),
      lamp: [WEST + 3, z + 2] as const,
    },
    aisle: {
      way: ways.aisle,
      lights: rowLights(half.aisle, ways.aisle, 1),
      lamp: [WEST + 2, z + 3] as const,
    },
  };
  const lanes = {
    start: floor(WEST - 1, WEST + 1, z - 1, z + 1),
    middle: floor(WEST + 2, EAST, z - 1, z + 1),
    'aisle-leg': floor(WEST - 1, WEST + 1, z + 2, side + 1),
    aisle: floor(WEST + 2, EAST, side - 1, side + 1),
  };
  const bounds = floor(ROOM_WALL, EAST, z - 7, RUN.z0 - 3);
  const niches = nichesOf(half, rows, Object.values(lanes), bounds);
  return {
    rows: {
      middle: { ...rows.middle, niches: niches.middle },
      aisle: { ...rows.aisle, niches: niches.aisle },
    },
    lanes,
    gap: [...every4(end, z), ...every4(end, side)],
  };
}

/** From the rest room back west to the last cup, which both rows share. */
function secondPart(half: HallHalf): PartPlan {
  const z = MIDDLE_Z[2];
  const side = z - detour(half);
  const start = WEST + rowLength(half.middle);
  const last: Spot = [WEST, z + 1];
  const ways = {
    middle: wayThrough([start, z], [WEST, z]),
    aisle: wayThrough([start, side], [WEST, side], [WEST, z]),
  };
  const lightsOf = (row: Row, way: readonly Spot[]): RowLight[] =>
    rowLights(row, way, 1).map((light, k) => (k === row.runs ? { ...light, spot: last } : light));
  const rows = {
    middle: {
      way: ways.middle,
      lights: lightsOf(half.middle, ways.middle),
      lamp: [start - 3, z - 2] as const,
    },
    aisle: {
      way: ways.aisle,
      lights: lightsOf(half.aisle, ways.aisle),
      lamp: [start - 3, side - 2] as const,
    },
  };
  const lanes = {
    middle: floor(WEST - 1, EAST, z - 1, z + 1),
    'aisle-leg': floor(WEST - 1, WEST + 1, side + 2, z - 2),
    aisle: floor(WEST - 1, EAST, side - 1, side + 1),
    stretch: floor(STRETCH.x - 1, WEST - 2, z - 1, z + 1),
    'before-door': floor(STRETCH.x - 1, STRETCH.x + 1, STRETCH.z, z - 2),
  };
  const bounds = floor(ROOM_WALL, EAST, REST.z0 - 1, z + 7);
  const niches = nichesOf(half, rows, Object.values(lanes), bounds);
  return {
    rows: {
      middle: { ...rows.middle, niches: niches.middle },
      aisle: { ...rows.aisle, niches: niches.aisle },
    },
    lanes,
    gap: [...every4(start, z), ...every4(start, side)],
  };
}

const partsOf = ({ hall }: Half2Values): Readonly<Record<HallPart, PartPlan>> => ({
  1: firstPart(hall.half1),
  2: secondPart(hall.half2),
});

/** The last cup, which both rows of the second half lead to. */
export const LAST_CUP = 'cup-last';
const cupName = (part: HallPart, row: HallRow, k: number, runs: number): string =>
  part === 2 && k === runs ? LAST_CUP : `cup-${row}-${k}`;

/** The cups of a half, each once: marker and column. */
function cupsOf(plan: PartPlan, part: HallPart): { readonly name: string; readonly spot: Spot }[] {
  const out = new Map<string, Spot>();
  for (const row of HALL_ROWS) {
    const { lights } = plan.rows[row];
    lights
      .slice(1)
      .forEach(({ spot }, i) => out.set(cupName(part, row, i + 1, lights.length - 1), spot));
  }
  return [...out].map(([name, spot]) => ({ name, spot }));
}

/** The markers of a half's cups. */
export const hallCups = (values: Half2Values, part: HallPart): readonly string[] =>
  cupsOf(partsOf(values)[part], part).map(({ name }) => `hall-${part}.${name}`);

/** A row as players and tests walk it: the middle of its way, and its lights by their step. */
export interface HallWay {
  readonly cells: readonly WorkCell[];
  readonly lights: readonly {
    readonly at: number;
    readonly cell: WorkCell;
    /** False: it burns from the start. */
    readonly cup: boolean;
  }[];
}

export function hallWay(values: Half2Values, part: HallPart, row: HallRow): HallWay {
  const { way, lights } = partsOf(values)[part].rows[row];
  const lit = part === 1 && values.hall.half1.lit;
  return {
    cells: way.map(([x, z]) => [x, FEET, z]),
    lights: lights.map(({ at, spot: [x, z] }, k) => ({
      at,
      cell: k === 0 ? [way[0][0], FLOOR, way[0][1]] : [x, FEET, z],
      cup: k > 0 && !lit,
    })),
  };
}

/** The markers of the rooms a row's Murklings live in. */
export function rowRooms(values: Half2Values, part: HallPart, row: HallRow): readonly string[] {
  const { lanes, rows } = partsOf(values)[part];
  return [
    ...Object.keys(lanes).filter((name) => name.startsWith(row)),
    ...rows[row].niches.map((_, k) => `${row}-niche-${k + 1}`),
  ].map((name) => `hall-${part}.${name}`);
}
/** The last stretch, which belongs to no row. */
export const STRETCH_ROOMS = ['hall-2.stretch', 'hall-2.before-door'] as const;

/** A drawing board that leaves out what lies beyond its box, and draws walls before rooms. */
class HallPlan extends WorksPlan {
  constructor(id: string, ground: Floor) {
    super(
      id,
      [ground.from[0], LOW, ground.from[1]],
      [ground.to[0], HIGH, ground.to[1]],
      ',',
      [0, 0],
    );
  }

  /** The bricks round a room, as far as the box goes. */
  shell({ from, to }: Floor, feet = FEET, high = 3, ch = 's'): this {
    const [x0, , z0] = this.from;
    const [x1, , z1] = this.to;
    return this.box(
      [Math.max(x0, from[0] - 1), feet - 1, Math.max(z0, from[1] - 1)],
      [Math.min(x1, to[0] + 1), feet + high, Math.min(z1, to[1] + 1)],
      ch,
    );
  }

  room({ from, to }: Floor, feet = FEET, high = 3): this {
    return this.box([from[0], feet, from[1]], [to[0], feet + high - 1, to[1]], '.');
  }

  markRoom(name: string, { from, to }: Floor, feet = FEET, high = 3): this {
    return this.mark(name, [from[0], feet, from[1]], [to[0], feet + high - 1, to[1]]);
  }

  done(): StoryPlacement {
    // The slope of the Tor above stays as it is.
    return this.placement({ ...this.template(HALL_PALETTE), clearAbove: false });
  }
}

/** Pieces of the side stair: rooms with their feet's height. */
interface Step {
  readonly floor: Floor;
  readonly feet: number;
}
const flight = (x: readonly [number, number], doorZ: number, toZ: number): Step[] =>
  Array.from({ length: RUN.feet - FEET - 1 }, (_, i) => {
    const z = doorZ + Math.sign(toZ - doorZ) * (i + 1);
    return { floor: floor(x[0], x[1], z, z), feet: FEET + 1 + i };
  });

function drawSteps(k: HallPlan, steps: readonly Step[]): void {
  for (const step of steps) k.shell(step.floor, step.feet, 4);
  for (const step of steps) k.room(step.floor, step.feet, 4);
}

function drawPart(values: Half2Values, part: HallPart, k: HallPlan): void {
  const plan = partsOf(values)[part];
  const niches = HALL_ROWS.flatMap((row) =>
    plan.rows[row].niches.map((at, i) => [`${row}-niche-${i + 1}`, at] as const),
  );
  const lanes = Object.entries(plan.lanes);
  for (const [, at] of niches) k.shell(at, FEET, 3, 'S');
  for (const [, at] of lanes) k.shell(at);
  for (const [name, at] of [...lanes, ...niches]) k.room(at).markRoom(name, at);
  for (const row of HALL_ROWS) {
    const { way, lights, lamp } = plan.rows[row];
    const [first] = way;
    k.set([first[0], FLOOR, first[1]], 'O').set([lamp[0], FEET, lamp[1]], 'O');
    for (const { at } of lights.slice(1)) {
      const [here, before] = [way[at], way[at - 1]];
      // At the last cup three ways meet: only the roof tells it from afar.
      if (here[0] === WEST && part === 2) {
        k.box([WEST - 1, ROOF, here[1] - 1], [WEST + 1, ROOF, here[1] + 1], 'W');
        continue;
      }
      const alongX = here[0] !== before[0];
      const beside = (d: number, y: number): WorkCell =>
        alongX ? [here[0], y, here[1] + d] : [here[0] + d, y, here[1]];
      for (const d of [-2, 2]) k.box(beside(d, FEET), beside(d, ROOF), 'W');
      k.box(beside(-1, ROOF), beside(1, ROOF), 'W');
    }
  }
  for (const [x, z] of plan.gap) k.set([x, FLOOR, z], 'O');
  const lit = part === 1 && values.hall.half1.lit;
  for (const { name, spot } of cupsOf(plan, part)) {
    // Its foot lies in the floor, so that the flame stands where feet do.
    k.set([spot[0], FLOOR, spot[1]], 'o').mark(name, [spot[0], FEET, spot[1]]);
    if (lit) k.set([spot[0], FEET, spot[1]], 'T');
  }
}

/** The first half with the side stair's run beside it. */
function firstHalf(values: Half2Values): StoryPlacement {
  const k = new HallPlan('hall-1', floor(ROOM_WALL + 1, EAST, -41, RUN.z1 + 1));
  drawPart(values, 1, k);
  const run = floor(ROOM_WALL + 1, EAST, RUN.z0, RUN.z1);
  k.shell(run, RUN.feet).room(run, RUN.feet).markRoom('run', run, RUN.feet);
  for (let x = WEST; x <= EAST; x += 5) k.set([x, RUN.feet - 1, RUN.z0], 'O');
  return k.done();
}

function secondHalf(values: Half2Values): StoryPlacement {
  const k = new HallPlan('hall-2', floor(STRETCH.x - 2, EAST, REST.z0 - 1, MIDDLE_Z[2] + 6));
  drawPart(values, 2, k);
  k.mark('end', [WEST - 1, FEET, MIDDLE_Z[2] - 1], [WEST + 1, FEET + 2, MIDDLE_Z[2] + 1]);
  return k.done();
}

/** Lit everywhere, no fire; the stone between the two ways on, the lever beside the side stair's door. */
function restRoom({ hall }: Half2Values): StoryPlacement {
  const { x0, x1, z0, z1 } = REST;
  const k = new HallPlan('hall-rest', floor(DOORWAY, x1 + 1, z0 - 1, RUN.z1 + 1));
  const room = floor(x0, x1, z0, z1);
  const steps = [
    ...flight([REST_DOOR.x0, REST_DOOR.x1], REST_DOOR.z, RUN.z0),
    { floor: floor(DOORWAY, REST_DOOR.x1, RUN.z0, RUN.z1), feet: RUN.feet },
  ];
  drawSteps(k, steps);
  k.shell(room).room(room).markRoom('room', room);
  const doorways = {
    'way-1-middle': MIDDLE_Z[1],
    'way-1-aisle': MIDDLE_Z[1] + detour(hall.half1),
    'way-2-middle': MIDDLE_Z[2],
    'way-2-aisle': MIDDLE_Z[2] - detour(hall.half2),
  };
  for (const [name, z] of Object.entries(doorways)) {
    k.box([DOORWAY, FEET, z - 2], [DOORWAY, ROOF, z + 2], 'W');
    const way = floor(DOORWAY, DOORWAY, z - 1, z + 1);
    k.room(way).markRoom(name, way);
  }
  for (let z = z0 + 1; z <= z1; z += 3) k.set([x0 + 2, FLOOR, z], 'O');
  const words: WorkCell = [x1 + 1, FEET + 1, Math.round((MIDDLE_Z[1] + MIDDLE_Z[2]) / 2)];
  k.set(words, 'I').mark('words', words);
  // Seen from both ways on.
  for (const side of [-2, 2]) k.set([words[0], words[1] + 1, words[2] + side], 'O');
  const door = floor(REST_DOOR.x0, REST_DOOR.x1, REST_DOOR.z, REST_DOOR.z);
  k.box([DOORWAY, FEET, REST_DOOR.z], [x1 + 1, ROOF, REST_DOOR.z], 'W');
  k.box([door.from[0], FEET, REST_DOOR.z], [door.to[0], FEET + 2, REST_DOOR.z], 'w');
  k.markRoom('stair-door', door);
  const lever: WorkCell = [REST_DOOR.x1 + 1, FEET + 1, REST_DOOR.z];
  k.set(lever, 'k').mark('lever', lever);
  k.markRoom('stair', floor(REST_DOOR.x0, REST_DOOR.x1, REST_DOOR.z + 1, RUN.z1), FEET + 1, 7);
  k.markRoom('run', floor(DOORWAY, DOORWAY, RUN.z0, RUN.z1), RUN.feet, 4);
  for (const { floor: at, feet } of [steps[0], steps[2], steps[steps.length - 1]])
    k.set([at.to[0], feet - 1, at.to[1]], 'O');
  return k.done();
}

/** The side stair's lower end: behind the fire room's south wall up to the run. */
function sideStair(): StoryPlacement {
  const [x0, x1] = STAIR_X;
  const k = new HallPlan('hall-stair', floor(x0 - 2, ROOM_WALL, ROOM_BOX_END + 1, RUN.z1 + 1));
  const steps = [
    ...flight([x0, x1], ROOM_BOX_END, RUN.z0),
    { floor: floor(x0, x1, ROOM_BOX_END + RUN.feet - FEET, RUN.z1), feet: RUN.feet },
    { floor: floor(x0, ROOM_WALL, RUN.z0, RUN.z1), feet: RUN.feet },
  ];
  drawSteps(k, steps);
  // Between the first half's leg and this stair the wall belongs to this box.
  k.markRoom('stair', floor(x0, ROOM_WALL, ROOM_BOX_END + 1, RUN.z1), FEET + 1, 7);
  k.set([x1, FEET, ROOM_BOX_END + 1], 'O').set([x1, FEET + 2, ROOM_BOX_END + 3], 'O');
  for (let z = ROOM_BOX_END + 7; z <= RUN.z1; z += 5) k.set([x1, RUN.feet - 1, z], 'O');
  k.set([ROOM_WALL - 2, RUN.feet - 1, RUN.z0], 'O').set([x0, RUN.feet - 1, RUN.z1], 'O');
  return k.done();
}

export const hallPlacements = (values: Half2Values): readonly StoryPlacement[] => [
  firstHalf(values),
  secondHalf(values),
  restRoom(values),
  sideStair(),
];

/** Who walks where in the Hall: a half and what leads to it, by the trigger that looks at it. */
const NEAR = { 1: 'hall-near-1', 2: 'hall-near-2' } as const;
/** Somebody is in the first half or on the way to it; in the rest room or beyond. World flags, set and cleared. */
export const HALL_IN = { 1: 'hall.in-1', 2: 'hall.in-2' } as const;
/** All rooms: inside them the map shows nothing but their outline. */
export const HALL_AREA = 'hall';
const STAIR_AREA = 'hall-stair';
export const HALL_NARROW: readonly string[] = [HALL_AREA, STAIR_AREA];
/** Round the last cup, where the task is done. */
const HALL_END = 'hall-end';
const DOOR_DARK = 'hall-door';
const rowId = (part: HallPart, row: HallRow): string => `hall-${part}-${row}`;
const PARTS = [1, 2] as const;

/**
 * The two rows and the four at the door need all the room under the cap: no natural camp and no guard of a
 * shaft on the slope above may be awake for somebody below. Awake camps stay so up to the sleep radius.
 */
export const HALL_CALM = 'hall-calm';
const CALM_BOX: CellBox = {
  from: [ROOM_WALL - 7 - CAMP_SLEEP_RADIUS, 0, REST.z0 - 1 - CAMP_SLEEP_RADIUS],
  to: [REST.x1 + 1 + CAMP_SLEEP_RADIUS, WORLD_HEIGHT - 1, RUN.z1 + 1 + CAMP_SLEEP_RADIUS],
};

const boxesOf = (markers: readonly string[]) => markers.map((marker) => ({ marker }));

export function hallAreas(values: Half2Values): readonly StoryArea[] {
  const rows = (part: HallPart): string[] =>
    HALL_ROWS.flatMap((row) => rowRooms(values, part, row));
  const rest = [
    'hall-rest.room',
    ...PARTS.flatMap((part) => HALL_ROWS.map((row) => `hall-rest.way-${part}-${row}`)),
  ];
  const first = ['hall-1.start', ...rows(1)];
  const second = [...rest, ...rows(2), ...STRETCH_ROOMS];
  const cups = [...(values.hall.half1.lit ? [] : hallCups(values, 1)), ...hallCups(values, 2)];
  return [
    // The ground is kept as before; in the cups alone fire stands.
    ...RESERVED_AREAS.filter((area) => area.id === 'kept-under-tor').map((area) => ({
      ...area,
      open: cups.map((at) => ({ at, blocks: [Block.TORCH] })),
    })),
    { id: HALL_AREA, boxes: boxesOf([...first, ...second]) },
    {
      id: STAIR_AREA,
      boxes: boxesOf(['hall-stair.stair', 'hall-1.run', 'hall-rest.run', 'hall-rest.stair']),
    },
    { id: NEAR[1], boxes: boxesOf(['fire-room.inside', ...first]) },
    { id: NEAR[2], boxes: boxesOf(second) },
    ...PARTS.flatMap((part) =>
      HALL_ROWS.map((row) => ({
        id: rowId(part, row),
        boxes: boxesOf(rowRooms(values, part, row)),
      })),
    ),
    { id: DOOR_DARK, boxes: boxesOf(STRETCH_ROOMS) },
    { id: HALL_END, boxes: boxesOf(['hall-2.end']) },
    { id: HALL_CALM, boxes: [CALM_BOX] },
  ];
}

/**
 * Every row is a pack of its own, so that both are full whichever way one takes. Of the two halves only
 * one is there, the farther one of two players': all together would be more than may be awake.
 */
export function hallDark({ packs }: Half2Values): readonly StoryDark[] {
  const when = {
    1: { all: [{ flag: HALL_IN[1] }, { not: { flag: HALL_IN[2] } }] },
    2: { flag: HALL_IN[2] },
  } as const;
  return [
    ...PARTS.flatMap((part) =>
      HALL_ROWS.map((row) => ({
        id: rowId(part, row),
        area: rowId(part, row),
        count: packs.hallRow,
        when: when[part],
      })),
    ),
    // Always there: the flame at the last cup goes out when somebody waits in the dark behind it (B5b).
    { id: DOOR_DARK, area: DOOR_DARK, count: packs.hallDoor },
  ];
}

/** The side stair stands open, for good. */
export const SIDE_STAIR = 'hall.side-stair';
const LEVER = 'hall-rest.lever';
export const HALL_LEVERS: readonly StoryLever[] = [{ at: LEVER }];
/** Its two doors: beside the lever, and in the fire room. */
export const HALL_APPEARING: readonly StoryAppearing[] = ['hall-rest', 'fire-room'].map(
  (place) => ({
    id: `${place}-stair`,
    at: `${place}.stair-door`,
    block: Block.AIR,
    when: { flag: SIDE_STAIR },
  }),
);

/** The cups of the second half and the last: one of them burns at a time. */
export const hallFlame = (values: Half2Values): readonly StoryOneFlame[] =>
  values.hall.oneFlame ? [{ cups: hallCups(values, 2), block: Block.TORCH }] : [];

export const HALL_TRIGGERS: readonly Trigger[] = [
  ...PARTS.flatMap((part): Trigger[] => [
    { id: `hall-in-${part}`, when: { anyIn: NEAR[part] }, set: [HALL_IN[part]] },
    { id: `hall-out-${part}`, when: { not: { anyIn: NEAR[part] } }, clear: [HALL_IN[part]] },
  ]),
  {
    id: 'hall-side-stair',
    when: { blockAt: LEVER, block: Block.LEVER_UP },
    set: [SIDE_STAIR],
    once: true,
  },
  { id: 'hall-crossed', when: { anyIn: HALL_END }, set: [HALL_CROSSED], once: true },
];
