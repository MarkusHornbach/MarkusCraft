// Story 3, second half, B6b: the sealed valley in a room: a guest alone in the dark places, its host at Lowfire, meets nobody, by night and by day (AC6b.3).
import { describe, expect, it } from 'vitest';
import { CampPlanner, DARK_CAMP_BASE, campPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { STORY_3_FULL } from '../story/story3/half2/full';
import { END_SEALED } from '../story/story3/half2/voicesEnd';
import { BAR_FLAGS } from '../testing/endingSite';
import { DAY, NIGHT } from '../testing/duskDoorSite';
import { type Cell, landMarker } from '../testing/landSite';
import { Rig } from '../testing/netRig';

const at = (name: string): Cell => landMarker(name, STORY_3_FULL).from;
const LOWFIRE = at('shore.start');
const middle = (name: string): Cell => {
  const { from: a, to: b } = landMarker(name, STORY_3_FULL);
  return [Math.floor((a[0] + b[0]) / 2), a[1], Math.floor((a[2] + b[2]) / 2)];
};
/** Every dark place far from the host's Lowfire that is awake before the lever. */
const PLACES = {
  'the Undercroft': middle('works.run-1'),
  'the window over the cleft': middle('works.ledge'),
  'the gallery': at('gallery.cup-1'),
  'the ore hall': middle('ore-hall.hall'),
  'the first half of the Hall': middle('hall-1.middle'),
  'the second half of the Hall': middle('hall-2.middle'),
  'the last stretch': at('hall-2.before-door'),
} as const;
const poseAt = ([x, y, z]: Cell) => ({ x: x + 0.5, y, z: z + 0.5, yaw: 0, pitch: 0 });

/** The most Murklings awake while a guest stands there alone so long. */
async function alone(place: Cell, time: number, sealed: boolean, seconds: number) {
  const { seed, id, base } = STORY_3_FULL;
  const natural = campPlanner(seed, { version: 5, story: id, base });
  const sim = new CreatureSim(new CampPlanner(natural.terrain, natural.spawn));
  const rig = new Rig({
    ...{ story: STORY_3_FULL, mode: 'gathering', creatures: sim, timeouts: false, frozen: true },
    ...{ time, hostChunks: 0 },
    hostCenter: [Math.floor(LOWFIRE[0] / 16), Math.floor(LOWFIRE[2] / 16)],
    storyState: { flags: new Set([...BAR_FLAGS, ...(sealed ? [END_SEALED] : [])]), last: [] },
  });
  rig.hostPose = poseAt(LOWFIRE);
  await rig.open();
  const guest = rig.guest();
  expect(await rig.join(guest, 2000)).toBeNull();
  guest.client.setPose(poseAt(place), rig.net.nowMs, true);
  let most = 0;
  for (let s = 0; s < seconds; s++) {
    await rig.run(1000);
    const awake = sim.creatures.slice(0, sim.count).filter((c) => c.campId >= DARK_CAMP_BASE);
    most = Math.max(most, awake.length);
  }
  expect(rig.host.creatures?.side.world.verifyLight() ?? 0).toBe(0);
  return most;
}

describe('a guest alone in the sealed valley (AC6b.3)', () => {
  it.each(Object.entries(PLACES))('%s: a minute by night and one by day', async (_, place) => {
    expect(await alone(place, NIGHT, false, 8)).toBeGreaterThan(0);
    expect(await alone(place, NIGHT, true, 60)).toBe(0);
    expect(await alone(place, DAY, true, 60)).toBe(0);
  });
});
