// Story 3, second half, B6b: played. From the Bar Room by the left lever up the stair and home on foot along the burning posts, alone and as two (AC6b.1).
import { describe, expect, it } from 'vitest';
import { guideAfter } from '../../../progress/guide';
import { BOOK_XP, barRecord } from '../../../testing/openRun';
import { type SealedWalker, playSealed, playSealedPair } from '../../../testing/sealedRun';
import { landMarker } from '../../../testing/landSite';
import { storyTables } from '../../story';
import { CHAPTER_2 } from './book';
import { STORY_3_FULL } from './full';
import { END_SEALED } from './voicesEnd';

const tables = storyTables(STORY_3_FULL);
const FIRE = landMarker('shore.fire', STORY_3_FULL).from;

function checkEnd(walker: SealedWalker): void {
  const { bot, lowest, murklings, decided } = walker;
  const { session } = bot;
  expect(session.flags.has(END_SEALED)).toBe(true);
  expect(decided).toBe(true);
  expect(session.record.xp).toBe(BOOK_XP);
  // The last chapter closes once, and the page after it is the ending.
  expect(bot.timeline.filter((e) => e.kind === 'chapterDone')).toHaveLength(1);
  const last = { kind: 'chapterDone', chapter: CHAPTER_2.levers } as const;
  expect(guideAfter([last], session.progress, tables)).toEqual({ kind: 'ending' });
  // At the bowl at home, which took it in and offers no journey.
  expect(Math.hypot(bot.cell[0] - FIRE[0], bot.cell[2] - FIRE[2])).toBeLessThan(12);
  expect(session.record.respawn).toEqual(FIRE);
  expect(session.fireRoad()?.state).toBe('ended');
  expect(murklings).toBe(0);
  // Nothing hurts on the way, and nobody falls.
  expect(lowest).toBeGreaterThanOrEqual(barRecord().health);
  expect(bot.world.verifyLight()).toBe(0);
}

describe('by the left lever home on foot (AC6b.1)', () => {
  it.each([1, 2, 3, 4, 5])(
    'beginning %i',
    (seed) => {
      checkEnd(playSealed(seed));
    },
    60_000,
  );

  it.each([1, 2, 3])(
    'as two, beginning %i',
    async (seed) => {
      const { runner, rig, guest } = await playSealedPair(seed);
      checkEnd(runner);
      expect([guest.ends, guest.deaths]).toEqual([[], []]);
      expect(guest.client.flags.has(END_SEALED)).toBe(true);
      expect(guest.client.record.respawn).toEqual(FIRE);
      expect(guest.client.record.health).toBeGreaterThanOrEqual(barRecord().health);
      const pages = guest.outcomes.filter((o) => o.kind === 'chapterDone');
      expect(pages.map((o) => o.chapter)).toEqual([CHAPTER_2.levers]);
      expect(rig.host.creatures?.side.world.verifyLight() ?? 0).toBe(0);
    },
    60_000,
  );
});
