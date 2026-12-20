// Storage 1b: a world on the Pi is open on one device at a time (the lock).
import { test, expect } from './fixtures';
import {
  backToWorlds,
  createWorld,
  getState,
  openMenu,
  pauseWithMouse,
  untilPlaying,
} from './game';
import { piQuery, piSite, saveNow } from './piSite';

test.describe.configure({ timeout: 180_000 });

const ELSEWHERE =
  'This world is open on another device. Try again in a minute or two if it was closed there.';

test('Storage 1b AC-B8: a second device cannot open the world until the first has left it', async ({
  browser,
}, info) => {
  const site = piSite(info);
  const first = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const second = await browser.newContext({ viewport: { width: 960, height: 540 } });
  try {
    const one = await first.newPage();
    const two = await second.newPage();
    const problems: string[] = [];
    for (const page of [one, two]) {
      page.on('console', (msg) => {
        if (msg.type() === 'error' || msg.type() === 'warning') {
          if (!/GPU stall due to ReadPixels/.test(msg.text())) problems.push(msg.text());
        }
      });
    }
    await openMenu(one, piQuery(site));
    await createWorld(one, { name: 'Shared' });
    await saveNow(one);

    // The second device (its own browser profile, so its own holder) sees the world but cannot open it.
    await openMenu(two, piQuery(site));
    await two.locator('.world-row', { hasText: 'Shared' }).click();
    await two.locator('.world-play-button').click();
    await expect(two.locator('.world-message')).toHaveText(ELSEWHERE);
    expect((await getState(two)).world).toBeNull();

    // The first device leaves; now the second can open it.
    await pauseWithMouse(one);
    await backToWorlds(one);
    await two.locator('.world-play-button').click();
    await untilPlaying(two);
    expect((await getState(two)).world?.name).toBe('Shared');
    expect((await getState(two)).save.location).toBe('pi');
    expect(problems).toEqual([]);
  } finally {
    await first.close();
    await second.close();
  }
});

test('Storage 1b AC-B8: a reload without leaving reopens the world at once (same holder)', async ({
  page,
}, info) => {
  const site = piSite(info);
  await openMenu(page, piQuery(site));
  await createWorld(page, { name: 'Again' });
  await saveNow(page);
  // The reload ends the tab's Web Lock; the Pi lock is still held by this browser's holder.
  await openMenu(page, piQuery(site));
  await page.locator('.world-row', { hasText: 'Again' }).click();
  await page.locator('.world-play-button').click();
  await untilPlaying(page);
  expect((await getState(page)).world?.name).toBe('Again');
});
