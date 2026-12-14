// Phase 9 part B1: health in single-player: falls, drowning, death and respawn, the hearts,
// the breath bar, the flash, the overlay, the save, the switch and the DOM cost.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { getState, openGame, setBlock, setPlayer, step, whenIdle } from './game';

const STONE = 3;
const WATER = 10;
const CHEST = 20;
const DIRT = 1;
/** The arena floor: a stone platform high in the sky, so no terrain is in the way. */
const FLOOR = 90;
const STEPS_PER_S = 60;

interface Arena {
  /** The cell above the platform where a fall lands (feet). */
  land: { x: number; z: number };
  /** The water column (feet cell at FLOOR + 1, three cells deep). */
  pool: { x: number; z: number };
  spawn: { x: number; y: number; z: number };
}

/** Opens an Adventure test world with health on and builds the arena next to the spawn. */
async function openArena(page: Page, extra: { save?: boolean } = {}): Promise<Arena> {
  await openGame(page, { mode: 'gathering', health: 'on', ...extra });
  const start = (await getState(page)).player;
  const sx = Math.floor(start.x);
  const sz = Math.floor(start.z);
  await page.evaluate(
    ([x0, z0, floor, stone, water]) => {
      for (let dz = -2; dz <= 4; dz++) {
        for (let dx = -2; dx <= 2; dx++) window.__mc.setBlock(x0 + dx, floor, z0 + dz, stone);
      }
      for (let y = floor + 1; y <= floor + 3; y++) window.__mc.setBlock(x0, y, z0 + 3, water);
    },
    [sx, sz, FLOOR, STONE, WATER],
  );
  await whenIdle(page);
  return {
    land: { x: sx, z: sz },
    pool: { x: sx, z: sz + 3 },
    spawn: { x: start.x, y: start.y, z: start.z },
  };
}

/** Steps one at a time until the player stands, at most `max` steps; the steps taken. */
function stepUntilGround(page: Page, max = 300): Promise<number> {
  return page.evaluate((limit) => {
    for (let i = 1; i <= limit; i++) {
      window.__mc.step(1);
      if (window.__mc.getState().player.onGround) return i;
    }
    return -1;
  }, max);
}

function hearts(page: Page): Promise<string | null> {
  return page.locator('.health-hearts').getAttribute('data-health');
}

async function expectAtSpawn(page: Page, spawn: Arena['spawn']): Promise<void> {
  const p = (await getState(page)).player;
  expect(Math.abs(p.x - spawn.x)).toBeLessThan(0.01);
  expect(Math.abs(p.z - spawn.z)).toBeLessThan(0.01);
  expect(Math.abs(p.y - spawn.y)).toBeLessThan(0.01);
}

test('Phase 9B1 AC4.3: a fall of 10 takes 6 points and flashes; regeneration fills the hearts after 5 + 12 s', async ({
  page,
}) => {
  const arena = await openArena(page);
  expect(await page.locator('.health.visible').count()).toBe(1);
  expect(await hearts(page)).toBe('20');
  await setPlayer(page, { x: arena.land.x + 0.5, y: FLOOR + 11, z: arena.land.z + 0.5 });
  const steps = await stepUntilGround(page);
  expect(steps).toBeGreaterThan(0);
  // The flash is on right after the landing (wall-clock 300 ms).
  const flashed = await page.evaluate(() => document.querySelector('.hurt-flash.visible') !== null);
  expect(flashed).toBe(true);
  const hit = await getState(page);
  expect(hit.health).toBe(14);
  expect(hit.dead).toBe(false);
  await step(page, 1);
  expect(await hearts(page)).toBe('14');
  await expect(page.locator('.hurt-flash.visible')).toHaveCount(0);
  // 5 s delay, then a point every 2 s: full after 17 s, not before.
  await step(page, 16 * STEPS_PER_S);
  expect((await getState(page)).health).toBe(19);
  await step(page, STEPS_PER_S + 2);
  expect((await getState(page)).health).toBe(20);
  expect(await hearts(page)).toBe('20');
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test('Phase 9B1 AC4.3: diving empties the breath bar and starts drowning', async ({ page }) => {
  const arena = await openArena(page);
  await setPlayer(page, { x: arena.pool.x + 0.5, y: FLOOR + 1, z: arena.pool.z + 0.5 });
  const breath = page.locator('.health-breath');
  await expect(breath).not.toHaveClass(/visible/);
  await step(page, 2);
  await expect(breath).toHaveClass(/visible/);
  await step(page, 15 * STEPS_PER_S);
  expect((await getState(page)).breath).toBeCloseTo(0.25, 1);
  await expect(breath).toHaveClass(/warning/);
  // Breath runs out at 20 s, the first tick 2 s later.
  await step(page, 7 * STEPS_PER_S);
  const state = await getState(page);
  expect(state.breath).toBe(0);
  expect(state.health).toBe(18);
  // Out of the water the bar refills within 2 s and hides.
  await setPlayer(page, { x: arena.land.x + 0.5, y: FLOOR + 1, z: arena.land.z + 0.5 });
  await step(page, 2 * STEPS_PER_S + 2);
  expect((await getState(page)).breath).toBe(1);
  await expect(breath).not.toHaveClass(/visible/);
});

test('Phase 9B1 AC3.1 AC3.2 AC4.3: a death in each cause shows the overlay, then the spawn with full health; the inventory is kept', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const arena = await openArena(page);
  await page.evaluate(([dirt]) => window.__mc.give(dirt, 40), [DIRT]);
  const overlay = page.locator('.death-overlay');
  const deaths: [string, () => Promise<void>, string][] = [
    [
      'fall',
      async () => {
        await setPlayer(page, { x: arena.land.x + 0.5, y: FLOOR + 31, z: arena.land.z + 0.5 });
        expect(await stepUntilGround(page)).toBeGreaterThan(0);
      },
      'You fell too far',
    ],
    [
      'drown',
      async () => {
        // From full health: 20 s of breath, then 2 points every 2 s (AC2.3: 40 s).
        await setPlayer(page, { x: arena.pool.x + 0.5, y: FLOOR + 1, z: arena.pool.z + 0.5 });
        await step(page, 40 * STEPS_PER_S - 2);
        expect((await getState(page)).dead).toBe(false);
        await step(page, 3);
      },
      'You ran out of air',
    ],
    [
      'void',
      async () => {
        await setPlayer(page, { x: arena.spawn.x, y: -25, z: arena.spawn.z });
        await step(page, 1);
      },
      'You fell out of the world',
    ],
  ];
  for (const [cause, die, text] of deaths) {
    const before = await getState(page);
    await die();
    const dead = await getState(page);
    expect(dead.dead, cause).toBe(true);
    await expect(overlay).toHaveClass(/visible/);
    await expect(overlay).toHaveText(text);
    // The record is full at once, the hearts read like a death until the respawn.
    expect(dead.health).toBe(20);
    expect(await hearts(page)).toBe('0');
    expect(dead.inventory).toEqual(before.inventory);
    expect(dead.progress).toEqual(before.progress);
    // Movement input is ignored during the overlay.
    await page.keyboard.down('KeyW');
    await step(page, 2 * STEPS_PER_S - 2);
    const held = await getState(page);
    expect(held.dead).toBe(true);
    expect(held.player.x).toBe(dead.player.x);
    expect(held.player.z).toBe(dead.player.z);
    await page.keyboard.up('KeyW');
    await step(page, 2);
    const back = await getState(page);
    expect(back.dead).toBe(false);
    await expect(overlay).not.toHaveClass(/visible/);
    await expectAtSpawn(page, arena.spawn);
    expect(back.health).toBe(20);
    expect(back.breath).toBe(1);
    expect(back.inventory).toEqual(before.inventory);
    // Protection: no damage for 3 s after the respawn.
    expect(await page.evaluate(() => window.__mc.hurt('drown'))).toMatchObject({ ok: true });
    expect((await getState(page)).health).toBe(20);
    await step(page, 3 * STEPS_PER_S);
  }
  // After the protection a hit counts again.
  await page.evaluate(() => window.__mc.hurt('drown'));
  expect((await getState(page)).health).toBe(18);
});

test('Phase 9B1 AC3.2: a death closes an open chest screen and stops a held break', async ({
  page,
}) => {
  const arena = await openArena(page);
  const chest = { x: arena.land.x + 1, y: FLOOR + 1, z: arena.land.z };
  await setBlock(page, chest.x, chest.y, chest.z, CHEST);
  await setPlayer(page, { x: arena.land.x + 0.5, y: FLOOR + 1, z: arena.land.z + 0.5 });
  const opened = await page.evaluate(
    ([x, y, z]) => window.__mc.submit({ kind: 'openChest', x, y, z }),
    [chest.x, chest.y, chest.z],
  );
  expect(opened).toMatchObject({ ok: true });
  expect((await getState(page)).ui.screen).toBe('chest');
  await page.evaluate(() => window.__mc.hurt('void'));
  const state = await getState(page);
  expect(state.dead).toBe(true);
  expect(state.ui.screen).toBe('play');
  expect(state.breaking).toBeNull();
  await step(page, 2 * STEPS_PER_S);
  expect((await getState(page)).dead).toBe(false);
});

test('Phase 9B1 AC4.3: a reload keeps the saved health', async ({ page }) => {
  await openArena(page, { save: true });
  await page.evaluate(() => window.__mc.setHealth(9));
  await page.evaluate(() => window.__mc.save());
  await page.reload();
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady());
  expect((await getState(page)).health).toBe(9);
  expect(await hearts(page)).toBe('9');
});

test('Phase 9B1 AC3.3: Creative and health=off: no damage, no hearts, the silent void', async ({
  page,
}) => {
  // Creative with health on: refused, no hearts.
  await openGame(page, { health: 'on' });
  expect((await getState(page)).health).toBeNull();
  expect(await page.evaluate(() => window.__mc.hurt('void'))).toMatchObject({
    ok: false,
    reason: 'mode',
  });
  await expect(page.locator('.health.visible')).toHaveCount(0);

  // Adventure with health off (every test page's default): a fall from 30 and the void.
  await openGame(page, { mode: 'gathering' });
  const start = (await getState(page)).player;
  await setPlayer(page, { x: start.x, y: start.y + 30, z: start.z });
  await stepUntilGround(page, 400);
  expect((await getState(page)).health).toBe(20);
  await setPlayer(page, { x: start.x, y: -25, z: start.z });
  await step(page, 2);
  const after = await getState(page);
  expect(after.dead).toBe(false);
  expect(Math.abs(after.player.x - start.x)).toBeLessThan(0.01);
  expect(after.player.y).toBeGreaterThan(0);
  await expect(page.locator('.health.visible')).toHaveCount(0);
  await expect(page.locator('.death-overlay.visible')).toHaveCount(0);
});

test('Phase 9B1 AC5.2: no DOM writes to the hearts or the breath bar at full health; under water at most one per 5 %', async ({
  page,
}) => {
  const arena = await openArena(page);
  await setPlayer(page, { x: arena.land.x + 0.5, y: FLOOR + 1, z: arena.land.z + 0.5 });
  await step(page, 10);
  const count = () =>
    page.evaluate(() => (window as unknown as { __healthWrites: number }).__healthWrites);
  await page.evaluate(() => {
    const w = window as unknown as { __healthWrites: number };
    w.__healthWrites = 0;
    const observer = new MutationObserver((records) => {
      w.__healthWrites += records.length;
    });
    const root = document.querySelector('.health');
    if (!root) throw new Error('no health row');
    observer.observe(root, { attributes: true, childList: true, subtree: true });
    (window as unknown as { __healthObserver: MutationObserver }).__healthObserver = observer;
  });
  await step(page, 600);
  expect(await count()).toBe(0);
  // Under water: 10 s take half the breath, ten steps of 5 %; each step writes the fill's
  // width and the bar's classes at most once (plus the bar showing).
  await setPlayer(page, { x: arena.pool.x + 0.5, y: FLOOR + 1, z: arena.pool.z + 0.5 });
  await page.evaluate(() => {
    (window as unknown as { __healthWrites: number }).__healthWrites = 0;
  });
  await step(page, 10 * STEPS_PER_S);
  const writes = await count();
  expect(writes).toBeGreaterThan(0);
  // One step of 5 % is a style write and at most a class toggle: 2 records per step.
  expect(writes).toBeLessThanOrEqual(2 * 11 + 2);
});

const COOKED_MEAT = 269;

function healthChange(page: Page): Promise<{ text: string; kind: string } | null> {
  return page.evaluate(() => window.__mc.healthChange());
}

test('Polish 3 AC1.3: the number beside the hearts and the change label: losses red, food green, regeneration and respawn silent', async ({
  page,
}) => {
  const arena = await openArena(page);
  const count = page.locator('.health-count');
  await expect(count).toHaveText('20 / 20');
  expect(await healthChange(page)).toBeNull();
  // A fall of 10 takes 6.
  await setPlayer(page, { x: arena.land.x + 0.5, y: FLOOR + 11, z: arena.land.z + 0.5 });
  expect(await stepUntilGround(page)).toBeGreaterThan(0);
  expect(await healthChange(page)).toEqual({ text: '-6', kind: 'loss' });
  await expect(count).toHaveText('14 / 20');
  await expect(page.locator('.health-change.visible.loss')).toHaveText('-6');
  // Hidden after 1 s of simulation time.
  await step(page, STEPS_PER_S + 1);
  expect(await healthChange(page)).toBeNull();
  await expect(page.locator('.health-change.visible')).toHaveCount(0);
  // A regeneration point (5 + 2 s after the hit) shows nothing.
  await step(page, 6 * STEPS_PER_S);
  expect((await getState(page)).health).toBe(15);
  expect(await healthChange(page)).toBeNull();
  // Cooked meat at 13 gives 6.
  await page.evaluate(() => window.__mc.setHealth(13));
  await step(page, STEPS_PER_S + 1);
  await page.evaluate(([meat]) => window.__mc.give(meat, 2), [COOKED_MEAT]);
  expect(await page.evaluate(() => window.__mc.eat())).toMatchObject({ ok: true });
  await step(page, 1);
  expect(await healthChange(page)).toEqual({ text: '+6', kind: 'heal' });
  // A regeneration point may fall into the eat's 1.2 s; it stays silent.
  await expect(count).toHaveText(`${(await getState(page)).health} / 20`);
  // A death: "0 / 20" during the overlay, the health it took, a silent respawn.
  await step(page, STEPS_PER_S + 1);
  await page.evaluate(() => window.__mc.hurt('void'));
  await step(page, 1);
  expect((await getState(page)).dead).toBe(true);
  await expect(count).toHaveText('0 / 20');
  expect((await healthChange(page))?.kind).toBe('loss');
  await step(page, 2 * STEPS_PER_S + 2);
  expect((await getState(page)).dead).toBe(false);
  await expect(count).toHaveText('20 / 20');
  expect(await healthChange(page)).toBeNull();
});

test('Polish 3 AC1.4: one write of the number per change of health', async ({ page }) => {
  const arena = await openArena(page);
  await setPlayer(page, { x: arena.land.x + 0.5, y: FLOOR + 1, z: arena.land.z + 0.5 });
  await step(page, 10);
  await page.evaluate(() => {
    const w = window as unknown as { __countWrites: number };
    w.__countWrites = 0;
    const node = document.querySelector('.health-count');
    if (!node) throw new Error('no health count');
    new MutationObserver((records) => {
      w.__countWrites += records.length;
    }).observe(node, { attributes: true, childList: true, subtree: true, characterData: true });
  });
  await step(page, 60);
  expect(
    await page.evaluate(() => (window as unknown as { __countWrites: number }).__countWrites),
  ).toBe(0);
  await page.evaluate(() => window.__mc.hurt('drown'));
  await step(page, 60);
  expect(
    await page.evaluate(() => (window as unknown as { __countWrites: number }).__countWrites),
  ).toBe(1);
});
