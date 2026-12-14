// Phase 9 part C2: hunting in a room. The host decides every hit (with a look back at what
// the guest drew); the guest sees the tint and the fall and gets the drops of its kill.
import type { Page } from '@playwright/test';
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

test.setTimeout(240_000);

const query = { animals: 'on', gen: '4', mode: 'gathering', health: 'on' };
const RAW_MEAT = 268;
const TUFT = 271;
const ANTLER_SPEAR = 272;
const SNARLSTUMP = 3;
const STONE_SWORD = 274;

interface Row {
  id: number;
  species: number;
  camp: number;
  x: number;
  y: number;
  z: number;
  state: string;
  health: number | null;
}

function creatures(page: Page): Promise<Row[]> {
  return page.evaluate(() => window.__mc.creatures());
}

/**
 * Watches the guest's drawing of one creature every frame: whether it was ever drawn red,
 * and how far it ever fell over.
 */
async function watchFx(page: Page, id: number): Promise<void> {
  await page.evaluate((cid) => {
    const w = window as unknown as { fx: { hurt: boolean; fall: number } };
    w.fx = { hurt: false, fall: 0 };
    const look = () => {
      const row = window.__mc.creatures().find((c) => c.id === cid);
      if (row?.drawn) {
        w.fx.hurt ||= row.drawn.hurt;
        w.fx.fall = Math.max(w.fx.fall, row.drawn.fall);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, id);
}

/** True once the spawn camp's creatures reach the guest. */
function campOnGuest(page: Page): () => Promise<boolean> {
  return async () => (await creatures(page)).some((c) => c.camp === 0);
}

function fx(page: Page): Promise<{ hurt: boolean; fall: number }> {
  return page.evaluate(() => (window as unknown as { fx: { hurt: boolean; fall: number } }).fx);
}

/**
 * The guest stands two blocks from the creature as it draws it, aims and presses the break
 * input once; returns the host's answer. A creature that fled out of the guest's reach
 * meanwhile is tried again (the host's rewind covers 600 ms). Test 1c2: the pose goes out
 * with a slice of room time before the aim; the answer is read over a settled room.
 */
async function guestHit(
  room: readonly Page[],
  page: Page,
  id: number,
): Promise<{ ok: boolean; reason: string | null }> {
  let last: { ok: boolean; reason: string | null } = { ok: false, reason: 'none' };
  for (let attempt = 0; attempt < 12; attempt++) {
    // Balance 1a: the screen keeps its own cooldown and buffers an early press; `tickRoom`
    // passes no simulated time, so step the room until the guest's weapon is ready.
    await stepRoomUntil(
      room,
      async () => (await page.evaluate(() => window.__mc.attackCooldown())).readyInMs === 0,
      120,
      "the guest's cooldown",
    );
    const c = (await creatures(page)).find((k) => k.id === id);
    if (!c) throw new Error(`creature ${id} is gone`);
    let aimed = false;
    for (const [dx, dz] of [
      [0, 2],
      [2, 0],
      [0, -2],
      [-2, 0],
    ]) {
      await page.evaluate(
        async (p) => {
          window.__mc.setPlayer({ ...p, mode: 'walk' });
          await window.__mc.whenIdle();
        },
        { x: c.x + dx, y: c.y, z: c.z + dz },
      );
      // A slice of room time sends the pose to the host before the hit goes out.
      await tickRoom(room, 6);
      await page.evaluate((cid) => window.__mc.aimAt(cid), id);
      const target = await page.evaluate(() => window.__mc.target());
      aimed = target.kind === 'creature' && target.id === id;
      if (aimed) break;
    }
    if (!aimed) continue;
    const before = (await netOf(page)).lastResult?.seq ?? -1;
    // On a guest the answer comes from the host later: `hit` itself returns null.
    await page.evaluate(() => window.__mc.hit());
    await settleRoom(room);
    const result = (await netOf(page)).lastResult;
    if (!result || result.seq === before) continue;
    last = { ok: result.ok, reason: result.reason };
    if (result.ok) return last;
  }
  return last;
}

test("Phase 9C2 AC9.4, AC9.2: a guest's hits in a room: the host decides, the guest sees the tint and the fall and gets the drops", async ({
  players,
}) => {
  const host = await openTestPlayer(players, { query });
  const guest = await openTestPlayer(players, { query });
  const code = await hostRoom(host.page);
  await joinRoom(guest.page, code);
  const guestId = (await netOf(guest.page)).selfId;
  if (guestId === null) throw new Error('the guest has no id');
  // Test 1c2: the hunt runs on the room time, slice by slice with the barrier.
  const room = roomWith(guest.page);
  await guest.page.evaluate(() => window.__mc.clearInventory());

  // The spawn camp's Tufthops reach the guest.
  await stepRoomUntil(room, campOnGuest(guest.page), 20 * 60, 'the camp on the guest');
  const prey = (await creatures(guest.page)).find((c) => c.camp === 0);
  if (!prey) throw new Error('no creature at the spawn camp');
  await watchFx(guest.page, prey.id);

  // A hand hit: the host lowers its health; the guest draws it red.
  const first = await guestHit(room, guest.page, prey.id);
  expect(first).toEqual({ ok: true, reason: null });
  expect((await creatures(host.page)).find((c) => c.id === prey.id)?.health).toBe(3);
  await stepRoomUntil(room, async () => (await fx(guest.page)).hurt, 60, 'the tint');
  expect((await fx(guest.page)).fall).toBe(0);

  // With a spear from the host, the next hit kills: the guest draws the fall, then the
  // creature goes; the drops are the guest's.
  await host.page.evaluate(([item, p]) => window.__mc.give(item, 1, p), [ANTLER_SPEAR, guestId]);
  await settleRoom(room);
  expect(
    await guest.page.evaluate(() => window.__mc.getState().inventory.slots[0]?.item ?? null),
  ).toBe(ANTLER_SPEAR);
  const kill = await guestHit(room, guest.page, prey.id);
  expect(kill).toEqual({ ok: true, reason: null });
  await stepRoomUntil(room, async () => (await fx(guest.page)).fall > 0, 60, 'the fall');
  await stepRoomUntil(
    room,
    async () => !(await creatures(guest.page)).some((c) => c.id === prey.id),
    10 * 60,
    'the creature gone on the guest',
  );
  const slots = await guest.page.evaluate(() => window.__mc.getState().inventory.slots);
  const count = (item: number) => slots.reduce((n, s) => n + (s?.item === item ? s.count : 0), 0);
  expect(count(RAW_MEAT)).toBe(1);
  expect(count(TUFT)).toBe(4);
  // The host's own inventory got nothing.
  const hostSlots = await host.page.evaluate(() => window.__mc.getState().inventory.slots);
  expect(hostSlots.some((s) => s?.item === TUFT)).toBe(false);
});

test("Phase 9C2 AC9.4: the host's own hit in a room tints the creature on the guest's screen", async ({
  players,
}) => {
  const host = await openTestPlayer(players, { query });
  const guest = await openTestPlayer(players, { query });
  const code = await hostRoom(host.page);
  await joinRoom(guest.page, code);
  const room = roomWith(guest.page);
  await stepRoomUntil(room, campOnGuest(guest.page), 20 * 60, 'the camp on the guest');
  const prey = (await creatures(host.page)).find((c) => c.camp === 0);
  if (!prey) throw new Error('no creature at the spawn camp');
  await watchFx(guest.page, prey.id);
  // The host hits through its own session: its sim decides at once.
  let done = false;
  for (let attempt = 0; attempt < 12 && !done; attempt++) {
    const c = (await creatures(host.page)).find((k) => k.id === prey.id);
    if (!c) throw new Error('the creature is gone');
    await host.page.evaluate(
      async (p) => {
        window.__mc.setPlayer({ ...p, mode: 'walk' });
        await window.__mc.whenIdle();
      },
      { x: c.x, y: c.y, z: c.z + 2 },
    );
    await host.page.evaluate((id) => window.__mc.aimAt(id), prey.id);
    const result = await host.page.evaluate(() => window.__mc.hit());
    done = result?.ok === true;
  }
  expect(done).toBe(true);
  await stepRoomUntil(room, async () => (await fx(guest.page)).hurt, 60, 'the tint');
  expect((await creatures(host.page)).find((c) => c.id === prey.id)?.health).toBe(3);
});

test("Balance 1b AC2.5: a guest's held attack lands at the sword's cooldown on the host, never refused early", async ({
  players,
}) => {
  const host = await openTestPlayer(players, { query });
  const guest = await openTestPlayer(players, { query });
  const code = await hostRoom(host.page);
  await joinRoom(guest.page, code);
  const guestId = (await netOf(guest.page)).selfId;
  if (guestId === null) throw new Error('the guest has no id');
  const room = roomWith(guest.page);
  await guest.page.evaluate(() => window.__mc.clearInventory());
  await host.page.evaluate(([item, p]) => window.__mc.give(item, 1, p), [STONE_SWORD, guestId]);
  await settleRoom(room);

  // A strong Snarlstump (tier 2: 40 health) three blocks beyond the guest; it stands its
  // ground once fighting (no knockback after the opening hit), so the aim holds.
  const h = (await host.page.evaluate(() => window.__mc.getState())).player;
  const g = (await guest.page.evaluate(() => window.__mc.getState())).player;
  const d = Math.hypot(g.x - h.x, g.z - h.z) || 1;
  await host.page.evaluate(
    ([species, x, z]) => window.__mc.spawnCamp(species, x, z, 1, 2),
    [SNARLSTUMP, g.x + ((g.x - h.x) / d) * 3, g.z + ((g.z - h.z) / d) * 3],
  );
  const stump = async () => (await creatures(guest.page)).find((c) => c.species === SNARLSTUMP);
  await stepRoomUntil(
    room,
    async () => {
      const c = await stump();
      return c !== undefined && c.state !== 'idle' && c.state !== 'wander';
    },
    20 * 60,
    'the Snarlstump in the fight',
  );
  const id = (await stump())?.id;
  if (id === undefined) throw new Error('no Snarlstump');
  const healthOnHost = async () =>
    (await creatures(host.page)).find((c) => c.id === id)?.health ?? null;
  const start = await healthOnHost();
  expect(start).toBe(40);

  // Hold the break input on it; every slice turns the view to its drawn centre again.
  await guest.page.evaluate((cid) => window.__mc.aimAt(cid), id);
  await guest.page.mouse.move(480, 270);
  await guest.page.mouse.down();
  const answers = new Map<number, string>();
  // 36 slices of 6 steps = 3.6 s: the press, then a hit at each 650 ms ready time (six in
  // all, 36 of its 40 health: it never dies here).
  for (let slice = 0; slice < 36; slice++) {
    await guest.page.evaluate((cid) => window.__mc.aimAt(cid), id);
    await stepRoom(room, 6);
    const r = (await netOf(guest.page)).lastResult;
    if (r) answers.set(r.seq, r.ok ? 'ok' : (r.reason ?? 'none'));
  }
  await guest.page.mouse.up();
  await settleRoom(room);
  const reasons = [...answers.values()];
  // At least five hits went out (one each 39 steps), and the host took every one.
  expect(reasons.length).toBeGreaterThanOrEqual(5);
  expect(reasons.filter((r) => r !== 'ok')).toEqual([]);
  expect(await healthOnHost()).toBe(40 - 6 * reasons.length);
});

test("Polish 3 AC4.6: a guest's hit: its frame shows the host's health at once with a number; another guest reads the same", async ({
  players,
}) => {
  const host = await openTestPlayer(players, { query });
  const guest = await openTestPlayer(players, { query });
  const other = await openTestPlayer(players, { query });
  const code = await hostRoom(host.page);
  await joinRoom(guest.page, code);
  await joinRoom(other.page, code);
  const room = roomWith(guest.page);
  await guest.page.evaluate(() => window.__mc.clearInventory());
  await stepRoomUntil(room, campOnGuest(guest.page), 20 * 60, 'the camp on the guest');
  await stepRoomUntil(room, campOnGuest(other.page), 20 * 60, 'the camp on the other guest');
  const prey = (await creatures(guest.page)).find((c) => c.camp === 0);
  if (!prey) throw new Error('no creature at the spawn camp');

  // A hand hit: the answer carries the creature's health; the frame and the number at once.
  expect(await guestHit(room, guest.page, prey.id)).toEqual({ ok: true, reason: null });
  const onHost = (await creatures(host.page)).find((c) => c.id === prey.id)?.health;
  expect(onHost).toBe(3);
  await stepRoom(room, 1);
  const frame = await guest.page.evaluate(() => window.__mc.targetFrame());
  expect(frame).toMatchObject({ id: prey.id, name: 'Tufthop', health: 3, max: 4 });
  expect(await guest.page.evaluate(() => window.__mc.floatNumbers())).toContainEqual({
    text: '-1',
    kind: 'hit',
  });

  // The other guest looks at it: the rows told it the same health.
  await stepRoomUntil(
    room,
    async () => {
      const c = (await creatures(other.page)).find((k) => k.id === prey.id);
      if (!c) return false;
      await other.page.evaluate(
        async (p) => {
          window.__mc.setPlayer({ ...p, mode: 'walk' });
          await window.__mc.whenIdle();
        },
        { x: c.x, y: c.y, z: c.z + 3 },
      );
      await other.page.evaluate((cid) => window.__mc.aimAt(cid), prey.id);
      // The frame follows the look with the room's next step (never a page stepped alone).
      const f = await other.page.evaluate(() => window.__mc.targetFrame());
      return f !== null && f.id === prey.id;
    },
    10 * 60,
    "the other guest's frame",
  );
  expect(await other.page.evaluate(() => window.__mc.targetFrame())).toMatchObject({
    id: prey.id,
    health: 3,
    max: 4,
  });
});
