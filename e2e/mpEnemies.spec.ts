// Phase 9 part D2: enemies in a room. The host's sim chases and strikes every member; a
// guest sees the wind-up as it arrives, its hearts fall, and the host sees its death.
import type { Page } from '@playwright/test';
import {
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
  untilNet,
} from './multiplayer';

test.setTimeout(240_000);

const query = { animals: 'on', gen: '4', mode: 'gathering', health: 'on' };
const SNARLSTUMP = 3;
const STONE_SWORD = 274;
/** Balance 1: the stone sword's reach + the tolerance + the host's rewind slack. */
const SWORD_LIMIT = 3 + 0.5 + 0.5;
/** A tier-1 Snarlstump's box width. */
const SNARL_WIDTH = 0.9;
const FIGHTING = ['chase', 'windup', 'recover', 'hurt'];

interface Row {
  id: number;
  species: number;
  x: number;
  y: number;
  z: number;
  state: string;
  tier: number;
}

function creatures(page: Page): Promise<Row[]> {
  return page.evaluate(() => window.__mc.creatures());
}

function hearts(page: Page): Promise<string | null> {
  return page.locator('.health-hearts').getAttribute('data-health');
}

/** Watches every frame how far the guest has ever drawn a Snarlstump wound up. */
async function watchWindup(page: Page): Promise<void> {
  await page.evaluate((species) => {
    const w = window as unknown as { windup: number };
    w.windup = 0;
    const look = () => {
      for (const row of window.__mc.creatures()) {
        if (row.species === species && row.drawn) w.windup = Math.max(w.windup, row.drawn.windup);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, SNARLSTUMP);
}

test('Phase 9D2 AC12.7: a guest sees the wind-up, is struck, dies; the host sees "Anna lost a fight"', async ({
  players,
}) => {
  const host = await openTestPlayer(players, { query });
  const guest = await openTestPlayer(players, { query });
  const code = await hostRoom(host.page);
  await joinRoom(guest.page, code, { name: 'Anna' });
  // Test 1c2: the fight runs on the room time, slice by slice with the barrier.
  const room = roomWith(guest.page);
  await watchWindup(guest.page);

  // A tier-1 Snarlstump camp three blocks beyond the guest, on the far side from the host.
  const h = (await host.page.evaluate(() => window.__mc.getState())).player;
  const g = (await guest.page.evaluate(() => window.__mc.getState())).player;
  const dx = g.x - h.x;
  const dz = g.z - h.z;
  const d = Math.hypot(dx, dz) || 1;
  const camp = { x: g.x + (dx / d) * 3, z: g.z + (dz / d) * 3 };
  await host.page.evaluate(
    ([species, x, z]) => window.__mc.spawnCamp(species, x, z, 1, 1),
    [SNARLSTUMP, camp.x, camp.z],
  );
  // The guest gets it with its tier.
  const stumps = async () => (await creatures(guest.page)).filter((c) => c.species === SNARLSTUMP);
  await stepRoomUntil(room, async () => (await stumps()).length === 1, 20 * 60, 'the camp');
  expect((await stumps())[0]?.tier).toBe(1);

  // It winds up on the guest's screen, then the slam takes 2 points.
  const windup = () => guest.page.evaluate(() => (window as unknown as { windup: number }).windup);
  await stepRoomUntil(room, async () => (await windup()) > 0.5, 30 * 60, 'the wind-up');
  await stepRoomUntil(room, async () => (await hearts(guest.page)) === '18', 30 * 60, 'a slam');

  // Standing still, ten slams kill: the overlay on the guest, the notice on the host.
  const overlay = guest.page.locator('.death-overlay');
  await stepRoomUntil(
    room,
    async () => (await overlay.getAttribute('class'))?.includes('visible') === true,
    90 * 60,
    'the death overlay',
  );
  await expect(overlay).toHaveText('You lost a fight');
  await untilNet(host.page, (n) => n.notices.includes('Anna lost a fight'));
  expect((await netOf(guest.page)).notices).not.toContain('Anna lost a fight');
  // The fight on the dead guest ended at once on the host.
  const stump = (await creatures(host.page)).find((c) => c.species === SNARLSTUMP);
  expect(stump?.state).not.toBe('windup');
});

/** The guest's last answer from the host, after `before` (a seq), or null. */
async function answerAfter(
  page: Page,
  before: number,
): Promise<{ ok: boolean; reason: string | null } | null> {
  const result = (await netOf(page)).lastResult;
  if (!result || result.seq === before) return null;
  return { ok: result.ok, reason: result.reason };
}

test("Balance 1b AC2.5: a guest's sword hit on a camp of 2 pulls both onto the guest on host and guest; from beyond the sword's reach it is refused", async ({
  players,
}) => {
  const host = await openTestPlayer(players, { query });
  const guest = await openTestPlayer(players, { query });
  const code = await hostRoom(host.page);
  await joinRoom(guest.page, code, { name: 'Anna' });
  const guestId = (await netOf(guest.page)).selfId;
  if (guestId === null) throw new Error('the guest has no id');
  const room = roomWith(guest.page);
  await guest.page.evaluate(() => window.__mc.clearInventory());
  await host.page.evaluate(([item, p]) => window.__mc.give(item, 1, p), [STONE_SWORD, guestId]);
  await settleRoom(room);

  // A tier-1 camp of 2 eight blocks beyond the guest; the host walks off the other way.
  const h = (await host.page.evaluate(() => window.__mc.getState())).player;
  const g = (await guest.page.evaluate(() => window.__mc.getState())).player;
  const dx = g.x - h.x;
  const dz = g.z - h.z;
  const d = Math.hypot(dx, dz) || 1;
  const ux = dx / d;
  const uz = dz / d;
  await host.page.evaluate(
    async (p) => {
      window.__mc.setPlayer({ ...p, mode: 'walk' });
      await window.__mc.whenIdle();
    },
    { x: h.x - ux * 30, y: h.y + 20, z: h.z - uz * 30 },
  );
  await host.page.evaluate(
    ([species, x, z]) => window.__mc.spawnCamp(species, x, z, 2, 1),
    [SNARLSTUMP, g.x + ux * 8, g.z + uz * 8],
  );
  const stumps = async (page: Page) =>
    (await creatures(page)).filter((c) => c.species === SNARLSTUMP);
  await stepRoomUntil(
    room,
    async () => (await stumps(guest.page)).length === 2,
    20 * 60,
    'the camp',
  );
  const [a, b] = await stumps(guest.page);

  // Beyond the sword's reach (a box gap of the limit + 0.5): the host refuses `reach`.
  const far = SWORD_LIMIT + 0.5 + SNARL_WIDTH / 2;
  await guest.page.evaluate(
    async (p) => {
      window.__mc.setPlayer({ ...p, mode: 'walk' });
      await window.__mc.whenIdle();
    },
    { x: a.x - ux * far, y: a.y, z: a.z - uz * far },
  );
  await tickRoom(room, 6);
  const before = (await netOf(guest.page)).lastResult?.seq ?? -1;
  await guest.page.evaluate((id) => window.__mc.submit({ kind: 'hit', creature: id }), a.id);
  await tickRoom(room, 6);
  expect(await answerAfter(guest.page, before)).toEqual({ ok: false, reason: 'reach' });

  // Within the sword's reach (2.5 from the drawn centre, whichever side aims): accepted.
  let hit: { ok: boolean; reason: string | null } | null = null;
  for (let attempt = 0; attempt < 12 && !hit?.ok; attempt++) {
    await stepRoomUntil(
      room,
      async () => (await guest.page.evaluate(() => window.__mc.attackCooldown())).readyInMs === 0,
      120,
      "the guest's cooldown",
    );
    const c = (await stumps(guest.page)).find((k) => k.id === a.id);
    if (!c) throw new Error('the Snarlstump is gone');
    let aimed = false;
    for (const [ox, oz] of [
      [-ux * 2.5, -uz * 2.5],
      [uz * 2.5, -ux * 2.5],
      [-uz * 2.5, ux * 2.5],
      [ux * 2.5, uz * 2.5],
    ]) {
      await guest.page.evaluate(
        async (p) => {
          window.__mc.setPlayer({ ...p, mode: 'walk' });
          await window.__mc.whenIdle();
        },
        { x: c.x + ox, y: c.y, z: c.z + oz },
      );
      await tickRoom(room, 6);
      await guest.page.evaluate((id) => window.__mc.aimAt(id), a.id);
      const target = await guest.page.evaluate(() => window.__mc.target());
      aimed = target.kind === 'creature' && target.id === a.id;
      if (aimed) break;
    }
    if (!aimed) continue;
    const seq = (await netOf(guest.page)).lastResult?.seq ?? -1;
    await guest.page.evaluate(() => window.__mc.hit());
    await settleRoom(room);
    hit = await answerAfter(guest.page, seq);
  }
  expect(hit).toEqual({ ok: true, reason: null });

  // Both mates fight the guest: on the host (the host stands far off) and on the guest.
  for (const page of [host.page, guest.page]) {
    await stepRoomUntil(
      room,
      async () => {
        const rows = await stumps(page);
        return [a.id, b.id].every((id) =>
          FIGHTING.includes(rows.find((r) => r.id === id)?.state ?? ''),
        );
      },
      10 * 60,
      'both Snarlstumps in the fight',
    );
  }
});
