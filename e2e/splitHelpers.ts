// Language 1a: splitting stacks in the lab scenario `split`: a chest with full stacks two blocks
// ahead (0 stone, 1 planks, 2 logs, 3 coal: 99 each, 4 torches: 7), the player with 20 stone
// (slot 0), 90 planks (1), full stacks of dirt in 2 to 33, and the slots 34 and 35 free.
import type { Page } from '@playwright/test';
import { chestSlot, getChest } from './chests';
import { getState, inventory, submit, whenIdle } from './game';
import { resolved, untilReady } from './labHelpers';

export const STONE = 3;
export const PLANKS = 7;

export const chestSel = (i: number): string => `.chest-slot[data-side="chest"][data-index="${i}"]`;
export const mineSel = (i: number): string => `.chest-slot[data-side="player"][data-index="${i}"]`;
export const invSel = (i: number): string => `.inv-slot[data-index="${i}"]`;
export { chestSlot };

function cell(): { x: number; y: number; z: number } {
  const { r } = resolved('split');
  return { x: r.stand.x + 2, y: r.stand.y, z: r.stand.z };
}

export async function openSplitLab(page: Page, query = ''): Promise<void> {
  await page.goto(`/?test=1&lab=split${query}`);
  await untilReady(page);
  await whenIdle(page);
}

/** Opens the scenario's chest by its action, as the place input does. */
export async function openTheChest(page: Page): Promise<void> {
  if ((await submit(page, { kind: 'openChest', ...cell() })) !== true) throw new Error('no chest');
}

/** The stacks of the chest, as [item, count] or null, from its first slot on. */
export async function inChest(page: Page, slot: number) {
  const c = cell();
  return (await getChest(page, c.x, c.y, c.z))?.[slot] ?? null;
}

export async function mine(page: Page, slot: number) {
  return (await inventory(page))[slot];
}

export async function ui(page: Page) {
  return (await getState(page)).ui;
}

export const infoLine = (page: Page): Promise<string> =>
  page.evaluate(() => window.__mc.infoLine());
