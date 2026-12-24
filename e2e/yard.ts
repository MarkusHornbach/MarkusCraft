// Trial 1b: helpers of the specs that fight in Story 3's Count Yard.
import type { Page } from '@playwright/test';
import { Item } from '../src/items/items';
import { layoutOf } from '../src/story/baseLayout';
import { STORY_3_TRIAL } from '../src/story/story3/trial';
import { expect } from './fixtures';
import { getState, give, setPlayer, step, submit } from './game';

/** Creatures and health on: a player without health is no target, so it is never "inside". */
export const FIGHTS = { animals: 'on', health: 'on' } as const;
export const YARD_FLAG = 'camp.count-yard.beaten';

/** The stone sword's cooldown and more, in steps. */
const SWING = 45;

export function yardCell(marker: string): readonly [number, number, number] {
  const m = layoutOf(STORY_3_TRIAL).markers.get(`yard.${marker}`);
  if (!m) throw new Error(marker);
  return m.from;
}

/** The yard's stumps that are not falling over. */
export function stumps(
  page: Page,
): Promise<{ id: number; x: number; y: number; z: number; health: number | null }[]> {
  return page.evaluate(() =>
    window.__mc.creatures().filter((c) => c.species === 3 && c.state !== 'dying'),
  );
}

/** Puts the player on the yard's floor, 1.2 blocks beside a stump, still inside the ground. */
export async function standBy(page: Page, c: { x: number; y: number; z: number }): Promise<void> {
  // Story 3 H8: the oak's yard lies higher; a stump stands on the floor of its own.
  const [x] = yardCell('camp');
  await setPlayer(page, { x: c.x + (c.x > x ? -1.2 : 1.2), y: c.y, z: c.z, mode: 'walk' });
}

/** Strikes one stump until it falls (the player's health kept up: these specs test no danger). */
export async function fell(page: Page, id: number): Promise<void> {
  for (let i = 0; i < 40; i++) {
    const c = (await stumps(page)).find((s) => s.id === id);
    if (!c) return;
    await page.evaluate(() => window.__mc.setHealth(20));
    await standBy(page, c);
    await submit(page, { kind: 'hit', creature: id });
    await step(page, SWING);
  }
  throw new Error('the stump did not fall');
}

/** Gives a stone sword and holds it. */
export async function holdSword(page: Page): Promise<void> {
  await give(page, Item.STONE_SWORD, 1);
  const { slots } = (await getState(page)).inventory;
  const slot = slots.findIndex((s) => s?.item === Item.STONE_SWORD);
  await submit(page, { kind: 'selectSlot', slot });
}

/** Beats the yard's camp: both stumps dead at once. */
export async function beatYard(page: Page): Promise<void> {
  await holdSword(page);
  const [x, y, z] = yardCell('camp');
  await setPlayer(page, { x: x + 0.5, y, z: z + 0.5, mode: 'walk' });
  await expect.poll(async () => (await step(page, 15), (await stumps(page)).length)).toBe(2);
  for (const { id } of await stumps(page)) await fell(page, id);
  expect((await getState(page)).flags).toContain(YARD_FLAG);
}
