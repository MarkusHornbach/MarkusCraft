// Guide 1c: Story 2 with its guidance: the window holes, ghost blocks, the animal hunt's target,
// the far flag bound to its task, the quest book texts and the ending.
import type { Page } from '@playwright/test';
import { layoutOf } from '../src/story/baseLayout';
import { STORY_2 } from '../src/story/story2/story2';
import { expect, test } from './fixtures';
import { getState, setPlayer, step, submit, whenIdle } from './game';
import { untilReady } from './labHelpers';

const layout = layoutOf(STORY_2);
const cellOf = (name: string) => {
  const m = layout.markers.get(name);
  if (!m) throw new Error(name);
  return { x: m.from[0], y: m.from[1], z: m.from[2] };
};
const WINDOWS = [1, 2, 3, 4, 5, 6].map((i) => cellOf(`hold.win-${i}`));

async function openLab(page: Page, lab: string): Promise<void> {
  await page.goto(`/?test=1&lab=${lab}`);
  await untilReady(page, 60_000);
  await step(page, 24);
  await whenIdle(page);
  if ((await getState(page)).ui.screen === 'guide') await page.keyboard.press('Escape');
}

async function track(page: Page, task: number): Promise<void> {
  expect(await submit(page, { kind: 'track', task })).toBe(true);
  await step(page, 24);
  await whenIdle(page);
}

test('Guide 1c AC2.2, AC3.1: glass goes into every window hole, from outside and from inside', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openLab(page, 'story2-windows');
  await track(page, 1025);
  let state = await getState(page);
  expect(state.progress?.ghosts).toHaveLength(6);
  expect(state.progress?.tracked?.text).toContain('Glass 0 / 6');
  // The first four holes lie in the north wall: from outside. The last two in the east wall: from inside.
  for (let i = 0; i < 6; i++) {
    const w = WINDOWS[i];
    const outside = i < 4;
    await setPlayer(page, {
      x: outside ? w.x + 0.5 : w.x - 1.5,
      y: w.y + 2,
      z: outside ? w.z - 1.5 : w.z + 0.5,
    });
    await step(page, 40);
    expect(await submit(page, { kind: 'place', ...w, slot: 0 }), `window ${i + 1}`).toBe(true);
    await step(page, 6);
  }
  await step(page, 24);
  state = await getState(page);
  expect(state.progress?.done).toContain(1025);
  expect(state.progress?.ghosts).toHaveLength(0);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test('Guide 1c AC5.1: the tracked animal hunt points at a camp, also beyond the zoom', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openLab(page, 'story2-e');
  await track(page, 1023);
  const radar = (await getState(page)).radar;
  expect(radar?.layers.find((l) => l.key === 'target')?.state).toBe('forced');
  const aimed =
    radar?.entries.some((e) => e.kind === 'target') ||
    radar?.beyond.some((b) => b.kind === 'target');
  expect(aimed).toBe(true);
});

test('Guide 1c AC6.1: the Far Light flag shows while its own task is tracked', async ({ page }) => {
  test.setTimeout(180_000);
  await openLab(page, 'story2-f');
  const marks = async (): Promise<number> => {
    await page.keyboard.press('KeyM');
    await expect.poll(async () => (await getState(page)).ui.tab).toBe('map');
    await page.evaluate(() => window.__mc.setMapZoom(2));
    await step(page, 24);
    await whenIdle(page);
    const map = (await getState(page)).map;
    await page.keyboard.press('KeyE');
    return map?.symbols.filter((s) => s.layer === 'marks').length ?? 0;
  };
  // The Cragkeeper hunt comes first in the chapter: its place is no flag.
  expect((await getState(page)).progress?.tracked?.id).toBe(1029);
  expect(await marks()).toBe(0);
  // The kindling task is tracked: the flag shows. (The pack's hunt shows its camp target instead.)
  await track(page, 1033);
  expect(await marks()).toBe(1);
  await track(page, 1030);
  expect(await marks()).toBe(0);
});

test('Guide 1c AC4.1: the quest book shows a description for the tasks of the open chapter', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openLab(page, 'story2-a');
  expect((await getState(page)).progress?.chapter).toBe(1000);
  await page.keyboard.press('KeyE');
  await page.locator('.inventory-tab[data-tab="tasks"]').click();
  await expect.poll(async () => (await getState(page)).ui.tab).toBe('tasks');
  const rows = page.locator('.tasks-rows .task-row');
  const count = await rows.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    await rows.nth(i).click();
    await expect(page.locator('.tasks-detail-about')).not.toHaveText('');
  }
});

test('Guide 1c AC7.1: the last task opens the ending; the old notice is gone', async ({ page }) => {
  test.setTimeout(180_000);
  await openLab(page, 'story2-end');
  expect((await getState(page)).progress?.chapter).toBe(1005);
  const start = cellOf('hold.start');
  await setPlayer(page, { x: start.x + 0.5, y: start.y, z: start.z + 0.5 });
  await step(page, 40);
  await whenIdle(page);
  await expect.poll(async () => (await getState(page)).ui.screen).toBe('guide');
  const state = await getState(page);
  expect(state.ui.guide?.text).toContain('Every Light of Wenmoor burns again');
  expect(state.progress?.notice ?? '').not.toContain('The ledger has a new page');
  expect(state.progress?.chapter).toBeNull();
});
