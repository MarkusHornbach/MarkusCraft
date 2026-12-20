// Map 1a: the legend's layer toggles, the zoom of the map and the circle, opening the map,
// and the readability sweep (AC4.1) in the lab scenario `map`.
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { getState, holdStill, step, storeSmallSettings, whenIdle } from './game';
import { radarOf } from './radar';
import { TOUCH_DEVICE, withoutFullscreen } from './touch';

async function openLab(page: Page, touch = false): Promise<void> {
  await page.goto(`/?test=1&lab=map${touch ? '&touch=1' : ''}`);
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
    timeout: 60_000,
  });
  await step(page, 20);
}

async function mapOf(page: Page) {
  const map = (await getState(page)).map;
  if (!map) throw new Error('the Map tab is not open');
  return map;
}

/**
 * A key press of another layout, sent through the DevTools protocol: `keyboard.press`
 * always types the US key at that position.
 */
async function pressByLabel(page: Page, code: string, key: string): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key, text: key });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key });
  await cdp.detach();
}

/** A redraw after a change: the next draw step and a frame. */
/**
 * Steps past a whole scan pause (`RADAR_SCAN_STEPS`, 15) and a draw after it: a change of
 * zoom or position made within the pause is otherwise drawn from the scan before it.
 */
async function redraw(page: Page): Promise<void> {
  await step(page, 24);
  await whenIdle(page);
}

interface Disc {
  x: number;
  y: number;
  r: number;
}

/** AC4.1: every radius in 3.5–9 CSS px, no two overlapping by more than 25 % of the smaller. */
function expectReadable(discs: readonly Disc[], what: string): void {
  for (const d of discs) {
    expect(d.r, what).toBeGreaterThanOrEqual(3.5 - 1e-6);
    expect(d.r, what).toBeLessThanOrEqual(9 + 1e-6);
  }
  for (let i = 0; i < discs.length; i++) {
    for (let j = i + 1; j < discs.length; j++) {
      const a = discs[i];
      const b = discs[j];
      const overlap = a.r + b.r - Math.hypot(a.x - b.x, a.y - b.y);
      expect(overlap, `${what}: symbols ${i} and ${j}`).toBeLessThanOrEqual(
        0.25 * Math.min(a.r, b.r) + 1e-6,
      );
    }
  }
}

/**
 * The real page (test mode keeps a fixed 960 × 540 view): `lab=map` without `test=1`, started
 * with its play button. The simulation runs on its own; tests wait on draw counts.
 */
async function openRealLab(page: Page, touch: boolean): Promise<void> {
  if (touch) await withoutFullscreen(page);
  // Render distance 2 like `openMenu`: the sweeps' real loop at 1280 × 720 starved the
  // other CI workers (a reference screenshot beside them timed out).
  await storeSmallSettings(page);
  await page.goto('/?lab=map');
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
    timeout: 60_000,
  });
  const play = page.locator('.play-button:visible');
  if (touch) await play.tap();
  else await play.click();
  await page.waitForFunction(() => !window.__mc.getState().paused);
}

interface MapSettings {
  size?: number;
  circle?: number;
  map?: number;
}

/**
 * Sets map settings and waits for the draw after them: the draw count of the circle or the
 * open map is read in the same task as the change, so a draw right after it is not missed.
 */
async function setAndDraw(page: Page, view: 'circle' | 'map', set: MapSettings): Promise<void> {
  const draws = (v: 'circle' | 'map') =>
    page.evaluate((w) => {
      const s = window.__mc.getState();
      return w === 'map' ? (s.map?.draws ?? 0) : (s.radar?.draws ?? 0);
    }, v);
  const before = await page.evaluate(
    ([v, st]) => {
      const s = window.__mc.getState();
      const n = v === 'map' ? (s.map?.draws ?? 0) : (s.radar?.draws ?? 0);
      if (st.size !== undefined) window.__mc.setMapSymbolSize(st.size);
      if (st.circle !== undefined) window.__mc.setCircleZoom(st.circle);
      if (st.map !== undefined) window.__mc.setMapZoom(st.map);
      return n;
    },
    [view, set] as const,
  );
  await expect.poll(() => draws(view), { timeout: 30_000 }).toBeGreaterThan(before);
}

/** The sweep over every zoom and symbol size on the circle and the map (AC4.1). */
async function sweep(page: Page, label: string): Promise<void> {
  let symbols = 0;
  for (let size = 0; size < 3; size++) {
    for (let zoom = 0; zoom < 3; zoom++) {
      await setAndDraw(page, 'circle', { size, circle: zoom });
      const radar = await radarOf(page);
      expect(radar.shown).toBe(true);
      expect(radar.zoom.circle).toBe([32, 48, 96][zoom]);
      const discs = radar.entries.flatMap((e) =>
        e.screen && e.size !== undefined ? [{ x: e.screen.x, y: e.screen.y, r: e.size }] : [],
      );
      expect(discs.length).toBeGreaterThan(0);
      symbols += discs.length;
      expectReadable(discs, `${label} circle zoom ${zoom} size ${size}`);
    }
  }
  await page.keyboard.press('KeyM');
  await expect.poll(async () => (await getState(page)).ui.tab).toBe('map');
  for (let size = 0; size < 3; size++) {
    for (let zoom = 0; zoom < 3; zoom++) {
      await setAndDraw(page, 'map', { size, map: zoom });
      const map = await mapOf(page);
      expect(map.zoom).toBe([48, 96, 192][zoom]);
      expect(map.symbols.length).toBeGreaterThan(0);
      symbols += map.symbols.length;
      expectReadable(map.symbols, `${label} map zoom ${zoom} size ${size}`);
    }
  }
  expect(symbols).toBeGreaterThan(18);
}

/** The world behind is hidden for the references (the panel is translucent). */
async function hideWorld(page: Page): Promise<void> {
  await page.locator('canvas.game-canvas').evaluate((node) => {
    (node as HTMLElement).style.visibility = 'hidden';
  });
  await whenIdle(page);
}

/** An element's box in whole pixels (a fractional top would round either way). */
async function clipOf(page: Page, selector: string) {
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error(`${selector} is not visible`);
  return {
    x: Math.round(box.x),
    y: Math.ceil(box.y),
    width: Math.floor(box.width),
    height: Math.floor(box.y + box.height) - Math.ceil(box.y),
  };
}

test.describe('Map 1a: layers and zoom on the PC', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('AC4.1: readable at every zoom and symbol size (1280 × 720)', async ({ page }) => {
    // 18 real draws on the real page: CI's software-rendered pages, three at once, draw at
    // a few frames per second (23 s here, over 60 s in CI).
    test.setTimeout(180_000);
    await openRealLab(page, false);
    await sweep(page, '1280 × 720');
  });

  test('AC2.2 AC2.3 AC2.5 AC5.1: M opens the map; zoom buttons, wheel and rings; Z zooms the circle', async ({
    page,
  }) => {
    await openLab(page);
    expect((await radarOf(page)).zoom).toEqual({ circle: 48, map: 48 });
    // Z cycles the circle 48 → 96 → 32 → 48; the "N" stays on the circle's rim.
    const zooms: number[] = [];
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('KeyZ');
      await redraw(page);
      const radar = await radarOf(page);
      zooms.push(radar.zoom.circle);
      expect(Math.hypot(radar.north.x, radar.north.y)).toBeGreaterThan(radar.size / 2 - 16);
    }
    expect(zooms).toEqual([96, 32, 48]);
    expect((await getState(page)).settings.circleZoom).toBe(1);

    // M opens the inventory on the Map tab, M again closes it.
    await page.keyboard.press('KeyM');
    await expect.poll(async () => (await getState(page)).ui.tab).toBe('map');
    await redraw(page);
    let map = await mapOf(page);
    expect(map.zoom).toBe(48);
    expect(map.rings).toEqual(['16', '32', '48']);
    await expect(page.locator('.map-zoom-text')).toHaveText('48 blocks');
    await expect(page.getByRole('button', { name: 'Zoom in' })).toBeDisabled();
    await page.getByRole('button', { name: 'Zoom out' }).click();
    await redraw(page);
    map = await mapOf(page);
    expect(map.zoom).toBe(96);
    expect(map.rings).toEqual(['32', '64', '96']);
    // The wheel over the map zooms out once more; the last level disables "Zoom out".
    await page.locator('.map-canvas').hover();
    await page.mouse.wheel(0, 120);
    await redraw(page);
    map = await mapOf(page);
    expect(map.zoom).toBe(192);
    expect(map.rings).toEqual(['64', '128', '192']);
    await expect(page.locator('.map-zoom-text')).toHaveText('192 blocks');
    await expect(page.getByRole('button', { name: 'Zoom out' })).toBeDisabled();
    expect((await getState(page)).settings.mapZoom).toBe(2);
    // The F3 row names both zooms.
    await page.keyboard.press('KeyM');
    expect((await getState(page)).ui.screen).toBe('play');
  });

  test('AC2.3: the key labelled Z zooms the circle on a German keyboard', async ({ page }) => {
    await openLab(page);
    expect((await radarOf(page)).zoom.circle).toBe(48);
    // German QWERTZ swaps Z and Y: the labelled Z sends `KeyY` and types "z".
    await pressByLabel(page, 'KeyY', 'z');
    await redraw(page);
    expect((await radarOf(page)).zoom.circle).toBe(96);
    expect((await getState(page)).settings.circleZoom).toBe(2);
    // Its labelled Y (`KeyZ`, "y") is no zoom key there.
    await pressByLabel(page, 'KeyZ', 'y');
    await redraw(page);
    expect((await radarOf(page)).zoom.circle).toBe(96);
  });

  test('AC2.5: a legend row switches its layer off and on; the choice survives a reload', async ({
    page,
  }) => {
    await openLab(page);
    await page.keyboard.press('KeyM');
    await expect.poll(async () => (await getState(page)).ui.tab).toBe('map');
    await page.evaluate(() => window.__mc.setMapZoom(2));
    await redraw(page);
    const rows = page.locator('.map-legend-row:visible');
    // Generator 4, chapter 7 open, task 27 tracked: Map 1a's six layers and Map 1b's rows
    // (no Players row outside a room; the player's own arrow has none).
    expect(
      await rows.evaluateAll((list) => list.map((r) => (r as HTMLElement).dataset.layer)),
    ).toEqual([
      'coal',
      'iron',
      'shaft',
      'cave',
      'chest',
      'camp',
      'animal1',
      'animal2',
      'spawn',
      'respawn',
      'borders',
      'target',
    ]);
    let map = await mapOf(page);
    expect(map.symbols.some((s) => s.layer === 'camp')).toBe(true);
    const camp = page.locator('.map-legend-row[data-layer="camp"]');
    await expect(camp).toHaveAttribute('aria-pressed', 'true');
    await camp.click();
    await redraw(page);
    await expect(camp).toHaveAttribute('aria-pressed', 'false');
    await expect(camp).toHaveClass(/\boff\b/);
    map = await mapOf(page);
    expect(map.toggles).toEqual({ camp: false });
    expect(map.symbols.some((s) => s.layer === 'camp')).toBe(false);
    // The legend still names the nearest camp (toggles change only the drawing).
    expect(map.legend.some((t) => t.startsWith('Camp'))).toBe(true);
    const circle = await radarOf(page);
    expect(circle.layers.find((l) => l.key === 'camp')).toEqual({
      key: 'camp',
      state: 'revealed',
      on: false,
    });

    // Switched back on, the layer is drawn again and nothing differs from the defaults.
    await camp.click();
    await redraw(page);
    expect((await mapOf(page)).toggles).toEqual({});
    expect((await mapOf(page)).symbols.some((s) => s.layer === 'camp')).toBe(true);
    await camp.click();
    await redraw(page);

    // Stored with the settings (test mode reads none): a page without `test=1` loads them.
    const stored = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('markuscraft.settings.v1') ?? '{}'),
    );
    expect(stored).toMatchObject({ mapZoom: 2, mapLayers: { camp: false } });
    await page.goto('/?lab=map');
    await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
      timeout: 60_000,
    });
    expect((await getState(page)).settings).toMatchObject({
      mapZoom: 2,
      mapLayers: { camp: false },
    });
  });

  test('AC3.3: at zoom 192 the hatch covers the ground without loaded chunks', async ({ page }) => {
    await openLab(page);
    await page.keyboard.press('KeyM');
    await expect.poll(async () => (await getState(page)).ui.tab).toBe('map');
    await page.evaluate(() => window.__mc.setMapZoom(2));
    await redraw(page);
    // The corners are about 270 blocks away, far beyond the loaded chunks: only the hatch's
    // dark ground and its lighter lines, both grey-blue.
    const colours = await page.locator('.map-canvas').evaluate((node) => {
      const canvas = node as HTMLCanvasElement;
      const ctx = canvas.getContext('2d');
      if (!ctx) return [];
      const n = Math.round(canvas.width * 0.06);
      const data = ctx.getImageData(0, 0, n, n).data;
      const seen = new Set<string>();
      for (let i = 0; i < data.length; i += 4) seen.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
      return [...seen].map((c) => c.split(',').map(Number));
    });
    expect(colours.length).toBeGreaterThanOrEqual(2);
    for (const [r, g, b] of colours) {
      expect(b).toBeGreaterThanOrEqual(r);
      expect(b - r).toBeLessThanOrEqual(40);
      expect(Math.max(r, g, b)).toBeLessThanOrEqual(110);
    }
  });
});

test('AC7.1: references of the zoomed circle and the wide map', async ({ page }) => {
  // At the test view's 960 × 540 (outside the 1280 × 720 group): in CI a capture of the larger
  // page took 11 s and then over 30 s, the others 1 to 3 s.
  test.setTimeout(120_000);
  await openLab(page);
  await page.evaluate(() => window.__mc.setCircleZoom(2));
  await redraw(page);
  await hideWorld(page);
  await holdStill(page);
  await expect(page.locator('.radar-circle')).toHaveScreenshot('radar-circle-zoom.png', {
    maxDiffPixelRatio: 0.05,
  });
  await page.evaluate(() => window.__mc.suspendFrames(false));
  await page.keyboard.press('KeyM');
  await expect.poll(async () => (await getState(page)).ui.tab).toBe('map');
  await page.evaluate(() => window.__mc.setMapZoom(2));
  await redraw(page);
  await hideWorld(page);
  await holdStill(page);
  await expect(page).toHaveScreenshot('map-tab-wide.png', {
    clip: await clipOf(page, '.map-tab'),
    maxDiffPixelRatio: 0.05,
  });
});

// A page of its own (Map 1b): as the third capture of one page, in CI this one never
// finished within 30 s (on main and on PR #66, in shards 1 and 3), the two before it did.
test('AC7.1: reference of the legend with a layer off', async ({ page }) => {
  test.setTimeout(120_000);
  await openLab(page);
  await page.keyboard.press('KeyM');
  await expect.poll(async () => (await getState(page)).ui.tab).toBe('map');
  await page.evaluate(() => window.__mc.setMapZoom(2));
  await redraw(page);
  await hideWorld(page);
  // Through the test API, not clicks (AC2.5 clicks the rows): in CI, the capture after the
  // clicks never finished, while the one before them did.
  await page.evaluate(() => {
    window.__mc.setLayer('camp', false);
    window.__mc.setLayer('coal', false);
  });
  await redraw(page);
  await holdStill(page);
  // The whole tab, not the legend's box: that box is as wide as its text, so in CI's font
  // (DejaVu Sans) it had another size than the reference and the comparison never settled.
  await expect(page).toHaveScreenshot('map-legend-toggles.png', {
    clip: await clipOf(page, '.map-tab'),
    maxDiffPixelRatio: 0.05,
  });
});

test.describe('Map 1a: on a phone', () => {
  test.use({ ...TOUCH_DEVICE, viewport: { width: 640, height: 360 } });

  test('AC4.1: readable at every zoom and symbol size (640 × 360, touch)', async ({ page }) => {
    test.setTimeout(180_000); // the same 18 real draws as on the PC
    await openRealLab(page, true);
    await sweep(page, '640 × 360');
    // The reference: zoom 96, symbols Small; the panel, the map and the legend fit the screen.
    await setAndDraw(page, 'map', { size: 0, map: 1 });
    for (const part of ['.inventory-panel', '.map-canvas', '.map-legend']) {
      const box = await page.locator(part).boundingBox();
      if (!box) throw new Error(`${part} missing`);
      expect(box.x, part).toBeGreaterThanOrEqual(0);
      expect(box.y, part).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, part).toBeLessThanOrEqual(640.5);
      expect(box.y + box.height, part).toBeLessThanOrEqual(360.5);
    }
    // The legend's rows fit without being cut: each row's text is not wider than its row.
    const cut = await page
      .locator('.map-legend-row:visible')
      .evaluateAll((rows) => rows.filter((r) => r.scrollWidth > r.clientWidth + 1).length);
    expect(cut).toBe(0);
    await page.locator('canvas.game-canvas').evaluate((node) => {
      (node as HTMLElement).style.visibility = 'hidden';
    });
    await expect(page).toHaveScreenshot('map-tab-phone.png', { maxDiffPixelRatio: 0.05 });
  });
});
