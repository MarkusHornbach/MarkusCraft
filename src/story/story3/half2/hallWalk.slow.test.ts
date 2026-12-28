// Story 3, second half, B5a: played. From the fire room to the last cup by either row, alone and as two (AC5a.7), and with other rows and packs (AC5a.8).
import { describe, expect, it } from 'vitest';
import { OTHER_HALLS } from '../../../testing/hallSite';
import {
  type HallRows,
  type QuietHallWalker,
  playHall,
  playHallPair,
} from '../../../testing/quietHallRun';
import { Block } from '../../../world/blocks';
import { TASK_2 } from './book';
import { hallCups } from './hall';
import { HALF2, type Half2Values } from './values';
import { HALL_CROSSED } from './voicesHall';

const BOTH: readonly HallRows[] = [
  ['middle', 'middle'],
  ['aisle', 'aisle'],
];

const burning = (walker: QuietHallWalker, values: Half2Values, part: 1 | 2): string[] =>
  hallCups(values, part).filter((cup) => walker.bot.block(walker.at(cup)) === Block.TORCH);

function checkEnd(walker: QuietHallWalker, values: Half2Values = HALF2): void {
  const { bot } = walker;
  const { session } = bot;
  expect(session.flags.has(HALL_CROSSED)).toBe(true);
  expect(session.progress.done).toContain(TASK_2.hall);
  expect(session.record.xp).toBe(520);
  expect(walker.lowest).toBeGreaterThan(0);
  expect(burning(walker, values, 2)).toEqual(['hall-2.cup-last']);
  expect(bot.world.verifyLight()).toBe(0);
}

describe('from the fire room to the last cup (AC5a.7)', () => {
  it.each([1, 2, 3, 4, 5].flatMap((seed) => BOTH.map((rows) => [seed, rows] as const)))(
    'beginning %i by the %s rows: 520 points',
    (seed, rows) => {
      const walker = playHall(seed, rows);
      checkEnd(walker);
      expect(burning(walker, HALF2, 1).length).toBeGreaterThan(0);
    },
    60_000,
  );

  it.each([1, 2, 3])(
    'as two, beginning %i: both stand at the last cup with the task done',
    async (seed) => {
      const { runner, guest, guestBites } = await playHallPair(seed, BOTH[seed % 2]);
      checkEnd(runner);
      const { client } = guest;
      expect([guest.ends, guest.deaths]).toEqual([[], []]);
      expect(guestBites).toBeGreaterThan(0);
      expect(client.record.xp).toBe(520);
      expect(client.flags.has(HALL_CROSSED)).toBe(true);
    },
    60_000,
  );
});

const PLAYED: readonly (readonly [string, Half2Values])[] = [
  ['rows 2 × 7 and 3 × 4', OTHER_HALLS['2 × 7 and 3 × 4']],
  ['the first half lit', OTHER_HALLS['one half lit']],
  ['four in a pack', { ...HALF2, packs: { ...HALF2.packs, hallRow: 4 } }],
];

describe('with other values (AC5a.8)', () => {
  it.each(PLAYED.flatMap(([name, values]) => BOTH.map((rows) => [name, rows, values] as const)))(
    '%s, by the %s rows',
    (_name, rows, values) => checkEnd(playHall(1, rows, values), values),
    60_000,
  );
});
