// Polish 4b AC5.5: the lab scenario `craft-ahead`: a craft made before its chapter opens is
// done as soon as the chapter opens.
import { expect, test } from './fixtures';
import { getState, step, submit, whenIdle } from './game';
import { resolved, untilReady } from './labHelpers';

const WOODEN_PICKAXE_RECIPE = 4;
const PICKAXE_TASK = 5;

test('craft-ahead: the wooden pickaxe made in chapter one is done when chapter two opens', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto('/?test=1&lab=craft-ahead');
  await untilReady(page);
  await whenIdle(page);
  const { r } = resolved('craft-ahead');
  let s = await getState(page);
  expect(s.progress?.chapter).toBe(1);

  expect(await submit(page, { kind: 'craft', recipe: WOODEN_PICKAXE_RECIPE })).toBe(true);
  await step(page, 2);
  s = await getState(page);
  // Chapter one is still open: the pickaxe task is not done.
  expect(s.progress?.chapter).toBe(1);
  expect(s.progress?.done).not.toContain(PICKAXE_TASK);

  // The last tasks of chapter one: the book says the other three are done, the bench is placed.
  await page.evaluate(() => window.__mc.setProgress({ done: [1, 2, 3] }));
  await step(page, 2);
  const slot = s.inventory.slots.findIndex((x) => x?.item === 15);
  expect(slot).toBeGreaterThanOrEqual(0);
  expect(
    await submit(page, { kind: 'place', x: r.stand.x + 1, y: r.stand.y, z: r.stand.z, slot }),
  ).toBe(true);
  await step(page, 2);
  s = await getState(page);
  expect(s.progress?.chapter).toBe(2);
  expect(s.progress?.done).toContain(PICKAXE_TASK);
});
