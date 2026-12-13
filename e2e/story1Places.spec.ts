// Story 1b AC2.10: reference pictures of places of the first story chapter, three at noon
// and one at night, opened from its lab scenarios (names stay neutral: story1-a …).
import type { Page } from '@playwright/test';
import { Block } from '../src/world/blocks';
import { layoutOf } from '../src/story/baseLayout';
import { refCell } from '../src/story/layout';
import { STORY_1 } from '../src/story/story1/story1';
import { expect, test } from './fixtures';
import { getState, holdStill, setPlayer, step, submit, whenIdle } from './game';

const DEG = Math.PI / 180;

async function openLab(page: Page, id: string): Promise<void> {
  await page.goto(`/?test=1&lab=${id}`);
  await page.waitForFunction(() => window.__mc?.isReady(), null, { timeout: 60_000 });
  expect((await getState(page)).lab?.id).toBe(id);
  await step(page, 1);
  await whenIdle(page);
}

async function picture(page: Page, name: string): Promise<void> {
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
  await holdStill(page);
  await expect(page).toHaveScreenshot(name);
}

// story1-b stands at the sealed entrance; the picture steps back west to show it (yaw −90°
// faces east). The others keep their scenario's pose.
const VIEWS: Record<string, { marker: string; back: number; up: number } | undefined> = {
  'story1-b': { marker: 'barrow.door', back: 7, up: 2 },
};

for (const id of ['story1-a', 'story1-b', 'story1-c']) {
  test(`Story 1b AC2.10: ${id} at noon`, async ({ page }) => {
    await openLab(page, id);
    // A story world starts at its story's time: noon for the picture.
    await page.evaluate(() => window.__mc.setTime(0.25));
    const view = VIEWS[id];
    if (view) {
      const c = refCell(view.marker, layoutOf(STORY_1));
      if (!c) throw new Error(`no marker ${view.marker}`);
      await setPlayer(page, {
        x: c[0] - view.back + 0.5,
        y: c[1] + view.up,
        z: c[2] + 0.5,
        yaw: -90 * DEG,
        pitch: -10 * DEG,
        mode: 'fly',
      });
    }
    await step(page, 1);
    await whenIdle(page);
    expect(Math.abs((await getState(page)).time - 0.25)).toBeLessThan(0.01);
    await picture(page, `${id}.png`);
  });
}

test('Story 1b AC2.10: story1-d at night, the torch placed', async ({ page }) => {
  await openLab(page, 'story1-d');
  const cup = refCell('beacon.cup', layoutOf(STORY_1));
  if (!cup) throw new Error('no marker beacon.cup');
  const [x, y, z] = cup;
  expect(await submit(page, { kind: 'place', x, y, z, slot: 0 })).toBe(true);
  await step(page, 2);
  expect(await page.evaluate(([a, b, c]) => window.__mc.getBlock(a, b, c), [x, y, z])).toBe(
    Block.TORCH,
  );
  await page.evaluate(() => window.__mc.setTime(0.75));
  // Back and up to the south, looking north at the lit top.
  await setPlayer(page, {
    x: x + 0.5,
    y: y + 1,
    z: z + 7.5,
    yaw: 0,
    pitch: -12 * DEG,
    mode: 'fly',
  });
  await step(page, 2);
  await whenIdle(page);
  await picture(page, 'story1-d.png');
});
