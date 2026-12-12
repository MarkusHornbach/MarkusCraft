// Kit 1b: the protected yard (scenario `zones`: HUD lines AC2.3, zone outlines AC2.10,
// wardstones by day and night AC2.4) and story camps (scenario `story-camps`, AC2.8).
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { getState, openGame, setPlayer, step, submit, surfaceY, whenIdle } from './game';

/** Story camps' ids (`STORY_CAMP_BASE` 2⁴⁵ plus the camp's index). */
const STORY_CAMP_BASE = 2 ** 45;
const MEADOW = STORY_CAMP_BASE;
const PASTURE = STORY_CAMP_BASE + 1;
/** A standing cell inside `kit-zones`' yard (its inner area, x 9–15, z −3–3, from y 56). */
const IN_YARD = { x: 12.5, y: 56, z: 0.5 };

/**
 * Southwest of the yard, facing its southwest corner and the gate (forward is
 * (−sin yaw, −cos yaw)): the bricks, the plain wardstone floor rim and two glowing corners.
 */
async function viewYard(page: Page): Promise<void> {
  const ground = await surfaceY(page, 1, 9);
  const dx = 12 - 1.5;
  const dz = 0 - 9.5;
  await setPlayer(page, {
    x: 1.5,
    y: ground + 1,
    z: 9.5,
    yaw: Math.atan2(-dx, -dz),
    pitch: -0.05,
  });
}

async function openLab(page: Page, id: string): Promise<void> {
  await page.goto(`/?test=1&lab=${id}`);
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
    timeout: 60_000,
  });
}

function storyCamps(page: Page): Promise<number[]> {
  return page.evaluate((base) => {
    return window.__mc
      .camps()
      .map((c) => c.id)
      .filter((id) => id >= base && id < base * 2)
      .sort((a, b) => a - b);
  }, STORY_CAMP_BASE);
}

function campCreatures(page: Page, camp: number): Promise<number> {
  return page.evaluate((id) => window.__mc.creatures().filter((c) => c.camp === id).length, camp);
}

test('Kit 1b AC2.3, AC2.11: zones: "Protected area" on entry, "This place is protected" on an edit', async ({
  page,
}) => {
  await openLab(page, 'zones');
  const message = page.locator('.hud-message');
  // The entry line uses the notice line (like a pickup), the refusal the message line.
  const notice = page.locator('.pickup-notice');
  // The stand cell lies within the margin around the walls: protected from the start.
  await step(page, 1);
  await expect(notice).toHaveText('Protected area');
  // Breaking a wall beside the gate: refused (the zone starts at the walls' bottom, y 55).
  expect(await submit(page, { kind: 'startBreak', x: 8, y: 57, z: 1 })).toBe('protected');
  await expect(message).toHaveText('This place is protected');
  expect(await submit(page, { kind: 'break', x: 8, y: 56, z: 1 })).toBe('protected');
  // Out of the zone (more than 5 south of the walls, on land): no line, the ground breaks.
  const ground = await surfaceY(page, 4, 12);
  await setPlayer(page, { x: 4.5, y: ground + 1, z: 12.5 });
  await step(page, 120);
  await expect(notice).toBeHidden();
  await expect(message).toBeHidden();
  expect(await submit(page, { kind: 'startBreak', x: 4, y: ground, z: 12 })).toBe(true);
  // Back in through the gate: the line once more, and the yard's flag.
  await setPlayer(page, IN_YARD);
  await step(page, 1);
  await expect(notice).toHaveText('Protected area');
  expect((await getState(page)).flags).toContain('yard.entered');
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test('Kit 1b AC2.10: zones: "Zone outlines" draws the areas (reference zone-outlines)', async ({
  page,
}) => {
  await openLab(page, 'zones');
  await page.evaluate(() => window.__mc.devTools(true));
  const outlines = page.locator('.dev-zone-outlines');
  await expect(outlines).toHaveText('Zone outlines: off');
  expect((await getState(page)).devTools?.zoneOutlines).toBe(0);
  await outlines.click();
  await expect(outlines).toHaveText('Zone outlines: on');
  await page.evaluate(() => window.__mc.devTools(false));
  await viewYard(page);
  await step(page, 1);
  // The yard's inner area (white) and its protected zone (red).
  expect((await getState(page)).devTools?.zoneOutlines).toBe(2);
  await whenIdle(page);
  await expect(page).toHaveScreenshot('zone-outlines.png', { maxDiffPixelRatio: 0.02 });
});

test('Kit 1b AC2.4: wardstones by day and the glowing one at night (references)', async ({
  page,
}) => {
  await openLab(page, 'zones');
  await step(page, 1);
  // The glowing corner at the gate side lights its neighbour to 9 (10 at the block).
  expect((await page.evaluate(() => window.__mc.getLight(7, 56, -4)))?.block).toBe(9);
  await viewYard(page);
  await step(page, 1);
  await whenIdle(page);
  await expect(page).toHaveScreenshot('wardstones-day.png', { maxDiffPixelRatio: 0.02 });
  await page.evaluate(() => window.__mc.setTime(0.75));
  await step(page, 1);
  await whenIdle(page);
  await expect(page).toHaveScreenshot('wardstones-night.png', { maxDiffPixelRatio: 0.02 });
});

test('Kit 1b AC2.8: story-camps: the meadow camp leaves when the yard is entered', async ({
  page,
}) => {
  await openLab(page, 'story-camps');
  await step(page, 30);
  expect(await storyCamps(page)).toEqual([MEADOW, PASTURE]);
  await expect.poll(() => campCreatures(page, MEADOW)).toBe(3);
  await setPlayer(page, IN_YARD);
  // The sim drops the camp at its next camp lookup (a creature tick).
  await step(page, 30);
  expect((await getState(page)).flags).toContain('yard.entered');
  expect(await storyCamps(page)).toEqual([PASTURE]);
  expect(await campCreatures(page, MEADOW)).toBe(0);
});

test('Kit 1b AC2.8: a stored story world: after a reload the meadow camp stays gone', async ({
  page,
}) => {
  const options = { story: 'kit-zones', save: true, animals: 'on' as const };
  await openGame(page, options);
  await step(page, 30);
  expect(await storyCamps(page)).toEqual([MEADOW, PASTURE]);
  await setPlayer(page, IN_YARD);
  await step(page, 30);
  expect(await storyCamps(page)).toEqual([PASTURE]);
  await page.evaluate(() => window.__mc.save());
  await openGame(page, options);
  await step(page, 30);
  expect((await getState(page)).flags).toContain('yard.entered');
  expect(await storyCamps(page)).toEqual([PASTURE]);
});
