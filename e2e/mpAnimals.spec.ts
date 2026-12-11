// Phase 9 part A2: creatures in a room. The host simulates; the guest draws what it sends.
import type { Page } from '@playwright/test';
import { expect, hostRoom, joinRoom, openTestPlayer, test } from './multiplayer';

test.setTimeout(180_000);

// Creatures reach a guest as a stream on the room clock (a guest hides them after 2 s
// without news): the creature specs keep the wall clock (Test 1c report, "Decisions and deviations").
const query = { animals: 'on', gen: '4', roomclock: 'wall' };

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

  // The spawn camp's creatures arrive on the guest.
  const ofCamp = async (page: Page) => (await creatures(page)).filter((c) => c.camp === 0);
  await expect
    .poll(async () => (await ofCamp(guest.page)).length, { timeout: 15_000 })
    .toBe(camp.count);
  const first = await ofCamp(guest.page);
  // They move by themselves (the host's room ticks them on its clock).
  await expect
    .poll(
      async () =>
        (await ofCamp(guest.page)).filter((c) => {
          const f = first.find((b) => b.id === c.id);
          return f !== undefined && Math.hypot(c.x - f.x, c.z - f.z) > 0.5;
        }).length,
      { timeout: 30_000 },
    )
    .toBeGreaterThan(0);

  // The host's player jumps next to one: it flees, on the guest too.
  const target = (await ofCamp(host.page))[0];
  const at = { x: target.x + 1.5, y: target.y, z: target.z };
  await host.page.evaluate(async (p) => {
    window.__mc.setPlayer({ ...p, mode: 'walk' });
    await window.__mc.whenIdle();
  }, at);
  await expect
    .poll(async () => (await ofCamp(guest.page)).find((c) => c.id === target.id)?.state, {
      timeout: 15_000,
    })
    .toBe('flee');
  await expect
    .poll(
      async () => {
        const c = (await ofCamp(guest.page)).find((k) => k.id === target.id);
        return c ? Math.hypot(c.x - at.x, c.z - at.z) : 0;
      },
      { timeout: 15_000 },
    )
    .toBeGreaterThan(5);
  // The guest draws them: they cost draw calls on its screen.
  const calls = await guest.page.evaluate(async () => {
    await window.__mc.whenIdle();
    return window.__mc.getState().render.drawCalls;
  });
  expect(calls).toBeGreaterThan(0);
});
