// Story 3 A5 AC5.8, B10 AC10.7: a finished world of the first half, saved by the build of version 1, in the build with the whole story.
import type { Page } from '@playwright/test';
import { CHAPTER_2 } from '../src/story/story3/half2/book';
import { STORY_3 } from '../src/story/story3/story3';
import type { StoredWorld } from '../src/testing/oldWorlds';
import saved from '../src/testing/saved/finished.json' with { type: 'json' };
import { expect, test } from './fixtures';
import {
  backToWorlds,
  getState,
  openMenu,
  pauseWithMouse,
  untilFrames,
  untilPlaying,
} from './game';

// A real page under slow software rendering opens the world twice.
test.describe.configure({ timeout: 180_000 });

const chapter = STORY_3.book.chapters.find((c) => c.id === CHAPTER_2.iron);

/** Puts a world into IndexedDB as an older build left it there. */
function putWorld(page: Page, world: StoredWorld): Promise<void> {
  return page.evaluate(
    ({ meta, chunks }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('markuscraft');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(['worlds', 'chunks'], 'readwrite');
          tx.objectStore('worlds').put(meta);
          for (const chunk of chunks) tx.objectStore('chunks').put(chunk);
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    world,
  );
}

/** The version of its story that the stored world has. */
function storedVersion(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open('markuscraft');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const get = open.result.transaction('worlds').objectStore('worlds').getAll();
          get.onsuccess = () => {
            open.result.close();
            resolve((get.result as { story: { version: number } }[])[0].story.version);
          };
        };
      }),
  );
}

async function play(page: Page): Promise<void> {
  const row = page.locator('.world-row').filter({ hasText: 'Old finished' });
  await expect(row).toHaveCount(1);
  await expect(row.locator('.world-row-problem')).toHaveCount(0);
  await row.click();
  await page.locator('.world-list-view .play-button').click();
}

test('Story 3 AC5.8, AC10.7: the finished world is in the list, opens, and chapter 8 is there', async ({
  page,
}) => {
  await openMenu(page);
  await putWorld(page, saved as unknown as StoredWorld);
  await page.reload();
  await page.locator('.world-menu[data-ready]').waitFor();

  // Left again before its first step (the browser did not capture the mouse): the news is kept.
  await page.evaluate(() => {
    const real = Element.prototype.requestPointerLock;
    window.addEventListener('mouse-again', () => {
      Element.prototype.requestPointerLock = real;
    });
    Element.prototype.requestPointerLock = () => Promise.reject(new Error('not now'));
  });
  await play(page);
  await expect(page.locator('.back-button')).toBeVisible();
  await backToWorlds(page);
  expect(await storedVersion(page)).toBe(1);
  await page.evaluate(() => window.dispatchEvent(new Event('mouse-again')));
  await play(page);

  // The new chapter's page opens by itself, not the ending the player has read.
  await expect(page.locator('.guide-panel')).toBeVisible({ timeout: 60_000 });
  const guide = (await getState(page)).ui.guide;
  expect(guide?.title).toBe(chapter?.title.en);
  await page.locator('.guide-close').click();
  await untilPlaying(page);
  const state = await getState(page);
  expect(state.story).toMatchObject({ id: 'story-3', version: STORY_3.version });
  expect(state.health).toBe(28);
  expect(state.inventory.slots).toEqual(saved.meta.player.slots);
  expect(state.flags).toEqual(expect.arrayContaining(saved.meta.flags));

  // Saved and opened again: the page has been read.
  await pauseWithMouse(page);
  await backToWorlds(page);
  expect(await storedVersion(page)).toBe(STORY_3.version);
  await play(page);
  await untilPlaying(page);
  await untilFrames(page, 20);
  await expect(page.locator('.guide-panel')).toBeHidden();
  expect((await getState(page)).ui.guide ?? null).toBeNull();
});
