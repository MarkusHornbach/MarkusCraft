// Test helper (unit tests only): two play Story 3's first half to the morning (H11): the bot hosts, a guest sleeps beside it.
import { expect } from 'vitest';
import type { Story } from '../story/story';
import { Keeper } from './keeper';
import { landMarker } from './landSite';
import { hostingBot } from './roomBot';

/** Both sleep, both have the points of every task, and both worlds are the same. */
export async function playedAsPair(story: Story, seed: number): Promise<void> {
  const { runner, rig } = await hostingBot(
    story,
    { hostCenter: [-1, 0] },
    (played, room) => new Keeper(played, room),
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
}
