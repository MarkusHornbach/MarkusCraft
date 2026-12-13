// Balance 1a AC1.10: the lab scenario `arena`, its dev tools and the fight readout.
import type { Page } from '@playwright/test';
import { Block } from '../src/world/blocks';
import { Item } from '../src/items/items';
import { expect, test } from './fixtures';
import { getBlock, getState, setPlayer, step, whenIdle } from './game';

const SNARLSTUMP = 3;
/** The stone sword's cooldown (650 ms) in steps. */
const SWORD_STEPS = 39;

interface Row {
  id: number;
  species: number;
  x: number;
  y: number;
  z: number;
  state: string;
  health: number | null;
}

function snarls(page: Page): Promise<Row[]> {
  return page.evaluate(() =>
    window.__mc.creatures().filter((c) => c.species === 3 && c.state !== 'dying'),
  );
}

async function openArena(page: Page): Promise<void> {
  await page.goto('/?test=1&lab=arena');
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
    timeout: 60_000,
  });
  await step(page, 3);
  await whenIdle(page);
}

async function panelButton(page: Page, label: string): Promise<void> {
  await page.evaluate(() => window.__mc.devTools(true));
  await page.locator('.dev-panel:not(.hidden)').waitFor();
  await page.getByRole('button', { name: label, exact: true }).click();
}

/** Stands two blocks from the creature, aiming at it, from whichever side works. */
async function closeIn(page: Page, id: number): Promise<boolean> {
  const c = (await snarls(page)).find((r) => r.id === id);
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

test('Balance 1a AC1.10: the arena: a single Snarlstump killed by the stone sword, the readout, Clear creatures', async ({
  page,
}) => {
  test.setTimeout(240_000);
  await openArena(page);
  const state = await getState(page);
  expect(state.lab?.id).toBe('arena');
  expect(state.health).toBe(20);
  expect(state.inventory.slots.slice(0, 6).map((s) => s?.item)).toEqual([
    Item.STONE_SWORD,
    Item.IRON_SWORD,
    Item.ANTLER_SPEAR,
    Item.STONE_PICKAXE,
    Item.COOKED_MEAT,
    Item.SALVE_MOSS,
  ]);
  // The floor under the start and the room's log column 12 ahead (east).
  const p = state.player;
  const [x, y, z] = [Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)];
  expect(await getBlock(page, x, y - 1, z)).toBe(Block.STONE);
  expect(await getBlock(page, x + 12, y + 1, z)).toBe(Block.LOG);
  expect(await page.evaluate(() => window.__mc.lastFight())).toBeNull();

  // A single tier-1 Snarlstump ahead, from the panel.
  await panelButton(page, 'Single Snarlstump');
  expect((await getState(page)).devTools?.message).toBe('Single Snarlstump placed');
  await expect(page.locator('.dev-fight')).toHaveText('Last fight: none yet');
  await page.evaluate(() => window.__mc.devTools(false));
  await step(page, 6);
  const [snarl] = await snarls(page);
  expect(snarl.health).toBe(27);
  expect(await snarls(page)).toHaveLength(1);

  // Real input: key 1 holds the stone sword, the held left button hits at each ready time.
  await page.keyboard.press('Digit1');
  expect((await getState(page)).selectedSlot).toBe(1);
  expect(await closeIn(page, snarl.id)).toBe(true);
  await page.mouse.move(480, 270);
  await page.mouse.down();
  for (let tries = 0; tries < 40 && (await snarls(page)).length > 0; tries++) {
    await closeIn(page, snarl.id);
    await step(page, SWORD_STEPS / 3);
  }
  await page.mouse.up();
  expect(await snarls(page)).toHaveLength(0);

  // The fight ends when nothing targets the player: 27 health at 6 a hit is 5 hits.
  await step(page, 6);
  const fight = await page.evaluate(() => window.__mc.lastFight());
  expect(fight).toMatchObject({ hits: 5, of: 20, died: false });
  expect(fight?.ms).toBeGreaterThan(0);
  await page.evaluate(() => window.__mc.devTools(true));
  await expect(page.locator('.dev-fight')).toHaveText(
    /^Last fight: \d+\.\d s, lost \d+ of 20 health, 5 hits, \d+ dodged$/,
  );

  // "Clear creatures" takes every test camp's creatures.
  await page.getByRole('button', { name: 'Single strong Snarlstump', exact: true }).click();
  await step(page, 6);
  expect((await snarls(page)).map((c) => c.health)).toEqual([40]);
  await page.getByRole('button', { name: 'Clear creatures', exact: true }).click();
  expect((await getState(page)).devTools?.message).toBe('Creatures cleared');
  await step(page, 6);
  expect(
    await page.evaluate(
      (species) => window.__mc.creatures().filter((c) => c.species === species),
      SNARLSTUMP,
    ),
  ).toEqual([]);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});
