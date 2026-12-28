// Story 3, second half, B6a AC6a.7: the last choice on screen: the right lever, the bars and the last door, the ending's page, Merrin's chamber, the stair's stones and the cairn with its slate.
import type { Page } from '@playwright/test';
import { layoutOf } from '../src/story/baseLayout';
import { STORY_3_FULL } from '../src/story/story3/half2/full';
import { BARS_LIFT, CROWN_SIGNS, ENDING, END_OPEN } from '../src/story/story3/half2/voicesEnd';
import { Block } from '../src/world/blocks';
import { expect, test } from './fixtures';
import { clickCenter, getBlock, getState, setPlayer, step, whenIdle } from './game';
import { untilReady } from './labHelpers';
import { type At, lookAt } from './toolsYard';

function marker(name: string): At {
  const m = layoutOf(STORY_3_FULL).markers.get(name);
  if (!m) throw new Error(name);
  return m.from;
}
const RIGHT = marker('bar-room.right-lever');
const LEFT = marker('bar-room.left-lever');
const PACK = marker('bar-room.pack');
const SLATE = marker('tor-crown.slate');

async function open(page: Page, lab: string, query = ''): Promise<void> {
  await page.goto(`/?test=1&lab=${lab}&freeze=1${query}`);
  await untilReady(page);
  await whenIdle(page);
  await step(page, 2);
}

async function stand(page: Page, [x, y, z]: At): Promise<void> {
  await setPlayer(page, { x: x + 0.5, y, z: z + 0.5, mode: 'walk' });
  await whenIdle(page);
}

async function use(page: Page, cell: At): Promise<void> {
  await lookAt(page, cell);
  await step(page, 1);
  await clickCenter(page, 'right');
  await step(page, 2);
}

/** The notice, whichever comes before it. */
async function heard(page: Page, words: string): Promise<void> {
  const notice = page.locator('.pickup-notice');
  for (let i = 0; i < 90 && (await notice.textContent()) !== words; i++) await step(page, 10);
  await expect(notice).toHaveText(words);
}

for (const lang of ['en', 'de'] as const)
  test(`B6a AC6a.7: the right lever, the ending's page, the open chamber (${lang})`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await open(page, 'story-3-levers-end', `&lang=${lang}&help=${lang}`);
    const closed = ['bar-room.bars', 'bar-room.last-door', 'bar-room.crown-door'].map(marker);
    for (const cell of closed) expect(await getBlock(page, ...cell)).not.toBe(Block.AIR);
    await stand(page, [RIGHT[0] - 2, 46, RIGHT[2]]);
    await use(page, RIGHT);

    // The book's last page, once.
    await expect.poll(async () => (await getState(page)).ui.screen).toBe('guide');
    await expect(page.locator('.guide-panel')).toContainText(ENDING[lang]);
    await page.locator('.guide-close').click();
    await expect.poll(async () => (await getState(page)).ui.screen).toBe('play');
    await heard(page, BARS_LIFT[lang]);
    const state = await getState(page);
    expect(state.flags).toContain(END_OPEN);
    expect(await getBlock(page, ...RIGHT)).toBe(Block.LEVER_UP);
    expect(await getBlock(page, ...LEFT)).toBe(Block.WARDSTONE);
    for (const cell of closed) expect(await getBlock(page, ...cell)).toBe(Block.AIR);

    // Merrin's pack opens like any chest.
    await stand(page, [PACK[0], PACK[1], PACK[2] + 2]);
    await use(page, PACK);
    await expect.poll(async () => (await getState(page)).ui.screen).toBe('chest');
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await getState(page)).ui.screen).toBe('play');
    expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
  });

test('B6a AC6a.7: the cairn on the crown, and its slate of one page', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, 'story-3-open');
  if ((await getState(page)).ui.screen === 'guide') await page.locator('.guide-close').click();
  for (const part of ['cairn-foot', 'cairn-middle', 'cairn-top'])
    expect(await getBlock(page, ...marker(`tor-crown.${part}`))).toBe(Block.STONE_BRICKS);
  await stand(page, [SLATE[0] - 2, SLATE[1], SLATE[2]]);
  await use(page, SLATE);
  const shown = await page.locator('.sign-lines .sign-line').allTextContents();
  expect(shown.join(' ')).toBe(CROWN_SIGNS[0].texts[0].lines.en.join(' '));
  await page.locator('.sign-close').click();
  await expect.poll(async () => (await getState(page)).ui.screen).toBe('play');
});
