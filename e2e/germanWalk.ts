// A walk through the screens of the game, the same in both languages (Language 1b): the
// German spec looks at every stop, by mouse at 960 × 540 and by touch at 640 × 360.
import type { Page } from '@playwright/test';
import { Item } from '../src/items/items';
import { CHAPTERS, TASKS } from '../src/progress/tables';
import { layoutOf } from '../src/story/baseLayout';
import { signCell } from '../src/story/signs';
import { HOME_HAUNTED } from '../src/story/story3/night';
import { STORY_3_FULL } from '../src/story/story3/half2/full';
import { STORY_3 } from '../src/story/story3/story3';
import { STORY_3_TRIAL } from '../src/story/story3/trial';
import { KIT_ROAD } from '../src/story/testStories';
import { Block } from '../src/world/blocks';
import { expect } from './fixtures';
import {
  getState,
  give,
  openGame,
  openMenu,
  setPlayer,
  step,
  submit,
  untilFrames,
  untilPlaying,
} from './game';
import { BUTTON, Pad, installFakePads } from './gamepad';
import { storeSettings, untilReady } from './labHelpers';
import { SIGNAL_URL } from './multiplayer';
import { chestSel, invSel, openTheChest } from './splitHelpers';
import { withoutFullscreen } from './touch';

/** Called at every stop with the screen's name. */
export type Visit = (screen: string) => Promise<void>;

export type Lang = 'en' | 'de';

/** One language, or the interface in one and signs and help in another (Language 1d). */
export type Speech = Lang | { readonly lang: Lang; readonly help: Lang };

/** The address parameters of a page in these languages. */
export function langs(speech: Speech): { lang: Lang; help?: Lang } {
  return typeof speech === 'string' ? { lang: speech } : speech;
}

const TABS = ['items', 'crafting', 'tasks', 'map'] as const;
const SETTINGS = '.world-settings-button:visible, .world-form-settings-button:visible';
const SIGN = Block.INSCRIBED_STONE;
const IRON_PICKAXE = Item.IRON_PICKAXE;
const WOODEN_AXE = 5;

function menuQuery(speech: Speech): string {
  return `?${new URLSearchParams({ signal: SIGNAL_URL, stun: 'none', ...langs(speech) }).toString()}`;
}

/**
 * Waits until the game runs again after a screen was closed. The browser may refuse to capture the
 * mouse again so soon: then the pause menu comes over the next stop, and the clock stands still.
 */
async function playsOn(page: Page, touch: boolean): Promise<void> {
  if (touch) return;
  await page.waitForFunction(
    () => document.pointerLockElement !== null || window.__mc.getState().paused,
  );
  await untilPlaying(page);
}

/** Start screen, "New world" form, join section, stories, settings, network test, delete. */
export async function walkMenus(page: Page, lang: Speech, touch: boolean, visit: Visit) {
  const press = async (selector: string): Promise<void> => {
    const node = page.locator(selector).first();
    await (touch ? node.tap() : node.click());
  };
  if (touch) await withoutFullscreen(page);
  await openMenu(page, menuQuery(lang));
  await page.locator('.world-form').waitFor();
  await press('.world-mode-button[data-mode="creative"]');
  await visit('form, Creative');
  await press('.world-mode-button[data-mode="gathering"]');
  await visit('form, Adventure');
  await press('.join-toggle');
  await page.locator('#player-name').waitFor({ state: 'visible' });
  await visit('join a world');
  await press('.world-tales-button');
  await visit('stories');
  await press('.world-tales-back');
  await press(SETTINGS);
  await page.locator('.pause-screen .setting-row').first().waitFor();
  await visit('settings');
  await press('.pause-screen .net-test-button');
  await page.locator('.net-test-screen:not(.hidden)').waitFor();
  await expect
    .poll(async () => (await getState(page)).net.test?.signaling, { timeout: 20_000 })
    .toBe('open');
  // The server's answer about the room list comes a moment later.
  await expect
    .poll(async () => (await getState(page)).net.test?.discovery ?? null, { timeout: 20_000 })
    .not.toBeNull();
  await visit('network test');
  await press('.net-test-screen .net-back-button');
  await press('.pause-screen .back-button');
  // A world, so that the list and its questions show.
  await page.locator('#world-name').fill('Probe');
  await page.locator('#world-seed').fill('1337');
  await press('.world-create-button');
  await untilPlaying(page);
  if (touch) await press('.touch-menu');
  else await page.evaluate(() => document.exitPointerLock());
  await page.waitForFunction(() => window.__mc.getState().paused);
  // "Playing together" is filled in the frame after the menu shows (`Game.updateRoomPanel`).
  await page.locator('.pause-screen .room-open-button').waitFor();
  await visit('pause menu');
  await press('.back-button');
  await page.locator('.world-list-view').waitFor();
  await visit('world list');
  await press('.world-delete-button');
  await visit('delete?');
  await press('.world-confirm-keep');
}

/**
 * The lab world `split` (a chest, full stacks, a fresh task book) as a player meets it: the
 * HUD, the inventory with its tabs, the picker, the bin's question, a chest, an empty sign.
 */
export async function walkWorld(page: Page, lang: Speech, touch: boolean, visit: Visit) {
  const press = async (selector: string): Promise<void> => {
    const node = page.locator(selector).first();
    await (touch ? node.tap() : node.click());
  };
  await storeSettings(page);
  if (touch) await withoutFullscreen(page);
  else await installFakePads(page);
  await page.goto(`/?${new URLSearchParams({ lab: 'split', ...langs(lang) }).toString()}`);
  await untilReady(page);
  await press('.pause-screen .play-button');
  await untilPlaying(page);
  await page.waitForFunction(() => window.__mc.getState().player.onGround);
  await visit('playing');

  if (touch) await press('.touch-bag');
  else await page.keyboard.press('KeyE');
  for (const tab of TABS) {
    await press(`.inventory-tab[data-tab="${tab}"]`);
    await visit(`inventory, ${tab}`);
  }
  await press('.inventory-tab[data-tab="items"]');
  await press(invSel(1));
  await visit('inventory, a picked stack');
  await press('.inv-split');
  await visit('the amount picker');
  await press('.split-choose');
  await press('.inv-bin');
  await visit('throw away?');
  await press('.trash-keep');
  await press('.inventory-close');
  await playsOn(page, touch);

  await expect(() => openTheChest(page)).toPass({ timeout: 15_000 });
  await press(chestSel(0));
  await visit('chest');
  await press('.chest-close');
  await playsOn(page, touch);

  // A sign without a story: the block's name and "Nothing is written here."
  const refused = await page.evaluate((id) => {
    const mc = window.__mc;
    const p = mc.getState().player;
    const at = { x: Math.floor(p.x), y: Math.floor(p.y) + 1, z: Math.floor(p.z) - 1 };
    mc.setBlock(at.x, at.y, at.z, id);
    const result = mc.submit({ kind: 'read', ...at });
    return result?.ok === false ? result.reason : null;
  }, SIGN);
  expect(refused).toBeNull();
  await page.locator('.sign-title').waitFor({ state: 'visible' });
  await visit('sign');
  await press('.sign-close');
  if (touch) return;
  await playsOn(page, touch);
  const pad = new Pad(page);
  await pad.connect();
  await pad.tap(BUTTON.START);
  await page.locator('.pause-screen .controls-list').waitFor({ state: 'visible' });
  await visit('pause menu with a controller');
}

/**
 * A world far along, in test mode: a refused craft, each chapter's tasks, the map with its
 * legend.
 */
export async function walkBook(page: Page, lang: Speech, _touch: boolean, visit: Visit) {
  const tab = (name: string) => page.locator(`.inventory-tab[data-tab="${name}"]`).click();
  const shows = (name: string) =>
    expect.poll(async () => (await getState(page)).ui.screen).toBe(name);
  await openGame(page, { mode: 'gathering', progress: 'fresh', health: 'on', ...langs(lang) });
  await page.evaluate(() => window.__mc.clearInventory());
  await give(page, IRON_PICKAXE, 1);
  expect(await submit(page, { kind: 'craft', recipe: WOODEN_AXE })).toBe('locked');
  await step(page, 2);
  await expect(page.locator('.hud-message')).not.toHaveText('');
  await visit('a refused craft');
  await page.keyboard.press('KeyE');
  await shows('inventory');
  await tab('tasks');
  for (const chapter of CHAPTERS) {
    const done = TASKS.filter((task) => task.chapter < chapter.id).map((task) => task.id);
    await page.evaluate((ids) => window.__mc.setProgress({ done: ids }), done);
    await visit(`tasks of chapter ${chapter.id}`);
  }
  await tab('map');
  await step(page, 2);
  await untilFrames(page, 3);
  await visit('map');
}

/** The controller's hints on a world and its inventory, then Creative's palette and notes. */
export async function walkPad(page: Page, lang: Speech, _touch: boolean, visit: Visit) {
  const tab = (name: string) => page.locator(`.inventory-tab[data-tab="${name}"]`).click();
  const shows = (name: string) =>
    expect.poll(async () => (await getState(page)).ui.screen).toBe(name);
  await installFakePads(page);
  await openGame(page, { mode: 'gathering', progress: 'fresh', health: 'on', ...langs(lang) });
  const pad = new Pad(page);
  await pad.connect();
  await visit('playing with a controller');
  await pad.tap(BUTTON.Y);
  await shows('inventory');
  await tab('items');
  await visit('inventory with a controller');
  await pad.tap(BUTTON.B);
  await shows('play');

  await openGame(page, langs(lang));
  await page.keyboard.press('KeyE');
  await shows('inventory');
  for (const name of ['items', 'crafting', 'tasks']) {
    await tab(name);
    await visit(`Creative, ${name}`);
  }
}

/** Opens a story's lab world as a player does (a test page has a fixed size, no phone's). */
async function openStory(page: Page, id: string, lang: Speech, touch: boolean): Promise<void> {
  await storeSettings(page);
  if (touch) await withoutFullscreen(page);
  await page.goto(`/?${new URLSearchParams({ lab: id, ...langs(lang) }).toString()}`);
  await untilReady(page);
  const play = page.locator('.pause-screen .play-button');
  await (touch ? play.tap() : play.click());
  await page.waitForFunction(() => !window.__mc.getState().paused);
}

/** Opens the inventory with the bag button or its key. */
async function openBag(page: Page, touch: boolean): Promise<void> {
  if (touch) await page.locator('.touch-bag').tap();
  else await page.keyboard.press('KeyE');
  await expect.poll(async () => (await getState(page)).ui.screen).toBe('inventory');
}

/** The quest book's open tasks, each with its description and its three hints. */
async function walkTasks(page: Page, name: string, visit: Visit): Promise<void> {
  await page.locator('.inventory-tab[data-tab="tasks"]').click();
  await expect.poll(async () => (await getState(page)).ui.tab).toBe('tasks');
  const rows = page.locator('.tasks-rows .task-row');
  for (let i = 0; i < (await rows.count()); i++) {
    await rows.nth(i).click();
    const hint = page.locator('.tasks-hint-button');
    while ((await hint.count()) > 0) await hint.click();
    await visit(`${name}, task ${i + 1}`);
  }
}

/**
 * Story 3's trial as a player meets it: the first page, the quest book, a slate's two pages,
 * a cut stone and the notice after a death; it ends in the open quest book.
 */
export async function walkTrial(page: Page, lang: Speech, touch: boolean, visit: Visit) {
  await openStory(page, 'trial', lang, touch);
  await expect.poll(async () => (await getState(page)).ui.screen).toBe('guide');
  await visit('trial, first page');
  await page.locator('.guide-close').click();
  await expect.poll(async () => (await getState(page)).ui.screen).toBe('play');
  for (const id of ['trial-slate', 'gate-stone']) {
    const sign = STORY_3_TRIAL.signs?.find((s) => s.id === id);
    const cell = sign && signCell(sign, layoutOf(STORY_3_TRIAL));
    if (!cell) throw new Error(id);
    const [x, y, z] = cell;
    await setPlayer(page, { x: x - 1.5, y: y - 1, z: z + 0.5, mode: 'walk' });
    expect(await submit(page, { kind: 'read', x, y, z })).toBe(true);
    await visit(id);
    if (id === 'trial-slate') {
      await page.locator('.sign-turn').click();
      await visit(`${id}, second page`);
    }
    await page.locator('.sign-close').click();
    await playsOn(page, touch);
  }
  await page.evaluate(() => window.__mc.hurt('fall', 60));
  await expect.poll(async () => (await getState(page)).dead, { timeout: 30_000 }).toBe(false);
  await expect(page.locator('.pickup-notice')).toHaveClass(/visible/);
  await visit('trial, after a death');
  await openBag(page, touch);
  await walkTasks(page, 'trial', visit);
}

/** Story 2: the quest book's first chapter (its other pages: `expectStoryFits`). */
export async function walkStory2(page: Page, lang: Speech, touch: boolean, visit: Visit) {
  await openStory(page, 'story2-a', lang, touch);
  await openBag(page, touch);
  await walkTasks(page, 'story 2', visit);
}

/** The fire road (Story 3 A4): the list a bowl opens by night, with four bowls and "Sleep"; then Story 3's own (B3). */
export async function walkRoad(page: Page, lang: Speech, touch: boolean, visit: Visit) {
  await openStory(page, 'story-travel', lang, touch);
  const fire = layoutOf(KIT_ROAD).markers.get('yard.fire');
  if (!fire) throw new Error('no bowl');
  const [x, y, z] = fire.from;
  await page.waitForFunction(() => window.__mc.getState().player.onGround);
  expect(await submit(page, { kind: 'rest', x, y, z, bind: true })).toBe(true);
  await page.locator('.road-sleep').waitFor({ state: 'visible' });
  await visit('fire road');

  await openStory(page, 'story-3-stores', lang, touch);
  const { markers } = layoutOf(STORY_3_FULL);
  const [floor, bowl] = [markers.get('shore.floor')?.from, markers.get('shore.fire')?.from];
  if (!floor || !bowl) throw new Error('no home');
  await page.waitForFunction(() => window.__mc.getState().player.onGround);
  for (const [slot, item] of [
    [3, Item.COOKED_MEAT],
    [4, Item.RAW_MEAT],
  ]) {
    const [cx, cy, cz] = [floor[0] + 1, floor[1], floor[2]];
    const store = { kind: 'quickMove', x: cx, y: cy, z: cz, slot, fromChest: false, item } as const;
    expect(await submit(page, store)).toBe(true);
  }
  await expect.poll(async () => (await getState(page)).ui.screen).toBe('guide');
  await visit('chapter 10');
  await page.locator('.guide-close').click();
  await playsOn(page, touch);
  await setPlayer(page, { x: bowl[0] + 0.5, y: bowl[1], z: bowl[2] + 2.5, mode: 'walk' });
  const [bx, by, bz] = bowl;
  expect(await submit(page, { kind: 'rest', x: bx, y: by, z: bz, bind: true })).toBe(true);
  await page.locator('.road-stop').first().waitFor({ state: 'visible' });
  await visit('fire road of Story 3');

  // B4: the longest slate and the longest stone under the Tor; B5a: the stone halfway through the Hall.
  for (const [lab, name, west] of [
    ['story-3-fire-room', 'fire-room.slate', 1.5],
    ['story-3-fire-room', 'fire-room.words', 1.5],
    ['story-3-rest', 'hall-rest.words', 2.5],
    ['story-3-bar', 'bar-room.right-words', 2.5],
    ['story-3-open', 'tor-crown.slate', 1.5],
  ] as const) {
    if (name !== 'fire-room.words') await openStory(page, lab, lang, touch);
    // B6a: the book's last page comes first.
    if (lab === 'story-3-open') {
      await expect.poll(async () => (await getState(page)).ui.screen).toBe('guide');
      await visit('ending of Story 3');
      await page.locator('.guide-close').click();
      await playsOn(page, touch);
    }
    const at = markers.get(name)?.from;
    if (!at) throw new Error('no sign');
    const [x, y, z] = at;
    await setPlayer(page, { x: x - west, y: y - 1, z: z + 0.5, mode: 'walk' });
    expect(await submit(page, { kind: 'read', x, y, z })).toBe(true);
    await page.locator('.sign-title').waitFor({ state: 'visible' });
    await visit(name.replace('.', ', '));
    await page.locator('.sign-close').click();
    await playsOn(page, touch);
  }
}

/** Story 3, the evening of its last chapter: Lowfire's slate with its newest word, then the quest book. */
export async function walkStory3(page: Page, lang: Speech, touch: boolean, visit: Visit) {
  await openStory(page, 'story-3-night', lang, touch);
  const sign = STORY_3.signs?.find((s) => s.id === 'shore-slate');
  const cell = sign && signCell(sign, layoutOf(STORY_3));
  if (!cell) throw new Error('no slate');
  const [x, y, z] = cell;
  await expect
    .poll(async () => (await getState(page)).flags, { timeout: 30_000 })
    .toContain(HOME_HAUNTED);
  await setPlayer(page, { x: x + 0.5, y, z: z + 1.5, mode: 'walk' });
  expect(await submit(page, { kind: 'read', x, y, z })).toBe(true);
  await page.locator('.sign-title').waitFor({ state: 'visible' });
  await visit('Lowfire');
  await page.locator('.sign-turn').click();
  await visit('Lowfire, second page');
  await page.locator('.sign-close').click();
  await playsOn(page, touch);
  await openBag(page, touch);
  await walkTasks(page, 'story 3', visit);
}
