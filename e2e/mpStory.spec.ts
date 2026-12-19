// Story rooms b: a story world played in a room, from lab points hosted through the test
// API (decision 15): `kit-all` (protection, the sign, flags, the book, the map mark) and one
// flag task of Story 1 finished by a guest. Every rule here has its netRig test in
// `src/net/storyNet.test.ts`; these check the screens' wiring.
import type { Page } from '@playwright/test';
import { Block } from '../src/world/blocks';
import { layoutOf } from '../src/story/baseLayout';
import { refCell } from '../src/story/layout';
import { STORY_1 } from '../src/story/story1/story1';
import { KIT_GUIDE } from '../src/story/testStories';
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

test.setTimeout(180_000);

/** `kit-all`'s old sign (marker `post.a`). */
const OLD_SIGN = { x: -6, y: 52, z: -6 };

function state(page: Page) {
  return page.evaluate(() => window.__mc.getState());
}

function surfaceY(page: Page, x: number, z: number): Promise<number> {
  return page.evaluate(([bx, bz]) => window.__mc.surfaceY(bx, bz), [x, z]);
}

async function setPose(
  page: Page,
  pose: { x: number; y: number; z: number; yaw?: number; pitch?: number },
): Promise<void> {
  await page.evaluate(async (p) => {
    window.__mc.setPlayer({ yaw: 0, pitch: 0, ...p });
    await window.__mc.whenIdle();
  }, pose);
}

/** The guest moves there; the pose reaches the host with one slice of room time. */
async function guestTo(
  guest: Page,
  pose: { x: number; y: number; z: number; yaw?: number; pitch?: number },
): Promise<void> {
  await setPose(guest, pose);
  await tickRoom(roomWith(guest), 6);
}

/** Submits an action on the guest and waits for the host's answer: its reason, or true. */
async function guestSubmits(guest: Page, action: unknown): Promise<true | string> {
  const before = (await netOf(guest)).lastResult?.seq ?? -1;
  await guest.evaluate((a) => window.__mc.submit(a as never), action);
  await settleRoom(roomWith(guest));
  const result = (await netOf(guest)).lastResult;
  if (!result || result.seq === before) throw new Error('the host did not answer');
  return result.ok ? true : (result.reason ?? 'refused');
}

/** The guest stands south of `kit-all`'s yard, inside its protected margin, and breaks. */
async function guestBreaksInZone(guest: Page): Promise<true | string> {
  const ground = await surfaceY(guest, 5, 7);
  await guestTo(guest, { x: 5.5, y: ground + 1, z: 6.5 });
  return guestSubmits(guest, { kind: 'startBreak', x: 5, y: ground, z: 8 });
}

/** A lab point as the host's world, one guest named Anna; both on one room time. */
async function storyRoom(players: Parameters<typeof openTestPlayer>[0], lab: string) {
  const host = await openTestPlayer(players, { query: { lab } });
  const guest = await openTestPlayer(players, { query: { name: 'Anna' } });
  expect((await state(host.page)).lab?.id).toBe(lab);
  const code = await hostRoom(host.page);
  await joinRoom(guest.page, code);
  return { host: host.page, guest: guest.page, room: roomWith(guest.page) };
}

test('Story rooms AC2.3, AC2.5: kit-all in a room: protection, the sign, the meadow opens the gate on both screens; closing keeps the story', async ({
  players,
}) => {
  const { host, guest, room } = await storyRoom(players, 'kit-all');
  // AC2.5: the guest has the host's story and flags from the welcome.
  const h0 = await state(host);
  const g0 = await state(guest);
  expect(g0.story).toEqual(h0.story);
  expect(g0.story?.id).toBe('kit-all');
  expect(g0.flags).toEqual(h0.flags);
  expect(g0.flags).toEqual([]);
  expect((await netOf(guest)).role).toBe('guest');

  // The yard is protected while the gate is shut: the guest's break is refused, its screen
  // says so.
  expect(await guestBreaksInZone(guest)).toBe('protected');
  await expect(guest.locator('.hud-message')).toHaveText('This place is protected');

  // The guest reads the old sign before the meadow: the panel shows that variant.
  const post = await surfaceY(guest, -6, -4);
  await guestTo(guest, { x: -5.5, y: post + 1, z: -3.5 });
  expect(await guestSubmits(guest, { kind: 'read', ...OLD_SIGN })).toBe(true);
  expect((await state(guest)).ui.sign).toEqual({
    ...OLD_SIGN,
    title: 'Test sign: the old sign',
    lines: ['Test text: visit the meadow first.'],
  });
  await guest.keyboard.press('Escape');
  await expect.poll(async () => (await state(guest)).ui.sign).toBeUndefined();
  // The host's screen shows the flag the guest's read set.
  expect((await state(host)).flags).toEqual(['sign.read']);
  expect((await state(guest)).flags).toEqual(['sign.read']);

  // The guest walks into the meadow (the host stays at the start): the chain follows on both
  // screens, with the book's tasks.
  const meadow = await surfaceY(guest, 0, 8);
  await guestTo(guest, { x: 0.5, y: meadow + 1, z: 8.5 });
  await stepRoom(room, 6);
  const expected = ['clue.found', 'gate.open', 'meadow.entered', 'once.open-gate', 'sign.read'];
  for (const page of [host, guest]) {
    const s = await state(page);
    expect(s.flags).toEqual(expected);
    expect([...(s.progress?.done ?? [])].sort()).toEqual([1000, 1001, 1002]);
  }

  // The gate's mark (revealed by `clue.found`) is on the guest's map.
  await guest.keyboard.press('KeyM');
  await expect.poll(async () => (await state(guest)).ui.tab).toBe('map');
  await guest.evaluate(() => window.__mc.setMapZoom(0));
  await stepRoom(room, 24);
  await guest.evaluate(() => window.__mc.whenIdle());
  const map = (await state(guest)).map;
  expect(map?.entries.filter((e) => e.kind === 'marks')).toHaveLength(1);
  await guest.keyboard.press('KeyM');
  await expect.poll(async () => (await state(guest)).ui.tab).not.toBe('map');

  // The gate is open: the same break is accepted now.
  expect(await guestBreaksInZone(guest)).toBe(true);
  expect(await host.evaluate(() => window.__mc.verifyLight())).toBe(0);
  expect(await guest.evaluate(() => window.__mc.verifyLight())).toBe(0);

  // AC2.5: closing the room leaves the host in its story world with the same flags; nothing
  // fires again (no new task, no notice of the story).
  const progressBefore = (await state(host)).progress;
  await host.evaluate(() => window.__mc.net.leave());
  await expect.poll(async () => (await netOf(host)).role).toBe('off');
  await host.evaluate(async () => {
    window.__mc.step(6);
    await window.__mc.whenIdle();
  });
  const after = await state(host);
  expect(after.story?.id).toBe('kit-all');
  expect(after.flags).toEqual(expected);
  expect(after.progress?.done).toEqual(progressBefore?.done);
  expect(after.progress?.xp).toBe(progressBefore?.xp);
});

test('Story rooms AC2.4: Story 1 point D in a room: the guest lights the beacon; the task and the notice on both screens', async ({
  players,
}) => {
  const { host, guest } = await storyRoom(players, 'story1-d');
  const cup = refCell('beacon.cup', layoutOf(STORY_1));
  if (!cup) throw new Error('no marker beacon.cup');
  const [x, y, z] = cup;
  expect((await state(guest)).flags).toEqual((await state(host)).flags);
  expect((await state(guest)).flags).not.toContain('beacon.lit');

  // The guest gets a torch from the host's test tools and stands where the scenario stands.
  const anna = (await netOf(host)).players.find((p) => p.name === 'Anna');
  if (!anna) throw new Error('the guest is not in the room');
  await host.evaluate(([item, id]) => window.__mc.give(item, 1, id), [Block.TORCH, anna.id]);
  await settleRoom(roomWith(guest));
  const slot = (await state(guest)).inventory.slots.findIndex((s) => s?.item === Block.TORCH);
  expect(slot).toBeGreaterThanOrEqual(0);
  expect(slot).toBeLessThan(9);
  await guestTo(guest, { x: x + 0.5, y, z: z - 0.5, pitch: -Math.PI / 2 });
  // The host's screen first shows the notices of the tasks the lab point starts with.
  await stepRoomUntil(
    roomWith(guest),
    async () => (await state(host)).progress?.notice === null,
    3600,
    "the lab point's notices",
  );

  // Placing the torch in the cup lights the beacon: the flag task is done for both and its
  // notice names the guest; the story's line shows on both screens.
  expect(await guestSubmits(guest, { kind: 'place', x, y, z, slot })).toBe(true);
  const line = 'Task done: Light the Greyhorn beacon (Anna) · +10 XP';
  for (const page of [host, guest]) {
    await expect.poll(async () => (await state(page)).flags).toContain('beacon.lit');
    expect((await state(page)).progress?.done).toContain(1005);
    await expect.poll(async () => (await state(page)).progress?.notice).toBe(line);
    await expect(page.locator('.pickup-notice')).toHaveText('The Greyhorn beacon burns again.');
  }
  expect(await host.evaluate(() => window.__mc.verifyLight())).toBe(0);
  expect(await guest.evaluate(() => window.__mc.verifyLight())).toBe(0);
});

test("Guide 1a AC4.4: a guest's hint opens the level for host and guest; a finished chapter opens the panel on the guest", async ({
  players,
}) => {
  const { host, guest, room } = await storyRoom(players, 'guide-quest');
  expect((await state(guest)).story?.id).toBe('kit-guide');
  // A hint of a chapter not reached is refused by the host.
  expect(await guestSubmits(guest, { kind: 'hint', task: 1002 })).toBe('locked');
  expect(await guestSubmits(guest, { kind: 'hint', task: 1001 })).toBe(true);
  await stepRoom(room, 6);
  for (const page of [host, guest]) {
    expect((await state(page)).flags).toContain('guide.hint.1001.1');
  }
  // The host finishes the chapter: the guest's screen opens the next chapter's page.
  const m = layoutOf(KIT_GUIDE).markers.get('pad.w6');
  if (!m) throw new Error('pad.w6');
  await host.evaluate(
    (c) => window.__mc.submit({ kind: 'place', x: c[0], y: c[1], z: c[2], slot: 0 }),
    [m.from[0], m.from[1], m.from[2]],
  );
  await stepRoomUntil(room, async () => (await state(guest)).ui.screen === 'guide', 120);
  expect((await state(guest)).ui.guide?.title).toBe('Test chapter: second');
  expect((await state(host)).ui.guide?.title).toBe('Test chapter: second');
});
