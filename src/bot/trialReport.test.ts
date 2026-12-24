// The readout of the trial's test players (Trial 1g): its tables from made-up runs.
import { describe, expect, it } from 'vitest';
import { type Try, mostly } from './habitPlayer';
import type { TrialRun } from './trialPlayer';
import { at, formatTrial, minuteStrip, summaryOf, tryRows } from './trialReport';

const yard = (died: boolean, lost: number): Try => ({
  place: 'yard',
  how: 'tool',
  healthBefore: 22,
  full: 22,
  foodBefore: 0,
  healthAfter: died ? 0 : 22 - lost,
  lost,
  eaten: 0,
  died,
  ms: 10_000,
});

const run = (over: Partial<TrialRun>): TrialRun => ({
  player: 'careful',
  index: 0,
  completed: true,
  reason: null,
  totalMs: 120_000,
  factor: 2,
  segments: [
    { mode: 'read', fromMs: 0, toMs: 40_000 },
    { mode: 'gather', fromMs: 40_000, toMs: 120_000 },
  ],
  tries: [],
  deaths: [],
  dusk: false,
  rested: 0,
  fed: 0,
  gaps: [],
  doorMs: null,
  lightErrors: 0,
  ...over,
});

describe('Trial 1g: the readout', () => {
  it('names what takes most of a stretch', () => {
    const { segments } = run({});
    expect(mostly(segments, 0, 60_000)).toBe('read');
    expect(mostly(segments, 30_000, 90_000)).toBe('gather');
    // Four minutes of a person whose time is twice the bot's.
    expect(minuteStrip(run({}))).toBe('RGGG');
  });

  it('sorts before it takes a quantile, and has none of nothing', () => {
    expect(at([9, 1, 5], 0.5)).toBe(5);
    expect(at([], 0.5)).toBeNaN();
  });

  it('keeps first and later tries apart and takes losses from the won ones', () => {
    const rows = tryRows([
      run({ tries: [yard(true, 22), yard(false, 6)] }),
      run({ index: 1, tries: [yard(false, 4)] }),
    ]);
    expect(rows.map((r) => [r.again, r.tries, r.wonPct, r.lost])).toEqual([
      [false, 2, 50, 4],
      [true, 1, 100, 6],
    ]);
  });

  it('sums up time from finished runs only and names why the others stopped', () => {
    const runs = [
      run({}),
      run({
        index: 1,
        completed: false,
        reason: 'gives up',
        totalMs: 9e6,
        deaths: [
          { place: 'dark', cause: 'creature', at: [0, 0, 0], wokeWith: 12, backS: 30, againS: 50 },
        ],
      }),
    ];
    expect(summaryOf(runs)).toMatchObject({ medianMin: 2, finished: 1, runs: 2, backMostS: 30 });
    const text = formatTrial(runs);
    expect(text).toContain('Not finished: careful 1: gives up');
    expect(text).toContain('| dark | 1 | 12 | 30 / 30 | 50 / 50 |');
  });
});
