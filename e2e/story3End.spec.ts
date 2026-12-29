// Story 3 H11 AC11.7: the last evening of the first half: no rest, a torch, sleep, midnight, a log, sleep, morning and the next chapter.
import type { Page } from '@playwright/test';
import { PLAYER_EYE_HEIGHT } from '../src/game/config';
import { layoutOf } from '../src/story/baseLayout';
import { CHAPTER_2 } from '../src/story/story3/half2/book';
import { STORY_3 } from '../src/story/story3/story3';
import { Block } from '../src/world/blocks';
import { expect, test } from './fixtures';
import { clickCenter, getBlock, getState, setPlayer, step, whenIdle } from './game';
import { untilReady } from './labHelpers';

type At = readonly [number, number, number];
const SECOND = 60;
const iron = STORY_3.book.chapters.find((c) => c.id === CHAPTER_2.iron);
const says = STORY_3.rules?.sleep?.says;

const bowl = layoutOf(STORY_3).markers.get('shore.fire');
if (!bowl) throw new Error('no bowl');
const [BX, BY, BZ] = bowl.from;
/** Before the bowl, and the ground under the ring's missing torch. */
const STAND: At = [BX, BY, BZ + 4];
const GAP: At = [BX, BY - 2, BZ + 8];

const flags = async (page: Page): Promise<readonly string[]> => (await getState(page)).flags ?? [];

async function look(page: Page, [tx, ty, tz]: At, up: number): Promise<void> {
  const [x, y, z] = STAND;
  const [dx, dy, dz] = [tx - x, ty + up - (y + PLAYER_EYE_HEIGHT), tz - z];
  await setPlayer(page, {
    ...{ x: x + 0.5, y, z: z + 0.5, mode: 'walk' },
    yaw: Math.atan2(-dx, -dz),
    pitch: Math.atan2(dy, Math.hypot(dx, dz)),
  });
  await step(page, 2);
}

/** The next notice with this text: earlier ones have their time first. */
const notice = (page: Page, text: string | RegExp | undefined): Promise<void> =>
  expect
    .poll(
      async () => (
        await step(page, 30),
        (await page.locator('.pickup-notice').textContent()) ?? ''
      ),
      { timeout: 30_000 },
    )
    .toEqual(text instanceof RegExp ? expect.stringMatching(text) : (text ?? '?'));

test('Story 3 H11 AC11.7: from the first dusk with the key to chapter 8', async ({ page }) => {
  await page.goto('/?test=1&lab=story-3-night');
  await untilReady(page);
  await whenIdle(page);
  await step(page, 2 * SECOND);
  expect(await flags(page)).toContain('home.haunted');
  // After the notices of what the lab has just built.
  await notice(page, 'It gets dark. Something small is moving near your home.');

  // Night: the gap in the ring is dark, so the fire gives no rest.
  await page.evaluate(() => window.__mc.setTime(0.51));
  await step(page, 6 * SECOND);
  await look(page, [BX, BY, BZ], 0.02);
  await expect(page.locator('.crosshair-hint')).toHaveText('Right click: Rest');
  await clickCenter(page, 'right');
  // It names the place, or, while the ground is not known yet, a ring of torches.
  await notice(page, /^(Too dark \d+ steps|Small feet are too near)/);
  expect((await getState(page)).time).toBeLessThan(0.55);

  // The missing torch, from the first slot.
  await look(page, GAP, 1);
  await page.keyboard.press('1');
  await step(page, 2);
  await clickCenter(page, 'right');
  await step(page, 2 * SECOND);
  expect(await getBlock(page, GAP[0], GAP[1] + 1, GAP[2])).toBe(Block.TORCH);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);

  // Now it lets one sleep, till midnight.
  await look(page, [BX, BY, BZ], 0.02);
  await clickCenter(page, 'right');
  await step(page, 2);
  expect((await getState(page)).time).toBeCloseTo(0.75, 2);
  expect(await flags(page)).toContain('midnight.cold');
  expect(await getBlock(page, BX, BY, BZ)).toBe(Block.AIR);
  await notice(page, says?.midnight?.en);

  // A log, and on till morning.
  await page.keyboard.press('2');
  await step(page, 2);
  await expect(page.locator('.crosshair-hint')).toHaveText('Right click: Put in a log');
  await clickCenter(page, 'right');
  await step(page, 2);
  expect(await getBlock(page, BX, BY, BZ)).toBe(Block.CAMPFIRE);
  await step(page, 2 * SECOND);
  await clickCenter(page, 'right');
  await step(page, 2);
  const state = await getState(page);
  expect(state.time).toBeLessThan(0.1);
  expect(state.health).toBeGreaterThan(20);
  expect(state.progress?.done).toContain(1701);
  expect(await flags(page)).toContain('home.slept');

  // The first half is over: the page of chapter 8, then the open world.
  await expect
    .poll(async () => (await step(page, 30), (await getState(page)).ui.screen))
    .toBe('guide');
  await expect(page.locator('.guide-text')).toHaveText(iron?.intro?.en ?? '?');
  await page.locator('.guide-close').click();
  await expect.poll(async () => (await getState(page)).ui.screen).toBe('play');
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});
