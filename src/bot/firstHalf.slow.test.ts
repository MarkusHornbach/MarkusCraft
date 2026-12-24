// Story 3 H11 AC11.5: the story bot plays the whole first half, from the shore to the morning after the night at home.
import { describe, expect, it } from 'vitest';
import { MIDNIGHT } from '../story/midnight';
import { STORY_3 } from '../story/story3/story3';
import { Keeper } from '../testing/keeper';
import { landMarker } from '../testing/landSite';
import { hostingBot } from '../testing/roomBot';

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
    async (seed) => {
      const { runner, rig } = await hostingBot(
        STORY_3,
        { hostCenter: [-1, 0] },
        (story, room) => new Keeper(story, room),
      );
      const { bot } = runner;
      const g = rig.guest();
      expect(await rig.join(g, 2000)).toBeNull();
      bot.clockMs = rig.net.nowMs;
      const [x, y, z] = landMarker('shore.fire').from;
      g.client.setPose({ x: x + 0.5, y, z: z + 3.5, yaw: 0, pitch: 0 }, rig.net.nowMs, true);
      await rig.run(500);
      bot.clockMs = rig.net.nowMs;
      runner.playToDoor(seed);
      runner.playToKey(seed);
      runner.checkKey();
      runner.playToMorning(() => g.client.submit({ kind: 'rest', x, y, z }));
      await rig.run(1000);
      runner.checkEnd();
      expect(g.ends).toEqual([]);
      expect(g.progress.done).toEqual(rig.host.progress.done);
      expect([...g.client.flags].sort()).toEqual([...rig.host.flags].sort());
      expect(rig.guestHash(g)).toBe(rig.hostHash());
      expect(g.client.record.xp).toBeGreaterThanOrEqual(250);
    },
    480_000,
  );
});
