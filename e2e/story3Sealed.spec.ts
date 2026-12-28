// Story 3, second half, B6b AC6b.8: the sealed valley on screen: the left lever, stone behind the window, the ending's page, a burning post by night, and the bowl that only warms.
import type { Page } from '@playwright/test';
import { layoutOf } from '../src/story/baseLayout';
import { STORY_3_FULL } from '../src/story/story3/half2/full';
import {
  CHAMBER_FILLS,
  END_EVENTS,
  ENDING,
  END_SEALED,
  ONLY_WARMS,
} from '../src/story/story3/half2/voicesEnd';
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
const WINDOW = marker('bar-room.window');
const BOWL = marker('shore.fire');
const SLATE = marker('shore.slate');
/** The last post of the Tor road, the first one meets on the way home. */
const POST: At = [254, 52, -18];

async function open(page: Page, lab: string, lang: 'en' | 'de'): Promise<void> {
  await page.goto(`/?test=1&lab=${lab}&freeze=1&lang=${lang}&help=${lang}`);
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

/** The book's last page, once. */
async function endingPage(page: Page, lang: 'en' | 'de'): Promise<void> {
  await expect.poll(async () => (await getState(page)).ui.screen).toBe('guide');
  await expect(page.locator('.guide-panel')).toContainText(ENDING[lang]);
  await page.locator('.guide-close').click();
  await expect.poll(async () => (await getState(page)).ui.screen).toBe('play');
}

/** The notice, whichever comes before it. */
async function heard(page: Page, words: string): Promise<void> {
  const notice = page.locator('.pickup-notice');
  for (let i = 0; i < 90 && (await notice.textContent()) !== words; i++) await step(page, 10);
  await expect(notice).toHaveText(words);
}

for (const lang of ['en', 'de'] as const) {
  test(`B6b AC6b.8: the left lever, stone behind the window (${lang})`, async ({ page }) => {
    test.setTimeout(120_000);
    await open(page, 'story-3-levers-end', lang);
    const behind: At = [WINDOW[0] + 1, WINDOW[1], WINDOW[2]];
    expect(await getBlock(page, ...behind)).toBe(Block.AIR);
    await stand(page, [LEFT[0] - 2, 46, LEFT[2]]);
    await use(page, LEFT);

    await endingPage(page, lang);
    await heard(page, CHAMBER_FILLS[lang]);
    expect((await getState(page)).flags).toContain(END_SEALED);
    expect(await getBlock(page, ...LEFT)).toBe(Block.LEVER_UP);
    expect(await getBlock(page, ...RIGHT)).toBe(Block.WARDSTONE);
    expect(await getBlock(page, ...WINDOW)).toBe(Block.GLASS);
    expect(await getBlock(page, ...behind)).toBe(Block.STONE);
    expect(await getBlock(page, ...marker('bar-room.bars'))).toBe(Block.IRON_BLOCK);
    expect(await getBlock(page, ...marker('bar-room.crown-door'))).toBe(Block.AIR);
    expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
  });

  test(`B6b AC6b.8: a burning post, the bowl that only warms, the slate at home (${lang})`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await open(page, 'story-3-sealed', lang);
    await endingPage(page, lang);
    expect(await getBlock(page, ...POST)).toBe(Block.KEEPERS_LAMP_LIT);

    await stand(page, [BOWL[0], BOWL[1], BOWL[2] + 2]);
    await use(page, BOWL);
    await heard(page, ONLY_WARMS[lang]);
    await expect(page.locator('.road-stop')).toHaveCount(0);

    await stand(page, [SLATE[0] - 2, SLATE[1] - 1, SLATE[2]]);
    await use(page, SLATE);
    // The slate's own words first, the newest on its other page.
    await page.locator('.sign-turn').click();
    const shown = await page.locator('.sign-lines .sign-line').allTextContents();
    expect(shown.join(' ')).toBe(END_EVENTS[1].lines[lang].join(' '));
  });
}
