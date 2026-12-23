// Story 3 H2 AC2.8: the story bot plays the whole trial as a room's host, with a guest standing by.
import { expect, it } from 'vitest';
import { SpeciesId } from '../creatures/species';
import { MURKLING_BITE } from '../game/config';
import { STORY_3_TRIAL } from '../story/story3/trial';
import { hostingBot } from '../testing/roomBot';

it('H2 AC2.8: the trial reaches its end in a room with a guest standing by', async () => {
  const { runner, rig } = await hostingBot(STORY_3_TRIAL);
  const { bot } = runner;
  const g = rig.guest();
  expect(await rig.join(g, 2000)).toBeNull();
  bot.clockMs = rig.net.nowMs;
  runner.play();
  await rig.run(1000);
  expect(rig.host.progress.done).toEqual([1000, 1001]);
  expect(bot.health.died).toBeNull();
  expect(bot.health.lowest).toBeGreaterThan(MURKLING_BITE);
  // It fought the yard's camp and ran through the dark, among the room's Murklings.
  expect(rig.host.flags.has('camp.count-yard.beaten')).toBe(true);
  expect(bot.darkRuns.runs).toBeGreaterThanOrEqual(2);
  expect(rig.host.creatures?.sim.creatures.some((c) => c.species.id === SpeciesId.MURKLING)).toBe(
    true,
  );
  // The guest's screen holds the same book, flags and world.
  expect(g.ends).toEqual([]);
  expect(g.progress.done).toEqual([1000, 1001]);
  expect([...g.client.flags].sort()).toEqual([...rig.host.flags].sort());
  expect(rig.guestHash(g)).toBe(rig.hostHash());
  expect(bot.world.verifyLight()).toBe(0);
}, 300_000);
