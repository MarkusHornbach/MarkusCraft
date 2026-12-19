// Guide 1b: building sites on a story world (`kit-sites`, scenario `guide-sites`): the count in
// the tracker, ghost blocks, task-bound marks, the hunt and site targets, the direction.
import type { Page } from '@playwright/test';
import { layoutOf } from '../src/story/baseLayout';
import { KIT_SITES } from '../src/story/testStories';
import { expect, test } from './fixtures';
import { getState, step, submit, whenIdle } from './game';
import { untilReady } from './labHelpers';

const MEADOW = 1000;
const WALL = 1001;
const HUNT = 1003;
const CELLS = (['w1', 'w2', 'w3', 'w4', 'w5', 'w6'] as const).map((m) => {
  const marker = layoutOf(KIT_SITES).markers.get(`pad.${m}`);
  if (!marker) throw new Error(m);
  return { x: marker.from[0], y: marker.from[1], z: marker.from[2] };
});

async function openLab(page: Page): Promise<void> {
  await page.goto('/?test=1&lab=guide-sites');
  await untilReady(page, 60_000);
  await step(page, 24);
  await whenIdle(page);
  // The first page of the chapter would cover the screen.
  if ((await getState(page)).ui.screen === 'guide') await page.keyboard.press('Escape');
}

async function track(page: Page, task: number): Promise<void> {
  expect(await submit(page, { kind: 'track', task })).toBe(true);
  await step(page, 24);
  await whenIdle(page);
}

async function trackerText(page: Page): Promise<string> {
  return (await getState(page)).progress?.tracked?.text ?? '';
}

test('Guide 1b AC1.2, AC2.1: the count follows the cells, ghosts vanish, the sixth cell finishes the task', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openLab(page);
  await track(page, WALL);
  let state = await getState(page);
  expect(state.progress?.ghosts).toHaveLength(6);
  expect(state.progress?.ghosts.every((g) => g.block > 0)).toBe(true);
  expect(await trackerText(page)).toContain('Planks 0 / 6');
  for (let i = 0; i < 3; i++) {
    expect(await submit(page, { kind: 'place', ...CELLS[i], slot: 0 })).toBe(true);
  }
  await step(page, 24);
  expect(await trackerText(page)).toContain('Planks 3 / 6');
  state = await getState(page);
  expect(state.progress?.ghosts).toHaveLength(3);
  // A filled cell is no ghost; the three left are the other three cells.
  const left = state.progress?.ghosts.map((g) => `${g.x},${g.y},${g.z}`).sort();
  expect(left).toEqual(
    CELLS.slice(3)
      .map((c) => `${c.x},${c.y},${c.z}`)
      .sort(),
  );
  for (let i = 3; i < 6; i++) {
    expect(await submit(page, { kind: 'place', ...CELLS[i], slot: 0 })).toBe(true);
  }
  await step(page, 24);
  expect((await getState(page)).progress?.done).toContain(WALL);
  expect((await getState(page)).progress?.ghosts).toHaveLength(0);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test('Guide 1b AC3.2, AC4.2, AC5.1: the tracked task decides the mark, the target and the direction', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openLab(page);
  const layers = async () => (await getState(page)).radar?.layers ?? [];
  const marks = async () => {
    await page.keyboard.press('KeyM');
    await expect.poll(async () => (await getState(page)).ui.tab).toBe('map');
    await page.evaluate(() => window.__mc.setMapZoom(2));
    await step(page, 24);
    await whenIdle(page);
    const map = (await getState(page)).map;
    await page.keyboard.press('KeyE');
    return map?.symbols.filter((s) => s.layer === 'marks').length ?? 0;
  };
  // The meadow task is tracked first: its mark shows, the build task's site is no target.
  expect((await getState(page)).progress?.tracked?.id).toBe(MEADOW);
  expect(await marks()).toBe(1);
  // The build task: no mark; the target layer points at the site (empty sockets).
  await track(page, WALL);
  expect(await marks()).toBe(0);
  expect(await layers()).toContainEqual({ key: 'target', state: 'forced', on: true });
  // The hunt: the target is a camp of the species; the line gains a direction.
  await track(page, HUNT);
  expect((await layers()).find((l) => l.key === 'target')?.state).toBe('forced');
  const radar = (await getState(page)).radar;
  const aimed =
    radar?.entries.some((e) => e.kind === 'target') ||
    radar?.beyond.some((b) => b.kind === 'target');
  expect(aimed).toBe(true);
  expect(await trackerText(page)).toMatch(/ · (N|NE|E|SE|S|SW|W|NW) \d+$/);
  // Nothing tracked: no target, no direction.
  expect(await submit(page, { kind: 'track', task: -1 })).toBe(true);
  await step(page, 24);
  expect((await layers()).find((l) => l.key === 'target')?.state).toBe('hidden');
});

test('Guide 1b AC2.1: reference guide-sites by day and by night', async ({ page }) => {
  test.setTimeout(180_000);
  await openLab(page);
  await track(page, WALL);
  // The notice of the tracked task has had its time (`PROGRESS_NOTICE_MS`).
  await step(page, 200);
  await whenIdle(page);
  await expect(page).toHaveScreenshot('guide-sites.png', { maxDiffPixelRatio: 0.1 });
  await page.evaluate(() => window.__mc.setTime(0.75));
  await step(page, 12);
  await whenIdle(page);
  await expect(page).toHaveScreenshot('guide-sites-night.png', { maxDiffPixelRatio: 0.1 });
});
