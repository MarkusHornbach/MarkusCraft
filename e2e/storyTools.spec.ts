// Story 1a: the kit's additions on screen: a trigger's notice (`say`) once, never after a
// reload (AC1.2); a story chest's contents and a change kept by the store (AC1.4); a
// scenario that starts with its flags set and its story camp present (AC1.6).
import type { Page } from '@playwright/test';
import { STORY_CAMP_BASE } from '../src/creatures/camps';
import { SpeciesId } from '../src/creatures/species';
import { Item } from '../src/items/items';
import { Block } from '../src/world/blocks';
import { expect, test } from './fixtures';
import { getState, openGame, setPlayer, step, submit } from './game';

/** `kit-extras`' altar: the chest (marker `altar.chest`) and the socket (`altar.socket`). */
const CHEST = { x: 4, y: 55, z: 5 };
const SOCKET = { x: 8, y: 56, z: 5 };
/** On the altar's floor between them, both within reach. */
const ON_ALTAR = { x: 6.5, y: 55, z: 4.5 };
const NOTICE = 'Test notice: the socket is filled.';
const OPTIONS = { story: 'kit-extras', save: true, world: 'Extras test' } as const;

function chest(page: Page) {
  return page.evaluate(({ x, y, z }) => window.__mc.getChest(x, y, z), CHEST);
}

function storyCamps(page: Page): Promise<number[]> {
  return page.evaluate((base) => {
    return window.__mc
      .camps()
      .filter((c) => c.id >= base && c.id < base * 2)
      .map((c) => c.species);
  }, STORY_CAMP_BASE);
}

test('Story 1a AC1.2, AC1.4: the story chest, the socket and its notice once; a reload keeps both', async ({
  page,
}) => {
  await openGame(page, OPTIONS);
  await setPlayer(page, ON_ALTAR);
  await step(page, 2);
  // A fresh world: the contents in slot order.
  const slots = await chest(page);
  expect(slots?.slice(0, 4)).toEqual([
    { item: Block.GLOWING_WARDSTONE, count: 1 },
    { item: Item.STONE_SWORD, count: 1 },
    { item: Item.COOKED_MEAT, count: 4 },
    null,
  ]);
  // Take the stone; nothing is said yet.
  expect(await submit(page, { kind: 'openChest', ...CHEST })).toBe(true);
  const take = { kind: 'quickMove', ...CHEST, slot: 0, fromChest: true };
  expect(await submit(page, { ...take, item: Block.GLOWING_WARDSTONE })).toBe(true);
  expect(await submit(page, { kind: 'closeChest' })).toBe(true);
  const notice = page.locator('.pickup-notice');
  await step(page, 1);
  await expect(notice).not.toHaveText(NOTICE);
  expect((await chest(page))?.[0]).toBeNull();
  // Place it into the socket: the trigger fires and speaks once.
  const inv = (await getState(page)).inventory.slots;
  // The stone went into the inventory: into the bar first (a place takes a bar slot).
  const from = inv.findIndex((s) => s?.item === Block.GLOWING_WARDSTONE);
  expect(await submit(page, { kind: 'moveStack', from, to: 0 })).toBe(true);
  expect(await submit(page, { kind: 'place', ...SOCKET, slot: 0 })).toBe(true);
  await step(page, 1);
  await expect(notice).toHaveText(NOTICE);
  expect((await getState(page)).flags).toContain('socket.lit');
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);

  // The stored world: the chest stays as it was left, the socket is filled, no notice.
  await page.evaluate(() => window.__mc.save());
  await openGame(page, OPTIONS);
  await setPlayer(page, ON_ALTAR);
  await step(page, 2);
  expect((await getState(page)).flags).toContain('socket.lit');
  expect((await chest(page))?.slice(0, 2)).toEqual([null, { item: Item.STONE_SWORD, count: 1 }]);
  expect(await page.evaluate(({ x, y, z }) => window.__mc.getBlock(x, y, z), SOCKET)).toBe(
    Block.GLOWING_WARDSTONE,
  );
  await expect(notice).not.toHaveText(NOTICE);
});

test('Story 1a AC1.6: story-fight opens with its flags set and the den present', async ({
  page,
}) => {
  await page.goto('/?test=1&lab=story-fight&animals=on');
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
    timeout: 60_000,
  });
  const s = await getState(page);
  expect(s.lab?.id).toBe('story-fight');
  // The sword in hand fires `armed` (its `once` flag); `sword.taken` was set already.
  expect(s.flags).toEqual(['once.armed', 'socket.lit', 'sword.taken']);
  // The two flag tasks are done; the hunt is open.
  expect(s.progress?.done).toEqual([1000, 1001]);
  await step(page, 30);
  // One story camp: the den, of Snarlstumps.
  expect(await storyCamps(page)).toEqual([SpeciesId.SNARLSTUMP]);
});
