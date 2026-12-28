// Story 3, second half, B6a: played. From the Bar Room by the right lever through the chamber up to the slate on the crown, alone and as two; the book's ending comes once (AC6a.1).
import { describe, expect, it } from 'vitest';
import { Block } from '../../../world/blocks';
import { countItems } from '../../../items/inventory';
import { guideAfter } from '../../../progress/guide';
import {
  BOOK_XP,
  type OpenWalker,
  barRecord,
  playOpen,
  playOpenPair,
} from '../../../testing/openRun';
import { landMarker } from '../../../testing/landSite';
import { storyTables } from '../../story';
import { CHAPTER_2, TASK_2 } from './book';
import { STORY_3_FULL } from './full';
import { END_OPEN } from './voicesEnd';

const tables = storyTables(STORY_3_FULL);

function checkEnd({ bot, lowest }: OpenWalker): void {
  const { session } = bot;
  expect(session.flags.has(END_OPEN)).toBe(true);
  // Beside the slate, which it has read: a refused reading ends the run.
  const [x, y, z] = landMarker('tor-crown.slate', STORY_3_FULL).from;
  expect(bot.cell[1]).toBe(y);
  expect(Math.hypot(bot.cell[0] - x, bot.cell[2] - z)).toBeLessThan(5);
  expect(session.progress.done).toContain(TASK_2.decide);
  expect(session.record.xp).toBe(BOOK_XP);
  expect(countItems(session.record.slots, Block.EMBERGLASS)).toBeGreaterThanOrEqual(8);
  // The last chapter closes once, and the page after it is the ending.
  const closed = bot.timeline.filter((e) => e.kind === 'chapterDone');
  expect(closed).toHaveLength(1);
  const last = { kind: 'chapterDone', chapter: CHAPTER_2.levers } as const;
  expect(guideAfter([last], session.progress, tables)).toEqual({ kind: 'ending' });
  // Nothing hurts on the way, and nobody falls.
  expect(lowest).toBe(barRecord().health);
  expect(bot.world.verifyLight()).toBe(0);
}

describe('by the right lever to the crown (AC6a.1)', () => {
  it.each([1, 2, 3, 4, 5])(
    'beginning %i',
    (seed) => {
      checkEnd(playOpen(seed));
    },
    60_000,
  );

  it.each([1, 2, 3])(
    'as two, beginning %i',
    async (seed) => {
      const { runner, rig, guest } = await playOpenPair(seed);
      checkEnd(runner);
      expect([guest.ends, guest.deaths]).toEqual([[], []]);
      expect(guest.client.flags.has(END_OPEN)).toBe(true);
      const page = guest.signs.at(-1)?.view;
      expect([page?.id, page?.newest]).toEqual(['crown-slate', undefined]);
      const pages = guest.outcomes.filter((o) => o.kind === 'chapterDone');
      expect(pages.map((o) => o.chapter)).toEqual([CHAPTER_2.levers]);
      expect(guideAfter(pages, guest.client.progress, tables)).toEqual({ kind: 'ending' });
      expect(rig.host.creatures?.side.world.verifyLight() ?? 0).toBe(0);
    },
    60_000,
  );
});
