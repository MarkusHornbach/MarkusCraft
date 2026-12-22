// Trial 1a: plates, named cells and appearing blocks on screen: the Count Yard's stones and its
// door over a reload, and a step on a plate with the keys in the neutral yard.
import type { Page } from '@playwright/test';
import { Block } from '../src/world/blocks';
import { layoutOf } from '../src/story/baseLayout';
import type { Story } from '../src/story/story';
import { STORY_3_TRIAL } from '../src/story/story3/trial';
import { COUNT_PLACES } from '../src/story/story3/works';
import { KIT_PLATES } from '../src/story/testStories';
import { expect, test } from './fixtures';
import { FIGHTS, beatYard } from './yard';
import { getBlock, getState, give, openGame, setPlayer, step, submit } from './game';

type At = readonly [number, number, number];

/** 100 ms of simulation time (AC1.2). */
const SOON = 6;

function cellOf(story: Story, marker: string): At {
  const m = layoutOf(story).markers.get(marker);
  if (!m) throw new Error(marker);
  return m.from;
}

const at = (page: Page, [x, y, z]: At): Promise<number> => getBlock(page, x, y, z);
/** The bar's slot with the planks (Trial 1f: the trial's start has tools in the first ones). */
const planksSlot = async (page: Page): Promise<number> =>
  (await getState(page)).inventory.slots.findIndex((s) => s?.item === Block.PLANKS);
const place = async (page: Page, [x, y, z]: At): Promise<true | string> =>
  submit(page, { kind: 'place', x, y, z, slot: await planksSlot(page) });
const standOn = (page: Page, [x, y, z]: At): Promise<void> =>
  setPlayer(page, { x: x + 0.5, y, z: z + 0.5 });

test('Trial 1a AC1.1 to AC1.3: the yard takes blocks on its plates only, a stone answers each, and the count opens the door for good', async ({
  page,
}) => {
  const yard = (marker: string): At => cellOf(STORY_3_TRIAL, `yard.${marker}`);
  const options = { story: 'story-3-trial', save: true, world: 'Yard test', ...FIGHTS } as const;
  await openGame(page, options);
  // Trial 1b: the plates answer once the yard's camp is beaten.
  await give(page, Block.PLANKS, 9);
  await beatYard(page);
  await submit(page, { kind: 'selectSlot', slot: await planksSlot(page) });

  // By foot: the stone in the same place glows, and goes dark again.
  await standOn(page, yard('on-5'));
  await step(page, SOON);
  expect(await at(page, yard('stone-5'))).toBe(Block.GLOWING_WARDSTONE);
  const [x, y, z] = yard('on-5');
  await standOn(page, [x + 1, y, z]);
  await step(page, SOON);
  expect(await at(page, yard('stone-5'))).toBe(Block.WARDSTONE);
  // Beside the plate: protected.
  expect(await place(page, [x, y, z + 1])).toBe('protected');

  for (const { place: n, stood } of COUNT_PLACES) {
    if (!stood) continue;
    const on = yard(`on-${n}`);
    await standOn(page, [on[0] + 1, on[1], on[2]]);
    expect(await at(page, yard('door'))).toBe(Block.WARDSTONE_BRICKS);
    expect(await place(page, on)).toBe(true);
    await step(page, SOON);
    expect(await at(page, yard(`stone-${n}`))).toBe(Block.GLOWING_WARDSTONE);
  }
  expect((await getState(page)).flags).toContain('yard.open');
  expect(await at(page, yard('door'))).toBe(Block.AIR);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);

  await page.evaluate(() => window.__mc.save());
  await openGame(page, options);
  await step(page, SOON);
  expect(await at(page, yard('door'))).toBe(Block.AIR);
  expect((await getState(page)).progress?.done).toEqual([1000]);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test('Trial 1a AC1.2, AC1.4: walking with the keys over a plate lights its stone; a block appears once its cell is free', async ({
  page,
}) => {
  const yard = (marker: string): At => cellOf(KIT_PLATES, `yard.${marker}`);
  await openGame(page, { story: 'kit-plates' });
  // The yard's west end; plate B lies two ahead (+x).
  const on = yard('on-b');
  await setPlayer(page, { x: on[0] - 1.2, y: on[1], z: on[2] + 0.5, yaw: -Math.PI / 2 });
  await step(page, 2);
  expect(await at(page, yard('stone-b'))).toBe(Block.WARDSTONE);
  await page.keyboard.down('KeyW');
  let lit = false;
  for (let i = 0; i < 60 && !lit; i++) {
    await step(page, 1);
    lit = (await at(page, yard('stone-b'))) === Block.GLOWING_WARDSTONE;
  }
  await page.keyboard.up('KeyW');
  expect(lit).toBe(true);
  expect(await at(page, yard('block'))).toBe(Block.STONE);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});
