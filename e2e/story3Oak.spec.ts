// Story 3 H8 AC8.8: the Old Oak from its lab scenario: the last stump falls, the roots open, the box is there.
import { layoutOf } from '../src/story/baseLayout';
import { STORY_3 } from '../src/story/story3/story3';
import { Block } from '../src/world/blocks';
import { expect, test } from './fixtures';
import { getState, step, whenIdle } from './game';
import { untilReady } from './labHelpers';
import { FIGHTS, fell, holdSword, stumps } from './yard';

type At = readonly [number, number, number];

function marker(name: string): At {
  const m = layoutOf(STORY_3).markers.get(`oak.${name}`);
  if (!m) throw new Error(name);
  return m.from;
}

test('Story 3 H8 AC8.8: the roots open when the last stump falls, and the box is there', async ({
  page,
}) => {
  const query = new URLSearchParams({ test: '1', lab: 'story-3-oak', ...FIGHTS });
  await page.goto(`/?${query}`);
  await untilReady(page);
  await whenIdle(page);
  await step(page, 2);
  const door = marker('door');
  const block = ([x, y, z]: At): Promise<number> =>
    page.evaluate(([a, b, c]) => window.__mc.getBlock(a, b, c), [x, y, z] as const);
  expect(await block(door)).toBe(Block.PLANKS);
  expect(await block(marker('chest'))).toBe(Block.CHEST);
  await holdSword(page);
  await expect.poll(async () => (await step(page, 15), (await stumps(page)).length)).toBe(3);
  const [first, second, last] = await stumps(page);
  if (!first || !second || !last) throw new Error('three stumps');
  await fell(page, first.id);
  await fell(page, second.id);
  expect(await block(door)).toBe(Block.PLANKS);
  await fell(page, last.id);
  await step(page, 2);
  expect((await getState(page)).flags).toContain('camp.oak-yard.beaten');
  expect(await block(door)).toBe(Block.AIR);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});
