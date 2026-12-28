// Story 3, second half, B1 AC1.6: chapter 8's page, the slate and Merrin's stone at the wheel tower in both languages, and down the stair on foot.
import type { Page } from '@playwright/test';
import { PLAYER_EYE_HEIGHT } from '../src/game/config';
import { layoutOf } from '../src/story/baseLayout';
import { CHAPTER_2 } from '../src/story/story3/half2/book';
import { STORY_3_FULL } from '../src/story/story3/half2/full';
import { Block } from '../src/world/blocks';
import { expect, test } from './fixtures';
import { clickCenter, getBlock, getState, setPlayer, step, submit, whenIdle } from './game';
import { untilReady } from './labHelpers';

type At = readonly [number, number, number];

function marker(name: string): At {
  const m = layoutOf(STORY_3_FULL).markers.get(name);
  if (!m) throw new Error(name);
  return m.from;
}

async function open(page: Page, query = ''): Promise<void> {
  await page.goto(`/?test=1&lab=story-3-delve${query}`);
  await untilReady(page);
  await whenIdle(page);
  await step(page, 2);
}

const chapter = STORY_3_FULL.book.chapters.find((c) => c.id === CHAPTER_2.iron);

for (const lang of ['en', 'de'] as const) {
  test(`B1 AC1.6: chapter 8's page and the two signs (${lang})`, async ({ page }) => {
    await open(page, `&lang=${lang}&help=${lang}`);
    for (const id of ['delve-slate', 'delve-stone']) {
      const sign = STORY_3_FULL.signs?.find((s) => s.id === id);
      const [x, y, z] = marker(String(sign?.at));
      await setPlayer(page, { x: x + 0.5, y: y - 1, z: z + 2.5, mode: 'walk' });
      expect(await submit(page, { kind: 'read', x, y, z })).toBe(true);
      await expect(page.locator('.sign-title')).toHaveText(sign?.title?.[lang] ?? '?');
      const shown = await page.locator('.sign-lines .sign-line').allTextContents();
      expect(shown.join(' ')).toBe(sign?.texts[0]?.lines[lang].join(' '));
      await page.locator('.sign-close').click();
      await expect.poll(async () => (await getState(page)).ui.screen).toBe('play');
    }
    await page.keyboard.press('KeyE');
    await page.locator('.inventory-tab[data-tab="tasks"]').click();
    await page.locator('.tasks-tab .tasks-page:visible').last().click();
    const { title, text } = (await getState(page)).ui.guide ?? {};
    expect(title).toContain(chapter?.title[lang]);
    expect(text).toBe(chapter?.intro?.[lang]);
  });
}

test('B1 AC1.6: down the stair on foot, over the gap with six stones, to the mouth', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page);
  const health = (await getState(page)).health;
  const [fx, foot, fz] = marker('shaft.foot');

  /** Holds the forward key until the player is there. */
  const walk = async (tx: number, tz: number): Promise<void> => {
    const { player } = await getState(page);
    const yaw = Math.atan2(-(tx - player.x), -(tz - player.z));
    await setPlayer(page, { x: player.x, y: player.y, z: player.z, yaw, pitch: -0.6 });
    await page.keyboard.down('KeyW');
    const left = await page.evaluate(
      ([x, z]) => {
        const far = (): number => {
          const { player: p } = window.__mc.getState();
          return Math.hypot(p.x - x, p.z - z);
        };
        for (let i = 0; i < 60 && far() > 0.2; i++) window.__mc.step(3);
        return far();
      },
      [tx, tz] as const,
    );
    await page.keyboard.up('KeyW');
    await step(page, 6);
    expect(left, `to ${tx}, ${tz}`).toBeLessThanOrEqual(0.2);
  };
  const [gx, , gz] = marker('delve.gap');
  await walk(gx + 0.5, gz + 1.5);
  // Round the wall, twice: a corner is two blocks from the middle.
  const middle = [fx + 0.5, fz + 0.5] as const;
  const corners = [
    [-2, 2],
    [2, 2],
    [2, -2],
    [-2, -2],
  ] as const;
  for (let i = 0; i < 9; i++) {
    const [dx, dz] = corners[i % 4] ?? [0, 0];
    await walk(middle[0] + dx, middle[1] + dz);
  }
  await step(page, 30);
  expect((await getState(page)).player.y).toBeCloseTo(foot, 1);
  // Past the lowest step.
  await walk(middle[0], middle[1] + 2);
  await walk(...middle);

  // To the edge; the stones are in the fourth slot. Each is laid at the front of the last one.
  const [nx, ny, nz] = marker('shaft.near');
  await walk(nx + 0.5, nz + 0.5);
  await page.keyboard.press('4');
  const [, , far] = marker('shaft.far');
  for (let z = nz - 1; z > far; z--) {
    // Over the edge by half a step, looking back at the face of the block it stands on.
    const [over, down] = [0.2, PLAYER_EYE_HEIGHT + 0.5];
    const from = { x: nx + 0.5, y: ny, z: z + 1 - over };
    await setPlayer(page, { ...from, yaw: Math.PI, pitch: -Math.atan2(down, over) });
    await step(page, 2);
    await clickCenter(page, 'right');
    await step(page, 2);
    expect(await getBlock(page, nx, ny - 1, z)).toBe(Block.STONE);
  }
  await setPlayer(page, { x: nx + 0.5, y: ny, z: nz + 0.5 });
  await walk(nx + 0.5, far - 0.5);
  const words = marker('shaft.words');
  expect(await submit(page, { kind: 'read', x: words[0], y: words[1], z: words[2] })).toBe(true);
  await expect(page.locator('.sign-line').first()).toContainText('Fire stands only in the cups');
  expect((await getState(page)).health).toBe(health);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});
