// Phase 9 part B1: the hearts and the breath bar on screen: references and the layout at
// phone and desktop sizes, mouse and touch (AC4.1, AC4.2), and the death overlay.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { createWorld, getState, openGame, openMenu, setPlayer, whenIdle } from './game';
import { openTouchAdventure } from './radar';
import { TOUCH_DEVICE } from './touch';

interface Box {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

function overlap(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

async function boxes(page: Page, selector: string): Promise<Box[]> {
  return page.evaluate((sel) => {
    const out: Box[] = [];
    for (const node of document.querySelectorAll<HTMLElement>(sel)) {
      const r = node.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && getComputedStyle(node).visibility !== 'hidden') {
        out.push({ name: node.className, x: r.x, y: r.y, width: r.width, height: r.height });
      }
    }
    return out;
  }, selector);
}

/** The real loop stops, then the hearts show 13 of 20 and the breath bar 40 %. */
async function showHurt(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.__mc.suspendFrames(true);
    window.__mc.setHealth(13);
    window.__mc.setBreath(0.4);
  });
}

/** Neither hearts nor breath bar overlap the bar, a touch control, the tracker or a notice. */
async function expectClear(page: Page, size: { width: number; height: number }): Promise<void> {
  const health = await boxes(page, '.health-hearts, .health-breath');
  expect(health.length).toBe(2);
  for (const box of health) {
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    for (const other of await boxes(
      page,
      '.hotbar, .touch-button, .touch-menu, .touch-stick, .task-tracker, .net-notice, .radar-circle',
    )) {
      expect(overlap(box, other), `${box.name} / ${other.name}`).toBe(false);
    }
  }
}

const SIZES = [
  { width: 640, height: 360 },
  { width: 844, height: 390 },
  { width: 1280, height: 720 },
];

test.describe('mouse', () => {
  for (const size of SIZES) {
    test(`Phase 9B1 AC4.2: mouse ${size.width} × ${size.height}: the hearts are clear of the bar and the tracker`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await openMenu(page, '?seed=1337&time=0.25');
      await createWorld(page, { mode: 'gathering' });
      await showHurt(page);
      await expectClear(page, size);
      const [hearts] = await boxes(page, '.health-hearts');
      const [bar] = await boxes(page, '.hotbar');
      if (size.width > 760) {
        // Beside the bar on its left, on its baseline.
        expect(hearts.x + hearts.width).toBeLessThanOrEqual(bar.x);
        const [breath] = await boxes(page, '.health-breath');
        expect(breath.y + breath.height).toBeCloseTo(bar.y + bar.height, 0);
      } else {
        // Above the bar's left end.
        expect(hearts.y + hearts.height).toBeLessThanOrEqual(bar.y);
        expect(Math.abs(hearts.x - bar.x)).toBeLessThanOrEqual(1);
      }
      if (size.width === 1280) {
        await page.locator('canvas.game-canvas').evaluate((node) => {
          (node as HTMLElement).style.visibility = 'hidden';
        });
        await expect(page).toHaveScreenshot('hud-health.png', {
          clip: { x: 0, y: size.height - 140, width: size.width, height: 140 },
          maxDiffPixelRatio: 0.02,
        });
      }
    });
  }
});

test.describe('touch', () => {
  test.use(TOUCH_DEVICE);
  for (const size of SIZES) {
    test(`Phase 9B1 AC4.1 AC4.2: touch ${size.width} × ${size.height}: above the bar's left end, clear of every control`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await openTouchAdventure(page);
      await showHurt(page);
      await expectClear(page, size);
      const [hearts] = await boxes(page, '.health-hearts');
      const [bar] = await boxes(page, '.hotbar');
      expect(hearts.y + hearts.height).toBeLessThanOrEqual(bar.y);
      expect(Math.abs(hearts.x - bar.x)).toBeLessThanOrEqual(1);
      if (size.width === 844) {
        await page.locator('canvas.game-canvas').evaluate((node) => {
          (node as HTMLElement).style.visibility = 'hidden';
        });
        // The radar circle's entries depend on the chunks loaded so far: not part of it.
        await expect(page).toHaveScreenshot('hud-health-phone.png', {
          mask: [page.locator('.radar-circle')],
          maxDiffPixelRatio: 0.02,
        });
      }
    });
  }
});

test('Phase 9B1 AC4.1: the death overlay names the cause', async ({ page }) => {
  await openGame(page, { mode: 'gathering', health: 'on' });
  const start = (await getState(page)).player;
  await setPlayer(page, { x: start.x, y: start.y + 40, z: start.z });
  await page.evaluate(() => {
    for (let i = 0; i < 400 && !window.__mc.getState().dead; i++) window.__mc.step(1);
  });
  expect((await getState(page)).dead).toBe(true);
  await whenIdle(page);
  await expect(page.locator('.death-overlay')).toHaveText('You fell too far');
  // The flash of the landing (wall-clock) is not part of the picture.
  await expect(page.locator('.hurt-flash.visible')).toHaveCount(0);
  await expect(page).toHaveScreenshot('death-overlay.png', { maxDiffPixelRatio: 0.02 });
});

/** Whether each of the four strips of heart `index` is filled (red) at its middle row. */
async function strips(page: Page, index: number): Promise<boolean[]> {
  return page.evaluate((i) => {
    const heart = document.querySelectorAll<HTMLCanvasElement>('.health-heart')[i];
    const s = heart.width;
    // A copy read once, so the heart's own context is never read back.
    const copy = document.createElement('canvas');
    copy.width = s;
    copy.height = s;
    const ctx = copy.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('no context');
    ctx.drawImage(heart, 0, 0);
    const data = ctx.getImageData(0, 0, s, s).data;
    // The strips' middles (borders at about 5.2, 8 and 10.8 of 16), below the light spot.
    return [3.2, 6.6, 9.4, 12.6].map((x) => {
      const o = (Math.round(0.56 * s) * s + Math.round((x / 16) * s)) * 4;
      const [r, g, b] = [data[o], data[o + 1], data[o + 2]];
      return r > 150 && r > g * 2 && r > b * 2;
    });
  }, index);
}

test('Polish 3 AC1.2: a heart drains right to left in strips: 19 empties the fifth heart’s right strip, 13 fills the fourth’s left one', async ({
  page,
}) => {
  await openGame(page, { mode: 'gathering', health: 'on' });
  await page.evaluate(() => window.__mc.setHealth(19));
  await page.evaluate(() => window.__mc.step(1));
  expect(await strips(page, 4)).toEqual([true, true, true, false]);
  expect(await strips(page, 3)).toEqual([true, true, true, true]);
  await page.evaluate(() => window.__mc.setHealth(13));
  await page.evaluate(() => window.__mc.step(1));
  expect(await strips(page, 3)).toEqual([true, false, false, false]);
  expect(await strips(page, 2)).toEqual([true, true, true, true]);
  expect(await strips(page, 4)).toEqual([false, false, false, false]);
  await expect(page.locator('.health-count')).toHaveText('13 / 20');
});
