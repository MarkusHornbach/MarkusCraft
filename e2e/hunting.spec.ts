// Phase 9C1: hunting alone (the attack, the tint and the fall, drops, the spear, a block in
// the way, eating, Creative), its references and draw calls.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import {
  getState,
  give,
  inventory,
  openGame,
  setBlock,
  setPlayer,
  step,
  surfaceY,
  whenIdle,
} from './game';

const TUFTHOP = 1;
const BRAMBLEBUCK = 2;
const STONE = 3;
const TUFT_BLOCK = 21;
const RAW_MEAT = 268;
const COOKED_MEAT = 269;
const ANTLER = 270;
const TUFT = 271;
const ANTLER_SPEAR = 272;
/** The hand's cooldown (`MELEE_HAND`, 400 ms) in steps. */
const COOLDOWN_STEPS = 24;
/** The antler spear's cooldown (`SPEAR_MELEE`, 700 ms) in steps. */
const SPEAR_STEPS = 42;
/** CREATURE_DEATH_MS in steps, and a tick more. */
const DEATH_STEPS = 36 + 3;
/** EAT_MS in steps. */
const EAT_STEPS = 72;
const TUFTHOP_RESPAWN_STEPS = 120 * 60;

interface Row {
  id: number;
  species: number;
  camp: number;
  x: number;
  y: number;
  z: number;
  state: string;
  health: number | null;
}

function creatures(page: Page): Promise<Row[]> {
  return page.evaluate(() => window.__mc.creatures());
}

async function creature(page: Page, id: number): Promise<Row | undefined> {
  return (await creatures(page)).find((c) => c.id === id);
}

/** An Adventure world with animals and health, the inventory empty. */
async function openHunt(page: Page, mode: 'gathering' | 'creative' = 'gathering'): Promise<void> {
  await openGame(page, { gen: 4, animals: 'on', health: 'on', mode });
  if (mode === 'gathering') await page.evaluate(() => window.__mc.clearInventory());
  await step(page, 3);
}

/** The first creature of the spawn camp (a Tufthop camp). */
async function spawnTufthop(page: Page): Promise<Row> {
  const row = (await creatures(page)).find((c) => c.camp === 0);
  if (!row) throw new Error('no creature at the spawn camp');
  return row;
}

/** A test camp of one creature at (x, z) on land (seed 1337: the spawn camp + 40 east or south); returns it. */
async function oneCreature(page: Page, species: number, x: number, z: number): Promise<Row> {
  // A camp wakes with a player near it.
  const y = (await surfaceY(page, x, z + 8)) + 1;
  await setPlayer(page, { x: x + 0.5, y, z: z + 8.5, mode: 'walk' });
  await whenIdle(page);
  const camp = await page.evaluate(
    ([s, cx, cz]) => window.__mc.spawnCamp(s, cx, cz, 1),
    [species, x, z],
  );
  await step(page, 6);
  const row = (await creatures(page)).find((c) => c.camp === camp);
  if (!row) throw new Error('the test camp has no creature');
  return row;
}

/**
 * Stands two blocks from the creature and aims at it (it may have moved): south of it, or
 * another side where something (a tree) stands in the way.
 */
async function closeIn(page: Page, id: number): Promise<void> {
  const c = await creature(page, id);
  if (!c) throw new Error(`creature ${id} is gone`);
  for (const [dx, dz] of [
    [0, 2],
    [2, 0],
    [0, -2],
    [-2, 0],
  ]) {
    await setPlayer(page, { x: c.x + dx, y: c.y, z: c.z + dz, mode: 'walk' });
    // Drawn where it stands now.
    await step(page, 0);
    expect(await page.evaluate((cid) => window.__mc.aimAt(cid), id)).toBe(true);
    const target = await page.evaluate(() => window.__mc.target());
    if (target.kind === 'creature' && target.id === id) return;
  }
  throw new Error(`creature ${id} cannot be aimed at from any side`);
}

async function hold(page: Page, button: 'left' | 'right' = 'left'): Promise<void> {
  await page.mouse.move(480, 270);
  await page.mouse.down({ button });
}

test('Phase 9C1 AC5.1, AC5.6: four hand hits 0.4 s apart kill a Tufthop; tint, fall, drops, notices, respawn, draw calls', async ({
  page,
}) => {
  test.setTimeout(240_000);
  await openHunt(page);
  const first = await spawnTufthop(page);
  expect(first.health).toBe(4);
  await closeIn(page, first.id);
  await expect(page.locator('.crosshair')).toHaveClass(/on-creature/);
  await hold(page);
  // The press is the first hit.
  expect((await creature(page, first.id))?.health).toBe(3);
  for (let hit = 2; hit <= 4; hit++) {
    await step(page, COOLDOWN_STEPS - 1);
    // It fled a little: close in again before the next hit of the held input.
    await closeIn(page, first.id);
    expect((await creature(page, first.id))?.health).toBe(5 - hit);
    await step(page, 1);
    expect((await creature(page, first.id))?.health).toBe(4 - hit);
  }
  await page.mouse.up();
  const dying = await creature(page, first.id);
  expect(dying?.state).toBe('dying');
  expect(await inventory(page)).toEqual(
    expect.arrayContaining([
      { item: RAW_MEAT, count: 1 },
      { item: TUFT, count: 4 },
    ]),
  );
  await expect(page.locator('.pickup-notice')).toHaveText('+4 Tuft');
  // One draw call per species, also while it falls: the same view without any creature
  // has at most two calls fewer.
  await step(page, 12);
  expect((await creature(page, first.id))?.state).toBe('dying');
  const dyingCalls = (await getState(page)).render.drawCalls;
  const shown = await creatures(page);
  await page.evaluate(
    (ids) => {
      for (const id of ids) window.__mc.removeCreature(id);
    },
    shown.filter((c) => c.state !== 'dying').map((c) => c.id),
  );
  await page.evaluate(() => window.__mc.step(0));
  expect((await getState(page)).render.drawCalls).toBe(dyingCalls);
  await step(page, DEATH_STEPS);
  const noneCalls = (await getState(page)).render.drawCalls;
  expect(dyingCalls - noneCalls).toBe(1);
  expect(await creature(page, first.id)).toBeUndefined();
  // The dying creature is no target any more.
  await expect(page.locator('.crosshair')).not.toHaveClass(/on-creature/);
  // The camp is full again after the respawn time.
  const count = (await page.evaluate(() => window.__mc.camps())).find((c) => c.id === 0)?.count;
  for (let i = 0; i < TUFTHOP_RESPAWN_STEPS / 600; i++) await step(page, 600);
  await step(page, 6);
  const back = (await creatures(page)).filter((c) => c.camp === 0);
  expect(back.length).toBe(count);
  expect(back.some((c) => c.id === first.id)).toBe(true);
});

test('Phase 9C1 AC5.2: the spear kills a Bramblebuck in two hits; a block in the way takes the break', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openHunt(page);
  const spawn = await spawnTufthop(page);
  const buck = await oneCreature(page, BRAMBLEBUCK, Math.floor(spawn.x) + 40, Math.floor(spawn.z));
  expect(buck.health).toBe(10);
  await give(page, ANTLER_SPEAR, 1);
  await closeIn(page, buck.id);
  expect((await page.evaluate(() => window.__mc.hit())) as { ok: boolean }).toMatchObject({
    ok: true,
  });
  expect((await creature(page, buck.id))?.health).toBe(5);
  // Too early: the press is buffered, nothing is sent (Balance 1a); 700 ms later it is
  // older than the buffer and dropped.
  await closeIn(page, buck.id);
  expect(await page.evaluate(() => window.__mc.hit())).toBeNull();
  expect((await page.evaluate(() => window.__mc.attackCooldown())).buffered).toBe(true);
  await step(page, SPEAR_STEPS);
  expect((await creature(page, buck.id))?.health).toBe(5);
  await closeIn(page, buck.id);
  expect(await page.evaluate(() => window.__mc.hit())).toMatchObject({ ok: true });
  expect((await creature(page, buck.id))?.state).toBe('dying');
  const slots = await inventory(page);
  expect(slots).toEqual(
    expect.arrayContaining([
      { item: ANTLER_SPEAR, count: 1 },
      { item: RAW_MEAT, count: 3 },
      { item: ANTLER, count: 1 },
    ]),
  );

  // A wall between the eye and a creature: the block is the target, the press breaks it.
  const hop = await oneCreature(page, TUFTHOP, Math.floor(spawn.x), Math.floor(spawn.z) + 40);
  await closeIn(page, hop.id);
  const p = (await getState(page)).player;
  const c = await creature(page, hop.id);
  if (!c) throw new Error('the Tufthop is gone');
  // A block halfway, at the height between eye and the creature's centre.
  const wall = {
    x: Math.floor((p.x + c.x) / 2),
    y: Math.floor((p.y + 1.6 + c.y + 0.3) / 2),
    z: Math.floor((p.z + c.z) / 2),
  };
  await setBlock(page, wall.x, wall.y, wall.z, STONE);
  await whenIdle(page);
  expect(await page.evaluate((id) => window.__mc.aimAt(id), hop.id)).toBe(true);
  expect(await page.evaluate(() => window.__mc.target())).toEqual({ kind: 'block', id: STONE });
  expect(await page.evaluate(() => window.__mc.hit())).toBeNull();
  await hold(page);
  expect((await getState(page)).breaking).toMatchObject(wall);
  await page.mouse.up();
  expect((await creature(page, hop.id))?.health).toBe(4);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test('Phase 9C1 AC5.3: holding place with cooked meat heals 6 after 1.2 s; at full health "You are not hurt"', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openHunt(page);
  await give(page, COOKED_MEAT, 3);
  await page.evaluate(() => window.__mc.setHealth(10));
  // Looking at the sky: no block to place against, nothing to open.
  await setPlayer(page, { pitch: 1.2 });
  await hold(page, 'right');
  await step(page, 1);
  await expect(page.locator('.eat-bar')).toBeVisible();
  await step(page, EAT_STEPS - 1);
  expect((await getState(page)).health).toBe(10);
  await step(page, 1);
  expect((await inventory(page))[0]).toEqual({ item: COOKED_MEAT, count: 2 });
  await page.mouse.up({ button: 'right' });
  await step(page, 1);
  await expect(page.locator('.eat-bar')).toBeHidden();
  const healed = await getState(page);
  expect(healed.health).toBe(16);

  // A release cancels: half a bar eats nothing.
  await hold(page, 'right');
  await step(page, 40);
  await page.mouse.up({ button: 'right' });
  await step(page, 60);
  expect((await inventory(page))[0]).toEqual({ item: COOKED_MEAT, count: 2 });

  // At full health the bar does not start.
  await page.evaluate(() => window.__mc.setHealth(20));
  await hold(page, 'right');
  await step(page, 2);
  await expect(page.locator('.eat-bar')).toBeHidden();
  await expect(page.locator('.hud-message')).toHaveText('You are not hurt');
  await step(page, EAT_STEPS + 2);
  await page.mouse.up({ button: 'right' });
  expect((await inventory(page))[0]).toEqual({ item: COOKED_MEAT, count: 2 });
  // The test tool does the same as the held input.
  await page.evaluate(() => window.__mc.setHealth(12));
  expect(await page.evaluate(() => window.__mc.eat())).toMatchObject({ ok: true });
  expect((await getState(page)).health).toBeGreaterThanOrEqual(18);
  expect((await inventory(page))[0]).toEqual({ item: COOKED_MEAT, count: 1 });
});

test('Phase 9C1 AC5.4: in Creative one hit removes a creature and the inventory stays as it was', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openHunt(page, 'creative');
  const before = await inventory(page);
  const hop = await spawnTufthop(page);
  await closeIn(page, hop.id);
  await hold(page);
  expect((await creature(page, hop.id))?.state).toBe('dying');
  await page.mouse.up();
  await step(page, DEATH_STEPS);
  expect(await creature(page, hop.id)).toBeUndefined();
  expect(await inventory(page)).toEqual(before);
});

test('Phase 9C1 AC5.5: references hunt-target, hunt-hurt, eat-bar and item-icons-hunting', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openHunt(page);
  const hop = await spawnTufthop(page);
  await closeIn(page, hop.id);
  await whenIdle(page);
  await expect(page.locator('.crosshair')).toHaveClass(/on-creature/);
  await expect(page).toHaveScreenshot('hunt-target.png');

  // The red tint, held still: no step after the hit.
  expect(await page.evaluate(() => window.__mc.hit())).toMatchObject({ ok: true });
  await page.evaluate(() => window.__mc.step(0));
  await whenIdle(page);
  await expect(page).toHaveScreenshot('hunt-hurt.png');

  // The eat bar at half.
  await page.evaluate(() => window.__mc.clearInventory());
  await give(page, RAW_MEAT, 1);
  await page.evaluate(() => window.__mc.setHealth(10));
  await setPlayer(page, { pitch: 1.2 });
  await hold(page, 'right');
  await step(page, EAT_STEPS / 2 + 1);
  await whenIdle(page);
  await expect(page.locator('.eat-bar')).toBeVisible();
  await expect(page).toHaveScreenshot('eat-bar.png');
  await page.mouse.up({ button: 'right' });

  // The inventory with the five items and the tuft block.
  await page.evaluate(() => window.__mc.clearInventory());
  for (const item of [RAW_MEAT, COOKED_MEAT, ANTLER, TUFT, ANTLER_SPEAR, TUFT_BLOCK]) {
    await give(page, item, item === ANTLER_SPEAR ? 1 : 5);
  }
  await page.keyboard.press('KeyE');
  await expect(page.locator('.inventory-screen')).toBeVisible();
  // No slot under the mouse.
  await page.mouse.move(2, 2);
  await whenIdle(page);
  await expect(page).toHaveScreenshot('item-icons-hunting.png');
});
