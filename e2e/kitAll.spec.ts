// Kit 1c AC3.5: the combined test story (scenario `kit-all`) played through the test API:
// the meadow, the old sign, the gate opening (protection ends, the camp leaves), the yard.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { getState, setPlayer, step, submit, surfaceY, whenIdle } from './game';

/** The yard's camp: story camp 0 (`STORY_CAMP_BASE` 2⁴⁵ plus its index). */
const YARD_CAMP = 2 ** 45;
/** `kit-all`'s old sign (marker `post.a`) and a standing cell in the yard. */
const OLD_SIGN = { x: -6, y: 52, z: -6 };
const IN_YARD = { x: 12.5, y: 56, z: 0.5 };

async function openLab(page: Page): Promise<void> {
  await page.goto('/?test=1&lab=kit-all');
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
    timeout: 60_000,
  });
}

function camps(page: Page): Promise<number[]> {
  return page.evaluate(() => window.__mc.camps().map((c) => c.id));
}

function campCreatures(page: Page): Promise<number> {
  return page.evaluate(
    (id) => window.__mc.creatures().filter((c) => c.camp === id).length,
    YARD_CAMP,
  );
}

/** Stands south of the yard, inside its protected margin, and starts breaking the ground. */
async function breakInZone(page: Page): Promise<true | string> {
  const ground = await surfaceY(page, 5, 7);
  await setPlayer(page, { x: 5.5, y: ground + 1, z: 6.5 });
  await step(page, 1);
  return submit(page, { kind: 'startBreak', x: 5, y: ground, z: 8 });
}

test('Kit 1c AC3.5: kit-all: meadow, the old sign, the gate opens (protection ends, the camp leaves), the yard', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openLab(page);
  // Camps are looked up at a creature tick.
  await step(page, 30);
  // The yard's camp stands while the gate is shut; the yard and its margin are protected.
  expect(await camps(page)).toContain(YARD_CAMP);
  await expect.poll(() => campCreatures(page)).toBe(2);
  expect(await breakInZone(page)).toBe('protected');
  expect((await getState(page)).flags).toEqual([]);

  // Task 1: the meadow, south of the start.
  const meadow = await surfaceY(page, 0, 8);
  await setPlayer(page, { x: 0.5, y: meadow + 1, z: 8.5 });
  await step(page, 1);
  expect((await getState(page)).flags).toEqual(['meadow.entered']);

  // Task 2: the old sign; its text knows the meadow was visited.
  const ground = await surfaceY(page, -6, -4);
  await setPlayer(page, { x: -5.5, y: ground + 1, z: -3.5 });
  await step(page, 1);
  expect(await submit(page, { kind: 'read', ...OLD_SIGN })).toBe(true);
  expect((await getState(page)).ui.sign).toEqual({
    ...OLD_SIGN,
    title: 'Test sign: the old sign',
    lines: ['Test text: the gate will open now.'],
  });
  await page.keyboard.press('Escape');
  // The sim drops the camp at its next camp lookup.
  await step(page, 30);
  // Task 3: the chain set the clue and opened the gate at once.
  expect((await getState(page)).flags).toEqual([
    'clue.found',
    'gate.open',
    'meadow.entered',
    'once.open-gate',
    'sign.read',
  ]);
  // The camp leaves with its creatures; the yard is no longer protected.
  expect(await camps(page)).not.toContain(YARD_CAMP);
  expect(await campCreatures(page)).toBe(0);
  expect(await breakInZone(page)).toBe(true);

  // Task 4: into the yard through the gate.
  await setPlayer(page, IN_YARD);
  await step(page, 1);
  await whenIdle(page);
  const state = await getState(page);
  expect(state.flags).toContain('yard.entered');
  expect(state.progress?.done).toEqual([1000, 1001, 1002, 1003]);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});
