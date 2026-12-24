// Resting in a room (Camp 1b AC2.3, AC2.6, AC2.7, AC2.8): every player has to rest at once.
import { describe, expect, it } from 'vitest';
import { REST_MORNING_TIME } from '../game/config';
import { Block } from '../world/blocks';
import { Rig, type RigGuest } from '../testing/netRig';
import type { PeerEvent } from './HostSession';

const NIGHT = 0.7;

async function room(guests: number, mode: 'creative' | 'gathering' = 'gathering', time = NIGHT) {
  const rig = new Rig({ mode, time, frozen: true, timeouts: false });
  // A campfire on firm ground beside the host's feet.
  const fx = Math.floor(rig.hostPose.x) + 1;
  const fy = Math.floor(rig.hostPose.y);
  const fz = Math.floor(rig.hostPose.z);
  rig.world.setBlock(fx, fy - 1, fz, Block.STONE);
  rig.world.setBlock(fx, fy, fz, Block.CAMPFIRE);
  await rig.open();
  const gs: RigGuest[] = [];
  for (let i = 0; i < guests; i++) {
    const g = rig.guest({ name: `G${i}` });
    expect(await rig.join(g, 5000)).toBeNull();
    gs.push(g);
  }
  const rest = { kind: 'rest', x: fx, y: fy, z: fz } as const;
  return { rig, gs, rest, cell: [fx, fy, fz] as const };
}

const restEvents = (peers: PeerEvent[]) =>
  peers.filter((p): p is Extract<PeerEvent, { kind: 'rest' }> => p.kind === 'rest');

describe('resting in a room (AC2.7)', () => {
  it('2 of 3 resting skips nothing; the third rest skips the night on every screen', async () => {
    const { rig, gs, rest } = await room(2);
    const [a, b] = gs;
    const ida = a.client.selfId ?? -1;
    const idb = b.client.selfId ?? -1;
    a.client.submit(rest);
    await rig.run(200);
    b.client.submit(rest);
    await rig.run(200);
    // Everyone learned the set of two; nothing was skipped.
    for (const g of gs) {
      const last = restEvents(g.peers).at(-1);
      expect(last?.resting).toEqual([ida, idb].sort((x, y) => x - y));
      expect(last?.skipped).toBe(false);
      expect(g.client.timeOfDay(rig.net.nowMs)).toBeCloseTo(NIGHT, 5);
    }
    expect(rig.host.timeOfDay(rig.net.nowMs)).toBeCloseTo(NIGHT, 5);
    // The host rests: all three rest, the night is over everywhere in the same delivery.
    rig.host.local.submit(rest);
    await rig.run(200);
    expect(rig.host.timeOfDay(rig.net.nowMs)).toBeCloseTo(REST_MORNING_TIME, 5);
    for (const g of gs) {
      expect(g.client.timeOfDay(rig.net.nowMs)).toBeCloseTo(REST_MORNING_TIME, 5);
      expect(restEvents(g.peers).at(-1)?.skipped).toBe(true);
    }
    expect(rig.host.restingIds()).toEqual([]);
    expect(restEvents(rig.hostPeers).at(-1)?.skipped).toBe(true);
  });

  it('a resting player who leaves lets the others skip the night', async () => {
    const { rig, gs, rest } = await room(2);
    const [a, b] = gs;
    a.client.submit(rest);
    rig.host.local.submit(rest);
    await rig.run(200);
    expect(rig.host.timeOfDay(rig.net.nowMs)).toBeCloseTo(NIGHT, 5);
    // The third player (not resting) goes: the two that remain are all resting.
    b.client.leave();
    await rig.run(300);
    expect(rig.host.timeOfDay(rig.net.nowMs)).toBeCloseTo(REST_MORNING_TIME, 5);
    expect(a.client.timeOfDay(rig.net.nowMs)).toBeCloseTo(REST_MORNING_TIME, 5);
  });

  it('a dead player blocks the skip', async () => {
    const { rig, gs, rest } = await room(2);
    const [a, b] = gs;
    expect(rig.host.damage(b.client.selfId ?? -1, { cause: 'void', amount: 99 })).toBe(true);
    a.client.submit(rest);
    rig.host.local.submit(rest);
    await rig.run(300);
    expect(rig.host.restingIds().length).toBe(2);
    expect(rig.host.timeOfDay(rig.net.nowMs)).toBeCloseTo(NIGHT, 5);
  });
});

describe('what ends a rest and what refuses it (AC2.3)', () => {
  it('moving away, another action, a hit and the morning end a rest', async () => {
    const { rig, gs, rest } = await room(2);
    const [a, b] = gs;
    a.client.submit(rest);
    await rig.run(100);
    expect(rig.host.restingIds()).toEqual([a.client.selfId]);
    // Another action ends it.
    a.client.submit({ kind: 'selectSlot', slot: 2 });
    await rig.run(100);
    expect(rig.host.restingIds()).toEqual([]);
    // A step of 0.1 keeps it, one beyond 0.3 ends it.
    a.client.submit(rest);
    await rig.run(100);
    const start = a.welcome?.pose;
    if (!start) throw new Error('not joined');
    a.client.setPose({ ...start, x: start.x + 0.1 }, rig.net.nowMs);
    await rig.run(100);
    expect(rig.host.restingIds()).toEqual([a.client.selfId]);
    a.client.setPose({ ...start, x: start.x + 1 }, rig.net.nowMs);
    await rig.run(100);
    expect(rig.host.restingIds()).toEqual([]);
    // Damage ends it.
    b.client.submit(rest);
    await rig.run(100);
    expect(rig.host.restingIds()).toEqual([b.client.selfId]);
    rig.host.damage(b.client.selfId ?? -1, { cause: 'creature', amount: 1 });
    expect(rig.host.restingIds()).toEqual([]);
  });

  it('by day the guest learns that it is too early (Story 3 H13); the point is bound', async () => {
    const { rig, gs, rest, cell } = await room(1, 'gathering', 0.3);
    const [a] = gs;
    a.client.submit(rest);
    await rig.run(200);
    const answer = a.answers.at(-1);
    expect(answer?.result.ok && answer.result.rest).toBe('day');
    expect(rig.host.restingIds()).toEqual([]);
    expect(a.client.record.respawn).toEqual([...cell]);
  });

  it('is refused into danger within 10 s of a hit; the point is bound all the same', async () => {
    const { rig, gs, rest, cell } = await room(1);
    const [a] = gs;
    rig.host.damage(a.client.selfId ?? -1, { cause: 'creature', amount: 1 });
    a.client.submit(rest);
    await rig.run(200);
    const answer = a.answers.at(-1);
    expect(answer?.result.ok && answer.result.rest).toBe('danger');
    expect(rig.host.restingIds()).toEqual([]);
    expect(a.client.record.respawn).toEqual([...cell]);
    // Later, the same rest works.
    await rig.run(10_500);
    a.client.submit(rest);
    await rig.run(200);
    expect(rig.host.restingIds()).toEqual([a.client.selfId]);
  });
});

describe('the respawn point in a room (AC2.6)', () => {
  it('breaking a bound campfire clears the bindings of present and departed players', async () => {
    const { rig, gs, rest, cell } = await room(2, 'creative');
    const [a, b] = gs;
    a.client.submit(rest);
    b.client.submit(rest);
    rig.host.local.submit(rest);
    await rig.run(300);
    expect(a.client.record.respawn).toEqual([...cell]);
    // The night is over (everyone rested); bind again by day for the rest of the test.
    const keyB = b.key;
    b.client.leave();
    await rig.run(300);
    expect(rig.host.guestEntries().find((e) => e.key === keyB)?.record.respawn).toEqual([...cell]);
    rig.host.local.submit({ kind: 'break', x: cell[0], y: cell[1], z: cell[2] });
    await rig.run(300);
    expect(a.client.record.respawn).toBeNull();
    expect(rig.host.local.record.respawn).toBeNull();
    expect(rig.host.guestEntries().find((e) => e.key === keyB)?.record.respawn).toBeNull();
  });
});

describe('traffic (AC2.8)', () => {
  it('a rest costs one rest message per guest and change of the set', async () => {
    const { rig, gs, rest } = await room(2);
    const [a] = gs;
    const before = gs.map((g) => restEvents(g.peers).length);
    a.client.submit(rest);
    await rig.run(300);
    expect(gs.map((g) => restEvents(g.peers).length)).toEqual(before.map((n) => n + 1));
    // The same player resting again changes nothing.
    a.client.submit(rest);
    await rig.run(300);
    expect(gs.map((g) => restEvents(g.peers).length)).toEqual(before.map((n) => n + 1));
  });
});
