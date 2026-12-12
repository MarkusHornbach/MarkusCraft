// Test 1c: one room time and the delivery barrier. Under `roomclock=step` a room's time stands
// still between steps (AC3.1); `settleRoom` waits until every sent message was handled.
import type { Page } from '@playwright/test';
import { PLATFORM_Y } from './game';
import {
  alignRoom,
  expect,
  hostRoom,
  joinRoom,
  netOf,
  openTestPlayer,
  settleRoom,
  stepRoom,
  test,
  badConnections,
  unequalLinks,
} from './multiplayer';

test.setTimeout(180_000);

const STONE = 3;
const STEP_QUERY = { mode: 'gathering', health: 'on', freeze: '0', roomclock: 'step' };

function state(page: Page) {
  return page.evaluate(() => window.__mc.getState());
}

/** Real time passes on the page; the assertion is that the room does not notice. */
function waitWall(page: Page, ms: number): Promise<void> {
  return page.evaluate((n) => new Promise<void>((resolve) => setTimeout(resolve, n)), ms);
}

/** A host and a guest on the step clock, one room time, settled. */
async function stepRoomOfTwo(players: Parameters<typeof openTestPlayer>[0]) {
  const host = await openTestPlayer(players, { query: STEP_QUERY });
  const guest = await openTestPlayer(players, { query: STEP_QUERY });
  await joinRoom(guest.page, await hostRoom(host.page), { name: 'Anna' });
  const room = [host.page, guest.page];
  await alignRoom(room);
  return { host: host.page, guest: guest.page, room };
}

test('Test 1c AC3.1: a room held unstepped for 15 s sees no drop, no regeneration, no time change', async ({
  players,
}) => {
  const { host, guest, room } = await stepRoomOfTwo(players);
  // A stone floor in the sky, and a fall of 10 that costs the guest 6 hearts.
  const { player } = await state(host);
  const px = Math.floor(player.x);
  const pz = Math.floor(player.z);
  await host.evaluate(
    ([x0, y, z0, stone]) => {
      for (let z = z0 - 3; z <= z0 + 3; z++) {
        for (let x = x0 - 3; x <= x0 + 3; x++) window.__mc.setBlock(x, y, z, stone);
      }
    },
    [px, PLATFORM_Y, pz, STONE],
  );
  await settleRoom(room);
  expect(
    await guest.evaluate(([x, y, z]) => window.__mc.getBlock(x, y, z), [px, PLATFORM_Y, pz]),
  ).toBe(STONE);
  await guest.evaluate(
    async (p) => {
      window.__mc.setPlayer(p);
      await window.__mc.whenIdle();
    },
    { x: px + 0.5, y: PLATFORM_Y + 11, z: pz + 0.5 },
  );
  // Slices of room time until the guest stands: its high pose reaches the host first.
  for (let i = 0; i < 60 && !(await state(guest)).player.onGround; i++) await stepRoom(room, 6);
  expect((await state(guest)).player.onGround).toBe(true);
  expect((await state(guest)).health).toBe(14);

  const before = {
    time: [(await state(host)).time, (await state(guest)).time],
    roomTime: await guest.evaluate(() => window.__mc.net.roomTime()),
    health: (await state(guest)).health,
  };
  await waitWall(host, 15_000);
  await settleRoom(room);
  const after = {
    time: [(await state(host)).time, (await state(guest)).time],
    roomTime: await guest.evaluate(() => window.__mc.net.roomTime()),
    health: (await state(guest)).health,
  };
  expect(after).toEqual(before);
  // Nobody was dropped: the heartbeat is not checked on a clock that stands still.
  expect((await netOf(host)).players).toHaveLength(2);
  expect((await netOf(guest)).status).toBe('online');

  // The room moves with its steps: regeneration (5 + 2 s) and the time of day on both pages.
  await stepRoom(room, 8 * 60);
  expect((await state(guest)).health).toBe(15);
  expect((await state(host)).time).not.toBe(before.time[0]);
  expect((await state(guest)).time).not.toBe(before.time[1]);
  const times = await Promise.all(room.map((p) => p.evaluate(() => window.__mc.net.roomTime())));
  expect(times[1]).toBe(times[0]);
});

test('Test 1c: the barrier sees a message in flight and waits until it was handled', async ({
  players,
}) => {
  const { host, guest, room } = await stepRoomOfTwo(players);
  const read = (page: Page) =>
    page.evaluate(() => ({ self: window.__mc.net.selfId(), links: window.__mc.net.links() }));
  const guestBefore = await read(guest);
  expect(unequalLinks([await read(host), guestBefore])).toEqual([]);
  // The host changes a block and hands the message out in the same task: what it sent is
  // more than the guest had handled before.
  const hostAfter = await host.evaluate(() => {
    const p = window.__mc.getState().player;
    window.__mc.setBlock(Math.floor(p.x) + 2, Math.floor(p.y) + 3, Math.floor(p.z), 3);
    window.__mc.net.flush();
    return { self: window.__mc.net.selfId(), links: window.__mc.net.links() };
  });
  expect(unequalLinks([hostAfter, guestBefore])).toHaveLength(1);
  await settleRoom(room);
  const [h, g] = [await read(host), await read(guest)];
  expect(unequalLinks([h, g])).toEqual([]);
  // The guest has handled everything the host had sent when the barrier began.
  const sentThen = hostAfter.links.find((l) => l.peer === g.self)?.sent ?? Infinity;
  expect(g.links.find((l) => l.peer === h.self)?.received).toBeGreaterThanOrEqual(sentThen);
});

test('Test 1c2 AC2.8: the connection guard refuses a link with two open connections', () => {
  const link = (open: number, connections = open) => ({
    peer: 'g',
    sent: 4,
    received: 6,
    connections,
    open,
  });
  // One open connection, a closed one (a guest that left) and a rejoin are accepted.
  expect(badConnections([{ self: 'h', links: [link(1)] }])).toEqual([]);
  expect(badConnections([{ self: 'h', links: [link(0, 1)] }])).toEqual([]);
  expect(badConnections([{ self: 'h', links: [link(1, 2)] }])).toEqual([]);
  // Two open wrappers of one channel: named with page, peer and counts.
  const bad = badConnections([{ self: 'h', links: [link(2)] }]);
  expect(bad).toHaveLength(1);
  expect(bad[0]).toContain('page h');
  expect(bad[0]).toContain('2 open connection(s) to g');
  expect(bad[0]).toContain('sent 4, received 6');
});
