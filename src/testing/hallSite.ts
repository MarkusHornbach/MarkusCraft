// Test helper: the built Quiet Hall of the full story in a lit world, from the fire room to the last stretch (Story 3, second half, B5a).
import { type CreatureWorld, creatureWorldOf } from '../creatures/creaturePhysics';
import { CHUNK_SIZE } from '../game/config';
import { layoutOf } from '../story/baseLayout';
import type { StoryLayout } from '../story/layout';
import { type Story, rehearse } from '../story/story';
import { STORY_3_FULL, fullStory } from '../story/story3/half2/full';
import { type HallPart, type HallRow, type HallWay, hallWay } from '../story/story3/half2/hall';
import { HALF2, type Half2Values } from '../story/story3/half2/values';
import { World } from '../world/World';
import type { Cell } from './plainHall';

/** Blocks: the gate's stair, the Hall and the rock round it. */
const LAND = { x: [280, 346], z: [-76, -8] } as const;

export interface BuiltHall {
  readonly story: Story;
  readonly layout: StoryLayout;
  /** Shared by the tests of a file: who changes it puts it back. */
  readonly world: World;
  readonly view: CreatureWorld;
  marker(name: string): { readonly from: Cell; readonly to: Cell };
  row(part: HallPart, row: HallRow): HallWay;
}

/** Every chunk of the Hall and round it, lit. */
export function lightHall(world: World): void {
  const [x0, x1, z0, z1] = [...LAND.x, ...LAND.z].map((v) => Math.floor(v / CHUNK_SIZE));
  for (let cz = z0 - 1; cz <= z1 + 1; cz++)
    for (let cx = x0 - 1; cx <= x1 + 1; cx++) world.generate(cx, cz);
  for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) world.light(cx, cz);
}

let others = 0;
/**
 * The full story made with other values, under an id of its own: the ground of a world is kept by
 * its story's id, so a second story of the same id would get the first one's rooms.
 */
export function storyOf(values: Half2Values): Story {
  if (values === HALF2) return STORY_3_FULL;
  others++;
  return { ...fullStory(values), id: `story-3-full-${others}` };
}

/** As the story's world has it before anybody was there: every cup cold, the side stair shut. */
export function builtHall(values: Half2Values = HALF2): BuiltHall {
  const story = storyOf(values);
  rehearse(story);
  const layout = layoutOf(story);
  const world = new World(story.seed, { version: 5, story: story.id, base: story.base });
  lightHall(world);
  return {
    ...{ story, layout, world, view: creatureWorldOf(world) },
    marker: (name) => {
      const m = layout.markers.get(name);
      if (!m) throw new Error(`no marker ${name}`);
      return m;
    },
    row: (part, row) => hallWay(values, part, row),
  };
}
