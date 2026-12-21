// Menu 1a: two-line world rows and the list height, on desktop and by touch.
import type { Page, TestInfo } from '@playwright/test';
import { test, expect } from './fixtures';
import { createWorld, openMenu } from './game';
import { piQuery, piSite } from './piSite';
import { rowFacts, seedListWorlds, seedProblemWorlds, type ListFacts } from './menuWorlds';
import { TOUCH_DEVICE } from './touch';

test.describe.configure({ timeout: 180_000 });

const LONG = 'W'.repeat(24);
const CLONES = ['Castle by the lake', 'M', LONG, 'Winter camp', 'Old mine'];

/** The Pi build with the seeded set: five clones (two on the Pi), two problem worlds. */
async function seed(
  page: Page,
  info: TestInfo,
  tap = false,
  size?: { width: number; height: number },
): Promise<ListFacts> {
  // Portrait phones show the rotate hint over the menu: set up in landscape, then resize.
  if (size) await page.setViewportSize({ width: 800, height: 400 });
  const site = piSite(info);
  await page.clock.setFixedTime(new Date('2026-07-04T12:00:00Z'));
  await openMenu(page, piQuery(site));
  await page.locator('.world-form .world-mode-button[data-location="device"]').click();
  await createWorld(page, { name: 'Lighthouse shore', mode: 'gathering', trees: 'normal', tap });
  await page.evaluate(() => window.__mc.saveNow());
  await page.goto(`/${piQuery(site)}`);
  await page.locator('.world-menu[data-ready]').waitFor();
  await seedListWorlds(page, CLONES, { site, piNames: ['Castle by the lake', 'Old mine'] });
  await seedProblemWorlds(page);
  await page.reload();
  await page.locator('.world-menu[data-ready]').waitFor();
  await page.locator('.world-list-view:visible').waitFor();
  if (size) await page.setViewportSize(size);
  return rowFacts(page);
}

function noOverflow(facts: ListFacts): void {
  expect(facts.listOverflow).toBeLessThanOrEqual(0);
  expect(facts.menuOverflow).toBeLessThanOrEqual(0);
}

function twoLines(facts: ListFacts, touch: boolean): void {
  expect(facts.rows.length).toBe(8);
  for (const row of facts.rows) {
    expect(row.children, row.name).toEqual(['world-row-name', 'world-row-info']);
    expect(Math.abs(row.height - facts.rows[0].height), row.name).toBeLessThanOrEqual(1);
    if (touch) expect(row.height, row.name).toBeGreaterThanOrEqual(48);
    for (const part of row.parts) {
      expect(part.whole, `${row.name} ${part.cls}`).toBe(true);
      expect(part.right, `${row.name} ${part.cls}`).toBeLessThanOrEqual(row.rowRight);
    }
  }
}

for (const size of [
  { width: 1280, height: 720, visible: 5 },
  { width: 960, height: 540, visible: 4 },
]) {
  test(`Menu 1a AC1a.1/3/4: desktop ${size.width} × ${size.height}: readable names, no sideways scroll`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    const facts = await seed(page, info);
    noOverflow(facts);
    twoLines(facts, false);
    for (const row of facts.rows) {
      expect(row.nameWidth, row.name).toBeGreaterThanOrEqual(400);
      if (row.name !== LONG) expect(row.nameCut, row.name).toBe(false);
    }
    expect(facts.fullyVisible).toBeGreaterThanOrEqual(size.visible);
    if (size.width === 1280) {
      await expect(page).toHaveScreenshot('world-list-desktop.png', { maxDiffPixelRatio: 0.05 });
    }
  });
}

for (const phone of [
  { name: 'portrait', width: 360, height: 740, nameMin: 230, visible: 5 },
  { name: 'landscape', width: 640, height: 360, nameMin: 500, visible: 2 },
]) {
  test.describe(`touch ${phone.name}`, () => {
    test.use({ ...TOUCH_DEVICE, viewport: { width: phone.width, height: phone.height } });

    test(`Menu 1a AC1a.2/3/4: ${phone.width} × ${phone.height}: names and line 2 whole`, async ({
      page,
    }, info) => {
      const facts = await seed(page, info, true, { width: phone.width, height: phone.height });
      noOverflow(facts);
      twoLines(facts, true);
      for (const row of facts.rows)
        expect(row.nameWidth, row.name).toBeGreaterThanOrEqual(phone.nameMin);
      expect(facts.fullyVisible).toBeGreaterThanOrEqual(phone.visible);
      if (phone.name === 'landscape') expect(facts.listViewInside).toBe(true);
      // The rotate hint covers a portrait phone; the reference shows the menu under it.
      await page.addStyleTag({ content: '.rotate-overlay { display: none !important; }' });
      // CI renders with another font than the cloud container, so the buttons wrap differently.
      await expect(page).toHaveScreenshot(`world-list-${phone.name}.png`, {
        maxDiffPixelRatio: 0.15,
      });
    });
  });
}
