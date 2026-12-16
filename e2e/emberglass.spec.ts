// Story 2a AC1.7: Emberglass (block 28) in the lab scenario `emberglass`: it lights 14 at
// midnight, recipe 28 is made at the furnace, and the lit wall is the night reference.
import { Block } from '../src/world/blocks';
import { expect, test } from './fixtures';
import { getBlock, getState, step, submit, whenIdle } from './game';
import { expectScenario, resolved, untilReady } from './labHelpers';

/** Recipe 28: 4 glass + 1 iron ingot + 2 coal → 4 emberglass, at a furnace. */
const EMBERGLASS_RECIPE = 28;

test('Story 2a AC1.7: Emberglass lights 14 at night, is made at the furnace, and glows (reference)', async ({
  page,
}) => {
  await page.goto('/?test=1&lab=emberglass');
  await untilReady(page);
  await expectScenario(page, 'emberglass');
  const { stand } = resolved('emberglass').r;
  const at = (x: number, y: number, z: number) => [stand.x + x, stand.y + y, stand.z + z] as const;

  // The wall stands, lights its own cells with 14 and its neighbours one less.
  expect(await getBlock(page, ...at(8, 1, 0))).toBe(Block.EMBERGLASS);
  const light = (x: number, y: number, z: number) =>
    page.evaluate(([px, py, pz]) => window.__mc.getLight(px, py, pz), at(x, y, z));
  expect((await light(8, 1, 0))?.block).toBe(14);
  expect((await light(7, 1, 0))?.block).toBe(13);
  expect((await light(4, 1, 0))?.block).toBe(10);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);

  // Level 7 opens recipe 28; the furnace beside the start makes it.
  let s = await getState(page);
  expect(s.progress?.level).toBe(7);
  const recipe = s.recipes.find((r) => r.id === EMBERGLASS_RECIPE);
  expect(recipe?.name).toBe('emberglass');
  expect(recipe?.locked).toBe(false);
  expect(recipe?.craftable).toBe(true);
  expect(await submit(page, { kind: 'craft', recipe: EMBERGLASS_RECIPE })).toBe(true);
  await step(page, 1);
  s = await getState(page);
  const held = s.inventory.slots.filter((slot) => slot !== null);
  expect(held).toEqual([{ item: Block.EMBERGLASS, count: 4 }]);

  await whenIdle(page);
  await expect(page).toHaveScreenshot('emberglass-night.png');
});
