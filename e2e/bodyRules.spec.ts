// Trial 1c: Story 3's body rules on screen, in the test story `kit-body`: more hearts by level,
// the fed fire, what a death costs, the six pieces of food, and no room for others.
import type { Page } from '@playwright/test';
import { KIT_BODY } from '../src/story/testStories';
import { STORY3_FIRE_HEAL_MS, STORY3_FOOD_MAX } from '../src/game/config';
import { foodCount } from '../src/hunting/foodLimit';
import { Item } from '../src/items/items';
import { layoutOf } from '../src/story/baseLayout';
import { expect, test } from './fixtures';
import {
  clickCenter,
  getState,
  openGame,
  openMenu,
  pauseWithMouse,
  step,
  submit,
  untilPlaying,
  whenIdle,
} from './game';
import { untilReady } from './labHelpers';

const SECOND = 60;
const says = KIT_BODY.rules?.death?.says;
/** Where a story speaks: over the bar, not the book's notice. */
const NOTICE = '.pickup-notice';
const MESSAGE = '.hud-message';

function cell(marker: string): { x: number; y: number; z: number } {
  const m = layoutOf(KIT_BODY).markers.get(`hearth.${marker}`);
  if (!m) throw new Error(marker);
  return { x: m.from[0], y: m.from[1], z: m.from[2] };
}

async function openLab(page: Page, id: string): Promise<void> {
  await page.goto(`/?test=1&lab=${id}`);
  await untilReady(page);
  await whenIdle(page);
}

const food = async (page: Page): Promise<number> =>
  foodCount((await getState(page)).inventory.slots);

test('Trial 1c AC3.6: level 3 has 24 health in six hearts, filled at the level-up (reference)', async ({
  page,
}) => {
  await openGame(page, { story: 'kit-body', health: 'on' });
  await expect(page.locator('.health-heart')).toHaveCount(5);
  await page.evaluate(() => window.__mc.setHealth(7));
  for (const chest of ['food', 'fuel']) {
    expect(await submit(page, { kind: 'takeAll', ...cell(chest) })).toBe(true);
    await step(page, 2);
  }
  const state = await getState(page);
  expect(state.progress?.level).toBe(3);
  expect(state.health).toBe(24);
  expect(await food(page)).toBe(STORY3_FOOD_MAX);
  await expect(page.locator('.health-heart')).toHaveCount(6);
  await expect(page.locator('.health-count')).toHaveText('24 / 24');
  // The row still ends beside the bar, on its left.
  const hearts = await page.locator('.health-hearts').boundingBox();
  const bar = await page.locator('.hotbar').boundingBox();
  if (!hearts || !bar) throw new Error('no box');
  expect(hearts.x).toBeGreaterThanOrEqual(0);
  expect(hearts.x + hearts.width).toBeLessThanOrEqual(bar.x);
  await page.evaluate(() => window.__mc.suspendFrames(true));
  await page.locator('canvas.game-canvas').evaluate((node) => {
    (node as HTMLElement).style.visibility = 'hidden';
  });
  await expect(page.locator('.health-hearts')).toHaveScreenshot('hearts-level-3.png');
});

test('Trial 1c AC3.3: heartwood in the hand feeds the fire: one spent, full in 15 s; no second one', async ({
  page,
}) => {
  await openLab(page, 'fed-fire');
  await step(page, 1);
  await expect(page.locator('.crosshair-hint')).toHaveText('Right click: Burn heartwood');
  await clickCenter(page, 'right');
  await step(page, 2);
  await expect(page.locator(MESSAGE)).toHaveText('The fire heals you');
  await clickCenter(page, 'right');
  await step(page, 2);
  await expect(page.locator(MESSAGE)).toHaveText('The fire already heals you');
  await step(page, (STORY3_FIRE_HEAL_MS / 1000) * SECOND);
  const state = await getState(page);
  expect(state.health).toBe(20);
  expect(state.inventory.slots[0]).toEqual({ item: Item.HEARTWOOD, count: 1 });
  const fire = cell('fire');
  expect(state.respawn).toEqual([fire.x, fire.y, fire.z]);
});

test('Trial 1c AC3.1: a death takes the food and says so; the next one, without food, only pulls back', async ({
  page,
}) => {
  await openLab(page, 'story-death');
  const die = async (): Promise<void> => {
    await page.evaluate(() => window.__mc.hurt('fall', 60));
    await expect
      .poll(async () => (await step(page, 30), (await getState(page)).dead), { timeout: 30_000 })
      .toBe(false);
  };
  await die();
  // Story 3 H6: the first food lost says where it is safe; the lesson waits behind it.
  await expect(page.locator(NOTICE)).toHaveText(`${says?.foodFirst?.en} ${says?.atFire.en}`);
  const state = await getState(page);
  expect(state.health).toBe(6);
  expect(await food(page)).toBe(0);
  const fire = cell('fire');
  expect(Math.hypot(state.player.x - fire.x - 0.5, state.player.z - fire.z - 0.5)).toBeLessThan(2);
  // Past the protection after a respawn, and past the lesson's notice.
  await step(page, 10 * SECOND);
  await die();
  // The second death's words wait behind a lesson that is still shown.
  await step(page, 3 * SECOND);
  await expect(page.locator(NOTICE)).toHaveText(`${says?.plain.en} ${says?.atFire.en}`);
});

test('Trial 1c AC3.2: the seventh piece of food stays in the chest, with a notice', async ({
  page,
}) => {
  await openLab(page, 'food-limit');
  const chest = cell('food');
  expect(await submit(page, { kind: 'takeAll', ...chest })).toBe(true);
  await step(page, 2);
  const text = `You can carry only ${STORY3_FOOD_MAX} pieces of food`;
  await expect(page.locator(MESSAGE)).toHaveText(text);
  expect(await food(page)).toBe(STORY3_FOOD_MAX);
  const left = await page.evaluate(({ x, y, z }) => window.__mc.getChest(x, y, z), chest);
  expect(foodCount(left ?? [])).toBe(7);
  // The test tool keeps the limit too.
  await page.evaluate((item) => window.__mc.give(item, 5), Item.RAW_MEAT);
  expect(await food(page)).toBe(STORY3_FOOD_MAX);
});

test('Trial 1c: a story played alone offers no room in its pause menu and opens none', async ({
  page,
}) => {
  await openMenu(page, '', true, true);
  await page.locator('.world-story-button:visible').click();
  await page.locator('.world-story-choice[data-story="kit-body"]').click();
  await untilPlaying(page);
  await pauseWithMouse(page);
  await expect(page.locator('.pause-screen')).toBeVisible();
  await expect(page.locator('.room-panel, .room-open-button')).toHaveCount(0);
  // Outside test mode only: a spec may open such a story to others (Story 3 H1).
  const refused = await page.evaluate(() =>
    window.__mc.net.host({ code: 'BEN567' }).then(
      () => 'opened',
      (error: unknown) => String(error),
    ),
  );
  expect(refused).toContain('played alone');
});
