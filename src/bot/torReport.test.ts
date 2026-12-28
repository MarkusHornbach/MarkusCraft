import { describe, expect, it } from 'vitest';
import type { HalfDeath, HalfRun, TorState } from './halfPlayer';
import { formatTor, mealsOf, poorestOf, torCauseOf, torDeaths, torStarts } from './torReport';

const state = (over: Partial<TorState> = {}): TorState => ({
  ...{ ms: 0, health: 32, full: 32, food: 0, foodHeals: 0, heartwood: 2 },
  ...{ torches: 10, foodAtHome: 6, ...over },
});
const death = (over: Partial<HalfDeath> = {}): HalfDeath => ({
  ...{ place: 'elsewhere', cause: 'creature', at: [0, 0, 0], wokeWith: 15, backS: null },
  ...{ againS: null, goal: 'gate', section: 12, night: false, home: true, hunted: false, ...over },
});
const run = (index: number, door: TorState, deaths: HalfDeath[] = []): HalfRun => ({
  ...{ player: 'careful', index, completed: true, reason: null, totalMs: 0, factor: 2 },
  ...{ segments: [], tries: [], starts: [], stages: [], slept: 0, hunts: 0, stumbles: 0 },
  sections: [{ section: 10, ms: 60_000 * 5 }],
  deaths,
  left: { torches: 0, food: 0, heartwood: 0 },
  ...{ night: null, level: 7, lightErrors: 0 },
  tor: { morning: state(), sword: null, way: 'gallery', door },
});

describe('the readout up to the fire room (Story 3 B4b)', () => {
  it('counts raw meat as part of a cooked piece, and finds the poorest quarter by health and food', () => {
    // Three raw pieces heal as much as one cooked.
    expect(mealsOf(state({ food: 3, foodHeals: 6 }))).toBe(1);
    const states = [30, 10, 32, 20, 32, 32, 32, 32].map((health) => state({ health }));
    expect(poorestOf(states).map((s) => s.health)).toEqual([10, 20]);
    const [starts] = torStarts(states.map((s, i) => run(i, s)));
    expect([starts.runs, starts.median.health, starts.poorest.health]).toEqual([8, 32, 10]);
  });

  it('counts the deaths after the first morning only, and names them by the place', () => {
    const early = death({ section: 5, goal: 'cleft' });
    const court = death({ at: [276, 49, -31] });
    expect(torDeaths(run(0, state(), [early, court]))).toEqual([court]);
    expect(torCauseOf(court)).toBe('the Gate Court');
    expect(torCauseOf(death({ at: [148, 21, -60] }))).toBe('the Long Gallery');
    expect(torCauseOf(death({ cause: 'fall' }))).toBe('fall');
  });

  it('prints the table, the poorest quarter and the starts, and names a run that did not arrive', () => {
    const lost: HalfRun = {
      ...run(1, state()),
      ...{ completed: false, reason: 'gives up' },
      tor: { morning: state(), sword: null, way: null, door: null },
    };
    const text = formatTor([run(0, state({ food: 2, foodHeals: 12 })), lost]);
    expect(text).toContain('| careful | 1 of 2 |');
    expect(text).toContain('careful, poorest quarter');
    expect(text).toContain('Not there: careful 1: gives up');
    expect(text).toContain('"median":{"health":32,"food":2,"heartwood":2,"torches":10}');
  });
});
