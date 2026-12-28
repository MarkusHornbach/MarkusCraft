// Story 3 B7: two runs of each test player from the cold bowl to an ending, by either lever; the many are `scripts/storyRun.ts --from morning`.
import { describe, expect, it } from 'vitest';
import { STORY_3_FULL } from '../story/story3/half2/full';
import { runPair } from '../testing/halfPair';
import { runEnd } from './endPlayer';
import { hasEnded } from './endReport';
import { HALF_PLAYERS } from './halfPlayer';
import { torDeaths } from './torReport';

const SEED = 1346;

describe('from the first morning to an ending (AC7.1)', () => {
  it.each(HALF_PLAYERS.flatMap((p) => [0, 1].map((i) => [p, i] as const)))(
    '%s, run %i',
    (player, index) => {
      const run = runEnd(player, SEED, index);
      expect(run.reason).toBeNull();
      expect(hasEnded(run)).toBe(true);
      expect(run.end?.side).toBe(index === 0 ? 'right' : 'left');
      expect(torDeaths(run).length).toBeLessThanOrEqual(6);
      // Both halves of the Hall on its own feet.
      const through = run.end?.rows.filter((r) => !r.died).map((r) => r.part);
      expect(through).toEqual(expect.arrayContaining([1, 2]));
      expect(run.lightErrors).toBe(0);
    },
    240_000,
  );

  it.each([
    [0, 'right'],
    [1, 'left'],
  ])(
    'a careful host and a hasty guest, run %i: the %s ending on both screens',
    async (i, side) => {
      const run = await runPair(SEED, i, 'after', STORY_3_FULL);
      expect(run.reason).toBeNull();
      expect(hasEnded(run)).toBe(true);
      expect(run.guest?.end).toBe(side);
      // Not the host alone.
      expect(run.guest?.bar?.health).toBeGreaterThan(0);
    },
    240_000,
  );
});
