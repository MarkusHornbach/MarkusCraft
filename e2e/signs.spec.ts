// Kit 1c: signs (scenario `signs`): the sign panel by mouse, touch and controller (AC3.3),
// reading sign A changes sign B's text (AC3.4), the panel on a phone and the browser's Back.
import type { Page } from '@playwright/test';
import { faceCell } from './chests';
import { expect, test } from './fixtures';
import { clickCenter, getState, step, whenIdle } from './game';
import { BUTTON, Pad, installFakePads } from './gamepad';
import { TOUCH_DEVICE, withoutFullscreen } from './touch';

/** `kit-signs`' sign cells (markers `signs.a`, `signs.blank`, `signs.b`). */
const SIGN_A = { x: 3, y: 55, z: -2 };
const BLANK = { x: 5, y: 55, z: -2 };
const SIGN_B = { x: 7, y: 55, z: -2 };

const TEXT_B_BEFORE = ['Test text: read sign A first.'];
const TEXT_B_AFTER = ['Test text: sign A was read.'];
const TEXT_A = ['Test text: this is sign A.', 'Reading it sets a flag.'];

async function openSigns(page: Page, query = ''): Promise<void> {
  await page.goto(`/?test=1&lab=signs${query}`);
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
    timeout: 60_000,
  });
}

/** The scenario's stand cell (the player's feet), facing one sign. */
async function face(page: Page, sign: { x: number; y: number; z: number }): Promise<void> {
  const p = (await getState(page)).player;
  await faceCell(page, { x: Math.floor(p.x), y: Math.floor(p.y), z: Math.floor(p.z) }, sign);
}

async function ui(page: Page) {
  return (await getState(page)).ui;
}

test('Kit 1c AC3.3, AC3.4: signs by mouse: right click reads; A changes B; Esc, Close, E and a click outside close', async ({
  page,
}) => {
  await openSigns(page);
  const panel = page.locator('.sign-screen');
  const hint = page.locator('.crosshair-hint');
  await face(page, SIGN_B);
  await expect(hint).toHaveText('Right click: Read');
  await clickCenter(page, 'right');
  await step(page, 1);
  await expect(panel).toBeVisible();
  expect((await ui(page)).sign).toEqual({
    ...SIGN_B,
    title: 'Test sign B',
    lines: TEXT_B_BEFORE,
  });
  expect((await ui(page)).screen).toBe('sign');
  await expect(page.locator('.sign-title')).toHaveText('Test sign B');
  await expect(page.locator('.sign-line')).toHaveText(TEXT_B_BEFORE);
  // The HUD is hidden, and nothing was placed against the sign.
  await expect(page.locator('.hud .crosshair')).toBeHidden();
  expect((await getState(page)).flags).toEqual(['b.read']);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  expect((await ui(page)).screen).toBe('play');

  // Sign A sets its flag; "Close" closes.
  await face(page, SIGN_A);
  await clickCenter(page, 'right');
  await step(page, 1);
  expect((await ui(page)).sign?.lines).toEqual(TEXT_A);
  expect((await getState(page)).flags).toEqual(['a.read', 'b.read']);
  await page.locator('.sign-close').click();
  await expect(panel).toBeHidden();

  // Kit 1c AC3.4: sign B now has its other text; E closes.
  await face(page, SIGN_B);
  await clickCenter(page, 'right');
  await step(page, 1);
  await expect(page.locator('.sign-line')).toHaveText(TEXT_B_AFTER);
  await page.keyboard.press('KeyE');
  await expect(panel).toBeHidden();
  expect((await ui(page)).screen).toBe('play');

  // A board without an entry: the block's name and "Nothing is written here."; a click
  // outside the panel closes it.
  await face(page, BLANK);
  await clickCenter(page, 'right');
  await step(page, 1);
  expect((await ui(page)).sign).toMatchObject({
    title: 'Sign board',
    lines: ['Nothing is written here.'],
  });
  await page.mouse.click(8, 8);
  await expect(panel).toBeHidden();
  // Both tasks of the book are done; no block changed.
  expect((await getState(page)).progress?.done).toEqual(expect.arrayContaining([1000, 1001]));
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test('Kit 1c AC3.3: the panel closes when the player walks out of reach; a refused read opens nothing', async ({
  page,
}) => {
  await openSigns(page);
  await face(page, SIGN_A);
  await clickCenter(page, 'right');
  await step(page, 1);
  expect((await ui(page)).screen).toBe('sign');
  const p = (await getState(page)).player;
  await page.evaluate((z) => window.__mc.setPlayer({ z }), p.z + 8);
  await step(page, 2);
  expect((await ui(page)).screen).toBe('play');
  // A sign beyond reach: `reach`, and no panel.
  const answer = await page.evaluate((c) => window.__mc.submit({ kind: 'read', ...c }), SIGN_A);
  expect(answer).toEqual({ ok: false, reason: 'reach' });
  expect((await ui(page)).screen).toBe('play');
});

test.describe('touch', () => {
  test.use(TOUCH_DEVICE);

  test('Kit 1c AC3.3: touch: the place button reads; a tap outside and Close close', async ({
    page,
  }) => {
    await openSigns(page, '&touch=1');
    const panel = page.locator('.sign-screen');
    await face(page, SIGN_A);
    await expect(page.locator('.crosshair-hint')).toHaveText('Place: Read');
    await page.locator('.touch-place').tap();
    await step(page, 1);
    await expect(panel).toBeVisible();
    // The touch controls are covered while the panel is open.
    await expect(page.locator('.touch-hud')).toHaveClass(/covered/);
    await page.touchscreen.tap(10, 10);
    await expect(panel).toBeHidden();
    await expect(page.locator('.touch-hud')).not.toHaveClass(/covered/);
    await page.locator('.touch-place').tap();
    await step(page, 1);
    await expect(panel).toBeVisible();
    // The tap on the panel itself does not close it.
    await page.locator('.sign-title').tap();
    await expect(panel).toBeVisible();
    await page.locator('.sign-close').tap();
    await expect(panel).toBeHidden();
    expect((await ui(page)).screen).toBe('play');
  });
});

test('Kit 1c AC3.3: controller: LT reads; the focus is on Close; B, Y and A close', async ({
  page,
}) => {
  await installFakePads(page);
  await openSigns(page);
  const pad = new Pad(page);
  await pad.connect();
  await face(page, SIGN_A);
  for (const button of [BUTTON.B, BUTTON.Y, BUTTON.A]) {
    await pad.tap(BUTTON.LT);
    await step(page, 1);
    await whenIdle(page);
    expect((await ui(page)).screen, `before ${button}`).toBe('sign');
    expect((await ui(page)).focus).toBe('Close');
    await pad.tap(button);
    await step(page, 1);
    expect((await ui(page)).screen, `after ${button}`).toBe('play');
  }
});

test('Kit 1c AC3.3: matches the sign-panel reference (mouse)', async ({ page }) => {
  await openSigns(page);
  await face(page, SIGN_A);
  await clickCenter(page, 'right');
  await step(page, 1);
  await whenIdle(page);
  expect((await ui(page)).screen).toBe('sign');
  await expect(page).toHaveScreenshot('sign-panel.png');
});

test.describe('phone', () => {
  test.use({ ...TOUCH_DEVICE, viewport: { width: 640, height: 360 } });

  test("Kit 1c AC3.3: on a 640 × 360 phone the panel's eight lines fit without scrolling; Back closes it", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await withoutFullscreen(page);
    // Outside test mode (the real view size and the browser Back guard): the lab opens in
    // the pause menu.
    await page.addInitScript(() => {
      window.localStorage.setItem(
        'markuscraft.settings.v1',
        JSON.stringify({ renderDistance: 2, mouseSensitivity: 1, fov: 75 }),
      );
    });
    await page.goto('/?lab=signs');
    await page.waitForFunction(() => window.__mc?.getState().ui.screen === 'pause', null, {
      timeout: 60_000,
    });
    await page.locator('.pause-screen .play-button').tap();
    await page.waitForFunction(() => !window.__mc.getState().paused);
    await page.waitForFunction(() => window.__mc.getState().player.onGround);
    // A long text: sign B's panel with eight full lines, shown by the panel itself.
    await expect
      .poll(() => page.evaluate((c) => window.__mc.submit({ kind: 'read', ...c })?.ok, SIGN_A), {
        timeout: 15_000,
      })
      .toBe(true);
    await page.waitForFunction(() => window.__mc.getState().ui.screen === 'sign');
    await page.evaluate(() => {
      const lines = document.querySelector('.sign-lines');
      if (!lines) return;
      const longest = 'Test text: a line of forty-eight characters ....';
      lines.replaceChildren(
        ...Array.from({ length: 8 }, () => {
          const p = document.createElement('p');
          p.className = 'sign-line';
          p.textContent = longest;
          return p;
        }),
      );
    });
    expect(await page.locator('.sign-line').count()).toBe(8);
    for (const selector of ['.sign-title', '.sign-line >> nth=7', '.sign-close']) {
      const box = await page.locator(selector).boundingBox();
      expect(box, selector).not.toBeNull();
      if (!box) continue;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(640);
      expect(box.y + box.height).toBeLessThanOrEqual(360);
    }
    // Every line on one row: 48 characters fit the panel's width.
    const rows = await page
      .locator('.sign-line')
      .evaluateAll((nodes) => nodes.map((n) => Math.round(n.getBoundingClientRect().height)));
    expect(new Set(rows).size).toBe(1);
    const scrolls = await page
      .locator('.sign-screen')
      .evaluate((node) => node.scrollHeight > node.clientHeight);
    expect(scrolls).toBe(false);
    // The browser's Back acts as B: the panel closes and the game goes on.
    await page.waitForFunction(() => window.history.state !== null);
    await page.goBack();
    await page.waitForFunction(() => window.__mc.getState().ui.screen !== 'sign');
    expect((await getState(page)).ui.screen).toBe('play');
    expect((await getState(page)).paused).toBe(false);
  });
});
