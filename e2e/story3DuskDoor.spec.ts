// Story 3, second half, B5b AC5b.7: the Dusk Door on screen: its answer, the lever and the slide, the torch out of the last cup, the open door; then the Bar Room with its signs and the left lever that stays.
import type { Page } from '@playwright/test';
import { layoutOf } from '../src/story/baseLayout';
import { DUSK_DOOR, DUSK_PASSED, DUSK_SLIDE, EYE_SHUT } from '../src/story/story3/half2/duskDoor';
import { STORY_3_FULL } from '../src/story/story3/half2/full';
import { BAR_SEEN, DOOR_ANSWERS, DOOR_NOTICES } from '../src/story/story3/half2/voicesDoor';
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
const [DOOR, SLIDE] = [DUSK_DOOR, DUSK_SLIDE].map(marker);
const CUP = marker('hall-2.cup-last');
const LEVER = marker('hall-2.eye-lever');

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

/** Looks at a cell and presses the right button, as a player does. */
async function use(page: Page, cell: At): Promise<void> {
  await lookAt(page, cell);
  await step(page, 1);
  await clickCenter(page, 'right');
  await step(page, 2);
}

/** Notices come one after the other, each for as long as it takes to read. */
async function heard(page: Page, words: string): Promise<void> {
  const notice = page.locator('.pickup-notice');
  for (let i = 0; i < 90 && (await notice.textContent()) !== words; i++) await step(page, 10);
  await expect(notice).toHaveText(words);
}

const flags = async (page: Page): Promise<readonly string[]> =>
  (await getState(page)).flags as readonly string[];

for (const lang of ['en', 'de'] as const)
  test(`B5b AC5b.7: the door answers, the slide shuts, the torch goes, the door opens (${lang})`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await open(page, 'story-3-dusk', `&lang=${lang}&help=${lang}`);
    // By day, the shaft open and a torch in the last cup.
    expect(await getBlock(page, ...DOOR)).toBe(Block.WARDSTONE);
    expect(await getBlock(page, ...CUP)).toBe(Block.TORCH);
    await stand(page, [DOOR[0] + 1, DOOR[1], DOOR[2] + 2]);
    await use(page, [DOOR[0] + 1, DOOR[1] + 1, DOOR[2]]);
    await heard(page, DOOR_ANSWERS.light[lang]);

    await stand(page, [LEVER[0], LEVER[1] - 1, LEVER[2] - 2]);
    await use(page, LEVER);
    expect(await flags(page)).toContain(EYE_SHUT);
    expect(await getBlock(page, ...SLIDE)).toBe(Block.WARDSTONE_BRICKS);
    await heard(page, DOOR_NOTICES.slides[lang]);

    // The last light goes into the bag again: by the left button, held.
    await stand(page, [CUP[0], CUP[1], CUP[2] - 1]);
    expect(await getBlock(page, ...DOOR)).toBe(Block.WARDSTONE);
    await lookAt(page, CUP);
    await step(page, 1);
    await page.mouse.down({ button: 'left' });
    for (let i = 0; i < 20 && (await getBlock(page, ...CUP)) !== Block.AIR; i++)
      await step(page, 6);
    await page.mouse.up({ button: 'left' });
    expect(await getBlock(page, ...CUP)).toBe(Block.AIR);

    // Whoever stands before it sees it open, and goes through.
    await stand(page, [DOOR[0] + 1, DOOR[1], DOOR[2] + 1]);
    await step(page, 40);
    expect(await getBlock(page, ...DOOR)).toBe(Block.AIR);
    await heard(page, DOOR_NOTICES.opens[lang]);
    await setPlayer(page, { yaw: 0, pitch: 0 });
    await page.keyboard.down('KeyW');
    for (let i = 0; i < 20 && (await getState(page)).player.z > DOOR[2] - 1; i++)
      await step(page, 10);
    await page.keyboard.up('KeyW');
    expect(await flags(page)).toContain(DUSK_PASSED);
    expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
  });

test('B5b AC5b.7: the Bar Room: its stone and both signs, and the left lever that stays', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page, 'story-3-bar');
  expect(await flags(page)).toContain(BAR_SEEN);
  for (const [at, id] of [
    ['bar-room.words', 'bar-stone'],
    ['bar-room.right-words', 'bar-slate-right'],
    ['bar-room.left-words', 'bar-stone-left'],
  ] as const) {
    const cell = marker(at);
    await stand(page, [cell[0] - 2, 46, cell[2]]);
    await use(page, cell);
    const sign = STORY_3_FULL.signs?.find((s) => s.id === id);
    const shown = await page.locator('.sign-lines .sign-line').allTextContents();
    expect(shown.join(' ')).toBe(sign?.texts[0]?.lines.en.join(' '));
    await page.locator('.sign-close').click();
    await expect.poll(async () => (await getState(page)).ui.screen).toBe('play');
  }
  // The left one waits for B6b; the right one: `story3Open.spec.ts`.
  const cell = marker('bar-room.left-lever');
  await stand(page, [cell[0] - 2, 46, cell[2]]);
  await use(page, cell);
  expect(await getBlock(page, ...cell)).toBe(Block.LEVER_DOWN);
});
