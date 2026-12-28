// Story 3, second half, B0 (AC0.5): the first half's bot reaches the morning in the full story, alone and as a pair.
import { describe, it } from 'vitest';
import { STORY_3_FULL } from '../story/story3/half2/full';
import { Keeper } from '../testing/keeper';
import { playedAsPair } from '../testing/keeperPair';

describe('AC0.5: the first half in the full story', () => {
  it.each([1, 2, 3])(
    'alone, seed %i',
    (seed) => {
      const player = new Keeper(STORY_3_FULL);
      player.playToDoor(seed);
      player.playToKey(seed);
      player.checkKey();
      player.playToMorning();
      player.checkEnd();
    },
    240_000,
  );

  it.each([1, 2, 3])('as a pair, seed %i', (seed) => playedAsPair(STORY_3_FULL, seed), 480_000);
});
