// Story 3 H7 AC7.8: the shore as it is played: the bowl fed, bench and chest set down, the slate in both languages.
import type { Page } from '@playwright/test';
import { PLAYER_EYE_HEIGHT } from '../src/game/config';
import { RECIPES } from '../src/items/recipes';
import { layoutOf } from '../src/story/baseLayout';
import { HOME_HAUNTED } from '../src/story/story3/night';
import { STORY_3 } from '../src/story/story3/story3';
import { Block } from '../src/world/blocks';
import { expect, test } from './fixtures';
import { clickCenter, getState, setPlayer, step, submit, whenIdle } from './game';
import { untilReady } from './labHelpers';

type At = readonly [number, number, number];

function marker(name: string): At {
  const m = layoutOf(STORY_3).markers.get(`shore.${name}`);
  if (!m) throw new Error(name);
  return m.from;
}
const BOWL = marker('fire');
const SLATE = marker('slate');

/** Puts the player on a cell, looking at a point of another one. */
async function standAndLook(page: Page, [x, y, z]: At, [tx, ty, tz]: At, up = 0.5): Promise<void> {
  const [dx, dy, dz] = [tx - x, ty + up - (y + PLAYER_EYE_HEIGHT), tz - z];
  await setPlayer(page, {
    ...{ x: x + 0.5, y, z: z + 0.5, mode: 'walk' },
    yaw: Math.atan2(-dx, -dz),
    pitch: Math.atan2(dy, Math.hypot(dx, dz)),
  });
  await whenIdle(page);
  await step(page, 2);
}

const block = (page: Page, at: At): Promise<number> =>
  page.evaluate(([x, y, z]) => window.__mc.getBlock(x, y, z), at);
const flags = async (page: Page): Promise<readonly string[]> => (await getState(page)).flags ?? [];
const done = async (page: Page): Promise<readonly number[]> =>
  (await getState(page)).progress?.done ?? [];

/** Reads the slate by a click, then closes it. */
async function readSlate(page: Page): Promise<string> {
  await standAndLook(page, [SLATE[0], SLATE[1] - 1, SLATE[2] + 2], SLATE);
  await clickCenter(page, 'right');
  await step(page, 1);
  const panel = page.locator('.sign-screen');
  await expect(panel).toBeVisible({ timeout: 5000 });
  const text = (await panel.innerText()).replace(/\s+/g, ' ');
  await page.keyboard.press('e');
  await expect(panel).toBeHidden();
  return text;
}

const recipe = (name: string): number => {
  const found = RECIPES.find((r) => r.name === name);
  if (!found) throw new Error(name);
  return found.id;
};

/** The page a chapter begins with. */
async function closeChapter(page: Page): Promise<void> {
  await page.locator('.guide-close').click();
  await expect(page.locator('.guide-close')).toBeHidden();
}

async function open(page: Page, query = ''): Promise<void> {
  await page.goto(`/?test=1&lab=story-3${query}`);
  await untilReady(page);
  await closeChapter(page);
  await whenIdle(page);
  await step(page, 2);
}

test('Story 3 H7 AC7.8: feed the bowl, make a bench and a chest, read what the slate says to it', async ({
  page,
}) => {
  await open(page);
  expect(await readSlate(page)).toContain('You are awake. Good. I pulled you out of the water.');
  expect(await block(page, BOWL)).toBe(Block.AIR);

  await page.evaluate((log) => window.__mc.give(log, 4), Block.LOG);
  await standAndLook(page, [BOWL[0], BOWL[1], BOWL[2] + 3], BOWL, 0);
  await expect(page.locator('body')).toContainText('Put in a log');
  await clickCenter(page, 'right');
  await step(page, 2);
  expect(await block(page, BOWL)).toBe(Block.CAMPFIRE);
  expect(await done(page)).toEqual([1101]);
  await closeChapter(page);
  const logs = (await getState(page)).inventory.slots.find((s) => s?.item === Block.LOG);
  expect(logs?.count).toBe(3);

  for (let i = 0; i < 3; i++) {
    expect(await submit(page, { kind: 'craft', recipe: recipe('planks') })).toBe(true);
  }
  const [bench, chest]: At[] = [
    [BOWL[0] + 2, BOWL[1], BOWL[2] + 1],
    [BOWL[0] + 2, BOWL[1], BOWL[2] + 2],
  ];
  const put = async (name: string, item: number, [x, y, z]: At): Promise<void> => {
    expect(await submit(page, { kind: 'craft', recipe: recipe(name) })).toBe(true);
    const slot = (await getState(page)).inventory.slots.findIndex((s) => s?.item === item);
    expect(await submit(page, { kind: 'place', x, y, z, slot })).toBe(true);
    await step(page, 2);
  };
  await put('workbench', Block.WORKBENCH, bench);
  expect(await flags(page)).not.toContain('home.stage-1');
  await put('chest', Block.CHEST, chest);
  expect(await flags(page)).toContain('home.stage-1');
  expect(await readSlate(page)).toContain('Something heavy stands on my stones now.');
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test('Story 3 H7 AC7.8: the slate and the task in German', async ({ page }) => {
  await open(page, '&lang=de&help=de');
  expect(await readSlate(page)).toContain(
    'Du bist wach. Gut. Ich habe dich aus dem Wasser gezogen',
  );
  await expect(page.locator('body')).toContainText('Holz in die Feuerschale legen');
});

test('Story 3 H13: a fire says why nobody sleeps, a protected stone asks for no tool', async ({
  page,
}) => {
  await open(page);
  await page.evaluate((log) => window.__mc.give(log, 1), Block.LOG);
  await standAndLook(page, [BOWL[0], BOWL[1], BOWL[2] + 3], BOWL, 0);
  await clickCenter(page, 'right');
  await step(page, 2);
  expect(await done(page)).toEqual([1101]);
  await closeChapter(page);
  // By day the fire binds; asked again it says the same, not nothing.
  await page.evaluate(() => window.__mc.setTime(0.3));
  for (let i = 0; i < 2; i++) {
    await standAndLook(page, [BOWL[0], BOWL[1], BOWL[2] + 3], BOWL, 0.2);
    await clickCenter(page, 'right');
    await step(page, 2);
    await expect(page.locator('.hud-message')).toHaveText(
      'You wake here if you die. Sleep comes when it is dark.',
    );
  }
  // The stone round the bowl is closed ground: a pickaxe would not help.
  await step(page, 300);
  await standAndLook(page, [BOWL[0], BOWL[1], BOWL[2] + 3], [BOWL[0], BOWL[1] - 1, BOWL[2] + 1], 1);
  await page.mouse.down();
  await step(page, 6);
  await expect(page.locator('body')).not.toContainText('Needs a pickaxe');
  await page.mouse.up();
});

test('Story 3 H13: a cold bowl names the log, a fire at night the dark place', async ({ page }) => {
  await open(page);
  const text = page.locator('body');
  const useBowl = async (): Promise<void> => {
    await standAndLook(page, [BOWL[0], BOWL[1], BOWL[2] + 3], BOWL, 0);
    await clickCenter(page, 'right');
    await step(page, 2);
  };
  await page.evaluate((stone) => window.__mc.give(stone, 1), Block.STONE);
  await useBowl();
  await expect(text).toContainText('Hold a log in your hand');
  // The night after the key: the ring of torches has one gap, the fire tells where.
  await page.goto('/?test=1&lab=story-3-night');
  await untilReady(page);
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__mc.setTime(0.462));
  for (let i = 0; i < 20 && !(await flags(page)).includes(HOME_HAUNTED); i++) await step(page, 60);
  expect(await flags(page)).toContain(HOME_HAUNTED);
  await page.evaluate(() => window.__mc.setTime(0.6));
  await standAndLook(page, [BOWL[0], BOWL[1], BOWL[2] + 2], BOWL, 0);
  // Notices follow each other, and until the ground is known the fire speaks of a ring only.
  const line = page.locator('.pickup-notice');
  for (let i = 0; i < 6 && !(await line.innerText()).startsWith('Too dark'); i++) {
    await clickCenter(page, 'right');
    await step(page, 400);
  }
  await expect(line).toHaveText(
    /^Too dark \d+ steps [a-z-]+ of the fire\. Set a torch there\. Dark sides: [1-8]\.$/,
  );
});
