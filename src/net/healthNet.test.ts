// Health in rooms (Phase 9 part B2): the host decides damage, regeneration and death for
// every member on its clock; guests report facts with `hurt`; deaths reach the room.
import { describe, expect, it } from 'vitest';
import type { Action } from '../actions/actions';
import {
  DEATH_OVERLAY_MS,
  DROWN_DAMAGE,
  DROWN_INTERVAL_MS,
  HEALTH_MAX,
  RAW_MEAT_HEAL,
  REGEN_DELAY_MS,
  REGEN_INTERVAL_MS,
  RESPAWN_PROTECTION_MS,
} from '../game/config';
import { FRESH_VITALS } from '../health/vitals';
import { Item } from '../items/items';
import { roomDeathText } from '../health/health';
import { decodeHostMessage, encodeMessage } from './protocol';
import { Rig, type RigGuest } from '../testing/netRig';
import { TrafficMeter, countedNetwork } from './traffic';

async function until(rig: Rig, check: () => boolean, maxMs = 10_000): Promise<void> {
  for (let t = 0; t < maxMs; t += 10) {
    if (check()) return;
    await rig.run(10);
  }
  throw new Error('condition not reached');
}

async function room(names: string[]): Promise<{ rig: Rig; gs: RigGuest[] }> {
  const rig = new Rig({ mode: 'gathering' });
  await rig.open();
  const gs: RigGuest[] = [];
  for (const name of names) {
    const g = rig.guest({ name });
    expect(await rig.join(g, 5000)).toBeNull();
    gs.push(g);
  }
  return { rig, gs };
}

/** A guest's action and the host's answer to it. */
async function submit(rig: Rig, g: RigGuest, action: Action): Promise<RigGuest['answers'][0]> {
  const answers = g.answers.length;
  g.client.submit(action);
  await until(rig, () => g.answers.length > answers);
  const answer = g.answers.at(-1);
  if (!answer) throw new Error('no answer');
  return answer;
}

/** The guest climbs `height` above its start (poses the host sees), then lands back. */
async function climbAndLand(rig: Rig, g: RigGuest, height: number): Promise<void> {
  const start = g.welcome?.pose;
  if (!start) throw new Error('not joined');
  g.client.setPose({ ...start, y: start.y + height }, rig.net.nowMs);
  await rig.run(100);
  g.client.setPose({ ...start }, rig.net.nowMs, false, false, false, true);
}

function memberHealth(rig: Rig, g: RigGuest): number {
  const id = g.client.selfId;
  const door = id === null ? null : rig.host.guestRecordDoor(id);
  if (!door) throw new Error('no member');
  return door.record.health;
}

function setGuestHealth(rig: Rig, g: RigGuest, health: number): void {
  const door = g.client.selfId === null ? null : rig.host.guestRecordDoor(g.client.selfId);
  if (!door) throw new Error('no member');
  door.replaceRecord({ ...door.record, health });
}

describe('a guest hurt in a room (Phase 9B2 AC9.1)', () => {
  it("Phase 9B2 AC9.1: a guest's fall is applied by the host with its record and vitals", async () => {
    const { rig, gs } = await room(['Anna']);
    const [g] = gs;
    await climbAndLand(rig, g, 10);
    const answer = await submit(rig, g, { kind: 'hurt', cause: 'fall', blocks: 10 });
    expect(answer.result.ok).toBe(true);
    expect(memberHealth(rig, g)).toBe(HEALTH_MAX - 6);
    await until(rig, () => g.client.record.health === HEALTH_MAX - 6);
    const vitals = rig.host.vitalsOf(g.client.selfId ?? -1);
    expect(vitals?.lastDamageMs).toBeGreaterThan(0);
    // The host's own record and vitals are untouched.
    expect(rig.hostRecord.health).toBe(HEALTH_MAX);
    expect(rig.host.hostVitals).toBe(FRESH_VITALS);
  });

  it('Phase 9B2 AC9.1: a fall beyond the poses of the last 10 s is capped', async () => {
    const { rig, gs } = await room(['Anna']);
    const [g] = gs;
    // No pose above the start: the cap is the margin of 2, which takes nothing.
    await submit(rig, g, { kind: 'hurt', cause: 'fall', blocks: 30 });
    expect(memberHealth(rig, g)).toBe(HEALTH_MAX);
    // 8 up: a claim of 30 counts as 8 + 2 = 10 blocks, 6 points.
    await climbAndLand(rig, g, 8);
    await submit(rig, g, { kind: 'hurt', cause: 'fall', blocks: 30 });
    expect(memberHealth(rig, g)).toBe(HEALTH_MAX - 6);
    // Ten seconds later the climb is forgotten.
    await rig.run(12_000);
    const before = memberHealth(rig, g);
    await submit(rig, g, { kind: 'hurt', cause: 'fall', blocks: 30 });
    expect(memberHealth(rig, g)).toBe(before);
  });

  it('Phase 9B2 AC9.1: one drowning tick per interval; a quicker one is refused', async () => {
    const { rig, gs } = await room(['Anna']);
    const [g] = gs;
    expect((await submit(rig, g, { kind: 'hurt', cause: 'drown' })).result.ok).toBe(true);
    const second = await submit(rig, g, { kind: 'hurt', cause: 'drown' });
    expect(second.result).toEqual({ ok: false, reason: 'invalid' });
    expect(memberHealth(rig, g)).toBe(HEALTH_MAX - DROWN_DAMAGE);
    await rig.run(DROWN_INTERVAL_MS - 200);
    expect((await submit(rig, g, { kind: 'hurt', cause: 'drown' })).result.ok).toBe(true);
    expect(memberHealth(rig, g)).toBe(HEALTH_MAX - 2 * DROWN_DAMAGE);
  });

  it("Phase 9B2 AC9.1: a guest's hurt counts towards the rate limit; junk is never thrown on", async () => {
    const { rig, gs } = await room(['Anna']);
    const [g] = gs;
    g.client.sendRaw(
      JSON.stringify({ t: 'action', seq: 1, action: { kind: 'hurt', cause: 'lava' } }),
    );
    g.client.sendRaw(JSON.stringify({ t: 'action', seq: 2, action: { kind: 'hurt' } }));
    await rig.run(200);
    expect(memberHealth(rig, g)).toBe(HEALTH_MAX);
    expect(g.client.status).toBe('online');
  });

  it('Phase 9B2 AC9.1: Creative rooms refuse hurt with `mode`', async () => {
    const rig = new Rig({ mode: 'creative' });
    await rig.open();
    const g = rig.guest({ name: 'Anna' });
    expect(await rig.join(g, 5000)).toBeNull();
    const answer = await submit(rig, g, { kind: 'hurt', cause: 'drown' });
    expect(answer.result).toEqual({ ok: false, reason: 'mode' });
  });
});

describe('regeneration on the host clock (Phase 9B2 AC9.2)', () => {
  it('Phase 9B2 AC9.2: a guest at 10 is at 20 after delay + 10 intervals, one record each', async () => {
    const { rig, gs } = await room(['Anna']);
    const [g] = gs;
    await climbAndLand(rig, g, 14);
    await submit(rig, g, { kind: 'hurt', cause: 'fall', blocks: 14 });
    const hitMs = rig.host.vitalsOf(g.client.selfId ?? -1)?.lastDamageMs ?? NaN;
    expect(memberHealth(rig, g)).toBe(10);
    await until(rig, () => g.client.record.health === 10);
    const records = g.records.length;
    const full = hitMs + REGEN_DELAY_MS + 10 * REGEN_INTERVAL_MS;
    await rig.run(full - 250 - rig.net.nowMs);
    expect(memberHealth(rig, g)).toBe(19);
    await rig.run(500);
    expect(memberHealth(rig, g)).toBe(HEALTH_MAX);
    await rig.run(300);
    expect(g.client.record.health).toBe(HEALTH_MAX);
    // One record per point, nothing more once full.
    expect(g.records.length - records).toBe(10);
    await rig.run(5000);
    expect(g.records.length - records).toBe(10);
  });

  it("Phase 9B2 AC9.2: the host's own player regenerates in the room", async () => {
    const { rig } = await room(['Anna']);
    rig.hostPose = { ...rig.hostPose, y: rig.hostPose.y };
    rig.host.local.submit({ kind: 'hurt', cause: 'fall', blocks: 12 });
    await rig.run(10);
    expect(rig.hostRecord.health).toBe(12);
    await rig.run(REGEN_DELAY_MS + 8 * REGEN_INTERVAL_MS + 300);
    expect(rig.hostRecord.health).toBe(HEALTH_MAX);
  });
});

describe('deaths in rooms (Phase 9B2 AC9.3)', () => {
  it('Phase 9B2 AC9.3: a dying guest gets `death` in its result; the others get `died`', async () => {
    const { rig, gs } = await room(['Anna', 'Ben']);
    const [anna, ben] = gs;
    setGuestHealth(rig, anna, 3);
    await rig.run(100);
    await climbAndLand(rig, anna, 9);
    const answer = await submit(rig, anna, { kind: 'hurt', cause: 'fall', blocks: 9 });
    expect(answer.result.ok && answer.result.death).toEqual({ cause: 'fall' });
    expect(memberHealth(rig, anna)).toBe(HEALTH_MAX);
    await until(rig, () => ben.peers.some((p) => p.kind === 'died'));
    expect(ben.peers.find((p) => p.kind === 'died')).toEqual({
      kind: 'died',
      id: anna.client.selfId,
      name: 'Anna',
      cause: 'fall',
    });
    // The host's screen shows the notice too; the dying guest learnt it from its result.
    expect(rig.hostPeers.find((p) => p.kind === 'died')).toMatchObject({ name: 'Anna' });
    expect(anna.peers.some((p) => p.kind === 'died')).toBe(false);
    expect(anna.deaths).toEqual([]);

    // A late drowning tick during the overlay is ignored by the protection.
    await rig.run(DROWN_INTERVAL_MS);
    expect((await submit(rig, anna, { kind: 'hurt', cause: 'drown' })).result.ok).toBe(true);
    expect(memberHealth(rig, anna)).toBe(HEALTH_MAX);
    // After overlay and protection it hurts again.
    await rig.run(DEATH_OVERLAY_MS + RESPAWN_PROTECTION_MS);
    await submit(rig, anna, { kind: 'hurt', cause: 'drown' });
    expect(memberHealth(rig, anna)).toBe(HEALTH_MAX - DROWN_DAMAGE);

    // The teleport to the spawn reaches the others as a snap.
    const spawn = { x: 0.5, y: 80, z: 0.5, yaw: 0, pitch: 0 };
    anna.client.setPose(spawn, rig.net.nowMs, true);
    await until(rig, () => ben.client.roster.get(anna.client.selfId ?? -1)?.poses.latest?.y === 80);
  });

  it('Phase 9B2 AC9.3: the host dies the same way; every guest gets `died`', async () => {
    const { rig, gs } = await room(['Anna']);
    const [anna] = gs;
    rig.host.local.replaceRecord({ ...rig.hostRecord, health: 2 });
    rig.host.local.submit({ kind: 'hurt', cause: 'drown' });
    await rig.run(10);
    const answer = rig.hostAnswers.at(-1);
    expect(answer?.result.ok && answer.result.death).toEqual({ cause: 'drown' });
    expect(rig.hostRecord.health).toBe(HEALTH_MAX);
    await until(rig, () => anna.peers.some((p) => p.kind === 'died'));
    expect(anna.peers.find((p) => p.kind === 'died')).toMatchObject({
      id: rig.host.selfId,
      name: 'Hosta',
      cause: 'drown',
    });
    // The host's own screen shows its overlay, not a notice; protection is on its clock.
    expect(rig.hostPeers.some((p) => p.kind === 'died')).toBe(false);
    rig.host.local.submit({ kind: 'hurt', cause: 'drown' });
    await rig.run(10);
    expect(rig.hostRecord.health).toBe(HEALTH_MAX);
  });
});

describe('the damage entry for 9C–9E (Phase 9B2 AC9.4)', () => {
  it('Phase 9B2 AC9.4: HostSession.damage goes through applyDamage and the death path', async () => {
    const { rig, gs } = await room(['Anna', 'Ben']);
    const [anna, ben] = gs;
    const id = anna.client.selfId ?? -1;
    // A test hit with an existing cause and any amount: no new path for 9D.
    expect(rig.host.damage(id, { cause: 'fall', amount: 5 })).toBe(false);
    expect(memberHealth(rig, anna)).toBe(15);
    await until(rig, () => anna.client.record.health === 15);
    expect(rig.host.damage(id, { cause: 'void', amount: 99 })).toBe(true);
    expect(memberHealth(rig, anna)).toBe(HEALTH_MAX);
    // No result tells the victim: `died` with its own id does.
    await until(rig, () => anna.deaths.length === 1);
    expect(anna.deaths).toEqual(['void']);
    await until(rig, () => ben.peers.some((p) => p.kind === 'died'));
    expect(rig.hostPeers.find((p) => p.kind === 'died')).toMatchObject({ cause: 'void' });
    // Protected now.
    expect(rig.host.damage(id, { cause: 'fall', amount: 5 })).toBe(false);
    expect(memberHealth(rig, anna)).toBe(HEALTH_MAX);

    // The host's own player: `onDeath` on its screen, `died` to the guests.
    expect(rig.host.damage(rig.host.selfId, { cause: 'drown', amount: 30 })).toBe(true);
    expect(rig.hostDeaths).toEqual(['drown']);
    await until(rig, () => anna.peers.some((p) => p.kind === 'died' && p.id === rig.host.selfId));
    // Unknown ids and closed rooms do nothing.
    expect(rig.host.damage(999, { cause: 'fall', amount: 5 })).toBe(false);
  });

  it('Phase 9B2 AC9.4: Creative rooms take no damage', async () => {
    const rig = new Rig({ mode: 'creative' });
    await rig.open();
    expect(rig.host.damage(rig.host.selfId, { cause: 'fall', amount: 30 })).toBe(false);
    expect(rig.hostRecord.health).toBe(HEALTH_MAX);
  });
});

describe('joining, leaving and closing (Phase 9B2 AC9.5)', () => {
  it('Phase 9B2 AC9.5: health stays in the guest entry; a return starts with fresh vitals', async () => {
    const { rig, gs } = await room(['Anna']);
    const [anna] = gs;
    await climbAndLand(rig, anna, 11);
    await submit(rig, anna, { kind: 'hurt', cause: 'fall', blocks: 11 });
    expect(memberHealth(rig, anna)).toBe(13);
    anna.client.leave();
    await rig.run(200);
    anna.client.dispose();
    expect(rig.host.guestEntries().find((e) => e.key === anna.key)?.record.health).toBe(13);
    const again = rig.guest({ key: anna.key, name: 'Anna' });
    expect(await rig.join(again, 5000)).toBeNull();
    expect(again.client.record.health).toBe(13);
    // Fresh vitals: no hit, no protection (the timer of regeneration may have started).
    expect(rig.host.vitalsOf(again.client.selfId ?? -1)).toMatchObject({
      lastDamageMs: FRESH_VITALS.lastDamageMs,
      protectedUntilMs: FRESH_VITALS.protectedUntilMs,
    });
    // Fresh vitals below full start the timer: it regenerates.
    await rig.run(8 * REGEN_INTERVAL_MS + 500);
    expect(again.client.record.health).toBe(HEALTH_MAX);
  });

  it('Phase 9B2 AC9.5: a reconnect during the overlay ends at full health', async () => {
    const { rig, gs } = await room(['Anna']);
    const [anna] = gs;
    setGuestHealth(rig, anna, 2);
    await rig.run(100);
    const answer = await submit(rig, anna, { kind: 'hurt', cause: 'drown' });
    expect(answer.result.ok && answer.result.death).toEqual({ cause: 'drown' });
    anna.client.dropConnection();
    await until(rig, () => anna.client.status === 'online' && anna.worlds === 2, 20_000);
    expect(anna.client.record.health).toBe(HEALTH_MAX);
  });

  it("Phase 9B2 AC9.5: the host's vitals go in and come back", async () => {
    const vitals = {
      lastDamageMs: -5,
      protectedUntilMs: 50_000,
      regenDueMs: 100,
      hitReadyMs: -Infinity,
    };
    const rig = new Rig({ mode: 'gathering', hostVitals: vitals });
    await rig.open();
    expect(rig.host.hostVitals).toBe(vitals);
    // Inside the protection the host takes nothing.
    rig.host.local.submit({ kind: 'hurt', cause: 'drown' });
    await rig.run(10);
    expect(rig.hostRecord.health).toBe(HEALTH_MAX);
    rig.host.close();
    expect(rig.host.hostVitals).toEqual(vitals);
  });
});

describe('the died message (Phase 9B2 AC9.6)', () => {
  it('Phase 9B2 AC9.6: died is validated; an unknown cause is kept as text', () => {
    const text = encodeMessage({ t: 'died', id: 3, cause: 'fall' });
    expect(decodeHostMessage(text)).toEqual({
      ok: true,
      message: { t: 'died', id: 3, cause: 'fall' },
    });
    expect(decodeHostMessage('{"t":"died","id":3,"cause":"lava"}')).toEqual({
      ok: true,
      message: { t: 'died', id: 3, cause: 'lava' },
    });
    for (const bad of [
      '{"t":"died","id":-1,"cause":"fall"}',
      '{"t":"died","id":3}',
      '{"t":"died","id":3,"cause":""}',
      `{"t":"died","id":3,"cause":"${'x'.repeat(40)}"}`,
      '{"t":"died","id":3,"cause":7}',
    ]) {
      expect(decodeHostMessage(bad).ok).toBe(false);
    }
  });

  it('Phase 9B2 AC9.6: a result carries a known death cause only', () => {
    const ok = encodeMessage({
      t: 'result',
      seq: 1,
      ok: true,
      notices: [],
      death: { cause: 'void' },
    });
    expect(decodeHostMessage(ok)).toEqual({
      ok: true,
      message: { t: 'result', seq: 1, ok: true, notices: [], death: { cause: 'void' } },
    });
    const bad = '{"t":"result","seq":1,"ok":true,"notices":[],"death":{"cause":"lava"}}';
    expect(decodeHostMessage(bad).ok).toBe(false);
  });

  it('Phase 9B2 AC9.6: the notice of an unknown cause is the generic text', () => {
    expect(roomDeathText('Anna', 'fall')).toBe('Anna fell too far');
    expect(roomDeathText('Anna', 'lava')).toBe('Anna died');
  });
});

describe('the traffic of health (Phase 9B2 AC9.7)', () => {
  it('Phase 9B2 AC9.7: four players regenerating, guests drowning: at most 1 kB/s more', async () => {
    const measure = async (health: boolean): Promise<number> => {
      const rig = new Rig({ mode: 'gathering' });
      const meter = new TrafficMeter(() => rig.net.nowMs);
      const counted = countedNetwork(
        { signaling: () => rig.net.signaling(), directory: rig.net.directory() },
        meter,
      );
      const hostSignaling = counted.signaling();
      hostSignaling.onConnection = (conn) => rig.host.accept(conn);
      await rig.settle(hostSignaling.open('mc-test123-r-ABCDEF'));
      const gs: RigGuest[] = [];
      for (const name of ['Anna', 'Ben', 'Cleo']) {
        const g = rig.guest({ name });
        expect(await rig.join(g, 5000)).toBeNull();
        gs.push(g);
      }
      if (health) {
        // Everyone from 1: the hits of the ticks keep the guests below full all along.
        rig.host.local.replaceRecord({ ...rig.hostRecord, health: 1 });
        for (const g of gs) setGuestHealth(rig, g, 1);
      }
      await rig.run(500);
      const before = meter.outBytes + meter.inBytes;
      const start = rig.net.nowMs;
      for (let t = 0; t < 60_000; t += 100) {
        if (health && t % DROWN_INTERVAL_MS === 0) {
          for (const g of gs) g.client.submit({ kind: 'hurt', cause: 'drown' });
        }
        await rig.run(100);
      }
      const seconds = (rig.net.nowMs - start) / 1000;
      if (health) {
        // The host's own player went all the way up; the ticks were all decided.
        expect(rig.hostRecord.health).toBe(HEALTH_MAX);
        for (const g of gs) expect(g.answers.length).toBeGreaterThanOrEqual(29);
      }
      return (meter.outBytes + meter.inBytes - before) / seconds;
    };
    const quiet = await measure(false);
    const busy = await measure(true);
    const extra = busy - quiet;
    console.log(`AC9.7: health adds ${(extra / 1024).toFixed(3)} kB/s`);
    expect(extra).toBeLessThanOrEqual(1024);
  }, 60_000);
});

describe("a guest's eat in a room (Phase 9C1 AC7.3, the logic of its room spec)", () => {
  it("Phase 9C1 AC7.3: a guest's eat heals through the host and reaches the guest", async () => {
    const { rig, gs } = await room(['Anna']);
    const [g] = gs;
    const id = g.client.selfId;
    const door = id === null ? null : rig.host.guestRecordDoor(id);
    if (!door) throw new Error('no member');
    const slots = door.record.slots.slice();
    slots[0] = { item: Item.RAW_MEAT, count: 1 };
    door.replaceRecord({ ...door.record, slots, health: HEALTH_MAX - 6 });
    await until(rig, () => g.client.record.slots[0]?.item === Item.RAW_MEAT);
    const answer = await submit(rig, g, { kind: 'eat', slot: 0, item: Item.RAW_MEAT });
    expect(answer.result.ok).toBe(true);
    expect(memberHealth(rig, g)).toBe(HEALTH_MAX - 6 + RAW_MEAT_HEAL);
    await until(rig, () => g.client.record.health === HEALTH_MAX - 6 + RAW_MEAT_HEAL);
    expect(g.client.record.slots[0]).toBeNull();
  });
});
