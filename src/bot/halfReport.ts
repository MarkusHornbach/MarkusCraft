// The readout of the first half's test players (Story 3 H12): tables over many runs, as Markdown.
import { inBox } from '../story/areas';
import { layoutOf } from '../story/baseLayout';
import { STORY3_THORN } from '../story/story3/site';
import { STORY_3 } from '../story/story3/story3';
import { HALF_PLAYERS, HALF_SECTIONS, type HalfRun } from './halfPlayer';
import { at } from './trialReport';

const share = (part: number, all: number): number => (all === 0 ? NaN : (100 * part) / all);
const n0 = (v: number): string => (Number.isNaN(v) ? '–' : v.toFixed(0));
const n1 = (v: number): string => (Number.isNaN(v) ? '–' : v.toFixed(1));
const pct = (v: number): string => (Number.isNaN(v) ? '–' : `${v.toFixed(0)} %`);

export function table(head: readonly string[], rows: readonly (readonly string[])[]): string {
  const line = (cells: readonly string[]): string => `| ${cells.join(' | ')} |`;
  return [line(head), line(head.map(() => '---')), ...rows.map(line)].join('\n');
}

/** Bot time as this run's player time (min). */
export const minutesOf = (run: HalfRun, ms: number): number => (ms * run.factor) / 60_000;

export function sectionMinutes(run: HalfRun, section: number): number {
  const ms = run.sections.filter((s) => s.section === section).reduce((n, s) => n + s.ms, 0);
  return minutesOf(run, ms);
}

/** The share of a run's time in open play sections (percent; "half open" counts half). */
export function openShare(run: HalfRun): number {
  const all = HALF_SECTIONS.map((s) => sectionMinutes(run, s.id));
  const open = HALF_SECTIONS.reduce((n, s, i) => n + s.open * (all[i] ?? 0), 0);
  return share(
    open,
    all.reduce((n, m) => n + m, 0),
  );
}

/** Blocks round the Thorn Heart that count as its ground. */
const THORN_NEAR = 24;
const UNDERCROFT = layoutOf(STORY_3).areas.find((a) => a.id === 'undercroft')?.boxes ?? [];

/** What killed, where: the name of a cause in the tables. */
export function causeOf(d: HalfRun['deaths'][number]): string {
  if (d.cause !== 'creature') return d.cause;
  if (Math.hypot(d.at[0] - STORY3_THORN[0], d.at[2] - STORY3_THORN[2]) < THORN_NEAR)
    return 'the Thorn Heart';
  switch (d.place) {
    case 'yard':
      return "the yard's stumps";
    case 'oak':
      return "the oak's stumps";
    case 'dark':
      return d.night ? 'the Undercroft by night' : 'the Undercroft by day';
    case 'open':
      return 'stumps in the open';
    default:
      if (d.goal === 'night') return 'Murklings at home';
      // On the way back through it, too.
      if (UNDERCROFT.some((b) => inBox(b, ...d.at)))
        return d.night ? 'the Undercroft by night' : 'the Undercroft by day';
      return 'a creature elsewhere';
  }
}

/** The numbers the criteria of H12 ask for. */
export interface HalfSummary {
  readonly runs: number;
  readonly finished: number;
  readonly minutes: number;
  readonly openPct: number;
  readonly deaths: number;
  /** The largest share one cause has in all deaths (percent). */
  readonly worstCausePct: number;
  /** Deaths after home stage 1 that were followed by a hunt (percent). */
  readonly huntedPct: number;
  /** Tries at the yard with a tool and meat in the bag, and how many were won (percent). */
  readonly toolTries: number;
  readonly toolWonPct: number;
  readonly midnights: number;
  readonly midnightDiedPct: number;
  readonly midnightLost: number;
}

export function halfSummary(runs: readonly HalfRun[]): HalfSummary {
  const done = runs.filter((r) => r.completed);
  const deaths = runs.flatMap((r) => r.deaths);
  const causes = new Map<string, number>();
  for (const d of deaths) causes.set(causeOf(d), (causes.get(causeOf(d)) ?? 0) + 1);
  const home = deaths.filter((d) => d.home);
  const tools = runs
    .flatMap((r) => r.tries)
    .filter((t) => t.place === 'yard' && t.how === 'tool' && t.foodBefore > 0);
  const nights = runs.flatMap((r) => (r.night && r.night.health !== null ? [r.night] : []));
  return {
    runs: runs.length,
    finished: done.length,
    minutes: at(
      done.map((r) => minutesOf(r, r.totalMs)),
      0.5,
    ),
    openPct: at(done.map(openShare), 0.5),
    deaths: at(
      runs.map((r) => r.deaths.length),
      0.5,
    ),
    worstCausePct: share(Math.max(0, ...causes.values()), deaths.length),
    huntedPct: share(home.filter((d) => d.hunted).length, home.length),
    toolTries: tools.length,
    toolWonPct: share(tools.filter((t) => !t.died).length, tools.length),
    midnights: nights.length,
    midnightDiedPct: share(nights.filter((n) => n.died).length, nights.length),
    midnightLost: at(
      nights.map((n) => n.lost),
      0.5,
    ),
  };
}

const playersOf = (all: readonly HalfRun[]): HalfRun['player'][] =>
  [...HALF_PLAYERS, 'pair' as const].filter((p) => all.some((r) => r.player === p));

function mainTable(all: readonly HalfRun[]): string {
  return table(
    [
      'Player',
      'Finished',
      'Player minutes, median (10 % to 90 %)',
      'Open',
      'Deaths, median / most',
      'Largest cause',
      'Hunts after a death at home stage 1',
      'Yard with a tool and meat, won',
      'Midnight: came, died, lost',
      'Nights slept',
      'Animals hunted',
      'Stuck, tried again',
    ],
    playersOf(all).map((p) => {
      const runs = all.filter((r) => r.player === p);
      const s = halfSummary(runs);
      const min = runs.filter((r) => r.completed).map((r) => minutesOf(r, r.totalMs));
      return [
        p,
        `${s.finished} of ${s.runs}`,
        `${n0(s.minutes)} (${n0(at(min, 0.1))} to ${n0(at(min, 0.9))})`,
        pct(s.openPct),
        `${n0(s.deaths)} / ${n0(Math.max(...runs.map((r) => r.deaths.length)))}`,
        pct(s.worstCausePct),
        pct(s.huntedPct),
        s.toolTries === 0 ? '–' : `${pct(s.toolWonPct)} of ${s.toolTries}`,
        `${s.midnights}, ${pct(s.midnightDiedPct)}, ${n0(s.midnightLost)}`,
        n1(runs.reduce((n, r) => n + r.slept, 0) / runs.length),
        n1(runs.reduce((n, r) => n + r.hunts, 0) / runs.length),
        n1(runs.reduce((n, r) => n + r.stumbles, 0) / runs.length),
      ];
    }),
  );
}

function deathTable(all: readonly HalfRun[]): string {
  const deaths = all.flatMap((r) => r.deaths.map((d) => ({ player: r.player, cause: causeOf(d) })));
  const causes = [...new Set(deaths.map((d) => d.cause))]
    .map((cause) => ({ cause, n: deaths.filter((d) => d.cause === cause).length }))
    .sort((a, b) => b.n - a.n);
  return table(
    ['What killed', 'All', ...playersOf(all)],
    causes.map(({ cause, n }) => [
      cause,
      `${n}`,
      ...playersOf(all).map(
        (p) => `${deaths.filter((d) => d.cause === cause && d.player === p).length}`,
      ),
    ]),
  );
}

function sectionTable(all: readonly HalfRun[]): string {
  return table(
    ['Play section', ...playersOf(all)],
    HALF_SECTIONS.map((s) => [
      `${s.id} ${s.name}`,
      ...playersOf(all).map((p) =>
        n0(
          at(
            all.filter((r) => r.player === p && r.completed).map((r) => sectionMinutes(r, s.id)),
            0.5,
          ),
        ),
      ),
    ]),
  );
}

function tryTable(all: readonly HalfRun[]): string {
  const rows = playersOf(all).flatMap((p) => {
    const runs = all.filter((r) => r.player === p);
    return (['yard', 'oak', 'dark', 'open'] as const).flatMap((place) =>
      (['tool', 'sword', 'day', 'night'] as const).flatMap((how) => {
        const tries = runs
          .flatMap((r) => r.tries)
          .filter((t) => t.place === place && t.how === how);
        if (tries.length === 0) return [];
        const won = tries.filter((t) => !t.died);
        const mid = (values: number[]): string => n0(at(values, 0.5));
        return [
          [
            ...[p, place, how, `${tries.length}`, pct(share(won.length, tries.length))],
            `${mid(tries.map((t) => t.healthBefore))} of ${mid(tries.map((t) => t.full))}`,
            mid(tries.map((t) => t.foodBefore)),
            `${mid(won.map((t) => t.lost))} / ${won.length ? Math.max(...won.map((t) => t.lost)) : '–'}`,
          ],
        ];
      }),
    );
  });
  return table(
    ['Player', 'Place', 'With', 'Tries', 'Won', 'Health', 'Food', 'Lost when won, median / most'],
    rows,
  );
}

function stageTable(all: readonly HalfRun[]): string {
  const stages = ['1', 'roof', '2', '3'];
  return table(
    [
      'Player',
      ...stages.map((s) => `Stage ${s} (min)`),
      'Orders',
      'Left: torches, food, heartwood',
    ],
    playersOf(all).map((p) => {
      const runs = all.filter((r) => r.player === p && r.completed);
      const orders = new Map<string, number>();
      for (const r of runs) {
        const order = r.stages.map((s) => s.stage).join(', ');
        orders.set(order, (orders.get(order) ?? 0) + 1);
      }
      const left = (what: 'torches' | 'food' | 'heartwood'): string =>
        n0(
          at(
            runs.map((r) => r.left[what]),
            0.5,
          ),
        );
      return [
        p,
        ...stages.map((s) =>
          n0(
            at(
              runs.flatMap((r) => {
                const hit = r.stages.find((x) => x.stage === s);
                return hit ? [minutesOf(r, hit.ms)] : [];
              }),
              0.5,
            ),
          ),
        ),
        [...orders]
          .sort((a, b) => b[1] - a[1])
          .map(([o, n]) => `${o}: ${n}`)
          .join('; '),
        `${left('torches')}, ${left('food')}, ${left('heartwood')}`,
      ];
    }),
  );
}

function startTable(all: readonly HalfRun[]): string {
  const goals = [
    ['yard', 'The Count Yard'],
    ['cleft', 'The Undercroft'],
    ['vault', 'The Lever House'],
  ] as const;
  return table(
    ['Guided part', ...playersOf(all)],
    goals.map(([goal, name]) => [
      name,
      ...playersOf(all).map((p) => {
        const starts = all
          .filter((r) => r.player === p)
          .flatMap((r) => r.starts.filter((s) => s.goal === goal));
        const part = starts.map((s) => share(s.health, s.full));
        return `${pct(at(part, 0.5))} (lowest ${pct(Math.min(...part))})`;
      }),
    ]),
  );
}

function pairTable(all: readonly HalfRun[]): string {
  const runs = all.filter((r) => r.guest);
  const below = runs.flatMap((r) => (r.guest?.darkLost ? [r.guest.darkLost] : []));
  const causes = new Map<string, number>();
  for (const d of runs.flatMap((r) => r.guest?.deaths ?? []))
    causes.set(d, (causes.get(d) ?? 0) + 1);
  const deaths = runs.map((r) => r.guest?.deaths.length ?? 0);
  return table(
    ["The guest's deaths, median / most", 'Where', 'Lost below: host', 'Lost below: guest'],
    [
      [
        `${n0(at(deaths, 0.5))} / ${n0(Math.max(...deaths))}`,
        [...causes].map(([d, n]) => `${d} (${n})`).join('; ') || '–',
        ...(['host', 'guest'] as const).map((who) => {
          const lost = below.map((b) => b[who]);
          return `${n0(at(lost, 0.5))}, at most ${n0(Math.max(...lost))}`;
        }),
      ],
    ],
  );
}

/** The whole readout. */
export function formatHalf(all: readonly HalfRun[]): string {
  const out: string[] = ['### Players', '', mainTable(all)];
  for (const r of all.filter((run) => !run.completed))
    out.push('', `Not finished: ${r.player} ${r.index}: ${r.reason}`);
  out.push('', '### Player minutes by play section, median', '', sectionTable(all));
  out.push('', '### Deaths', '', deathTable(all));
  out.push('', '### Tries', '', tryTable(all));
  out.push('', '### Health where a guided part begins (part of full, median)', '', startTable(all));
  out.push('', '### The home', '', stageTable(all));
  if (all.some((r) => r.guest)) out.push('', "### The pair's guest", '', pairTable(all));
  return out.join('\n');
}
