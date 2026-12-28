// Test helper (Story 3, second half, B4): a copy of the full story with the four dark rows B5a adds under the court, and the rock there dug out.
import type { StoryDark } from '../story/dark';
import type { Story } from '../story/story';
import { STORY_3_FULL } from '../story/story3/half2/full';
import { Block } from '../world/blocks';
import type { World } from '../world/World';

const HALVES = [
  { from: [293, 39, -60], to: [315, 41, -20] },
  { from: [316, 39, -60], to: [340, 41, -20] },
] as const;

const row = (id: string, count: number, area: string, inside?: string): StoryDark => ({
  id,
  area,
  count,
  ...(inside ? { when: { flag: inside } } : {}),
});

/** Somebody is in the first or the second half of the Hall, behind the open gate: its two rows are there. */
const HALL_FLAGS = ['hall.in-1', 'hall.in-2'] as const;

/** `docs/story-3-half-2b-plan.md`, B5a. */
export const WITH_HALL: Story = {
  ...STORY_3_FULL,
  areas: [
    ...STORY_3_FULL.areas,
    { id: 'hall-1', boxes: [HALVES[0]] },
    { id: 'hall-2', boxes: [HALVES[1]] },
  ],
  dark: [
    ...(STORY_3_FULL.dark ?? []),
    row('hall-1-middle', 6, 'hall-1', HALL_FLAGS[0]),
    row('hall-1-aisle', 6, 'hall-1', HALL_FLAGS[0]),
    row('hall-2-middle', 6, 'hall-2', HALL_FLAGS[1]),
    row('hall-2-aisle', 6, 'hall-2', HALL_FLAGS[1]),
    row('hall-door', 4, 'hall-2'),
  ],
};

/** Digs the Hall's room out; the chunks must be there and may be unlit. */
export function digHall(world: World): void {
  for (const { from, to } of HALVES)
    for (let x = from[0]; x <= to[0]; x++)
      for (let z = from[2]; z <= to[2]; z++)
        for (let y = from[1]; y <= to[1]; y++) world.setBlock(x, y, z, Block.AIR);
}
