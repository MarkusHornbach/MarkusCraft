// Story 3 H5 (AC5.6): the test story `kit-tools`: levers by mouse and by touch, a lamp taken by hand,
// a map layer that appears with the story, outlines, mark symbols and the narrowed map.
import type { Page } from '@playwright/test';
import { LEVER_BACK_MS, NOTICE_QUEUE_MIN_MS } from '../src/game/config';
import { KIT_BODY } from '../src/story/testStories';
import { Block } from '../src/world/blocks';
import { expect, test } from './fixtures';
import { clickCenter, getBlock, getState, setPlayer, step, whenIdle } from './game';
import { untilReady } from './labHelpers';
import { toolsCell, lookAt } from './toolsYard';
import { TOUCH_DEVICE, withoutFullscreen } from './touch';

const LEVER = toolsCell('lever');
const ASKING = toolsCell('asking');
const DOOR = toolsCell('door');
const LOOSE = toolsCell('loose');
const HINT = '.hud .crosshair-hint';

async function openTools(page: Page, extra = ''): Promise<void> {
  await page.goto(`/?test=1&lab=story-tools${extra}`);
  await untilReady(page);
  await whenIdle(page);
  await step(page, 2);
}

const layer = async (page: Page, key: string) =>
  (await getState(page)).radar?.layers.find((l) => l.key === key)?.state;
const lamps = async (page: Page): Promise<number> =>
  (await getState(page)).inventory.slots.reduce(
    (n, s) =>
      n + (s?.item === Block.KEEPERS_LAMP_LIT || s?.item === Block.KEEPERS_LAMP ? s.count : 0),
    0,
  );

test('Story 3 H5 AC5.6: two levers open the door, the iron layer appears, a lamp comes off by hand', async ({
  page,
}) => {
  await openTools(page);
  await expect(page.locator(HINT)).toHaveText('Right click: Pull');
  expect(await layer(page, 'iron')).toBe('hidden');

  // The asking lever alone: a word, and it springs back.
  await lookAt(page, ASKING);
  await clickCenter(page, 'right');
  await step(page, 2);
  expect(await getBlock(page, ...ASKING)).toBe(Block.LEVER_UP);
  await expect(page.locator('.pickup-notice')).toHaveText('The door does not answer.');
  await step(page, Math.ceil((LEVER_BACK_MS * 60) / 1000) + 30);
  expect(await getBlock(page, ...ASKING)).toBe(Block.LEVER_DOWN);
  expect(await getBlock(page, ...DOOR)).not.toBe(Block.AIR);

  await lookAt(page, LEVER);
  await clickCenter(page, 'right');
  await step(page, 2);
  expect(await getBlock(page, ...LEVER)).toBe(Block.LEVER_UP);
  await lookAt(page, ASKING);
  await clickCenter(page, 'right');
  await step(page, 2);
  expect(await getBlock(page, ...DOOR)).toBe(Block.AIR);
  expect((await getState(page)).flags).toContain('door.open');
  expect(await layer(page, 'iron')).toBe('revealed');
  // Among the notices of the finished task.
  const notice = page.locator('.progress-notice');
  await expect
    .poll(async () => {
      await step(page, 30);
      return notice.textContent();
    })
    .toBe('New on the map: Iron');

  // The lamp in the open cell: one click, and it is in the bag.
  expect(await lamps(page)).toBe(0);
  await lookAt(page, LOOSE);
  await page.mouse.move(480, 270);
  await page.mouse.down();
  await step(page, 3);
  await page.mouse.up();
  expect(await getBlock(page, ...LOOSE)).toBe(Block.AIR);
  expect(await lamps(page)).toBe(1);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test('Story 3 H5 AC5.6: the map: seen places outlined, four mark symbols, narrowed inside a place', async ({
  page,
}) => {
  await openTools(page);
  const openMap = async () => {
    await page.keyboard.press('KeyM');
    await expect.poll(async () => (await getState(page)).ui.tab).toBe('map');
    await step(page, 60);
    await whenIdle(page);
    const map = (await getState(page)).map;
    if (!map) throw new Error('no map');
    return map;
  };
  const yard = await openMap();
  // The yard, near the player; the secret place 16 blocks west of the start is not drawn.
  expect(yard.protected).toHaveLength(1);
  expect(yard.symbols.filter((s) => s.layer === 'marks')).toHaveLength(4);
  await page.keyboard.press('KeyM');
  await expect.poll(async () => (await getState(page)).ui.screen).toBe('play');

  const y = await page.evaluate(() => window.__mc.surfaceY(32, 0));
  await setPlayer(page, { x: 32.5, y: y + 1, z: 0.5, mode: 'walk' });
  await whenIdle(page);
  await step(page, 2);
  const narrow = await openMap();
  expect(narrow.protected).toHaveLength(1);
  expect(narrow.symbols).toEqual([]);
  expect(narrow.arrows).toEqual([]);
  expect(narrow.borders).toEqual([]);
  await page.keyboard.press('KeyM');
  await expect.poll(async () => (await getState(page)).ui.screen).toBe('play');

  // Back in the yard: the far place was near enough to be seen, and its outline stays.
  const [x, sy, z] = toolsCell('stand');
  await setPlayer(page, { x: x + 0.5, y: sy, z: z + 0.5, mode: 'walk' });
  await whenIdle(page);
  await step(page, 2);
  expect((await openMap()).protected).toHaveLength(2);
});

test.describe('touch', () => {
  test.use(TOUCH_DEVICE);

  test('Story 3 H5 AC5.6: touch: the place button pulls a lever, once a tap', async ({ page }) => {
    await withoutFullscreen(page);
    await openTools(page, '&touch=1');
    await lookAt(page, LEVER);
    await step(page, 1);
    await expect(page.locator(HINT)).toHaveText('Place: Pull');
    await page.locator('.touch-place').tap();
    await step(page, 2);
    expect(await getBlock(page, ...LEVER)).toBe(Block.LEVER_UP);
    await step(page, 30);
    expect(await getBlock(page, ...LEVER)).toBe(Block.LEVER_UP);
    await page.locator('.touch-place').tap();
    await step(page, 2);
    expect(await getBlock(page, ...LEVER)).toBe(Block.LEVER_DOWN);
  });
});

test('Story 3 H6 AC6.5: a death says what it cost and then one lesson; heartwood in the hand burns', async ({
  page,
}) => {
  const says = KIT_BODY.rules?.death?.says;
  const lesson = KIT_BODY.rules?.lessons?.find((row) => row.killer === 'fall')?.lines[0];
  await page.goto('/?test=1&lab=story-death');
  await untilReady(page);
  await whenIdle(page);
  await page.evaluate(() => window.__mc.hurt('fall', 60));
  await expect
    .poll(async () => (await step(page, 10), (await getState(page)).dead), { timeout: 30_000 })
    .toBe(false);
  const notice = page.locator('.pickup-notice');
  await expect(notice).toHaveText(`${says?.foodFirst?.en} ${says?.atFire.en}`);
  await step(page, Math.ceil((NOTICE_QUEUE_MIN_MS * 60) / 1000));
  await expect(notice).toHaveText(lesson?.text.en ?? '');

  await page.goto('/?test=1&lab=fed-fire');
  await untilReady(page);
  await whenIdle(page);
  await step(page, 1);
  await expect(page.locator(HINT)).toHaveText('Right click: Burn heartwood');
});
