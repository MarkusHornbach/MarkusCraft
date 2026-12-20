// The Map tab (Phase 8 part B1, AC4): the fourth tab, locked text, terrain, veins, legend.
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { getState, openGame, setPlayer, step, whenIdle } from './game';
import { holdPickaxe, mineCell, openTouchAdventure, veinAt } from './radar';
import { TOUCH_DEVICE } from './touch';

const ADVENTURE = { mode: 'gathering', terrain: 'balanced', trees: 'few' } as const;

async function mapOf(page: Page) {
  const map = (await getState(page)).map;
  if (!map) throw new Error('the Map tab is not open');
  return map;
}

async function openMap(page: Page): Promise<void> {
  await page.keyboard.press('KeyE');
  await page.locator('.inventory-tab[data-tab="map"]').click();
  await expect.poll(async () => (await getState(page)).ui.tab).toBe('map');
  await step(page, 20);
}

/** Free room in the inventory header: its width minus what its parts need. */
function headerSlack(page: Page): Promise<number> {
  return page.evaluate(() => {
    const header = document.querySelector<HTMLElement>('.inventory-header');
    if (!header) return -1;
    const parts = [...header.children] as HTMLElement[];
    const gap = parseFloat(getComputedStyle(header).columnGap) || 0;
    const tabs = header.querySelector<HTMLElement>('.inventory-tabs');
    const tabGap = tabs ? parseFloat(getComputedStyle(tabs).columnGap) || 0 : 0;
    let needed = gap * (parts.length - 1);
    for (const part of parts) {
      if (part === tabs) {
        const list = [...part.children] as HTMLElement[];
        needed +=
          list.reduce((n, t) => n + t.getBoundingClientRect().width, 0) +
          tabGap * (list.length - 1);
      } else {
        needed += part.getBoundingClientRect().width;
      }
    }
    return header.getBoundingClientRect().width - needed;
  });
}

/**
 * The Map tab's box in whole pixels: the header's height follows the font (it differs in
 * CI), so the tab's top may be fractional and an element shot would round it either way.
 * The tab fills the panel since the owner's finding after B2b.
 */
async function tabClip(
  page: Page,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await page.locator('.map-tab').boundingBox();
  if (!box) throw new Error('the Map tab is not visible');
  return {
    x: Math.round(box.x),
    y: Math.ceil(box.y),
    width: Math.floor(box.width),
    height: Math.floor(box.y + box.height) - Math.ceil(box.y),
  };
}

/** The world behind is hidden for the references (the panel is translucent). */
async function hideWorld(page: Page): Promise<void> {
  await page.locator('canvas.game-canvas').evaluate((node) => {
    (node as HTMLElement).style.visibility = 'hidden';
  });
  await whenIdle(page);
}

/** The legend rows of a generator 1 world with the whole book (Map 1b: after the ores). */
const ROWS_1B = [
  'Coal',
  'Iron',
  'Tufthop camp',
  'Bramblebuck camp',
  'Spawn',
  'Your campfire',
  'Ring borders',
];

test('Phase 8B1 AC4.1 AC4.3 AC4.5: four tabs; the map with legend; it reopens on Map; reference', async ({
  page,
}) => {
  await openGame(page, ADVENTURE);
  await step(page, 20);
  await page.keyboard.press('KeyE');
  await expect(page.locator('.inventory-tab')).toHaveText(['Items', 'Crafting', 'Tasks', 'Map']);
  expect((await getState(page)).map).toBeUndefined();
  await page.locator('.inventory-tab[data-tab="map"]').click();
  await step(page, 20);
  const map = await mapOf(page);
  expect(map.locked).toBe(false);
  expect(map.draws).toBeGreaterThan(0);
  await expect(page.locator('.map-canvas')).toBeVisible();
  // Map 1b: animal camps, the spawn and the ring borders follow the ores.
  expect(map.legend.map((t) => t.split(' · ')[0])).toEqual(ROWS_1B);
  expect(map.legend[0]).toMatch(/^Coal · \d+ blocks? · (\d+ (below|above)|level|below|above|far)$/);
  expect(map.legend[1]).toMatch(/^Iron · /);
  // Generator 1: the place rows are hidden (Phase 8B2b).
  await expect(page.locator('.map-legend-row:visible .map-legend-text')).toHaveText(map.legend);
  for (const kind of ['coal', 'iron']) {
    const n = map.entries.filter((e) => e.kind === kind).length;
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThanOrEqual(8);
  }
  // Map 1a: the zoom buttons and one toggle per shown layer (they take the focus).
  await expect(page.locator('.map-legend-row:visible')).toHaveCount(ROWS_1B.length);
  await expect(page.locator('.map-zoom-button')).toHaveCount(2);
  // The canvas and the legend lie inside the panel.
  const panel = await page.locator('.inventory-panel').boundingBox();
  for (const part of ['.map-canvas', '.map-legend']) {
    const box = await page.locator(part).boundingBox();
    if (!panel || !box) throw new Error('missing');
    expect(box.y + box.height).toBeLessThanOrEqual(panel.y + panel.height);
    expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width);
  }
  // The header with four tabs fits the panel (the panel is as wide as the items page); with
  // this container's font more than 24 px are free, with CI's wider one 22 (touch 18).
  expect(await headerSlack(page)).toBeGreaterThanOrEqual(0);
  await hideWorld(page);
  // The tab alone (fixed size): the header's height follows the font, which differs in CI.
  await expect(page).toHaveScreenshot('map-tab.png', {
    clip: await tabClip(page),
    maxDiffPixelRatio: 0.05,
  });
  // Moving while it is open changes the legend's distance.
  const before = map.legend[0];
  const { player } = await getState(page);
  await setPlayer(page, { x: player.x + 30, y: player.y + 10, z: player.z + 30 });
  await step(page, 40);
  expect((await mapOf(page)).legend[0]).not.toBe(before);
  // It reopens on Map.
  await page.keyboard.press('KeyE');
  await step(page, 2);
  expect((await getState(page)).map).toBeUndefined();
  await page.keyboard.press('KeyE');
  expect((await getState(page)).ui.tab).toBe('map');
});

test('Creative has the Map tab from the start: unlocked, every ore kind, the header fits', async ({
  page,
}) => {
  await openGame(page);
  await step(page, 20);
  expect((await getState(page)).map).toBeUndefined();
  await openMap(page);
  await expect(page.locator('.inventory-tab')).toHaveText(['Blocks', 'Crafting', 'Tasks', 'Map']);
  const map = await mapOf(page);
  expect(map.locked).toBe(false);
  expect(map.draws).toBeGreaterThan(0);
  expect(map.legend.map((t) => t.split(' · ')[0])).toEqual(ROWS_1B);
  expect(map.legend[1]).toMatch(/^Iron · /);
  await expect(page.locator('.map-canvas')).toBeVisible();
  await expect(page.locator('.map-locked')).toBeHidden();
  expect(await headerSlack(page)).toBeGreaterThanOrEqual(0);
});

test('Phase 8B1 AC4.2: locked with progress=fresh: the lock text, no canvas', async ({ page }) => {
  await openGame(page, { mode: 'gathering', progress: 'fresh' });
  await openMap(page);
  expect(await mapOf(page)).toMatchObject({ locked: true, entries: [], legend: [] });
  await expect(page.locator('.map-locked')).toContainText('Map · Locked');
  await expect(page.locator('.map-locked')).toContainText('Task: Climb to height 64');
  await expect(page.locator('.map-canvas')).toBeHidden();
});

test('Phase 8B1 AC4.4: mining every cell of the nearest coal vein moves the nearest coal entry to another vein', async ({
  page,
}) => {
  await openGame(page, ADVENTURE);
  await openMap(page);
  const first = (await mapOf(page)).entries.find((e) => e.kind === 'coal');
  if (!first) throw new Error('no coal on the map');
  const { player } = await getState(page);
  const feet: [number, number, number] = [
    Math.floor(player.x),
    Math.floor(player.y),
    Math.floor(player.z),
  ];
  const vein = await veinAt(page, [feet[0] + first.dx, feet[1] + first.dy, feet[2] + first.dz]);
  expect(vein.length).toBeGreaterThan(0);
  await holdPickaxe(page);
  for (const cell of vein) await mineCell(page, cell);
  await step(page, 20);
  const next = (await mapOf(page)).entries.find((e) => e.kind === 'coal');
  const mined = new Set(vein.map((c) => c.join(',')));
  expect(next).toBeDefined();
  expect(
    mined.has(
      [feet[0] + (next?.dx ?? 0), feet[1] + (next?.dy ?? 0), feet[2] + (next?.dz ?? 0)].join(','),
    ),
  ).toBe(false);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test.describe('touch', () => {
  test.use(TOUCH_DEVICE);

  test('Phase 8B1 AC4.1 AC4.5: a tap reaches Map; it fits 640 × 360 without scrolling', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 640, height: 360 });
    await openTouchAdventure(page);
    await page.locator('.touch-bag').tap();
    await page.locator('.inventory-tab[data-tab="map"]').tap();
    await expect.poll(async () => (await getState(page)).ui.tab).toBe('map');
    await page.waitForFunction(() => (window.__mc.getState().map?.draws ?? 0) > 0);
    expect((await mapOf(page)).locked).toBe(false);
    const fits = await page.evaluate(() => {
      const panel = document.querySelector<HTMLElement>('.inventory-panel');
      const screen = document.querySelector<HTMLElement>('.inventory-screen');
      if (!panel || !screen) return false;
      const box = panel.getBoundingClientRect();
      return (
        panel.scrollHeight <= panel.clientHeight + 1 &&
        screen.scrollHeight <= screen.clientHeight + 1 &&
        box.bottom <= window.innerHeight &&
        box.right <= window.innerWidth
      );
    });
    expect(fits).toBe(true);
    const panel = await page.locator('.inventory-panel').boundingBox();
    for (const part of ['.map-canvas', '.map-legend']) {
      const box = await page.locator(part).boundingBox();
      if (!panel || !box) throw new Error('missing');
      expect(box.y + box.height).toBeLessThanOrEqual(panel.y + panel.height + 0.5);
      expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width + 0.5);
    }
    // Since the owner's finding after B2b the header lies beside the map on a phone, its
    // tabs in two rows; its layout and the reference: `e2e/radarPlaces.spec.ts`.
  });
});
