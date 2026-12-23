// Guide 1a: the quest book (the Tasks tab): details, hints, chapter pages and the ending, on
// the neutral test story `kit-guide`; and that the Adventure shows none of it.
import type { Page } from '@playwright/test';
import { layoutOf } from '../src/story/baseLayout';
import { KIT_GUIDE } from '../src/story/testStories';
import { english } from '../src/text/text';
import { expect, test } from './fixtures';
import { getState, openGame, setPlayer, step, submit, surfaceY, whenIdle } from './game';

const TASKS = KIT_GUIDE.book.tasks;
const W6 = (() => {
  const m = layoutOf(KIT_GUIDE).markers.get('pad.w6');
  if (!m) throw new Error('pad.w6');
  return { x: m.from[0], y: m.from[1], z: m.from[2] };
})();

async function openTasks(page: Page): Promise<void> {
  if ((await getState(page)).ui.screen !== 'inventory') await page.keyboard.press('KeyE');
  await page.locator('.inventory-tab[data-tab="tasks"]').click();
  await expect.poll(async () => (await getState(page)).ui.tab).toBe('tasks');
}

async function openLab(page: Page, extra = ''): Promise<void> {
  await page.goto(`/?test=1&lab=guide-quest${extra}`);
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
    timeout: 60_000,
  });
}

test('Guide 1a AC4.1: a row selects its task; the detail shows title and description; rows do not move', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openLab(page);
  // Chapter one: the meadow is done, the wall is open and tracked.
  await openTasks(page);
  const rows = page.locator('.tasks-rows .task-row');
  await expect(rows).toHaveCount(2);
  // Guide 1b: a build task's title carries its count.
  await expect(page.locator('.tasks-detail-title')).toHaveText(
    /^Test task: build the wall · Planks 5 \/ 6$/,
  );
  const boxes = await rows.evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().top));
  // A done row only selects: its detail shows, the tracked task stays.
  await rows.nth(0).click();
  await expect(page.locator('.tasks-detail-title')).toHaveText(english(TASKS[0].label));
  await expect(page.locator('.tasks-detail-about')).toHaveText(TASKS[0].about?.en ?? '');
  await expect(page.locator('.task-row.tracked')).toContainText(english(TASKS[1].label));
  expect(
    await rows.evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().top)),
  ).toEqual(boxes);
  // Chapter two has two open rows: choosing the second tracks it and shows its detail.
  await page.keyboard.press('KeyE');
  expect(await submit(page, { kind: 'place', ...W6, slot: 0 })).toBe(true);
  await step(page, 2);
  await page.keyboard.press('Escape'); // the chapter panel
  await openTasks(page);
  await expect(page.locator('.task-row.tracked')).toContainText(english(TASKS[2].label));
  await page.locator('.tasks-rows .task-row').nth(1).click();
  await expect(page.locator('.task-row.tracked')).toContainText(english(TASKS[3].label));
  await expect(page.locator('.tasks-detail-about')).toHaveText(TASKS[3].about?.en ?? '');
});

test('Guide 1a AC4.2: the hint button opens levels 1, 2, 3 in order, then disappears; a reload keeps them', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openGame(page, { story: 'kit-guide', save: true, world: 'GuideHints' });
  await page.keyboard.press('Escape'); // the first page
  await openTasks(page);
  const button = page.locator('.tasks-hint-button');
  const hints = (TASKS[0].hints ?? []).map(english);
  await expect(button).toHaveText('Hint (1 of 3)');
  await button.click();
  await expect(page.locator('.tasks-hint')).toHaveText([`1. ${hints[0]}`]);
  await expect(button).toHaveText('Hint (2 of 3)');
  await button.click();
  await expect(button).toHaveText('Hint (3 of 3)');
  await button.click();
  await expect(page.locator('.tasks-hint')).toHaveText(hints.map((h, i) => `${i + 1}. ${h}`));
  await expect(button).toHaveCount(0);
  expect((await getState(page)).flags).toEqual(
    expect.arrayContaining(['guide.hint.1000.1', 'guide.hint.1000.2', 'guide.hint.1000.3']),
  );
  await page.evaluate(() => window.__mc.save());
  await page.evaluate(() => window.__mc.openWorld('GuideHints', 1337, 'gathering'));
  await whenIdle(page);
  await openTasks(page);
  await expect(page.locator('.tasks-hint')).toHaveCount(3);
  await expect(page.locator('.tasks-hint-button')).toHaveCount(0);
});

test('Guide 1a AC2.4: the complete book opens its ending; the Ending line opens it again', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openLab(page, '&animals=on&health=on');
  // The first three tasks are done; the hunt is left.
  await page.evaluate(() => window.__mc.setProgress({ done: [1000, 1001, 1002] }));
  await step(page, 2);
  const x = 12;
  const z = 12;
  const y = (await surfaceY(page, x, z + 8)) + 1;
  await setPlayer(page, { x: x + 0.5, y, z: z + 8.5, mode: 'walk' });
  await whenIdle(page);
  const camp = await page.evaluate(([cx, cz]) => window.__mc.spawnCamp(1, cx, cz, 1), [x, z]);
  await step(page, 6);
  // Four hand hits kill a Tufthop (`hunting.spec.ts`); it moves, so aim anew each time.
  for (let hit = 0; hit < 12 && (await getState(page)).ui.screen !== 'guide'; hit++) {
    const row = (await page.evaluate(() => window.__mc.creatures())).find((c) => c.camp === camp);
    if (!row) break;
    await setPlayer(page, { x: row.x, y: row.y, z: row.z + 2, mode: 'walk' });
    await step(page, 0);
    if (await page.evaluate((id) => window.__mc.aimAt(id), row.id)) {
      await page.evaluate(() => window.__mc.hit());
    }
    await step(page, 30);
  }
  await expect.poll(async () => (await getState(page)).ui.screen).toBe('guide');
  const guide = (await getState(page)).ui.guide;
  expect(guide?.title).toBe(english(KIT_GUIDE.name));
  expect(guide?.text).toBe(KIT_GUIDE.book.ending?.en);
  await page.keyboard.press('Escape');
  await openTasks(page);
  await page.locator('.tasks-ending').click();
  expect((await getState(page)).ui.guide?.text).toBe(KIT_GUIDE.book.ending?.en);
});

test('Guide 1a AC4.5: the Adventure has no hint button, no panel and no chapter page buttons', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openGame(page, { mode: 'gathering', progress: 'fresh' });
  await openTasks(page);
  await expect(page.locator('.tasks-tab .tasks-hint-button')).toHaveCount(0);
  await expect(page.locator('.tasks-tab .tasks-detail:visible')).toHaveCount(0);
  await expect(page.locator('.tasks-tab .tasks-page:visible')).toHaveCount(0);
  await expect(page.locator('.guide-screen:not(.hidden)')).toHaveCount(0);
  expect((await getState(page)).ui.guide).toBeUndefined();
});
