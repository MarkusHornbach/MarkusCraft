// Polish 4a AC2.4: a player holding a torch lights the view of the others in a room, at night,
// both ways (a guest's light on the host's screen, the host's on a guest's).
import type { Page } from '@playwright/test';
import { PLATFORM_Y } from './game';
import { capture, centerRegion, meanLuminance } from './helpers';
import {
  expect,
  hostRoom,
  joinRoom,
  netOf,
  openTestPlayer,
  roomWith,
  stepRoom,
  tickRoomUntil,
  test,
} from './multiplayer';

test.setTimeout(240_000);

const STONE = 3;
const TORCH = 19;
const EYE = 1.62;

async function setPose(page: Page, pose: Record<string, number>): Promise<void> {
  await page.evaluate(async (p) => {
    window.__mc.setPlayer(p);
    await window.__mc.whenIdle();
  }, pose);
}

/** The slot-1 item of `page`'s player is `item`, selected. */
async function hold(page: Page, item: number): Promise<void> {
  await page.evaluate(
    async ([i]) => {
      window.__mc.submit({ kind: 'setBarSlot', slot: 0, item: i });
      window.__mc.submit({ kind: 'selectSlot', slot: 0 });
    },
    [item],
  );
}

async function selfId(page: Page): Promise<number> {
  const id = (await netOf(page)).selfId;
  if (id === null) throw new Error('not in a room');
  return id;
}

/** Until `watcher` lists player `id` with this held light level. */
async function untilHeld(watcher: Page, id: number, level: number): Promise<void> {
  await tickRoomUntil(
    roomWith(watcher),
    async () => (await netOf(watcher)).players.find((p) => p.id === id)?.held === level,
    240,
    `the held light ${level}`,
  );
  // The figure's light is drawn with the next frames.
  await stepRoom(roomWith(watcher), 6);
}

async function lum(page: Page): Promise<number> {
  await page.evaluate(() => window.__mc.whenIdle());
  const img = await capture(page);
  return meanLuminance(img, centerRegion(img, 0.15));
}

test('Polish 4a AC2.4: a torch in hand lights the others’ view in a room, both ways', async ({
  players,
}) => {
  const query = { time: '0.75' };
  const host = await openTestPlayer(players, { query: { ...query, name: 'Hal' } });
  const guest = await openTestPlayer(players, { query: { ...query, name: 'Anna' } });
  const code = await hostRoom(host.page);
  await joinRoom(guest.page, code);
  const room = roomWith(guest.page);
  const hostId = await selfId(host.page);
  const guestId = await selfId(guest.page);

  // A stone platform; the host looks at the floor 4 blocks ahead, the guest stands next to
  // that spot (1.5 to the right).
  const { player } = await host.page.evaluate(() => window.__mc.getState());
  const hx = Math.floor(player.x);
  const hz = Math.floor(player.z);
  await host.page.evaluate(
    ([x0, y, z0, stone]) => {
      for (let z = z0 - 12; z <= z0 + 2; z++) {
        for (let x = x0 - 6; x <= x0 + 6; x++) {
          window.__mc.setBlock(x, y, z, stone);
          for (let h = 1; h <= 4; h++) window.__mc.setBlock(x, y + h, z, 0);
        }
      }
    },
    [hx, PLATFORM_Y, hz, STONE],
  );
  const pitch = -Math.atan(EYE / 4);
  await setPose(host.page, { x: hx + 0.5, y: PLATFORM_Y + 1, z: hz + 0.5, yaw: 0, pitch });
  await setPose(guest.page, { x: hx + 2, y: PLATFORM_Y + 1, z: hz - 3.5, yaw: 0, pitch });
  await stepRoom(room, 6);
  await hold(host.page, STONE);
  await hold(guest.page, STONE);
  await untilHeld(host.page, guestId, 0);

  // The guest's torch lights the floor in the host's view.
  const dark = await lum(host.page);
  await hold(guest.page, TORCH);
  await untilHeld(host.page, guestId, 12);
  const lit = await lum(host.page);
  expect(lit).toBeGreaterThan(dark * 1.5);

  // And back: with stone in hand again the view is dark.
  await hold(guest.page, STONE);
  await untilHeld(host.page, guestId, 0);
  expect(await lum(host.page)).toBeLessThan(dark * 1.2);

  // The host's torch lights the guest's view the same way (the guest looks at the host's feet).
  await setPose(guest.page, { x: hx + 0.5, y: PLATFORM_Y + 1, z: hz - 5.5, yaw: Math.PI, pitch });
  await setPose(host.page, { x: hx + 2, y: PLATFORM_Y + 1, z: hz - 1.5, yaw: 0, pitch: 0 });
  await stepRoom(room, 6);
  await untilHeld(guest.page, hostId, 0);
  const guestDark = await lum(guest.page);
  await hold(host.page, TORCH);
  await untilHeld(guest.page, hostId, 12);
  expect(await lum(guest.page)).toBeGreaterThan(guestDark * 1.5);
});
