// Trial 1b: the Count Yard's closed fighting ground on screen: out of it both stumps are whole
// again, both dead at once are gone for good, over a reload too.
import type { Page } from '@playwright/test';
import { SNARL_HEALTH_1 } from '../src/game/config';
import { Item } from '../src/items/items';
import { Block } from '../src/world/blocks';
import { expect, test } from './fixtures';
import { getBlock, getState, openGame, setPlayer, step } from './game';
import { FIGHTS, YARD_FLAG, beatYard, fell, holdSword, stumps, yardCell } from './yard';

/** One second of simulation time (AC2.2). */
const SECOND = 60;
const OPTIONS = { story: 'story-3-trial', save: true, world: 'Ground test', ...FIGHTS } as const;

async function standOn(page: Page, marker: string, dx = 0): Promise<void> {
  const [x, y, z] = yardCell(marker);
  await setPlayer(page, { x: x + 0.5 + dx, y, z: z + 0.5, mode: 'walk' });
}

const plateStone = (page: Page): Promise<number> => getBlock(page, ...yardCell('stone-5'));

test('Trial 1b AC2.2, AC2.3: one felled and out: both whole, the plates dead; both felled: gone for good, over a reload', async ({
  page,
}) => {
  await openGame(page, OPTIONS);
  await holdSword(page);
  await standOn(page, 'camp');
  await expect.poll(async () => (await step(page, 15), (await stumps(page)).length)).toBe(2);
  const [first] = await stumps(page);
  await fell(page, first.id);
  expect(await stumps(page)).toHaveLength(1);

  // Out through the gateway: a second later both stand there whole.
  await standOn(page, 'camp', -14);
  await step(page, SECOND);
  const back = await stumps(page);
  expect(back.map((c) => c.health)).toEqual([SNARL_HEALTH_1, SNARL_HEALTH_1]);
  expect((await getState(page)).flags).not.toContain(YARD_FLAG);
  await standOn(page, 'on-5');
  await step(page, 6);
  expect(await plateStone(page)).toBe(Block.KEEPERS_LAMP);
  // Trial 1h: silence is explained.
  await expect(page.locator('.pickup-notice')).toHaveText(
    'The plate does not answer while the stumps walk.',
  );

  await beatYard(page);
  const { slots } = (await getState(page)).inventory;
  const wood = slots.reduce((n, s) => n + (s?.item === Item.HEARTWOOD ? s.count : 0), 0);
  expect(wood).toBe(2);
  await standOn(page, 'on-5');
  await step(page, 6);
  expect(await plateStone(page)).toBe(Block.KEEPERS_LAMP_LIT);

  await page.evaluate(() => window.__mc.save());
  await openGame(page, OPTIONS);
  await standOn(page, 'camp');
  await step(page, 3 * SECOND);
  expect(await stumps(page)).toEqual([]);
  expect((await getState(page)).flags).toContain(YARD_FLAG);
});
