// Story 3 H12: a few runs of each test player through the first half; the many are `scripts/storyRun.ts`.
import { describe, expect, it } from 'vitest';
import { runPair } from '../testing/halfPair';
import { HALF_PLAYERS, type HalfRun, runHalf } from './halfPlayer';
import { minutesOf, openShare } from './halfReport';

const SEED = 1346;

function plays(run: HalfRun): void {
  expect(run.reason).toBeNull();
  expect(run.completed).toBe(true);
  expect(run.stages.map((s) => s.stage)).toContain('3');
  expect(run.deaths.length).toBeLessThanOrEqual(12);
  expect(run.night?.health).not.toBeNull();
  expect(openShare(run)).toBeGreaterThan(25);
  expect(minutesOf(run, run.totalMs)).toBeGreaterThan(25);
  expect(run.lightErrors).toBe(0);
}

describe('AC12.1: the test players of the first half', () => {
  it.each(HALF_PLAYERS.flatMap((p) => [0, 1].map((i) => [p, i] as const)))(
    '%s, run %i, reaches the morning',
    (player, index) => plays(runHalf(player, SEED, index)),
    240_000,
  );

  it('a careful host and a hasty guest reach it together', async () => {
    const run = await runPair(SEED, 1);
    plays(run);
    expect(run.guest).toBeDefined();
  }, 240_000);
});
