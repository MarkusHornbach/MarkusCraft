// Story 3 A1: the story bot plays `kit-lock` to its end: the fight, the key, the door, from five beginnings.
import { describe, expect, it } from 'vitest';
import { Item } from '../items/items';
import { layoutOf } from '../story/baseLayout';
import { KIT_LOCK } from '../story/testStories';
import { mulberry32 } from '../util/rng';
import { StoryBot } from './story';

describe('the story bot and a lock (A1 AC1.6)', () => {
  it.each([1, 2, 3, 4, 5])(
    'seed %i: beats the camp, unlocks once and looks behind the door',
    (seed) => {
      const rng = mulberry32(seed);
      const player = new StoryBot(KIT_LOCK);
      const { bot } = player;
      // Another moment of the day and another place round the start.
      bot.pass(rng() * 60_000);
      const [sx, , sz] = layoutOf(KIT_LOCK).start;
      const turn = rng() * 2 * Math.PI;
      const [x, z] = [sx + Math.cos(turn) * 16, sz + Math.sin(turn) * 16];
      bot.walkOn((a, _y, c) => Math.hypot(a - x, c - z) < 3);
      player.play();
      expect(bot.session.progress.done).toEqual([1000, 1001]);
      expect([player.solved.campBeaten, player.solved.unlocked]).toEqual([1, 1]);
      expect(bot.count(Item.TOR_KEY)).toBe(0);
      expect(bot.world.verifyLight()).toBe(0);
    },
  );
});
