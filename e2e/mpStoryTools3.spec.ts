// Story 3 H5 (AC5.6): `kit-tools` for two pages in a room: the guest pulls, the door opens on both
// screens; the guest takes the lamp. The rules' netRig tests: `src/net/leverNet.test.ts`.
import type { Page } from '@playwright/test';
import { Block } from '../src/world/blocks';
import { getBlock, getState, setPlayer, whenIdle } from './game';
import {
  expect,
  hostRoom,
  joinRoom,
  openTestPlayer,
  roomWith,
  settleRoom,
  stepRoom,
  test,
  tickRoom,
} from './multiplayer';
import { type At, lookAt, toolsCell } from './toolsYard';

test.setTimeout(180_000);

const LEVER = toolsCell('lever');
const ASKING = toolsCell('asking');
const DOOR = toolsCell('door');
const LOOSE = toolsCell('loose');

async function stand(page: Page, [x, y, z]: At): Promise<void> {
  await setPlayer(page, { x: x + 0.5, y, z: z + 0.5, mode: 'walk' });
  await whenIdle(page);
  await tickRoom(roomWith(page), 6);
}

test('Story 3 H5 AC5.6: in a room the guest pulls both levers: the door opens and the layer appears for both', async ({
  players,
}) => {
  const { page: host } = await openTestPlayer(players, { query: { story: 'kit-tools' } });
  const { page: guest } = await openTestPlayer(players, { query: { name: 'Anna' } });
  await joinRoom(guest, await hostRoom(host));
  const room = roomWith(guest);
  const both = async ([x, y, z]: At) => [
    await getBlock(host, x, y, z),
    await getBlock(guest, x, y, z),
  ];
  await stand(guest, toolsCell('stand'));
  const press = async (cell: At, button: 'left' | 'right') => {
    await lookAt(guest, cell);
    await guest.mouse.move(480, 270);
    await guest.mouse.down({ button });
    await stepRoom(room, 6);
    await guest.mouse.up({ button });
    await stepRoom(room, 6);
    await settleRoom(room);
  };
  await press(LEVER, 'right');
  expect(await both(LEVER)).toEqual([Block.LEVER_UP, Block.LEVER_UP]);
  await press(ASKING, 'right');
  expect(await both(DOOR)).toEqual([Block.AIR, Block.AIR]);
  await press(LOOSE, 'left');
  expect(await both(LOOSE)).toEqual([Block.AIR, Block.AIR]);
  const bag = (await getState(guest)).inventory.slots;
  expect(bag.some((s) => s?.item === Block.KEEPERS_LAMP_LIT)).toBe(true);
  await stepRoom(room, 6);
  for (const page of [host, guest]) {
    const s = await getState(page);
    expect(s.flags).toContain('door.open');
    expect(s.radar?.layers.find((l) => l.key === 'iron')?.state).toBe('revealed');
    expect(await page.evaluate(() => window.__mc.verifyLight())).toBe(0);
  }
});
