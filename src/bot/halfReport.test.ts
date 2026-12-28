import { describe, expect, it } from 'vitest';
import type { HalfRun } from './halfPlayer';
import { causeOf, formatHalf, halfSummary, openShare, sectionMinutes } from './halfReport';

const death = (over: Partial<HalfRun['deaths'][number]> = {}): HalfRun['deaths'][number] => ({
  place: 'yard',
  cause: 'creature',
  at: [0, 0, 0],
  wokeWith: 10,
  backS: null,
  againS: null,
  goal: 'yard',
  section: 4,
  night: false,
  home: true,
  hunted: false,
  ...over,
});

const run = (over: Partial<HalfRun> = {}): HalfRun => ({
  player: 'careful',
  index: 0,
  completed: true,
  reason: null,
  totalMs: 60_000 * 50,
  factor: 2,
  segments: [],
  sections: [
    { section: 2, ms: 60_000 * 20 },
    { section: 4, ms: 60_000 * 20 },
    { section: 8, ms: 60_000 * 10 },
  ],
  tries: [],
  deaths: [],
  starts: [],
  stages: [{ stage: '1', ms: 60_000 }],
  slept: 0,
  hunts: 0,
  stumbles: 0,
  left: { torches: 1, food: 2, heartwood: 3 },
  night: { health: 28, lost: 3, died: false, ms: 1, torches: 9, refusals: 0, logless: false },
  level: 5,
  lightErrors: 0,
  ...over,
});

describe('the readout of the first half (Story 3 H12)', () => {
  it("counts bot time as the run's player time; half open counts half", () => {
    expect(sectionMinutes(run(), 2)).toBe(40);
    expect(openShare(run())).toBe(50);
    expect(halfSummary([run()]).minutes).toBe(100);
  });

  it('names causes, their largest share, and hunts only after home stage 1', () => {
    const deaths = [
      death(),
      death({ hunted: true }),
      death({ place: 'dark', goal: 'cleft', night: true, home: false, hunted: true }),
      death({ place: 'elsewhere', goal: 'night' }),
    ];
    expect(deaths.map(causeOf)).toEqual([
      "the yard's stumps",
      "the yard's stumps",
      'the Undercroft by night',
      'Murklings at home',
    ]);
    // Named by where it happened, not by what it was up to.
    const way = { place: 'elsewhere', goal: 'door', night: true } as const;
    expect(causeOf(death({ ...way, at: [166, 35, 79] }))).toBe('the Undercroft by night');
    expect(causeOf(death({ ...way, goal: 'vault', at: [-166, 62, 130] }))).toBe('the Thorn Heart');
    const s = halfSummary([run({ deaths })]);
    expect([s.worstCausePct, Math.round(s.huntedPct)]).toEqual([50, 33]);
  });

  it('prints every player and names a run that did not end', () => {
    const lost = run({ player: 'hasty', completed: false, reason: 'gives up' });
    const pair = run({
      player: 'pair',
      guest: { deaths: [], darkLost: { host: 0, guest: 6 }, door: null },
    });
    const text = formatHalf([run(), lost, pair]);
    expect(text).toContain('Not finished: hasty 0: gives up');
    expect(text).toContain("The pair's guest");
    expect(text).toContain('| careful | 1 of 1 |');
  });
});
