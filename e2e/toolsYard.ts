// The yards of the test stories `kit-tools` and `kit-lock` (A1) for browser specs (Story 3 H5): its cells and looking at one.
import type { Page } from '@playwright/test';
import { layoutOf } from '../src/story/baseLayout';
import type { Story } from '../src/story/story';
import { KIT_TOOLS } from '../src/story/testStories';
import { PLAYER_EYE_HEIGHT } from '../src/game/config';
import { getState, setPlayer, whenIdle } from './game';

export type At = readonly [number, number, number];

export function toolsCell(name: string, story: Story = KIT_TOOLS): At {
  const m = layoutOf(story).markers.get(`yard.${name}`);
  if (!m) throw new Error(name);
  return m.from;
}

/** Turns the player to a cell's middle from where they stand. */
export async function lookAt(page: Page, [x, y, z]: At): Promise<void> {
  const p = (await getState(page)).player;
  const dx = x + 0.5 - p.x;
  const dy = y + 0.5 - (p.y + PLAYER_EYE_HEIGHT);
  const dz = z + 0.5 - p.z;
  await setPlayer(page, {
    yaw: Math.atan2(-dx, -dz),
    pitch: Math.atan2(dy, Math.hypot(dx, dz)),
  });
  await whenIdle(page);
}
