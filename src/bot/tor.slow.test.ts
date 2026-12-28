// Story 3 B4b: one run of each test player from the cold bowl to the fire room, and a pair; the many are `scripts/storyRun.ts --from morning`.
import { describe, expect, it } from 'vitest';
import { STORY_3_FULL } from '../story/story3/half2/full';
import { runPair } from '../testing/halfPair';
import { HALF_PLAYERS, type HalfRun, runHalf } from './halfPlayer';
import { runTor } from './torPlayer';
import { torDeaths } from './torReport';

const SEED = 1346;

function arrives(run: HalfRun): void {
  expect(run.reason).toBeNull();
  expect(run.completed).toBe(true);
  expect(torDeaths(run).length).toBeLessThanOrEqual(6);
  const { morning, sword, door } = run.tor ?? {};
  expect(morning && sword && door && morning.ms < sword.ms && sword.ms < door.ms).toBe(true);
  // The stores lie at home, a torch and a piece of heartwood came along, the key turned: level 7.
  expect(door?.foodAtHome).toBeGreaterThanOrEqual(6);
  expect(Math.min(door?.torches ?? 0, door?.heartwood ?? 0)).toBeGreaterThan(0);
  expect(door?.full).toBe(32);
  expect(run.level).toBe(7);
  expect(run.lightErrors).toBe(0);
}

describe('from the first morning to the fire room (AC4b.1)', () => {
  it.each(HALF_PLAYERS)(
    '%s arrives, from its own first half',
    (player) => arrives(runTor(player, SEED, 0)),
    240_000,
  );

  it('a careful host and a hasty guest arrive together', async () => {
    const run = await runPair(SEED, 0, 'fire-room', STORY_3_FULL);
    arrives(run);
    // Not the host alone.
    expect(run.guest?.door?.health).toBeGreaterThan(0);
  }, 240_000);

  it('plays the first half as if nothing came after it', () => {
    const first = runHalf('hasty', SEED, 1, undefined, STORY_3_FULL);
    const all = runTor('hasty', SEED, 1, 'wheel');
    expect(first.completed).toBe(true);
    expect(all.tor?.morning?.ms).toBe(first.totalMs);
    expect(all.deaths.filter((d) => d.section < 10)).toEqual(first.deaths);
  }, 240_000);
});
