// Trial 1d: the Murklings on screen, in the test story `kit-dark`: pale eyes behind the window,
// bites in the dark and none in the light, a torch that drives them off.
import type { Page } from '@playwright/test';
import { KIT_DARK } from '../src/story/testStories';
import { MURKLING_BITE } from '../src/game/config';
import { layoutOf } from '../src/story/baseLayout';
import { Block } from '../src/world/blocks';
import { expect, test } from './fixtures';
import { getState, give, openGame, setPlayer, step, submit, whenIdle } from './game';
import { untilReady } from './labHelpers';

const SECOND = 60;
const MURKLING = 5;

function light(n: number): { x: number; y: number; z: number } {
  const m = layoutOf(KIT_DARK).markers.get(`dark.light-${n}`);
  if (!m) throw new Error(`light-${n}`);
  return { x: m.from[0], y: m.from[1], z: m.from[2] };
}

const murklings = (page: Page) =>
  page.evaluate((id) => window.__mc.creatures().filter((c) => c.species === id), MURKLING);

async function stand(page: Page, x: number): Promise<void> {
  const { y, z } = light(1);
  await setPlayer(page, { x: x + 0.5, y, z: z + 0.5, mode: 'walk' });
}

test('Trial 1d AC4.7: lab murkling-window: pale eyes in the dark behind the glass; no bite through it (reference)', async ({
  page,
}) => {
  await page.goto('/?test=1&lab=murkling-window');
  await untilReady(page);
  await step(page, 6 * SECOND);
  const seen = await murklings(page);
  expect(seen).toHaveLength(6);
  const { x, z } = light(1);
  const behind = seen.filter((c) => c.z > z + 2 && Math.abs(c.x - x) < 6);
  expect(behind.length).toBeGreaterThanOrEqual(2);
  expect((await getState(page)).health).toBe(20);
  // Frozen from here on: the eye goes through the glass, close to the nearest one.
  const [c] = behind.sort((a, b) => a.z - b.z);
  await setPlayer(page, { x: c.x, y: c.y, z: c.z - 2.5, yaw: Math.PI, pitch: -0.45, mode: 'fly' });
  await step(page, 0);
  await whenIdle(page);
  await expect(page).toHaveScreenshot('murkling-eyes.png');
});

test('Trial 1d AC4.3: bites in the dark, none in the light; a torch drives them off', async ({
  page,
}) => {
  await openGame(page, { story: 'kit-dark', animals: 'on', health: 'on' });
  const middle = (light(3).x + light(4).x) >> 1;
  const near = async (): Promise<number> =>
    (await murklings(page)).filter(
      (c) => Math.abs(c.x - middle) + Math.abs(c.z - light(1).z) < 6 && c.state !== 'dying',
    ).length;
  await stand(page, light(3).x);
  await step(page, 4 * SECOND);
  expect((await getState(page)).health).toBe(20);

  // A second in the dark: one bite, at most two.
  await stand(page, middle);
  await step(page, SECOND);
  const hurt = (await getState(page)).health ?? 0;
  expect(hurt).toBeLessThanOrEqual(20 - MURKLING_BITE);
  expect(hurt).toBeGreaterThanOrEqual(20 - 2 * MURKLING_BITE);
  expect(await near()).toBeGreaterThan(0);

  // A torch at its feet: the health stays, and in two seconds nobody is near.
  await give(page, Block.TORCH, 1);
  const slot = (await getState(page)).inventory.slots.findIndex((s) => s?.item === Block.TORCH);
  await submit(page, { kind: 'selectSlot', slot });
  const { y, z } = light(1);
  expect(await submit(page, { kind: 'place', x: middle + 1, y, z, slot })).toBe(true);
  await step(page, 2 * SECOND);
  expect(await near()).toBe(0);
  const lit = (await getState(page)).health ?? 0;
  await step(page, 3 * SECOND);
  expect((await getState(page)).health).toBeGreaterThanOrEqual(lit);
  expect(await near()).toBe(0);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test('Trial 1d: no Murkling in a story without a dark area', async ({ page }) => {
  await openGame(page, { story: 'kit-body', animals: 'on', health: 'on' });
  await step(page, 3 * SECOND);
  expect(await murklings(page)).toEqual([]);
});
