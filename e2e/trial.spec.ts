// Trial 1f: the trial of Story 3 on screen: the menu entry and its link, a slate's two pages by
// mouse, touch and controller, and the whole trial once, from the first page to its ending.
import type { Page } from '@playwright/test';
import { SLATE_TURN_MS } from '../src/game/config';
import { Item } from '../src/items/items';
import { RECIPES } from '../src/items/recipes';
import { layoutOf } from '../src/story/baseLayout';
import { type StorySign, signCell } from '../src/story/signs';
import { COUNT_PLACES, SPAN_FLAGS } from '../src/story/story3/works';
import { STORY_3_TRIAL } from '../src/story/story3/trial';
import { TRIAL_NEWEST } from '../src/story/story3/voices';
import { NEWEST_TITLE } from '../src/ui/SignPanel';
import { Block } from '../src/world/blocks';
import { chestSlot, faceCell, getChest } from './chests';
import { expect, test } from './fixtures';
import {
  clickCenter,
  getBlock,
  getState,
  give,
  openMenu,
  pauseWithMouse,
  setPlayer,
  step,
  submit,
  untilPlaying,
  whenIdle,
} from './game';
import { BUTTON, Pad, focusOn, installFakePads } from './gamepad';
import { untilReady } from './labHelpers';
import { TOUCH_DEVICE } from './touch';
import { beatYard } from './yard';
import { english } from '../src/text/text';

type At = readonly [number, number, number];

/** 100 ms of simulation time. */
const SOON = 6;
const WEST = Math.PI / 2;
const BLURB = 'A short trial: a locked yard, two old voices and the dark under it.';
const LAYOUT = layoutOf(STORY_3_TRIAL);
const [WITH_TORCH, WITHOUT] = TRIAL_NEWEST;
const SWORD = RECIPES.find((r) => r.name === 'stone_sword')?.id;
const TURN = '.sign-turn';
const PAGE = 'Turn the page';

function cellOf(marker: string): At {
  const m = LAYOUT.markers.get(marker);
  if (!m) throw new Error(marker);
  return m.from;
}

function signOf(id: string): StorySign & { cell: At } {
  const sign = STORY_3_TRIAL.signs?.find((s) => s.id === id);
  const cell = sign && signCell(sign, LAYOUT);
  if (!sign || !cell) throw new Error(id);
  return { ...sign, cell };
}

async function ui(page: Page) {
  return (await getState(page)).ui;
}

async function openLab(page: Page, id: string, query = ''): Promise<void> {
  await page.goto(`/?test=1&lab=${id}${query}`);
  await untilReady(page);
  await whenIdle(page);
}

/** Faces a sign from `dx`, `dz` beside it and reads it with the right button. */
async function read(page: Page, id: string, dx: number, dz: number): Promise<void> {
  const [x, y, z] = signOf(id).cell;
  await setPlayer(page, { x: x + dx + 0.5, y: y - 1, z: z + dz + 0.5, mode: 'walk' });
  await faceCell(page, { x: x + dx, y: y - 1, z: z + dz }, { x, y, z });
  await clickCenter(page, 'right');
  await step(page, 1);
  expect((await ui(page)).screen, id).toBe('sign');
}

/** What a new world of the trial starts with, as the page shows it. */
async function startOf(page: Page) {
  const s = await getState(page);
  return {
    story: s.story,
    mode: s.mode,
    level: s.progress?.level,
    xp: s.progress?.xp,
    chapter: s.progress?.chapter,
    done: s.progress?.done,
    health: s.health,
    slots: s.inventory.slots,
    guide: s.ui.guide,
    yaw: s.player.yaw,
    x: Math.floor(s.player.x),
    z: Math.floor(s.player.z),
  };
}

test('Trial 1f AC6.6, AC6.7: the "Story" entry and the link start the same trial; it can be opened for others', async ({
  page,
}) => {
  await openMenu(page);
  await page.locator('.world-tales-button').click();
  const card = page.locator('.world-tale[data-story="story-3-trial"]');
  await expect(card.locator('.world-tale-name')).toHaveText(english(STORY_3_TRIAL.name));
  await expect(card.locator('.world-tale-blurb')).toHaveText(BLURB);
  await card.locator('.world-tale-start').click();
  await untilPlaying(page);
  await expect.poll(async () => (await ui(page)).screen).toBe('guide');
  const menu = await startOf(page);
  expect(menu.level).toBe(2);
  // Trial 1g: no meat in the pocket, it lies in the shed.
  expect(menu.slots.slice(0, 3)).toEqual([
    { item: Item.WOODEN_PICKAXE, count: 1 },
    { item: Item.WOODEN_AXE, count: 1 },
    null,
  ]);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await ui(page)).screen).toBe('play');
  await pauseWithMouse(page);
  await expect(page.locator('.pause-screen')).toBeVisible();
  // Story 3 H2: two may play it.
  await expect(page.locator('.room-open-button')).toBeVisible();

  await openLab(page, 'trial');
  expect(await startOf(page)).toEqual(menu);
});

test("Trial 1g: the shed's chest beside the bench holds the start's meat", async ({ page }) => {
  await openLab(page, 'trial');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await ui(page)).screen).toBe('play');
  const [x, y, z] = cellOf('gate.larder');
  await setPlayer(page, { x: x - 1.5, y, z: z + 0.5, mode: 'walk' });
  await faceCell(page, { x: x - 2, y, z }, { x, y, z });
  await clickCenter(page, 'right');
  await step(page, 1);
  await expect(page.locator('.chest-screen')).toBeVisible();
  await expect(chestSlot(page, 'chest', 0)).toHaveAttribute('data-item', 'cooked_meat');
  const held = await getChest(page, x, y, z);
  expect(held?.filter((s) => s !== null)).toEqual([{ item: Item.COOKED_MEAT, count: 2 }]);
});

test("Trial 1f AC6.3: mouse: the button turns a slate's page; used again, the slate shows its other page (reference)", async ({
  page,
}) => {
  await openLab(page, 'slate-pages');
  const slate = signOf('gate-slate');
  const place = slate.texts[0].lines;
  const open = async (): Promise<void> => {
    await clickCenter(page, 'right');
    await step(page, 1);
    expect((await ui(page)).screen).toBe('sign');
  };
  await open();
  expect((await ui(page)).sign).toMatchObject({ title: slate.title?.en, lines: place.en, page: 1 });
  await page.locator(TURN).click();
  // A torch is in the bar: the newest word speaks of it.
  expect((await ui(page)).sign).toMatchObject({
    title: NEWEST_TITLE.en,
    lines: WITH_TORCH.lines.en,
    page: 2,
  });
  await expect(page.locator('.sign-title')).toHaveText(NEWEST_TITLE.en);
  await page.mouse.move(4, 4);
  await whenIdle(page);
  await expect(page).toHaveScreenshot('slate-newest.png');
  await page.locator(TURN).click();
  expect((await ui(page)).sign?.page).toBe(1);
  await page.keyboard.press('Escape');

  // Used again at once: the other page, and back.
  await open();
  expect((await ui(page)).sign?.page).toBe(2);
  await page.keyboard.press('Escape');
  await open();
  expect((await ui(page)).sign?.page).toBe(1);
  await page.keyboard.press('Escape');
  // Later it starts with its place again.
  await step(page, (SLATE_TURN_MS / 1000) * 60 + SOON);
  await open();
  expect((await ui(page)).sign?.page).toBe(1);
  await page.keyboard.press('Escape');

  // A cut stone has one page.
  await read(page, 'gate-stone', -3, 0);
  expect((await ui(page)).sign?.page).toBeUndefined();
  await expect(page.locator(TURN)).toBeHidden();
});

test.describe('touch', () => {
  test.use(TOUCH_DEVICE);

  test("Trial 1f AC6.3: touch: a tap turns the slate's page, a tap on Close closes", async ({
    page,
  }) => {
    await openLab(page, 'slate-pages', '&touch=1');
    await page.locator('.touch-place').tap();
    await step(page, 1);
    expect((await ui(page)).sign?.page).toBe(1);
    const box = await page.locator(TURN).boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(48);
    await page.locator(TURN).tap();
    expect((await ui(page)).sign).toMatchObject({ title: NEWEST_TITLE.en, page: 2 });
    await page.locator('.sign-close').tap();
    expect((await ui(page)).screen).toBe('play');
  });
});

test("Trial 1f AC6.3: controller: LT reads, the D-pad reaches the button, A turns the slate's page, B closes", async ({
  page,
}) => {
  await installFakePads(page);
  await openLab(page, 'slate-pages');
  const pad = new Pad(page);
  await pad.connect();
  await pad.tap(BUTTON.LT);
  await step(page, 1);
  await whenIdle(page);
  expect((await ui(page)).sign?.page).toBe(1);
  expect((await ui(page)).focus).toBe('Close');
  await focusOn(page, pad, TURN);
  expect((await ui(page)).focus).toBe(PAGE);
  await pad.tap(BUTTON.A);
  expect((await ui(page)).sign).toMatchObject({ title: NEWEST_TITLE.en, page: 2 });
  await pad.tap(BUTTON.B);
  await step(page, 1);
  expect((await ui(page)).screen).toBe('play');
});

test('Trial 1f: the whole trial: the sketch, the count, the lamps, the way under the cleft, the ending', async ({
  page,
}) => {
  await openLab(page, 'trial');
  await page.keyboard.press('Escape');

  // The first slate, its newest word without a torch; then Merrin's sketch and its three marks.
  await read(page, 'trial-slate', -3, 0);
  await page.locator(TURN).click();
  expect((await ui(page)).sign?.lines).toEqual(WITHOUT.lines.en);
  await page.keyboard.press('Escape');
  const marks = async (): Promise<number> => {
    await page.keyboard.press('KeyM');
    await expect.poll(async () => (await ui(page)).tab).toBe('map');
    await page.evaluate(() => window.__mc.setMapZoom(2));
    await step(page, 24);
    await whenIdle(page);
    const entries = (await getState(page)).map?.entries ?? [];
    await page.keyboard.press('KeyM');
    return entries.filter((e) => e.kind === 'marks').length;
  };
  expect(await marks()).toBe(0);
  await read(page, 'sketch-stone', 0, 2);
  await step(page, 2);
  await page.keyboard.press('Escape');
  await expect(page.locator('.pickup-notice')).toHaveText('You copy the old sketch.');
  // Karn Tor lies past the map's widest radius from here: its mark joins further in.
  expect(await marks()).toBe(2);

  // A stone sword at the shed's bench: its first craft and the door together bring level 3.
  const [bx, by, bz] = cellOf('gate.bench');
  await setPlayer(page, { x: bx - 0.5, y: by, z: bz + 0.5 });
  await give(page, Block.STONE, 2);
  await give(page, Item.STICK, 1);
  expect(await submit(page, { kind: 'craft', recipe: SWORD })).toBe(true);
  expect((await getState(page)).progress?.level).toBe(2);

  // The yard: its camp, then the morning count with a block on each plate.
  await beatYard(page);
  await give(page, Block.PLANKS, 9);
  const planks = (await getState(page)).inventory.slots.findIndex((s) => s?.item === Block.PLANKS);
  await submit(page, { kind: 'selectSlot', slot: planks });
  await read(page, 'yard-slate', -3, 0);
  const [answer, before] = signOf('yard-slate').texts;
  expect((await ui(page)).sign?.lines).toEqual(before.lines.en);
  await page.keyboard.press('Escape');
  for (const { place, stood } of COUNT_PLACES) {
    if (!stood) continue;
    const [x, y, z] = cellOf(`yard.on-${place}`);
    await setPlayer(page, { x: x + 1.5, y, z: z + 0.5 });
    expect(await submit(page, { kind: 'place', x, y, z, slot: planks })).toBe(true);
    await step(page, SOON);
  }
  const door = await getState(page);
  expect(door.progress?.done).toEqual([1000]);
  expect(door.progress?.level).toBe(3);
  await read(page, 'yard-slate', -3, 0);
  expect((await ui(page)).sign?.lines).toEqual(answer.lines.en);
  await page.keyboard.press('Escape');

  // The Lamp Walk: a torch in each cup.
  await give(page, Block.TORCH, 4);
  const light = async (cup: string, side: number): Promise<void> => {
    const [x, y, z] = cellOf(cup);
    await setPlayer(page, { x: x + 0.5, y: y - 1, z: z + side + 0.5, mode: 'walk' });
    const slot = (await getState(page)).inventory.slots.findIndex((s) => s?.item === Block.TORCH);
    expect(await submit(page, { kind: 'place', x, y, z, slot }), cup).toBe(true);
    await step(page, SOON);
  };
  await light('works.walk-cup-1', -1);
  await light('works.walk-cup-2', -1);
  expect((await getState(page)).flags).toEqual(expect.arrayContaining([...SPAN_FLAGS]));
  const [sx, sy, sz] = cellOf('works.stair-head');
  await setPlayer(page, { x: sx + 0.5, y: sy, z: sz + 0.5 });
  expect(await marks()).toBe(3);

  // Under the cleft, and up into the bunkhouse; the last steps with the keys.
  await light('works.under-cup-1', 0);
  await light('works.under-cup-2', 0);
  const [x, y, z] = cellOf('works.stair-top');
  await setPlayer(page, { x: x + 0.5, y, z: z + 0.5, yaw: WEST, pitch: 0, mode: 'walk' });
  await page.keyboard.down('KeyW');
  await step(page, 30);
  await page.keyboard.up('KeyW');
  const end = await getState(page);
  expect(end.progress?.done).toEqual([1000, 1001]);
  expect(end.dead).toBe(false);
  await expect
    .poll(async () => (await step(page, SOON), (await ui(page)).guide?.text))
    .toBe(STORY_3_TRIAL.book.ending?.en);
  expect(await getBlock(page, ...cellOf('yard.door'))).toBe(Block.AIR);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});
