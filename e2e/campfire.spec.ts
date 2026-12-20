// Camp 1a AC1.11: in `lab=campfire` the player crafts a campfire, places it with the use input,
// the night picture shows the fire and its light, and breaking it gives it back.
import { expect, test } from './fixtures';
import {
  clickCenter,
  getBlock,
  getState,
  inventory,
  step,
  submit,
  untilFrames,
  whenIdle,
} from './game';
import { resolved, untilReady } from './labHelpers';

const CAMPFIRE = 29;
const CAMPFIRE_RECIPE = 29;
/** A campfire takes 1.5 s by hand: 90 steps; a few more for the tolerance of the clock. */
const BREAK_STEPS = 96;

test('Camp 1a AC1.11: craft, place, see it at night, break it and get it back', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto('/?test=1&lab=campfire');
  await untilReady(page);
  await whenIdle(page);
  const { r } = resolved('campfire');
  const floorX = Math.floor(r.pose.x);
  const cell = { x: floorX + 3, y: r.stand.y, z: Math.floor(r.pose.z) };
  expect((await getState(page)).time).toBeCloseTo(0.7, 2);

  // The recipe is open and craftable with what the bar holds; one craft makes one campfire.
  const recipe = (await getState(page)).recipes.find((x) => x.id === CAMPFIRE_RECIPE);
  expect(recipe?.craftable).toBe(true);
  expect(await submit(page, { kind: 'craft', recipe: CAMPFIRE_RECIPE })).toBe(true);
  const fires = async (): Promise<number> =>
    (await inventory(page)).reduce((n, s) => n + (s && s.item === CAMPFIRE ? s.count : 0), 0);
  expect(await fires()).toBe(5);

  // Place it on the floor ahead with the use input (the crosshair looks at the ground).
  const slot = (await inventory(page)).findIndex((s) => s?.item === CAMPFIRE);
  expect(await submit(page, { kind: 'selectSlot', slot })).toBe(true);
  await clickCenter(page, 'right');
  await step(page, 6);
  // The ray meets the floor before the look cell: the fire stands on the nearest floor cell ahead.
  for (const x of [floorX + 1, floorX + 2, floorX + 3, floorX + 4]) {
    if ((await getBlock(page, x, cell.y, cell.z)) === CAMPFIRE) cell.x = x;
  }
  expect(await getBlock(page, cell.x, cell.y, cell.z)).toBe(CAMPFIRE);
  expect(await fires()).toBe(4);
  // The cell next to it reads block light 12 (the fire's 13 less one step).
  const beside = await page.evaluate(
    ([x, y, z]) => window.__mc.getLight(x, y, z),
    [cell.x + 1, cell.y, cell.z],
  );
  expect(beside?.block).toBe(12);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
  await untilFrames(page, 3);
  await expect(page).toHaveScreenshot('campfire-night.png');

  // Break it: the item comes back and the cell is empty again.
  expect(await submit(page, { kind: 'startBreak', ...cell })).toBe(true);
  await step(page, BREAK_STEPS);
  expect(await submit(page, { kind: 'break', ...cell })).toBe(true);
  await whenIdle(page);
  expect(await getBlock(page, cell.x, cell.y, cell.z)).toBe(0);
  expect(await fires()).toBe(5);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});
