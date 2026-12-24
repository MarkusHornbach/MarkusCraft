// Story 3 H8 AC8.5 and AC8.6: the story bot from the shore to the bunkhouse, in every order, alone and for two.
import { describe, expect, it } from 'vitest';
import { createPlayerRecord } from '../actions/playerRecord';
import { levelOf } from '../progress/progress';
import { campBeatenFlag } from '../story/flags';
import { STORY_3 } from '../story/story3/story3';
import { landMarker } from '../testing/landSite';
import { hostingBot } from '../testing/roomBot';
import { TASKS_TO_CLEFT, Wanderer } from '../testing/wanderer';
import { Block } from '../world/blocks';

/** What must hold in the bunkhouse. */
function check({ bot, tables }: Wanderer): void {
  const { record, progress, flags } = bot.session;
  expect([...progress.done].sort()).toEqual([...TASKS_TO_CLEFT].sort());
  expect(flags.has('cleft.crossed')).toBe(true);
  const points = tables.tasks
    .filter((t) => progress.done.includes(t.id))
    .reduce((sum, t) => sum + t.xp, 0);
  expect(points).toBe(135);
  expect(record.xp).toBeGreaterThanOrEqual(180);
  expect(levelOf(record.xp, tables)).toBeGreaterThanOrEqual(3);
  expect(bot.health.died).toBeNull();
  expect(bot.world.verifyLight()).toBe(0);
}

describe('AC8.5: from the shore to the bunkhouse, alone', () => {
  // Seeds 1 to 10 take every order twice; the even ones take the oak too.
  it.each(Array.from({ length: 10 }, (_, i) => i + 1))(
    'seed %i',
    (seed) => {
      const oak = seed % 2 === 0;
      const player = new Wanderer(STORY_3);
      player.playSeed(seed, oak);
      check(player);
      expect(player.bot.session.flags.has(campBeatenFlag('oak-yard'))).toBe(oak);
    },
    120_000,
  );
});

describe('AC8.6: from the shore to the bunkhouse, for two', () => {
  it.each([3, 4, 5])(
    'seed %i: both get the tasks’ points',
    async (seed) => {
      const { runner, rig } = await hostingBot(
        STORY_3,
        { hostCenter: [-1, 0] },
        (story, room) => new Wanderer(story, room),
      );
      const { bot } = runner;
      const g = rig.guest();
      expect(await rig.join(g, 2000)).toBeNull();
      bot.clockMs = rig.net.nowMs;
      const door = rig.host.guestRecordDoor(g.client.selfId ?? 0);
      if (!door) throw new Error('no guest');
      const slots = createPlayerRecord('gathering').slots.slice();
      slots[0] = { item: Block.LOG, count: 1 };
      door.replaceRecord({ ...door.record, slots });
      const [x, y, z] = landMarker('shore.fire').from;
      g.client.setPose({ x: x + 0.5, y, z: z + 3.5, yaw: 0, pitch: 0 }, rig.net.nowMs, true);
      await rig.run(200);
      // The guest feeds the bowl, the host does the rest.
      g.client.submit({ kind: 'place', x, y, z, slot: 0 });
      await rig.run(500);
      bot.clockMs = rig.net.nowMs;
      runner.playSeed(seed, seed === 4);
      await rig.run(1000);
      check(runner);
      expect(g.ends).toEqual([]);
      expect(g.progress.done).toEqual(rig.host.progress.done);
      expect([...g.client.flags].sort()).toEqual([...rig.host.flags].sort());
      expect(rig.guestHash(g)).toBe(rig.hostHash());
      expect(g.client.record.xp).toBeGreaterThanOrEqual(135);
    },
    300_000,
  );
});
