// Kit 1b AC2.9: the map layers "Protected areas" and "Story marks" on a story world
// (`kit-zones`): footprints of protected boxes, marks by their reveal rule, the reference.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { getState, openGame, setPlayer, step, whenIdle } from './game';

async function mapOf(page: Page) {
  const map = (await getState(page)).map;
  if (!map) throw new Error('the Map tab is not open');
  return map;
}

/** Past a whole scan pause and a draw after it (`RADAR_SCAN_STEPS`, 15). */
async function redraw(page: Page): Promise<void> {
  await step(page, 24);
  await whenIdle(page);
}

async function openMap(page: Page, zoom: number): Promise<void> {
  await page.keyboard.press('KeyM');
  await expect.poll(async () => (await getState(page)).ui.tab).toBe('map');
  await page.evaluate((z) => window.__mc.setMapZoom(z), zoom);
  await redraw(page);
}

test('AC2.9: protected areas and story marks on the map, a mark revealed by a flag', async ({
  page,
}) => {
  await openGame(page, { story: 'kit-zones' });
  await step(page, 5);
  await openMap(page, 0);
  let map = await mapOf(page);
  // The yard's protected zone (the walls grown by the margin) and the gate's mark.
  expect(map.protected).toHaveLength(1);
  expect(map.legend).toContain('Protected areas · 1 box');
  expect(map.symbols.filter((s) => s.layer === 'marks')).toHaveLength(1);
  expect(map.entries.filter((e) => e.kind === 'marks')).toHaveLength(1);
  // Entering the yard sets `yard.entered`: the far mark appears.
  await page.keyboard.press('KeyM');
  await setPlayer(page, { x: 12.5, y: 56, z: 0.5 });
  await step(page, 5);
  expect((await getState(page)).flags).toContain('yard.entered');
  await setPlayer(page, { x: 0.5, y: 54, z: 0.5, yaw: -Math.PI / 2 });
  // At the widest zoom both are within; the gate's may give way to the spawn's flag (the
  // overlap rule), the far one is drawn.
  await openMap(page, 2);
  map = await mapOf(page);
  expect(map.entries.filter((e) => e.kind === 'marks')).toHaveLength(2);
  expect(map.symbols.some((s) => s.layer === 'marks')).toBe(true);
  // Zoomed in: the far mark is out of range, but the gate's is drawn (no rim arrow).
  await page.evaluate(() => window.__mc.setMapZoom(0));
  await redraw(page);
  map = await mapOf(page);
  expect(map.symbols.filter((s) => s.layer === 'marks')).toHaveLength(1);
  expect(map.arrows).not.toContain('marks');
});

test('AC2.9: map-story-layers: the protected yard and the gate mark (reference)', async ({
  page,
}) => {
  await openGame(page, { story: 'kit-zones' });
  await step(page, 5);
  await openMap(page, 0);
  const map = await mapOf(page);
  expect(map.protected).toHaveLength(1);
  expect(map.symbols.some((s) => s.layer === 'marks')).toBe(true);
  await page.locator('canvas.game-canvas').evaluate((node) => {
    (node as HTMLElement).style.visibility = 'hidden';
  });
  await whenIdle(page);
  await expect(page.locator('.map-canvas')).toHaveScreenshot('map-story-layers.png', {
    maxDiffPixelRatio: 0.02,
  });
});
