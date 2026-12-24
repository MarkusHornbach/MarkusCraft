// Story 3 H10 AC10.5: a guest who leaves with the Tor key leaves it in the cellar's chest, and it can be fetched again.
import { expect, it } from 'vitest';
import { countItems } from '../items/inventory';
import { Item } from '../items/items';
import { KEY_FOUND } from '../story/story3/eightStones';
import { STORY_3 } from '../story/story3/story3';
import { landMarker } from '../testing/landSite';
import { Rig } from '../testing/netRig';
import { Block } from '../world/blocks';

const chest = landMarker('stones.key-chest').from;
const first = landMarker('stones.cellar-first').from;

it('AC10.5: the key goes back to the cellar’s chest, the flag stays, the next player fetches it', async () => {
  const rig = new Rig({
    story: STORY_3,
    mode: 'gathering',
    timeouts: false,
    hostChunks: 1,
    hostCenter: [Math.floor(chest[0] / 16), Math.floor(chest[2] / 16)],
    storyState: { flags: new Set(['vault.read']), last: [] },
  });
  await rig.open();
  // In the cellar, the chest and a wall's stone in reach.
  const inCellar = {
    x: (chest[0] + first[0]) / 2 + 0.5,
    y: landMarker('stones.cellar').from[1],
    z: landMarker('stones.cellar').from[2] + 0.5,
    yaw: 0,
    pitch: 0,
  };
  rig.hostPose = { ...inCellar };
  const g = rig.guest();
  expect(await rig.join(g)).toBeNull();
  g.client.setPose(inCellar, rig.net.nowMs, true);
  await rig.run(300);

  const at = { x: chest[0], y: chest[1], z: chest[2] };
  const inChest = (): number =>
    countItems(rig.world.stateFor(Block.CHEST, ...chest)?.slots ?? [], Item.TOR_KEY);
  const has = (slots: Parameters<typeof countItems>[0]): number => countItems(slots, Item.TOR_KEY);
  expect([inChest(), rig.host.flags.has(KEY_FOUND)]).toEqual([1, false]);

  g.client.submit({ kind: 'openChest', ...at });
  await rig.run(200);
  g.client.submit({ kind: 'takeAll', ...at });
  await rig.run(300);
  g.client.submit({ kind: 'closeChest' });
  await rig.run(200);
  expect([inChest(), has(g.client.record.slots)]).toEqual([0, 1]);
  expect(rig.host.flags.has(KEY_FOUND)).toBe(true);

  // Both are back on the path, far from the chest, when the guest leaves: the key is not gone with it.
  const away = { ...inCellar, x: inCellar.x - 40, y: 52 };
  rig.hostPose = { ...away };
  g.client.setPose(away, rig.net.nowMs, true);
  await rig.run(300);
  g.client.leave();
  await rig.run(300);
  expect(inChest()).toBe(1);
  expect(rig.host.guestEntries().map((e) => has(e.record.slots))).toEqual([0]);
  expect(rig.host.flags.has(KEY_FOUND)).toBe(true);

  rig.hostPose = { ...inCellar };
  await rig.run(200);
  rig.host.local.submit({ kind: 'openChest', ...at });
  await rig.run(200);
  rig.host.local.submit({ kind: 'takeAll', ...at });
  await rig.run(200);
  expect([inChest(), has(rig.host.hostRecord.slots)]).toEqual([0, 1]);
});
