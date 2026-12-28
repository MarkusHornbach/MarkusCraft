// Story 3, second half, B5a AC5a.9: the Quiet Hall on screen: the stone and the lever in the room between the halves, the side stair, a cup lit by hand and the flame that goes out.
import type { Page } from '@playwright/test';
import { layoutOf } from '../src/story/baseLayout';
import { STORY_3_FULL } from '../src/story/story3/half2/full';
import { SIDE_STAIR, hallWay } from '../src/story/story3/half2/hall';
import { HALF2 } from '../src/story/story3/half2/values';
import { Block } from '../src/world/blocks';
import { expect, test } from './fixtures';
import { clickCenter, getBlock, getState, setPlayer, step, whenIdle } from './game';
import { untilReady } from './labHelpers';
import { type At, lookAt } from './toolsYard';

function marker(name: string): { from: At; to: At } {
  const m = layoutOf(STORY_3_FULL).markers.get(name);
  if (!m) throw new Error(name);
  return m;
}
const DOORS = ['hall-rest.stair-door', 'fire-room.stair-door'].map(marker);
const LEVER = marker('hall-rest.lever').from;
/** The torches lie in the second place of the bar. */
const TORCHES = '2';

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

for (const lang of ['en', 'de'] as const) {
  test(`B5a AC5a.9: the stone tells the rule, the lever opens the stair (${lang})`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await open(page, 'story-3-rest', `&lang=${lang}&help=${lang}`);
    const sign = STORY_3_FULL.signs?.find((s) => s.id === 'rest-stone');
    await use(page, marker('hall-rest.words').from);
    const shown = await page.locator('.sign-lines .sign-line').allTextContents();
    expect(shown.join(' ')).toBe(sign?.texts[0]?.lines[lang].join(' '));
    await page.locator('.sign-close').click();
    await expect.poll(async () => (await getState(page)).ui.screen).toBe('play');

    // Shut at both ends; one pull opens both, for good.
    for (const { from } of DOORS) expect(await getBlock(page, ...from)).toBe(Block.WARDSTONE);
    await stand(page, [LEVER[0], LEVER[1] - 1, LEVER[2] - 2]);
    await use(page, LEVER);
    expect((await getState(page)).flags).toContain(SIDE_STAIR);
    for (const { from } of DOORS) expect(await getBlock(page, ...from)).toBe(Block.AIR);

    // On foot through the door and up the first steps, with the keys a player presses: each step is a jump.
    const [x, y, z] = DOORS[0].from;
    await setPlayer(page, { x: x + 1, y, z: z - 0.5, yaw: Math.PI, pitch: 0, mode: 'walk' });
    for (const key of ['KeyW', 'Space']) await page.keyboard.down(key);
    for (let i = 0; i < 20 && (await getState(page)).player.z < z + 3; i++) await step(page, 15);
    for (const key of ['KeyW', 'Space']) await page.keyboard.up(key);
    const { player } = await getState(page);
    expect(player.z).toBeGreaterThanOrEqual(z + 3);
    expect(player.y).toBeGreaterThan(y + 1);
    expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
  });
}

test('B5a AC5a.9: a cup lit by hand stays in the first half; in the second the last one goes out', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page, 'story-3-hall');
  const light = async (part: 1 | 2, k: number): Promise<At> => {
    const { cells, lights } = hallWay(HALF2, part, 'middle');
    const { at, cell } = lights.filter((l) => l.cup)[k];
    // Beside it on the row's middle line, the torch onto the cup's foot in the floor.
    await stand(page, cells[at]);
    await page.keyboard.press(TORCHES);
    await use(page, [cell[0], cell[1] - 1, cell[2]]);
    await whenIdle(page);
    return cell;
  };
  const block = async (cell: At): Promise<number> => getBlock(page, ...cell);

  const first = [await light(1, 0), await light(1, 1)];
  for (const cup of first) expect(await block(cup)).toBe(Block.TORCH);

  const one = await light(2, 0);
  expect(await block(one)).toBe(Block.TORCH);
  const last = await light(2, 1);
  expect([await block(last), await block(one)]).toEqual([Block.TORCH, Block.AIR]);
  for (const cup of first) expect(await block(cup)).toBe(Block.TORCH);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});
