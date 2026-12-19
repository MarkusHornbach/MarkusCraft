// Guide 1a: the bin asks before it throws anything away (keyboard, mouse, touch, controller).
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { getState, give, inventory, openGame, step } from './game';
import { BUTTON, Pad, focusOn, installFakePads } from './gamepad';
import { TOUCH_DEVICE } from './touch';

const STONE = 3;
const slot = (index: number): string => `.inv-slot[data-index="${index}"]`;

async function screen(page: Page): Promise<string> {
  return (await getState(page)).ui.screen;
}

async function askFor(page: Page, index: number): Promise<void> {
  await page.locator(slot(index)).click();
  await page.locator('.inv-bin').click();
}

test.describe('Guide 1a AC6: the bin asks first', () => {
  test.describe.configure({ timeout: 120_000 });

  test('AC6.1 Adventure, mouse and keyboard: a stack asks, Keep and Esc keep it, Throw away empties the slot', async ({
    page,
  }) => {
    await openGame(page, { mode: 'gathering', progress: 'fresh' });
    await page.evaluate(() => window.__mc.clearInventory());
    await give(page, STONE, 12);
    await page.keyboard.press('KeyE');
    await askFor(page, 0);
    expect(await screen(page)).toBe('trash');
    expect((await getState(page)).ui.trash).toMatchObject({ slot: 0, count: 12 });
    await expect(page.locator('.trash-question')).toHaveText('Throw away 12 Stone?');
    // "Keep" has the focus.
    await expect(page.locator('.trash-keep')).toBeFocused();
    await page.locator('.trash-keep').click();
    expect(await screen(page)).toBe('inventory');
    expect((await inventory(page))[0]).toEqual({ item: STONE, count: 12 });
    // Esc keeps it too.
    await askFor(page, 0);
    await page.keyboard.press('Escape');
    expect(await screen(page)).toBe('inventory');
    expect((await inventory(page))[0]).toEqual({ item: STONE, count: 12 });
    // Tab to "Throw away" and Enter throws it away.
    await askFor(page, 0);
    await page.keyboard.press('Tab');
    await expect(page.locator('.trash-confirm')).toBeFocused();
    await page.keyboard.press('Enter');
    expect(await screen(page)).toBe('inventory');
    expect((await inventory(page))[0]).toBeNull();
  });

  test('AC6.1 a single item asks too, and a click outside keeps it', async ({ page }) => {
    await openGame(page, { mode: 'gathering', progress: 'fresh' });
    await page.evaluate(() => window.__mc.clearInventory());
    await give(page, STONE, 1);
    await page.keyboard.press('KeyE');
    await askFor(page, 0);
    await expect(page.locator('.trash-question')).toHaveText('Throw away Stone?');
    await page.locator('.trash-screen').click({ position: { x: 4, y: 4 } });
    expect(await screen(page)).toBe('inventory');
    expect((await inventory(page))[0]).toEqual({ item: STONE, count: 1 });
    await askFor(page, 0);
    await page.locator('.trash-confirm').click();
    expect((await inventory(page))[0]).toBeNull();
  });

  test('AC6.1 Creative: a bar slot asks first', async ({ page }) => {
    await openGame(page, { mode: 'creative' });
    await page.evaluate((item) => window.__mc.submit({ kind: 'setBarSlot', slot: 0, item }), STONE);
    await page.keyboard.press('KeyE');
    await askFor(page, 0);
    expect(await screen(page)).toBe('trash');
    await page.locator('.trash-keep').click();
    expect((await inventory(page))[0]).toMatchObject({ item: STONE });
    await askFor(page, 0);
    await page.locator('.trash-confirm').click();
    expect((await inventory(page))[0]).toBeNull();
  });

  test('AC6.1 controller: A on the bin asks, A on "Keep" keeps, B keeps, A on "Throw away" throws', async ({
    page,
  }) => {
    await installFakePads(page);
    await openGame(page, { mode: 'gathering', progress: 'fresh' });
    await page.evaluate(() => window.__mc.clearInventory());
    await give(page, STONE, 5);
    const pad = new Pad(page);
    await pad.connect();
    await pad.tap(BUTTON.Y);
    await focusOn(page, pad, slot(0));
    await pad.tap(BUTTON.A);
    await focusOn(page, pad, '.inv-bin');
    await pad.tap(BUTTON.A);
    expect(await screen(page)).toBe('trash');
    expect((await getState(page)).ui.focus).toBe('Keep');
    await pad.tap(BUTTON.A);
    expect(await screen(page)).toBe('inventory');
    expect((await inventory(page))[0]).toEqual({ item: STONE, count: 5 });
    // B keeps it as well.
    await focusOn(page, pad, slot(0));
    await pad.tap(BUTTON.A);
    await focusOn(page, pad, '.inv-bin');
    await pad.tap(BUTTON.A);
    await pad.tap(BUTTON.B);
    expect(await screen(page)).toBe('inventory');
    expect((await inventory(page))[0]).toEqual({ item: STONE, count: 5 });
    await focusOn(page, pad, slot(0));
    await pad.tap(BUTTON.A);
    await focusOn(page, pad, '.inv-bin');
    await pad.tap(BUTTON.A);
    await focusOn(page, pad, '.trash-confirm');
    await pad.tap(BUTTON.A);
    expect((await inventory(page))[0]).toBeNull();
  });

  test('AC6.2 a slot that changes while the question is open closes it and keeps the items', async ({
    page,
  }) => {
    await openGame(page, { mode: 'gathering', progress: 'fresh' });
    await page.evaluate(() => window.__mc.clearInventory());
    await give(page, STONE, 12);
    await page.keyboard.press('KeyE');
    await askFor(page, 0);
    expect(await screen(page)).toBe('trash');
    await give(page, STONE, 1);
    await step(page, 1);
    expect(await screen(page)).toBe('inventory');
    expect((await inventory(page))[0]).toEqual({ item: STONE, count: 13 });
  });
});

test.describe('Guide 1a AC6.1 touch', () => {
  test.use(TOUCH_DEVICE);

  test('a tap on the bin asks; "Throw away" by tap empties the slot', async ({ page }) => {
    test.setTimeout(120_000);
    await openGame(page, { mode: 'gathering', progress: 'fresh', touch: true });
    await page.evaluate(() => window.__mc.clearInventory());
    await give(page, STONE, 3);
    await page.locator('.touch-bag').tap();
    await page.locator(slot(0)).tap();
    await page.locator('.inv-bin').tap();
    expect(await screen(page)).toBe('trash');
    await page.locator('.trash-keep').tap();
    expect((await inventory(page))[0]).toEqual({ item: STONE, count: 3 });
    await page.locator(slot(0)).tap();
    await page.locator('.inv-bin').tap();
    await page.locator('.trash-confirm').tap();
    expect((await inventory(page))[0]).toBeNull();
  });
});
