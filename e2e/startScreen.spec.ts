// Menu 1b: the start screen's hierarchy: play row with Delete, the button row, the developer
// block, the collapsible "Join a world" section and the footer note.
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { createWorld, openMenu } from './game';
import { BUTTON, Pad, focusOn, installFakePads } from './gamepad';
import { netQuery } from './multiplayer';
import { TOUCH_DEVICE } from './touch';

test.describe.configure({ timeout: 120_000 });

/** A stored world, back on the start screen's list. */
async function withWorld(page: Page, query: string, devTools: boolean): Promise<void> {
  await page.clock.setFixedTime(new Date('2026-07-04T12:00:00Z'));
  await openMenu(page, query, true, devTools);
  await createWorld(page, { name: 'Lighthouse shore' });
  await page.evaluate(() => window.__mc.saveNow());
  await page.reload();
  await page.locator('.world-menu[data-ready]').waitFor();
  await page.locator('.world-list-view:visible').waitFor();
}

function texts(page: Page, selector: string): Promise<string[]> {
  return page.locator(selector).allTextContents();
}

test('Menu 1b AC1b.1: Delete sits beside the play button; the row holds New world, Story, Settings', async ({
  page,
}) => {
  await withWorld(page, '', false);
  const play = (await page.locator('.world-play-button').boundingBox())!; // eslint-disable-line @typescript-eslint/no-non-null-assertion -- visible in the list view
  const del = (await page.locator('.world-play-row .world-delete-button').boundingBox())!; // eslint-disable-line @typescript-eslint/no-non-null-assertion -- visible in the list view
  expect(
    Math.abs(play.y + play.height / 2 - (del.y + del.height / 2)),
    'vertical centres',
  ).toBeLessThanOrEqual(4);
  expect(del.x).toBeGreaterThanOrEqual(play.x + play.width);
  expect(del.height).toBeLessThan(play.height);
  expect(await texts(page, '.world-list-view .world-buttons button')).toEqual([
    'New world',
    'Story',
    'Settings',
  ]);
  await page.locator('.world-play-row .world-delete-button').click();
  await expect(page.locator('.world-confirm')).toBeVisible();
});

test('Menu 1b AC1b.2/3: the developer block exists only with Developer tools, in the list and the form', async ({
  page,
}) => {
  await openMenu(page, '', true, false);
  // No world yet: the form.
  await expect(page.locator('.world-form')).toBeVisible();
  for (const sel of [
    '.world-dev',
    '.world-bench-button',
    '.world-story-button',
    '.world-lab-button',
  ])
    await expect(page.locator(sel)).toHaveCount(0);
  expect(await texts(page, '.world-form .world-buttons button:visible')).toEqual([
    'Create and play',
    'Settings',
    'Story',
  ]);
  await page.evaluate(() => localStorage.clear());

  const on = await page.context().newPage();
  await withWorld(on, netQuery(), true);
  await expect(on.locator('.world-dev')).toHaveCount(1);
  expect(await texts(on, '.world-dev button')).toEqual([
    'Performance test',
    'New story world',
    'Test lab',
  ]);
  await expect(on.locator('.world-dev')).toBeVisible();
  const below = await on.evaluate(() => {
    const dev = document.querySelector('.world-dev')!.getBoundingClientRect(); // eslint-disable-line @typescript-eslint/no-non-null-assertion -- the block exists
    const join = document.querySelector('.join-section')!.getBoundingClientRect(); // eslint-disable-line @typescript-eslint/no-non-null-assertion -- the signal address is set
    const list = document.querySelector('.world-list-view')!.getBoundingClientRect(); // eslint-disable-line @typescript-eslint/no-non-null-assertion -- the list view exists
    return dev.top >= join.bottom && dev.top >= list.bottom;
  });
  expect(below).toBe(true);
  // The form view shows it too; the confirm, the story views and the restart view hide it.
  await on.locator('.world-new-button').click();
  await expect(on.locator('.world-form')).toBeVisible();
  await expect(on.locator('.world-dev')).toBeVisible();
  expect(await texts(on, '.world-form .world-buttons button:visible')).toEqual([
    'Create and play',
    'Back',
    'Settings',
  ]);
  await on.locator('.world-back-button').click();
  await on.locator('.world-play-row .world-delete-button').click();
  await expect(on.locator('.world-dev')).toBeHidden();
  await on.locator('.world-confirm-keep').click();
  await on.locator('.world-tales-button').click();
  await expect(on.locator('.world-dev')).toBeHidden();
  await on.locator('.world-tales-back').click();
  await on.locator('.world-story-button').click();
  await expect(on.locator('.world-stories')).toBeVisible();
  await expect(on.locator('.world-dev')).toBeHidden();
  await on.locator('.world-stories-back').click();
  await on.locator('.world-lab-button').click();
  await expect(on.locator('.lab-screen')).toBeVisible();
});

test('Menu 1b AC1b.4: the join section is collapsed, opens on a click, and the link and status stay outside', async ({
  page,
}) => {
  await openMenu(page, netQuery());
  const toggle = page.locator('.join-toggle');
  await expect(toggle).toHaveText('Join a world');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#player-name')).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#player-name')).toBeVisible();
  await toggle.click();
  await expect(page.locator('#player-name')).toBeHidden();
  // The room list is empty here, so nothing reopens it.
  await expect(page.locator('.join-section.open')).toHaveCount(0);

  // A join link: the button shows while collapsed; the error shows with the section collapsed.
  const linked = await page.context().newPage();
  await openMenu(linked, netQuery({ join: 'ZZZ999' }), false);
  const link = linked.locator('.join-link-button');
  await expect(link).toBeVisible();
  await expect(link).toHaveText('Join world ZZZ999');
  await expect(linked.locator('.join-body')).toBeHidden();
  await link.click();
  await expect(linked.locator('.join-status')).not.toBeEmpty({ timeout: 30_000 });
  await expect(linked.locator('.join-body')).toBeHidden();
  expect(await linked.locator('.join-body .join-status').count()).toBe(0);
});

test('Menu 1b AC1b.5/6: without a signaling address there is no join section, with the note', async ({
  page,
}) => {
  await openMenu(page);
  await expect(page.locator('.join-section')).toHaveCount(0);
  await expect(page.locator('.world-note')).toHaveText(
    'Worlds are saved in this browser, on this device only.',
  );
});

test('Menu 1b AC1b.7: the controller reaches Delete, the button row, Join a world and the developer buttons', async ({
  page,
}) => {
  await installFakePads(page);
  await withWorld(page, netQuery(), true);
  const pad = new Pad(page);
  await pad.connect();
  const focus = async (): Promise<string | null> =>
    (await page.evaluate(() => window.__mc.getState())).ui.focus ?? null;
  await pad.tap(BUTTON.B);
  expect(await focus()).toBe('Press A to play');
  await focusOn(page, pad, '.world-play-row .world-delete-button');
  expect(await focus()).toBe('Delete');
  for (const sel of [
    '.world-new-button',
    '.world-tales-button',
    '.world-settings-button',
    '.join-toggle',
    '.world-bench-button',
    '.world-story-button',
    '.world-lab-button',
  ]) {
    await focusOn(page, pad, sel);
    await expect(page.locator(`${sel}.pad-focused`)).toHaveCount(1);
  }
  await focusOn(page, pad, '.join-toggle');
  await pad.tap(BUTTON.A);
  await expect(page.locator('.join-toggle')).toHaveAttribute('aria-expanded', 'true');
});

test('Menu 1b AC1b.9: reference of the start screen with developer tools and the join section', async ({
  page,
}) => {
  await withWorld(page, netQuery(), true);
  await expect(page).toHaveScreenshot('start-dev.png', { maxDiffPixelRatio: 0.05 });
});

for (const size of [
  { width: 640, height: 360 },
  { width: 360, height: 740 },
  { width: 1280, height: 800 },
]) {
  test.describe(`touch ${size.width} × ${size.height}`, () => {
    test.use({ ...TOUCH_DEVICE, viewport: size });

    test('Menu 1b AC1b.8: every button is finger-sized, on screen and free of overlap', async ({
      page,
    }) => {
      // Portrait phones show the rotate hint: set up in landscape, then resize.
      await page.setViewportSize({ width: 800, height: 400 });
      await withWorld(page, netQuery(), true);
      await page.setViewportSize(size);
      const buttons = '.world-list-view button:not(.world-row), .join-toggle, .world-dev button';
      const count = await page.locator(buttons).count();
      expect(count).toBe(9);
      const boxes = [];
      for (let i = 0; i < count; i++) {
        const b = page.locator(buttons).nth(i);
        await b.scrollIntoViewIfNeeded();
        const box = await b.boundingBox();
        if (!box) throw new Error(`no box ${i}`);
        expect(box.width, `${i}`).toBeGreaterThanOrEqual(48);
        expect(box.height, `${i}`).toBeGreaterThanOrEqual(48);
        expect(box.y, `${i}`).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height, `${i}`).toBeLessThanOrEqual(size.height);
        expect(box.x + box.width, `${i}`).toBeLessThanOrEqual(size.width);
        boxes.push(box);
      }
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i];
          const b = boxes[j];
          const apart =
            a.x + a.width <= b.x + 0.5 ||
            b.x + b.width <= a.x + 0.5 ||
            a.y + a.height <= b.y + 0.5 ||
            b.y + b.height <= a.y + 0.5;
          expect(apart, `${i} overlaps ${j}`).toBe(true);
        }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.locator('.world-menu').evaluate((el) => (el.scrollTop = 0));
      if (size.width === 640) {
        const inside = await page.evaluate(() => {
          const r = document.querySelector('.world-list-view')!.getBoundingClientRect(); // eslint-disable-line @typescript-eslint/no-non-null-assertion -- the list view exists
          return r.top >= 0 && r.bottom <= window.innerHeight;
        });
        expect(inside).toBe(true);
      }
    });
  });
}
