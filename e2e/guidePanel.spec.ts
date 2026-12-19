// Guide 1a: the chapter panel, the ending, the tracked task's notice and the quest book, on the
// neutral test story `kit-guide` (scenario `guide-quest`).
import type { Page } from '@playwright/test';
import { layoutOf } from '../src/story/baseLayout';
import { KIT_GUIDE } from '../src/story/testStories';
import { expect, test } from './fixtures';
import { getState, openGame, step, submit, untilFrames, whenIdle } from './game';
import { BUTTON, Pad, installFakePads } from './gamepad';
import { withoutFullscreen } from './touch';

const W6 = (() => {
  const m = layoutOf(KIT_GUIDE).markers.get('pad.w6');
  if (!m) throw new Error('pad.w6');
  return { x: m.from[0], y: m.from[1], z: m.from[2] };
})();

async function openQuest(page: Page): Promise<void> {
  await page.goto('/?test=1&lab=guide-quest');
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
    timeout: 60_000,
  });
}

/** The last plank of the wall: finishes chapter one. */
async function placeLast(page: Page): Promise<void> {
  expect(await submit(page, { kind: 'place', ...W6, slot: 0 })).toBe(true);
  await step(page, 2);
}

async function screen(page: Page): Promise<string> {
  return (await getState(page)).ui.screen;
}

test('Guide 1a AC2.1: finishing a chapter opens its panel over the running game; Esc, Close, a click outside close it', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openQuest(page);
  expect(await screen(page)).toBe('play');
  await placeLast(page);
  expect(await screen(page)).toBe('guide');
  const guide = (await getState(page)).ui.guide;
  expect(guide?.title).toBe('Test chapter: second');
  expect(guide?.text).toContain('wood and animals');
  expect(guide?.tasks.map((t) => t.label)).toEqual([
    'Test task: mine 6 logs',
    'Test task: hunt a Tufthop',
  ]);
  // The game runs while the panel is open: the day moves.
  const before = (await getState(page)).time;
  await step(page, 30);
  expect((await getState(page)).time).not.toBe(before);

  await page.keyboard.press('Escape');
  expect(await screen(page)).toBe('play');
  // Reopen from the quest book, close with "Close", then by a click outside.
  await page.keyboard.press('KeyE');
  await page.locator('.inventory-tab[data-tab="tasks"]').click();
  await page.locator('.tasks-chapter-page').click();
  expect(await screen(page)).toBe('guide');
  await page.locator('.guide-close').click();
  expect(await screen(page)).toBe('inventory');
  await page.locator('.tasks-chapter-page').click();
  await page.locator('.guide-screen').click({ position: { x: 4, y: 4 } });
  expect(await screen(page)).toBe('inventory');
});

test('Guide 1a AC2.1: the controller closes the panel with B', async ({ page }) => {
  test.setTimeout(120_000);
  await installFakePads(page);
  await openQuest(page);
  const pad = new Pad(page);
  await pad.connect();
  await placeLast(page);
  expect(await screen(page)).toBe('guide');
  await pad.tap(BUTTON.B);
  await expect.poll(() => screen(page)).toBe('play');
});

test('Guide 1a AC2.3: while hurt the panel waits; it opens once calm', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/?test=1&lab=guide-quest&health=on');
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady());
  await page.evaluate(() => window.__mc.hurt('fall', 8));
  await step(page, 1);
  await placeLast(page);
  // 3 s later (the player was hurt 4 s of simulation time ago at most 3 s ago): still waiting.
  await step(page, 120);
  expect(await screen(page)).toBe('play');
  // Calm: more than 4 s after the damage.
  await step(page, 180);
  expect(await screen(page)).toBe('guide');
  expect((await getState(page)).ui.guide?.title).toBe('Test chapter: second');
});

test('Guide 1a AC3.1: the tracked task says its title and first sentence once', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openQuest(page);
  const seen: string[] = [];
  const read = async () => {
    const n = (await getState(page)).progress?.notice;
    if (n && !seen.includes(n)) seen.push(n);
  };
  await placeLast(page);
  await read();
  // Close the panel; the queue goes on showing its lines.
  await page.keyboard.press('Escape');
  const wanted = 'Test task: mine 6 logs – Cut 6 logs from the trees.';
  for (let i = 0; i < 60 && !seen.includes(wanted); i++) {
    await step(page, 60);
    await read();
  }
  expect(seen).toContain('Task done: Test task: build the wall · +10 XP');
  expect(seen).toContain(wanted);
  expect(seen.filter((s) => s.startsWith('Test task: mine 6 logs –'))).toHaveLength(1);
});

test('Guide 1a AC2.2: a new story world opens its first page, a reload of it does not', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openGame(page, { story: 'kit-guide', save: true, world: 'GuideNew' });
  await expect.poll(async () => screen(page)).toBe('guide');
  expect((await getState(page)).ui.guide?.title).toBe('Test chapter: first');
  await page.keyboard.press('Escape');
  expect(await screen(page)).toBe('play');
  await page.evaluate(() => window.__mc.save());
  await page.evaluate(() => window.__mc.openWorld('GuideNew', 1337, 'gathering'));
  await whenIdle(page);
  await step(page, 30);
  expect(await screen(page)).toBe('play');
});

test.describe('Guide 1a AC2.5: the panel on a phone', () => {
  test.use({ viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true });

  test('a 400-character intro and six task titles show at 640 × 360 without scrolling', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await withoutFullscreen(page);
    // Outside test mode (the real view size): the lab opens in the pause menu.
    await page.addInitScript(() => {
      window.localStorage.setItem(
        'markuscraft.settings.v1',
        JSON.stringify({ renderDistance: 2, mouseSensitivity: 1, fov: 75 }),
      );
    });
    await page.goto('/?lab=guide-quest');
    await page.waitForFunction(() => window.__mc?.getState().ui.screen === 'pause', null, {
      timeout: 60_000,
    });
    await page.locator('.pause-screen .play-button').tap();
    await page.waitForFunction(() => !window.__mc.getState().paused);
    const intro = `${'This is a long intro for the phone test. '.repeat(10)}`.slice(0, 400);
    await page.evaluate((text) => {
      window.__mc.showGuidePanel({
        title: 'Test chapter: the longest title of the book',
        text,
        tasks: [1, 2, 3, 4, 5, 6].map((n) => ({ label: `Test task number ${n}: do something` })),
      });
    }, intro);
    const panel = page.locator('.guide-panel');
    await expect(panel).toBeVisible();
    const box = await panel.boundingBox();
    expect(box).not.toBeNull();
    if (!box) return;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(360);
    expect(box.x + box.width).toBeLessThanOrEqual(640);
    const scrolls = await page
      .locator('.guide-screen')
      .evaluate((node) => node.scrollHeight > node.clientHeight);
    expect(scrolls).toBe(false);
    const close = await page.locator('.guide-close').boundingBox();
    expect(close?.height ?? 0).toBeGreaterThanOrEqual(32);
    // The world behind the panel and the notice are not part of this reference.
    await page.locator('canvas.game-canvas').evaluate((node) => {
      (node as HTMLElement).style.visibility = 'hidden';
    });
    await page.locator('.progress-notice').evaluate((node) => {
      (node as HTMLElement).style.visibility = 'hidden';
    });
    await untilFrames(page, 2);
    // Text only: CI's font renders about 6 % of the pixels differently; the box checks above
    // guard the layout.
    await expect(page).toHaveScreenshot('guide-panel-touch.png', { maxDiffPixelRatio: 0.1 });
  });
});
