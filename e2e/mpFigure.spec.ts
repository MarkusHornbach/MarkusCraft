// Phase 6 part D, step 12: the player figure of the others — looks, motion, swing, belt.
import type { Page } from '@playwright/test';
import { PLATFORM_Y } from './game';
import { type Region, capture, diffShare, meanColor } from './helpers';
import { findSites } from './sites';
import {
  type Player,
  expect,
  hostRoom,
  joinRoom,
  netOf,
  openTestPlayer,
  roomWith,
  stepRoom,
  stepRoomUntil,
  tickRoomUntil,
  test,
  testQuery,
  untilNet,
} from './multiplayer';

test.setTimeout(240_000);

const STONE = 3;
/** Pixels per block at one block's distance (75° vertical field of view, 540 px high). */
const FOCAL = 270 / Math.tan((37.5 * Math.PI) / 180);
const EYE = 1.62;
const DEG = Math.PI / 180;

type Anim = { leftArm: number; rightArm: number; leftLeg: number; rightLeg: number };
interface Sample {
  t: number;
  anim: (Anim & { bodyYaw: number; headYaw: number; headPitch: number }) | null;
  busy: boolean;
}

function state(page: Page) {
  return page.evaluate(() => window.__mc.getState());
}

async function setPose(
  page: Page,
  pose: { x?: number; y?: number; z?: number; yaw?: number; pitch?: number },
): Promise<void> {
  await page.evaluate(async (p) => {
    window.__mc.setPlayer(p);
    await window.__mc.whenIdle();
  }, pose);
}

/**
 * The figure of player `id` as `page` drew it after each of `steps` single steps of room
 * time (Test 1c2: the figures move on the room clock, so they are sampled by room steps,
 * `t` in room milliseconds). `during` runs before each step (a held key, a released one).
 */
async function sampleFigure(
  room: readonly Page[],
  page: Page,
  id: number,
  steps: number,
): Promise<Sample[]> {
  const out: Sample[] = [];
  for (let i = 0; i < steps; i++) {
    await stepRoom(room, 1);
    const p = (await netOf(page)).players.find((q) => q.id === id);
    out.push({ t: ((i + 1) * 1000) / 60, anim: p?.anim ?? null, busy: p?.busy ?? false });
  }
  return out;
}

/** Room steps of the interpolation delay (100 ms) plus one slice: a sent pose is drawn. */
const DRAW_STEPS = 12;

/**
 * Room time (without simulating) until `check` holds for what `page` draws: a pose set by
 * the test goes out and is drawn after the interpolation delay (Test 1c2).
 */
async function untilDrawn(
  page: Page,
  check: (net: Awaited<ReturnType<typeof netOf>>) => boolean,
): Promise<void> {
  await tickRoomUntil(roomWith(page), async () => check(await netOf(page)), 120, 'the drawing');
}

async function selfId(page: Page): Promise<number> {
  const id = (await netOf(page)).selfId;
  if (id === null) throw new Error('not in a room');
  return id;
}

/** The screen region of a box `distance` blocks ahead, `dx` to the right, by heights. */
function region(distance: number, dx0: number, dx1: number, low: number, high: number): Region {
  const top = Math.round(270 - (FOCAL * (high - EYE)) / distance);
  const bottom = Math.round(270 - (FOCAL * (low - EYE)) / distance);
  const left = Math.round(480 + (FOCAL * dx0) / distance);
  const right = Math.round(480 + (FOCAL * dx1) / distance);
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** A stone platform around the host's cell; the host stands on it facing −z. */
async function platform(host: Page): Promise<{ hx: number; hz: number }> {
  const { player } = await state(host);
  const hx = Math.floor(player.x);
  const hz = Math.floor(player.z);
  await host.evaluate(
    ([x0, y, z0, stone]) => {
      for (let z = z0 - 10; z <= z0 + 2; z++) {
        for (let x = x0 - 5; x <= x0 + 5; x++) {
          window.__mc.setBlock(x, y, z, stone);
          for (let h = 1; h <= 4; h++) window.__mc.setBlock(x, y + h, z, 0);
        }
      }
    },
    [hx, PLATFORM_Y, hz, STONE],
  );
  await setPose(host, { x: hx + 0.5, y: PLATFORM_Y + 1, z: hz + 0.5, yaw: 0, pitch: 0 });
  return { hx, hz };
}

/** Waits until `page` draws player `id` at this place. */
async function untilDrawnAt(page: Page, id: number, x: number, z: number): Promise<void> {
  await untilDrawn(page, (n) => {
    const p = n.players.find((q) => q.id === id);
    return p !== undefined && Math.abs(p.renderX - x) < 0.01 && Math.abs(p.renderZ - z) < 0.01;
  });
  await page.evaluate(() => window.__mc.whenIdle());
}

const LIMBS = ['leftArm', 'rightArm', 'leftLeg', 'rightLeg'] as const;

test('Phase 6 AC12.4, AC12.8: three guests, draw calls, the look and the belt', async ({
  players,
}) => {
  const host = await openTestPlayer(players, { query: { name: 'Hal', look: '1' } });
  const guests: Player[] = [];
  for (const [name, look] of [
    ['Pia', '3'],
    ['Quin', '3'],
    ['Rex', '6'],
  ]) {
    // Only the host's picture is measured.
    guests.push(await openTestPlayer(players, { unseen: true, query: { name, look } }));
  }
  const code = await hostRoom(host.page);
  for (const g of guests) await joinRoom(g.page, code);
  const { hx, hz } = await platform(host.page);
  const ids = await Promise.all(guests.map((g) => selfId(g.page)));
  // AC12.8: the host lists the looks; the two guests of look 3 have different slots.
  const listed = (await netOf(host.page)).players;
  expect(ids.map((id) => listed.find((p) => p.id === id)?.look)).toEqual([3, 3, 6]);
  const slots = ids.map((id) => listed.find((p) => p.id === id)?.slot);
  expect(slots[0]).not.toBe(slots[1]);
  // The guests stand in a row 4 blocks in front of the host, facing it.
  const row = [-1.5, 0, 1.5];
  for (const [i, g] of guests.entries()) {
    await setPose(g.page, {
      x: hx + 0.5 + row[i],
      y: PLATFORM_Y + 1,
      z: hz - 3.5,
      yaw: Math.PI,
      pitch: 0,
    });
  }
  // Test 1c2: the poses go out and are drawn after the interpolation delay of room time.
  for (const [i, id] of ids.entries())
    await untilDrawnAt(host.page, id, hx + 0.5 + row[i], hz - 3.5);
  // All three drawn, standing still (their limbs at rest), before the picture is taken.
  await untilDrawn(host.page, (n) =>
    ids.every((id) => {
      const a = n.players.find((p) => p.id === id)?.anim;
      return a !== null && a !== undefined && a.leftLeg === 0 && a.rightArm === 0;
    }),
  );
  await host.page.evaluate(() => window.__mc.whenIdle());
  const image = await capture(host.page);
  const withFigures = (await state(host.page)).render.drawCalls;
  // Look 3 (Pebble): a grey top; the region is the figure's own left of the vest.
  const top = meanColor(image, region(4, -1.5 + 0.1, -1.5 + 0.2, 0.95, 1.3));
  const pebble = [150, 146, 136].map((c) => c * 0.8);
  expect(Math.abs(top.r - pebble[0])).toBeLessThan(30);
  expect(Math.abs(top.g - pebble[1])).toBeLessThan(30);
  expect(Math.abs(top.b - pebble[2])).toBeLessThan(30);
  // The belts (beside the buckle) show each guest's slot colour.
  const belt = (dx: number): ReturnType<typeof meanColor> =>
    meanColor(image, region(4, dx + 0.09, dx + 0.21, 0.71, 0.78));
  const colours = [belt(-1.5), belt(0)];
  const dominant = (c: ReturnType<typeof meanColor>): string =>
    c.b > c.r + 40 && c.b > c.g + 10
      ? 'blue'
      : c.g > c.r + 30 && c.g > c.b + 30
        ? 'green'
        : c.r > c.g + 40 && c.r > c.b + 40
          ? 'red'
          : c.r > c.b + 60 && c.g > c.b + 40
            ? 'yellow'
            : 'none';
  const slotColour = ['red', 'blue', 'green', 'yellow'];
  expect(colours.map(dominant), JSON.stringify({ colours, top })).toEqual([
    slotColour[slots[0] ?? 0],
    slotColour[slots[1] ?? 0],
  ]);
  // AC12.4: three other players add at most six draw calls. Each guest moves 300 blocks away
  // and generates a whole new view there; `whenIdle` on the guest would wait for all of it,
  // which took the test past its 240 s limit on a slow runner (13 of 20 runs, Test 2b). Only the
  // host's picture is measured, so the guest is not waited for.
  for (const g of guests) await g.page.evaluate((x) => window.__mc.setPlayer({ x }), hx + 300.5);
  for (const id of ids) {
    await untilDrawn(
      host.page,
      (n) => (n.players.find((p) => p.id === id)?.renderX ?? 0) > hx + 200,
    );
  }
  await host.page.evaluate(() => window.__mc.whenIdle());
  const without = (await state(host.page)).render.drawCalls;
  expect(withFigures - without).toBeGreaterThan(0);
  expect(withFigures - without).toBeLessThanOrEqual(6);
});

test('Phase 6 AC12.5: a walking guest swings its legs, and they come to rest', async ({
  players,
}) => {
  const host = await openTestPlayer(players, { query: { name: 'Hal', look: '1' } });
  const guest = await openTestPlayer(players, { query: { name: 'Pia', look: '7' } });
  await joinRoom(guest.page, await hostRoom(host.page));
  const { hx, hz } = await platform(host.page);
  const id = await selfId(guest.page);
  // The guest stands 3 blocks in front of the host and walks across its view.
  await setPose(guest.page, {
    x: hx - 2.5,
    y: PLATFORM_Y + 1,
    z: hz - 2.5,
    yaw: -Math.PI / 2,
    pitch: 0,
  });
  const room = roomWith(guest.page);
  await untilDrawnAt(host.page, id, hx - 2.5, hz - 2.5);
  for (const sample of await sampleFigure(room, host.page, id, 18)) {
    for (const limb of LIMBS) expect(sample.anim?.[limb]).toBe(0);
  }
  await guest.page.keyboard.down('KeyW');
  // During the walk (at most 1 s of room time): the legs swing in opposite directions.
  const legs = async () => {
    const a = (await netOf(host.page)).players.find((q) => q.id === id)?.anim;
    return a ? a.leftLeg * a.rightLeg < 0 && Math.abs(a.leftLeg) > 0.2 : false;
  };
  await stepRoomUntil(room, legs, 60, 'the legs swinging');
  // The picture moves with the next slice of the walk.
  // Room time stands still between slices: each picture is of one settled moment.
  const first = await capture(host.page);
  await stepRoom(room, 6);
  const second = await capture(host.page);
  // The guest's legs, wherever it is on its way across the view.
  expect(diffShare(first, second, region(3, -2.8, 2.8, 0.05, 0.65))).toBeGreaterThan(0.01);
  await guest.page.keyboard.up('KeyW');
  // Within 0.5 s of room time after the stop (plus the interpolation delay) the limbs rest.
  await stepRoom(room, 36);
  const rest = (await netOf(host.page)).players.find((q) => q.id === id)?.anim;
  for (const limb of LIMBS) expect(Math.abs(rest?.[limb] ?? 1)).toBeLessThan(0.01);
});

test('Phase 6 AC12.6: head and body follow the host turning and looking down', async ({
  players,
}) => {
  const host = await openTestPlayer(players, { query: { name: 'Hal', look: '1' } });
  const guest = await openTestPlayer(players, { query: { name: 'Pia', look: '2' } });
  await joinRoom(guest.page, await hostRoom(host.page));
  await platform(host.page);
  await untilDrawn(guest.page, (n) => {
    const a = n.players.find((p) => p.host)?.anim;
    return a !== null && a !== undefined && Math.abs(a.bodyYaw) < 1e-6;
  });
  await setPose(host.page, { yaw: 90 * DEG, pitch: -0.6 });
  await untilDrawn(guest.page, (n) => {
    const h = n.players.find((p) => p.host);
    const a = h?.anim;
    if (!a) return false;
    return (
      Math.abs(a.headYaw) <= 45 * DEG + 1e-6 &&
      Math.abs(a.bodyYaw) >= 45 * DEG - 1e-6 &&
      Math.abs(a.headPitch + 0.6) < 0.01
    );
  });
});

test('Phase 6 AC12.7: busy breaking swings the arm; one placed block one swing', async ({
  players,
}) => {
  const host = await openTestPlayer(players, {
    query: { name: 'Hal', look: '1', mode: 'gathering' },
  });
  const guest = await openTestPlayer(players, { query: { name: 'Pia', look: '4' } });
  await joinRoom(guest.page, await hostRoom(host.page));
  const id = await selfId(guest.page);
  // The guest holds break on a log.
  const { tree } = await findSites(guest.page);
  await setPose(guest.page, {
    x: tree.stand.x + 0.5,
    y: tree.stand.y,
    z: tree.stand.z + 0.5,
    yaw: tree.yaw,
    pitch: 0,
  });
  const room = roomWith(guest.page);
  await guest.page.mouse.move(480, 270);
  await guest.page.mouse.down();
  // Busy reaches the host's figure after the interpolation delay; then 1.3 s of samples.
  await stepRoomUntil(
    room,
    async () => (await netOf(host.page)).players.find((p) => p.id === id)?.busy === true,
    60,
    'the guest busy on the host',
  );
  const samples = await sampleFigure(room, host.page, id, 78);
  await guest.page.mouse.up();
  await stepRoom(room, DRAW_STEPS);
  // The right arm changes sign at least twice within one second.
  let best = 0;
  for (const [i, from] of samples.entries()) {
    let changes = 0;
    let last = Math.sign(from.anim?.rightArm ?? 0);
    for (const s of samples.slice(i + 1)) {
      if (s.t - from.t > 1000) break;
      const sign = Math.sign(s.anim?.rightArm ?? 0);
      if (sign !== 0 && last !== 0 && sign !== last) changes++;
      if (sign !== 0) last = sign;
    }
    best = Math.max(best, changes);
  }
  expect(samples.every((s) => s.busy)).toBe(true);
  expect(best).toBeGreaterThanOrEqual(2);
  await untilDrawn(host.page, (n) => n.players.find((p) => p.id === id)?.busy === false);
});

test('Phase 6 AC12.7: in Creative one placed block gives one swing on the other player', async ({
  players,
}) => {
  const host = await openTestPlayer(players, { query: { name: 'Hal', look: '1' } });
  const guest = await openTestPlayer(players, { query: { name: 'Pia', look: '4' } });
  await joinRoom(guest.page, await hostRoom(host.page));
  const { hx, hz } = await platform(host.page);
  const room = roomWith(guest.page);
  // The platform's edits are the host's: their swing ends before the place.
  await stepRoomUntil(
    room,
    async () => (await netOf(guest.page)).players.find((p) => p.host)?.anim?.rightArm === 0,
    120,
    "the host's arm at rest",
  );
  await host.page.evaluate(
    ([x, y, z]) => window.__mc.submit({ kind: 'place', x, y, z, slot: 2 }),
    [hx + 2, PLATFORM_Y + 1, hz - 2],
  );
  const samples = await sampleFigure(room, guest.page, 1, 90);
  let swings = 0;
  let moving = false;
  let first = -1;
  let last = -1;
  for (const s of samples) {
    const now = (s.anim?.rightArm ?? 0) !== 0;
    if (now && !moving) swings++;
    if (now && first < 0) first = s.t;
    if (now) last = s.t;
    moving = now;
  }
  expect(swings).toBe(1);
  // One swing lasts 300 ms of room time (samples one step apart).
  expect(last - first).toBeLessThan(300 + 2 * (1000 / 60));
  expect(samples.at(-1)?.anim?.rightArm).toBe(0);
});

test('Phase 6 AC12.10: an identity of Part B joins with the look of its key, unchanged', async ({
  players,
}) => {
  const host = await openTestPlayer(players, { query: { name: 'Hal', look: '1' } });
  const code = await hostRoom(host.page);
  const key = 'c3' + '5a'.repeat(15);
  const stored = JSON.stringify({ key, name: 'Old' });
  const guest = await players.open();
  await guest.page.addInitScript(
    ([k, text]) => {
      // Only before the first load: later loads must see what the page stored.
      if (window.sessionStorage.getItem('seeded') === null) {
        window.sessionStorage.setItem('seeded', '1');
        window.localStorage.setItem(k, text);
      }
    },
    ['markuscraft.player.v1', stored] as const,
  );
  await guest.page.goto(`/${testQuery()}`);
  await guest.page.waitForFunction(() => window.__mc?.isReady(), null, { timeout: 60_000 });
  const expected = 1 + (parseInt(key.slice(0, 2), 16) % 8);
  expect((await state(guest.page)).player).toMatchObject({
    name: 'Old',
    choice: 0,
    look: expected,
  });
  await joinRoom(guest.page, code);
  const id = await selfId(guest.page);
  await untilNet(host.page, (n) => n.players.find((p) => p.id === id)?.look === expected);
  expect(
    await guest.page.evaluate(() => window.localStorage.getItem('markuscraft.player.v1')),
  ).toBe(stored);
});

test('Phase 6 AC12.11: the figure sheet', async ({ players }) => {
  const host = await openTestPlayer(players, { query: { look: '1' } });
  await host.page.evaluate(() => window.__mc.figureSheet());
  await expect(host.page.locator('.figure-sheet')).toHaveScreenshot('figure-sheet.png');
});
