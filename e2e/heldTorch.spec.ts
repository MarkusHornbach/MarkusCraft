// Polish 4a AC2.1: a torch in the selected slot lights the floor round the player at night,
// by distance, and not by day. The light is drawn only: the stored light never changes.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import {
  PLATFORM_Y,
  getState,
  holdStill,
  openGame,
  setPlayer,
  step,
  submit,
  whenIdle,
} from './game';
import { capture, centerRegion, meanLuminance } from './helpers';

const STONE = 3;
const TORCH = 19;
const MIDNIGHT = 0.75;
const EYE = 1.62;

/** A long stone runway ahead (-Z) and the player at its start, in the middle of the view. */
async function runway(page: Page): Promise<void> {
  const { player } = await getState(page);
  const px = Math.floor(player.x);
  const pz = Math.floor(player.z);
  await page.evaluate(
    ([x0, y, z0, id]) => {
      for (let z = z0 - 24; z <= z0 + 2; z++) {
        for (let x = x0 - 4; x <= x0 + 4; x++) window.__mc.setBlock(x, y, z, id);
      }
    },
    [px, PLATFORM_Y, pz, STONE],
  );
  await setPlayer(page, { x: px + 0.5, y: PLATFORM_Y + 1, z: pz + 0.5, yaw: 0, pitch: 0 });
  await whenIdle(page);
  await step(page, 5);
}

/** Looks down at the floor `d` blocks ahead. */
async function lookAt(page: Page, d: number): Promise<void> {
  await setPlayer(page, { pitch: -Math.atan(EYE / d) });
  await step(page, 2);
}

async function hold(page: Page, item: number): Promise<void> {
  expect(await submit(page, { kind: 'setBarSlot', slot: 0, item })).toBe(true);
  expect(await submit(page, { kind: 'setBarSlot', slot: 1, item: STONE })).toBe(true);
  expect(await submit(page, { kind: 'selectSlot', slot: item === TORCH ? 0 : 1 })).toBe(true);
  await step(page, 2);
}

async function lum(page: Page): Promise<number> {
  const img = await capture(page);
  return meanLuminance(img, centerRegion(img, 0.15));
}

test('Polish 4a AC2.1: the torch in hand lights the floor 3 blocks away, not 13, not by day', async ({
  page,
}) => {
  await openGame(page, { time: MIDNIGHT, freeze: true });
  await runway(page);

  // 3 blocks ahead: clearly brighter with the torch than with stone selected.
  await lookAt(page, 3);
  await hold(page, STONE);
  const stone3 = await lum(page);
  await hold(page, TORCH);
  const torch3 = await lum(page);
  expect(torch3).toBeGreaterThan(stone3 * 2);

  // 13 blocks ahead: out of reach (12 − 13 < 0), drawn as without the torch.
  await lookAt(page, 13);
  await hold(page, STONE);
  const stone13 = await lum(page);
  await hold(page, TORCH);
  const torch13 = await lum(page);
  // (The region's nearest rows are about 11 blocks away: a few levels still reach them.)
  expect(Math.abs(torch13 - stone13)).toBeLessThan((torch3 - stone3) * 0.1);

  // Nothing of it is stored: the light of the world is as the blocks make it.
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);

  // At noon the held light is not visible.
  await page.evaluate(() => window.__mc.setTime(0.25));
  await lookAt(page, 3);
  await hold(page, STONE);
  const stoneDay = await lum(page);
  await hold(page, TORCH);
  const torchDay = await lum(page);
  expect(Math.abs(torchDay - stoneDay)).toBeLessThan(0.5);
});

test('Polish 4a AC4.1: the lab scenario held-torch at midnight matches its reference', async ({
  page,
}) => {
  await page.goto('/?test=1&lab=held-torch');
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
    timeout: 60_000,
  });
  await step(page, 30);
  await holdStill(page);
  // The torch is the selected slot (1): the ground in front of the cave mouth is lit.
  await expect(page).toHaveScreenshot('held-torch-night.png');
  expect((await getState(page)).selectedSlot).toBe(1);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});
