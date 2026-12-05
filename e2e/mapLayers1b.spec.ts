// Map 1b: ring borders, the warning edge and the spawn (AC8.1–AC8.3), animal camps (AC9.1),
// danger zones (AC9.2) and task targets (AC11.2) in the lab scenario `map`.
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { getState, setPlayer, step, surfaceY, whenIdle } from './game';
import { radarOf } from './radar';

async function openLab(page: Page): Promise<void> {
  await page.goto('/?test=1&lab=map');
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
 * Steps past a whole scan pause (`RADAR_SCAN_STEPS`, 15) and a draw after it: a change of
 * zoom or position made within the pause is otherwise drawn from the scan before it.
 */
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

/** The spawn's cell from the scan's spawn entry (relative to the feet cell). */
async function spawnOf(page: Page): Promise<{ x: number; z: number }> {
  const state = await getState(page);
  const entry = state.map?.entries.find((e) => e.kind === 'spawn');
  if (!entry) throw new Error('no spawn entry');
  return {
    x: Math.floor(state.player.x) + entry.dx,
    z: Math.floor(state.player.z) + entry.dz,
  };
}

/** Pixels of the map canvas whose colour is near `rgb` (within `tol` per channel). */
async function countColour(page: Page, rgb: [number, number, number], tol = 40): Promise<number> {
  return page.locator('.map-canvas').evaluate(
    (node, [c, t]) => {
      // A copy to read from: repeated reads of the map's own canvas make Chromium warn.
      const source = node as HTMLCanvasElement;
      const canvas = document.createElement('canvas');
      canvas.width = source.width;
      canvas.height = source.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return 0;
      ctx.drawImage(source, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let n = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (
          Math.abs(data[i] - c[0]) <= t &&
          Math.abs(data[i + 1] - c[1]) <= t &&
          Math.abs(data[i + 2] - c[2]) <= t
        )
          n++;
      }
      return n;
    },
    [rgb, tol] as const,
  );
}

/** The mean colour of a 5 × 5 patch of a canvas around (x, y) in CSS pixels. */
async function patch(page: Page, selector: string, x: number, y: number): Promise<number[]> {
  return page.locator(selector).evaluate(
    (node, [px, py]) => {
      const source = node as HTMLCanvasElement;
      const scale = source.width / source.getBoundingClientRect().width;
      const canvas = document.createElement('canvas');
      canvas.width = source.width;
      canvas.height = source.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return [0, 0, 0];
      ctx.drawImage(source, 0, 0);
      const data = ctx.getImageData(
        Math.round(px * scale) - 2,
        Math.round(py * scale) - 2,
        5,
        5,
      ).data;
      const sum = [0, 0, 0];
      for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) sum[c] += data[i + c];
      return sum.map((v) => v / 25);
    },
    [x, y] as const,
  );
}

/** How much redder than blue a colour is. */
const redness = (rgb: number[]): number => rgb[0] - rgb[2];

test.describe('Map 1b: ring borders and the spawn', () => {
  test('AC8.1 AC8.2 AC8.3: the ring-1 border, its label, the scale and the spawn at zoom 192', async ({
    page,
  }) => {
    await openLab(page);
    await openMap(page, 2);
    const map = await mapOf(page);
    // Ring 0: the safe zone's edge only, amber, with a label.
    expect(map.borders.map((b) => [b.k, b.label, b.colour])).toEqual([[0, 'Ring 1', '#f0b030']]);
    const box = map.borders[0].box;
    expect(box).not.toBeNull();
    if (!box) return;
    // AC8.3: the scale labels sit on the centre line; no border label lies on it or on them.
    const width = await page
      .locator('.map-canvas')
      .evaluate((n) => n.getBoundingClientRect().width);
    const c = width / 2;
    expect(map.rings).toEqual(['64', '128', '192']);
    expect(map.scaleBoxes).toHaveLength(3);
    for (const s of map.scaleBoxes) {
      expect(s.x).toBeGreaterThan(c);
      expect(s.x).toBeLessThan(c + 10);
      const apart =
        box.x + box.w <= s.x || s.x + s.w <= box.x || box.y + box.h <= s.y || s.y + s.h <= box.y;
      expect(apart).toBe(true);
    }
    expect(box.x > c || box.x + box.w < c).toBe(true);
    expect(box.y + box.h / 2).toBeLessThan(c);
    // Pixels: the dashed amber line is drawn (the grey scale circles are faint white);
    // switched off below, these pixels go (chests share the amber, so it is a difference).
    const amber = await countColour(page, [240, 176, 48], 30);

    // AC8.2: the spawn's flag within the zoom, its legend row; at zoom 48 a rim arrow.
    expect(map.symbols.some((s) => s.layer === 'spawn')).toBe(true);
    expect(map.legend.some((t) => /^Spawn · \d+ blocks$/.test(t))).toBe(true);
    expect(map.legend).toContain('Ring borders · Ring 1 · 29 blocks');
    await page.evaluate(() => window.__mc.setMapZoom(0));
    await redraw(page);
    const near = await mapOf(page);
    expect(near.symbols.some((s) => s.layer === 'spawn')).toBe(false);
    expect(near.arrows).toContain('spawn');
    // At zoom 48 the border (29 blocks away) is drawn without room for a label clash.
    expect(near.borders.map((b) => b.k)).toEqual([0]);

    // The legend row switches the borders off.
    await page.evaluate(() => window.__mc.setMapZoom(2));
    await page.locator('.map-legend-row[data-layer="borders"]').click();
    await redraw(page);
    expect((await mapOf(page)).borders).toEqual([]);
    expect(amber - (await countColour(page, [240, 176, 48], 30))).toBeGreaterThan(60);
    await page.locator('.map-legend-row[data-layer="borders"]').click();
    await redraw(page);
    expect((await mapOf(page)).borders).toHaveLength(1);
  });

  test('AC8.1: the warning edge near the border, moved by the dev ring override', async ({
    page,
  }) => {
    await openLab(page);
    let radar = await radarOf(page);
    expect(radar.shown).toBe(true);
    // 147.5 blocks from the spawn: 29 to the border, no warning.
    expect(radar.warning).toBeNull();
    expect(radar.borders).toEqual([0]);
    await openMap(page, 2);
    const spawn = await spawnOf(page);
    await page.keyboard.press('KeyM');
    // 168 blocks out on the same line: 8 to the border.
    const state = await getState(page);
    const dx = state.player.x - (spawn.x + 0.5);
    const dz = state.player.z - (spawn.z + 0.5);
    const d = Math.hypot(dx, dz);
    const x = Math.floor(spawn.x + 0.5 + (dx / d) * 168);
    const z = Math.floor(spawn.z + 0.5 + (dz / d) * 168);
    await setPlayer(page, { x: x + 0.5, y: (await surfaceY(page, x, z)) + 1, z: z + 0.5, yaw: 0 });
    await redraw(page);
    radar = await radarOf(page);
    expect(radar.warning).not.toBeNull();
    // Facing north (yaw 0), away from the spawn is north-ish here: the arc is near the top.
    const away = Math.atan2(dx, -dz);
    expect(Math.cos((radar.warning ?? 0) - away)).toBeGreaterThan(0.99);

    // The dev tools' ring override 1: the next border is 304 blocks out, no warning.
    await page.evaluate(() => window.__mc.devTools(true));
    await page.getByRole('button', { name: 'Ring: 1' }).click();
    await page.evaluate(() => window.__mc.devTools(false));
    await redraw(page);
    radar = await radarOf(page);
    expect(radar.warning).toBeNull();
    expect(radar.borders).toEqual([0, 1]);
    await page.evaluate(() => window.__mc.devTools(true));
    await page.getByRole('button', { name: 'Ring: Auto' }).click();
    await page.evaluate(() => window.__mc.devTools(false));
    await redraw(page);
    expect((await radarOf(page)).warning).not.toBeNull();
  });
});

test.describe('Map 1b: animal camps', () => {
  test('AC9.1: both species on the map at zoom 192 with their legend rows', async ({ page }) => {
    await openLab(page);
    await openMap(page, 2);
    const map = await mapOf(page);
    expect(map.symbols.some((s) => s.layer === 'animal1')).toBe(true);
    expect(map.symbols.some((s) => s.layer === 'animal2')).toBe(true);
    expect(map.legend.some((t) => /^Tufthop camp · \d+ blocks$/.test(t))).toBe(true);
    expect(map.legend.some((t) => /^Bramblebuck camp · \d+ blocks$/.test(t))).toBe(true);
    // Task 27 (a Snarlstump hunt) is tracked: no animal focus on the circle.
    expect((await radarOf(page)).focus).toBeNull();
  });
});

test.describe('Map 1b: danger zones', () => {
  test('AC9.2: hostile camps are red zones of the tier radius on the map and the circle', async ({
    page,
  }) => {
    await openLab(page);
    await openMap(page, 2);
    const map = await mapOf(page);
    const camp = map.entries.find((e) => e.kind === 'camp');
    expect(camp).toBeDefined();
    if (!camp) return;
    // 192 blocks to the map's half edge: the zone's radius in pixels is (10 + 8) of them.
    const width = await page
      .locator('.map-canvas')
      .evaluate((n) => n.getBoundingClientRect().width);
    const k = width / 2 / 192;
    const zone = map.zones.find(
      (z) =>
        Math.abs(z.x - (width / 2 + camp.dx * k)) < 1 &&
        Math.abs(z.y - (width / 2 + camp.dz * k)) < 1,
    );
    expect(zone).toBeDefined();
    if (!zone) return;
    expect(zone.r / k).toBeCloseTo(18, 5);
    // Inside the zone (off the claw) the ground is redder than just outside it.
    const inside = await patch(page, '.map-canvas', zone.x + zone.r * 0.65, zone.y);
    const outside = await patch(page, '.map-canvas', zone.x + zone.r * 1.5, zone.y);
    expect(redness(inside)).toBeGreaterThan(redness(outside) + 15);

    // The circle: stand 30 blocks from the camp, toward the start.
    const state = await getState(page);
    const cx = Math.floor(state.player.x) + camp.dx;
    const cz = Math.floor(state.player.z) + camp.dz;
    const d = Math.hypot(camp.dx, camp.dz);
    const x = Math.floor(cx - (camp.dx / d) * 30);
    const z = Math.floor(cz - (camp.dz / d) * 30);
    await page.keyboard.press('KeyM');
    await setPlayer(page, { x: x + 0.5, y: (await surfaceY(page, x, z)) + 1, z: z + 0.5 });
    await redraw(page);
    const radar = await radarOf(page);
    expect(radar.zones.length).toBeGreaterThan(0);
    const ring = radar.zones[0];
    expect(ring.r).toBeGreaterThan(4);
    const size = radar.size;
    const r = Math.max(4, ring.r * 0.6);
    const ins = await patch(page, '.radar-circle', size / 2 + ring.x, size / 2 + ring.y - r);
    // Opposite the camp, as far from the centre: outside every zone.
    const outs = await patch(page, '.radar-circle', size / 2 - ring.x, size / 2 - ring.y);
    expect(redness(ins)).toBeGreaterThan(redness(outs) + 15);
  });
});

test.describe('Map 1b: task targets', () => {
  test('AC11.2: tracked task 27 forces the target; beyond the zoom a rim arrow with its distance; untracked it is gone', async ({
    page,
  }) => {
    await openLab(page);
    expect((await getState(page)).progress?.tracked?.id).toBe(27);
    let radar = await radarOf(page);
    expect(radar.layers.find((l) => l.key === 'target')?.state).toBe('forced');
    // The map at its widest zoom: the target (the nearest Snarlstump camp in ring 1) is drawn.
    await openMap(page, 2);
    let map = await mapOf(page);
    const target = map.entries.find((e) => e.kind === 'target');
    expect(target).toBeDefined();
    if (!target) return;
    const camp = map.entries.find(
      (e) => e.kind === 'camp' && e.dx === target.dx && e.dz === target.dz,
    );
    expect(camp).toBeDefined();
    expect(map.symbols.some((s) => s.layer === 'target')).toBe(true);
    expect(map.legend).toContain(`Target · ${Math.round(target.dist)} blocks · always shown`);
    // Zoomed in until it lies beyond: a rim arrow instead.
    await page.evaluate(() => window.__mc.setMapZoom(0));
    await redraw(page);
    map = await mapOf(page);
    expect(Math.hypot(target.dx, target.dz)).toBeGreaterThan(map.zoom);
    expect(map.symbols.some((s) => s.layer === 'target')).toBe(false);
    expect(map.arrows).toContain('target');
    // The circle (zoom 48 at most) shows it as a rim arrow too.
    await page.keyboard.press('KeyM');
    await redraw(page);
    radar = await radarOf(page);
    expect(radar.beyond.some((b) => b.kind === 'target')).toBe(true);
    // Untracked: hidden, no row, no arrow.
    await page.evaluate(() => window.__mc.submit({ kind: 'track', task: -1 }));
    await redraw(page);
    radar = await radarOf(page);
    expect(radar.layers.find((l) => l.key === 'target')?.state).toBe('hidden');
    expect(radar.beyond.some((b) => b.kind === 'target')).toBe(false);
  });
});

test.describe('Map 1b: reference', () => {
  test('AC12.2: map-tab-rings: zoom 192 with ring borders, spawn, zones, animal camps and the target', async ({
    page,
  }) => {
    await openLab(page);
    await openMap(page, 2);
    const map = await mapOf(page);
    expect(map.borders.length).toBeGreaterThan(0);
    expect(map.zones.length).toBeGreaterThan(0);
    for (const layer of ['spawn', 'target', 'animal1', 'animal2'])
      expect(map.symbols.some((s) => s.layer === layer)).toBe(true);
    // The world behind is hidden (the panel is translucent); the canvas is a square whose
    // size does not depend on the font.
    await page.locator('canvas.game-canvas').evaluate((node) => {
      (node as HTMLElement).style.visibility = 'hidden';
    });
    await whenIdle(page);
    await expect(page.locator('.map-canvas')).toHaveScreenshot('map-tab-rings.png', {
      maxDiffPixelRatio: 0.02,
    });
  });
});
