// Trial 1g AC7.1 to AC7.4: five test players on the real trial; the full table is `scripts/trialRun.ts`.
import { describe, expect, it } from 'vitest';
import { BAND_SEED } from '../combat/bands';
import { runRow } from '../combat/duel';
import { TRIAL_ROWS, YARD_DUELS } from '../combat/yardRows';
import { STORY3_SEED } from '../story/story3/site';
import { TRIAL_PLAYERS, type TrialPlayerId, type TrialRun, runTrial } from './trialPlayer';

/** Runs a player: a sample of the forty of the table. */
const RUNS = 4;
const memo = new Map<TrialPlayerId, TrialRun[]>();
const runsOf = (player: TrialPlayerId): TrialRun[] => {
  const known = memo.get(player);
  if (known) return known;
  const runs = Array.from({ length: RUNS }, (_, i) => runTrial(player, STORY3_SEED, i));
  memo.set(player, runs);
  return runs;
};

describe('Trial 1g: the trial by numbers', () => {
  for (const player of TRIAL_PLAYERS) {
    it(`AC7.1, AC7.4: ${player} gets through; the way back after a death is under a minute`, () => {
      for (const run of runsOf(player)) {
        expect(run.reason).toBeNull();
        expect(run.completed).toBe(true);
        expect(run.lightErrors).toBe(0);
        for (const death of run.deaths) expect(death.backS ?? 0).toBeLessThan(60);
      }
    });
  }

  it('night run 19: making room for a station digs no protected block (Story 3 H6)', () => {
    const run = runTrial('night', STORY3_SEED, 19);
    expect(run.reason).toBeNull();
    expect(run.completed).toBe(true);
  });

  it('AC7.2: the badly prepared loses first, then wins with a sword', () => {
    for (const run of runsOf('unprepared')) {
      const yard = run.tries.filter((t) => t.place === 'yard');
      expect(yard.map((t) => [t.how, t.died])).toEqual([
        ['tool', true],
        ['sword', false],
      ]);
    }
  });

  it('AC7.3: by day the dark takes 3 to 6 points from the careful player and kills nobody', () => {
    for (const run of runsOf('careful')) {
      expect(run.deaths).toEqual([]);
      const dark = run.tries.filter((t) => t.place === 'dark');
      expect(dark).toHaveLength(1);
      expect(dark[0].how).toBe('day');
      expect(dark[0].lost).toBeGreaterThanOrEqual(3);
      expect(dark[0].lost).toBeLessThanOrEqual(6);
    }
  });

  it('a run is the same each time', () => {
    const [first] = runsOf('hasty');
    expect(runTrial('hasty', STORY3_SEED, 0)).toEqual(first);
  });
});

describe('Trial 1g AC7.2: the yard after a defeat (duels)', () => {
  const deaths = (id: string): number => {
    const row = TRIAL_ROWS.find((r) => r.id === id);
    if (!row) throw new Error(`no row ${id}`);
    return runRow(row.spec, BAND_SEED, YARD_DUELS).deathPct;
  };

  it('with the meat of the shed the sword wins at least 95 of 100, without food it does not', () => {
    expect(deaths('T10')).toBeLessThanOrEqual(5);
    expect(deaths('T7')).toBeGreaterThan(5);
  });

  it('two pieces of meat make a third of the pickaxe fights a win: so the start has none', () => {
    expect(deaths('T1')).toBeGreaterThanOrEqual(95);
    expect(deaths('T2')).toBeLessThan(80);
  });
});
