// Story 3, second half, B6b: no Murkling is left in the sealed valley: at every dark area of the story, by night and by day, nobody wakes for a minute (AC6b.3).
import { beforeAll, describe, expect, it } from 'vitest';
import { CampPlanner, DARK_CAMP_BASE, campPlanner } from '../../../creatures/camps';
import { CREATURE_TICK_MS, CreatureSim } from '../../../creatures/CreatureSim';
import { creatureWorldOf } from '../../../creatures/creaturePhysics';
import { safeLight } from '../../../enemies/safeLight';
import { CHUNK_SIZE } from '../../../game/config';
import { BAR_FLAGS } from '../../../testing/endingSite';
import { type Cell, landWorld, shoreRig } from '../../../testing/landSite';
import { cellsOf } from '../../../testing/valleySite';
import { isSolid } from '../../../world/blocks';
import type { World } from '../../../world/World';
import { darkAreasOf } from '../../dark';
import type { Story } from '../../story';
import { HOME_HAUNTED, HOME_SLEPT } from '../night';
import { STORY_3 } from '../story3';
import { DOOR_DARK } from './hall';
import { END_OPEN, END_SEALED } from './voicesEnd';

/** With coverage on a busy runner the hook's ordinary limit was too short once (nightly 52459081666). */
const SETUP_MS = 60_000;

const NIGHT = 0.75;
const DAY = 0.25;
const WATCHED_MS = 60_000;
const DARK = STORY_3.dark ?? [];

/** What is behind somebody at whose feet this area is awake: each but the last choice itself. */
function flagsAt(id: string): readonly string[] {
  const played = [...BAR_FLAGS, HOME_HAUNTED];
  if (id === 'home-first') return played.filter((f) => f !== HOME_SLEPT);
  return id.startsWith('night-') ? [...played, HOME_SLEPT, END_OPEN] : [...played, HOME_SLEPT];
}

/** Loads and lights the chunks round a place; what the story has put there by now comes with them. */
function light(world: World, [x, , z]: Cell): void {
  const [cx, cz] = [Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE)];
  for (let dz = -3; dz <= 3; dz++)
    for (let dx = -3; dx <= 3; dx++)
      if (!world.getChunk(cx + dx, cz + dz)) world.generate(cx + dx, cz + dz);
  for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) world.light(cx + dx, cz + dz);
}

/** The cell nearest to the middle of an area's largest box where one can stand. */
function standIn(story: Story, world: World, id: string): Cell {
  const boxes = darkAreasOf(story)[DARK.findIndex((d) => d.id === id)].ground;
  const wide = ({ from: a, to: b }: (typeof boxes)[number]) => (b[0] - a[0]) * (b[2] - a[2]);
  const { from: a, to: b } = [...boxes].sort((p, q) => wide(q) - wide(p))[0];
  const middle: Cell = [Math.floor((a[0] + b[0]) / 2), a[1], Math.floor((a[2] + b[2]) / 2)];
  light(world, middle);
  const near = cellsOf({
    from: [Math.max(a[0], middle[0] - 8), a[1], Math.max(a[2], middle[2] - 8)],
    to: [Math.min(b[0], middle[0] + 8), b[1], Math.min(b[2], middle[2] + 8)],
  }).filter(
    ([x, y, z]) =>
      isSolid(world.getBlock(x, y - 1, z)) &&
      !isSolid(world.getBlock(x, y, z)) &&
      !isSolid(world.getBlock(x, y + 1, z)),
  );
  const far = ([x, , z]: Cell) => Math.hypot(x - middle[0], z - middle[2]);
  return near.sort((a, b) => far(a) - far(b))[0] ?? expect.fail(`nowhere to stand in ${id}`);
}

/** The most Murklings awake at once while somebody stands in an area. */
function watch(
  id: string,
  sealed: boolean,
  time: number,
  story = STORY_3,
  ms = WATCHED_MS,
): number {
  const world = landWorld(undefined, story);
  const flags = [...flagsAt(id), ...(sealed ? [END_SEALED] : [])];
  const rig = shoreRig({ world, story, flags });
  const [x, y, z] = standIn(story, world, id);
  const natural = campPlanner(story.seed, world.gen);
  const sim = new CreatureSim(new CampPlanner(natural.terrain, natural.spawn, undefined, false));
  sim.setTime(time);
  const view = creatureWorldOf(world);
  Object.assign(rig.pose, { x: x + 0.5, y, z: z + 0.5 });
  let most = 0;
  for (let t = 0; t < ms; t += CREATURE_TICK_MS) {
    rig.at(time);
    sim.setDarkAreas(darkAreasOf(story, rig.session.conditionContext()));
    sim.tick([{ ...rig.pose, id: 0, target: true }], view);
    const awake = sim.creatures.slice(0, sim.count).filter((c) => c.campId >= DARK_CAMP_BASE);
    most = Math.max(most, awake.length);
  }
  return most;
}

describe('nobody is left in the dark (AC6b.3)', () => {
  it.each(DARK.map((d) => d.id))('%s: a minute by night and one by day, and nobody', (id) => {
    // Without the lever somebody is there within some seconds: the place is the right one.
    expect(watch(id, false, NIGHT, STORY_3, 6000)).toBeGreaterThan(0);
    expect([watch(id, true, NIGHT), watch(id, true, DAY)]).toEqual([0, 0]);
  });

  it('an area that is forgotten is found', () => {
    const forgotten: Story = {
      ...STORY_3,
      dark: DARK.map((d) => (d.id === 'undercroft' ? { ...d, when: undefined } : d)),
    };
    expect(watch('undercroft', true, NIGHT, forgotten, 6000)).toBeGreaterThan(0);
  });

  it('only the area at the Dusk Door has no "not sealed"', () => {
    const always = DARK.filter((d) => !JSON.stringify(d.when ?? null).includes(END_SEALED));
    expect(always.map((d) => d.id)).toEqual([DOOR_DARK]);
  });

  describe('the last stretch', () => {
    let world: World;
    beforeAll(() => {
      world = landWorld(undefined, STORY_3);
      shoreRig({ world, story: STORY_3, flags: [...flagsAt(DOOR_DARK), END_SEALED] });
    }, SETUP_MS);

    it('its two old lamps leave no cell to a Murkling', () => {
      const { ground } = darkAreasOf(STORY_3)[DARK.findIndex((d) => d.id === DOOR_DARK)];
      light(world, ground[0].from);
      const cells = ground.flatMap(cellsOf);
      const stands = cells.filter(
        ([x, y, z]) => isSolid(world.getBlock(x, y - 1, z)) && !isSolid(world.getBlock(x, y, z)),
      );
      expect(stands.length).toBeGreaterThan(20);
      expect(stands.filter((c) => !safeLight(world.getLight(...c) ?? 0, false))).toEqual([]);
      expect(world.verifyLight()).toBe(0);
    });
  });
});
