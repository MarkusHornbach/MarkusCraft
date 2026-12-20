// Camp 1b AC2.13, AC2.9: in `lab=campfire-respawn` the player dies in the pit and wakes beside the
// bound campfire; breaking it sends the next death to the world start; the binding is saved; the
// map shows the bound campfire.
import { expect, test } from './fixtures';
import {
  getBlock,
  getState,
  openGame,
  setBlock,
  setPlayer,
  step,
  submit,
  surfaceY,
  whenIdle,
} from './game';
import { resolved, untilReady } from './labHelpers';

const CAMPFIRE = 29;
const DEATH_STEPS = 125;
/** A campfire takes 1.5 s by hand: 90 steps; a few more for the tolerance of the clock. */
const BREAK_STEPS = 96;

async function openRespawnLab(page: import('@playwright/test').Page) {
  await page.goto('/?test=1&lab=campfire-respawn');
  await untilReady(page);
  await whenIdle(page);
  const { r } = resolved('campfire-respawn');
  const fire = { x: r.stand.x + 12, y: r.stand.y, z: r.stand.z };
  return { r, fire };
}

/** Steps the player into the pit (health 2) and through the death overlay. */
async function dieInPit(
  page: import('@playwright/test').Page,
  stand: { x: number; y: number; z: number },
) {
  await page.evaluate(() => window.__mc.setHealth(2));
  await setPlayer(page, { x: stand.x + 3.5, y: stand.y, z: stand.z + 0.5 });
  await step(page, 90);
  expect((await getState(page)).dead).toBe(true);
  await step(page, DEATH_STEPS);
  expect((await getState(page)).dead).toBe(false);
}

test('Camp 1b AC2.13: a death wakes the player beside the bound campfire, breaking it sends it to the start', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const { r, fire } = await openRespawnLab(page);
  const start = await getState(page);
  expect(start.respawn).toEqual([fire.x, fire.y, fire.z]);

  await dieInPit(page, r.stand);
  const woke = await getState(page);
  // Beside the campfire: the north side first, one block away.
  expect(woke.player.x).toBeCloseTo(fire.x + 0.5, 3);
  expect(woke.player.z).toBeCloseTo(fire.z - 0.5, 3);
  expect(woke.health).toBe(20);
  expect(woke.respawn).toEqual([fire.x, fire.y, fire.z]);

  // Break the campfire: the binding goes at once and the screen says so.
  expect(await submit(page, { kind: 'startBreak', ...fire })).toBe(true);
  await step(page, BREAK_STEPS);
  expect(await submit(page, { kind: 'break', ...fire })).toBe(true);
  await whenIdle(page);
  expect(await getBlock(page, fire.x, fire.y, fire.z)).toBe(0);
  expect((await getState(page)).respawn).toBeNull();
  await expect(page.locator('.hud-message')).toHaveText('Your respawn point is gone');

  // The next death respawns at the world start, far from the old campfire.
  await dieInPit(page, r.stand);
  const again = await getState(page);
  expect(Math.hypot(again.player.x - (fire.x + 0.5), again.player.z - fire.z)).toBeGreaterThan(8);
});

test('Camp 1b AC2.13: the binding is saved with the world', async ({ page }) => {
  await openGame(page, { save: true, mode: 'gathering', world: 'Camp save' });
  const s = await getState(page);
  const x = Math.floor(s.player.x) + 2;
  const z = Math.floor(s.player.z);
  const y = (await surfaceY(page, x, z)) + 1;
  await setBlock(page, x, y, z, CAMPFIRE);
  await setPlayer(page, { x: x + 0.5, y, z: z + 1.5 });
  expect(await submit(page, { kind: 'rest', x, y, z })).toBe(true);
  expect((await getState(page)).respawn).toEqual([x, y, z]);
  await page.evaluate(() => window.__mc.save());
  await page.reload();
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady(), null, {
    timeout: 60_000,
  });
  expect((await getState(page)).respawn).toEqual([x, y, z]);
});

test('Camp 1b AC2.9: the Map tab shows the bound campfire, and nothing before', async ({
  page,
}) => {
  await page.goto('/?test=1&lab=map');
  await untilReady(page);
  await whenIdle(page);
  await step(page, 20);
  await page.keyboard.press('KeyM');
  await expect.poll(async () => (await getState(page)).ui.tab).toBe('map');
  await step(page, 24);
  expect((await getState(page)).map?.entries.some((e) => e.kind === 'respawn')).toBe(false);
  await page.keyboard.press('KeyM');
  const s = await getState(page);
  const x = Math.floor(s.player.x) + 1;
  const z = Math.floor(s.player.z);
  const y = (await surfaceY(page, x, z)) + 1;
  await setBlock(page, x, y, z, CAMPFIRE);
  expect(await submit(page, { kind: 'rest', x, y, z })).toBe(true);
  await page.keyboard.press('KeyM');
  await expect.poll(async () => (await getState(page)).ui.tab).toBe('map');
  await step(page, 24);
  await whenIdle(page);
  const entry = (await getState(page)).map?.entries.find((e) => e.kind === 'respawn');
  expect(entry).toBeDefined();
  expect(Math.abs((entry?.dx ?? 99) - 1)).toBeLessThanOrEqual(1);
});
