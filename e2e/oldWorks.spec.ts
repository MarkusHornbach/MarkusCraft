// Trial 1e: the Old Works on screen: a torch in each lamp cup wakes a span that carries a walker, and
// the Undercroft's sun is safe light by day and none by night.
import type { Page } from '@playwright/test';
import { Block } from '../src/world/blocks';
import { SAFE_LIGHT } from '../src/game/config';
import { layoutOf } from '../src/story/baseLayout';
import { STORY_3_TRIAL } from '../src/story/story3/trial';
import { expect, test } from './fixtures';
import { getBlock, getState, setPlayer, step, submit, whenIdle } from './game';
import { untilReady } from './labHelpers';

type At = readonly [number, number, number];

/** 100 ms of simulation time. */
const SOON = 6;
const EAST = -Math.PI / 2;

function cellOf(marker: string): At {
  const m = layoutOf(STORY_3_TRIAL).markers.get(`works.${marker}`);
  if (!m) throw new Error(marker);
  return m.from;
}

const at = (page: Page, [x, y, z]: At): Promise<number> => getBlock(page, x, y, z);

/** Puts a torch into a lamp cup, standing beside it on the walk's middle line. */
async function light(page: Page, cup: string): Promise<void> {
  const [x, y, z] = cellOf(cup);
  await setPlayer(page, { x: x + 0.5, y: y - 1, z: z - 0.5, mode: 'walk' });
  const slot = (await getState(page)).inventory.slots.findIndex((s) => s?.item === Block.TORCH);
  await submit(page, { kind: 'selectSlot', slot });
  expect(await submit(page, { kind: 'place', x, y, z, slot })).toBe(true);
  await step(page, SOON);
}

test('Trial 1e AC5.1: a torch in each cup of the Lamp Walk wakes a span, and the span carries (reference)', async ({
  page,
}) => {
  await page.goto('/?test=1&lab=trial-walk');
  await untilReady(page);
  const spans = [cellOf('span-1'), cellOf('span-2')];
  // The walk's chunks before anything on it is read.
  await setPlayer(page, { x: spans[0][0] - 2, y: spans[0][1] + 1, z: spans[0][2] + 1.5 });
  for (const s of spans) expect(await at(page, s)).toBe(Block.AIR);
  await light(page, 'walk-cup-1');
  expect(await at(page, spans[0])).not.toBe(Block.AIR);
  expect(await at(page, spans[1])).toBe(Block.AIR);

  // Over the first span with the keys: feet on the level all the way to the pier.
  const [x, y, z] = spans[0];
  await setPlayer(page, { x: x - 0.5, y: y + 1, z: z + 0.7, yaw: EAST, pitch: 0, mode: 'walk' });
  await page.keyboard.down('KeyW');
  await step(page, 90);
  await page.keyboard.up('KeyW');
  const { player } = await getState(page);
  expect(player.x).toBeGreaterThan(x + 5);
  expect(player.y).toBeCloseTo(y + 1, 1);

  await light(page, 'walk-cup-2');
  expect(await at(page, spans[1])).not.toBe(Block.AIR);
  expect((await getState(page)).flags).toEqual(
    expect.arrayContaining(['walk.span-1', 'walk.span-2']),
  );
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);

  // Both spans from the cleft's left side.
  await setPlayer(page, { x: x - 0.5, y: y + 5, z: z - 7, yaw: -2.2, pitch: -0.4, mode: 'fly' });
  await whenIdle(page);
  await expect(page).toHaveScreenshot('old-works-walk.png');
});

for (const { lab, safe } of [
  { lab: 'trial-undercroft', safe: true },
  { lab: 'trial-under-night', safe: false },
]) {
  test(`Trial 1e AC5.2: ${lab}: ${safe ? 'the sun in the middle is safe' : 'no safe light but the torches'}`, async ({
    page,
  }) => {
    await page.goto(`/?test=1&lab=${lab}`);
    await untilReady(page);
    const [x, y, z] = cellOf('sun');
    // Whoever stands under the glass for five seconds is bitten at night only.
    await setPlayer(page, { x: x + 0.5, y, z: z + 0.5, mode: 'walk' });
    const sky = (await page.evaluate((c) => window.__mc.getLight(...c), [x, y, z] as const))?.sky;
    expect(sky).toBeGreaterThanOrEqual(SAFE_LIGHT);
    const before = (await getState(page)).health ?? 0;
    await step(page, 300);
    const after = (await getState(page)).health ?? 0;
    if (safe) expect(after).toBeGreaterThanOrEqual(before);
    else expect(after).toBeLessThan(before);
  });
}
