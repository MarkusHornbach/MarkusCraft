// Story 3 H3: a ruin that becomes a home, and a night with Murklings on open ground (`kit-home`).
import type { Page } from '@playwright/test';
import { layoutOf } from '../src/story/baseLayout';
import { KIT_HOME } from '../src/story/testStories';
import { Block } from '../src/world/blocks';
import { expect, test } from './fixtures';
import { clickCenter, getState, setPlayer, step, submit, whenIdle } from './game';
import { untilReady } from './labHelpers';

const SECOND = 60;
const MURKLING = 5;
const says = KIT_HOME.rules?.sleep?.says;

function marker(name: string): readonly [number, number, number] {
  const m = layoutOf(KIT_HOME).markers.get(`home.${name}`);
  if (!m) throw new Error(name);
  return m.from;
}
const [BX, BY, BZ] = marker('bowl');
const rest = { kind: 'rest', x: BX, y: BY, z: BZ } as const;
const flags = async (page: Page): Promise<readonly string[]> => (await getState(page)).flags ?? [];

test('Story 3 H3 AC3.8: the last hole of the roof closed, a night at home fills health', async ({
  page,
}) => {
  await page.goto('/?test=1&lab=home-roof');
  await untilReady(page);
  await whenIdle(page);
  await step(page, 2);
  expect((await getState(page)).health).toBe(6);
  expect(await flags(page)).not.toContain('home.done');
  // The hole is over the player: the stone goes against the edge of the roof.
  await clickCenter(page, 'right');
  await step(page, 2);
  const [x, y, z] = marker('ridge');
  expect(await page.evaluate((c) => window.__mc.getBlock(c[0], c[1], c[2]), [x, y, z])).toBe(
    Block.STONE,
  );
  expect(await flags(page)).toContain('home.done');

  await setPlayer(page, { x: BX + 0.5, y: BY, z: BZ - 1.5, mode: 'walk' });
  await step(page, 2);
  expect(await submit(page, rest)).toBe(true);
  await step(page, 2);
  const state = await getState(page);
  expect(state.time).toBeLessThan(0.1);
  expect(state.health).toBe(20);
  expect(await flags(page)).toContain('home.slept');
  await expect(page.locator('.pickup-notice')).toHaveText(says?.full?.en ?? '');
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test('Story 3 H3 AC3.8: by night small eyes stand in the dark and nobody sleeps (reference)', async ({
  page,
}) => {
  await page.goto('/?test=1&lab=home-night');
  await untilReady(page);
  await whenIdle(page);
  await step(page, 5 * SECOND);
  const seen = await page.evaluate(
    (id) => window.__mc.creatures().filter((c) => c.species === id),
    MURKLING,
  );
  expect(seen).toHaveLength(6);
  expect(await submit(page, rest)).toBe(true);
  await step(page, 2);
  await expect(page.locator('.pickup-notice')).toHaveText(says?.dark.en ?? '');
  const state = await getState(page);
  expect(state.time).toBeGreaterThan(0.5);
  expect(state.health).toBe(12);
  expect(state.respawn).toEqual([BX, BY, BZ]);
  // One on open ground, the farthest from the ruin, seen from the side with the most air.
  const floor = layoutOf(KIT_HOME).markers.get('home.floor');
  if (!floor) throw new Error('no floor');
  const outside = seen.filter((c) => c.z > floor.to[2] + 2 || c.x > floor.to[0] + 2);
  expect(outside.length).toBeGreaterThan(0);
  const [c] = outside.sort((a, b) => b.x + b.z - a.x - a.z);
  const yaw = await page.evaluate(
    ({ x, y, z }) => {
      const free = (a: number): number => {
        let d = 0.5;
        const at = (dy: number): number =>
          window.__mc.getBlock(
            Math.floor(x + Math.sin(a) * d),
            Math.floor(y + dy),
            Math.floor(z + Math.cos(a) * d),
          );
        while (d < 5 && at(0.5) === 0 && at(1.3) === 0) d += 0.25;
        return d;
      };
      const sides = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i * Math.PI) / 4);
      return sides.sort((a, b) => free(b) - free(a))[0];
    },
    { x: c.x, y: c.y, z: c.z },
  );
  await setPlayer(page, {
    x: c.x + Math.sin(yaw) * 2.5,
    y: c.y - 0.6,
    z: c.z + Math.cos(yaw) * 2.5,
    yaw,
    pitch: -0.25,
    mode: 'fly',
  });
  await step(page, 0);
  await whenIdle(page);
  await expect(page).toHaveScreenshot('home-night.png');
});

test('Story 3 H4 AC4.7: the first sleep at home ends at midnight; a log, and the night goes on', async ({
  page,
}) => {
  await page.goto('/?test=1&lab=home-midnight');
  await untilReady(page);
  await whenIdle(page);
  // Dusk: the small ones are about, and it is said once.
  await step(page, 8 * SECOND);
  await expect(page.locator('.pickup-notice')).toHaveText(
    KIT_HOME.triggers.find((t) => t.id === 'first-dusk')?.say?.en ?? '',
  );
  const bowl = (): Promise<number> =>
    page.evaluate(([x, y, z]) => window.__mc.getBlock(x, y, z), [BX, BY, BZ] as const);
  await clickCenter(page, 'right');
  await step(page, 2);
  let state = await getState(page);
  expect(state.time).toBeCloseTo(0.75, 2);
  expect(state.health).toBe(20);
  expect(await flags(page)).toEqual(expect.arrayContaining(['midnight.cold', 'midnight.done']));
  expect(await bowl()).toBe(Block.AIR);
  // Story 3 H6: it waits until the notice of the dusk has had its time.
  await step(page, 3 * SECOND);
  await expect(page.locator('.pickup-notice')).toHaveText(says?.midnight?.en ?? '');

  // It says what it wants, whatever is in the hand.
  await expect(page.locator('.crosshair-hint')).toHaveText('Right click: Put in a log');
  // The same look, a log in the hand: used up, and the bowl burns.
  await page.keyboard.press('5');
  await step(page, 2);
  await clickCenter(page, 'right');
  await step(page, 2);
  expect(await bowl()).toBe(Block.CAMPFIRE);
  expect(await flags(page)).not.toContain('midnight.cold');
  await expect(page.locator('.crosshair-hint')).toHaveText('Right click: Rest');
  await expect(page.locator('.pickup-notice')).not.toHaveClass(/visible/);
  state = await getState(page);
  expect(state.inventory.slots.find((s) => s?.item === Block.LOG)?.count).toBe(2);

  await step(page, 2 * SECOND);
  await clickCenter(page, 'right');
  await step(page, 2);
  state = await getState(page);
  expect(state.time).toBeLessThan(0.1);
  expect(await flags(page)).toContain('home.held');
  expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test('Story 3 H4: one long press sleeps once and feeds once, never more', async ({ page }) => {
  await page.goto('/?test=1&lab=home-midnight');
  await untilReady(page);
  await whenIdle(page);
  await step(page, 8 * SECOND);
  await page.keyboard.press('5');
  await step(page, 2);
  const hold = async (): Promise<void> => {
    await page.mouse.move(480, 270);
    await page.mouse.down({ button: 'right' });
    await step(page, 2 * SECOND);
    await page.mouse.up({ button: 'right' });
    await step(page, 2);
  };
  // The log is in the hand from the start: the sleep ends at midnight and it is not fed yet.
  await hold();
  expect((await getState(page)).time).toBeCloseTo(0.753, 2);
  expect(await flags(page)).toContain('midnight.cold');
  // The press that feeds does not sleep on.
  await hold();
  expect(await flags(page)).not.toContain('midnight.cold');
  expect((await getState(page)).time).toBeCloseTo(0.76, 1);
  expect(await flags(page)).not.toContain('home.held');
});
