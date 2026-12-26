// Story 3 A4: the fire road on the screen (scenario `story-travel`): a bowl's list by mouse, touch and controller, the journey and its dark, "Sleep", what closes the list, a phone.
import type { Page } from '@playwright/test';
import { REST_MORNING_TIME, ROAD_FADE_MAX_MS, SIM_HZ } from '../src/game/config';
import { Item } from '../src/items/items';
import { KIT_ROAD } from '../src/story/testStories';
import { layoutOf } from '../src/story/baseLayout';
import { expect, test } from './fixtures';
import { clickCenter, getState, inventory, setPlayer, step, submit, whenIdle } from './game';
import { BUTTON, Pad, installFakePads } from './gamepad';
import { storeSettings, untilReady } from './labHelpers';
import { type At, lookAt } from './toolsYard';
import { TOUCH_DEVICE, withoutFullscreen } from './touch';

function bowl(marker: string): At {
  const m = layoutOf(KIT_ROAD).markers.get(marker);
  if (!m) throw new Error(marker);
  return m.from;
}
const YARD = bowl('yard.fire');
const FAR = bowl('far.fire');
const WEST = bowl('west.fire');
const ALL = ['yard', 'far', 'hall', 'west'];
const MESSAGE = '.hud-message';
const PANEL = '.road-screen';
const stop = (id: string): string => `.road-stop[data-stop="${id}"]`;
const at = ([x, y, z]: At) => ({ x, y, z });

async function openBowl(page: Page, query = ''): Promise<void> {
  await page.goto(`/?test=1&lab=story-travel${query}`);
  await untilReady(page);
  await whenIdle(page);
  // Any slot but the heartwood's.
  await submit(page, { kind: 'selectSlot', slot: 2 });
  await step(page, 2);
}

const ui = async (page: Page) => (await getState(page)).ui;

/** Stands beside a bowl, looking at it, and uses it with the mouse. */
async function useBowl(page: Page, cell: At): Promise<void> {
  await setPlayer(page, { x: cell[0] + 2.5, y: cell[1], z: cell[2] + 0.5, mode: 'walk' });
  await lookAt(page, cell);
  await clickCenter(page, 'right');
  await step(page, 1);
}

/** The player stands beside this bowl, on the ground, unhurt, and wakes there. */
async function expectAt(page: Page, cell: At): Promise<void> {
  await whenIdle(page);
  await step(page, SIM_HZ / 2);
  const { player, respawn, ui: shown, journey } = await getState(page);
  expect(Math.hypot(player.x - cell[0] - 0.5, player.z - cell[2] - 0.5)).toBeLessThan(2);
  expect([player.y, player.onGround]).toEqual([cell[1], true]);
  expect([respawn, shown.screen]).toEqual([[...cell], 'play']);
  // AC4.5: all of the ground was there when the picture returned.
  expect(journey?.pending).toBe(0);
  const ms = Math.round(journey?.ms ?? 0);
  const late = ms > ROAD_FADE_MAX_MS ? ' (over the limit of a real page)' : '';
  test.info().annotations.push({ type: 'dark of a journey', description: `${ms} ms${late}` });
}

test('Story 3 A4 AC4.1, AC4.5: mouse: a bowl shows where it leads; a click travels, also 250 blocks', async ({
  page,
}) => {
  await openBowl(page);
  await expect(page.locator('.crosshair-hint')).toHaveText('Right click: Rest');
  await useBowl(page, YARD);
  expect((await ui(page)).screen).toBe('road');
  expect((await ui(page)).road).toEqual({ ...at(YARD), here: 'yard', stops: ALL, sleep: true });
  await expect(page.locator('.road-name')).toHaveText([
    'The yard',
    'The far bowl',
    'The hall',
    'The west bowl',
  ]);
  await expect(page.locator(stop('yard'))).toBeDisabled();
  await expect(page.locator(`${stop('yard')} .road-here`)).toHaveText('You are here');
  // Opening it bound the waking place; the clock did not move on.
  expect((await getState(page)).respawn).toEqual([...YARD]);
  expect((await getState(page)).time).toBeLessThan(0.75);

  const { health } = await getState(page);
  await page.locator(stop('far')).click();
  // It stands there at once, and nothing it does counts before the picture returns.
  expect((await getState(page)).player.x).toBeGreaterThan(YARD[0] + 100);
  await expectAt(page, FAR);
  await expect(page.locator('.rest-fade')).not.toHaveClass(/dark/);

  await useBowl(page, FAR);
  expect((await ui(page)).road).toEqual({ ...at(FAR), here: 'far', stops: ALL, sleep: true });
  await page.locator(stop('west')).click();
  await expectAt(page, WEST);
  expect(FAR[0] - WEST[0]).toBeGreaterThanOrEqual(250);
  expect((await getState(page)).health).toBe(health);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test('Story 3 A4 AC4.2: "Sleep" by night alone; heartwood in the hand burns; one bowl alone is a fire', async ({
  page,
}) => {
  await openBowl(page);
  await useBowl(page, YARD);
  await page.locator('.road-sleep').click();
  await step(page, 2);
  const slept = await getState(page);
  expect(slept.ui.screen).toBe('play');
  expect(Math.abs(slept.time - REST_MORNING_TIME)).toBeLessThan(0.01);
  await expect(page.locator(MESSAGE)).toHaveText('You rested until morning');

  // By day there is nothing to sleep for; it comes and goes while the list is open.
  await useBowl(page, YARD);
  expect((await ui(page)).road?.sleep).toBe(false);
  await expect(page.locator('.road-sleep')).toBeHidden();
  await page.evaluate(() => window.__mc.setTime(0.7));
  await step(page, 1);
  await expect(page.locator('.road-sleep')).toBeVisible();
  await page.locator('.road-close').click();

  const wood = async (): Promise<number> =>
    (await inventory(page)).reduce((n, s) => n + (s?.item === Item.HEARTWOOD ? s.count : 0), 0);
  await page.evaluate(() => window.__mc.setHealth(5));
  await submit(page, { kind: 'selectSlot', slot: 0 });
  await useBowl(page, YARD);
  expect([(await ui(page)).screen, await wood()]).toEqual(['play', 1]);
});

test('Story 3 A4: what closes the list, and a refusal in words', async ({ page }) => {
  await openBowl(page);
  const opened = async (): Promise<void> => {
    await useBowl(page, YARD);
    expect((await ui(page)).screen).toBe('road');
  };
  const closed = async (what: string): Promise<void> => {
    await step(page, 1);
    expect((await ui(page)).screen, what).toBe('play');
    await expect(page.locator(PANEL)).toBeHidden();
  };
  for (const key of ['Escape', 'KeyE']) {
    await opened();
    await page.keyboard.press(key);
    await closed(key);
  }
  await opened();
  await page.mouse.click(8, 8);
  await closed('a click outside');
  await opened();
  await setPlayer(page, { x: YARD[0] + 9.5 });
  await closed('out of reach');
  await opened();
  await page.evaluate(() => window.__mc.hurt('fall', 6));
  await closed('a hit');
  // Hurt a moment ago: the bowl still shows its list, but nobody travels.
  await opened();
  const before = (await getState(page)).player.x;
  await page.locator(stop('far')).click();
  await step(page, 2);
  await expect(page.locator(MESSAGE)).toHaveText('Too dangerous right now. Get to safety first.');
  expect((await getState(page)).player.x).toBeCloseTo(before, 1);
  expect((await getState(page)).journey).toBeNull();
});

test('Story 3 A4 AC4.1: controller: LT opens, the focus is on the first other bowl, A travels; B and Y close', async ({
  page,
}) => {
  await installFakePads(page);
  await openBowl(page);
  const pad = new Pad(page);
  await pad.connect();
  await setPlayer(page, { x: YARD[0] + 2.5, y: YARD[1], z: YARD[2] + 0.5, mode: 'walk' });
  await lookAt(page, YARD);
  for (const button of [BUTTON.B, BUTTON.Y]) {
    await pad.tap(BUTTON.LT);
    await step(page, 1);
    expect((await ui(page)).focus).toBe('The far bowl');
    await pad.tap(button);
    await step(page, 1);
    expect((await ui(page)).screen, `after ${button}`).toBe('play');
  }
  await pad.tap(BUTTON.LT);
  await step(page, 1);
  await pad.tap(BUTTON.DOWN);
  await pad.tap(BUTTON.DOWN);
  expect((await ui(page)).focus).toBe('The west bowl');
  await expect(page).toHaveScreenshot('fire-road-pad.png');
  await pad.tap(BUTTON.A);
  await step(page, 1);
  await expectAt(page, WEST);
});

test('Story 3 A4 AC4.7: matches the references by night and by day', async ({ page }) => {
  await openBowl(page, '&freeze=1');
  await useBowl(page, YARD);
  await page.mouse.move(8, 8);
  await expect(page).toHaveScreenshot('fire-road-night.png');
  await page.locator('.road-close').click();
  await page.evaluate(() => window.__mc.setTime(0.25));
  await useBowl(page, YARD);
  await page.mouse.move(8, 8);
  await expect(page).toHaveScreenshot('fire-road-day.png');
});

test.describe('touch', () => {
  test.use(TOUCH_DEVICE);

  test('Story 3 A4 AC4.1: touch: the place button opens, a tap travels, a tap outside closes', async ({
    page,
  }) => {
    await openBowl(page, '&touch=1');
    await setPlayer(page, { x: YARD[0] + 2.5, y: YARD[1], z: YARD[2] + 0.5, mode: 'walk' });
    await lookAt(page, YARD);
    const place = page.locator('.touch-place');
    await place.tap();
    await step(page, 1);
    await expect(page.locator(PANEL)).toBeVisible();
    await page.touchscreen.tap(10, 10);
    await expect(page.locator(PANEL)).toBeHidden();
    await place.tap();
    await step(page, 1);
    await expect(page).toHaveScreenshot('fire-road-touch.png');
    await page.locator(stop('hall')).tap();
    await expectAt(page, bowl('yard.hall-fire'));
  });
});

test.describe('phone', () => {
  test.use({ ...TOUCH_DEVICE, viewport: { width: 640, height: 360 } });

  for (const lang of ['en', 'de']) {
    test(`Story 3 A4 AC4.4, AC4.5: 640 × 360 (${lang}): four bowls, "Sleep" and "Close" without scrolling; a journey in the real loop`, async ({
      page,
    }) => {
      await storeSettings(page);
      await withoutFullscreen(page);
      await page.goto(`/?lab=story-travel&lang=${lang}`);
      await untilReady(page);
      await page.locator('.pause-screen .play-button').tap();
      await page.waitForFunction(() => window.__mc.getState().player.onGround);
      expect(await submit(page, { kind: 'rest', ...at(YARD), bind: true })).toBe(true);
      await expect(page.locator(PANEL)).toBeVisible();
      await expect(page.locator('.road-stop')).toHaveCount(ALL.length);
      const parts = await page.locator(`${PANEL} button`).all();
      expect(parts).toHaveLength(ALL.length + 2);
      for (const part of parts) {
        const box = await part.boundingBox();
        expect(box).not.toBeNull();
        if (!box) continue;
        expect([box.y >= 0, box.y + box.height <= 360, box.height >= 32]).toEqual([
          true,
          true,
          true,
        ]);
      }
      const scrolls = await page
        .locator('.road-stops')
        .evaluate((node) => node.scrollHeight - node.clientHeight);
      expect(scrolls).toBeLessThanOrEqual(0);

      await page.locator(stop('west')).tap();
      await page.waitForFunction(() => window.__mc.getState().journey !== null);
      const { player, journey } = await getState(page);
      expect(player.x).toBeLessThan(WEST[0] + 3);
      const words = `${Math.round(journey?.ms ?? 0)} ms, ${journey?.pending} chunks missing`;
      test.info().annotations.push({ type: 'a real journey', description: words });
      // Everything was there, or the longest dark was reached.
      expect(journey?.pending === 0 || (journey?.ms ?? 0) >= ROAD_FADE_MAX_MS).toBe(true);

      // The longest refusal fits the message line.
      await page.evaluate(() => window.__mc.hurt('fall', 6));
      expect(await submit(page, { kind: 'travel', ...at(WEST), to: 'yard' })).toBe('danger');
      const message = page.locator(MESSAGE);
      await expect(message).toHaveText(
        lang === 'de'
          ? 'Gerade zu gefährlich. Bring dich erst in Sicherheit.'
          : 'Too dangerous right now. Get to safety first.',
      );
      const line = await message.boundingBox();
      expect([(line?.x ?? -1) >= 0, (line?.x ?? 0) + (line?.width ?? 999) <= 640]).toEqual([
        true,
        true,
      ]);
    });
  }
});
