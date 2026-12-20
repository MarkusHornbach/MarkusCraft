// Camp 1b AC2.12: in `lab=campfire-rest` using the campfire at night rests until morning (fade,
// text, time 0.02); while hurt it says "You can't rest now".
import { expect, test } from './fixtures';
import { clickCenter, getState, step, untilFrames, whenIdle } from './game';
import { resolved, untilReady } from './labHelpers';

const REST_TIME = 0.02;

test('Camp 1b AC2.12: using the campfire at night fades, rests until morning and binds the point', async ({
  page,
}) => {
  await page.goto('/?test=1&lab=campfire-rest');
  await untilReady(page);
  await whenIdle(page);
  const { r } = resolved('campfire-rest');
  const cell = [Math.floor(r.pose.x) + 2, r.stand.y, Math.floor(r.pose.z)];
  const before = await getState(page);
  expect(before.time).toBeCloseTo(0.6, 2);
  expect(before.respawn).toBeNull();
  // The fade comes and goes on wall-clock time: watch for it from inside the page.
  await page.evaluate(() => {
    const w = window as unknown as { __fadeSeen: boolean };
    w.__fadeSeen = false;
    const node = document.querySelector('.rest-fade');
    if (!node) throw new Error('no rest fade element');
    new MutationObserver(() => {
      if (node.classList.contains('dark')) w.__fadeSeen = true;
    }).observe(node, { attributes: true, attributeFilter: ['class'] });
  });
  await clickCenter(page, 'right');
  await step(page, 2);
  const after = await getState(page);
  expect(after.time).toBeCloseTo(REST_TIME, 2);
  expect(after.respawn).toEqual(cell);
  expect(await page.evaluate(() => (window as unknown as { __fadeSeen: boolean }).__fadeSeen)).toBe(
    true,
  );
  await expect(page.locator('.hud-message')).toHaveText('You rested until morning');
  // By day the same use only binds: nothing changes the time.
  await clickCenter(page, 'right');
  await step(page, 2);
  expect((await getState(page)).time).toBeCloseTo(REST_TIME, 2);
});

test('Camp 1b AC2.12: while hurt the campfire binds but refuses a rest', async ({ page }) => {
  await page.goto('/?test=1&lab=campfire-rest');
  await untilReady(page);
  await whenIdle(page);
  await page.evaluate(() => window.__mc.hurt('fall', 8));
  expect((await getState(page)).health).toBe(16);
  await clickCenter(page, 'right');
  await step(page, 2);
  await expect(page.locator('.hud-message')).toHaveText("You can't rest now");
  const state = await getState(page);
  expect(state.time).toBeCloseTo(0.6, 2);
  expect(state.respawn).not.toBeNull();
});

test('Camp 1b AC2.12: the fade picture, held half dark (reference)', async ({ page }) => {
  await page.goto('/?test=1&lab=campfire-rest');
  await untilReady(page);
  await whenIdle(page);
  await page.evaluate(() => window.__mc.holdRestFade(true));
  await clickCenter(page, 'right');
  await step(page, 2);
  await untilFrames(page, 3);
  await expect(page).toHaveScreenshot('rest-fade.png');
  await page.evaluate(() => window.__mc.holdRestFade(false));
});
