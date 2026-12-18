// Polish 4a AC1.2: a timed notice (a story's `say`) is gone after its duration in simulation
// time, and a world opened in the same page starts without the earlier world's notice.
import { STORY_NOTICE_MS } from '../src/game/config';
import { Block } from '../src/world/blocks';
import { expect, test } from './fixtures';
import type { Page } from '@playwright/test';
import { getState, openGame, setPlayer, step, submit } from './game';

const SOCKET = { x: 8, y: 56, z: 5 };
const ON_ALTAR = { x: 6.5, y: 55, z: 4.5 };
const NOTICE = 'Test notice: the socket is filled.';

/** Fills the socket of `kit-extras`' altar: its trigger says `NOTICE`. */
async function fillSocket(page: Page): Promise<void> {
  await setPlayer(page, ON_ALTAR);
  await step(page, 2);
  await page.evaluate((id) => window.__mc.give(id, 1), Block.GLOWING_WARDSTONE);
  const inv = (await getState(page)).inventory.slots;
  const from = inv.findIndex((s) => s?.item === Block.GLOWING_WARDSTONE);
  // `give` fills the bar first.
  expect(from).toBeGreaterThanOrEqual(0);
  expect(from).toBeLessThan(9);
  expect(await submit(page, { kind: 'place', ...SOCKET, slot: from })).toBe(true);
  await step(page, 1);
}

const OPTIONS = { story: 'kit-extras', save: true, world: 'Notice test' } as const;

test('Polish 4a AC1.2: a story notice ends after its duration in simulation time', async ({
  page,
}) => {
  await openGame(page, OPTIONS);
  await fillSocket(page);
  const notice = page.locator('.pickup-notice');
  await expect(notice).toHaveText(NOTICE);
  const steps = Math.ceil((STORY_NOTICE_MS / 1000) * 60);
  await step(page, steps - 10);
  await expect(notice).toHaveText(NOTICE);
  await step(page, 20);
  await expect(notice).not.toHaveClass(/visible/);
});

test('Polish 4a AC1.2: a world opened in the same page starts without the earlier notice', async ({
  page,
}) => {
  await openGame(page, OPTIONS);
  // Run a while, so the clock is far ahead of where the next world's starts.
  await step(page, 600);
  await fillSocket(page);
  const notice = page.locator('.pickup-notice');
  await expect(notice).toHaveText(NOTICE);
  await page.evaluate(() => window.__mc.openWorld('Second', 1337));
  await step(page, 1);
  await expect(notice).not.toHaveClass(/visible/);
  await step(page, 120);
  await expect(notice).not.toHaveClass(/visible/);
});
