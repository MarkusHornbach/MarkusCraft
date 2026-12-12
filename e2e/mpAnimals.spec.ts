// Phase 9 part A2: creatures in a room. The host simulates; the guest draws what it sends.
import type { Page } from '@playwright/test';
import {
  expect,
  hostRoom,
  joinRoom,
  openTestPlayer,
  roomWith,
  stepRoomUntil,
  test,
} from './multiplayer';

test.setTimeout(180_000);

const query = { animals: 'on', gen: '4' };

function creatures(page: Page) {
  return page.evaluate(() => window.__mc.creatures());
}

test("Phase 9A2 AC10.6: the guest sees the spawn camp move and flee from the host's player", async ({
  players,
}) => {
  const host = await openTestPlayer(players, { query });
  const guest = await openTestPlayer(players, { query });
  await host.page.evaluate(() => window.__mc.step(3));
  const camp = (await host.page.evaluate(() => window.__mc.camps(80))).find((c) => c.id === 0);
  expect(camp?.awake).toBe(true);
  if (!camp) return;
  const code = await hostRoom(host.page);
  await joinRoom(guest.page, code);

  // Test 1c2: one room time; the creature stream is sampled on it, slice by slice.
  const room = roomWith(guest.page);

  // The spawn camp's creatures arrive on the guest.
  const ofCamp = async (page: Page) => (await creatures(page)).filter((c) => c.camp === 0);
  await stepRoomUntil(
    room,
    async () => (await ofCamp(guest.page)).length === camp.count,
    10 * 60,
    "the camp's creatures on the guest",
  );
  const first = await ofCamp(guest.page);
  // They move by themselves (the host's room ticks them on its clock).
  await stepRoomUntil(
    room,
    async () =>
      (await ofCamp(guest.page)).some((c) => {
        const f = first.find((b) => b.id === c.id);
        return f !== undefined && Math.hypot(c.x - f.x, c.z - f.z) > 0.5;
      }),
    60 * 60,
    'a creature moving on the guest',
  );

  // The host's player jumps next to one: it flees, on the guest too.
  const target = (await ofCamp(host.page))[0];
  const at = { x: target.x + 1.5, y: target.y, z: target.z };
  await host.page.evaluate(async (p) => {
    window.__mc.setPlayer({ ...p, mode: 'walk' });
    await window.__mc.whenIdle();
  }, at);
  const guestTarget = async () => (await ofCamp(guest.page)).find((c) => c.id === target.id);
  await stepRoomUntil(
    room,
    async () => (await guestTarget())?.state === 'flee',
    10 * 60,
    'the creature fleeing on the guest',
  );
  await stepRoomUntil(
    room,
    async () => {
      const c = await guestTarget();
      return c !== undefined && Math.hypot(c.x - at.x, c.z - at.z) > 5;
    },
    10 * 60,
    'the creature 5 blocks away on the guest',
  );
  // The guest draws them: they cost draw calls on its screen.
  const calls = await guest.page.evaluate(async () => {
    await window.__mc.whenIdle();
    return window.__mc.getState().render.drawCalls;
  });
  expect(calls).toBeGreaterThan(0);
});
