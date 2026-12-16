// Story 2a: a story's own unlock table on screen (AC1.2) and a story scenario that opens in
// the middle of its book (AC1.6), both on the neutral test story `kit-progress`.
import { Block } from '../src/world/blocks';
import { Item } from '../src/items/items';
import { expect, test } from './fixtures';
import { getState, openGame } from './game';

/** `kit-progress`' level-1 recipes: planks, sticks, workbench, wooden pickaxe. */
const LEVEL_ONE = [1, 2, 3, 4];

test('Story 2a AC1.2: a kit-progress world starts with only its level-1 recipes and the map', async ({
  page,
}) => {
  await openGame(page, { story: 'kit-progress' });
  const s = await getState(page);
  expect(s.story?.id).toBe('kit-progress');
  expect(s.progress?.level).toBe(1);
  expect(s.progress?.chapter).toBe(1000);
  const open = s.recipes.filter((r) => !r.locked).map((r) => r.id);
  expect(open.sort((a, b) => a - b)).toEqual(LEVEL_ONE);
  // Named unlocks are the story's; an unnamed recipe opens at the top level (7).
  const unlock = (id: number) => s.recipes.find((r) => r.id === id)?.unlock;
  expect(unlock(7)).toEqual({ level: 2 });
  expect(unlock(20)).toEqual({ task: 1004 });
  expect(unlock(27)).toEqual({ level: 7 });
  expect(s.radar?.unlocked).toBe(true);
});

test('Story 2a AC1.6: story-midbook opens chapter 1001 at level 2 with its recipes and inventory', async ({
  page,
}) => {
  await page.goto('/?test=1&lab=story-midbook');
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady());
  const s = await getState(page);
  expect(s.story?.id).toBe('kit-progress');
  expect(s.progress?.chapter).toBe(1001);
  expect(s.progress?.done).toEqual([1000, 1001, 1002]);
  expect(s.progress?.xp).toBe(90);
  expect(s.progress?.level).toBe(2);
  expect(s.progress?.tasks.map((t) => t.id)).toEqual([1003, 1004]);
  // Level 2 opens the wooden axe, shovel and the stone pickaxe; level 3's stay locked.
  const locked = (id: number) => s.recipes.find((r) => r.id === id)?.locked;
  expect([5, 6, 7].map(locked)).toEqual([false, false, false]);
  expect([8, 10, 20].map(locked)).toEqual([true, true, true]);
  const slots = s.inventory.slots;
  expect(slots[0]).toEqual({ item: Item.IRON_SWORD, count: 1 });
  expect(slots[3]).toEqual({ item: Block.PLANKS, count: 16 });
  expect(s.flags).toEqual(expect.arrayContaining(['supply.taken', 'wall.built']));
});
