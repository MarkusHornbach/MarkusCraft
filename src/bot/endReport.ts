// The readout of the test players from the first morning to an ending (Story 3, B7): deaths, the rows of the Hall, heartwood, sleep, food and time, as Markdown.
import type { FuelNote, HalfRun, HallSide, RowTry } from './halfPlayer';
import { minutesOf, table } from './halfReport';
import { deathTable, kindsOf, mid, sectionTable, torCauseOf, torDeaths, whole } from './torReport';
import { at } from './trialReport';

type Kind = HalfRun['player'];
type Row = RowTry['row'];
const ROWS: readonly Row[] = ['middle', 'aisle'];
/** Losses this near to each other are the same (AC7.3, points). */
const SAME_LOSS = 2;

const n1 = (v: number): string => (Number.isNaN(v) ? '–' : v.toFixed(1));
const mean = (values: readonly number[]): number =>
  values.length === 0 ? NaN : values.reduce((a, b) => a + b, 0) / values.length;
const spread = (values: readonly number[]): string =>
  `${whole(mid(values))} (${whole(at(values, 0.1))} to ${whole(at(values, 0.9))})`;

/** An ending, for the pair on both screens. */
export function hasEnded(run: HalfRun): boolean {
  if (!run.completed || !run.end?.ended) return false;
  return run.guest === undefined || run.guest.end === run.end.side;
}

/** What the criteria of B7 ask for, of one kind. */
export interface EndSummary {
  readonly kind: Kind;
  readonly runs: number;
  readonly ended: number;
  /** Median of the deaths since the first morning. */
  readonly deaths: number;
  /** The cause with the most of them, and its share (percent). */
  readonly worst: { readonly cause: string; readonly pct: number } | null;
  /**
   * Mean points lost on a way through one half, by row; NaN: nobody came through there. Who died on it lost
   * only what was left to lose, so it does not count here.
   */
  readonly loss: Readonly<Record<Row, number>>;
}

function worstOf(runs: readonly HalfRun[]): EndSummary['worst'] {
  const causes = runs.flatMap((r) => torDeaths(r).map(torCauseOf));
  let worst: EndSummary['worst'] = null;
  for (const cause of new Set(causes)) {
    const pct = (100 * causes.filter((c) => c === cause).length) / causes.length;
    if (!worst || pct > worst.pct) worst = { cause, pct };
  }
  return worst;
}

const triesOf = (runs: readonly HalfRun[], row: Row): RowTry[] =>
  runs.flatMap((r) => r.end?.rows.filter((t) => t.row === row) ?? []);

const lostOf = (tries: readonly RowTry[]): number[] =>
  tries.filter((t) => !t.died).map((t) => t.lost);

export function endSummaries(all: readonly HalfRun[]): EndSummary[] {
  return kindsOf(all).map((kind) => {
    const runs = all.filter((r) => r.player === kind);
    const loss = (row: Row): number => mean(lostOf(triesOf(runs, row)));
    return {
      ...{ kind, runs: runs.length, ended: runs.filter(hasEnded).length },
      deaths: mid(runs.map((r) => torDeaths(r).length)),
      worst: worstOf(runs),
      loss: { middle: loss('middle'), aisle: loss('aisle') },
    };
  });
}

/** AC7.3: each row is somebody's better one, or the two cost the same. */
export function rowsBalanced(sums: readonly EndSummary[]): boolean {
  const gaps = sums.map((s) => s.loss.middle - s.loss.aisle).filter((g) => !Number.isNaN(g));
  const near = gaps.every((g) => Math.abs(g) <= SAME_LOSS);
  return near || (gaps.some((g) => g < 0) && gaps.some((g) => g > 0));
}

function reachTable(all: readonly HalfRun[]): string {
  const sums = endSummaries(all);
  return table(
    [
      ...['Player', 'Reached an ending', 'By the right lever / the left', 'Deaths, median / most'],
      ...['Most deaths by', 'Minutes since the first morning (10 % to 90 %)', 'Stuck'],
    ],
    sums.map(({ kind, runs, ended, deaths, worst }) => {
      const own = all.filter((r) => r.player === kind);
      const by = (side: HallSide): number =>
        own.filter((r) => hasEnded(r) && r.end?.side === side).length;
      const minutes = own.flatMap((r) =>
        hasEnded(r) && r.tor?.morning ? [minutesOf(r, r.totalMs - r.tor.morning.ms)] : [],
      );
      return [
        ...[kind, `${ended} of ${runs}`, `${by('right')} / ${by('left')}`],
        `${whole(deaths)} / ${whole(Math.max(...own.map((r) => torDeaths(r).length)))}`,
        worst ? `${worst.cause} (${whole(worst.pct)} %)` : '–',
        ...[spread(minutes), String(own.reduce((n, r) => n + r.stumbles, 0))],
      ];
    }),
  );
}

function rowTable(all: readonly HalfRun[]): string {
  const cell = (tries: readonly RowTry[]): string[] => [
    `${tries.length}, ${tries.filter((t) => t.died).length}`,
    n1(mean(lostOf(tries))),
  ];
  const head = [1, 2].flatMap((part) =>
    ROWS.flatMap((row) => [`Half ${part}, ${row}: tries, deaths`, 'lost']),
  );
  return table(
    ['Player', ...head, 'Middle, both halves', 'Aisle, both halves'],
    endSummaries(all).map(({ kind, loss }) => {
      const own = all.filter((r) => r.player === kind);
      const cells = [1, 2].flatMap((part) =>
        ROWS.flatMap((row) => cell(triesOf(own, row).filter((t) => t.part === part))),
      );
      return [kind, ...cells, n1(loss.middle), n1(loss.aisle)];
    }),
  );
}

const pieces = (notes: readonly FuelNote[]): number => notes.reduce((n, f) => n + f.pieces, 0);

function fuelTable(all: readonly HalfRun[]): string {
  return table(
    ['Player', 'Won', 'Burned', 'Forged', 'Kept at the end', 'Runs without one before the levers'],
    kindsOf(all).map((kind) => {
      const own = all.filter((r) => r.player === kind && r.end?.end);
      const of = (what: FuelNote['kind']): string =>
        n1(mean(own.map((r) => pieces(r.end?.fuel.filter((f) => f.kind === what) ?? []))));
      const kept = own.map((r) => r.end?.end?.heartwood ?? 0);
      const none = own.filter((r) => r.end?.bar?.heartwood === 0).length;
      return [
        ...[kind, of('won'), of('burned'), of('forged')],
        `${n1(mean(kept))} (${whole(Math.min(...kept))} to ${whole(Math.max(...kept))})`,
        `${none} of ${own.length}`,
      ];
    }),
  );
}

/** Where the pieces came from and where they went: a run's mean, by what the player was about. */
function fuelPlaces(all: readonly HalfRun[]): string {
  const at = (own: readonly HalfRun[], kind: FuelNote['kind']): string => {
    const sums = new Map<string, number>();
    for (const r of own)
      for (const f of r.end?.fuel ?? [])
        if (f.kind === kind) sums.set(f.goal, (sums.get(f.goal) ?? 0) + f.pieces);
    const list = [...sums].sort((a, b) => b[1] - a[1]);
    return list.map(([goal, n]) => `${goal} ${n1(n / own.length)}`).join(', ') || '–';
  };
  return table(
    ['Player', 'Won at', 'Burned at', 'Forged at'],
    kindsOf(all).map((kind) => {
      const own = all.filter((r) => r.player === kind && r.end?.end);
      return [kind, at(own, 'won'), at(own, 'burned'), at(own, 'forged')];
    }),
  );
}

function dayTable(all: readonly HalfRun[]): string {
  return table(
    ['Player', 'Slept', 'Journeys by the fire road', 'Food in the bag at the end', 'Food at home'],
    kindsOf(all).map((kind) => {
      const ends = all.flatMap((r) => (r.player === kind && r.end?.end ? [r.end] : []));
      const of = (value: (e: (typeof ends)[number]) => number): string => {
        const list = ends.map(value);
        return `${n1(mean(list))} (${whole(Math.min(...list))} to ${whole(Math.max(...list))})`;
      };
      return [
        ...[kind, of((e) => e.slept), of((e) => e.journeys.length)],
        ...[of((e) => e.end?.food ?? 0), of((e) => e.end?.foodAtHome ?? 0)],
      ];
    }),
  );
}

function stopTable(all: readonly HalfRun[]): string {
  return table(
    [
      ...['Player', 'Morning to the first stop (stores laid by)', 'to the second (gate open)'],
      ...['to the end', 'Longest without anything new, median / 90 % / most', 'in the longest'],
    ],
    kindsOf(all).map((kind) => {
      const own = all.filter((r) => r.player === kind && hasEnded(r));
      const between = (from: (r: HalfRun) => number, to: (r: HalfRun) => number): string =>
        spread(own.map((r) => minutesOf(r, to(r) - from(r))));
      const morning = (r: HalfRun): number => r.tor?.morning?.ms ?? NaN;
      const stores = (r: HalfRun): number => r.end?.stops.stores ?? NaN;
      const gate = (r: HalfRun): number => r.end?.stops.gate ?? NaN;
      const gaps = own.flatMap((r) => (r.end?.gap ? [{ ...r.end.gap, r }] : []));
      const long = gaps.map((g) => minutesOf(g.r, g.ms));
      const most = gaps[long.indexOf(Math.max(...long))];
      return [
        ...[kind, between(morning, stores), between(stores, gate), between(gate, (r) => r.totalMs)],
        `${whole(mid(long))} / ${whole(at(long, 0.9))} / ${whole(Math.max(...long))}`,
        most ? `${most.goal}, ${most.mode}` : '–',
      ];
    }),
  );
}

function guestLine(all: readonly HalfRun[]): string {
  const guests = all.flatMap((r) => (r.guest && r.end?.bar ? [r.guest] : []));
  const beside = guests.flatMap((g) => (g.bar ? [g.bar] : []));
  const below = guests.map(
    (g) => g.deaths.filter((d) => /^(hall|dusk-door|decide|after):/.test(d)).length,
  );
  return `The guest stands beside the host at the levers in ${beside.length} of ${guests.length} pairs, with ${whole(mid(beside.map((b) => b.health)))} health (median); it dies ${n1(mean(below))} times a run between the fire room and the end, at most ${whole(Math.max(...below))}.`;
}

/** The whole readout of runs that were to reach an ending. */
export function formatEnd(all: readonly HalfRun[]): string {
  const out = ['### From the first morning to an ending', reachTable(all)];
  for (const r of all.filter((run) => !hasEnded(run)))
    out.push(`No ending: ${r.player} ${r.index}: ${r.reason ?? 'the book is not done'}`);
  if (all.some((r) => r.guest)) out.push(guestLine(all));
  out.push('### What killed in the second half', deathTable(all));
  const worst = worstOf(all);
  if (worst) out.push(`Most by ${worst.cause}: ${whole(worst.pct)} % of all.`);
  out.push('### The rows of the Quiet Hall, mean points lost on a way', rowTable(all));
  const balanced = rowsBalanced(endSummaries(all));
  out.push(balanced ? 'No row is the better one for all.' : 'One row is the better one for all.');
  out.push('### Heartwood of the whole run, pieces (mean)', fuelTable(all));
  out.push(fuelPlaces(all));
  out.push('### Sleep, journeys and food since the first morning (mean, least to most)');
  out.push(dayTable(all));
  out.push('### Player minutes by play section, median', sectionTable(all));
  out.push('### The two places to stop, player minutes, median (10 % to 90 %)', stopTable(all));
  return out.join('\n\n');
}
