// Story 3 A4 AC4.3: the fire road in a room: a guest chooses a bowl and travels while the host stays, then the host follows. The rules' netRig tests: `src/net/travelNet.test.ts`.
import type { Page } from '@playwright/test';
import { layoutOf } from '../src/story/baseLayout';
import { KIT_ROAD } from '../src/story/testStories';
import { clickCenter, getState, setPlayer, submit } from './game';
import {
  expect,
  hostRoom,
  joinRoom,
  netOf,
  openTestPlayer,
  roomWith,
  settleRoom,
  stepRoom,
  stepRoomUntil,
  test,
  tickRoom,
} from './multiplayer';
import { type At, lookAt } from './toolsYard';

test.setTimeout(180_000);

function bowl(marker: string): At {
  const m = layoutOf(KIT_ROAD).markers.get(marker);
  if (!m) throw new Error(marker);
  return m.from;
}
const YARD = bowl('yard.fire');
const FAR = bowl('far.fire');
const ALL = ['yard', 'far', 'hall', 'west'];

const distance = (p: { x: number; z: number }, [x, , z]: At): number =>
  Math.hypot(p.x - x - 0.5, p.z - z - 0.5);

/** Where `page` sees the player of this name. */
async function seen(page: Page, name: string): Promise<{ x: number; z: number }> {
  const player = (await netOf(page)).players.find((p) => p.name === name);
  if (!player) throw new Error(`${name} is not in the room`);
  return player;
}

/** Stands beside the yard's bowl (`side` blocks east) and uses it with the mouse. */
async function useBowl(page: Page, side: number): Promise<void> {
  const [x, y, z] = YARD;
  await setPlayer(page, { x: x + 0.5 + side, y, z: z + 0.5, mode: 'walk' });
  await lookAt(page, YARD);
  await tickRoom(roomWith(page), 6);
  await clickCenter(page, 'right');
  await stepRoom(roomWith(page), 6);
}

test('Story 3 A4 AC4.3: a guest travels while the host stays; both screens are right; then the host follows', async ({
  players,
}) => {
  const { page: host } = await openTestPlayer(players, {
    query: { lab: 'story-travel', name: 'Hanna' },
  });
  await submit(host, { kind: 'selectSlot', slot: 2 });
  const { page: guest } = await openTestPlayer(players, { query: { name: 'Anna' } });
  await joinRoom(guest, await hostRoom(host));
  const room = roomWith(guest);

  // The guest works the list out itself, from the flags and blocks it knows.
  await useBowl(guest, 2);
  const { ui, respawn } = await getState(guest);
  expect(ui.road).toMatchObject({ here: 'yard', stops: ALL });
  expect(respawn).toEqual([...YARD]);
  expect((await getState(host)).ui.screen).toBe('play');

  const hostAt = (await getState(host)).player;
  await guest.locator('.road-stop[data-stop="far"]').click();
  await settleRoom(room);
  await stepRoom(room, 30);
  const there = await getState(guest);
  expect(distance(there.player, FAR)).toBeLessThan(2);
  expect([there.player.y, there.player.onGround, there.ui.screen]).toEqual([FAR[1], true, 'play']);
  expect([there.journey?.pending, there.respawn]).toEqual([0, [...FAR]]);
  expect(distance(await seen(host, 'Anna'), FAR)).toBeLessThan(2);
  // The host stood still, on its own screen and on the guest's.
  const still = (await getState(host)).player;
  expect([still.x, still.z]).toEqual([hostAt.x, hostAt.z]);
  expect((await getState(host)).journey).toBeNull();
  expect(distance(await seen(guest, 'Hanna'), YARD)).toBeLessThan(10);

  await useBowl(host, 2);
  await host.locator('.road-stop[data-stop="far"]').click();
  await settleRoom(room);
  await stepRoom(room, 30);
  expect(distance((await getState(host)).player, FAR)).toBeLessThan(2);
  expect(distance(await seen(guest, 'Hanna'), FAR)).toBeLessThan(2);
  const hall = bowl('yard.hall-fire');
  await setPlayer(host, { x: hall[0] + 1.5, y: hall[1], z: hall[2] + 0.5, mode: 'walk' });
  await settleRoom(room);
  // The host's own dark: what hunts at the target bites only when the picture is back.
  const dark = await host.evaluate(
    ([from, to]) => {
      const mc = window.__mc;
      const answer = mc.submit({ kind: 'travel', x: from[0], y: from[1], z: from[2], to: 'yard' });
      const before = mc.getState().health;
      const camp = mc.spawnCamp(3, to[0] + 5, to[2], 3, 1);
      mc.step(300);
      return { ok: answer?.ok, camp: camp !== null, before, after: mc.getState().health };
    },
    [hall, YARD] as const,
  );
  expect([dark.ok, dark.camp]).toEqual([true, true]);
  expect(dark.after).toBe(dark.before);
  await guest.evaluate(() => window.__mc.step(300));
  await settleRoom(room);
  await stepRoomUntil(
    room,
    async () => {
      const { dead, health } = await getState(host);
      return dead || (health ?? 0) < (dark.before ?? 0);
    },
    600,
    'a bite after the dark',
  );
  for (const page of [host, guest]) {
    expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
  }
});
