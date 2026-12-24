// Story 3 H10 AC10.7: five levers open the vault, its hole shows seven stones, and the key lies under the eighth.
import type { Page } from '@playwright/test';
import { LEVER_BACK_MS, PLAYER_EYE_HEIGHT } from '../src/game/config';
import { Item } from '../src/items/items';
import { layoutOf } from '../src/story/baseLayout';
import { STORY_3 } from '../src/story/story3/story3';
import { Block } from '../src/world/blocks';
import { expect, test } from './fixtures';
import {
  clickCenter,
  getBlock,
  getState,
  setBlock,
  setPlayer,
  step,
  submit,
  whenIdle,
} from './game';
import { untilReady } from './labHelpers';

type At = readonly [number, number, number];

function marker(name: string): At {
  const m = layoutOf(STORY_3).markers.get(name);
  if (!m) throw new Error(name);
  return m.from;
}

async function open(page: Page, lab: string): Promise<void> {
  await page.goto(`/?test=1&lab=${lab}`);
  await untilReady(page);
  await whenIdle(page);
  await step(page, 2);
}

/** Puts the player on a cell, looking at the middle of another one. */
async function standAndLook(page: Page, [x, y, z]: At, [tx, ty, tz]: At): Promise<void> {
  const [dx, dy, dz] = [tx - x, ty + 0.5 - (y + PLAYER_EYE_HEIGHT), tz - z];
  await setPlayer(page, {
    ...{ x: x + 0.5, y, z: z + 0.5, mode: 'walk' },
    yaw: Math.atan2(-dx, -dz),
    pitch: Math.atan2(dy, Math.hypot(dx, dz)),
  });
  await whenIdle(page);
  await step(page, 2);
}

/** A right click on a lever, from two cells before it (towards the yard's middle). */
async function pull(page: Page, lever: At): Promise<void> {
  const [x, y, z] = lever;
  await standAndLook(page, [x, y - 1, z - 2], lever);
  await clickCenter(page, 'right');
  await step(page, 2);
}

const flags = async (page: Page): Promise<readonly string[]> => (await getState(page)).flags ?? [];
const notice = (page: Page) => page.locator('.pickup-notice');

test('Story 3 H10 AC10.7: the vault opens when the levers tell the truth', async ({ page }) => {
  await open(page, 'story-3-levers');
  const [door, back] = [marker('far.vault-door'), marker('far.back-door')];
  const asking = marker('works.asking');
  // As they stand, all down, they do not.
  await pull(page, asking);
  await expect(notice(page)).toHaveText(
    'The vault does not answer. The levers do not tell the truth yet.',
  );
  expect(await getBlock(page, ...door)).not.toBe(Block.AIR);
  // Until the asking lever is back.
  await step(page, Math.ceil((LEVER_BACK_MS / 1000) * 60) + 2);
  expect(await getBlock(page, ...asking)).toBe(Block.LEVER_DOWN);
  for (const id of ['clay', 'glass', 'iron']) {
    const lever = marker(`far.lever-${id}`);
    await pull(page, lever);
    expect(await getBlock(page, ...lever), id).toBe(Block.LEVER_UP);
  }
  await pull(page, asking);
  expect(await flags(page)).toContain('vault.open');
  // The words of the wrong answer are shown first, for their time.
  await expect
    .poll(async () => (await step(page, 30), (await notice(page).textContent()) ?? ''))
    .toBe('The vault opens. A door opens in the back wall of the Works, too.');
  // The doors are gone when somebody comes near enough to see it.
  await standAndLook(page, marker('far.eye'), marker('far.hole'));
  for (const cell of [door, back])
    await expect.poll(async () => (await step(page, 2), getBlock(page, ...cell))).toBe(Block.AIR);
  expect((await getState(page)).progress?.done).toContain(1501);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test('Story 3 H10 AC10.7: through the hole one sees seven stones', async ({ page }) => {
  await open(page, 'story-3-stones');
  // As near to the hole as the body gets; the cross below what is seen.
  const [x, y, z] = marker('far.eye');
  await setPlayer(page, {
    ...{ x: x + 0.69, y, z: z + 0.5, mode: 'walk' },
    yaw: -Math.PI / 2,
    pitch: -0.2,
  });
  await whenIdle(page);
  await step(page, 2);
  // Only the hole: a stone more or less is far above what may differ.
  await expect(page).toHaveScreenshot('story3-eye-hole.png', {
    clip: { x: 416, y: 170, width: 130, height: 90 },
    maxDiffPixelRatio: 0.005,
  });
});

/** Holds the left button on the eighth stone, long enough for a stone pickaxe. */
async function digEighth(page: Page): Promise<void> {
  const [ex, ey, ez] = marker('stones.eighth');
  await standAndLook(page, [ex, ey, ez + 2], [ex, ey, ez]);
  await page.mouse.move(480, 270);
  await page.mouse.down();
  await step(page, 240);
  await page.mouse.up();
  await step(page, 2);
}

test('Story 3 H10 AC10.7: before anybody was in the vault the eighth stone does not break', async ({
  page,
}) => {
  await open(page, 'story-3-levers');
  const eighth = marker('stones.eighth');
  await standAndLook(page, [eighth[0], eighth[1], eighth[2] + 2], eighth);
  const before = await getBlock(page, ...eighth);
  expect(before).not.toBe(Block.AIR);
  await digEighth(page);
  expect(await getBlock(page, ...eighth)).toBe(before);
});

test('Story 3 H10 AC10.7: the words in the vault free the eighth stone, and under it lies the key', async ({
  page,
}) => {
  await open(page, 'story-3-stones');
  const [ex, ey, ez] = marker('stones.eighth');
  const [vx, vy, vz] = marker('far.vault-stone');
  // H12: who stands at the hole is told to count, whether it reads the stone or not.
  await expect(notice(page)).toHaveText(
    'Somebody cut this hole to look through it. Count what you see.',
  );
  await standAndLook(page, [vx - 2, vy - 1, vz], [vx, vy, vz]);
  await clickCenter(page, 'right');
  await step(page, 2);
  expect(await flags(page)).toContain('vault.read');
  await page.keyboard.press('Escape');
  await step(page, 2);
  await digEighth(page);
  expect(await getBlock(page, ex, ey, ez)).toBe(Block.AIR);

  // The rest of it as if it were dug too, then down to the chest.
  for (let y = ey; y < ey + 3; y++) await setBlock(page, ex, y, ez, Block.AIR);
  for (let x = ex - 2; x <= ex; x++) await setBlock(page, x, ey - 1, ez, Block.AIR);
  const chest = marker('stones.key-chest');
  await standAndLook(page, [chest[0] + 2, chest[1], chest[2]], chest);
  await clickCenter(page, 'right');
  await step(page, 2);
  await page.locator('.chest-take-all').click();
  await step(page, 2);
  expect((await getState(page)).inventory.slots.some((s) => s?.item === Item.TOR_KEY)).toBe(true);
  expect(await flags(page)).toContain('key.found');
  expect((await getState(page)).progress?.done).toContain(1601);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test('Story 3 H13: the eighth stone does not give itself away by "Needs a pickaxe"', async ({
  page,
}) => {
  // The stone in the vault is read: the eighth may be dug now, the others never.
  await open(page, 'story-3-key');
  await page.keyboard.press('Escape');
  await submit(page, { kind: 'selectSlot', slot: 8 });
  const [x, y, z] = marker('stones.eighth');
  const target = async (): Promise<unknown> => (await getState(page)).target;
  const hint = page.locator('.hud-message');
  await standAndLook(page, [x + 2, y, z], [x, y + 1, z]);
  expect(await target()).toMatchObject({ x, y: y + 1, z });
  await expect(hint).not.toContainText('Needs a pickaxe');
  // Common stone on the lawn says what it needs.
  await setBlock(page, x + 6, y + 1, z, Block.STONE);
  await standAndLook(page, [x + 8, y, z], [x + 6, y + 1, z]);
  expect(await target()).toMatchObject({ x: x + 6, y: y + 1, z });
  await expect(hint).toContainText('Needs a pickaxe');
});
