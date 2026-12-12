// Shared progress in an Adventure room (Phase 8 part A2): a guest finishes a task with real
// input; both players see the notice with the guest's name, the Tasks tab and their XP.
import type { Page } from '@playwright/test';
import {
  expect,
  hostRoom,
  joinRoom,
  netOf,
  openTestPlayer,
  roomWith,
  settleRoom,
  stepRoom,
  test,
  tickRoom,
  untilNet,
} from './multiplayer';

test.setTimeout(180_000);

const STONE = 3;
const LOG = 5;
const PLATFORM_Y = 110;
const LOG_TASK = 1;
/** "Mine 32 logs": its goal and XP (`src/progress/tables.ts`). */
const LOG_GOAL = 32;
const LOG_XP = 10;

function state(page: Page) {
  return page.evaluate(() => window.__mc.getState());
}

async function setPose(
  page: Page,
  pose: { x: number; y: number; z: number; yaw: number; pitch: number },
): Promise<void> {
  await page.evaluate(async (p) => {
    window.__mc.setPlayer(p);
    await window.__mc.whenIdle();
  }, pose);
}

async function openTasks(page: Page): Promise<void> {
  if (!(await state(page)).ui.screen.startsWith('inventory')) await page.keyboard.press('KeyE');
  await page.locator('.inventory-tab[data-tab="tasks"]').click();
  await expect.poll(async () => (await state(page)).ui.tab).toBe('tasks');
}

test('Phase 8 AC8.4: a guest mines the last log of "Mine 32 logs"; both see the notice, the Tasks tab and their XP rise', async ({
  players,
}) => {
  const host = await openTestPlayer(players, {
    query: { mode: 'gathering', progress: 'fresh' },
  });
  const guest = await openTestPlayer(players, { query: { name: 'Anna' } });
  // One log short of the goal; nobody has XP yet.
  await host.page.evaluate(
    ([task, count]) => window.__mc.setProgress({ counts: [{ task, count }] }),
    [LOG_TASK, LOG_GOAL - 1],
  );
  const code = await hostRoom(host.page);
  await joinRoom(guest.page, code);
  // Test 1c2: one room time; the host measures the guest's break on it.
  const room = roomWith(guest.page);
  const name = (await netOf(guest.page)).players.find((p) => p.self)?.name;
  expect(name).toBe('Anna');
  // The guest's own page knows the room's book from the welcome: no `progress=all` for it.
  const before = await state(guest.page);
  expect(before.mode).toBe('gathering');
  expect(before.progress).toMatchObject({ level: 1, xp: 0, chapter: 1 });
  expect(before.progress?.tasks[0]).toMatchObject({ id: LOG_TASK, count: LOG_GOAL - 1 });
  expect((await state(host.page)).progress?.xp).toBe(0);

  // Both look at the Tasks tab while it happens.
  await openTasks(host.page);
  await openTasks(guest.page);
  for (const page of [host.page, guest.page]) {
    await expect(page.locator('.tasks-tab .tasks-xp-text')).toHaveText('0 / 50 XP');
    // Polish 2: the row the tracker shows (the first open task) is marked "Tracked".
    await expect(page.locator('.tasks-tab .task-row').first()).toContainText(
      `Mine 32 logsTracked${LOG_GOAL - 1} / ${LOG_GOAL}`,
    );
  }

  // A stone platform high up with a log in front of the guest; the host stands aside.
  const { player } = await state(host.page);
  const px = Math.floor(player.x);
  const pz = Math.floor(player.z);
  await host.page.evaluate(
    ([x0, y, z0, stone, log]) => {
      for (let z = z0 - 4; z <= z0 + 2; z++) {
        for (let x = x0 - 3; x <= x0 + 3; x++) window.__mc.setBlock(x, y, z, stone);
      }
      window.__mc.setBlock(x0, y + 2, z0 - 1, log);
    },
    [px, PLATFORM_Y, pz, STONE, LOG],
  );
  await settleRoom(room);
  expect(
    await guest.page.evaluate(
      ([x, y, z]) => window.__mc.getBlock(x, y, z),
      [px, PLATFORM_Y + 2, pz - 1],
    ),
  ).toBe(LOG);
  await setPose(host.page, { x: px + 2.5, y: PLATFORM_Y + 1, z: pz + 0.5, yaw: 0, pitch: 0 });
  await setPose(guest.page, { x: px + 0.5, y: PLATFORM_Y + 1, z: pz + 0.5, yaw: 0, pitch: 0 });
  // The poses go out with a slice of room time (the host checks the guest's reach with it).
  await tickRoom(room, 6);

  // Real input on the guest: close the inventory, hold the button for the 2 s of a log by
  // hand on the room time (the host measures on it), open the Tasks tab again.
  await guest.page.keyboard.press('KeyE');
  await expect.poll(async () => (await state(guest.page)).ui.screen).toBe('play');
  await guest.page.mouse.move(480, 270);
  await guest.page.mouse.down();
  await stepRoom(room, 150);
  await guest.page.mouse.up();
  await settleRoom(room);
  expect((await state(host.page)).progress?.done).toContain(LOG_TASK);

  const line = `Task done: Mine 32 logs (Anna) · +${LOG_XP} XP`;
  for (const page of [host.page, guest.page]) {
    await expect.poll(async () => (await state(page)).progress?.notice).toBe(line);
    await expect(page.locator('.progress-notice')).toHaveText(line);
    await expect.poll(async () => (await state(page)).progress?.xp).toBe(LOG_XP);
    expect((await state(page)).progress?.tasks[0]).toMatchObject({ id: LOG_TASK, done: true });
  }
  // The host's tab stayed open and updated; the guest's is opened again.
  await openTasks(guest.page);
  for (const page of [host.page, guest.page]) {
    await expect(page.locator('.tasks-tab .tasks-xp-text')).toHaveText(`${LOG_XP} / 50 XP`);
    await expect(page.locator('.tasks-tab .task-row').first().locator('.task-status')).toHaveText(
      '✓',
    );
  }
  // The guest's XP lives in the host's record of it; the room's book is the same on both.
  expect((await state(guest.page)).progress?.done).toEqual([LOG_TASK]);
  await untilNet(host.page, (n) => n.players.length === 2);
  expect(await host.page.evaluate(() => window.__mc.verifyLight())).toBe(0);
  expect(await guest.page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test("Polish 2 AC3.6: in a room the guest's tracker follows the shared book and its own choice; the room notices sit below the tracker", async ({
  players,
}) => {
  const host = await openTestPlayer(players, {
    query: { mode: 'gathering', progress: 'fresh' },
  });
  const guest = await openTestPlayer(players, { query: { name: 'Anna' } });
  const code = await hostRoom(host.page);
  await joinRoom(guest.page, code);
  const room = roomWith(guest.page);

  // Each player's own choice: the guest tracks "Make 64 planks", the host stays automatic.
  await guest.page.evaluate(() => window.__mc.submit({ kind: 'track', task: 2 }));
  await expect
    .poll(async () => (await state(guest.page)).progress?.tracked)
    .toEqual({ id: 2, text: 'Make 64 planks  0 / 64' });
  expect((await state(host.page)).progress?.tracked).toEqual({
    id: 1,
    text: 'Mine 32 logs  0 / 32',
  });
  // The host crafts planks: the guest's tracker follows the shared book.
  await host.page.evaluate(() => {
    window.__mc.give(5, 1);
    window.__mc.submit({ kind: 'craft', recipe: 1 });
  });
  await expect
    .poll(async () => (await state(guest.page)).progress?.tracked?.text)
    .toBe('Make 64 planks  4 / 64');
  await expect(guest.page.locator('.task-tracker')).toHaveText('Make 64 planks  4 / 64');
  expect((await state(host.page)).progress?.tracked?.text).toBe('Mine 32 logs  0 / 32');
  // The host keeps the guest's choice in its record of the guest.
  expect((await state(guest.page)).progress?.track).toBe(2);

  // The host's notice "Anna left" lies below its tracker, in one column. (Notices last 5 s
  // of wall-clock time; the test-mode HUD shows them after the next step.)
  await guest.page.evaluate(() => window.__mc.net.leave());
  await untilNet(host.page, (n) => n.notices.some((t) => t.includes('left')));
  await stepRoom(room, 1);
  const notice = host.page.locator('.net-notice', { hasText: 'left' });
  await expect(notice).toBeVisible();
  // Both boxes in one read: the notice lasts 5 s of wall-clock time.
  const boxes = await host.page.evaluate(() => {
    const box = (el: Element | null | undefined) => {
      const r = el?.getBoundingClientRect();
      return r ? { x: r.x, y: r.y, height: r.height } : null;
    };
    const left = [...document.querySelectorAll('.net-notice')].find((n) =>
      n.textContent?.includes('left'),
    );
    return { tracker: box(document.querySelector('.task-tracker')), notice: box(left) };
  });
  const { tracker: trackerBox, notice: noticeBox } = boxes;
  expect(trackerBox && noticeBox, JSON.stringify(boxes)).toBeTruthy();
  if (trackerBox && noticeBox) {
    expect(noticeBox.y).toBeGreaterThanOrEqual(trackerBox.y + trackerBox.height);
    expect(noticeBox.x).toBe(trackerBox.x);
  }
});
