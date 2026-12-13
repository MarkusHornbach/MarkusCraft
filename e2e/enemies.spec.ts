// Phase 9D1: the Snarlstump on screen (chase, wind-up, slam, dodge, death by a fight,
// invulnerable, the kill and its heartwood, Creative) and the references snarl-tiers,
// snarl-windup and heartwood-items.
import type { Page } from '@playwright/test';
import { scenarioById } from '../src/scenarios/registry';
import { resolveScenario } from '../src/scenarios/resolve';
import type { ResolvedScenario, Scenario } from '../src/scenarios/types';
import { expect, test } from './fixtures';
import { getState, give, openGame, setPlayer, step, surfaceY, whenIdle } from './game';

const SNARLSTUMP = 3;
const HEARTWOOD = 273;
const HEARTWOOD_BLOCK = 22;
const TASK_DEFEAT = 27;
/** The antler spear's cooldown (`SPEAR_MELEE`, 700 ms) in steps. */
const SPEAR_STEPS = 42;
/** SNARL_WINDUP_MS_1 (850 ms, Balance 1a) in steps. */
const WINDUP_STEPS_1 = 51;

interface Row {
  id: number;
  species: number;
  camp: number;
  x: number;
  y: number;
  z: number;
  state: string;
  health: number | null;
  tier: number;
  target: number | null;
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

function resolved(): ResolvedScenario {
  return resolveScenario(scenarioById('snarlstumps') as Scenario);
}

/** The lab scenario in test mode, its camps awake. */
async function openLab(page: Page): Promise<ResolvedScenario> {
  await page.goto('/?test=1&lab=snarlstumps');
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
    timeout: 60_000,
  });
  await step(page, 30);
  await whenIdle(page);
  return resolved();
}

/** The Snarlstumps of the scenario's camp of a tier. */
async function campSnarls(page: Page, r: ResolvedScenario, tier: 1 | 2): Promise<Row[]> {
  const camp = r.camps.find((c) => c.tier === tier);
  if (!camp) throw new Error(`no tier ${tier} camp`);
  return (await creatures(page)).filter(
    (c) =>
      c.species === SNARLSTUMP && c.tier === tier && Math.hypot(c.x - camp.x, c.z - camp.z) < 16,
  );
}

/** Steps (three at a time, one tick) until `done` holds; false after `max` steps. */
async function stepUntil(page: Page, max: number, done: () => Promise<boolean>): Promise<boolean> {
  for (let n = 0; n < max; n += 3) {
    if (await done()) return true;
    await step(page, 3);
  }
  return done();
}

/** Stands four blocks from a creature on the surface. */
async function standNear(page: Page, c: Row, dx = 4, dz = 0): Promise<void> {
  const x = Math.floor(c.x + dx);
  const z = Math.floor(c.z + dz);
  await setPlayer(page, {
    x: x + 0.5,
    y: (await surfaceY(page, x, z)) + 1,
    z: z + 0.5,
    mode: 'walk',
  });
}

/** Stands two blocks from the creature and aims at it, from whichever side works. */
async function closeIn(page: Page, id: number): Promise<boolean> {
  const c = await creature(page, id);
  if (!c) return false;
  for (const [dx, dz] of [
    [0, 2],
    [2, 0],
    [0, -2],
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

test('Phase 9D1 AC6.1: a Snarlstump chases, winds up and slams for 2; walking away in the wind-up takes nothing', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const r = await openLab(page);
  // At the start nobody has noticed the player.
  expect((await creatures(page)).every((c) => c.target === null)).toBe(true);
  const [snarl] = await campSnarls(page, r, 1);
  expect(snarl).toBeDefined();
  await standNear(page, snarl);
  expect(
    await stepUntil(page, 600, async () => (await creature(page, snarl.id))?.state === 'chase'),
  ).toBe(true);
  expect((await creature(page, snarl.id))?.target).toBe(0);
  expect(
    await stepUntil(page, 600, async () => (await creature(page, snarl.id))?.state === 'windup'),
  ).toBe(true);
  // The slam lands at the end of the wind-up: 2 points, the flash.
  const before = (await getState(page)).health;
  let flashed = false;
  for (let n = 0; n < WINDUP_STEPS_1 + 6 && (await strikes(page)).length === 0; n++) {
    await step(page, 1);
    flashed ||= await page.evaluate(() => document.querySelector('.hurt-flash.visible') !== null);
  }
  const log = await strikes(page);
  expect(log.length).toBeGreaterThan(0);
  expect(log[0].damage).toBe(2);
  expect((await getState(page)).health).toBe((before ?? 0) - 2);
  expect(flashed).toBe(true);

  // Dodge: in the next wind-up the player walks well out of reach; no strike, no damage.
  expect(
    await stepUntil(page, 600, async () => (await creature(page, snarl.id))?.state === 'windup'),
  ).toBe(true);
  const health = (await getState(page)).health;
  const count = (await strikes(page)).length;
  const c = await creature(page, snarl.id);
  if (!c) throw new Error('the Snarlstump is gone');
  const p = (await getState(page)).player;
  const away = Math.hypot(p.x - c.x, p.z - c.z) || 1;
  await standNear(page, c, ((p.x - c.x) / away) * 5, ((p.z - c.z) / away) * 5);
  await step(page, WINDUP_STEPS_1 + 3);
  expect((await strikes(page)).length).toBe(count);
  expect((await getState(page)).health).toBe(health);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test('Phase 9D1 AC6.2: slams kill the player ("You lost a fight"), the chase ends; invulnerable takes nothing', async ({
  page,
}) => {
  test.setTimeout(240_000);
  const r = await openLab(page);
  const snarls = await campSnarls(page, r, 1);
  await standNear(page, snarls[0], 2);
  // The player stands still beside the camp until the slams have taken all 20 points.
  expect(await stepUntil(page, 6000, async () => (await getState(page)).dead)).toBe(true);
  await expect(page.locator('.death-overlay')).toHaveClass(/visible/);
  await expect(page.locator('.death-overlay')).toHaveText('You lost a fight');
  expect((await strikes(page)).every((s) => s.damage === 2)).toBe(true);
  // Every fight on the player ended with the death.
  expect((await creatures(page)).every((c) => c.target === null)).toBe(true);
  expect(await stepUntil(page, 600, async () => !(await getState(page)).dead)).toBe(true);
  await expect(page.locator('.death-overlay')).not.toHaveClass(/visible/);
  expect((await getState(page)).health).toBe(20);

  // Invulnerable: the slams land and take nothing.
  await openLab(page);
  await invulnerable(page, true);
  const [snarl] = await campSnarls(page, r, 1);
  await standNear(page, snarl, 2);
  expect(await stepUntil(page, 900, async () => (await strikes(page)).length >= 2)).toBe(true);
  const s = await getState(page);
  expect(s.health).toBe(20);
  expect(s.dead).toBe(false);
});

test('Phase 9D1 AC6.3: six spear hits kill a tier-1 Snarlstump (+1 Heartwood, task 27 counts); tier 2 gives 2', async ({
  page,
}) => {
  test.setTimeout(240_000);
  const r = await openLab(page);
  await invulnerable(page, true);
  const count = async (item: number): Promise<number> =>
    (await getState(page)).inventory.slots
      .filter((x) => x?.item === item)
      .reduce((n, x) => n + (x?.count ?? 0), 0);
  const task = async (): Promise<number> =>
    (await getState(page)).progress?.tasks.find((t) => t.id === TASK_DEFEAT)?.count ?? -1;
  expect(await task()).toBe(0);

  for (const tier of [1, 2] as const) {
    const [snarl] = await campSnarls(page, r, tier);
    expect(snarl.health).toBe(tier === 1 ? 27 : 40);
    const woodBefore = await count(HEARTWOOD);
    let hits = 0;
    for (let tries = 0; tries < 40; tries++) {
      const c = await creature(page, snarl.id);
      if (!c || c.state === 'dying') break;
      if (!(await closeIn(page, snarl.id))) {
        await step(page, 3);
        continue;
      }
      expect(await page.evaluate(() => window.__mc.hit())).toMatchObject({ ok: true });
      hits++;
      await step(page, SPEAR_STEPS);
    }
    // The spear takes 5: six hits for 27, eight for 40 (Balance 1a).
    expect(hits).toBe(tier === 1 ? 6 : 8);
    await expect(page.locator('.pickup-notice')).toHaveText(`+${tier} Heartwood`);
    expect(await count(HEARTWOOD)).toBe(woodBefore + tier);
    expect(await task()).toBe(tier);
  }
});

test('Phase 9D1 AC6.4: in Creative nobody aggroes', async ({ page }) => {
  test.setTimeout(120_000);
  await openGame(page, { gen: 4, animals: 'on', health: 'on', mode: 'creative' });
  const p = (await getState(page)).player;
  const camp = await page.evaluate(
    ([x, z]) => window.__mc.spawnCamp(3, x, z, 3, 1),
    [Math.floor(p.x) + 6, Math.floor(p.z)],
  );
  expect(camp).not.toBeNull();
  await step(page, 6);
  const near = (await creatures(page)).filter((c) => c.species === SNARLSTUMP);
  expect(near.length).toBeGreaterThan(0);
  await standNear(page, near[0], 2);
  await step(page, 600);
  expect((await creatures(page)).every((c) => c.target === null)).toBe(true);
  expect(await strikes(page)).toEqual([]);
  // Creative has no health at all.
  expect((await getState(page)).health).toBeNull();
});

test('Phase 9D1 AC6.5: references snarl-tiers, snarl-windup and heartwood-items; one draw call per species', async ({
  page,
}) => {
  test.setTimeout(180_000);
  // Both tiers side by side, idle: Creative (nobody aggroes), one Snarlstump a camp.
  await openGame(page, { gen: 4, animals: 'on', mode: 'creative' });
  const start = (await getState(page)).player;
  const x0 = Math.floor(start.x) + 12;
  const z0 = Math.floor(start.z);
  await setPlayer(page, { x: x0 + 0.5, y: (await surfaceY(page, x0, z0 + 8)) + 1, z: z0 + 8.5 });
  await whenIdle(page);
  await page.evaluate(
    ([x, z]) => {
      window.__mc.spawnCamp(3, x - 2, z, 1, 1);
      window.__mc.spawnCamp(3, x + 2, z, 1, 2);
    },
    [x0, z0],
  );
  await step(page, 6);
  const both = (await creatures(page)).filter((c) => c.species === SNARLSTUMP);
  expect(both.map((c) => c.tier).sort()).toEqual([1, 2]);
  // From the side of the line between them, near enough for both in the view (about 107°
  // wide), a little above (flying,
  // so no slope stands in the way), facing their midpoint.
  const mx = (both[0].x + both[1].x) / 2;
  const mz = (both[0].z + both[1].z) / 2;
  const lx = both[1].x - both[0].x;
  const lz = both[1].z - both[0].z;
  const sep = Math.hypot(lx, lz) || 1;
  const back = Math.max(4, sep * 0.55);
  const ex = mx + (-lz / sep) * back;
  const ez = mz + (lx / sep) * back;
  const top = Math.max(both[0].y, both[1].y);
  const yaw = Math.atan2(-(mx - ex), -(mz - ez));
  await setPlayer(page, { x: ex, y: top + 1.5, z: ez, yaw, pitch: -0.3, mode: 'fly' });
  await step(page, 0);
  await whenIdle(page);
  const withSnarls = (await getState(page)).render.drawCalls;
  await expect(page).toHaveScreenshot('snarl-tiers.png');
  // Both tiers in one draw call (one species): the same view without them has one fewer.
  await page.evaluate(
    (ids) => ids.forEach((id) => window.__mc.removeCreature(id)),
    [both[0].id, both[1].id],
  );
  await step(page, 0);
  await whenIdle(page);
  expect(withSnarls - (await getState(page)).render.drawCalls).toBe(1);

  // Tier 1 frozen mid wind-up, from the player's view (Adventure, health on).
  await openGame(page, { gen: 4, animals: 'on', health: 'on', mode: 'gathering' });
  const p = (await getState(page)).player;
  await page.evaluate(
    ([x, z]) => window.__mc.spawnCamp(3, x, z, 1, 1),
    [Math.floor(p.x) + 12, Math.floor(p.z) + 12],
  );
  await step(page, 6);
  const [snarl] = (await creatures(page)).filter((c) => c.species === SNARLSTUMP);
  await standNear(page, snarl, 3);
  expect(
    await stepUntil(page, 900, async () => (await creature(page, snarl.id))?.state === 'windup'),
  ).toBe(true);
  await step(page, Math.floor(WINDUP_STEPS_1 / 2));
  expect(await page.evaluate((id) => window.__mc.aimAt(id), snarl.id)).toBe(true);
  await setPlayer(page, { pitch: -0.1 });
  await step(page, 0);
  await whenIdle(page);
  await expect(page).toHaveScreenshot('snarl-windup.png');

  // The inventory with heartwood and its block.
  await page.evaluate(() => window.__mc.clearInventory());
  await give(page, HEARTWOOD, 7);
  await give(page, HEARTWOOD_BLOCK, 3);
  await page.keyboard.press('KeyE');
  await expect(page.locator('.inventory-screen')).toBeVisible();
  await page.mouse.move(2, 2);
  await whenIdle(page);
  await expect(page).toHaveScreenshot('heartwood-items.png');
});
