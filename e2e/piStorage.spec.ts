// Storage 1b: where a world is saved. The location choice, the badge, persistence on the Pi,
// story worlds and delete; and that a build without the Pi option never requests it.
import { test, expect } from './fixtures';
import { backToWorlds, createWorld, getBlock, getState, openMenu, pauseWithMouse } from './game';
import { untilPlaying } from './game';
import { BRICKS, mark, piQuery, piSite, saveNow } from './piSite';

test.describe.configure({ timeout: 180_000 });

test('Storage 1b AC-B7: without pistore there is no row, no badge and no request to the Pi', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('api/storage')) requests.push(request.url());
  });
  await openMenu(page);
  await expect(page.locator('.world-location-field')).toHaveCount(0);
  await createWorld(page, { name: 'Plain' });
  await pauseWithMouse(page);
  await backToWorlds(page);
  await expect(page.locator('.world-location')).toHaveCount(0);
  expect((await getState(page)).world).toBeNull();
  expect(requests).toEqual([]);
});

test('Storage 1b AC-B7: a Pi world and a device world side by side; the Pi world keeps its block', async ({
  page,
}, info) => {
  const site = piSite(info);
  await openMenu(page, piQuery(site));
  // Menu 1b: the "this device only" note is for builds without the Pi option.
  await expect(page.locator('.world-note')).toHaveCount(0);
  const piChoice = page.locator('.world-form .world-mode-button[data-location="pi"]');
  await expect(piChoice).toHaveClass(/selected/);
  await expect(
    page.locator('.world-form .world-mode-button[data-location="device"]'),
  ).not.toHaveClass(/selected/);

  await createWorld(page, { name: 'On the Pi' });
  expect((await getState(page)).save.location).toBe('pi');
  const cell = await mark(page);
  await saveNow(page);
  expect((await getState(page)).save.lastError).toBeNull();
  await pauseWithMouse(page);
  await backToWorlds(page);
  const piRow = page.locator('.world-row', { hasText: 'On the Pi' });
  await expect(piRow.locator('.world-location')).toHaveText('Pi');

  await page.locator('.world-new-button').click();
  await page.locator('.world-form .world-mode-button[data-location="device"]').click();
  await createWorld(page, { name: 'On the device' });
  expect((await getState(page)).save.location).toBe('device');
  await pauseWithMouse(page);
  await backToWorlds(page);
  await expect(
    page.locator('.world-row', { hasText: 'On the device' }).locator('.world-location'),
  ).toHaveText('This device');

  // A reload: both are listed with their badges; the Pi world has its block.
  await openMenu(page, piQuery(site));
  await expect(page.locator('.world-row .world-location')).toHaveCount(2);
  await page.locator('.world-row', { hasText: 'On the Pi' }).click();
  await page.locator('.world-play-button').click();
  await untilPlaying(page);
  expect((await getState(page)).save.location).toBe('pi');
  expect(await getBlock(page, cell.x, cell.y, cell.z)).toBe(BRICKS);
});

test('Storage 1b AC-B7: "New story world" with Pi creates a story world listed with "Pi"', async ({
  page,
}, info) => {
  const site = piSite(info);
  await openMenu(page, piQuery(site), true, true);
  // No world yet: the form shows; the dev tools' button for stories sits in its row.
  await page.locator('.world-story-button').click();
  const choice = page.locator('.world-stories .world-mode-button[data-location="pi"]');
  await expect(choice).toHaveClass(/selected/);
  await page.locator('.world-story-choice').first().click();
  await untilPlaying(page);
  expect((await getState(page)).save.location).toBe('pi');
  expect((await getState(page)).story).not.toBeNull();
  await page.keyboard.press('Escape');
  await pauseWithMouse(page);
  await backToWorlds(page);
  const row = page.locator('.world-row').first();
  await expect(row.locator('.world-row-mode')).toContainText('Story');
  await expect(row.locator('.world-location')).toHaveText('Pi');
});

test('Storage 1b AC-B7: deleting a Pi world removes it from the list after a reload', async ({
  page,
}, info) => {
  const site = piSite(info);
  await openMenu(page, piQuery(site));
  await createWorld(page, { name: 'Goes' });
  await saveNow(page);
  await pauseWithMouse(page);
  await backToWorlds(page);
  await page.locator('.world-row', { hasText: 'Goes' }).click();
  await page.locator('.world-delete-button').click();
  await page.locator('.world-confirm-delete').click();
  await expect(page.locator('.world-row')).toHaveCount(0);
  await openMenu(page, piQuery(site));
  await expect(page.locator('.world-row')).toHaveCount(0);
  await expect(page.locator('.world-form')).toBeVisible();
});
