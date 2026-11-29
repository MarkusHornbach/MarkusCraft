// Phase 9 part A1: creatures in single-player (the spawn camp, fleeing, respawn, reload),
// the creature sheet, the meadow at noon and midnight, draw calls, the F3 row.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { getState, openGame, setPlayer, step, surfaceY, whenIdle } from './game';
import { type Image, capture, meanLuminance } from './helpers';

const TUFTHOP = 1;
const BRAMBLEBUCK = 2;
const TUFTHOP_RESPAWN_STEPS = 120 * 60;

interface Camp {
  id: number;
  species: number;
  x: number;
  z: number;
  awake: boolean;
  count: number;
}

function camps(page: Page): Promise<Camp[]> {
  return page.evaluate(() => window.__mc.camps());
}

function creatures(page: Page) {
  return page.evaluate(() => window.__mc.creatures());
}

async function spawnCamp(page: Page): Promise<Camp> {
  const camp = (await camps(page)).find((c) => c.id === 0);
  if (!camp) throw new Error('no spawn camp');
  return camp;
}

/** Stands `distance` blocks south of the spawn camp's centre, looking at it. */
async function faceCamp(page: Page, camp: Camp, distance: number, pitch = -0.3): Promise<void> {
  const x = camp.x + 0.5;
  const z = camp.z + 0.5 + distance;
  const y = (await surfaceY(page, Math.floor(x), Math.floor(z))) + 1;
  await setPlayer(page, { x, y, z, yaw: 0, pitch, mode: 'walk' });
  await whenIdle(page);
}

test('Phase 9A1 AC6.3: creatures appear at the spawn camp, move, flee, respawn and refill after a reload', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openGame(page, { gen: 4, animals: 'on' });
  await step(page, 3);
  const camp = await spawnCamp(page);
  expect(camp.species).toBe(TUFTHOP);
  expect(camp.awake).toBe(true);
  const first = await creatures(page);
  expect(first.length).toBe(camp.count);
  expect(first.every((c) => c.camp === 0 && c.species === TUFTHOP)).toBe(true);

  // They move by themselves.
  await faceCamp(page, camp, 30);
  await step(page, 600);
  const later = await creatures(page);
  const moved = later.filter((c) => {
    const before = first.find((f) => f.id === c.id);
    return before && Math.hypot(c.x - before.x, c.z - before.z) > 0.5;
  });
  expect(moved.length).toBeGreaterThan(0);

  // Teleported next to one, it flees.
  const target = later[0];
  await setPlayer(page, { x: target.x + 1.5, y: target.y, z: target.z, mode: 'walk' });
  await step(page, 15);
  const fled = (await creatures(page)).find((c) => c.id === target.id);
  expect(fled?.state).toBe('flee');
  await step(page, 120);
  const away = (await creatures(page)).find((c) => c.id === target.id);
  expect(away).toBeDefined();
  if (away) expect(Math.hypot(away.x - (target.x + 1.5), away.z - target.z)).toBeGreaterThan(5);

  // Removed, it comes back after its timer, not before.
  await faceCamp(page, camp, 30);
  expect(await page.evaluate((id) => window.__mc.removeCreature(id), target.id)).toBe(true);
  await step(page, TUFTHOP_RESPAWN_STEPS - 120);
  expect((await creatures(page)).some((c) => c.id === target.id)).toBe(false);
  await step(page, 180);
  expect((await creatures(page)).some((c) => c.id === target.id)).toBe(true);

  // After a reload the camp is full at once.
  await page.evaluate((id) => window.__mc.removeCreature(id), target.id);
  await page.reload();
  await page.waitForFunction(() => window.__mc?.isReady());
  await step(page, 3);
  expect((await creatures(page)).filter((c) => c.camp === 0).length).toBe(camp.count);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test('Phase 9A1 AC5.2: the creature sheet', async ({ page }) => {
  await openGame(page);
  await page.evaluate(() => window.__mc.creatureSheet());
  await expect(page.locator('.creature-sheet')).toHaveScreenshot('creature-sheet.png');
});

/** Pixels whose colour differs between two pictures (the creatures). */
function maskOf(a: Image, b: Image): boolean[] {
  const mask: boolean[] = [];
  for (let i = 0; i < a.width * a.height; i++) {
    const d =
      Math.abs(a.data[i * 4] - b.data[i * 4]) +
      Math.abs(a.data[i * 4 + 1] - b.data[i * 4 + 1]) +
      Math.abs(a.data[i * 4 + 2] - b.data[i * 4 + 2]);
    mask.push(d > 30);
  }
  return mask;
}

/** Mean gamma-encoded luminance over the pixels of a mask (`meanLuminance`'s measure). */
function maskedLuminance(img: Image, mask: boolean[], inside: boolean, rows: [number, number]) {
  let sum = 0;
  let n = 0;
  for (let y = rows[0]; y < rows[1]; y++) {
    for (let x = 0; x < img.width; x++) {
      const i = y * img.width + x;
      if (mask[i] !== inside) continue;
      sum += 0.2126 * img.data[i * 4] + 0.7152 * img.data[i * 4 + 1] + 0.0722 * img.data[i * 4 + 2];
      n++;
    }
  }
  return { mean: n > 0 ? sum / n : 0, n };
}

test('Phase 9A1 AC5.3: the spawn camp at noon (reference) and darker at midnight like open ground', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openGame(page, { gen: 4, animals: 'on' });
  await step(page, 3);
  const camp = await spawnCamp(page);
  await faceCamp(page, camp, 7, -0.45);
  await step(page, 90);
  await whenIdle(page);
  await expect(page).toHaveScreenshot('animals-meadow.png');
  const noon = await capture(page);
  await page.evaluate(() => window.__mc.setTime(0.75));
  await whenIdle(page);
  const midnight = await capture(page);
  // The same view without creatures: the mask of their pixels.
  await page.evaluate(() => {
    for (const c of window.__mc.creatures()) window.__mc.removeCreature(c.id);
  });
  await whenIdle(page);
  const emptyNight = await capture(page);
  await page.evaluate(() => window.__mc.setTime(0.25));
  await whenIdle(page);
  const emptyNoon = await capture(page);
  const mask = maskOf(noon, emptyNoon);
  // Rows below the horizon and above the hot bar.
  const rows: [number, number] = [Math.floor(noon.height * 0.35), Math.floor(noon.height * 0.85)];
  const creatureNoon = maskedLuminance(noon, mask, true, rows);
  const creatureNight = maskedLuminance(midnight, mask, true, rows);
  const groundNoon = maskedLuminance(emptyNoon, mask, false, rows);
  const groundNight = maskedLuminance(emptyNight, mask, false, rows);
  expect(creatureNoon.n).toBeGreaterThan(300);
  const creatureRatio = creatureNight.mean / creatureNoon.mean;
  const groundRatio = groundNight.mean / groundNoon.mean;
  console.log(
    `midnight / noon: creatures ${creatureRatio.toFixed(3)}, ground ${groundRatio.toFixed(3)}`,
  );
  expect(creatureRatio).toBeGreaterThan(groundRatio * 0.8);
  expect(creatureRatio).toBeLessThan(groundRatio * 1.2);
  expect(meanLuminance(midnight)).toBeLessThan(meanLuminance(noon));
});

test('Phase 9A1 AC5.4, AC5.5: 32 creatures cost at most two draw calls; the F3 row', async ({
  page,
}) => {
  test.setTimeout(120_000);
  // Today's count, on a page without animals.
  await openGame(page, { gen: 4 });
  // Far from the spawn camp (asleep there), so the test camps hold all 32.
  const camp0 = { x: 200, z: 0 };
  const pose = async (): Promise<void> => {
    await setPlayer(page, { x: 200.5, y: 120, z: 0.5, yaw: 0, pitch: -1.2, mode: 'fly' });
    await whenIdle(page);
    await step(page, 1);
    await whenIdle(page);
  };
  await pose();
  const without = (await getState(page)).render.drawCalls;
  await page.keyboard.press('F3');
  await expect(page.locator('[data-debug="creatures"]')).toBeHidden();

  await openGame(page, { gen: 4, animals: 'on' });
  await pose();
  expect((await getState(page)).render.drawCalls).toBe(without);
  // 32 creatures below the player: four camps of each species, far from the spawn camp.
  await page.evaluate(
    ([cx, cz]) => {
      for (let i = 0; i < 4; i++) {
        window.__mc.spawnCamp(1, cx - 6 + i * 4, cz - 4, 5);
        window.__mc.spawnCamp(2, cx - 6 + i * 4, cz + 4, 3);
      }
    },
    [camp0.x, camp0.z],
  );
  await step(page, 6);
  await whenIdle(page);
  const all = await creatures(page);
  expect(all.length).toBe(32);
  expect(all.some((c) => c.species === BRAMBLEBUCK)).toBe(true);
  const withCreatures = (await getState(page)).render.drawCalls;
  expect(withCreatures - without).toBeGreaterThan(0);
  expect(withCreatures - without).toBeLessThanOrEqual(2);
  await page.keyboard.press('F3');
  const row = page.locator('[data-debug="creatures"]');
  await expect(row).toBeVisible();
  await expect(row).toHaveText(/^32 \/ 32 · camps \d+ awake$/);
});
