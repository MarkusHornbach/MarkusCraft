// Story 3 A2: the story bot plays `kit-dusk` to its end, by day and by night: the flame from cup to cup, the dark run, the door.
import { describe, expect, it } from 'vitest';
import { DAY, NIGHT, duskCell } from '../testing/duskSite';
import { KIT_DUSK } from '../story/testStories';
import { mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';
import { StoryBot } from './story';

describe('the story bot and the door in the dark (A2 AC2.7)', () => {
  const runs = [1, 2, 3, 4, 5].flatMap((seed) => [
    [seed, 'day', DAY] as const,
    [seed, 'night', NIGHT] as const,
  ]);
  it.each(runs)('seed %i, by %s: lights the last cup and passes the door', (seed, _, time) => {
    const rng = mulberry32(seed);
    // Another moment around noon or midnight.
    const player = new StoryBot({ ...KIT_DUSK, time: time - 0.1 + rng() * 0.15 });
    const { bot } = player;
    // And another place round the start, before the hall.
    const [sx, , sz] = duskCell('start');
    const [x, z] = [sx - 4 - rng() * 12, sz + (rng() - 0.5) * 16];
    bot.walkOn((a, _y, c) => Math.hypot(a - x, c - z) < 3);
    player.play();
    expect(bot.session.progress.done).toEqual([1000, 1001, 1002]);
    expect(player.solved.lightAt).toBe(1);
    // By day the slide has to be shut; by night nobody needs it.
    const slide = bot.block([...duskCell('slide')]);
    expect(slide).toBe(time === DAY ? Block.WARDSTONE_BRICKS : Block.AIR);
    expect(bot.block([...duskCell('door')])).toBe(Block.AIR);
    expect(bot.health.died).toBeNull();
    expect(bot.world.verifyLight()).toBe(0);
  });
});
