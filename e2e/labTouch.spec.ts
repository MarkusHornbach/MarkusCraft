// Lab 1a: the test lab by touch (layout at 640 × 360, a tapped card) and by controller
// (focus, A on a card, B back).
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { getState, openMenu, untilPlaying } from './game';
import { BUTTON, Pad, focusOn, installFakePads } from './gamepad';
import { TOUCH_DEVICE, withoutFullscreen } from './touch';

const SETTINGS_KEY = 'markuscraft.settings.v1';

/** Stores "Developer tools" on (and a small render distance) before the page loads. */
async function devTools(page: Page): Promise<void> {
  await page.addInitScript((key) => {
    if (window.localStorage.getItem(key) === null) {
      window.localStorage.setItem(
        key,
        JSON.stringify({ renderDistance: 2, mouseSensitivity: 1, fov: 75, devTools: true }),
      );
    }
  }, SETTINGS_KEY);
}

test.describe('touch', () => {
  test.use({ ...TOUCH_DEVICE, viewport: { width: 640, height: 360 } });

  test('Lab 1a AC1.4, AC3.6: the lab screen fits a phone; a tapped card plays', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await withoutFullscreen(page);
    await devTools(page);
    await openMenu(page, '', false);
    await page.locator('.world-lab-button:visible').tap();
    expect((await getState(page)).ui.screen).toBe('lab');
    // The title, the first card and "Back" are in view without scrolling.
    for (const selector of ['.lab-screen .pause-title', '.lab-card >> nth=0', '.lab-back-button']) {
      const box = await page.locator(selector).boundingBox();
      expect(box, selector).not.toBeNull();
      if (!box) continue;
      expect(box.y, selector).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height, selector).toBeLessThanOrEqual(360);
    }
    await expect(page).toHaveScreenshot('lab-screen-touch.png', { maxDiffPixelRatio: 0.05 });
    await page.locator('.lab-card[data-scenario="loot"]').tap();
    await page.waitForFunction(() => !window.__mc.getState().paused);
    const s = await getState(page);
    expect(s.lab?.id).toBe('loot');
    expect(s.touch).toBe(true);
    expect(s.ui.screen).toBe('play');
  });
});

test('Lab 1a AC1.3, AC3.6: the controller opens the lab, B goes back, A on a card plays', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await installFakePads(page);
  await devTools(page);
  await openMenu(page, '', false);
  const pad = new Pad(page);
  await pad.connect();
  await pad.tap(BUTTON.DOWN);
  await focusOn(page, pad, '.world-lab-button');
  await pad.tap(BUTTON.A);
  await page.waitForFunction(() => window.__mc.getState().ui.screen === 'lab');
  // The default focus is the first card.
  expect((await getState(page)).ui.focus).toBe('Hunting');
  await pad.tap(BUTTON.B);
  await page.waitForFunction(() => window.__mc.getState().ui.screen === 'worlds');
  await focusOn(page, pad, '.world-lab-button');
  await pad.tap(BUTTON.A);
  await page.waitForFunction(() => window.__mc.getState().ui.screen === 'lab');
  await pad.tap(BUTTON.DOWN);
  expect((await getState(page)).ui.focus).toBe('Fall damage');
  await pad.tap(BUTTON.A);
  await untilPlaying(page);
  const s = await getState(page);
  expect(s.lab?.id).toBe('fall');
  expect(s.ui.screen).toBe('play');
});
