// Test 1c AC3.1: under the step clock (`roomclock=step`, the default in test mode) a room's
// time stands still between steps: no heartbeat drop, no regeneration, no time of day.
import type { Page } from '@playwright/test';
import { PLATFORM_Y } from './game';
import {
  expect,
  hostRoom,
  joinRoom,
  netOf,
  openTestPlayer,
  stepRoom,
  test,
  untilPeerAt,
} from './multiplayer';

test.setTimeout(180_000);

const STONE = 3;

function state(page: Page) {
  return page.evaluate(() => window.__mc.getState());
}

/** Real time passes on the page; the assertion is that the room does not notice. */
function waitWall(page: Page, ms: number): Promise<void> {
  return page.evaluate((n) => new Promise<void>((resolve) => setTimeout(resolve, n)), ms);
}

test('Test 1c AC3.1: a room held unstepped for 15 s sees no drop, no regeneration, no time change', async ({
  players,
}) => {
  const query = { mode: 'gathering', health: 'on', freeze: '0' };
  const host = await openTestPlayer(players, { query });
  const guest = await openTestPlayer(players, { query });
  await joinRoom(guest.page, await hostRoom(host.page), { name: 'Anna' });
  // A stone floor in the sky, and a fall of 10 that costs the guest 6 hearts.
  const { player } = await state(host.page);
  const px = Math.floor(player.x);
  const pz = Math.floor(player.z);
  await host.page.evaluate(
    ([x0, y, z0, stone]) => {
      for (let z = z0 - 3; z <= z0 + 3; z++) {
        for (let x = x0 - 3; x <= x0 + 3; x++) window.__mc.setBlock(x, y, z, stone);
      }
    },
    [px, PLATFORM_Y, pz, STONE],
  );
  await expect
    .poll(() =>
      guest.page.evaluate(([x, y, z]) => window.__mc.getBlock(x, y, z), [px, PLATFORM_Y, pz]),
    )
    .toBe(STONE);
  await guest.page.evaluate(
    async (p) => {
      window.__mc.setPlayer(p);
      await window.__mc.whenIdle();
    },
    { x: px + 0.5, y: PLATFORM_Y + 11, z: pz + 0.5 },
  );
  await untilPeerAt(host.page, PLATFORM_Y + 11);
  await guest.page.evaluate(() => {
    // `onGround` of the standing body is stale until the teleport has been stepped once.
    window.__mc.step(3);
    for (let i = 0; i < 300 && !window.__mc.getState().player.onGround; i++) window.__mc.step(1);
  });
  await expect.poll(async () => (await state(guest.page)).health).toBe(14);

  // The guest's own steps above sent a ping: let its pong land before the room is held still.
  await waitWall(host.page, 3_000);
  const before = {
    time: [(await state(host.page)).time, (await state(guest.page)).time],
    health: (await state(guest.page)).health,
  };
  await waitWall(host.page, 15_000);
  const after = {
    time: [(await state(host.page)).time, (await state(guest.page)).time],
    health: (await state(guest.page)).health,
  };
  expect(after).toEqual(before);
  // Nobody was dropped: the heartbeat is not checked on a clock that stands still.
  expect((await netOf(host.page)).players).toHaveLength(2);
  expect((await netOf(guest.page)).status).toBe('online');

  // The room moves with its steps: the time of day on both pages, and the first point back.
  await stepRoom([host.page, guest.page], 8 * 60);
  await expect.poll(async () => (await state(guest.page)).health).toBe(15);
  expect((await state(host.page)).time).not.toBe(before.time[0]);
  await expect.poll(async () => (await state(guest.page)).time).not.toBe(before.time[1]);
});
