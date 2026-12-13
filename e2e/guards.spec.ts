// Phase 9E1: the Cragkeeper in its chamber (chase, telegraph, lunge, dazed, side-step, the
// kill and its salve moss, giving up on the stairs, the chest in a fight, the radar) and the
// references crag-tiers, crag-telegraph, sword-items and radar-camp.
import type { Page } from '@playwright/test';
import { campPlanner } from '../src/creatures/camps';
import type { GuardSite } from '../src/guards/chamber';
import { nearestGuardCamp } from '../src/guards/guardCamps';
import { scenarioById } from '../src/scenarios/registry';
import { resolveScenario, scenarioGen } from '../src/scenarios/resolve';
import type { Scenario } from '../src/scenarios/types';
import { expect, test } from './fixtures';
import {
  getBlock,
  getState,
  give,
  openGame,
  setPlayer,
  step,
  submit,
  surfaceY,
  whenIdle,
} from './game';

const CRAGKEEPER = 4;
const SNARLSTUMP = 3;
const IRON_SWORD = 275;
const STONE_SWORD = 274;
const SALVE_MOSS = 276;
const STONE = 3;
const AIR = 0;
const CHEST = 20;
const TASK_CRAGKEEPER = 30;
/** The iron sword's cooldown (`IRON_SWORD_MELEE`, 650 ms) in steps. */
const COOLDOWN_STEPS = 39;
/** CRAG_TELEGRAPH_MS_1 in steps. */
const TELEGRAPH_STEPS_1 = 54;
/** CRAG_HEALTH_1 (Balance 1a). */
const HEALTH_1 = 170;

interface Row {
  id: number;
  species: number;
  x: number;
  y: number;
  z: number;
  state: string;
  health: number | null;
  tier: number;
  target: number | null;
  aim: { x: number; z: number } | null;
  drawn: { telegraph: number; dash: number; dazed: number } | null;
}

function creatures(page: Page): Promise<Row[]> {
  return page.evaluate(() => window.__mc.creatures());
}

async function creature(page: Page, id: number): Promise<Row | undefined> {
  return (await creatures(page)).find((c) => c.id === id);
}

function strikes(page: Page): Promise<{ creature: number; damage: number; tick: number }[]> {
  return page.evaluate(() => window.__mc.strikes());
}

/** Steps (three at a time, one tick) until `done` holds; false after `max` steps. */
async function stepUntil(page: Page, max: number, done: () => Promise<boolean>): Promise<boolean> {
  for (let n = 0; n < max; n += 3) {
    if (await done()) return true;
    await step(page, 3);
  }
  return done();
}

async function stateOf(page: Page, id: number): Promise<string> {
  return (await creature(page, id))?.state ?? 'gone';
}

/** The chamber of the lab scenario `cragkeeper`: the guard camp below its start. */
function labSite(): GuardSite {
  const scenario = scenarioById('cragkeeper') as Scenario;
  const r = resolveScenario(scenario);
  const camp = nearestGuardCamp(
    campPlanner(r.seed, scenarioGen(scenario)).guards,
    r.pose.x,
    r.pose.z,
    16,
  );
  if (!camp?.guard) throw new Error('no guard camp below the scenario');
  return camp.guard;
}

/**
 * The lab scenario `cragkeeper` in test mode (the player on the stair above the chamber):
 * its guard, awake near its home, and the chamber.
 */
async function openLab(page: Page): Promise<{ guard: Row; floor: number; site: GuardSite }> {
  await page.goto('/?test=1&lab=cragkeeper');
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
    timeout: 60_000,
  });
  await step(page, 30);
  await whenIdle(page);
  const guards = (await creatures(page)).filter((c) => c.species === CRAGKEEPER);
  expect(guards).toHaveLength(1);
  const guard = guards[0];
  expect(guard.tier).toBe(1);
  const site = labSite();
  expect(Math.floor(guard.y)).toBe(site.floorY);
  return { guard, floor: site.floorY, site };
}

/**
 * Stands on the chamber's floor in the cell `dx`, `dz` from the shaft's column. The guard's
 * home is (−2, +2); (3, 2) at the east wall lies five from it, (3, −1) three to the side.
 */
async function standAt(page: Page, site: GuardSite, dx: number, dz: number): Promise<void> {
  await setPlayer(page, {
    x: site.shaftX + dx + 0.5,
    y: site.floorY,
    z: site.shaftZ + dz + 0.5,
    mode: 'walk',
  });
}

/** Stands two blocks from the creature and aims at it, from whichever side works. */
async function closeIn(page: Page, id: number): Promise<boolean> {
  const c = await creature(page, id);
  if (!c) return false;
  for (const [dx, dz] of [
    [2, 0],
    [0, -2],
    [0, 2],
    [-2, 0],
  ]) {
    await setPlayer(page, { x: c.x + dx, y: c.y, z: c.z + dz, mode: 'walk' });
    await step(page, 0);
    if (!(await page.evaluate((cid) => window.__mc.aimAt(cid), id))) continue;
    const target = await page.evaluate(() => window.__mc.target());
    if (target.kind === 'creature' && target.id === id) return true;
  }
  return false;
}

async function invulnerable(page: Page, on: boolean): Promise<void> {
  await page.evaluate(() => window.__mc.devTools(true));
  const button = page.locator('.dev-invulnerable');
  if ((await button.getAttribute('aria-checked')) !== String(on)) await button.click();
  await page.evaluate(() => window.__mc.devTools(false));
  expect((await getState(page)).devTools?.invulnerable).toBe(on);
}

async function count(page: Page, item: number): Promise<number> {
  return (await getState(page)).inventory.slots
    .filter((s) => s?.item === item)
    .reduce((n, s) => n + (s?.count ?? 0), 0);
}

async function selectItem(page: Page, item: number): Promise<void> {
  const slot = (await getState(page)).inventory.slots.findIndex((s) => s?.item === item);
  expect(slot).toBeGreaterThanOrEqual(0);
  expect(await submit(page, { kind: 'selectSlot', slot })).toBe(true);
}

/** The chamber's chest: the chest block on its floor. */
async function chamberChest(
  page: Page,
  site: GuardSite,
): Promise<{ x: number; y: number; z: number }> {
  for (let dz = -3; dz <= 3; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      const x = site.shaftX + dx;
      const z = site.shaftZ + dz;
      if ((await getBlock(page, x, site.floorY, z)) === CHEST) return { x, y: site.floorY, z };
    }
  }
  throw new Error('no chest in the chamber');
}

test('Phase 9E1 AC7.1: the Cragkeeper telegraphs, dashes and is dazed; a side-step takes nothing, standing still costs 7', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const { guard, site } = await openLab(page);
  // On the stair nobody has noticed the player.
  expect(guard.target).toBeNull();
  // Down on the floor, five blocks from it: within the lunge's gap.
  await standAt(page, site, 3, 2);
  expect(
    await stepUntil(page, 600, async () => (await stateOf(page, guard.id)) === 'telegraph'),
  ).toBe(true);
  const telegraph = await creature(page, guard.id);
  expect(telegraph?.target).toBe(0);
  // The aim is locked on the player's feet; the figure crouches into it.
  const p = (await getState(page)).player;
  expect(telegraph?.aim).not.toBeNull();
  expect(Math.hypot((telegraph?.aim?.x ?? 0) - p.x, (telegraph?.aim?.z ?? 0) - p.z)).toBeLessThan(
    0.6,
  );
  await step(page, 15);
  expect((await creature(page, guard.id))?.drawn?.telegraph ?? 0).toBeGreaterThan(0.5);

  // A side-step out of the locked line during the telegraph: the dash misses.
  await standAt(page, site, 3, -1);
  let dashed = false;
  expect(
    await stepUntil(page, TELEGRAPH_STEPS_1 + 60, async () => {
      const c = await creature(page, guard.id);
      dashed ||= c?.state === 'lunge' && (c.drawn?.dash ?? 0) > 0;
      return c?.state === 'dazed';
    }),
  ).toBe(true);
  expect(dashed).toBe(true);
  await step(page, 15);
  expect((await creature(page, guard.id))?.drawn?.dazed ?? 0).toBeGreaterThan(0.5);
  expect(await strikes(page)).toEqual([]);
  expect((await getState(page)).health).toBe(20);
  // Dazed ends in the chase again.
  expect(await stepUntil(page, 180, async () => (await stateOf(page, guard.id)) === 'chase')).toBe(
    true,
  );

  // A player standing still is struck by the dash: 7 points and the flash.
  const again = await openLab(page);
  await standAt(page, again.site, 3, 2);
  let flashed = false;
  for (let n = 0; n < 600 && (await strikes(page)).length === 0; n++) {
    await step(page, 1);
    flashed ||= await page.evaluate(() => document.querySelector('.hurt-flash.visible') !== null);
  }
  const log = await strikes(page);
  expect(log.length).toBe(1);
  expect(log[0]).toMatchObject({ creature: again.guard.id, damage: 7 });
  expect((await getState(page)).health).toBe(13);
  expect(flashed).toBe(true);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test('Phase 9E1 AC7.2: 22 iron-sword hits kill it (+1 Salve moss, task 30); salve moss heals 12', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const { guard } = await openLab(page);
  await invulnerable(page, true);
  const task = async (): Promise<number> =>
    (await getState(page)).progress?.tasks.find((t) => t.id === TASK_CRAGKEEPER)?.count ?? -1;
  expect(await task()).toBe(0);
  expect(guard.health).toBe(HEALTH_1);
  await selectItem(page, IRON_SWORD);
  const mossBefore = await count(page, SALVE_MOSS);
  let hits = 0;
  for (let tries = 0; tries < 60; tries++) {
    const c = await creature(page, guard.id);
    if (!c || c.state === 'dying') break;
    if (!(await closeIn(page, guard.id))) {
      await step(page, 3);
      continue;
    }
    expect(await page.evaluate(() => window.__mc.hit())).toMatchObject({ ok: true });
    hits++;
    await step(page, COOLDOWN_STEPS);
  }
  // The iron sword takes 8: 22 hits for 170 (Balance 1a).
  expect(hits).toBe(22);
  await expect(page.locator('.pickup-notice')).toHaveText('+1 Salve moss');
  expect(await count(page, SALVE_MOSS)).toBe(mossBefore + 1);
  expect(await task()).toBe(1);

  // Salve moss at 6 health gives 18.
  await invulnerable(page, false);
  await page.evaluate(() => window.__mc.setHealth(6));
  await selectItem(page, SALVE_MOSS);
  expect(await page.evaluate(() => window.__mc.eat())).toMatchObject({ ok: true });
  expect((await getState(page)).health).toBe(18);
  expect(await count(page, SALVE_MOSS)).toBe(mossBefore);
});

test('Phase 9E1 AC7.3, AC7.4: the chest opens in a fight; on the stair 6 up the guard gives up, healed', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const { guard, floor, site } = await openLab(page);
  await invulnerable(page, true);
  const start = (await getState(page)).player;
  await selectItem(page, IRON_SWORD);
  // A hit starts the fight.
  expect(await closeIn(page, guard.id)).toBe(true);
  expect(await page.evaluate(() => window.__mc.hit())).toMatchObject({ ok: true });
  await step(page, 3);
  const hurt = await creature(page, guard.id);
  expect(hurt?.target).toBe(0);
  expect(hurt?.health).toBe(HEALTH_1 - 8);

  // AC7.4: the chest opens while the guard fights.
  const chest = await chamberChest(page, site);
  await setPlayer(page, { x: chest.x + 2.5, y: floor, z: chest.z + 0.5, mode: 'walk' });
  await step(page, 0);
  expect(await submit(page, { kind: 'openChest', ...chest })).toBe(true);
  expect((await creature(page, guard.id))?.target).toBe(0);
  await page.keyboard.press('Escape');

  // AC7.3: up on the stair, 6 above the floor, out of its reach: it gives up and is whole.
  await setPlayer(page, { x: start.x, y: start.y, z: start.z, mode: 'walk' });
  expect(start.y - floor).toBe(6);
  expect(
    await stepUntil(page, 900, async () => (await creature(page, guard.id))?.target === null),
  ).toBe(true);
  const back = await creature(page, guard.id);
  expect(back?.health).toBe(HEALTH_1);
  expect(['return', 'idle', 'wander']).toContain(back?.state);
});

test('Phase 9E1 AC7.5, AC7.6: the Map tab shows a camp and the guarded chest; reference radar-camp', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openLab(page);
  await page.keyboard.press('KeyE');
  await page.locator('.inventory-tab[data-tab="map"]').click();
  await expect.poll(async () => (await getState(page)).ui.tab).toBe('map');
  await step(page, 20);
  const map = (await getState(page)).map;
  if (!map) throw new Error('the Map tab is not open');
  expect(map.legend.some((row) => /^Guarded chest · \d+ blocks? · /.test(row))).toBe(true);
  expect(map.legend.some((row) => /^Camp · \d+ blocks? · /.test(row))).toBe(true);
  expect(map.entries.some((e) => e.kind === 'camp')).toBe(true);
  expect(map.entries.some((e) => e.kind === 'chest' && e.guarded === true)).toBe(true);
  await page.locator('canvas.game-canvas').evaluate((node) => {
    (node as HTMLElement).style.visibility = 'hidden';
  });
  await whenIdle(page);
  await expect(page).toHaveScreenshot('radar-camp.png', { maxDiffPixelRatio: 0.05 });
});

test('Phase 9E1 AC7.6: references crag-telegraph and sword-items', async ({ page }) => {
  test.setTimeout(120_000);
  const { guard, site } = await openLab(page);
  // Tier 1 frozen mid telegraph, from the player's view.
  await standAt(page, site, 3, 2);
  expect(
    await stepUntil(page, 600, async () => (await stateOf(page, guard.id)) === 'telegraph'),
  ).toBe(true);
  await step(page, TELEGRAPH_STEPS_1 / 2);
  expect(await page.evaluate((id) => window.__mc.aimAt(id), guard.id)).toBe(true);
  await setPlayer(page, { pitch: -0.05 });
  await step(page, 0);
  await whenIdle(page);
  await expect(page).toHaveScreenshot('crag-telegraph.png');

  // The inventory with both swords and salve moss.
  await page.evaluate(() => window.__mc.clearInventory());
  await give(page, IRON_SWORD, 1);
  await give(page, STONE_SWORD, 1);
  await give(page, SALVE_MOSS, 5);
  await page.keyboard.press('KeyE');
  await expect(page.locator('.inventory-screen')).toBeVisible();
  await page.mouse.move(2, 2);
  await whenIdle(page);
  await expect(page).toHaveScreenshot('sword-items.png');
});

test('Phase 9E1 AC7.6: reference crag-tiers; both tiers in one draw call', async ({ page }) => {
  test.setTimeout(180_000);
  // Both tiers side by side, idle: Creative (nobody aggroes), two guard test camps on a
  // levelled floor (two 7 × 7 chambers in one open pit).
  await openGame(page, { gen: 4, animals: 'on', mode: 'creative' });
  const start = (await getState(page)).player;
  const x0 = Math.floor(start.x) + 12;
  const z0 = Math.floor(start.z);
  const floor = (await surfaceY(page, x0, z0)) + 1;
  await page.evaluate(
    ([x0, z0, floor, stone, air]) => {
      for (let x = x0 - 4; x <= x0 + 12; x++) {
        for (let z = z0 - 3; z <= z0 + 10; z++) {
          window.__mc.setBlock(x, floor - 1, z, stone);
          for (let y = floor; y <= floor + 9; y++) window.__mc.setBlock(x, y, z, air);
        }
      }
    },
    [x0, z0, floor, STONE, AIR],
  );
  await page.evaluate(
    ([x, y, z]) => {
      window.__mc.spawnGuardCamp(x, y, z, 1);
      window.__mc.spawnGuardCamp(x + 8, y, z, 2);
    },
    [x0, floor, z0],
  );
  await step(page, 6);
  const both = (await creatures(page)).filter((c) => c.species === CRAGKEEPER);
  expect(both.map((c) => c.tier).sort()).toEqual([1, 2]);
  expect(both.every((c) => c.target === null)).toBe(true);
  // From the side of the line between them, a little above, facing their midpoint.
  const mx = (both[0].x + both[1].x) / 2;
  const mz = (both[0].z + both[1].z) / 2;
  const ex = mx;
  const ez = mz + 6;
  const yaw = Math.atan2(-(mx - ex), -(mz - ez));
  await setPlayer(page, { x: ex, y: floor + 1, z: ez, yaw, pitch: -0.15, mode: 'fly' });
  await step(page, 0);
  await whenIdle(page);
  const withGuards = (await getState(page)).render.drawCalls;
  await expect(page).toHaveScreenshot('crag-tiers.png');
  // Both tiers in one draw call (one species): the same view without them has one fewer.
  expect((await creatures(page)).some((c) => c.species === SNARLSTUMP)).toBe(false);
  await page.evaluate(
    (ids) => ids.forEach((id) => window.__mc.removeCreature(id)),
    [both[0].id, both[1].id],
  );
  await step(page, 0);
  await whenIdle(page);
  expect(withGuards - (await getState(page)).render.drawCalls).toBe(1);
});
