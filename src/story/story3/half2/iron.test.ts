// Story 3, second half, B2 (AC2.2, AC2.5): chapter 8 through the gallery, alone and as two; its points.
import { describe, expect, it } from 'vitest';
import { Item } from '../../../items/items';
import { levelOf } from '../../../progress/progress';
import { POINTS_WITH_SWORD, playIron, playIronPair } from '../../../testing/ironRun';
import { STORY_3_FULL } from './full';
import { storyTables } from '../../story';
import { TASK_2 } from './book';
import { HALF2 } from './values';

const TABLES = storyTables(STORY_3_FULL);

describe('through the Long Gallery (AC2.2)', () => {
  it.each([1, 2, 3, 4, 5])('beginning %i: in, the sword, out again', (seed) => {
    const { bot, points } = playIron(seed, 'gallery');
    expect(bot.session.progress.done).toContain(TASK_2.sword);
    expect(bot.count(Item.IRON_SWORD)).toBe(1);
    expect(bot.health.died).toBeNull();
    // The dark was there: each run of the row, on the way in at the least.
    const { runs, steps } = HALF2.gallery.row;
    expect(bot.darkRuns.steps.filter((n) => n >= steps - 2).length).toBeGreaterThanOrEqual(runs);
    expect(bot.health.lowest).toBeLessThan(bot.fullHealth);
    expect(bot.world.verifyLight()).toBe(0);
    // AC2.5: nothing optional was done, and the sword's task brings level 6.
    // The first ingot and the first sword are five points each.
    expect(points).toEqual([340, 350, POINTS_WITH_SWORD]);
    expect(points.map((xp) => levelOf(xp, TABLES))).toEqual([5, 5, 6]);
  });

  it.each([1, 2, 3])(
    'two in a room, beginning %i: both cross it, one world, one task',
    async (seed) => {
      const { runner, rig, guest, guestBites } = await playIronPair(seed);
      const { bot } = runner;
      expect(rig.host.progress.done).toContain(TASK_2.sword);
      expect(guest.client.progress.done).toContain(TASK_2.sword);
      expect([guest.deaths, bot.health.died]).toEqual([[], null]);
      // The dark is there for the second too: it comes behind, is bitten, and eats.
      expect(guestBites).toBeGreaterThanOrEqual(3);
      expect(guest.answers.some((a) => a.action.kind === 'eat')).toBe(true);
      for (const answers of [guest.answers, rig.hostAnswers])
        expect(answers.filter((a) => !a.result.ok)).toEqual([]);
      expect(rig.guestHash(guest)).toBe(rig.hostHash());
      expect(bot.world.verifyLight()).toBe(0);
    },
  );
});
