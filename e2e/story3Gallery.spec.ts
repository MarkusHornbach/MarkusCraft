// Story 3, second half, B2 AC2.7: the Long Gallery on screen: Merrin's stones in both languages, a bite in the dark, a cup lit, the map narrowed; the ore hall behind.
import type { Page } from '@playwright/test';
import { MURKLING_BITE } from '../src/game/config';
import { layoutOf } from '../src/story/baseLayout';
import { STORY_3_FULL } from '../src/story/story3/half2/full';
import { galleryWay } from '../src/story/story3/half2/gallery';
import { HALF2 } from '../src/story/story3/half2/values';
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

/** A marker's box from above. */
function box(name: string): { x: number; z: number; w: number; h: number } {
  const m = layoutOf(STORY_3_FULL).markers.get(name);
  if (!m) throw new Error(name);
  const [x, , z] = m.from;
  return { x, z, w: m.to[0] - x + 1, h: m.to[2] - z + 1 };
}

async function open(page: Page, lab: string, query = ''): Promise<void> {
  await page.goto(`/?test=1&lab=${lab}${query}`);
  await untilReady(page);
  await whenIdle(page);
  await step(page, 2);
}

const { cells, lights } = galleryWay(HALF2);
const [CUP] = lights.filter((l) => l.cup);
if (!CUP) throw new Error('no cup');

for (const lang of ['en', 'de'] as const) {
  test(`B2 AC2.7: Merrin's stones at the mouth and in the ore hall (${lang})`, async ({ page }) => {
    await open(page, 'story-3-ore', `&lang=${lang}&help=${lang}&freeze=1`);
    for (const id of ['gallery-stone', 'ore-hall-stone']) {
      const sign = STORY_3_FULL.signs?.find((s) => s.id === id);
      const [x, y, z] = marker(String(sign?.at));
      await setPlayer(page, { x: x + 0.5, y: y - 1, z: z + 2.5, mode: 'walk' });
      await whenIdle(page);
      expect(await submit(page, { kind: 'read', x, y, z })).toBe(true);
      const shown = await page.locator('.sign-lines .sign-line').allTextContents();
      expect(shown.join(' ')).toBe(sign?.texts[0]?.lines[lang].join(' '));
      await page.locator('.sign-close').click();
      await expect.poll(async () => (await getState(page)).ui.screen).toBe('play');
    }
  });
}

test('B2 AC2.7: a bite in the dark, a torch into the cup, and nothing bites there', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page, 'story-3-gallery');
  const health = async (): Promise<number> => (await getState(page)).health ?? NaN;
  const full = await health();
  // Before the first cup, its flame not yet there: small feet come out of the niche.
  const [x, y, z] = cells[CUP.at] ?? marker('gallery.end');
  const at = { x: x + 0.5, y, z: z + 0.5 };
  await setPlayer(page, { ...at, mode: 'walk' });
  await whenIdle(page);
  for (let i = 0; i < 40 && (await health()) === full; i++) await step(page, 15);
  expect(await health()).toBeLessThanOrEqual(full - MURKLING_BITE);

  // The torch, by hand, onto the foot of the cup; beside it the ground takes none.
  await page.keyboard.press('2');
  const look = async (dx: number): Promise<void> => {
    await setPlayer(page, { ...at, yaw: dx < 0 ? Math.PI / 2 : -Math.PI / 2, pitch: -1.02 });
    await step(page, 2);
    await clickCenter(page, 'right');
    await step(page, 2);
  };
  await look(1);
  expect(await getBlock(page, x + 1, y, z)).toBe(Block.AIR);
  await look(-1);
  expect(await getBlock(page, ...CUP.cell)).toBe(Block.TORCH);
  await whenIdle(page);
  // Whatever was in the wind-up is over after a second; from then on the light holds.
  await step(page, 60);
  const left = await health();
  await step(page, 300);
  expect(await health()).toBeGreaterThanOrEqual(left);

  // The map inside: this place's outline alone, a box for the chamber, two lanes and each niche.
  await page.keyboard.press('KeyM');
  await expect.poll(async () => (await getState(page)).ui.tab).toBe('map');
  await step(page, 60);
  await whenIdle(page);
  const { map } = await getState(page);
  const runs = Array.from({ length: HALF2.gallery.row.runs }, (_, k) => `gallery.niche-${k + 1}`);
  const boxes = ['shaft.chamber', 'gallery.lane-1', 'gallery.lane-2', ...runs].map(box);
  const rects = map?.protected ?? [];
  expect(rects).toHaveLength(boxes.length);
  // One scale for all of them: the drawing is the gallery's own.
  const scale = (rects[2]?.h ?? NaN) / boxes[2].h;
  expect(scale).toBeGreaterThan(0.5);
  rects.forEach((r, i) => {
    const [first, b, b0] = [rects[0], boxes[i], boxes[0]];
    const want = [(b.x - b0.x) * scale, (b.z - b0.z) * scale, b.w * scale, b.h * scale];
    [r.x - first.x, r.y - first.y, r.w, r.h].forEach((v, k) =>
      expect(Math.abs(v - want[k]), `box ${i}, ${k}`).toBeLessThan(2),
    );
  });
  expect(map?.symbols).toEqual([]);
  expect(map?.arrows).toEqual([]);
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});
