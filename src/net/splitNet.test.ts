// Language 1a AC1.3: two players take amounts from one stack of a chest in a room, in every
// order of arrival; the host decides on its own state, nothing is lost or doubled.
import { describe, expect, it } from 'vitest';
import type { Action } from '../actions/actions';
import type { ItemStack } from '../actions/playerRecord';
import { countItems } from '../items/inventory';
import { Rig, type RigGuest } from '../testing/netRig';
import { Block } from '../world/blocks';
import { emptyChest } from '../world/blockState';

const stone = (count: number): ItemStack => ({ item: Block.STONE, count });

async function until(rig: Rig, check: () => boolean): Promise<void> {
  for (let t = 0; t < 10_000; t += 10) {
    if (check()) return;
    await rig.run(10);
  }
  throw new Error('condition not reached');
}

/** A room with two guests at a chest that holds 64 stone in its first slot. */
async function splitRoom() {
  const rig = new Rig({ mode: 'gathering' });
  await rig.open();
  const p = rig.hostPose;
  const chest = { x: Math.floor(p.x) + 2, y: Math.floor(p.y) + 1, z: Math.floor(p.z) };
  const guests: RigGuest[] = [];
  for (let i = 0; i < 2; i++) {
    const g = rig.guest();
    expect(await rig.join(g, 5000)).toBeNull();
    g.client.setPose(
      { x: chest.x - 1.5 + i * 3, y: p.y, z: chest.z + 0.5, yaw: 0, pitch: 0 },
      rig.net.nowMs,
    );
    guests.push(g);
  }
  rig.world.setBlock(chest.x, chest.y, chest.z, Block.CHEST);
  rig.host.broadcastBlocks([{ ...chest, id: Block.CHEST }]);
  const slots = [...rig.host.hostRecord.slots];
  slots[0] = stone(64);
  rig.host.local.replaceRecord({ ...rig.host.hostRecord, slots });
  rig.host.local.submit({
    kind: 'chestMoveSome',
    ...chest,
    from: 0,
    fromChest: false,
    to: 0,
    toChest: true,
    ...stone(64),
  });
  await rig.run(200);
  return { rig, guests, chest };
}

type Room = Awaited<ReturnType<typeof splitRoom>>;

const takeOf = (room: Room, count: number): Action => ({
  kind: 'chestMoveSome',
  ...room.chest,
  from: 0,
  fromChest: true,
  to: 0,
  toChest: false,
  ...stone(count),
});

/** The stone of the host's own state, and whether every screen shows the same. */
function check({ rig, guests, chest }: Room): { chest: number; players: number[] } {
  const stored = rig.world.getState(chest.x, chest.y, chest.z) ?? emptyChest();
  const players = [rig.host.hostRecord.slots, ...guests.map((g) => g.client.record.slots)];
  guests.forEach((g) => {
    expect(rig.guestHash(g)).toBe(rig.hostHash());
    expect(g.world?.getState(chest.x, chest.y, chest.z) ?? emptyChest()).toEqual(stored);
    const door = rig.host.guestRecordDoor(g.client.selfId ?? -1);
    expect(g.client.record.slots).toEqual(door?.record.slots);
  });
  return {
    chest: countItems(stored.slots, Block.STONE),
    players: players.map((s) => countItems(s, Block.STONE)),
  };
}

describe('Language 1a AC1.3: two players split one stack of 64', () => {
  const amounts: [number, number][] = [
    [40, 40],
    [20, 30],
    [64, 1],
    [32, 32],
  ];
  // Who the host hears first, or both in the same moment.
  const orders = ['a first', 'b first', 'together'] as const;

  for (const [a, b] of amounts) {
    for (const order of orders) {
      it(`${a} and ${b}, ${order}: the sum stays 64`, async () => {
        const room = await splitRoom();
        const { rig, guests } = room;
        const asks = [a, b];
        const turn = order === 'b first' ? [1, 0] : [0, 1];
        const answers = guests.map((g) => g.answers.length);
        for (const i of turn) {
          guests[i].client.submit(takeOf(room, asks[i]));
          // One after the other: the second still asks for what its screen showed before.
          if (order !== 'together') await until(rig, () => guests[i].answers.length > answers[i]);
        }
        await until(rig, () => guests.every((g, i) => g.answers.length > answers[i]));
        await rig.run(200);
        const got = check(room);
        expect(got.chest + got.players.reduce((n, c) => n + c, 0)).toBe(64);
        const reasons = guests.map((g) => {
          const r = g.answers.at(-1)?.result;
          return r?.ok ? 'ok' : r?.reason;
        });
        if (a + b <= 64) {
          expect(reasons).toEqual(['ok', 'ok']);
          expect(got).toEqual({ chest: 64 - a - b, players: [0, a, b] });
        } else {
          // The late one finds too few and gets nothing.
          expect([...reasons].sort()).toEqual(['missing', 'ok']);
          if (order !== 'together') expect(reasons[turn[0]]).toBe('ok');
        }
      });
    }
  }

  it('the host and a guest take from the same stack in one moment', async () => {
    const room = await splitRoom();
    const { rig, guests } = room;
    guests[0].client.submit(takeOf(room, 50));
    rig.host.local.submit(takeOf(room, 30));
    await until(rig, () => guests[0].answers.length > 0);
    await rig.run(200);
    expect(guests[0].answers.at(-1)?.result).toMatchObject({ ok: false, reason: 'missing' });
    expect(check(room)).toEqual({ chest: 34, players: [30, 0, 0] });
  });

  it('late puts onto the last room of a stack: the late one keeps the rest', async () => {
    const room = await splitRoom();
    const { rig, guests, chest } = room;
    for (const g of guests) {
      const door = rig.host.guestRecordDoor(g.client.selfId ?? -1);
      if (!door) throw new Error('no guest');
      door.replaceRecord({
        ...door.record,
        slots: door.record.slots.map((s, i) => (i === 0 ? stone(30) : s)),
      });
    }
    await rig.run(100);
    for (const g of guests) {
      g.client.submit({
        kind: 'chestMoveSome',
        ...chest,
        from: 0,
        fromChest: false,
        to: 0,
        toChest: true,
        ...stone(25),
      });
    }
    await until(rig, () => guests.every((g) => g.answers.length > 0));
    await rig.run(200);
    const got = check(room);
    expect(got.chest).toBe(99);
    expect([...got.players].sort((x, y) => x - y)).toEqual([0, 5, 20]);
  });
});
