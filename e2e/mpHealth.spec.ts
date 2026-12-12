// Phase 9 part B2: health in rooms. The host decides for every player: a guest's fall and
// death, regeneration on the host's clock, the overlay, the respawn and the room notice.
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
  untilNet,
} from './multiplayer';

test.setTimeout(180_000);

const STONE = 3;
const STEPS_PER_S = 60;

function state(page: Page) {
  return page.evaluate(() => window.__mc.getState());
}

async function setPose(page: Page, pose: { x: number; y: number; z: number }): Promise<void> {
  await page.evaluate(async (p) => {
    window.__mc.setPlayer(p);
    await window.__mc.whenIdle();
  }, pose);
}

/** Steps one at a time until the player stands (at most 300 steps); false if it never did. */
function stepUntilGround(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    for (let i = 0; i < 300; i++) {
      window.__mc.step(1);
      if (window.__mc.getState().player.onGround) return true;
    }
    return false;
  });
}

/** A stone floor high in the sky (the host sets it, the guest gets it); its centre cell. */
async function platform(host: Page, guest: Page): Promise<{ px: number; pz: number }> {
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
  await expect
    .poll(() => guest.evaluate(([x, y, z]) => window.__mc.getBlock(x, y, z), [px, PLATFORM_Y, pz]))
    .toBe(STONE);
  return { px, pz };
}

/** A fall from `height` above the platform; returns once the player stands again. */
async function fall(page: Page, at: { px: number; pz: number }, height: number): Promise<void> {
  await setPose(page, { x: at.px + 0.5, y: PLATFORM_Y + 1 + height, z: at.pz + 0.5 });
  expect(await stepUntilGround(page)).toBe(true);
}

async function hearts(page: Page): Promise<string | null> {
  return page.locator('.health-hearts').getAttribute('data-health');
}

/**
 * A fall on one room time (Test 1c pilot): the high pose goes out with the first slice, then
 * slices of room time on every page until the player stands; the host's answer is settled.
 */
async function fallInRoom(
  room: readonly Page[],
  page: Page,
  at: { px: number; pz: number },
  height: number,
): Promise<void> {
  await setPose(page, { x: at.px + 0.5, y: PLATFORM_Y + 1 + height, z: at.pz + 0.5 });
  for (let i = 0; i < 60; i++) {
    await stepRoom(room, 6);
    if ((await state(page)).player.onGround) return;
  }
  throw new Error('the player never stood again');
}

// @nightly (Test 1c1 fallback exit, plan 6.6): flaky in targeted run 48980925355 (a doubled
// connection on the host, docs/test-1c1-report.md); its room logic is covered in the gate by
// src/net/healthNet.test.ts AC9.1–AC9.3.
test(
  'Phase 9B2 AC9.8 AC9.9: a guest falls, regenerates on the host clock, dies and respawns; the host sees the notice',
  { tag: '@nightly' },
  async ({ players }) => {
    // Test 1c pilot: one room time (`roomclock=step`) and the delivery barrier.
    const query = { mode: 'gathering', health: 'on', roomclock: 'step' };
    const host = await openTestPlayer(players, { query });
    const guest = await openTestPlayer(players, { query });
    const code = await hostRoom(host.page);
    await joinRoom(guest.page, code, { name: 'Anna' });
    const room = [host.page, guest.page];
    await alignRoom(room);
    const at = await platform(host.page, guest.page);

    // A fall of 10: the guest reports it, the host takes 6 points (AC9.9: rooms hurt).
    await fallInRoom(room, guest.page, at, 10);
    expect((await state(guest.page)).health).toBe(14);
    await expect.poll(() => hearts(guest.page)).toBe('14');
    // The host regenerates it on the room clock: 5 + 2 s for the first point.
    await stepRoom(room, 7 * STEPS_PER_S);
    expect((await state(guest.page)).health).toBe(15);

    // A fall of 30 kills: the overlay on the guest, the notice on the host.
    await fallInRoom(room, guest.page, at, 30);
    expect((await state(guest.page)).dead).toBe(true);
    const overlay = guest.page.locator('.death-overlay');
    await expect(overlay).toHaveClass(/visible/);
    await expect(overlay).toHaveText('You fell too far');
    // The overlay comes with the host's answer, the hearts with the next frame.
    await expect.poll(() => hearts(guest.page)).toBe('0');
    await untilNet(host.page, (n) => n.notices.includes('Anna fell too far'));
    // The dying guest shows its overlay, not a notice of itself.
    expect((await netOf(guest.page)).notices).not.toContain('Anna fell too far');

    // After the overlay the guest stands at the spawn with full health; the host sees it there.
    await stepRoom(room, 2 * STEPS_PER_S + 1);
    const back = await state(guest.page);
    expect(back.dead).toBe(false);
    expect(back.health).toBe(20);
    await expect(overlay).not.toHaveClass(/visible/);
    const spawn = back.player;
    expect(Math.abs(spawn.y - (PLATFORM_Y + 1))).toBeGreaterThan(1);
    await settleRoom(room);
    const seen = (await netOf(host.page)).players.find((p) => p.name === 'Anna');
    expect(
      seen ? Math.hypot(seen.x - spawn.x, seen.y - spawn.y, seen.z - spawn.z) : Infinity,
    ).toBeLessThan(0.01);
  },
);

test("Phase 9B2 AC9.3 AC9.8: the host's own death shows its overlay and the guest's notice", async ({
  players,
}) => {
  const query = { mode: 'gathering', health: 'on' };
  const host = await openTestPlayer(players, { query });
  const guest = await openTestPlayer(players, { query });
  const code = await hostRoom(host.page);
  await joinRoom(guest.page, code, { name: 'Anna' });
  const at = await platform(host.page, guest.page);
  const hostName = (await netOf(host.page)).players.find((p) => p.self)?.name;
  if (!hostName) throw new Error('no host name');

  await fall(host.page, at, 30);
  const dead = await state(host.page);
  expect(dead.dead).toBe(true);
  await expect(host.page.locator('.death-overlay')).toHaveText('You fell too far');
  await untilNet(guest.page, (n) => n.notices.includes(`${hostName} fell too far`));
  await host.page.evaluate((n) => window.__mc.step(n), 2 * STEPS_PER_S + 1);
  expect((await state(host.page)).dead).toBe(false);
  expect((await state(host.page)).health).toBe(20);
});
