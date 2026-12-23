// Language 1b AC3.3: two pages in one room, one German, one English: a finished task, a refused
// action and a chest are shown on each page in its own language.
import type { Page } from '@playwright/test';
import {
  expect,
  hostRoom,
  joinRoom,
  openTestPlayer,
  roomWith,
  settleRoom,
  test,
  tickRoom,
} from './multiplayer';

test.setTimeout(180_000);

const LOG = 5;
const CHEST = 20;
const PLANKS = 1;
const WORKBENCH = 3;
/** Its recipe opens with level 2. */
const WOODEN_AXE = 5;

function submit(page: Page, action: unknown): Promise<unknown> {
  return page.evaluate((a) => window.__mc.submit(a), action);
}

test('Language 1b AC3.3: one room, each page in its own language', async ({ players }) => {
  const host = (
    await openTestPlayer(players, {
      query: { mode: 'gathering', progress: 'fresh', name: 'Anna', lang: 'de' },
    })
  ).page;
  const guest = (await openTestPlayer(players, { query: { name: 'Ben', lang: 'en' } })).page;
  const code = await hostRoom(host);
  await joinRoom(guest, code);
  const room = roomWith(guest);

  // A chest in the air with a ledge on both sides, a player on each.
  const start = (await host.evaluate(() => window.__mc.getState())).player;
  const c = { x: Math.floor(start.x) + 2, y: Math.floor(start.y) + 3, z: Math.floor(start.z) };
  await host.evaluate(
    ([at, chest]) => {
      const mc = window.__mc;
      mc.setBlock(at.x, at.y, at.z, chest);
      for (const dx of [-2, 2]) mc.setBlock(at.x + dx, at.y - 1, at.z, 3);
    },
    [c, CHEST] as const,
  );
  await settleRoom(room);
  for (const [page, dx] of [
    [host, -2],
    [guest, 2],
  ] as const) {
    await page.evaluate(
      async ([x, y, z]) => {
        window.__mc.setPlayer({ x, y, z, yaw: 0, pitch: 0 });
        await window.__mc.whenIdle();
      },
      [c.x + 0.5 + dx, c.y, c.z + 0.5],
    );
  }
  await tickRoom(room, 6);

  // Refused: the host answers with a reason, never with words.
  for (const page of [host, guest]) await submit(page, { kind: 'craft', recipe: WOODEN_AXE });
  await settleRoom(room);
  await expect(host.locator('.hud-message')).toHaveText('Gesperrt: Stufe 2');
  await expect(guest.locator('.hud-message')).toHaveText('Locked: Level 2');

  // The host finishes "Make a workbench"; both read it, with its name.
  await host.evaluate((log) => {
    window.__mc.clearInventory();
    window.__mc.give(log, 2);
  }, LOG);
  await submit(host, { kind: 'craft', recipe: PLANKS });
  await submit(host, { kind: 'craft', recipe: WORKBENCH });
  await settleRoom(room);
  await expect(host.locator('.progress-notice')).toHaveText(
    'Aufgabe erledigt: Eine Werkbank herstellen (Anna) · +10 EP',
  );
  await expect(guest.locator('.progress-notice')).toHaveText(
    'Task done: Make a workbench (Anna) · +10 XP',
  );

  // Both open the chest: its title and who else has it open.
  for (const page of [host, guest]) {
    await submit(page, { kind: 'openChest', ...c });
    await tickRoom(room, 6);
  }
  await settleRoom(room);
  await expect(host.locator('.chest-title')).toHaveText('Truhe');
  await expect(guest.locator('.chest-title')).toHaveText('Chest');
  await expect(host.locator('.chest-viewers')).toHaveText('Auch offen: Ben');
  await expect(guest.locator('.chest-viewers')).toHaveText('Also open: Anna');
});
