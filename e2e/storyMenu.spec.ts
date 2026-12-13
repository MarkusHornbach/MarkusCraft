// Story 1b AC2.7: the public "Story" entry of the world menu: the view, Start, Back, mouse, touch, pad.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import {
  backToWorlds,
  createWorld,
  getState,
  openMenu,
  pauseWithMouse,
  untilPlaying,
} from './game';
import { BUTTON, Pad, focusOn, installFakePads } from './gamepad';
import { TOUCH_DEVICE, withoutFullscreen } from './touch';

// Worlds are created and opened under slow software rendering.
test.describe.configure({ timeout: 180_000 });

const NAME = 'Beacon of Hollin Vale';

/** The view lists exactly the listed stories: one card, `story-1`, with its line. */
async function expectOneCard(page: Page): Promise<void> {
  await expect(page.locator('.world-tales')).toBeVisible();
  const cards = page.locator('.world-tale');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toHaveAttribute('data-story', 'story-1');
  await expect(cards.first().locator('.world-tale-name')).toHaveText(NAME);
  await expect(cards.first().locator('.world-tale-blurb')).toHaveText(
    'A short tale for one player, about half an hour to an hour.',
  );
}

test('Story 1b AC2.7: "Story" lists one card; Back returns; Start creates and plays the story world (mouse)', async ({
  page,
}) => {
  await openMenu(page);
  // No world stored: the form shows, "Story" is in its row; the test stories are not offered.
  await expect(page.locator('.world-form')).toBeVisible();
  await expect(page.locator('.world-story-button')).toHaveCount(0);
  await page.locator('.world-tales-button').click();
  await expectOneCard(page);
  await page.locator('.world-tales-back').click();
  await expect(page.locator('.world-form')).toBeVisible();

  await page.locator('.world-tales-button').click();
  await page.locator('.world-tale-start').click();
  await untilPlaying(page);
  const s = await getState(page);
  expect(s.world?.name).toBe(NAME);
  expect(s.story).toEqual({ id: 'story-1', name: NAME, version: 1 });
  expect(s.mode).toBe('gathering');

  // Back in the list: the world's line, "Story" beside "New world", Back to the list.
  await pauseWithMouse(page);
  await backToWorlds(page);
  await expect(page.locator('.world-row-mode').first()).toHaveText(`Story · ${NAME}`);
  const row = page.locator('.world-list-view .world-buttons');
  await expect(row.locator('.world-tales-button')).toBeVisible();
  const labels = await row.locator('button').allTextContents();
  expect(labels.indexOf('Story')).toBe(labels.indexOf('New world') + 1);
  await row.locator('.world-tales-button').click();
  await expectOneCard(page);
  await page.locator('.world-tales-back').click();
  await expect(page.locator('.world-list-view')).toBeVisible();
});

test('Story 1b AC2.7: the controller opens the view, starts on "Start", B goes back, A plays', async ({
  page,
}) => {
  await installFakePads(page);
  await openMenu(page);
  await createWorld(page);
  await pauseWithMouse(page);
  await backToWorlds(page);
  const pad = new Pad(page);
  await pad.connect();
  // The first press makes the pad the active source; B does nothing on the list.
  await pad.tap(BUTTON.B);
  await focusOn(page, pad, '.world-tales-button');
  expect((await getState(page)).ui.focus).toBe('Story');
  await pad.tap(BUTTON.A);
  await expectOneCard(page);
  expect((await getState(page)).ui.focus).toBe('Start');
  await pad.tap(BUTTON.B);
  await expect(page.locator('.world-list-view')).toBeVisible();
  await focusOn(page, pad, '.world-tales-button');
  await pad.tap(BUTTON.A);
  await expect(page.locator('.world-tales')).toBeVisible();
  await pad.tap(BUTTON.A);
  await untilPlaying(page);
  expect((await getState(page)).story?.id).toBe('story-1');
});

test.describe('touch', () => {
  test.use({ ...TOUCH_DEVICE, viewport: { width: 640, height: 360 } });

  test('Story 1b AC2.7: the view fits 640 × 360 (reference story-menu), Back and Start by tap', async ({
    page,
  }) => {
    await withoutFullscreen(page);
    await openMenu(page);
    await page.locator('.world-tales-button').tap();
    await expectOneCard(page);
    // The whole view (heading, card, Back) lies on screen without scrolling.
    const fits = await page.evaluate(() => {
      const view = document.querySelector('.world-tales')?.getBoundingClientRect();
      return view !== undefined && view.top >= 0 && view.bottom <= 360 && view.right <= 640;
    });
    expect(fits).toBe(true);
    const start = await page.locator('.world-tale-start').boundingBox();
    expect(start?.height ?? 0).toBeGreaterThanOrEqual(48);
    await expect(page).toHaveScreenshot('story-menu.png', { maxDiffPixelRatio: 0.05 });
    await page.locator('.world-tales-back').tap();
    await expect(page.locator('.world-form')).toBeVisible();
    await page.locator('.world-tales-button').tap();
    await page.locator('.world-tale-start').tap();
    await untilPlaying(page);
    expect((await getState(page)).story?.id).toBe('story-1');
  });
});
