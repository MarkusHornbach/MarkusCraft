// Story 1b AC2.7, Polish 5 AC2.2: the public "Story" entry of the world menu: the view, Start, Back, mouse, touch, pad.
import type { Page } from '@playwright/test';
import { faceCell } from './chests';
import { expect, test } from './fixtures';
import {
  backToWorlds,
  clickCenter,
  createWorld,
  getState,
  openMenu,
  pauseWithMouse,
  setPlayer,
  untilPlaying,
  whenIdle,
} from './game';
import { BUTTON, Pad, focusOn, installFakePads } from './gamepad';
import { TOUCH_DEVICE, withoutFullscreen } from './touch';
import { STORY_2 } from '../src/story/story2/story2';
import { layoutOf } from '../src/story/baseLayout';
import { STORY_3 } from '../src/story/story3/story3';
import { STORY_3_TRIAL } from '../src/story/story3/trial';
import { english } from '../src/text/text';

// Worlds are created and opened under slow software rendering.
test.describe.configure({ timeout: 180_000 });

// Polish 5: the first listed story is `story-2`; its name and blurb come from its data.
const NAME = english(STORY_2.name);
const BLURB = 'A longer tale full of exploring, building and a few fights.';
const HAND_BLURB = 'Somebody writes to you. You have never seen them.';

/** Story 3 H13: the view lists exactly the listed stories, `story-2` first, each with its line. */
async function expectCards(page: Page): Promise<void> {
  await expect(page.locator('.world-tales')).toBeVisible();
  const cards = page.locator('.world-tale');
  await expect(cards).toHaveCount(2);
  for (const [i, [id, name, blurb]] of [
    ['story-2', NAME, BLURB],
    [STORY_3.id, english(STORY_3.name), HAND_BLURB],
  ].entries()) {
    await expect(cards.nth(i)).toHaveAttribute('data-story', id);
    await expect(cards.nth(i).locator('.world-tale-name')).toHaveText(name);
    await expect(cards.nth(i).locator('.world-tale-blurb')).toHaveText(blurb);
  }
}

/** The first card's button: `story-2`. */
const START = '.world-tale[data-story="story-2"] .world-tale-start';

test('Story 1b AC2.7, Polish 5 AC2.2: "Story" lists the stories; Back returns; Start creates and plays the story world (mouse)', async ({
  page,
}) => {
  await openMenu(page);
  // No world stored: the form shows, "Story" is in its row; the test stories are not offered.
  await expect(page.locator('.world-form')).toBeVisible();
  await expect(page.locator('.world-story-button')).toHaveCount(0);
  await page.locator('.world-tales-button').click();
  await expectCards(page);
  await page.locator('.world-tales-back').click();
  await expect(page.locator('.world-form')).toBeVisible();

  await page.locator('.world-tales-button').click();
  await page.locator(START).click();
  await untilPlaying(page);
  const s = await getState(page);
  expect(s.world?.name).toBe(NAME);
  expect(s.story).toEqual({ id: 'story-2', name: NAME, version: STORY_2.version });
  expect(s.mode).toBe('gathering');
  // Guide 1c: the first chapter's page opens over the new world (it never pauses); close it.
  await expect.poll(async () => (await getState(page)).ui.screen).toBe('guide');
  expect((await getState(page)).ui.guide?.title).toBe('Fernhold');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await getState(page)).ui.screen).toBe('play');

  // Back in the list: the world's line, "Story" beside "New world", Back to the list.
  await pauseWithMouse(page);
  await backToWorlds(page);
  await expect(page.locator('.world-row-mode').first()).toHaveText(`Story · ${NAME}`);
  const row = page.locator('.world-list-view .world-buttons');
  await expect(row.locator('.world-tales-button')).toBeVisible();
  const labels = await row.locator('button').allTextContents();
  expect(labels.indexOf('Story')).toBe(labels.indexOf('New world') + 1);
  await row.locator('.world-tales-button').click();
  await expectCards(page);
  await page.locator('.world-tales-back').click();
  await expect(page.locator('.world-list-view')).toBeVisible();
});

test('Story 3 H13 AC13.6: "The Second Hand" starts from the menu and its first slate can be read', async ({
  page,
}) => {
  await openMenu(page);
  await page.locator('.world-tales-button').click();
  await page.locator('.world-tale[data-story="story-3"] .world-tale-start').click();
  await untilPlaying(page);
  expect((await getState(page)).story).toEqual({
    ...{ id: 'story-3', name: 'The Second Hand', version: STORY_3.version },
  });
  await expect.poll(async () => (await getState(page)).ui.screen).toBe('guide');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await getState(page)).ui.screen).toBe('play');
  const slate = layoutOf(STORY_3).markers.get('shore.slate');
  if (!slate) throw new Error('shore.slate');
  const [x, y, z] = slate.from;
  await setPlayer(page, { x: x + 0.5, y: y - 1, z: z + 2.5, mode: 'walk' });
  await whenIdle(page);
  await faceCell(page, { x, y: y - 1, z: z + 2 }, { x, y, z });
  await clickCenter(page, 'right');
  await expect(page.locator('.sign-screen')).toContainText('You are awake. Good.');
});

test('Story 3 H13 AC13.6: a saved world of the trial still opens, though the menu offers it no more', async ({
  page,
}) => {
  await openMenu(page, '', true, true);
  await page.locator('.world-story-button:visible').click();
  await page.locator(`.world-story-choice[data-story="${STORY_3_TRIAL.id}"]`).click();
  await untilPlaying(page);
  await expect.poll(async () => (await getState(page)).ui.screen).toBe('guide');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await getState(page)).ui.screen).toBe('play');
  await pauseWithMouse(page);
  await backToWorlds(page);
  // A later visit.
  await openMenu(page, '', false);
  await expect(page.locator('.world-row-mode').first()).toHaveText(
    `Story · ${english(STORY_3_TRIAL.name)}`,
  );
  await page.locator('.world-play-button').click();
  await untilPlaying(page);
  expect((await getState(page)).story?.id).toBe(STORY_3_TRIAL.id);
});

test('Story 1b AC2.7, Polish 5 AC2.2: the controller opens the view, starts on "Start", B goes back, A plays', async ({
  page,
}) => {
  await installFakePads(page);
  await openMenu(page);
  await createWorld(page);
  await pauseWithMouse(page);
  await backToWorlds(page);
  const pad = new Pad(page);
  await pad.connect();
  // The first press makes the pad the active source; B does nothing on the list.
  await pad.tap(BUTTON.B);
  await focusOn(page, pad, '.world-tales-button');
  expect((await getState(page)).ui.focus).toBe('Story');
  await pad.tap(BUTTON.A);
  await expectCards(page);
  expect((await getState(page)).ui.focus).toBe('Start');
  await pad.tap(BUTTON.B);
  await expect(page.locator('.world-list-view')).toBeVisible();
  await focusOn(page, pad, '.world-tales-button');
  await pad.tap(BUTTON.A);
  await expect(page.locator('.world-tales')).toBeVisible();
  await pad.tap(BUTTON.A);
  await untilPlaying(page);
  expect((await getState(page)).story?.id).toBe('story-2');
});

test.describe('touch', () => {
  test.use({ ...TOUCH_DEVICE, viewport: { width: 640, height: 360 } });

  test('Story 1b AC2.7, Polish 5 AC2.2: the view fits 640 × 360 (reference story-menu), Back and Start by tap', async ({
    page,
  }) => {
    await withoutFullscreen(page);
    await openMenu(page);
    await page.locator('.world-tales-button').tap();
    await expectCards(page);
    // The whole view (heading, card, Back) lies on screen without scrolling.
    const fits = await page.evaluate(() => {
      const view = document.querySelector('.world-tales')?.getBoundingClientRect();
      return view !== undefined && view.top >= 0 && view.bottom <= 360 && view.right <= 640;
    });
    expect(fits).toBe(true);
    const start = await page.locator(START).boundingBox();
    expect(start?.height ?? 0).toBeGreaterThanOrEqual(48);
    await expect(page).toHaveScreenshot('story-menu.png', { maxDiffPixelRatio: 0.05 });
    await page.locator('.world-tales-back').tap();
    await expect(page.locator('.world-form')).toBeVisible();
    await page.locator('.world-tales-button').tap();
    await page.locator(START).tap();
    await untilPlaying(page);
    expect((await getState(page)).story?.id).toBe('story-2');
  });
});
