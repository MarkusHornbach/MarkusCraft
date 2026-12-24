// Story 1b AC2.8: the chapter `story-1` played through from the menu's Start to its last task,
// with real actions (read, break, chest, hit, place), a reload in the middle and every notice.
import type { Page } from '@playwright/test';
import { PLAYER_EYE_HEIGHT, REACH } from '../src/game/config';
import { Item } from '../src/items/items';
import { ScenarioBlocks } from '../src/scenarios/blocks';
import { isStanding } from '../src/bot/walk';
import { layoutOf } from '../src/story/baseLayout';
import { refCell } from '../src/story/layout';
import { STORY_1 } from '../src/story/story1/story1';
import { Block } from '../src/world/blocks';
import { expect, test } from './fixtures';
import {
  backToWorlds,
  gameUrl,
  getState,
  openMenu,
  pauseWithMouse,
  setPlayer,
  step,
  submit,
  untilPlaying,
} from './game';
import { english } from '../src/text/text';

// A long chapter under software rendering: worlds open twice, chunks load at five places.
test.describe.configure({ timeout: 300_000 });

type Cell = [number, number, number];

const layout = layoutOf(STORY_1);
const blocks = new ScenarioBlocks(STORY_1.seed, {
  version: 5,
  story: STORY_1.id,
  base: STORY_1.base,
});
const world = { block: (x: number, y: number, z: number) => blocks.get(x, y, z) };
const SNARLSTUMP = 3;
const SAID = Object.fromEntries(STORY_1.triggers.map((t) => [t.id, t.say?.en ?? '']));
/** The stored world the menu creates, reopened step-driven (`save=1`, by its name). */
const URL = gameUrl({ save: true, world: english(STORY_1.name), animals: 'on', health: 'on' });

function at(marker: string): Cell {
  const c = refCell(marker, layout);
  if (!c) throw new Error(`no marker ${marker}`);
  return [c[0], c[1], c[2]];
}

/** The nearest standing cell (not the target's own column) whose eye reaches the cell. */
function standFor([tx, ty, tz]: Cell, above = false): Cell {
  let best: Cell | null = null;
  let bestD = Infinity;
  for (let x = tx - 4; x <= tx + 4; x++)
    for (let z = tz - 4; z <= tz + 4; z++)
      for (let y = ty - 4; y <= ty + 2; y++) {
        if (x === tx && z === tz) continue;
        if (!isStanding(world, x, y, z)) continue;
        const eye = y + PLAYER_EYE_HEIGHT;
        if (above && eye <= ty + 1) continue;
        const d = Math.hypot(x - tx, eye - (ty + 0.5), z - tz);
        if (d <= REACH - 1 && d < bestD) {
          bestD = d;
          best = [x, y, z];
        }
      }
  if (!best) throw new Error(`no standing cell near ${tx},${ty},${tz}`);
  return best;
}

async function goTo(page: Page, [x, y, z]: Cell): Promise<void> {
  await setPlayer(page, { x: x + 0.5, y, z: z + 0.5, mode: 'walk' });
  await step(page, 2);
}

async function read(page: Page, sign: Cell): Promise<string[]> {
  await goTo(page, standFor(sign));
  expect(await submit(page, { kind: 'read', x: sign[0], y: sign[1], z: sign[2] })).toBe(true);
  await step(page, 1);
  const lines = (await getState(page)).ui.sign?.lines ?? [];
  await page.keyboard.press('Escape');
  await step(page, 1);
  return lines;
}

async function flags(page: Page): Promise<string[]> {
  return (await getState(page)).flags;
}

async function done(page: Page): Promise<number[]> {
  return (await getState(page)).progress?.done ?? [];
}

async function expectNotice(page: Page, trigger: string): Promise<void> {
  // Notices wait for each other (Story 3 H6): step until this one has its turn.
  const notice = page.locator('.pickup-notice');
  for (let i = 0; i < 24 && (await notice.textContent()) !== SAID[trigger]; i++)
    await step(page, 10);
  await expect(notice).toHaveText(SAID[trigger]);
}

/** Breaks a block by hand: the press, steps until the break is accepted. */
async function breakBlock(page: Page, [x, y, z]: Cell): Promise<void> {
  expect(await submit(page, { kind: 'startBreak', x, y, z })).toBe(true);
  for (let i = 0; i < 60; i++) {
    await step(page, 10);
    if (await submit(page, { kind: 'break', x, y, z })) return;
  }
  throw new Error(`could not break ${x},${y},${z}`);
}

/** Puts the stack of an item into bar slot `bar` (from the inventory if needed) and selects it. */
async function hold(page: Page, item: number, bar: number): Promise<void> {
  const from = (await getState(page)).inventory.slots.findIndex((x) => x?.item === item);
  expect(from, `item ${item}`).toBeGreaterThanOrEqual(0);
  if (from !== bar) expect(await submit(page, { kind: 'moveStack', from, to: bar })).toBe(true);
  expect(await submit(page, { kind: 'selectSlot', slot: bar })).toBe(true);
  await step(page, 1);
}

test('Story 1b AC2.8, Polish 5 AC2.3: the chapter from "New story world" to its last task, a reload in the middle', async ({
  page,
}) => {
  // Unlisted since Polish 5: created and stored through Developer tools.
  await openMenu(page, '', true, true);
  await page.locator('.world-story-button:visible').click();
  await page.locator('.world-story-choice[data-story="story-1"]').click();
  await untilPlaying(page);
  expect((await getState(page)).story?.id).toBe('story-1');
  await pauseWithMouse(page);
  await backToWorlds(page);

  // The same world, step-driven.
  await page.goto(URL);
  await page.waitForFunction(() => window.__mc?.isReady(), null, { timeout: 60_000 });
  let s = await getState(page);
  expect(s.world?.name).toBe(english(STORY_1.name));
  expect(s.flags).toEqual([]);
  expect(s.progress?.chapter).toBe(1000);

  // The seal is protected before the stones are read.
  const door = at('barrow.door');
  const seal: Cell = [door[0] + 1, door[1], door[2]];
  await goTo(page, door);
  expect(await submit(page, { kind: 'startBreak', x: seal[0], y: seal[1], z: seal[2] })).toBe(
    'protected',
  );

  // 1000: the board; 1001: the three stones, the notice.
  const board = await read(page, at('station.board'));
  expect(board[0]).toBe('Traveller, the beacon on Greyhorn Hill is dark.');
  expect(await done(page)).toEqual([1000]);
  for (const stone of ['shore.stone', 'wood.stone', 'ridge.stone']) await read(page, at(stone));
  expect(await flags(page)).toEqual(expect.arrayContaining(['stones.read', 'barrow.open']));
  await expectNotice(page, 'stones-all');
  expect(await done(page)).toEqual([1000, 1001]);

  // A reload in the middle: the state is kept, the notice is not repeated.
  await page.evaluate(() => window.__mc.save());
  await page.goto(URL);
  await page.waitForFunction(() => window.__mc?.isReady(), null, { timeout: 60_000 });
  await step(page, 2);
  s = await getState(page);
  expect(s.flags).toEqual(expect.arrayContaining(['board.read', 'stones.read', 'barrow.open']));
  expect(s.progress?.done).toEqual([1000, 1001]);
  await expect(page.locator('.pickup-notice')).not.toHaveText(SAID['stones-all']);

  // 1002: the seal broken by hand, into the hall.
  await goTo(page, door);
  await breakBlock(page, seal);
  await breakBlock(page, [seal[0], seal[1] + 1, seal[2]]);
  await goTo(page, [seal[0] + 2, seal[1], seal[2]]);
  expect(await flags(page)).toContain('barrow.entered');
  await expectNotice(page, 'enter-barrow');

  // 1003: the cache, taken; the blade in hand inside the hall.
  const cache = at('barrow.chest');
  await goTo(page, standFor(cache));
  const chest = { x: cache[0], y: cache[1], z: cache[2] };
  expect(await page.evaluate((c) => window.__mc.getChest(c.x, c.y, c.z), chest)).toEqual(
    expect.arrayContaining([{ item: Item.IRON_SWORD, count: 1 }]),
  );
  expect(await submit(page, { kind: 'openChest', ...chest })).toBe(true);
  expect(await submit(page, { kind: 'takeAll', ...chest })).toBe(true);
  // Closed as a player closes it (the screen submits `closeChest`).
  await page.keyboard.press('Escape');
  await step(page, 1);
  expect((await getState(page)).ui.screen).not.toBe('chest');
  await step(page, 2);
  expect(await flags(page)).toContain('blade.taken');
  await expectNotice(page, 'take-blade');
  expect(await done(page)).toEqual([1000, 1001, 1002, 1003]);
  expect((await read(page, at('barrow.note')))[0]).toBe('My blade and my last torches are yours.');

  // 1004: the camp on the hill, defeated with the blade.
  await hold(page, Item.IRON_SWORD, 0);
  const foot = at('beacon.foot');
  await goTo(page, [foot[0] - 2, foot[1], foot[2] - 4]);
  await step(page, 30);
  const snarls = (await page.evaluate(() => window.__mc.creatures())).filter(
    (c) => c.species === SNARLSTUMP && Math.hypot(c.x - foot[0], c.z - foot[2]) < 24,
  );
  expect(snarls.length).toBe(2);
  for (const snarl of snarls) {
    for (let tries = 0; tries < 60; tries++) {
      const c = (await page.evaluate(() => window.__mc.creatures())).find((k) => k.id === snarl.id);
      if (!c || c.state === 'dying') break;
      let aimed = false;
      for (const [dx, dz] of [
        [0, 2],
        [2, 0],
        [0, -2],
        [-2, 0],
      ]) {
        await setPlayer(page, { x: c.x + dx, y: c.y, z: c.z + dz, mode: 'walk' });
        await step(page, 0);
        if (!(await page.evaluate((id) => window.__mc.aimAt(id), snarl.id))) continue;
        const target = await page.evaluate(() => window.__mc.target());
        if (target.kind === 'creature' && target.id === snarl.id) {
          aimed = true;
          break;
        }
      }
      if (aimed) await page.evaluate(() => window.__mc.hit());
      await step(page, 30);
    }
  }
  for (let i = 0; i < 40 && !(await flags(page)).includes('hill.cleared'); i++)
    await step(page, 10);
  expect(await flags(page)).toContain('hill.cleared');
  await expectNotice(page, 'hill-cleared');
  expect(await done(page)).toContain(1004);

  // 1005: a torch from the cache into the cup.
  const cup = at('beacon.cup');
  await goTo(page, standFor(cup, true));
  await hold(page, Block.TORCH, 1);
  const torch = 1;
  expect(await submit(page, { kind: 'place', x: cup[0], y: cup[1], z: cup[2], slot: torch })).toBe(
    true,
  );
  await step(page, 2);
  expect(await flags(page)).toContain('beacon.lit');
  await expectNotice(page, 'light-beacon');

  // 1006: home; the board tells the end.
  await goTo(page, at('station.start'));
  expect(await flags(page)).toContain('tale.ended');
  await expectNotice(page, 'homecoming');
  s = await getState(page);
  expect(s.progress?.done).toEqual([1000, 1001, 1002, 1003, 1004, 1005, 1006]);
  expect(s.progress?.chapter).toBeNull();
  expect((await read(page, at('station.board')))[0]).toBe(
    'Someone has lit the Greyhorn beacon again.',
  );

  // The optional find holds its gift.
  const oak = at('oak.chest');
  expect(await page.evaluate(([x, y, z]) => window.__mc.getChest(x, y, z), oak)).toEqual(
    expect.arrayContaining([
      { item: Item.SALVE_MOSS, count: 3 },
      { item: Item.COOKED_MEAT, count: 3 },
    ]),
  );
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});
