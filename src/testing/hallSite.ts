// Test helper: the built Quiet Hall of the full story in a lit world, from the fire room to the last stretch (Story 3, second half, B5a).
import { type CreatureWorld, creatureWorldOf } from '../creatures/creaturePhysics';
import { CHUNK_SIZE } from '../game/config';
import { layoutOf } from '../story/baseLayout';
import type { StoryLayout } from '../story/layout';
import { type Story, rehearse } from '../story/story';
import { STORY_3_FULL, fullStory } from '../story/story3/half2/full';
import {
  HALL_TRIGGERS,
  type HallPart,
  type HallRow,
  type HallWay,
  hallCups,
  hallWay,
} from '../story/story3/half2/hall';
import {
  DOOR_TRIGGERS,
  DUSK_DOOR,
  DUSK_PASSED,
  DUSK_SLIDE,
  STRETCH_X,
} from '../story/story3/half2/duskDoor';
import { type Row, wayThrough } from '../story/story3/half2/row';
import { HALF2, type Half2Values } from '../story/story3/half2/values';
import { STORY_3 } from '../story/story3/story3';
import { World } from '../world/World';
import { Block } from '../world/blocks';
import type { Cell, PlainHall } from './plainHall';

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

const { hall: HALL } = HALF2;
const withHall = (hall: Partial<Half2Values['hall']>): Half2Values => ({
  ...HALF2,
  hall: { ...HALL, ...hall },
});
export const rowed = (middle: Row, aisle: Row): Half2Values =>
  withHall({ half1: { middle, aisle, lit: false }, half2: { middle, aisle } });
export const rowOf = (runs: number, steps: number): Row => ({ runs, steps });
/** AC5a.8: what a finding may ask for, the shortest and the longest detour, one half lit. */
export const OTHER_HALLS = {
  '2 × 7 and 3 × 4': rowed(rowOf(2, 7), rowOf(3, 4)),
  '2 × 9 and 3 × 7': rowed(rowOf(2, 9), rowOf(3, 7)),
  '2 × 8 and 3 × 4': rowed(rowOf(2, 8), rowOf(3, 4)),
  '1 × 9 and 2 × 4': rowed(rowOf(1, 9), rowOf(2, 4)),
  'one half lit': withHall({ half1: { ...HALL.half1, lit: true } }),
} satisfies Readonly<Record<string, Half2Values>>;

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

/** With both levers to pull, as the left one will be (B6b), under an id of its own. */
export const BOTH_LEVERS: Story = {
  ...fullStory(HALF2, STORY_3, ['right', 'left']),
  id: 'story-3-both',
};

/** As the story's world has it before anybody was there: every cup cold, the side stair shut. */
export function builtHall(values: Half2Values = HALF2, story = storyOf(values)): BuiltHall {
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

/** Five places beside the fire room's bowl, from which one sees the mouth. */
export const HALL_BEGINS = [
  [2, 0],
  [2, 2],
  [2, 3],
  [0, 2],
  [0, 3],
] as const;

/** Every cup a player lights. */
const hallFlames = (values: Half2Values): readonly string[] => [
  ...(values.hall.half1.lit ? [] : hallCups(values, 1)),
  ...hallCups(values, 2),
];

const measured = new Map<Half2Values, BuiltHall>();

/** Nothing lies in the slide's way, nobody was at the door: as before a run. */
function resetDoor({ world, marker }: BuiltHall): void {
  for (const [name, block] of [
    ['hall-2.eye-lever', Block.LEVER_DOWN],
    [DUSK_SLIDE, Block.AIR],
    [DUSK_DOOR, Block.WARDSTONE],
  ] as const) {
    const { from, to } = marker(name);
    for (let x = from[0]; x <= to[0]; x++)
      for (let y = from[1]; y <= to[1]; y++)
        if (world.getBlock(x, y, from[2]) !== block) world.setBlock(x, y, from[2], block);
  }
}

/** The built Hall as the measuring players of the plain one walk it: `goal` is set behind the Dusk Door. */
export function realHall(
  rows: readonly [HallRow, HallRow],
  values: Half2Values = HALF2,
): PlainHall & { readonly goal: string } {
  const built = measured.get(values) ?? builtHall(values);
  measured.set(values, built);
  const { story, layout, world, view, marker } = built;
  rehearse(story);
  const paths = [built.row(1, rows[0]), built.row(2, rows[1])] as const;
  // Of the other rows too: whatever was played before, every run begins alike.
  for (const cup of hallFlames(values)) {
    const cell = marker(cup).from;
    if (world.getBlock(...cell) !== Block.AIR) world.setBlock(...cell, Block.AIR);
  }
  resetDoor(built);
  const [[x1, y, z1], [x2, , z2]] = [paths[0].cells[paths[0].cells.length - 1], paths[1].cells[0]];
  const middle = marker('hall-rest.words').from[0] - 3;
  const bowl = marker('fire-room.fire').from;
  const last = paths[1].cells[paths[1].cells.length - 1];
  const door = marker(DUSK_DOOR).from;
  const end = wayThrough([last[0], last[2]], [STRETCH_X, last[2]], [STRETCH_X, door[2] - 3]);
  return {
    ...{ story, layout, world, view, bowl, paths },
    triggers: [...HALL_TRIGGERS, ...DOOR_TRIGGERS],
    rest: wayThrough([x1, z1], [middle, z1], [middle, z2], [x2, z2]).map(([x, z]) => [x, y, z]),
    end: end.map(([x, z]) => [x, y, z]),
    lever: marker('hall-2.eye-lever').from,
    begins: HALL_BEGINS.map(([dx, dz]) => [bowl[0] + dx, bowl[1], bowl[2] + dz]),
    goal: DUSK_PASSED,
  };
}
