// Storage 1b: the Pi goes away while a world is open. The world stays in memory, the problem is
// shown, closing is refused, the browser warns before the page closes, and nothing is lost.
import { test, expect } from './fixtures';
import {
  backToWorlds,
  createWorld,
  getBlock,
  getState,
  openMenu,
  pauseWithMouse,
  untilPlaying,
} from './game';
import { BRICKS, mark, piQuery, piSite, saveNow } from './piSite';

test.describe.configure({ timeout: 180_000 });
// Chromium logs every aborted request: that is the outage this spec makes on purpose.
test.use({ allowConsole: [/net::ERR_FAILED/] });

const UNREACHABLE = 'Pi not reachable – not saved yet. Retrying…';

test('Storage 1b AC-B9: an outage is shown, closing is refused, the page warns, and recovery loses nothing', async ({
  page,
}, info) => {
  const site = piSite(info);
  // A second page of the same browser, with its own world, opened while the Pi is there.
  const other = await page.context().newPage();
  await openMenu(other, piQuery(site));
  await createWorld(other, { name: 'Other' });
  await saveNow(other);

  await openMenu(page, piQuery(site));
  await createWorld(page, { name: 'Outage' });
  await saveNow(page);
  expect((await getState(page)).save.problem).toBeNull();

  await page.context().route('**/api/storage/**', (route) => route.abort());
  const cell = await mark(page);
  await saveNow(page);
  const state = await getState(page);
  expect(state.save.problem).toBe(UNREACHABLE);
  expect(state.save.lastError).not.toBeNull();
  await expect(page.locator('.save-warning')).toBeVisible();
  await expect(page.locator('.save-warning')).toHaveText(UNREACHABLE);

  // The pause menu shows it, and "Save and back to worlds" does not close the world.
  await pauseWithMouse(page);
  await expect(page.locator('.save-state')).toHaveText(UNREACHABLE);
  await page.locator('.back-button').click();
  await expect(page.locator('.pause-hint')).toHaveText(UNREACHABLE);
  await expect(page.locator('.pause-screen:not(.hidden)')).toBeVisible();
  expect((await getState(page)).world?.name).toBe('Outage');

  // A second page in the same state: closing it raises the browser's warning.
  await mark(other);
  await saveNow(other);
  expect((await getState(other)).save.problem).toBe(UNREACHABLE);
  const dialogs: string[] = [];
  other.on('dialog', (dialog) => {
    dialogs.push(dialog.type());
    void dialog.dismiss();
  });
  await other.close({ runBeforeUnload: true });
  // `close` returns before the browser asks; wait for the question.
  await expect.poll(() => dialogs).toEqual(['beforeunload']);

  // The Pi is back: one more write saves everything and the problem is gone.
  await page.context().unroute('**/api/storage/**');
  await saveNow(page);
  const recovered = await getState(page);
  expect(recovered.save.problem).toBeNull();
  expect(recovered.save.lastError).toBeNull();
  await backToWorlds(page);
  await openMenu(page, piQuery(site));
  await page.locator('.world-row', { hasText: 'Outage' }).click();
  await page.locator('.world-play-button').click();
  await untilPlaying(page);
  expect(await getBlock(page, cell.x, cell.y, cell.z)).toBe(BRICKS);
});
