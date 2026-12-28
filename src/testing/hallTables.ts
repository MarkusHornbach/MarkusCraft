// Test helper: what each pair of rows costs which player from which start, and its tables (Story 3 A6, `scripts/hallRun.ts`).
import type { TorStart, TorStarts } from '../bot/torReport';
import { darkReadout } from '../combat/darkRun';
import { Item } from '../items/items';
import { HALL_PLAYERS, type HallPlayerId, type Stock } from './hallBody';
import { HALL_ROWS, type HallRow } from '../story/story3/half2/hall';
import { type PairResult, runHallPair, runRealHallPair } from './hallPair';
import {
  GALLERY_HEALTH,
  HALL_HEALTH,
  type HallResult,
  type HallSpec,
  type HallStart,
  type RealSpec,
  runCrossing,
  runGallery,
  runHall,
  runRealHall,
} from './hallRun';
import { NICHE_SHIFTS, ROW_IDS, type RowId } from './plainHall';

const start = (health: number, food: number, heartwood = 0): HallStart => ({
  health,
  food,
  heartwood,
});

const HALF = HALL_HEALTH / 2;
/** Every start of the plan: full or half health, food, with and without two heartwood. */
export const HALL_STARTS: readonly HallStart[] = [
  ...[6, 3, 0].map((food) => [HALL_HEALTH, food] as const),
  ...[6, 0].map((food) => [HALF, food] as const),
].flatMap(([health, food]) => [start(health, food), start(health, food, 2)]);

/** What a night at the fire gives after a death: half of full health, or only a third. */
const nights = (full: number): readonly number[] => [full, full / 2 + Math.floor(full / 3)];
/** The hall after a night that gives a third; `HALL_STARTS` has the same with half. */
export const THIRD_STARTS: readonly HallStart[] = [6, 3, 0].map((food) =>
  start(nights(HALL_HEALTH)[1], food),
);
export const GALLERY_STARTS: readonly HallStart[] = [
  ...nights(GALLERY_HEALTH).flatMap((health) => [6, 3, 0].map((food) => start(health, food))),
  ...[6, 0].map((food) => start(GALLERY_HEALTH / 2, food)),
];
/** The rows of the storybook: its aisle and its middle. */
export const PAIR_ROWS: readonly RowId[] = ['aisle 4 × 4', 'middle 2 × 9'];
const PAIR_STARTS = [start(HALL_HEALTH, 6), start(HALL_HEALTH, 0), start(HALF, 6)];
/** Runs of a pair for each of its lines (AC6.5). */
export const PAIR_RUNS = 10;

/** The means over the runs of one row pair, player and start. */
export interface HallLine {
  readonly kind: 'hall';
  readonly rows: readonly [RowId, RowId];
  readonly player: HallPlayerId;
  readonly start: HallStart;
  /** Share of the runs that got through, and of those that died on the way. */
  readonly through: number;
  readonly died: number;
  readonly deaths: readonly [number, number];
  readonly lost: readonly [number, number, number];
  /** Of those that got there. */
  readonly rest: Stock;
  readonly end: Stock;
  readonly eaten: number;
  readonly burned: number;
  readonly torches: number;
  /** Used up in the run that took the most. */
  readonly torchesMost: number;
  readonly seconds: number;
  readonly safeBites: number;
}

export interface GalleryLine {
  readonly kind: 'gallery';
  /** As built in the full story. */
  readonly real?: true;
  readonly player: HallPlayerId;
  readonly start: HallStart;
  readonly deathsIn: number;
  /** Share of the runs with a death, on the way in or out. */
  readonly died: number;
  readonly arrived: number;
  /** Share of those that arrived. */
  readonly diedOut: number;
  readonly inside: Stock;
  readonly end: Stock;
  readonly lost: readonly [number, number];
  readonly eaten: number;
}

export interface CrossingLine {
  readonly kind: 'crossing';
  readonly steps: 4 | 6 | 7 | 9;
  readonly weapon: 'none' | 'stone' | 'iron';
  /** Mean cost by `scripts/darkRun.ts`, and of the hall's player in the same place. */
  readonly old: number | null;
  readonly body: number | null;
  /** The same way (both ends lit, there and back) in the plain hall. */
  readonly lit: number;
  /** Mean cost of a row's first run in the plain hall, for each place of its niche. */
  readonly there: readonly number[];
}

export interface PairLine {
  readonly kind: 'pair';
  readonly row: RowId;
  readonly start: HallStart;
  readonly runs: number;
  readonly both: number;
  readonly one: number;
  /** Mean health lost of the careful host and the hasty guest. */
  readonly lost: readonly [number, number];
  readonly seconds: number;
}

/** The planned hall from what a kind of test player really brings (B4b). */
export interface DoorLine {
  readonly kind: 'door';
  readonly who: string;
  readonly hall: HallLine;
  /** Torches in the bag; the plain hall's player has more, `torchesMost` tells whether these do. */
  readonly torches: number;
}

/** The same with two in a room. */
export interface DoorPairLine {
  readonly kind: 'door-pair';
  readonly who: string;
  readonly pair: Omit<PairLine, 'kind' | 'row'>;
}

/** The Hall as it is built in `story-3-full`, to its last cup (B5a). */
export interface RealHallLine extends Omit<HallLine, 'kind' | 'rows'> {
  readonly kind: 'real-hall';
  readonly rows: readonly [HallRow, HallRow];
}
export interface RealPairLine extends Omit<PairLine, 'kind' | 'row'> {
  readonly kind: 'real-pair';
  readonly row: HallRow;
}

export type Line =
  | RealHallLine
  | RealPairLine
  | HallLine
  | GalleryLine
  | CrossingLine
  | PairLine
  | DoorLine
  | DoorPairLine;

/** A piece of the measuring one process does in one go. */
export type Unit =
  | {
      readonly kind: 'real-hall';
      readonly rows: readonly [HallRow, HallRow];
      readonly player: HallPlayerId;
    }
  | { readonly kind: 'real-pair'; readonly row: HallRow }
  | { readonly kind: 'hall'; readonly rows: readonly [RowId, RowId]; readonly player: HallPlayerId }
  | { readonly kind: 'gallery'; readonly player: HallPlayerId; readonly real?: true }
  | { readonly kind: 'crossing'; readonly weapon: CrossingLine['weapon'] }
  | { readonly kind: 'pair'; readonly row: RowId }
  | { readonly kind: 'door'; readonly who: string; readonly start: TorStart };

/** The rows A6 recommends for the Quiet Hall: its aisle and its middle. */
export const PLANNED_ROWS = ['aisle 3 × 6', 'middle 2 × 9'] as const;

/** From the starts `scripts/storyRun.ts --from morning --starts` writes: each kind, its median and its poorest quarter. */
export const doorUnits = (starts: readonly TorStarts[]): readonly Unit[] =>
  starts.flatMap(({ kind, median, poorest }) => [
    { kind: 'door' as const, who: kind, start: median },
    { kind: 'door' as const, who: `${kind}, poorest quarter`, start: poorest },
  ]);

const WEAPON_NAMES = ['none', 'stone', 'iron'] as const;

/** What `--real` plays: the places as they are built in the full story. */
export const REAL_UNITS: Readonly<Record<string, readonly Unit[]>> = {
  gallery: HALL_PLAYERS.map((player) => ({ kind: 'gallery', player, real: true })),
  hall: [
    ...HALL_ROWS.map((row) => ({ kind: 'real-pair', row }) as const),
    ...HALL_ROWS.flatMap((a) =>
      HALL_ROWS.flatMap((b) =>
        HALL_PLAYERS.map((player) => ({ kind: 'real-hall', rows: [a, b], player }) as const),
      ),
    ),
  ],
};
/** What the Hall is measured from: AC5a.3's start, B4b's, and two poorer ones. */
export const REAL_HALL_STARTS: readonly HallStart[] = [
  ...[6, 3, 0].map((food) => start(HALL_HEALTH, food)),
  start(HALF, 6),
];

export const UNITS: readonly Unit[] = [
  ...WEAPON_NAMES.map((weapon) => ({ kind: 'crossing', weapon }) as const),
  ...PAIR_ROWS.map((row) => ({ kind: 'pair', row }) as const),
  ...HALL_PLAYERS.map((player) => ({ kind: 'gallery', player }) as const),
  ...ROW_IDS.flatMap((a) =>
    ROW_IDS.flatMap((b) =>
      HALL_PLAYERS.map((player) => ({ kind: 'hall', rows: [a, b], player }) as const),
    ),
  ),
];

const WEAPONS = { none: null, stone: Item.STONE_SWORD, iron: Item.IRON_SWORD } as const;

const meanOf = <T>(list: readonly T[], value: (t: T) => number): number =>
  list.length === 0 ? NaN : list.reduce((n, t) => n + value(t), 0) / list.length;
const share = <T>(list: readonly T[], is: (t: T) => boolean): number =>
  meanOf(list, (t) => (is(t) ? 1 : 0));

/** The mean of what those had who got there. */
function stockOf(list: readonly (Stock | null)[]): Stock {
  const there = list.filter((s) => s !== null);
  return { health: meanOf(there, (s) => s.health), food: meanOf(there, (s) => s.food) };
}

type RunLine = Omit<HallLine, 'kind' | 'rows' | 'player' | 'start'>;
function meansOf(list: readonly HallResult[]): RunLine {
  return {
    through: share(list, (r) => r.through),
    died: share(list, (r) => r.deaths[0] + r.deaths[1] > 0),
    deaths: [meanOf(list, (r) => r.deaths[0]), meanOf(list, (r) => r.deaths[1])],
    lost: [
      meanOf(list, (r) => r.lost[0]),
      meanOf(list, (r) => r.lost[1]),
      meanOf(list, (r) => r.lost[2]),
    ],
    rest: stockOf(list.map((r) => r.rest)),
    end: stockOf(list.map((r) => r.end)),
    eaten: meanOf(list, (r) => r.eaten),
    burned: meanOf(list, (r) => r.burned),
    torches: meanOf(list, (r) => r.torches),
    torchesMost: Math.max(...list.map((r) => r.torches)),
    seconds: meanOf(list, (r) => r.seconds),
    safeBites: list.reduce((n, r) => n + r.safeBites, 0),
  };
}

export function hallLine(spec: HallSpec, seed: number, runs: number): HallLine {
  const list = Array.from({ length: runs }, (_, i) => runHall(spec, seed, i));
  return { kind: 'hall', ...spec, ...meansOf(list) };
}

export function realHallLine(spec: RealSpec, seed: number, runs: number): RealHallLine {
  const list = Array.from({ length: runs }, (_, i) => runRealHall(spec, seed, i));
  return { kind: 'real-hall', ...spec, ...meansOf(list) };
}

export function galleryLine(
  player: HallPlayerId,
  from: HallStart,
  seed: number,
  runs: number,
  real?: true,
): GalleryLine {
  const list = Array.from({ length: runs }, (_, i) => runGallery(player, from, seed, i, real));
  const there = list.filter((r) => r.arrived);
  return {
    ...{ kind: 'gallery', player, start: from, ...(real ? { real } : {}) },
    deathsIn: meanOf(list, (r) => r.deathsIn),
    died: share(list, (r) => r.deathsIn > 0 || r.diedOut),
    arrived: share(list, (r) => r.arrived),
    diedOut: share(there, (r) => r.diedOut),
    inside: stockOf(list.map((r) => r.inside)),
    end: stockOf(list.map((r) => r.end)),
    lost: [meanOf(list, (r) => r.lost[0]), meanOf(there, (r) => r.lost[1])],
    eaten: meanOf(list, (r) => r.eaten),
  };
}

function crossingLine(
  steps: CrossingLine['steps'],
  name: CrossingLine['weapon'],
  seed: number,
  runs: number,
): CrossingLine {
  const weapon = WEAPONS[name];
  const cost = (way: 'there' | 'lit', from: number, by: number, old?: true): number => {
    const list = Array.from({ length: Math.ceil(runs / by) }, (_, i) => from + i * by);
    return meanOf(list, (i) => runCrossing({ steps, weapon, way, old }, seed, i).lost);
  };
  const known = steps !== 6;
  return {
    ...{ kind: 'crossing', steps, weapon: name },
    old: known ? darkReadout({ steps, gait: 'sprint', weapon }, seed, runs).meanLost : null,
    body: known ? cost('lit', 0, 1, true) : null,
    lit: cost('lit', 0, 1),
    there: NICHE_SHIFTS.map((_, v) => cost('there', v, NICHE_SHIFTS.length)),
  };
}

async function pairRuns(
  from: HallStart,
  runs: number,
  play: (index: number) => Promise<PairResult>,
): Promise<DoorPairLine['pair']> {
  const list = [];
  for (let i = 0; i < runs; i++) list.push(await play(i));
  return {
    ...{ start: from, runs },
    both: share(list, (r) => r.host && r.guest),
    one: share(list, (r) => r.host !== r.guest),
    lost: [meanOf(list, (r) => r.lost[0]), meanOf(list, (r) => r.lost[1])],
    seconds: meanOf(list, (r) => r.seconds),
  };
}

export async function playUnit(unit: Unit, seed: number, runs: number): Promise<Line[]> {
  switch (unit.kind) {
    case 'hall': {
      const [a, b] = unit.rows;
      const starts = a === b ? [...HALL_STARTS, ...THIRD_STARTS] : HALL_STARTS;
      const { rows, player } = unit;
      return starts.map((s) => hallLine({ rows, player, start: s }, seed, runs));
    }
    case 'real-hall': {
      const { rows, player } = unit;
      return REAL_HALL_STARTS.map((s) => realHallLine({ rows, player, start: s }, seed, runs));
    }
    case 'real-pair': {
      const lines: RealPairLine[] = [];
      const { row } = unit;
      for (const s of PAIR_STARTS)
        lines.push({
          ...{ kind: 'real-pair', row },
          ...(await pairRuns(s, Math.min(runs, PAIR_RUNS), (i) =>
            runRealHallPair([row, row], s, seed, i),
          )),
        });
      return lines;
    }
    case 'gallery':
      return GALLERY_STARTS.map((s) => galleryLine(unit.player, s, seed, runs, unit.real));
    case 'crossing':
      return ([4, 6, 7, 9] as const).map((n) => crossingLine(n, unit.weapon, seed, runs));
    case 'pair': {
      const lines: PairLine[] = [];
      for (const s of PAIR_STARTS)
        lines.push({
          ...{ kind: 'pair', row: unit.row },
          ...(await pairRuns(s, Math.min(runs, PAIR_RUNS), (i) =>
            runHallPair([unit.row, unit.row], s, seed, i),
          )),
        });
      return lines;
    }
    case 'door': {
      const { who, start: from } = unit;
      if (who.startsWith('pair')) {
        // One sword of iron is made, the careful one's.
        const n = Math.min(runs, PAIR_RUNS);
        const pair = await pairRuns(from, n, (i) =>
          runHallPair(PLANNED_ROWS, from, seed, i, Item.STONE_SWORD),
        );
        return [{ kind: 'door-pair', who, pair }];
      }
      // How somebody goes through a hall says nothing about how it came there: each start both ways.
      return (['careful', 'hasty'] as const).map((player) => ({
        ...{ kind: 'door', who, torches: from.torches },
        hall: hallLine({ rows: PLANNED_ROWS, player, start: from }, seed, runs),
      }));
    }
  }
}

const num = (n: number | null, digits = 1): string =>
  n === null || Number.isNaN(n) ? '–' : n.toFixed(digits);
const percent = (n: number): string => (Number.isNaN(n) ? '–' : `${Math.round(100 * n)} %`);
const stock = (s: Stock): string => `${num(s.health)} / ${num(s.food)}`;
const startName = (s: HallStart): string =>
  `${s.health} health, ${s.food} food${s.heartwood > 0 ? `, ${s.heartwood} heartwood` : ''}`;

function table(head: readonly string[], rows: readonly (readonly string[])[]): string {
  const line = (cells: readonly string[]): string => `| ${cells.join(' | ')} |`;
  return [line(head), line(head.map((_, i) => (i === 0 ? '---' : '---:'))), ...rows.map(line)].join(
    '\n',
  );
}

const of = <K extends Line['kind']>(
  lines: readonly Line[],
  kind: K,
): Extract<Line, { kind: K }>[] =>
  lines.filter((l): l is Extract<Line, { kind: K }> => l.kind === kind);

const sameStart = (a: HallStart, b: HallStart): boolean =>
  a.health === b.health && a.food === b.food && a.heartwood === b.heartwood;

/** One table a player: every row pair against every start, deaths until through. */
function overview(lines: readonly HallLine[], player: HallPlayerId): string {
  const rows = ROW_IDS.flatMap((a) =>
    ROW_IDS.map((b) => {
      const mine = lines.filter((l) => l.player === player && l.rows[0] === a && l.rows[1] === b);
      const cells = HALL_STARTS.map((s) => {
        const l = mine.find((x) => sameStart(x.start, s));
        if (!l) return '–';
        const deaths = num(l.deaths[0] + l.deaths[1]);
        return l.through < 1 ? `${deaths} (${percent(l.through)})` : deaths;
      });
      return [a, b, ...cells];
    }),
  );
  const heads = HALL_STARTS.map(
    (s) => `${s.health} h, ${s.food} f${s.heartwood > 0 ? `, ${s.heartwood} hw` : ''}`,
  );
  return table(['First half', 'Second half', ...heads], rows);
}

const HALL_HEAD = [
  ...['First half', 'Second half', 'Through', 'Deaths, half 1', 'half 2', 'Lost, half 1', 'half 2'],
  ...['door', 'Rest room: health / food', 'End: health / food', 'Eaten', 'Heartwood', 'Torches'],
  'Seconds',
];

function details(lines: readonly (HallLine | RealHallLine)[]): string {
  return table(
    HALL_HEAD,
    lines.map((l) => [
      ...l.rows,
      percent(l.through),
      ...l.deaths.map((n) => num(n)),
      ...l.lost.map((n) => num(n)),
      ...[stock(l.rest), stock(l.end), num(l.eaten), num(l.burned), num(l.torches)],
      num(l.seconds, 0),
    ]),
  );
}

function pairTable(lines: readonly (PairLine | RealPairLine)[]): string {
  const head = ['Row in both halves', 'Start', 'Runs', 'Both through', 'One', 'Lost: careful'];
  return table(
    [...head, 'hasty', 's'],
    [...PAIR_ROWS, ...HALL_ROWS].flatMap((row) =>
      lines
        .filter((l) => l.row === row)
        .map((l) => [
          ...[row, startName(l.start), String(l.runs), percent(l.both), percent(l.one)],
          ...[num(l.lost[0]), num(l.lost[1]), num(l.seconds, 0)],
        ]),
    ),
  );
}

/** The tables of a whole measuring; the lines may come in any order. */
export function formatLines(all: readonly Line[]): string {
  const out: string[] = [];
  const hall = of(all, 'hall');
  const order = (l: HallLine): number =>
    ROW_IDS.indexOf(l.rows[0]) * ROW_IDS.length + ROW_IDS.indexOf(l.rows[1]);
  hall.sort((a, b) => order(a) - order(b));
  const crossings = of(all, 'crossing').sort(
    (a, b) => a.steps - b.steps || WEAPON_NAMES.indexOf(a.weapon) - WEAPON_NAMES.indexOf(b.weapon),
  );
  if (crossings.length > 0)
    out.push(
      '## Single runs, mean health lost',
      table(
        [
          'Dark steps',
          'Weapon',
          'darkRun',
          'Its hall, this player',
          'Plain hall, lit',
          'First way, by the niche',
          'First way, mean',
        ],
        crossings.map((l) => [
          ...[String(l.steps), l.weapon, num(l.old, 2), num(l.body, 2), num(l.lit, 2)],
          ...[
            l.there.map((n) => num(n)).join(' '),
            num(
              meanOf(l.there, (n) => n),
              2,
            ),
          ],
        ]),
      ),
    );
  for (const player of HALL_PLAYERS)
    if (hall.some((l) => l.player === player))
      out.push(`## ${player}: deaths until through`, overview(hall, player));
  for (const player of HALL_PLAYERS)
    for (const s of [...HALL_STARTS, ...THIRD_STARTS]) {
      const lines = hall.filter((l) => l.player === player && sameStart(l.start, s));
      if (lines.length > 0) out.push(`### ${player}: ${startName(s)}`, details(lines));
    }
  for (const real of [undefined, true] as const) {
    const gallery = of(all, 'gallery').filter((l) => l.real === real);
    if (gallery.length === 0) continue;
    out.push(
      `## The gallery${real ? ' as built' : ''}: in with stone, out with iron`,
      table(
        [
          ...['Player', 'Start', 'Deaths on the way in', 'Got in', 'Died on the way out'],
          ...['Lost in', 'out', 'Inside: health / food', 'End: health / food', 'Eaten'],
        ],
        HALL_PLAYERS.flatMap((player) =>
          gallery
            .filter((l) => l.player === player)
            .map((l) => [
              ...[player, startName(l.start), num(l.deathsIn), percent(l.arrived)],
              ...[percent(l.diedOut), num(l.lost[0]), num(l.lost[1]), stock(l.inside)],
              ...[stock(l.end), num(l.eaten)],
            ]),
        ),
      ),
    );
  }
  const built = of(all, 'real-hall').sort((a, b) =>
    a.rows.join().localeCompare(b.rows.join(), 'en'),
  );
  for (const player of HALL_PLAYERS)
    for (const s of REAL_HALL_STARTS) {
      const lines = built.filter((l) => l.player === player && sameStart(l.start, s));
      if (lines.length === 0) continue;
      out.push(
        `### ${player}, the Hall as built: ${startName(s)}`,
        details(lines),
        `Died on the way: ${lines.map((l) => `${l.rows.join(' / ')} ${percent(l.died)}`).join(', ')}`,
      );
    }
  const builtPairs = of(all, 'real-pair');
  if (builtPairs.length > 0) out.push('## A pair in the Hall as built', pairTable(builtPairs));
  const pairs = of(all, 'pair');
  if (pairs.length > 0) out.push('## A pair, careful with hasty', pairTable(pairs));
  // Whatever process played them, a kind stands together.
  const doors = of(all, 'door').sort((a, b) => a.who.localeCompare(b.who));
  if (doors.length > 0)
    out.push(
      `## ${PLANNED_ROWS.join(' and ')} from what the test players bring`,
      table(
        [
          ...['Who', 'Start', 'Goes through', 'Through', 'Deaths until through', 'first half'],
          ...['second half', 'A run without a death', 'End: health / food', 'Eaten', 'Burned'],
          'Torches: brought / most used',
        ],
        doors.map(({ who, torches, hall: l }) => [
          ...[who, startName(l.start), l.player, percent(l.through)],
          ...[num(l.deaths[0] + l.deaths[1]), ...l.deaths.map((n) => num(n)), percent(1 - l.died)],
          ...[stock(l.end), num(l.eaten), num(l.burned), `${torches} / ${l.torchesMost}`],
        ]),
      ),
    );
  const doorPairs = of(all, 'door-pair').sort((a, b) => a.who.localeCompare(b.who));
  if (doorPairs.length > 0)
    out.push(
      table(
        [
          ...['Who', 'Start of each', 'Runs', 'Both through', 'One', 'Deaths of the two'],
          ...['Lost: careful, iron', 'hasty, stone'],
        ],
        doorPairs.map(({ who, pair: l }) => [
          ...[who, startName(l.start), String(l.runs), percent(l.both), percent(l.one)],
          // Who falls stays at the fire: each dies once at most.
          num(2 - 2 * l.both - l.one),
          ...l.lost.map((n) => num(n)),
        ]),
      ),
    );
  const safe = [...hall, ...built].reduce((n, l) => n + l.safeBites, 0);
  if (hall.length + built.length > 0) out.push(`Bites in safe light in the hall: ${safe}`);
  return out.join('\n\n');
}
