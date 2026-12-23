// Story 3 H1: the trial's yard for two pages in a room: the door the guest opens is open on both
// screens, and both read the newest word. H2: the dark, with only the guest in it. The rules' netRig tests: `src/net/trialNet.test.ts`.
import type { Page } from '@playwright/test';
import { layoutOf } from '../src/story/baseLayout';
import { signCell } from '../src/story/signs';
import { STORY_3_TRIAL } from '../src/story/story3/trial';
import { TRIAL_NEWEST } from '../src/story/story3/voices';
import { COUNT_PLACES, YARD_OPEN } from '../src/story/story3/works';
import { SpeciesId } from '../src/creatures/species';
import { MURKLING_BITE } from '../src/game/config';
import { Block } from '../src/world/blocks';
import { getBlock, getState, setPlayer, submit, whenIdle } from './game';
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
import { FIGHTS, beatYard, yardCell } from './yard';

test.setTimeout(180_000);

const TURN = '.sign-turn';
type At = readonly [number, number, number];

/** A page's player stands in a cell; the others learn it with a slice of room time. */
async function stand(page: Page, [x, y, z]: At): Promise<void> {
  await setPlayer(page, { x: x + 0.5, y, z: z + 0.5, mode: 'walk' });
  await whenIdle(page);
  await tickRoom(roomWith(page), 6);
}

function door(): At[] {
  const m = layoutOf(STORY_3_TRIAL).markers.get('yard.door');
  if (!m) throw new Error('yard.door');
  const cells: At[] = [];
  for (let y = m.from[1]; y <= m.to[1]; y++)
    for (let z = m.from[2]; z <= m.to[2]; z++)
      for (let x = m.from[0]; x <= m.to[0]; x++) cells.push([x, y, z]);
  return cells;
}

const blocksOf = (page: Page, cells: readonly At[]): Promise<number[]> =>
  Promise.all(cells.map(([x, y, z]) => getBlock(page, x, y, z)));

test("Story 3 H1 AC1.7: in a room of the trial the guest's last plate opens the yard door on both screens; both read the newest word", async ({
  players,
}) => {
  const { page: host } = await openTestPlayer(players, {
    query: { story: 'story-3-trial', ...FIGHTS },
  });
  await beatYard(host);
  const { page: guest } = await openTestPlayer(players, { query: { name: 'Anna', ...FIGHTS } });
  await joinRoom(guest, await hostRoom(host));
  const room = roomWith(guest);
  // A guest who joins for the first time has the story's start.
  expect((await getState(guest)).progress?.xp).toBe(STORY_3_TRIAL.start.xp);

  const plates = COUNT_PLACES.filter((p) => p.stood).map((p) => yardCell(`on-${p.place}`));
  const last = plates.pop();
  if (!last) throw new Error('no plate');
  await stand(host, yardCell('camp'));
  await stand(guest, [last[0] - 1, last[1], last[2]]);
  const closed = await blocksOf(host, door());
  expect(closed).not.toContain(Block.AIR);
  expect(await blocksOf(guest, door())).toEqual(closed);

  const anna = (await netOf(host)).players.find((p) => p.name === 'Anna');
  if (!anna) throw new Error('the guest is not in the room');
  await host.evaluate(([item, id]) => window.__mc.give(item, 9, id), [Block.DIRT, anna.id]);
  await settleRoom(room);
  const slot = (await getState(guest)).inventory.slots.findIndex((s) => s?.item === Block.DIRT);
  for (const [x, y, z] of plates) {
    await stand(guest, [x - 1, y, z]);
    await submit(guest, { kind: 'place', x, y, z, slot });
    await settleRoom(room);
    expect(await getBlock(host, x, y, z)).toBe(Block.DIRT);
  }
  expect((await getState(host)).flags).not.toContain(YARD_OPEN);

  await stand(guest, last);
  await stepRoom(room, 6);
  for (const page of [host, guest]) {
    expect((await getState(page)).flags).toContain(YARD_OPEN);
    expect(await blocksOf(page, door())).toEqual(door().map(() => Block.AIR));
    expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
  }

  // A guide page that is open (the chapter's first) goes away before the slate is read.
  for (const page of [host, guest]) {
    if ((await getState(page)).ui.screen !== 'guide') continue;
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await getState(page)).ui.screen).not.toBe('guide');
  }

  // The yard's slate, its page turned: nobody carries a torch.
  const slate = STORY_3_TRIAL.signs?.find((s) => s.id === 'yard-slate');
  const cell = slate && signCell(slate, layoutOf(STORY_3_TRIAL));
  if (!slate || !cell) throw new Error('yard-slate');
  const [x, y, z] = cell;
  const words = TRIAL_NEWEST[1].lines.en;
  for (const page of [host, guest]) {
    await stand(page, yardCell('camp'));
    await stand(page, [x - 1, yardCell('camp')[1], z]);
    await submit(page, { kind: 'read', x, y, z });
    await settleRoom(room);
    expect((await getState(page)).ui.sign?.page).toBe(1);
    await page.locator(TURN).click();
    const sign = (await getState(page)).ui.sign;
    expect(sign?.page).toBe(2);
    expect(sign?.lines).toEqual(words);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await getState(page)).ui.sign).toBeUndefined();
  }
});

/** The first cell of a marker of the Works. */
function worksCell(name: string): At {
  const m = layoutOf(STORY_3_TRIAL).markers.get(`works.${name}`);
  if (!m) throw new Error(name);
  return m.from;
}

const murklings = (page: Page) =>
  page.evaluate(
    (id) => window.__mc.creatures().filter((c) => c.species === id && c.state !== 'dying'),
    SpeciesId.MURKLING,
  );

test("Story 3 H2 AC2.7: a guest alone in the Undercroft sees eyes and is bitten; the host sees the guest's cup burn", async ({
  players,
}) => {
  const { page: host } = await openTestPlayer(players, {
    query: { story: 'story-3-trial', ...FIGHTS },
  });
  const { page: guest } = await openTestPlayer(players, { query: { name: 'Anna', ...FIGHTS } });
  await joinRoom(guest, await hostRoom(host));
  const room = roomWith(guest);
  const cup = worksCell('under-cup-1');
  const sun = worksCell('sun');
  // The host 200 blocks away: its own world has none of these chunks.
  await setPlayer(host, { x: sun[0] - 200, y: 100, z: sun[2], mode: 'fly' });
  await whenIdle(host);
  await stand(guest, sun);
  await stepRoomUntil(room, async () => (await murklings(guest)).length >= 4, 900, 'eyes');
  const full = (await getState(guest)).health ?? 0;
  const hostFull = (await getState(host)).health;

  // Beside the empty cup it is dark.
  await stand(guest, [cup[0], cup[1], cup[2] + 1]);
  await stepRoomUntil(
    room,
    async () => ((await getState(guest)).health ?? full) <= full - MURKLING_BITE,
    300,
    'a bite',
  );
  expect((await getState(host)).health).toBe(hostFull);

  const anna = (await netOf(host)).players.find((p) => p.name === 'Anna');
  if (!anna) throw new Error('the guest is not in the room');
  await host.evaluate(([item, id]) => window.__mc.give(item, 1, id), [Block.TORCH, anna.id]);
  await settleRoom(room);
  const slot = (await getState(guest)).inventory.slots.findIndex((s) => s?.item === Block.TORCH);
  await submit(guest, { kind: 'place', x: cup[0], y: cup[1], z: cup[2], slot });
  await stepRoom(room, 120);
  const { health } = await getState(guest);
  await stepRoom(room, 180);
  expect((await getState(guest)).health ?? 0).toBeGreaterThanOrEqual(health ?? 0);

  // The host comes: the cup burns, and the Murklings are the same ones.
  const before = (await murklings(guest)).map((c) => c.id).sort();
  await stand(host, sun);
  await stepRoom(room, 60);
  expect(await getBlock(host, ...cup)).toBe(Block.TORCH);
  expect((await murklings(host)).map((c) => c.id)).toEqual(expect.arrayContaining(before));
  for (const page of [host, guest])
    expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
});
