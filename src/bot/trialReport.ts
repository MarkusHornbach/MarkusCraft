// The readout of the trial's test players (Trial 1g): tables over many runs, as Markdown.
import { quantile } from '../combat/duel';
import { STORY_HUMAN_FACTOR_HIGH, STORY_HUMAN_FACTOR_LOW } from '../game/config';
import {
  TRIAL_ACTIVITIES,
  TRIAL_GAP_S,
  TRIAL_PLAYERS,
  type TrialPlayerId,
  type TrialRun,
  type TrialTry,
  mostly,
} from './trialPlayer';

/** The value at a share of the values, in any order; NaN for none. */
export function at(values: readonly number[], q: number): number {
  return quantile(
    [...values].sort((a, b) => a - b),
    q,
  );
}

const share = (part: number, all: number): number => (all === 0 ? NaN : (100 * part) / all);
const n0 = (v: number): string => (Number.isNaN(v) ? '–' : v.toFixed(0));
const n1 = (v: number): string => (Number.isNaN(v) ? '–' : v.toFixed(1));

function table(head: readonly string[], rows: readonly (readonly string[])[]): string {
  const line = (cells: readonly string[]): string => `| ${cells.join(' | ')} |`;
  return [line(head), line(head.map(() => '---')), ...rows.map(line)].join('\n');
}

/** One line of the tries' table. */
export interface TryRow {
  readonly player: TrialPlayerId;
  readonly place: TrialTry['place'];
  readonly how: TrialTry['how'];
  /** First try at the place, or a later one. */
  readonly again: boolean;
  readonly tries: number;
  readonly wonPct: number;
  readonly healthBefore: number;
  readonly foodBefore: number;
  /** Points taken, median and most, of the tries survived. */
  readonly lost: number;
  readonly lostMost: number;
}

/** The tries of all runs, by player, place, what was in the hand (or the time) and first or later. */
export function tryRows(runs: readonly TrialRun[]): TryRow[] {
  const groups = new Map<string, { row: TryRow; tries: TrialTry[] }>();
  for (const run of runs) {
    const been = new Set<string>();
    for (const t of run.tries) {
      const again = been.has(t.place);
      been.add(t.place);
      const key = [TRIAL_PLAYERS.indexOf(run.player), t.place === 'dark', again, t.how].join();
      const group = groups.get(key) ?? {
        row: { player: run.player, place: t.place, how: t.how, again } as TryRow,
        tries: [],
      };
      group.tries.push(t);
      groups.set(key, group);
    }
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([, { row, tries }]) => {
      const won = tries.filter((t) => !t.died);
      return {
        ...row,
        tries: tries.length,
        wonPct: share(won.length, tries.length),
        healthBefore: at(
          tries.map((t) => t.healthBefore),
          0.5,
        ),
        foodBefore: at(
          tries.map((t) => t.foodBefore),
          0.5,
        ),
        lost: at(
          won.map((t) => t.lost),
          0.5,
        ),
        lostMost: at(
          won.map((t) => t.lost),
          1,
        ),
      };
    });
}

/** The numbers the criteria of 1g ask for. */
export interface TrialSummary {
  /** Bot time of the runs that finished, median and 90th percentile (min). */
  readonly medianMin: number;
  readonly p90Min: number;
  readonly finished: number;
  readonly runs: number;
  readonly deaths: number;
  readonly duskPct: number;
  readonly sleptPct: number;
  /** The longest walk back after a death (s of bot time). */
  readonly backMostS: number;
}

export function summaryOf(runs: readonly TrialRun[]): TrialSummary {
  const done = runs.filter((r) => r.completed);
  const minutes = done.map((r) => r.totalMs / 60_000);
  return {
    medianMin: at(minutes, 0.5),
    p90Min: at(minutes, 0.9),
    finished: done.length,
    runs: runs.length,
    deaths: runs.reduce((n, r) => n + r.deaths.length, 0),
    duskPct: share(runs.filter((r) => r.dusk).length, runs.length),
    sleptPct: share(runs.filter((r) => r.rested > 0).length, runs.length),
    backMostS: at(
      runs.flatMap((r) => r.deaths.map((d) => d.backS ?? NaN)).filter((s) => !Number.isNaN(s)),
      1,
    ),
  };
}

/** What a run does in each minute of player time, one letter a minute. */
export function minuteStrip(run: TrialRun): string {
  const minuteMs = 60_000 / run.factor;
  let out = '';
  for (let from = 0; from < run.totalMs; from += minuteMs) {
    out += mostly(run.segments, from, Math.min(from + minuteMs, run.totalMs))[0].toUpperCase();
  }
  return out;
}

/** The whole readout. */
export function formatTrial(all: readonly TrialRun[]): string {
  const players = TRIAL_PLAYERS.filter((p) => all.some((r) => r.player === p));
  const of = (p: TrialPlayerId): TrialRun[] => all.filter((r) => r.player === p);
  const out: string[] = ['### Players', ''];
  out.push(
    table(
      [
        'Player',
        'Finished',
        'Bot time, median / p90 (min)',
        `× ${STORY_HUMAN_FACTOR_LOW} to ${STORY_HUMAN_FACTOR_HIGH} (min)`,
        'Deaths a run',
        'Dusk before the end',
        'Slept',
        'Fires fed a run',
      ],
      players.map((p) => {
        const runs = of(p);
        const s = summaryOf(runs);
        return [
          p,
          `${s.finished} of ${s.runs}`,
          `${n1(s.medianMin)} / ${n1(s.p90Min)}`,
          `${n0(s.medianMin * STORY_HUMAN_FACTOR_LOW)} to ${n0(s.medianMin * STORY_HUMAN_FACTOR_HIGH)}`,
          n1(s.deaths / s.runs),
          `${n0(s.duskPct)} %`,
          `${n0(s.sleptPct)} %`,
          n1(runs.reduce((n, r) => n + r.fed, 0) / s.runs),
        ];
      }),
    ),
  );
  const failed = all.filter((r) => !r.completed);
  for (const r of failed) out.push('', `Not finished: ${r.player} ${r.index}: ${r.reason}`);
  out.push('', '### Tries', '');
  out.push(
    table(
      [
        'Player',
        'Place',
        'With',
        'Try',
        'Tries',
        'Won',
        'Health before',
        'Food before',
        'Lost when won, median / most',
      ],
      tryRows(all).map((r) => [
        r.player,
        r.place,
        r.how,
        r.again ? 'later' : 'first',
        n0(r.tries),
        `${n0(r.wonPct)} %`,
        n0(r.healthBefore),
        n0(r.foodBefore),
        `${n0(r.lost)} / ${n0(r.lostMost)}`,
      ]),
    ),
  );
  out.push('', '### What the time goes to (percent of bot time)', '');
  out.push(
    table(
      ['Player', ...TRIAL_ACTIVITIES, 'Minutes of the median run (player time)'],
      players.map((p) => {
        const runs = of(p);
        const total = runs.reduce((n, r) => n + r.totalMs, 0);
        const parts = TRIAL_ACTIVITIES.map((a) =>
          runs
            .flatMap((r) => r.segments)
            .filter((s) => s.mode === a)
            .reduce((n, s) => n + s.toMs - s.fromMs, 0),
        );
        const byTime = [...runs].sort((a, b) => a.totalMs - b.totalMs);
        const middle = byTime[Math.floor(byTime.length / 2)];
        return [p, ...parts.map((ms) => n0(share(ms, total))), `\`${minuteStrip(middle)}\``];
      }),
    ),
  );
  out.push('', `### Stretches over ${TRIAL_GAP_S} s of player time without anything new`, '');
  out.push(
    table(
      ['Player', 'A run', 'Longest (s)', 'Mostly'],
      players.map((p) => {
        const runs = of(p);
        const gaps = runs.flatMap((r) =>
          r.gaps.map((g) => ({ mode: g.mode, s: (g.ms * r.factor) / 1000 })),
        );
        const modes = TRIAL_ACTIVITIES.map(
          (a) => [a, gaps.filter((g) => g.mode === a).length] as const,
        )
          .filter(([, n]) => n > 0)
          .sort((a, b) => b[1] - a[1])
          .map(([a, n]) => `${a} ${n}`);
        return [
          p,
          n1(gaps.length / runs.length),
          n0(
            at(
              gaps.map((g) => g.s),
              1,
            ),
          ),
          modes.join(', ') || '–',
        ];
      }),
    ),
  );
  out.push('', '### After a death', '');
  out.push(
    table(
      [
        'Died in',
        'Deaths',
        'Woke with, median',
        'Walk back, median / most (s)',
        'Until the next try, median / p90 (s)',
      ],
      (['yard', 'dark', 'elsewhere'] as const).flatMap((place) => {
        const deaths = all.flatMap((r) => r.deaths).filter((d) => d.place === place);
        if (deaths.length === 0) return [];
        const back = deaths.flatMap((d) => (d.backS === null ? [] : [d.backS]));
        const again = deaths.flatMap((d) => (d.againS === null ? [] : [d.againS]));
        return [
          [
            place === 'elsewhere'
              ? `elsewhere (${[...new Set(deaths.map((d) => d.cause))].join(', ')})`
              : place,
            n0(deaths.length),
            n0(
              at(
                deaths.map((d) => d.wokeWith),
                0.5,
              ),
            ),
            `${n0(at(back, 0.5))} / ${n0(at(back, 1))}`,
            `${n0(at(again, 0.5))} / ${n0(at(again, 0.9))}`,
          ],
        ];
      }),
    ),
  );
  return out.join('\n');
}
