// Item attributes on screen (Phase 9 part E1, AC4.2): the hotbar label and the info line
// of the inventory and the chest screen, with the mouse, the controller and a finger.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { chestAhead, chestSlot } from './chests';
import { clickCenter, give, openGame, step } from './game';
import { BUTTON, Pad, focusOn, installFakePads } from './gamepad';
import { TOUCH_DEVICE, centerOf, openTouchGame } from './touch';

const DIRT = 2;
const COOKED_MEAT = 269;
const IRON_SWORD = 275;

test.describe.configure({ timeout: 120_000 });

const hotbarLabel = (page: Page) => page.evaluate(() => window.__mc.hotbarLabel());
const infoLine = (page: Page) => page.evaluate(() => window.__mc.infoLine());
const slot = (index: number): string => `.inv-slot[data-index="${index}"]`;

/** The world with a dirt stack, the iron sword and cooked meat in the bar's slots 1–3. */
async function stock(page: Page): Promise<void> {
  await page.evaluate(() => window.__mc.clearInventory());
  await give(page, DIRT, 10);
  await give(page, IRON_SWORD, 1);
  await give(page, COOKED_MEAT, 4);
}

test('Phase 9E1 AC4.2: the hotbar label names the iron sword with its damage and reach (Balance 1a)', async ({
  page,
}) => {
  await openGame(page, { mode: 'gathering' });
  await stock(page);
  await page.keyboard.press('Digit2');
  await step(page, 1);
  expect(await hotbarLabel(page)).toBe('Iron sword · Damage 8 · Reach 3');
  await expect(page.locator('.hotbar-label')).toHaveText('Iron sword · Damage 8 · Reach 3');
  await page.keyboard.press('Digit1');
  await step(page, 1);
  expect(await hotbarLabel(page)).toBe('Dirt');
});

test('Phase 9E1 AC4.2: hovering a slot shows its line; the line keeps its height when empty', async ({
  page,
}) => {
  await openGame(page, { mode: 'gathering' });
  await stock(page);
  await page.keyboard.press('KeyE');
  const line = page.locator('.inventory-screen .info-line');
  await expect(line).toBeVisible();
  const empty = await line.boundingBox();
  expect(await infoLine(page)).toBe('');
  expect(empty?.height).toBeGreaterThan(10);
  const slotBox = await page.locator(slot(2)).boundingBox();
  await page.locator(slot(2)).hover();
  expect(await infoLine(page)).toBe('Cooked meat · Heals 6');
  await expect(line).toHaveText('Cooked meat · Heals 6');
  // Neither the line nor the slots moved.
  expect(await line.boundingBox()).toEqual(empty);
  expect(await page.locator(slot(2)).boundingBox()).toEqual(slotBox);
  // An empty slot: the line is empty, and keeps its height.
  await page.locator(slot(20)).hover();
  expect(await infoLine(page)).toBe('');
  expect((await line.boundingBox())?.height).toBe(empty?.height);
  await page.keyboard.press('KeyE');
  expect(await infoLine(page)).toBe('');
});

test('Phase 9E1 AC4.2: the controller focus shows the line', async ({ page }) => {
  await installFakePads(page);
  await openGame(page, { mode: 'gathering' });
  const pad = new Pad(page);
  await pad.connect();
  await stock(page);
  await pad.tap(BUTTON.Y);
  await focusOn(page, pad, slot(2));
  expect(await infoLine(page)).toBe('Cooked meat · Heals 6');
  await focusOn(page, pad, slot(1));
  expect(await infoLine(page)).toBe('Iron sword · Damage 8 · Reach 3');
});

test('Phase 9E1 AC4.2: the chest screen has the line too', async ({ page }) => {
  await openGame(page, { mode: 'gathering' });
  await chestAhead(page, [[COOKED_MEAT, 3]]);
  await clickCenter(page, 'right');
  await step(page, 1);
  await expect(page.locator('.chest-screen')).toBeVisible();
  // The placed chest left slot 0 empty; the meat went there.
  await chestSlot(page, 'player', 0).hover();
  expect(await infoLine(page)).toBe('Cooked meat · Heals 6');
  await expect(page.locator('.chest-screen .info-line')).toHaveText('Cooked meat · Heals 6');
});

test.describe('touch', () => {
  test.use(TOUCH_DEVICE);

  test('Phase 9E1 AC4.2: touching a slot on a phone shows the line', async ({ page }) => {
    const fingers = await openTouchGame(page, { mode: 'gathering' });
    await stock(page);
    const bag = await centerOf(page, '.touch-bag');
    await fingers.tap(1, bag.x, bag.y);
    await expect(page.locator('.inventory-screen')).toBeVisible();
    const meat = await centerOf(page, slot(2));
    await fingers.tap(2, meat.x, meat.y);
    expect(await infoLine(page)).toBe('Cooked meat · Heals 6');
  });
});
