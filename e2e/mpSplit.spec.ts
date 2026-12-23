// Language 1a AC1.7: a stack that another player changes while the amount picker is open closes
// the picker with a message on this screen; nothing is sent, and no item is lost.
import { chestSel, mineSel } from './splitHelpers';
import {
  expect,
  hostRoom,
  joinRoom,
  openTestPlayer,
  roomWith,
  test,
  tickRoom,
  untilNet,
} from './multiplayer';

test.setTimeout(180_000);

const STONE = 3;
const CHEST = 20;

test('Language 1a AC1.7: the other player takes from the stack: the picker closes and says so', async ({
  players,
}) => {
  const query = { mode: 'gathering' };
  const host = (await openTestPlayer(players, { query: { ...query, name: 'Anna' } })).page;
  const guest = (await openTestPlayer(players, { query: { ...query, name: 'Ben' } })).page;
  const code = await hostRoom(host);
  await joinRoom(guest, code);
  const start = (await host.evaluate(() => window.__mc.getState())).player;
  const chest = { x: Math.floor(start.x) + 2, y: Math.floor(start.y) + 3, z: Math.floor(start.z) };
  await host.evaluate(
    ({ c, id }) => {
      const mc = window.__mc;
      mc.setBlock(c.x, c.y, c.z, id);
      // A ledge each to stand on, two blocks to either side.
      for (const dx of [-2, 2]) mc.setBlock(c.x + dx, c.y - 1, c.z, 3);
      mc.clearInventory();
      mc.give(3, 64);
    },
    { c: chest, id: CHEST },
  );
  for (const [page, dx] of [
    [host, -2],
    [guest, 2],
  ] as const) {
    await expect
      .poll(() => page.evaluate((c) => window.__mc.getBlock(c.x, c.y, c.z), chest))
      .toBe(CHEST);
    await page.evaluate(
      async ([x, y, z]) => {
        window.__mc.setPlayer({ x, y, z, yaw: 0, pitch: 0 });
        await window.__mc.whenIdle();
      },
      [chest.x + 0.5 + dx, chest.y, chest.z + 0.5],
    );
  }
  await tickRoom(roomWith(guest), 6);
  await untilNet(host, (net) =>
    net.players.some((p) => !p.self && Math.abs(p.x - (chest.x + 2.5)) < 0.01),
  );
  const chestStone = (page: typeof host) =>
    page.evaluate((c) => window.__mc.getChest(c.x, c.y, c.z)?.[0]?.count ?? 0, chest);

  await host.evaluate((c) => {
    window.__mc.submit({ kind: 'quickMove', ...c, slot: 0, fromChest: false, item: 3 });
    window.__mc.submit({ kind: 'openChest', ...c });
  }, chest);
  await expect.poll(() => chestStone(guest)).toBe(64);
  await guest.evaluate((c) => window.__mc.submit({ kind: 'openChest', ...c }), chest);
  await expect(guest.locator('.chest-screen')).toBeVisible();

  // The host opens the picker; the guest takes 10 of the 64 by its own picker.
  await host.locator(chestSel(0)).click();
  await host.locator('.chest-split').click();
  await expect(host.locator('.split-count')).toHaveText('32 of 64');
  await guest.locator(chestSel(0)).click();
  await guest.locator('.chest-split').click();
  await guest.locator('.split-one').click();
  for (let i = 0; i < 9; i++) await guest.locator('.split-more').click();
  await guest.locator('.split-choose').click();
  await guest.locator(mineSel(20)).click();

  await expect.poll(() => host.evaluate(() => window.__mc.getState().ui.screen)).toBe('chest');
  expect(await host.evaluate(() => window.__mc.infoLine())).toBe('The stack has changed');
  await expect(host.locator('.chest-slot.picked')).toHaveCount(0);
  await expect.poll(() => chestStone(guest)).toBe(54);
  expect(await chestStone(host)).toBe(54);
  const slot = await guest.evaluate(() => window.__mc.getState().inventory.slots[20]);
  expect(slot).toEqual({ item: STONE, count: 10 });

  // The same with an amount chosen and waiting for its slot, seen on the guest's screen.
  await guest.locator(chestSel(0)).click();
  await guest.locator('.chest-split').click();
  await guest.locator('.split-choose').click();
  await expect(guest.locator('.slot-amount')).toHaveText('27');
  await host.locator(chestSel(0)).click();
  await host.locator('.chest-split').click();
  await host.locator('.split-choose').click();
  await host.locator(mineSel(0)).click();
  await expect(guest.locator('.slot-amount')).toHaveCount(0);
  expect(await guest.evaluate(() => window.__mc.infoLine())).toBe('The stack has changed');
  expect(await chestStone(guest)).toBe(27);
  expect(await host.evaluate(() => window.__mc.getState().inventory.slots[0])).toEqual({
    item: STONE,
    count: 27,
  });
});
