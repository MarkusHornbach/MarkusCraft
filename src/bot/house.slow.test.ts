// Story 3 H9 AC9.7: the story bot from the bunkhouse to the open inner door, alone and for two, and with the house first.
import { describe, expect, it } from 'vitest';
import { ROOF_FIRST } from '../story/story3/keeperHouse';
import { STORY_3 } from '../story/story3/story3';
import { Keeper, POINTS_AT_DOOR, houseFirst } from '../testing/keeper';
import { landMarker } from '../testing/landSite';
import { hostingBot } from '../testing/roomBot';

describe('AC9.7: from the bunkhouse to the open inner door', () => {
  it.each(Array.from({ length: 10 }, (_, i) => i + 1))(
    'alone, seed %i',
    (seed) => {
      const player = new Keeper(STORY_3);
      player.playToDoor(seed);
      player.check();
      expect(player.bot.session.flags.has(ROOF_FIRST)).toBe(houseFirst(seed));
      // H10 begins its own seeds with this (`key.slow.test.ts`); one goes the whole way here.
      expect(player.bot.session.record.xp).toBeGreaterThanOrEqual(POINTS_AT_DOOR);
      if (seed !== 1) return;
      player.playToKey(seed);
      player.checkKey();
    },
    120_000,
  );

  it.each([1, 3, 4])(
    'for two, seed %i: both have the lamp’s and the house’s points',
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
      await rig.run(1000);
      runner.check();
      expect(g.ends).toEqual([]);
      expect(g.progress.done).toEqual(rig.host.progress.done);
      expect([...g.client.flags].sort()).toEqual([...rig.host.flags].sort());
      expect(rig.guestHash(g)).toBe(rig.hostHash());
      expect(g.client.record.xp).toBeGreaterThanOrEqual(160);
    },
    300_000,
  );
});
