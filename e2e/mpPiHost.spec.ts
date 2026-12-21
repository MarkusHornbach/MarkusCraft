// Storage 1b: the host of a room writes its Pi world; a guest never talks to the Pi.
import { decodeWorld } from '../src/save/saveFormat';
import { createWorld, getState, openMenu } from './game';
import { piQuery, piSite, saveNow } from './piSite';
import {
  expect,
  hostRoom,
  joinRoom,
  netQuery,
  openTestPlayer,
  test,
  untilNet,
} from './multiplayer';

test.setTimeout(240_000);

test("Storage 1b AC-B10: the host writes a guest's block to the Pi; the guest makes no storage request", async ({
  players,
}, info) => {
  const site = piSite(info);
  const host = await players.open();
  await openMenu(
    host.page,
    netQuery({ name: 'Hosta', seed: '1337', look: '1' }) + piQuery(site, '').replace('?', '&'),
  );
  await createWorld(host.page, { name: 'Room on the Pi' });
  expect((await getState(host.page)).save.location).toBe('pi');
  const worldId = (await getState(host.page)).world?.id ?? '';
  const code = await hostRoom(host.page);

  // The host is a real-loop page on the wall clock with its 5 s heartbeat; a guest on the step
  // clock sends no ping while nobody steps it, so under load the host dropped it (Test 2b).
  const guest = await openTestPlayer(players, { query: { name: 'Guesta', roomclock: 'wall' } });
  const guestRequests: string[] = [];
  guest.page.on('request', (request) => {
    if (request.url().includes('api/storage')) guestRequests.push(request.url());
  });
  await joinRoom(guest.page, code, { name: 'Guesta' });
  await untilNet(guest.page, (net) => net?.role === 'guest');

  // The guest places a block in the cell beside its feet, through the action layer.
  const { player } = await getState(guest.page);
  const cell = { x: Math.floor(player.x) + 1, y: Math.floor(player.y), z: Math.floor(player.z) };
  const slot = await guest.page.evaluate(() =>
    window.__mc.getState().inventory.slots.findIndex((stack) => stack !== null),
  );
  await guest.page.evaluate(
    ([c, s]) => window.__mc.submit({ kind: 'place', ...(c as object), slot: s }),
    [cell, slot] as const,
  );
  await untilNet(guest.page, (net) => net?.lastResult !== null);
  await expect
    .poll(() =>
      host.page.evaluate(([x, y, z]) => window.__mc.getBlock(x, y, z), [cell.x, cell.y, cell.z]),
    )
    .not.toBe(0);
  await saveNow(host.page);

  const answer = await host.page.request.get(`/api/storage/v1/worlds/${worldId}`, {
    headers: { 'X-MC-Site': site },
  });
  const body = (await answer.json()) as { ok: boolean; meta: unknown; chunks: unknown[] };
  expect(body.ok).toBe(true);
  const decoded = decodeWorld(body.meta, body.chunks);
  expect(decoded.ok).toBe(true);
  const blocks = decoded.ok
    ? [...decoded.value.edits.values()].flatMap((c) => [...c.values()])
    : [];
  expect(blocks.length).toBeGreaterThan(0);
  expect(guestRequests).toEqual([]);
});
