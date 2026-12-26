// Test helper: a plain hall made from numbers (Story 3 A6): two halves, each with a middle row and an aisle of lamp cups, and the Dusk Door.
import { type CreatureWorld, creatureWorldOf } from '../creatures/creaturePhysics';
import { CHUNK_SIZE } from '../game/config';
import { Item } from '../items/items';
import { type StoryLayout } from '../story/layout';
import { layoutOf } from '../story/baseLayout';
import { type Story, rehearse } from '../story/story';
import type { Template, TemplateMarker } from '../story/templates/template';
import { KIT_DUSK } from '../story/testStories';
import type { Trigger } from '../story/triggers';
import { Block } from '../world/blocks';
import { World } from '../world/World';

export type Cell = readonly [x: number, y: number, z: number];
type Spot = readonly [x: number, z: number];

/** A row of lamp cups: so many runs from light to light, each with so many dark steps. */
export interface Row {
  readonly runs: number;
  readonly steps: number;
  /** A chest with salve moss stands at its first cup. */
  readonly moss?: true;
}

/** Cups stand beside the way: with this many steps more than the dark ones both light it safely. */
const LIT_STEPS = 11;
/** The most a hall under the Tor may measure (`RESERVED['under-tor']`): x, y, z. */
export const HALL_BOX = [61, 56, 66] as const;
/** Pieces of salve moss in a cup's chest. */
export const MOSS_AT_CUP = 1;
/** Murklings awake in each half, as in the Undercroft. */
const AWAKE = 6;
/** Murklings before the door: with the two rows beside it as many as may be awake. */
const AT_DOOR = 4;

/** The rows section 2 of the plan compares, and the middle with a chest at its cup. */
export const ROWS = {
  'aisle 4 × 4': { runs: 4, steps: 4 },
  'middle 2 × 9': { runs: 2, steps: 9 },
  'aisle 3 × 6': { runs: 3, steps: 6 },
  'middle 2 × 7': { runs: 2, steps: 7 },
  'middle 2 × 9 + moss': { runs: 2, steps: 9, moss: true },
} as const satisfies Record<string, Row>;
export type RowId = keyof typeof ROWS;
export const ROW_IDS = Object.keys(ROWS) as RowId[];

/** The other row of a half: the storybook's hall, or it with one row changed. */
const BESIDE: Record<RowId, RowId> = {
  'aisle 4 × 4': 'middle 2 × 9',
  'middle 2 × 9': 'aisle 4 × 4',
  'aisle 3 × 6': 'middle 2 × 9',
  'middle 2 × 7': 'aisle 4 × 4',
  'middle 2 × 9 + moss': 'aisle 4 × 4',
};

/** The way along a row: the cells of its middle line, and its lights by their place on it. */
export interface HallPath {
  readonly cells: readonly Cell[];
  /** The light a run ends at; `cup`: an open cell, else a lamp that always burns. */
  readonly lights: readonly { readonly at: number; readonly cell: Cell; readonly cup: boolean }[];
  /** The chest at the first cup. */
  readonly chest?: Cell;
}

/** A hall in its world, lit: `world` is shared by the runs, which leave it as it was. */
export interface HallSite {
  readonly story: Story;
  readonly layout: StoryLayout;
  readonly world: World;
  readonly view: CreatureWorld;
  readonly bowl: Cell;
}

export interface PlainHall extends HallSite {
  readonly paths: readonly [HallPath, HallPath];
  /** Through the rest room, from the first row's last light to the second row's first. */
  readonly rest: readonly Cell[];
  /** From the last cup to the lit room behind the door. */
  readonly end: readonly Cell[];
}

export interface Gallery extends HallSite {
  readonly path: HallPath;
}

/** Floor plan under construction: open cells, and what stands in them. */
class Plan {
  readonly open = new Set<string>();
  readonly things = new Map<string, string>();
  readonly markers: Record<string, TemplateMarker> = {};

  constructor(
    readonly sx: number,
    readonly sz: number,
  ) {}

  has(x: number, z: number): boolean {
    return this.open.has(`${x},${z}`);
  }

  carve(x0: number, x1: number, z0: number, z1: number): void {
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.open.add(`${x},${z}`);
  }

  put(what: string, [x, z]: Spot): void {
    this.things.set(`${x},${z}`, what);
  }

  mark(name: string, [x, z]: Spot, to: Spot = [x, z], top = 1): void {
    this.markers[name] = { from: [x, 1, z], to: [to[0], top, to[1]] };
  }

  /** A lane three wide along a line of cells. */
  lane(cells: readonly Spot[]): void {
    for (const [x, z] of cells) this.carve(x - 1, x + 1, z - 1, z + 1);
  }

  /**
   * A side niche beside a run, room for Murklings to wait in, as in the dark hall of Trial 1d:
   * as near to the run's middle as it fits without breaking into anything, on the side away from
   * the lights (beside a cup its mouth is lighter, and a short run costs nothing).
   */
  niche(cells: readonly Spot[], middle: number, wide: number, lights: readonly Spot[]): void {
    const boxAt = (at: number, side: number): Spot[] | null => {
      const [a, b] = [cells[at], cells[at + wide - 1]];
      if (!a || !b || (a[0] !== b[0] && a[1] !== b[1])) return null;
      const alongX = a[0] !== b[0];
      const across = (k: number): Spot[] =>
        Array.from({ length: wide + 2 }, (_, i): Spot => {
          const along = Math.min(alongX ? a[0] : a[1], alongX ? b[0] : b[1]) - 1 + i;
          return alongX ? [along, a[1] + side * k] : [a[0] + side * k, along];
        });
      // The lane beside it is straight there, and rock stays round it.
      const free = [2, 3, 4, 5, 6, 7]
        .flatMap(across)
        .every(([x, z]) => x >= 0 && z >= 0 && x < this.sx && z < this.sz && !this.has(x, z));
      return free ? [2, 3, 4, 5, 6].flatMap((k) => across(k).slice(1, -1)) : null;
    };
    const away = (box: readonly Spot[]): number =>
      Math.min(...box.flatMap(([x, z]) => lights.map(([lx, lz]) => Math.hypot(x - lx, z - lz))));
    for (const off of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
      const boxes = [1, -1].flatMap((side) => {
        const box = boxAt(Math.floor(middle) + off, side);
        return box ? [box] : [];
      });
      const [best] = boxes.sort((a, b) => away(b) - away(a));
      if (!best) continue;
      for (const [x, z] of best) this.carve(x, x, z, z);
      return;
    }
    throw new Error('no room for a niche');
  }

  template(id: string): Template {
    const row = (y: number, z: number): string => {
      let out = '';
      for (let x = 0; x < this.sx; x++) {
        const thing = this.things.get(`${x},${z}`);
        if (y === 0 || y === 4 || !this.has(x, z)) out += '#';
        else if (thing === 'W') out += y <= 2 ? 'W' : '#';
        else out += y === 1 && thing ? thing : '.';
      }
      return out;
    };
    return {
      id,
      palette: {
        '#': Block.STONE_BRICKS,
        W: Block.WARDSTONE_BRICKS,
        T: Block.TORCH,
        F: Block.CAMPFIRE,
        C: Block.CHEST,
        '.': 'air',
      },
      layers: [0, 1, 2, 3, 4].map((y) => Array.from({ length: this.sz }, (_, z) => row(y, z))),
      markers: this.markers,
    };
  }
}

/** The cells of a way through corners, each once. */
function line(...corners: readonly Spot[]): Spot[] {
  const out: Spot[] = [corners[0]];
  for (const [tx, tz] of corners.slice(1)) {
    let [x, z] = out[out.length - 1];
    while (x !== tx || z !== tz) {
      x += Math.sign(tx - x);
      z += Math.sign(tz - z);
      out.push([x, z]);
    }
  }
  return out;
}

const lengthOf = (row: Row): number => row.runs * (row.steps + LIT_STEPS);

/** Where a run's niche begins: two or three wide round its middle. */
const nicheOf = (row: Row): number => (row.steps < 5 ? 2 : 3);

interface PlanPath {
  readonly way: readonly Spot[];
  readonly lights: readonly { readonly at: number; readonly spot: Spot; readonly cup: boolean }[];
  readonly chest?: Spot;
}

/** First column of the rest room's doors: the row of cells its lamps stand in. */
const DOORS_Z = 6;
/** The middle lines of the two middle rows. */
const MIDDLE_X = [2, 31] as const;
/** Steps from the last cup to the door, as in the storybook. */
const TO_DOOR = 12;

/** The two ways of a half; the outer side of each has the cups, so that no bend brings light nearer. */
function half(plan: Plan, which: 0 | 1, middle: Row, aisle: Row): { m: PlanPath; a: PlanPath } {
  const x = MIDDLE_X[which];
  const far = DOORS_Z + lengthOf(middle);
  const off = lengthOf(aisle) - lengthOf(middle);
  const ways =
    which === 0
      ? [line([x, far], [x, DOORS_Z]), line([x, far], [x + off, far], [x + off, DOORS_Z])]
      : [line([x, DOORS_Z], [x, far]), line([x + off, DOORS_Z], [x + off, far], [x, far])];
  const path = (row: Row, way: readonly Spot[], name: string): PlanPath => {
    const lights = Array.from({ length: row.runs + 1 }, (_, k) => {
      const at = k * (row.steps + LIT_STEPS);
      const [cx, cz] = way[at];
      // Both ways share the lamp at the mouth and the last cup, west of them.
      const shared = cx === x;
      const spot: Spot = shared ? [cx - 1, cz] : cx === x + off ? [cx + 1, cz] : [cx, cz + 1];
      const last = k === row.runs;
      const cup = k > 0 && !(last && which === 0);
      const id = last ? 'last' : `cup-${which + 1}-${name}-${k}`;
      if (cup) plan.mark(id, spot);
      else plan.put('T', spot);
      return { at, spot, cup };
    });
    plan.lane(way);
    const [cx, cz] = way[lights[1].at];
    return { way, lights, ...(row.moss ? { chest: [cx + 1, cz] as const } : {}) };
  };
  const m = path(middle, ways[0], 'middle');
  const a = path(aisle, ways[1], 'aisle');
  return { m, a };
}

function niches(
  plan: Plan,
  row: Row,
  { way, lights }: Omit<PlanPath, 'chest'>,
  shift: number,
): void {
  const spacing = row.steps + LIT_STEPS;
  const wide = nicheOf(row);
  const spots = lights.map((l) => l.spot);
  for (let k = 0; k < row.runs; k++)
    plan.niche(way, k * spacing + (spacing + 1 - wide) / 2 + shift, wide, spots);
}

const NOT_PASSED = { not: { flag: 'door.passed' } } as const;

/** The door of the hall, by the recipe of `docs/story-kit.md`, and a flag for the rest room. */
const TRIGGERS: readonly Trigger[] = [
  { id: 'rest-reached', when: { inArea: 'rest' }, set: ['rest.reached'], once: true },
  { id: 'door-passed', when: { inArea: 'behind' }, set: ['door.passed'], once: true },
  {
    id: 'door-opens',
    when: { all: [NOT_PASSED, { lightAt: 'hall.light', atMost: 0 }, { anyIn: 'stretch' }] },
    set: ['door.open'],
  },
  {
    id: 'door-shuts',
    when: { all: [NOT_PASSED, { lightAt: 'hall.light', atLeast: 1 }] },
    clear: ['door.open'],
  },
  {
    id: 'door-left',
    when: { all: [NOT_PASSED, { not: { anyIn: 'stretch' } }] },
    clear: ['door.open'],
  },
];

/** What a measuring story has in common: deep under flat land, closed, with Story 3's body. */
function storyOf(
  id: string,
  template: Template,
  /** Set when the way is done. */
  goal: string,
  more: Pick<Story, 'dark' | 'triggers' | 'oneFlame' | 'appearing' | 'chests'> & {
    readonly areas?: Story['areas'];
  },
): Story {
  const cups = Object.keys(template.markers ?? {}).filter(
    (m) => m === 'last' || m.startsWith('cup'),
  );
  return {
    id,
    name: { en: 'Measuring', de: 'Messung' },
    version: 1,
    seed: KIT_DUSK.seed,
    base: { version: 2, options: { terrain: 'flat', trees: 'few' } },
    naturalCamps: false,
    // By night: no daylight on the door, so nobody needs the slide.
    time: 0.75,
    start: { at: 'hall.wake', yaw: 0 },
    placements: [{ id: 'hall', template, at: [0, 20, 0], rotation: 0 }],
    recipes: 'all',
    rules: KIT_DUSK.rules,
    // Alone, or a pair that stays together: a dark area with a `when` is not lit for those far away.
    rooms: false,
    book: {
      chapters: [{ id: 1000, title: { en: 'Measuring', de: 'Messung' } }],
      tasks: [
        {
          ...{ id: 1000, chapter: 1000, label: { en: 'Get there', de: 'Komm an' } },
          ...{ type: 'flag', target: 0, count: 1, xp: 10, flag: goal },
        },
      ],
    },
    ...more,
    areas: [
      ...(more.areas ?? []),
      {
        id: 'zone',
        boxes: [{ marker: 'hall.walls' }],
        protect: { always: true },
        open: cups.map((m) => ({ at: `hall.${m}`, blocks: [Block.TORCH] })),
      },
    ],
  };
}

/** Builds and lights the story's world; the story is known to the generator from here on. */
export function siteOf(story: Story): HallSite {
  rehearse(story);
  const layout = layoutOf(story);
  const world = new World(story.seed, { version: 5, story: story.id, base: story.base });
  const { from, to } = layout.placed[0].box;
  const [x0, z0, x1, z1] = [from[0], from[2], to[0], to[2]].map((v) => Math.floor(v / CHUNK_SIZE));
  for (let cz = z0 - 2; cz <= z1 + 2; cz++)
    for (let cx = x0 - 2; cx <= x1 + 2; cx++) world.generate(cx, cz);
  for (let cz = z0 - 1; cz <= z1 + 1; cz++)
    for (let cx = x0 - 1; cx <= x1 + 1; cx++) world.light(cx, cz);
  return { story, layout, world, view: creatureWorldOf(world), bowl: cellOf(layout, 'bowl') };
}

function cellOf(layout: StoryLayout, name: string): Cell {
  const m = layout.markers.get(`hall.${name}`);
  if (!m) throw new Error(`no marker ${name}`);
  return m.from;
}

/** From template columns to the cells feet stand in. */
function placed(layout: StoryLayout, path: PlanPath): HallPath {
  const [ox, oy, oz] = layout.placed[0].box.from;
  const cell = ([x, z]: Spot): Cell => [ox + x, oy + 1, oz + z];
  return {
    cells: path.way.map(cell),
    lights: path.lights.map(({ at, spot, cup }) => ({ at, cell: cell(spot), cup })),
    ...(path.chest ? { chest: cell(path.chest) } : {}),
  };
}

type HalfWays = ReturnType<typeof half>;
interface Built {
  readonly site: HallSite;
  readonly ways: readonly [HalfWays, HalfWays];
  readonly end: readonly Cell[];
}
const halls = new Map<string, Built>();

/**
 * How far the niches lie from the middle of their runs, one hall for each. With a sword in the hand
 * a run's cost hangs on who waits where and comes first: a fair table asks more than one hall.
 */
export const NICHE_SHIFTS = [0, 1, -1, 2, -2] as const;

/** The hall whose player takes row `first` in the first half and `second` in the second. */
export function plainHall(first: RowId, second: RowId, variant = 0): PlainHall {
  // Two rows that lie in the same hall share it.
  const pair = (row: RowId): [Row, Row] => {
    const [a, b] = [ROWS[row], ROWS[BESIDE[row]]];
    return row.startsWith('middle') ? [a, b] : [b, a];
  };
  const halves = [pair(first), pair(second)] as const;
  const key = JSON.stringify([halves, variant]);
  let known = halls.get(key);
  if (!known)
    halls.set(
      key,
      (known = buildHall(`plain-hall-${halls.size + 1}`, NICHE_SHIFTS[variant], halves)),
    );
  const { site, ways, end } = known;
  // Only one rehearsed story is known at a time.
  rehearse(site.story);
  const [a, b] = [first, second].map((id, k) => (id.startsWith('middle') ? ways[k].m : ways[k].a));
  const [[x1, z1], [x2, z2]] = [a.way[a.way.length - 1], b.way[0]];
  const through = line([x1, z1], [x1, z1 - 3], [x2, z1 - 3], [x2, z2]);
  const rest = placed(site.layout, { way: through, lights: [] }).cells;
  return { ...site, paths: [placed(site.layout, a), placed(site.layout, b)], rest, end };
}

function buildHall(
  id: string,
  shift: number,
  halves: readonly [readonly [Row, Row], readonly [Row, Row]],
): Built {
  const plan = new Plan(58, 63);
  const [x1, x2] = MIDDLE_X;
  const mouth = DOORS_Z + lengthOf(halves[0][0]);
  const last = DOORS_Z + lengthOf(halves[1][0]);
  const door = last + TO_DOOR + 1;
  const ways = [half(plan, 0, ...halves[0]), half(plan, 1, ...halves[1])] as const;
  // The rest room lies across both halves, its lamps farther from the rows than their first lights.
  plan.carve(1, plan.sx - 2, 1, DOORS_Z - 1);
  for (let x = 4; x < plan.sx - 1; x += 8) plan.put('T', [x, 1]);
  plan.mark('rest', [1, 1], [plan.sx - 2, DOORS_Z - 1], 3);
  // The fire room, south of the hall's mouth.
  plan.carve(1, 7, mouth + 2, mouth + 7);
  plan.put('F', [x1, mouth + 5]);
  plan.mark('bowl', [x1, mouth + 5]);
  plan.mark('wake', [x1, mouth + 4]);
  // The last stretch, the door, the way round a bend, the lit room.
  plan.carve(x2 - 1, x2 + 1, last, door - 1);
  plan.carve(x2, x2, door, door + 2);
  plan.carve(x2, x2 + 10, door + 2, door + 2);
  plan.carve(x2 + 10, x2 + 13, door - 2, door + 2);
  plan.put('W', [x2, door]);
  plan.put('T', [x2 + 13, door - 2]);
  plan.mark('light', [x2, door - 1], [x2, door - 1], 2);
  plan.mark('door', [x2, door], [x2, door], 2);
  plan.mark('stretch', [x2 - 1, door - 6], [x2 + 1, door - 1], 3);
  plan.mark('way', [x2, door + 1], [x2, door + 2], 2);
  plan.mark('bend', [x2 + 1, door + 2], [x2 + 10, door + 2], 2);
  ways.forEach(({ m, a }, k) => {
    niches(plan, halves[k][0], m, shift);
    niches(plan, halves[k][1], a, shift);
    for (const { chest } of [m, a]) if (chest) plan.put('C', chest);
    if (m.chest) plan.mark(`moss-${k + 1}`, m.chest);
  });
  // Each row is a dark area of its own: one for a half would leave its pack in the other row.
  const rowBoxes = (x: number, east: number, end: number, foot: number): [Spot, Spot][][] => [
    [
      [
        [x - 2, DOORS_Z],
        [x + 7, end - 2],
      ],
      [
        [x - 2, end - 1],
        [x + 1, foot],
      ],
    ],
    [
      [
        [x + 2, end - 1],
        [x + 7, end + 1],
      ],
      [
        [x + 8, DOORS_Z],
        [east, end + 7],
      ],
    ],
  ];
  const darks = [
    ...rowBoxes(x1, x2 - 3, mouth, mouth + 1),
    ...rowBoxes(x2, plan.sx - 1, last, last),
    // The stretch before the door is nobody's: as part of one row it would be free for who took that.
    [
      [
        [x2 - 1, last + 1],
        [x2 + 1, door - 1],
      ] as [Spot, Spot],
    ],
  ];
  darks.forEach((boxes, i) =>
    boxes.forEach(([a, b], k) => plan.mark(`dark-${i + 1}-${k + 1}`, a, b, 3)),
  );
  plan.markers.walls = { from: [0, 0, 0], to: [plan.sx - 1, 4, plan.sz - 1] };
  const marks = Object.keys(plan.markers);
  const story = storyOf(id, plan.template(id), 'door.passed', {
    // Four packs of six are more than are awake at a time (`HOSTILE_CAP`): the half behind sleeps.
    dark: darks.map((_, i) => ({
      ...{ id: `dark-${i + 1}`, area: `dark-${i + 1}`, count: i < 4 ? AWAKE : AT_DOOR },
      when: i < 2 ? { not: { flag: 'rest.reached' } } : { flag: 'rest.reached' },
    })),
    oneFlame: [
      {
        cups: marks.filter((m) => m === 'last' || m.startsWith('cup-2')).map((m) => `hall.${m}`),
        block: Block.TORCH,
      },
    ],
    chests: marks
      .filter((m) => m.startsWith('moss'))
      .map((m) => ({
        id: m,
        at: `hall.${m}`,
        items: [{ item: Item.SALVE_MOSS, count: MOSS_AT_CUP }],
      })),
    triggers: TRIGGERS,
    appearing: [
      {
        id: 'door',
        at: 'hall.door',
        block: Block.AIR,
        when: { any: [{ flag: 'door.open' }, { flag: 'door.passed' }] },
      },
    ],
    areas: [
      ...darks.map((boxes, i) => ({
        id: `dark-${i + 1}`,
        boxes: boxes.map((_, k) => ({ marker: `hall.dark-${i + 1}-${k + 1}` })),
      })),
      { id: 'rest', boxes: [{ marker: 'hall.rest' }] },
      { id: 'stretch', boxes: [{ marker: 'hall.stretch' }, { marker: 'hall.door' }] },
      { id: 'behind', boxes: [{ marker: 'hall.way' }, { marker: 'hall.bend' }] },
    ],
  });
  const site = siteOf(story);
  const way = line([x2, last], [x2, door + 2], [x2 + 6, door + 2]);
  return { site, ways, end: placed(site.layout, { way, lights: [] }).cells };
}

const galleries = new Map<number, Gallery>();

/** The Long Gallery as the storybook draws it: three cups 20 apart, no flame goes out. */
export function plainGallery(variant = 0): Gallery {
  const known = galleries.get(variant);
  if (known) {
    rehearse(known.story);
    return known;
  }
  const row: Row = { runs: 3, steps: 9 };
  const z = 8;
  const way = line([1, z], [1 + lengthOf(row), z]);
  const plan = new Plan(64, 17);
  plan.lane(way.slice(1));
  plan.carve(1, 1, z - 1, z + 1);
  const lights = Array.from({ length: row.runs + 1 }, (_, k) => {
    const at = k * (row.steps + LIT_STEPS);
    const spot: Spot = [way[at][0], z + 1];
    if (k === 0) plan.put('T', spot);
    else plan.mark(`cup-${k}`, spot);
    return { at, spot, cup: k > 0 };
  });
  niches(plan, row, { way, lights }, NICHE_SHIFTS[variant]);
  // The bowl to wake at, in a room beside the mouth.
  plan.carve(1, 5, z + 2, z + 7);
  plan.put('F', [2, z + 5]);
  plan.mark('bowl', [2, z + 5]);
  plan.mark('wake', [2, z + 4]);
  plan.mark('end', way[way.length - 1]);
  plan.mark('dark', [0, 1], [plan.sx - 1, z + 1], 3);
  plan.markers.walls = { from: [0, 0, 0], to: [plan.sx - 1, 4, plan.sz - 1] };
  const story = storyOf(`plain-gallery-${variant}`, plan.template('plain-gallery'), 'arrived', {
    dark: [{ id: 'dark', area: 'dark', count: AWAKE }],
    areas: [
      { id: 'dark', boxes: [{ marker: 'hall.dark' }] },
      { id: 'end', boxes: [{ marker: 'hall.end' }] },
    ],
    triggers: [{ id: 'arrived', when: { inArea: 'end' }, set: ['arrived'], once: true }],
  });
  const site = siteOf(story);
  const gallery = { ...site, path: placed(site.layout, { way, lights }) };
  galleries.set(variant, gallery);
  return gallery;
}
