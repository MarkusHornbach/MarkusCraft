// Phase 9 part E2: guarded shafts in a room. A Cragkeeper of the host's sim lunges at a
// guest: the guest sees the telegraph and the dash, its hearts fall, and salve moss heals it.
import type { Page } from '@playwright/test';
import {
  eatInRoom,
  expect,
  hostRoom,
  joinRoom,
  netOf,
  openTestPlayer,
  roomWith,
  settleRoom,
  stepRoomUntil,
  test,
  tickRoom,
} from './multiplayer';

test.setTimeout(240_000);

const query = { animals: 'on', gen: '4', mode: 'gathering', health: 'on' };
const CRAGKEEPER = 4;
const SALVE_MOSS = 276;
const STONE = 3;
const AIR = 0;

interface Row {
  id: number;
  species: number;
  x: number;
  z: number;
  state: string;
  drawn: object | null;
}

function creatures(page: Page): Promise<Row[]> {
  return page.evaluate(() => window.__mc.creatures());
}

function hearts(page: Page): Promise<string | null> {
  return page.locator('.health-hearts').getAttribute('data-health');
}

async function setPose(
  page: Page,
  pose: { x: number; y: number; z: number; yaw?: number; pitch?: number },
): Promise<void> {
  await page.evaluate(async (p) => {
    window.__mc.setPlayer(p);
    await window.__mc.whenIdle();
  }, pose);
}

/** Watches every frame how far the guest has ever drawn a Cragkeeper's telegraph and dash. */
async function watchLunge(page: Page): Promise<void> {
  await page.evaluate((species) => {
    const w = window as unknown as { telegraph: number; dash: number };
    w.telegraph = 0;
    w.dash = 0;
    const look = () => {
      for (const row of window.__mc.creatures()) {
        if (row.species !== species || !row.drawn) continue;
        w.telegraph = Math.max(w.telegraph, row.drawn.telegraph);
        w.dash = Math.max(w.dash, row.drawn.dash);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, CRAGKEEPER);
}

function seen(page: Page, key: 'telegraph' | 'dash'): Promise<number> {
  return page.evaluate((k) => (window as unknown as Record<string, number>)[k], key);
}

test('Phase 9E2 AC12.7: a guest sees the telegraph and the dash, is struck, and salve moss heals it', async ({
  players,
}) => {
  const host = await openTestPlayer(players, { query });
  const guest = await openTestPlayer(players, { query });
  const code = await hostRoom(host.page);
  await joinRoom(guest.page, code, { name: 'Anna' });
  const guestId = (await netOf(guest.page)).selfId;
  if (guestId === null) throw new Error('the guest has no id');
  // Test 1c2: the guard runs on the room time, slice by slice with the barrier.
  const room = roomWith(guest.page);
  await watchLunge(guest.page);

  // A flat open pit next to the guest (the host's blocks reach the guest), a guard test
  // camp's chamber at its middle, the host 20 blocks away out of the guard's sight.
  const g = (await guest.page.evaluate(() => window.__mc.getState())).player;
  const cx = Math.floor(g.x) + 6;
  const cz = Math.floor(g.z);
  const floor = Math.floor(g.y);
  await host.page.evaluate(
    ([cx, cz, floor, stone, air]) => {
      for (let x = cx - 8; x <= cx + 8; x++) {
        for (let z = cz - 6; z <= cz + 8; z++) {
          window.__mc.setBlock(x, floor - 1, z, stone);
          for (let y = floor; y <= floor + 5; y++) window.__mc.setBlock(x, y, z, air);
        }
      }
    },
    [cx, cz, floor, STONE, AIR],
  );
  await setPose(host.page, { x: cx - 20.5, y: floor + 8, z: cz + 0.5 });
  await settleRoom(room);
  expect(
    await guest.page.evaluate(
      ([x, y, z]) => window.__mc.getBlock(x, y, z),
      [cx + 8, floor - 1, cz],
    ),
  ).toBe(STONE);
  // The guest first stands out of the guard's reach (9 north), until it draws the guard:
  // a creature new to a guest shows only 300 ms late.
  const spot = { x: cx - 2 + 0.5 + 4.8, y: floor, z: cz + 2.5, yaw: Math.PI / 2 };
  await setPose(guest.page, { ...spot, z: spot.z - 8 });
  // The host's pose and the guest's go out before the guard comes.
  await tickRoom(room, 6);
  await host.page.evaluate(([x, y, z]) => window.__mc.spawnGuardCamp(x, y, z, 1), [cx, floor, cz]);
  await stepRoomUntil(
    room,
    async () =>
      (await creatures(guest.page)).filter((c) => c.species === CRAGKEEPER && c.drawn !== null)
        .length === 1,
    20 * 60,
    'the guard drawn on the guest',
  );
  // Then it stands still with a gap of 4 east of the guard's home (cx − 2, cz + 2).
  await setPose(guest.page, spot);

  // It telegraphs and dashes on the guest's screen; the dash takes 5 points.
  await stepRoomUntil(
    room,
    async () => (await seen(guest.page, 'telegraph')) > 0.5,
    30 * 60,
    'the telegraph',
  );
  await stepRoomUntil(
    room,
    async () => (await seen(guest.page, 'dash')) === 1,
    30 * 60,
    'the dash',
  );
  await stepRoomUntil(room, async () => (await hearts(guest.page)) !== '20', 30 * 60, 'the strike');
  const struck = Number(await hearts(guest.page));
  expect(struck).toBeLessThanOrEqual(15);

  // Out of the pit, far from the guard; then salve moss from the host heals it by 12.
  await setPose(guest.page, { x: cx - 30.5, y: floor + 8, z: cz + 0.5 });
  const before = Number(await hearts(guest.page));
  await host.page.evaluate(([item, p]) => window.__mc.give(item, 1, p), [SALVE_MOSS, guestId]);
  await expect
    .poll(() => guest.page.evaluate(() => window.__mc.getState().inventory.slots[0]?.item))
    .toBe(SALVE_MOSS);
  await eatInRoom(guest.page);
  await expect
    .poll(() => guest.page.evaluate(() => window.__mc.getState().inventory.slots[0]))
    .toBeNull();
  await expect.poll(async () => Number(await hearts(guest.page))).toBe(Math.min(20, before + 12));
});
