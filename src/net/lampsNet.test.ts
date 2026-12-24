// Story 3 H9 AC9.5: the three keepers' lamps of the Old Cut stay three, whatever two players do and who leaves.
import { expect, it } from 'vitest';
import type { Action } from '../actions/actions';
import { countItems } from '../items/inventory';
import { STORY_3 } from '../story/story3/story3';
import { landMarker } from '../testing/landSite';
import { Rig } from '../testing/netRig';
import { mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';

const LAMP = Block.KEEPERS_LAMP_LIT;
const chest = landMarker('cut.chest').from;
const loose = landMarker('cut.lamp').from;
const store = landMarker('cut.store');

/** Lamps in the store's chest, set down anywhere, and in every bag the world knows. */
function lamps(rig: Rig): number {
  const { world, host } = rig;
  let n = world.getBlock(...loose) === LAMP ? 1 : 0;
  for (const [key, cells] of world.edits) {
    const [cx, cz] = key.split(',').map(Number);
    for (const [i, id] of cells) {
      if (id !== LAMP) continue;
      const cell = [cx * 16 + (i & 15), i >> 8, cz * 16 + ((i >> 4) & 15)];
      if (String(cell) !== String(loose)) n++;
    }
  }
  const slots = world.stateFor(Block.CHEST, ...chest)?.slots ?? [];
  n += countItems(slots, LAMP) + countItems(host.hostRecord.slots, LAMP);
  for (const e of host.guestEntries()) n += countItems(e.record.slots, LAMP);
  return n;
}

it.each([1, 2])('seed %i: a thousand actions, one player leaves and comes back', async (seed) => {
  const rng = mulberry32(seed);
  const pick = (n: number): number => Math.floor(rng() * n);
  const [cx, cz] = [Math.floor(chest[0] / 16), Math.floor(chest[2] / 16)];
  const rig = new Rig({
    story: STORY_3,
    mode: 'gathering',
    timeouts: false,
    hostChunks: 1,
    hostCenter: [cx, cz],
  });
  await rig.open();
  // Inside the store: chest, loose lamp, walls and floor within reach.
  const stand = { x: loose[0] + 0.5, y: store.from[1], z: store.to[2] + 0.5, yaw: 0, pitch: 0 };
  rig.hostPose = { ...stand };
  let g = rig.guest();
  expect(await rig.join(g)).toBeNull();
  g.client.setPose(stand, rig.net.nowMs, true);
  await rig.run(100);
  expect(lamps(rig)).toBe(3);

  const cell = (): { x: number; y: number; z: number } => ({
    x: store.from[0] + pick(4),
    y: store.from[1] + pick(3),
    z: store.from[2] + pick(5),
  });
  const storeCells = function* () {
    for (let x = store.from[0]; x <= store.to[0]; x++)
      for (let y = store.from[1]; y <= store.to[1]; y++)
        for (let z = store.from[2]; z <= store.to[2]; z++) yield { x, y, z };
  };
  const at = { x: chest[0], y: chest[1], z: chest[2] };
  const lampAt = { x: loose[0], y: loose[1], z: loose[2] };
  const next = (slots: readonly ({ item: number } | null)[]): Action[] => {
    const held = slots.findIndex((s) => s?.item === LAMP);
    const slot = held >= 0 && held < 9 && rng() < 0.8 ? held : pick(9);
    const spot = rng() < 0.3 ? lampAt : cell();
    // Most of the time what is set down is a lamp, and it is picked up again.
    const set = [...storeCells()].filter((c) => rig.world.getBlock(c.x, c.y, c.z) === LAMP);
    const off = set.length > 0 && rng() < 0.8 ? set[pick(set.length)] : cell();
    const all: Action[][] = [
      [{ kind: 'place', ...spot, slot }],
      [
        { kind: 'startBreak', ...off },
        { kind: 'break', ...off },
      ],
      [{ kind: 'takeAll', ...at }],
      [{ kind: 'quickMove', ...at, slot, fromChest: false, item: LAMP }],
      [{ kind: 'quickMove', ...at, slot: pick(27), fromChest: rng() < 0.5, item: LAMP }],
      [{ kind: 'discard', slot }],
      [{ kind: 'discardSome', slot, item: LAMP, count: 1 }],
      // From wherever the bag has them to the bar, mostly.
      [
        {
          kind: 'moveStack',
          from: held >= 0 ? held : pick(36),
          to: rng() < 0.7 ? pick(9) : pick(36),
        },
      ],
      [{ kind: 'moveSome', from: pick(36), to: pick(36), item: LAMP, count: 1 }],
      [{ kind: 'setBarSlot', slot: pick(9), item: Block.STONE }],
      [{ kind: 'hurt', cause: 'fall', blocks: 5 + pick(12) }],
    ];
    return all[pick(all.length)];
  };
  let done = 0;
  let accepted = 0;
  let moved = 0;
  while (done < 1000) {
    const guest = rng() < 0.5;
    const session = guest ? g.client : rig.host.local;
    const before = countItems(session.record.slots, LAMP);
    for (const action of next(session.record.slots)) {
      session.submit(action);
      done++;
      await rig.run(120);
    }
    // Everybody is brought back to the store, a dead player too.
    rig.hostPose = { ...stand };
    g.client.setPose(stand, rig.net.nowMs, true);
    if (countItems(session.record.slots, LAMP) !== before) moved++;
    accepted++;
    expect(lamps(rig), `after ${done}`).toBe(3);
    if (accepted === 250) {
      g.client.leave();
      await rig.run(200);
      expect(lamps(rig)).toBe(3);
      expect(rig.host.guestEntries().every((e) => countItems(e.record.slots, LAMP) === 0)).toBe(
        true,
      );
      g = rig.guest({ key: g.key });
      expect(await rig.join(g)).toBeNull();
      g.client.setPose(stand, rig.net.nowMs, true);
      await rig.run(100);
    }
  }
  // The lamps did travel.
  expect(moved).toBeGreaterThan(30);
});

it('a lamp at home, one in a chest there, one with a guest who leaves: three', async () => {
  const [fx, fy, fz] = landMarker('shore.floor').from;
  const rig = new Rig({ story: STORY_3, mode: 'gathering', timeouts: false, hostCenter: [-1, 0] });
  await rig.open();
  rig.hostPose = { x: fx + 2.5, y: fy, z: fz + 2.5, yaw: 0, pitch: 0 };
  const store = rig.world.stateFor(Block.CHEST, ...chest);
  expect(store).not.toBeNull();
  const g = rig.guest();
  expect(await rig.join(g)).toBeNull();
  g.client.setPose(rig.hostPose, rig.net.nowMs, true);
  // As after the pit: the store is empty, the guest carries all three and a chest of its own.
  rig.world.setBlock(...loose, Block.AIR);
  rig.world.setState(...chest, { kind: 'chest', slots: (store?.slots ?? []).map(() => null) });
  const door = rig.host.guestRecordDoor(g.client.selfId ?? 0);
  if (!door) throw new Error('no guest');
  const slots = [...door.record.slots];
  slots[0] = { item: LAMP, count: 3 };
  slots[1] = { item: Block.CHEST, count: 1 };
  door.replaceRecord({ ...door.record, slots });
  await rig.run(300);
  const own = { x: fx + 1, y: fy, z: fz };
  g.client.submit({ kind: 'place', x: fx, y: fy, z: fz, slot: 0 });
  g.client.submit({ kind: 'place', ...own, slot: 1 });
  await rig.run(300);
  g.client.submit({ kind: 'openChest', ...own });
  g.client.submit({ kind: 'moveSome', from: 0, to: 20, item: LAMP, count: 1 });
  await rig.run(300);
  g.client.submit({ kind: 'quickMove', ...own, slot: 20, fromChest: false, item: LAMP });
  await rig.run(300);
  const inOwn = (): number =>
    countItems(rig.world.stateFor(Block.CHEST, own.x, own.y, own.z)?.slots ?? [], LAMP);
  const inStore = (): number =>
    countItems(rig.world.stateFor(Block.CHEST, ...chest)?.slots ?? [], LAMP);
  g.client.leave();
  await rig.run(300);
  expect(rig.world.getBlock(fx, fy, fz)).toBe(LAMP);
  expect([inOwn(), inStore()]).toEqual([1, 1]);
  // Moved, not copied: no bag holds one any more.
  const bags = [rig.host.hostRecord, ...rig.host.guestEntries().map((e) => e.record)];
  expect(bags.map((record) => countItems(record.slots, LAMP)).filter((n) => n > 0)).toEqual([]);
});
