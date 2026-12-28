// Kit 1a: story worlds in the shell (the menu entry, the list line, flags kept by the
// store, versions and restart, rooms since Story rooms b) and the story's flag tasks on screen.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { netQuery } from './multiplayer';
import {
  backToWorlds,
  getState,
  openGame,
  pauseWithMouse,
  setPlayer,
  step,
  untilPlaying,
} from './game';

// Worlds are created and opened several times per test under slow software rendering.
test.describe.configure({ timeout: 180_000 });

const SETTINGS_KEY = 'markuscraft.settings.v1';
/** Render distance 2 and "Developer tools" on: the menu offers "New story world". */
const DEV_SETTINGS = { renderDistance: 2, mouseSensitivity: 1, fov: 75, devTools: true };
/** A standing point inside `kit-flags`' area A (x 6–9, z −2–2, from y 50). */
const IN_AREA_A = { x: 7.5, y: 54, z: 0.5 };

async function openDevMenu(page: Page, query = ''): Promise<void> {
  await page.addInitScript(
    ([key, value]) => {
      try {
        if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, value);
      } catch {
        // A page without storage needs nothing.
      }
    },
    [SETTINGS_KEY, JSON.stringify(DEV_SETTINGS)],
  );
  await page.goto(`/${query}`);
  await page.locator('.world-menu[data-ready]').waitFor();
}

/** "New story world" → the story's button; waits until it is played. */
async function createStoryWorld(page: Page, storyId: string): Promise<void> {
  await page.locator('.world-story-button:visible').click();
  await page.locator(`.world-story-choice[data-story="${storyId}"]`).click();
  await untilPlaying(page);
}

/** Raw world records in IndexedDB, read by a second connection. */
function storedWorlds(page: Page): Promise<Record<string, unknown>[]> {
  return page.evaluate(
    () =>
      new Promise<Record<string, unknown>[]>((resolve, reject) => {
        const open = indexedDB.open('markuscraft');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const all = open.result.transaction('worlds').objectStore('worlds').getAll();
          all.onsuccess = () => {
            open.result.close();
            resolve(all.result as Record<string, unknown>[]);
          };
        };
      }),
  );
}

/** Writes raw world records into IndexedDB. */
function putWorlds(page: Page, records: Record<string, unknown>[]): Promise<void> {
  return page.evaluate(
    (list) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('markuscraft');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('worlds', 'readwrite');
          for (const record of list) tx.objectStore('worlds').put(record);
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    records,
  );
}

test('AC1.9, Story rooms AC2.2: "New story world", a flag kept by the store, the list line, a room', async ({
  page,
}) => {
  // The local signaling server: the story world is opened to others from its pause menu.
  await openDevMenu(page, netQuery());
  // No world is stored: the form carries the button, next to "Test lab".
  await expect(page.locator('.world-story-button:visible')).toHaveText('New story world');
  await page.locator('.world-story-button:visible').click();
  await expect(page.locator('.world-story-choice')).toHaveText([
    'Test story: flags',
    'Test story: versions',
    'Test story: zones',
    'Test story: templates',
    'Test story: signs',
    'Test story: all tools',
    'Test story: extras',
    // Story 2a: the progress story.
    'Test story: progress',
    // Guide 1a: the guidance story.
    'Test story: guidance',
    // Guide 1b: the sites story.
    'Test story: sites',
    'Test story: plates',
    // Trial 1c: the body rules' story.
    'Test story: body rules',
    // Trial 1d: the Murklings' story.
    'Test story: dark hall',
    'Test story: room',
    'Test story: home',
    'Test story: tools',
    'Test story: a lock',
    'Test story: a night door',
    'Test story: fires',
    // Story 1b: the developer list shows every story, the listed chapter too.
    'Beacon of Hollin Vale',
    // Story 2b: the second story, unlisted (the public view is unchanged).
    'The Lights of Wenmoor',
    'The Old Works (trial)',
    // Story 3 H7: the full third story, listed since H13.
    'The Second Hand',
    // Story 3, second half, B0: the whole story while it is built, off the list.
    'The Second Hand (test)',
  ]);
  await page.locator('.world-story-choice[data-story="kit-flags"]').click();
  await untilPlaying(page);
  let s = await getState(page);
  expect(s.story).toEqual({ id: 'kit-flags', name: 'Test story: flags', version: 1 });
  expect(s.flags).toEqual([]);
  expect(s.mode).toBe('gathering');
  expect(s.world?.name).toBe('Test story: flags');

  // Walking into area A sets its flag (the loop runs: no test mode).
  await setPlayer(page, IN_AREA_A);
  await page.waitForFunction(() => window.__mc.getState().flags.includes('a.entered'));

  // Story rooms AC2.2 (Kit 1 AC1.11 turned round): the pause menu offers "Playing together",
  // and "Open to others" opens a room of the story world.
  await pauseWithMouse(page);
  await expect(page.locator('.pause-screen')).toBeVisible();
  await expect(page.locator('.room-panel')).toBeVisible();
  await page.locator('.room-open-button').click();
  await expect(page.locator('.room-code')).toHaveText(/^[A-Z2-9]{6}$/, { timeout: 15_000 });
  expect((await getState(page)).net.role).toBe('host');
  expect((await getState(page)).flags).toContain('a.entered');
  await backToWorlds(page);
  const row = page.locator('.world-row').first();
  await expect(row.locator('.world-row-mode')).toHaveText('Story · Test story: flags');

  // The flag is in the store and comes back after a reload.
  await page.reload();
  await page.locator('.world-menu[data-ready]').waitFor();
  await expect(page.locator('.world-row .world-row-mode')).toHaveText('Story · Test story: flags');
  await page.locator('.world-list-view .play-button').click();
  await untilPlaying(page);
  s = await getState(page);
  expect(s.flags).toContain('a.entered');
  expect(s.progress?.done).toContain(1000);
});

test('AC1.10: an updated story opens with a notice; below resetBelow it restarts', async ({
  page,
}) => {
  await openDevMenu(page);
  await createStoryWorld(page, 'kit-versions');
  expect((await getState(page)).story?.version).toBe(3);
  await pauseWithMouse(page);
  await backToWorlds(page);

  // The same world as saved by versions 2 and 1 of the story.
  const [made] = await storedWorlds(page);
  const story = made.story as Record<string, unknown>;
  await putWorlds(page, [
    { ...made, id: 'story-v2', name: 'Version two', story: { ...story, version: 2 } },
    { ...made, id: 'story-v1', name: 'Version one', story: { ...story, version: 1 } },
  ]);
  await page.reload();
  await page.locator('.world-menu[data-ready]').waitFor();
  const two = page.locator('.world-row').filter({ hasText: 'Version two' });
  const one = page.locator('.world-row').filter({ hasText: 'Version one' });
  await expect(two.locator('.world-row-mode')).toHaveText('Story · Test story: versions');
  await expect(two.locator('.world-row-problem')).toHaveCount(0);
  await expect(one.locator('.world-row-problem')).toHaveText('Story updated – restart needed');

  // Version 2 opens, with the notice, and is version 3 from now on.
  await two.click();
  await expect(page.locator('.world-list-view .play-button')).toHaveText(/to play$/);
  await page.locator('.world-list-view .play-button').click();
  await untilPlaying(page);
  await page.waitForFunction(
    () => window.__mc.getState().progress?.notice === 'This story was updated',
  );
  expect((await getState(page)).story?.version).toBe(3);
  await pauseWithMouse(page);
  await backToWorlds(page);

  // Version 1 offers "Restart" instead of playing; it asks first.
  await one.click();
  await expect(page.locator('.world-list-view .play-button')).toHaveText('Restart');
  await page.locator('.world-list-view .play-button').click();
  await expect(page.locator('.world-restart')).toBeVisible();
  await page.locator('.world-restart-keep').click();
  await expect(page.locator('.world-list-view')).toBeVisible();
  await page.locator('.world-list-view .play-button').click();
  await page.locator('.world-restart-confirm').click();
  await untilPlaying(page);
  const s = await getState(page);
  expect(s.world?.name).toBe('Version one');
  expect(s.story?.version).toBe(3);
  expect(s.progress?.notice).not.toBe('This story was updated');
  await pauseWithMouse(page);
  await backToWorlds(page);
  const stored = await storedWorlds(page);
  expect(stored.map((w) => w.id)).not.toContain('story-v1');
  const versions = stored.map((w) => [w.name, (w.story as { version: number }).version]);
  expect(versions).toContainEqual(['Version one', 3]);
  expect(versions).toContainEqual(['Version two', 3]);
});

test('AC1.7, AC1.9: a flag task on the tracker and in the Tasks tab; flags kept with save=1', async ({
  page,
}) => {
  await openGame(page, { story: 'kit-flags', save: true, world: 'Story test' });
  let s = await getState(page);
  expect(s.progress?.chapter).toBe(1000);
  expect(s.progress?.tracked?.text).toBe('Test task: enter area A  –');
  await expect(page.locator('.task-tracker .tracker-count')).toHaveText('–');

  await setPlayer(page, IN_AREA_A);
  await step(page, 1);
  s = await getState(page);
  expect(s.flags).toEqual(['a.entered']);
  expect(s.progress?.done).toEqual([1000]);
  expect(s.progress?.notice).toBe('Task done: Test task: enter area A · +10 XP');
  expect(s.progress?.tracked?.text).toBe('Test task: get a log  –');

  // The Tasks tab shows the flag tasks with "✓" and "–".
  await page.keyboard.press('KeyE');
  await page.locator('.inventory-tab[data-tab="tasks"]').click();
  await expect(page.locator('.task-row').first()).toContainText('Test task: enter area A');
  await expect(page.locator('.task-row').first()).toContainText('✓');
  await expect(page.locator('.task-row').nth(1)).toContainText('–');
  await page.keyboard.press('KeyE');

  // The flag and the task survive a reload of the stored world.
  await page.evaluate(() => window.__mc.save());
  await page.reload();
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
    timeout: 60_000,
  });
  s = await getState(page);
  expect(s.flags).toEqual(['a.entered']);
  expect(s.progress?.done).toEqual([1000]);
});

/** Opens a lab scenario in test mode and waits until it is ready. */
async function openLab(page: Page, id: string): Promise<void> {
  await page.goto(`/?test=1&lab=${id}`);
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
    timeout: 60_000,
  });
}

test('AC1.13: the lab scenario flags: walking into the marked area sets the flag, the task is done', async ({
  page,
}) => {
  await openLab(page, 'flags');
  let s = await getState(page);
  expect(s.lab).toEqual({ id: 'flags', name: 'Story flags' });
  expect(s.story?.id).toBe('kit-flags');
  expect(s.flags).toEqual([]);
  expect(s.progress?.tracked?.text).toBe('Test task: enter area A  –');
  // Walk east into area A (the start faces it); the ground rises one block on the way.
  await page.keyboard.down('KeyW');
  await page.keyboard.down('Space');
  for (let i = 0; i < 40 && !(await getState(page)).flags.includes('a.entered'); i++) {
    await step(page, 15);
  }
  await page.keyboard.up('Space');
  await page.keyboard.up('KeyW');
  s = await getState(page);
  expect(s.flags).toContain('a.entered');
  expect(s.progress?.done).toContain(1000);
  expect(s.progress?.notice).toBe('Task done: Test task: enter area A · +10 XP');
});

test('AC1.12: the dev tools "Story" section sets and clears flags; trigger lines show their state', async ({
  page,
}) => {
  await openLab(page, 'flags');
  await page.evaluate(() => window.__mc.devTools(true));
  const section = page.locator('.dev-story');
  await expect(section).toBeVisible();
  await expect(section.locator('.dev-flag')).toHaveText([
    'a.entered: clear',
    'b.done: clear',
    'evening.seen: clear',
    'has.log: clear',
    'once.got-log: clear',
  ]);
  const enter = section.locator('.dev-story-trigger[data-trigger="enter-a"]');
  await expect(enter).toHaveText('enter-a: does not hold · never fired');

  // Set and clear by button: the flag door.
  await section.locator('.dev-flag[data-flag="has.log"]').click();
  await expect(section.locator('.dev-flag[data-flag="has.log"]')).toHaveText('has.log: set');
  expect((await getState(page)).flags).toEqual(['has.log']);
  // The book follows the door: task 1001 ("get a log") reads has.log.
  expect((await getState(page)).progress?.done).toContain(1001);
  await section.locator('.dev-flag[data-flag="has.log"]').click();
  await expect(section.locator('.dev-flag[data-flag="has.log"]')).toHaveText('has.log: clear');
  expect((await getState(page)).flags).toEqual([]);

  // A trigger line follows the game while the panel is open.
  await setPlayer(page, IN_AREA_A);
  await step(page, 1);
  await expect(enter).toHaveText(/^enter-a: holds · fired at step \d+$/);
  await expect(section.locator('.dev-flag[data-flag="a.entered"]')).toHaveText('a.entered: set');
});
