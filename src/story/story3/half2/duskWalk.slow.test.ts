// Story 3, second half, B5b: played. From the rest room and the last cup through the Dusk Door into the Bar Room, by day and by night, alone and as two (AC5b.5).
import { describe, expect, it } from 'vitest';
import { isDay } from '../../../enemies/safeLight';
import {
  type DoorTime,
  type HallRows,
  type QuietHallWalker,
  playHall,
  playHallPair,
} from '../../../testing/quietHallRun';
import { landMarker } from '../../../testing/landSite';
import { TASK_2 } from './book';
import { EYE_SHUT } from './duskDoor';
import { BAR_SEEN } from './voicesDoor';

const BOTH: readonly HallRows[] = [
  ['middle', 'middle'],
  ['aisle', 'aisle'],
];
const TIMES: readonly DoorTime[] = ['day', 'night'];

function checkEnd({ bot, lowest }: QuietHallWalker, when: DoorTime): void {
  const { session } = bot;
  expect(session.progress.done).toContain(TASK_2.door);
  expect(session.record.xp).toBe(560);
  expect(isDay(bot.timeOfDay)).toBe(when === 'day');
  // By night no light falls through the shaft that a slide could shut out.
  expect(session.flags.has(EYE_SHUT)).toBe(when === 'day');
  expect(lowest).toBeGreaterThan(0);
  expect(bot.world.verifyLight()).toBe(0);
}

describe('through the Dusk Door into the Bar Room (AC5b.5)', () => {
  it.each(TIMES.flatMap((when) => [1, 2, 3, 4, 5].map((seed) => [when, seed] as const)))(
    'by %s, beginning %i: 560 points',
    (when, seed) => {
      const walker = playHall(seed, BOTH[seed % 2]);
      walker.toBarRoom(when);
      checkEnd(walker, when);
    },
    60_000,
  );

  it.each([1, 2, 3])(
    'as two, beginning %i: both stand in the Bar Room with the task done',
    async (seed) => {
      const when = TIMES[seed % 2];
      const { runner, guest, guestAt } = await playHallPair(seed, BOTH[seed % 2], when);
      checkEnd(runner, when);
      const { client } = guest;
      expect([guest.ends, guest.deaths]).toEqual([[], []]);
      expect(client.record.xp).toBe(560);
      expect(client.flags.has(BAR_SEEN)).toBe(true);
      // Not the host alone: the guest stands in the room itself.
      const { from, to } = landMarker('bar-room.room', runner.story);
      const { x, y, z } = guestAt ?? expect.fail('no guest in the room');
      expect([x, y, z].map(Math.floor).every((v, k) => v >= from[k] && v <= to[k])).toBe(true);
    },
    60_000,
  );
});
