// Story 3 H9 AC9.8: a torch opens the small door, a lamp comes off by hand, the last roof cell opens the inner door.
import type { Page } from '@playwright/test';
import { PLAYER_EYE_HEIGHT } from '../src/game/config';
import { layoutOf } from '../src/story/baseLayout';
import { STORY_3 } from '../src/story/story3/story3';
import { Block } from '../src/world/blocks';
import { expect, test } from './fixtures';
import { clickCenter, getBlock, getState, give, setPlayer, step, submit, whenIdle } from './game';
import { untilReady } from './labHelpers';

type At = readonly [number, number, number];

function marker(name: string): At {
  const m = layoutOf(STORY_3).markers.get(name);
  if (!m) throw new Error(name);
  return m.from;
}

async function open(page: Page, lab: string): Promise<void> {
  await page.goto(`/?test=1&lab=${lab}`);
  await untilReady(page);
  await whenIdle(page);
  await step(page, 2);
}

/** Puts the player on a cell, looking at a point of another one. */
async function standAndLook(page: Page, [x, y, z]: At, [tx, ty, tz]: At, up = 0.5): Promise<void> {
  const [dx, dy, dz] = [tx - x, ty + up - (y + PLAYER_EYE_HEIGHT), tz - z];
  await setPlayer(page, {
    ...{ x: x + 0.5, y, z: z + 0.5, mode: 'walk' },
    yaw: Math.atan2(-dx, -dz),
    pitch: Math.atan2(dy, Math.hypot(dx, dz)),
  });
  await whenIdle(page);
  await step(page, 2);
}

const flags = async (page: Page): Promise<readonly string[]> => (await getState(page)).flags ?? [];
const lamps = async (page: Page): Promise<number> =>
  (await getState(page)).inventory.slots.reduce(
    (n, s) => n + (s?.item === Block.KEEPERS_LAMP_LIT ? s.count : 0),
    0,
  );

test('Story 3 H9 AC9.8: a torch in the cup opens the small door', async ({ page }) => {
  await open(page, 'story-3');
  // The chapter's first page.
  await page.locator('.guide-close').click();
  const cup = marker('works.small-cup');
  const door = marker('works.small-door');
  await standAndLook(page, [cup[0] - 1, cup[1] - 1, cup[2] - 1], cup);
  expect(await getBlock(page, ...door)).toBe(Block.PLANKS);
  await give(page, Block.TORCH, 1);
  expect(await submit(page, { kind: 'place', x: cup[0], y: cup[1], z: cup[2], slot: 0 })).toBe(
    true,
  );
  await step(page, 2);
  expect(await flags(page)).toContain('small-door.open');
  expect(await getBlock(page, ...door)).toBe(Block.AIR);
  await expect(page.locator('.pickup-notice')).toHaveText('The small door is open. It stays open.');
});

test('Story 3 H9 AC9.8: the lamp of the store is taken by hand, its task is done', async ({
  page,
}) => {
  await open(page, 'story-3-pit');
  const lamp = marker('cut.lamp');
  await standAndLook(page, [lamp[0], lamp[1], lamp[2] + 2], lamp);
  expect(await getBlock(page, ...lamp)).toBe(Block.KEEPERS_LAMP_LIT);
  // One click, and it is in the bag.
  await page.mouse.move(480, 270);
  await page.mouse.down();
  await step(page, 3);
  await page.mouse.up();
  expect(await getBlock(page, ...lamp)).toBe(Block.AIR);
  expect(await lamps(page)).toBe(1);
  await step(page, 2);
  expect(await flags(page)).toContain('lamp.found');
  expect((await getState(page)).progress?.done).toContain(1401);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test('Story 3 H9 AC9.8: the last cell of the roof opens the inner door, far away', async ({
  page,
}) => {
  await open(page, 'story-3-house');
  expect(await flags(page)).not.toContain('home.stage-2');
  const [x, y, z] = marker('shore.floor');
  // From below the next open cell, at the side of the plank before it.
  await standAndLook(page, [x + 3, y, z + 3], [x + 1.45, y + 3, z + 4], 0.4);
  await clickCenter(page, 'right');
  await step(page, 2);
  expect(await getBlock(page, x + 2, y + 3, z + 4)).toBe(Block.PLANKS);
  expect(await flags(page)).toContain('home.stage-2');
  await expect
    .poll(
      async () => (
        await step(page, 30),
        (await page.locator('.pickup-notice').textContent()) ?? ''
      ),
    )
    .toBe('Far away, in the Old Works, a door opens.');
  // The door itself, seen from the bunkhouse.
  const door = marker('works.inner-door');
  await standAndLook(page, marker('works.inner-front'), door);
  await expect.poll(() => getBlock(page, ...door)).toBe(Block.AIR);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});
