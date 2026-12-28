// Story 3 H11 AC11.5: the story bot plays the whole first half, from the shore to the morning after the night at home.
import { describe, it } from 'vitest';
import { MIDNIGHT } from '../story/midnight';
import { STORY_3 } from '../story/story3/story3';
import { Keeper } from '../testing/keeper';
import { playedAsPair } from '../testing/keeperPair';

describe('AC11.5: the whole first half', () => {
  it.each([1, 2, 3, 4, 5])(
    'alone, seed %i',
    (seed) => {
      // Seed 5 with `MIDNIGHT_ON` off.
      const midnight = seed !== 5;
      const player = new Keeper(STORY_3, undefined, { ...MIDNIGHT, on: midnight });
      player.playToDoor(seed);
      player.playToKey(seed);
      player.checkKey();
      player.playToMorning();
      player.checkEnd(midnight);
    },
    240_000,
  );

  it.each([2, 3])(
    'for two, seed %i: both sleep, and both have the points of every task',
    (seed) => playedAsPair(STORY_3, seed),
    480_000,
  );
});
