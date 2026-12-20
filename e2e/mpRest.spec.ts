// Camp 1b AC2.14: resting in rooms. A guest resting is announced to the host; the night is
// skipped only when every player rests; the binding survives a leave and a rejoin.
import type { Page } from '@playwright/test';
import { PLATFORM_Y } from './game';
import {
  expect,
  hostRoom,
  joinRoom,
  netOf,
  openTestPlayer,
  roomWith,
  stepRoom,
  test,
  untilNet,
} from './multiplayer';

test.setTimeout(180_000);

const STONE = 3;
const CAMPFIRE = 29;
const MORNING = 0.02;

function state(page: Page) {
  return page.evaluate(() => window.__mc.getState());
}

/** A stone floor high in the sky with a campfire beside the centre; returns the campfire cell. */
async function camp(host: Page, guest: Page): Promise<[number, number, number]> {
  const { player } = await state(host);
  const px = Math.floor(player.x);
  const pz = Math.floor(player.z);
  await host.evaluate(
    ([x0, y, z0, stone, fire]) => {
      for (let z = z0 - 3; z <= z0 + 3; z++) {
        for (let x = x0 - 3; x <= x0 + 3; x++) window.__mc.setBlock(x, y, z, stone);
      }
      window.__mc.setBlock(x0 + 2, y + 1, z0, fire);
      window.__mc.setPlayer({ x: x0 + 0.5, y: y + 1, z: z0 + 0.5 });
    },
    [px, PLATFORM_Y, pz, STONE, CAMPFIRE],
  );
  await guest.evaluate(([x, y, z]) => window.__mc.setPlayer({ x: x + 0.5, y, z: z + 0.5 }), [
    px,
    PLATFORM_Y + 1,
    pz,
  ] as const);
  await expect
    .poll(() =>
      guest.evaluate(([x, y, z]) => window.__mc.getBlock(x, y, z), [px + 2, PLATFORM_Y + 1, pz]),
    )
    .toBe(CAMPFIRE);
  return [px + 2, PLATFORM_Y + 1, pz];
}

function rest(page: Page, cell: readonly number[]) {
  return page.evaluate(([x, y, z]) => window.__mc.submit({ kind: 'rest', x, y, z }), [
    cell[0],
    cell[1],
    cell[2],
  ] as const);
}

test('Camp 1b AC2.14: the night is skipped when all rest; the binding outlives a rejoin', async ({
  players,
}) => {
  const query = { mode: 'gathering', time: '0.6' };
  const host = await openTestPlayer(players, { query });
  const guest = await openTestPlayer(players, { query });
  const code = await hostRoom(host.page);
  await joinRoom(guest.page, code, { name: 'Anna' });
  const room = roomWith(guest.page);
  const cell = await camp(host.page, guest.page);
  await stepRoom(room, 6);

  // Anna rests alone: the host sees the notice, nobody wakes to morning yet.
  await rest(guest.page, cell);
  await stepRoom(room, 12);
  await untilNet(host.page, (n) => n.notices.includes('Anna is resting'));
  expect((await state(host.page)).time).toBeGreaterThan(0.5);
  expect((await state(guest.page)).respawn).toEqual(cell);

  // The host rests too: every player rests, both screens show morning.
  await rest(host.page, cell);
  await stepRoom(room, 12);
  await expect.poll(async () => (await state(host.page)).time).toBeLessThan(MORNING + 0.05);
  await expect.poll(async () => (await state(guest.page)).time).toBeLessThan(MORNING + 0.05);

  // Anna leaves and comes back: her campfire is still bound.
  await guest.page.evaluate(() => window.__mc.net.leave());
  await joinRoom(guest.page, code, { name: 'Anna' });
  await stepRoom(roomWith(guest.page), 12);
  expect((await state(guest.page)).respawn).toEqual(cell);
  expect((await netOf(host.page)).players.some((p) => p.name === 'Anna')).toBe(true);
});
