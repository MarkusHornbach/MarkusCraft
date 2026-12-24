// Story 3 H7 AC7.6: the night walkers in a room: there by night, gone by day, also when it opens at night.
import { expect, it } from 'vitest';
import { campPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { storyCampId } from '../story/camps';
import { STORY_3 } from '../story/story3/story3';
import { landMarker } from '../testing/landSite';
import { Rig } from '../testing/netRig';

const WALKERS = storyCampId(STORY_3.camps?.findIndex((c) => c.id === 'night-walkers') ?? -1);

async function room(time: number, flags: string[] = []) {
  const creatures = new CreatureSim(
    campPlanner(STORY_3.seed, { version: 5, story: STORY_3.id, base: STORY_3.base }),
  );
  const rig = new Rig({
    story: STORY_3,
    mode: 'gathering',
    time,
    timeouts: false,
    creatures,
    storyState: { flags: new Set(flags), last: [] },
  });
  const [x, y, z] = landMarker('shore.start').from;
  rig.hostPose = { x: x + 0.5, y, z: z + 0.5, yaw: 0, pitch: 0 };
  await rig.open();
  const g = rig.guest();
  expect(await rig.join(g, 2000)).toBeNull();
  /** The room for a while; the host's screen takes its story step as `Game` does. */
  const play = async (ms: number): Promise<void> => {
    for (let t = 0; t < ms; t += 500) {
      await rig.run(500);
      rig.host.local.noteStory({ feet: rig.hostPose, time: rig.host.timeOfDay() });
    }
    await rig.run(200);
  };
  await play(500);
  const there = (): boolean => creatures.placedStoryCamps().some((c) => c.id === WALKERS);
  return { rig, g, there, play };
}

it('AC7.6: they come at nightfall for everybody in the room', async () => {
  // Two seconds of the day before night.
  const { rig, g, there, play } = await room(0.497);
  expect(there()).toBe(false);
  await play(8000);
  expect(rig.host.timeOfDay()).toBeGreaterThan(0.5);
  expect(there()).toBe(true);
  expect(g.client.flags.has('night.now')).toBe(true);
});

it('AC7.6: a room opened at night has them, one opened by day with the mark of the night has not', async () => {
  expect((await room(0.8, ['night.now'])).there()).toBe(true);
  const day = await room(0.2, ['night.now']);
  expect(day.there()).toBe(false);
  expect(day.g.client.flags.has('night.now')).toBe(false);
});
