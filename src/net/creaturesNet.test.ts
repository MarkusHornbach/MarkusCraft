import { describe, expect, it } from 'vitest';
import { type Camp, CampPlanner, campPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { SpeciesId } from '../creatures/species';
import { CreatureState } from '../creatures/brain';
import { boxHitsSolid } from '../creatures/creaturePhysics';
import {
  AUTHORITY_CACHE_CHUNKS,
  CREATURE_GUEST_RADIUS,
  CREATURE_INTERP_DELAY_MS,
  CREATURE_LEASH_SLACK,
} from '../game/config';
import { findSpawn } from '../world/generation/spawn';
import { getTerrain } from '../world/generation/terrain';
import { CLASSIC_GEN } from '../world/generation/worldOptions';
import { toChunkCoord } from '../world/chunk';
import { Rig, type RigGuest } from '../testing/netRig';
import { CreatureBuffer, type GuestCreature } from './creatureBuffer';
import { BLOCK_SOLID, Block } from '../world/blocks';
import { HostCreatureWorld } from './hostCreatures';
import { FarReader } from './authority';
import { byteToYaw, decodeHostMessage, encodeMessage, isEntryRow, yawToByte } from './protocol';
import { TrafficMeter, countedNetwork } from './traffic';

/** A sim with only test camps (no derived ones) for seed 1337, generator 1. */
function testSim(): CreatureSim {
  const terrain = getTerrain(1337, CLASSIC_GEN);
  return new CreatureSim(new CampPlanner(terrain, findSpawn(terrain), undefined, false));
}

/** Eight camps of four on a ring around (x, z): 32 creatures, both species in turn. */
function ringOfCamps(sim: CreatureSim, x: number, z: number, radius: number): void {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    sim.spawnCamp(1 + (i % 2), x + Math.cos(a) * radius, z + Math.sin(a) * radius, 4);
  }
}

function drawn(guest: RigGuest, nowMs: number): GuestCreature[] {
  return guest.client.creatures.sample(nowMs, []);
}

describe('the creatures message: compact rows (Phase 9D2 AC12.1)', () => {
  const good = {
    t: 'creatures',
    tick: 12,
    c: [
      [0, 17, 1, 1, 150, 7000, -325, 4, 1],
      [5, 150, 7000, -325, 4, 7],
    ],
    gone: [3],
  };
  it('Phase 9D2 AC12.1: round-trips entry and short rows and validates every field', () => {
    const ok = decodeHostMessage(JSON.stringify(good));
    expect(ok).toEqual({ ok: true, message: good });
    const entry = [0, 17, 1, 1, 150, 7000, -325, 4, 1];
    const short = [5, 150, 7000, -325, 4, 7];
    const withEntry = (row: unknown[]): unknown => ({ ...good, c: [row] });
    const bad: unknown[] = [
      { ...good, tick: -1 },
      { ...good, tick: 1.5 },
      { ...good, c: 'x' },
      // Wrong lengths.
      withEntry(entry.slice(0, 8)),
      withEntry([...entry, 1]),
      withEntry(short.slice(0, 5)),
      withEntry([...short, 1]),
      withEntry([...entry.slice(0, 7)]),
      // Numbers: negative, broken, ≥ 64.
      withEntry([-1, ...entry.slice(1)]),
      withEntry([1.5, ...entry.slice(1)]),
      withEntry([64, ...entry.slice(1)]),
      withEntry([64, ...short.slice(1)]),
      // Fields of an entry row.
      withEntry([0, -1, 1, 1, 150, 7000, -325, 4, 1]),
      withEntry([0, 2 ** 60, 1, 1, 150, 7000, -325, 4, 1]),
      withEntry([0, 17, 1.5, 1, 150, 7000, -325, 4, 1]),
      withEntry([0, 17, 1, 256, 150, 7000, -325, 4, 1]),
      withEntry([0, 17, 1, 1, 4e9, 7000, -325, 4, 1]),
      withEntry([0, 17, 1, 1, 150, 1e8, -325, 4, 1]),
      withEntry([0, 17, 1, 1, 150, 7000, 'a', 4, 1]),
      withEntry([0, 17, 1, 1, 150, 7000, -325, 256, 1]),
      withEntry([0, 17, 1, 1, 150, 7000, -325, 4, -1]),
      // Fields of a short row.
      withEntry([5, 1.5, 7000, -325, 4, 7]),
      withEntry([5, 150, 7000, -325, 4, 256]),
      // The same number twice.
      { ...good, c: [entry, [0, ...short.slice(1)]] },
      { ...good, c: Array.from({ length: 65 }, (_, i) => [i % 64, 0, 0, 0, 0, 0]) },
      { ...good, gone: [1, 1] },
      { ...good, gone: [-3] },
      { ...good, gone: [64] },
      { ...good, gone: 'x' },
      { t: 'creatures', tick: 1, c: [] },
    ];
    for (const m of bad) expect(decodeHostMessage(JSON.stringify(m)).ok).toBe(false);
  });

  it('Phase 9D2 AC12.1: a species this build does not know stays in; the guest draws nothing of it', () => {
    const m = { ...good, c: [[0, 17, 999, 1, 150, 7000, -325, 4, 1]], gone: [] };
    const decoded = decodeHostMessage(JSON.stringify(m));
    expect(decoded.ok).toBe(true);
    if (decoded.ok && decoded.message.t === 'creatures') {
      const buffer = new CreatureBuffer();
      expect(buffer.apply(decoded.message.c, [], 1000, 10)).toBe(true);
      // Its number is in use: a later short row is no error.
      expect(buffer.apply([[0, 160, 7000, -325, 4, 1]], [], 1100, 12)).toBe(true);
    }
  });

  it('Phase 9D2 AC12.1: the guest refuses an entry row for a number in use and a short row for an unknown one, as a whole', () => {
    const buffer = new CreatureBuffer();
    expect(buffer.apply([[0, 17, 1, 1, 100, 7000, 100, 0, 0]], [], 1000, 10)).toBe(true);
    // Entry for number 0 again: refused; the other row of the message is not applied either.
    expect(
      buffer.apply(
        [
          [1, 18, 1, 1, 100, 7000, 100, 0, 0],
          [0, 19, 1, 1, 100, 7000, 100, 0, 0],
        ],
        [],
        1100,
        12,
      ),
    ).toBe(false);
    expect(buffer.latest().map((c) => c.id)).toEqual([17]);
    // Short row for number 4, which is not in use.
    expect(buffer.apply([[4, 100, 7000, 100, 0, 0]], [], 1200, 14)).toBe(false);
    expect(buffer.refused).toBe(2);
    // After `gone` the number may come back with another creature, in the same message too.
    expect(buffer.apply([[0, 20, 2, 1, 0, 7000, 0, 0, 0]], [0], 1300, 16)).toBe(true);
    expect(buffer.latest().map((c) => c.id)).toEqual([20]);
    // A short row for a number freed in this message is refused.
    expect(buffer.apply([[0, 0, 7000, 0, 0, 0]], [0], 1400, 18)).toBe(false);
    // The tier comes with the entry row.
    expect(buffer.apply([[2, 30, 3, 2, 0, 7000, 0, 0, 0]], [], 1500, 20)).toBe(true);
    expect(buffer.latest().find((c) => c.id === 30)?.tier).toBe(2);
  });

  it('turns yaw into 1/256 of a turn and back', () => {
    for (const yaw of [0, 1, -1, Math.PI, -Math.PI + 0.01, 3, 7.5, -20]) {
      const b = yawToByte(yaw);
      expect(b).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThan(256);
      let d = byteToYaw(b) - yaw;
      d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
      expect(Math.abs(d)).toBeLessThanOrEqual(Math.PI / 256 + 1e-9);
    }
    expect(encodeMessage({ t: 'creatures', tick: 1, c: [], gone: [] })).toBe(
      '{"t":"creatures","tick":1,"c":[],"gone":[]}',
    );
  });
});

describe('creatures in a room', () => {
  it('a guest gets the creatures near it and draws them where the host has them', async () => {
    const sim = testSim();
    const rig = new Rig({ creatures: sim, hostChunks: 4 });
    const base = rig.hostPose;
    ringOfCamps(sim, base.x, base.z, 14);
    await rig.open();
    const guest = rig.guest();
    expect(await rig.join(guest)).toBeNull();
    await rig.run(3000);
    expect(sim.count).toBe(32);
    const seen = drawn(guest, rig.net.nowMs);
    expect(seen.length).toBe(32);
    for (const c of seen) {
      const host = sim.get(c.id);
      expect(host).not.toBeNull();
      if (!host) continue;
      expect(Math.hypot(host.x - c.x, host.z - c.z)).toBeLessThan(3);
    }
  });
});

/** Host positions after each creature tick, by the host's clock. */
interface Frame {
  t: number;
  at: Map<number, { x: number; z: number }>;
}

function hostAt(frames: Frame[], t: number, id: number): { x: number; z: number } | null {
  let lo = 0;
  let hi = frames.length - 1;
  if (hi < 1 || t < frames[0].t || t > frames[hi].t) return null;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].t <= t) lo = mid;
    else hi = mid;
  }
  const a = frames[lo].at.get(id);
  const b = frames[hi].at.get(id);
  if (!a || !b) return null;
  const f = frames[hi].t === frames[lo].t ? 0 : (t - frames[lo].t) / (frames[hi].t - frames[lo].t);
  return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f };
}

/** A guest walking a circle of `radius` around (x, z), once in `periodMs`. */
function circle(
  base: { x: number; y: number; z: number },
  radius: number,
  periodMs: number,
  phase: number,
  t: number,
) {
  const a = (t / periodMs) * Math.PI * 2 + phase;
  return {
    x: base.x + Math.cos(a) * radius,
    y: base.y,
    z: base.z + Math.sin(a) * radius,
    yaw: a,
    pitch: 0,
  };
}

describe("guests see the host's creatures (Phase 9A2 AC10.2)", () => {
  it('Phase 9A2 AC10.2: one host, three guests, 40 s: close to the host, in range within 1 s, never far beyond', async () => {
    const sim = testSim();
    const rig = new Rig({ creatures: sim, hostChunks: 4, minDelayMs: 5, maxDelayMs: 20 });
    const base = { ...rig.hostPose };
    ringOfCamps(sim, base.x, base.z, 14);
    await rig.open();
    for (let i = 0; i < 3; i++) expect(await rig.join(rig.guest())).toBeNull();
    const frames: Frame[] = [];
    const since = rig.guests.map(() => new Map<number, number>());
    let lastTick = -1;
    let worst = 0;
    let checks = 0;
    const errors: number[] = [];
    const late: string[] = [];
    const far: string[] = [];
    let fled = 0;
    const start = rig.net.nowMs;
    const radii = [10, 30, 58];
    while (rig.net.nowMs - start < 40_000) {
      const t = rig.net.nowMs;
      // The host stands still; the guests walk circles through and out of the camps.
      rig.guests.forEach((g, i) =>
        g.client.setPose(circle(base, radii[i], 20_000 + i * 7_000, i * 2, t), t),
      );
      await rig.run(10);
      const now = rig.net.nowMs;
      if (sim.ticks !== lastTick) {
        lastTick = sim.ticks;
        const at = new Map<number, { x: number; z: number }>();
        for (let i = 0; i < sim.count; i++) {
          const c = sim.creatures[i];
          at.set(c.id, { x: c.x, z: c.z });
          if (c.state === CreatureState.FLEE) fled++;
        }
        frames.push({ t: now, at });
      }
      if (now - start < 2000) continue;
      rig.guests.forEach((g, i) => {
        const pose = circle(base, radii[i], 20_000 + i * 7_000, i * 2, now);
        const shown = drawn(g, now);
        const ids = new Set(g.client.creatures.latest().map((c) => c.id));
        for (const c of shown) {
          const d = Math.hypot(c.x - pose.x, c.z - pose.z);
          if (d > CREATURE_GUEST_RADIUS + 8) far.push(`${c.id} at ${d.toFixed(1)}`);
          // The host's position at the guest's render point (the delay and the mean latency).
          const h = hostAt(frames, now - CREATURE_INTERP_DELAY_MS - 12, c.id);
          if (!h) continue;
          const e = Math.hypot(h.x - c.x, h.z - c.z);
          errors.push(e);
          worst = Math.max(worst, e);
          checks++;
        }
        // Creatures well inside the radius must be there within a second.
        for (let k = 0; k < sim.count; k++) {
          const c = sim.creatures[k];
          const inside = Math.hypot(c.x - pose.x, c.z - pose.z) <= CREATURE_GUEST_RADIUS - 1;
          if (!inside) {
            since[i].delete(c.id);
            continue;
          }
          const from = since[i].get(c.id) ?? now;
          since[i].set(c.id, from);
          if (now - from > 1000 && !ids.has(c.id)) late.push(`guest ${i} ${c.id}`);
        }
      });
    }
    errors.sort((a, b) => a - b);
    const p99 = errors[Math.floor(errors.length * 0.99)];
    console.log(
      `AC10.2: ${checks} checks, error median ${errors[errors.length >> 1].toFixed(3)}, p99 ${p99.toFixed(3)}, max ${worst.toFixed(3)} blocks; flee ticks ${fled}`,
    );
    expect(checks).toBeGreaterThan(50_000);
    expect(fled).toBeGreaterThan(0);
    expect(worst).toBeLessThan(0.5);
    expect(late).toEqual([]);
    expect(far).toEqual([]);
  }, 60_000);
});

/** A pose of the `players` scenario: player `i` (0 the host) on a small circle. */
function playersPose(base: { x: number; y: number; z: number }, i: number, t: number) {
  const a = t / 1000 + (i * Math.PI) / 2;
  return {
    x: base.x + Math.cos(a) * (1.5 + i),
    y: base.y,
    z: base.z + Math.sin(a) * (1.5 + i),
    yaw: a,
    pitch: 0.1 * i,
  };
}

describe('the traffic of creatures (Phase 9A2 AC10.4, Phase 9D2 AC12.2)', () => {
  it('Phase 9D2 AC12.2: four moving players and 32 creatures in range of all: compact rows, creatures ≤ 5.0 kB/s, all ≤ 17 kB/s', async () => {
    const sim = testSim();
    const rig = new Rig({ creatures: sim, hostChunks: 4, minDelayMs: 5, maxDelayMs: 20 });
    const meter = new TrafficMeter(() => rig.net.nowMs);
    const counted = countedNetwork(
      { signaling: () => rig.net.signaling(), directory: rig.net.directory() },
      meter,
    );
    // The creatures' share: what the host's connections send in `creatures` messages.
    let creatureBytes = 0;
    const hostSignaling = counted.signaling();
    hostSignaling.onConnection = (conn) => {
      const send = conn.send.bind(conn);
      conn.send = (text: string) => {
        if (text.startsWith('{"t":"creatures"')) creatureBytes += text.length;
        send(text);
      };
      rig.host.accept(conn);
    };
    const base = { ...rig.hostPose };
    ringOfCamps(sim, base.x, base.z, 16);
    await rig.settle(hostSignaling.open('mc-test123-r-ABCDEF'));
    for (let i = 0; i < 3; i++) expect(await rig.join(rig.guest())).toBeNull();
    await rig.run(3000);
    expect(sim.count).toBe(32);
    const before = meter.outBytes;
    const creaturesBefore = creatureBytes;
    const start = rig.net.nowMs;
    let active = 0;
    let moving = 0;
    let ticks = 0;
    let lastTick = sim.ticks;
    for (let step = 0; step < 1000; step++) {
      const t = rig.net.nowMs;
      rig.hostPose = playersPose(base, 0, t);
      rig.guests.forEach((g, i) => g.client.setPose(playersPose(base, i + 1, t), t));
      await rig.run(10);
      await rig.run(7, true);
      if (sim.ticks !== lastTick) {
        lastTick = sim.ticks;
        ticks++;
        active += sim.count;
        for (let k = 0; k < sim.count; k++) {
          if (sim.creatures[k].state !== CreatureState.IDLE) moving++;
        }
      }
    }
    const seconds = (rig.net.nowMs - start) / 1000;
    const all = (meter.outBytes - before) / seconds;
    const mine = (creatureBytes - creaturesBefore) / seconds;
    console.log(
      `AC10.4: host sends ${(all / 1024).toFixed(2)} kB/s, creatures ${(mine / 1024).toFixed(2)} kB/s; ${(active / ticks).toFixed(1)} active, ${((moving / active) * 100).toFixed(0)} % not idle`,
    );
    expect(active / ticks).toBe(32);
    for (const g of rig.guests) expect(g.client.creatures.size).toBe(32);
    // 9A2 measured 7.6 and 19.6 with full rows (limits 8 and 20).
    expect(mine).toBeLessThanOrEqual(5.0 * 1024);
    expect(all).toBeLessThanOrEqual(17 * 1024);
  }, 60_000);
});

describe('short numbers per guest (Phase 9D2 AC12.1)', () => {
  it('Phase 9D2 AC12.1: numbers are the smallest free ones, reused only after `gone`; a reconnect numbers afresh', async () => {
    const sim = testSim();
    const rig = new Rig({ creatures: sim, hostChunks: 4 });
    const { x, z } = rig.hostPose;
    sim.spawnCamp(SpeciesId.TUFTHOP, x + 6, z, 3);
    await rig.open();
    const g = rig.guest();
    expect(await rig.join(g)).toBeNull();
    await rig.run(1000);
    const host = rig.host.creatures;
    if (!host) throw new Error('no creatures');
    const ids = host.interestOf(2);
    expect(ids.length).toBe(3);
    expect(ids.map((id) => host.numberOf(2, id)).sort()).toEqual([0, 1, 2]);
    // One leaves the set (despawned), another camp enters in the same round: the freed
    // number is not reused before the guest got its `gone`.
    const leaving = ids[1];
    const freed = host.numberOf(2, leaving);
    const sent: { c: unknown[][]; gone: number[] }[] = [];
    const pose = { x, y: rig.hostPose.y, z, yaw: 0, pitch: 0 };
    sim.remove(leaving, 'killed');
    sim.spawnCamp(SpeciesId.BRAMBLEBUCK, x - 6, z, 1);
    const tick = (): void => {
      for (let i = 0; i < 10; i++) sim.tick([pose], host.view);
    };
    tick();
    const first = host.messageFor(2, pose, rig.net.nowMs + 1000);
    if (first) sent.push(first);
    const second = host.messageFor(2, pose, rig.net.nowMs + 2000);
    if (second) sent.push(second);
    expect(sent[0].gone).toEqual([freed]);
    const newcomer = host.interestOf(2).find((id) => !ids.includes(id));
    expect(newcomer).toBeDefined();
    if (newcomer === undefined) return;
    expect(host.numberOf(2, newcomer)).toBe(3);
    // A creature entering after the `gone` gets the freed number.
    sim.spawnCamp(SpeciesId.TUFTHOP, x, z + 6, 1);
    tick();
    host.messageFor(2, pose, rig.net.nowMs + 3000);
    const third = host.interestOf(2).find((id) => !ids.includes(id) && id !== newcomer);
    expect(third !== undefined && host.numberOf(2, third)).toBe(freed);
    // A reconnect (a new welcome) starts at 0 again.
    host.welcomeFor(2, pose, rig.net.nowMs + 4000);
    const again = host.interestOf(2).map((id) => host.numberOf(2, id));
    expect(again.sort()).toEqual([0, 1, 2, 3]);
  });
});

describe('a camp far from the host (Phase 9A2 AC10.3)', () => {
  it('Phase 9A2 AC10.3: a camp near a guest 300 blocks away wakes through FarReader and keeps the rules', async () => {
    const planner = campPlanner(1337, CLASSIC_GEN);
    const sim = new CreatureSim(planner);
    const rig = new Rig({ creatures: sim });
    const { x: sx, z: sz } = planner.spawn;
    const found: Camp[] = [];
    planner.campsIn(sx - 340, sz - 340, sx + 340, sz + 340, found);
    const camp = found.find((c) => {
      const d = Math.hypot(c.x - sx, c.z - sz);
      return d >= 290 && d <= 330;
    });
    expect(camp).toBeDefined();
    if (!camp) return;
    await rig.open();
    const guest = rig.guest({ view: 5 });
    expect(await rig.join(guest)).toBeNull();
    // An independent reader of the same blocks checks the rules.
    const check = new FarReader(rig.world, 512);
    const solid = (x: number, y: number, z: number) => BLOCK_SOLID[check.getBlock(x, y, z)] === 1;
    const terrain = getTerrain(1337, CLASSIC_GEN);
    const gx = camp.x + 20;
    const gz = camp.z;
    const pose = { x: gx + 0.5, y: terrain.heightAt(gx, gz) + 1, z: gz + 0.5, yaw: 0, pitch: 0 };
    guest.client.setPose(pose, rig.net.nowMs, true);
    const violations: string[] = [];
    let mostCached = 0;
    let awakeTicks = 0;
    let lastTick = sim.ticks;
    const view = rig.host.creatures?.view;
    expect(view).toBeDefined();
    for (let step = 0; step < 6000; step++) {
      await rig.run(10);
      mostCached = Math.max(mostCached, rig.host.reader.cached);
      if (sim.ticks === lastTick) continue;
      lastTick = sim.ticks;
      let mine = 0;
      for (let k = 0; k < sim.count; k++) {
        const c = sim.creatures[k];
        if (c.campId !== camp.id) continue;
        mine++;
        const where = `${c.id} at ${c.x.toFixed(2)},${c.y.toFixed(2)},${c.z.toFixed(2)}`;
        const fy = Math.floor(c.y + 1e-6);
        if (check.getBlock(Math.floor(c.x), fy, Math.floor(c.z)) === Block.WATER) {
          violations.push(`water ${where}`);
        }
        const inside = boxHitsSolid(
          { isSolidAt: solid, isWaterAt: () => false, isLoaded: () => true },
          c.x,
          c.y,
          c.z,
          c.width,
          c.height,
        );
        if (inside) violations.push(`inside ${where}`);
        const home = Math.hypot(c.x - c.homeX, c.z - c.homeZ);
        if (c.state !== CreatureState.FLEE && home > c.species.leash + CREATURE_LEASH_SLACK + 0.5) {
          violations.push(`leash ${where}`);
        }
        if (view && !view.isLoaded(toChunkCoord(c.x), toChunkCoord(c.z))) {
          violations.push(`unloaded ${where}`);
        }
        // Not in the host's own chunks: the blocks came from the side.
        if (rig.world.hasChunk(toChunkCoord(c.x), toChunkCoord(c.z))) {
          violations.push(`host chunk ${where}`);
        }
      }
      if (mine === camp.count) awakeTicks++;
    }
    console.log(
      `AC10.3: camp ${camp.id} (${['', 'Tufthop', 'Bramblebuck'][camp.species]}, ${camp.count}) at ${Math.round(camp.x - sx)}, ${Math.round(camp.z - sz)} from the spawn: full for ${awakeTicks} ticks, FarReader at most ${mostCached} chunks`,
    );
    expect(awakeTicks).toBeGreaterThan(1000);
    expect(violations.slice(0, 5)).toEqual([]);
    expect(mostCached).toBeLessThanOrEqual(AUTHORITY_CACHE_CHUNKS);
    // The guest sees them.
    expect(
      guest.client.creatures.latest().filter((c) => Math.floor(c.id / 8) === camp.id).length,
    ).toBe(camp.count);
    expect(rig.world.verifyLight()).toBe(0);
  }, 60_000);

  it('camps that would need more side chunks than the budget wait', () => {
    const rig = new Rig();
    const view = new HostCreatureWorld(rig.world, rig.host.reader);
    // The host's chunks cost nothing; far from them every chunk counts.
    expect(view.wakeCost(rig.hostPose.x, rig.hostPose.z, 8)).toBe(0);
    expect(view.wakeCost(5000, 5000, 20)).toBeGreaterThanOrEqual(9);
    const terrain = getTerrain(1337, CLASSIC_GEN);
    const sim = new CreatureSim(new CampPlanner(terrain, findSpawn(terrain), undefined, false));
    // Six camps around a far guest: each needs up to 16 side chunks; the budget is 24.
    for (let i = 0; i < 6; i++) sim.spawnCamp(2, 5000 + i * 40, 5000, 2);
    const guest = { id: 2, pose: { x: 5100, y: 80, z: 5000, yaw: 0, pitch: 0 }, view: 16 };
    view.setGuests([guest]);
    for (let t = 1; t <= 40; t++) sim.step(t * 50, [guest.pose], view);
    const awake = sim.camps().filter((c) => c.awake);
    expect(awake.length).toBeGreaterThan(0);
    expect(awake.length).toBeLessThan(6);
    let cost = 0;
    for (const c of awake) cost += view.wakeCost(c.x + 0.5, c.z + 0.5, 14 + CREATURE_LEASH_SLACK);
    expect(cost).toBeLessThanOrEqual(view.wakeBudget);
    expect(rig.host.reader.cached).toBeLessThanOrEqual(AUTHORITY_CACHE_CHUNKS);
  });
});

describe('joining, leaving, reconnecting (Phase 9A2 AC10.5)', () => {
  it('Phase 9A2 AC10.5: a late joiner gets the creatures near it in welcome', async () => {
    const sim = testSim();
    const rig = new Rig({ creatures: sim, hostChunks: 4 });
    ringOfCamps(sim, rig.hostPose.x, rig.hostPose.z, 14);
    await rig.open();
    const first = rig.guest();
    expect(await rig.join(first)).toBeNull();
    await rig.run(2000);
    const late = rig.guest();
    expect(await rig.join(late)).toBeNull();
    expect(late.welcome?.creatures.length).toBe(32);
    // Right after `ready`, before any `creatures` message.
    expect(late.client.creatures.size).toBe(32);
    for (const row of late.welcome?.creatures ?? []) {
      if (!isEntryRow(row)) throw new Error('welcome has entry rows only');
      const [, id, , , x, , z] = row;
      const c = sim.get(id);
      expect(c).not.toBeNull();
      if (c) expect(Math.hypot(c.x - x / 100, c.z - z / 100)).toBeLessThan(2);
    }
  });

  it('Phase 9A2 AC10.5: a guest who reconnects shows no stale creature after 2 s', async () => {
    const sim = testSim();
    const rig = new Rig({ creatures: sim, hostChunks: 4 });
    ringOfCamps(sim, rig.hostPose.x, rig.hostPose.z, 14);
    await rig.open();
    const g = rig.guest();
    expect(await rig.join(g)).toBeNull();
    await rig.run(2000);
    expect(g.client.creatures.size).toBe(32);
    // The host is away for a while; meanwhile some creatures are removed there.
    rig.net.reachable = false;
    g.client.dropConnection();
    await rig.run(100);
    expect(g.client.status).toBe('reconnecting');
    expect(g.client.creatures.size).toBe(0);
    const removed = sim.creatures.slice(0, 5).map((c) => c.id);
    for (const id of removed) sim.remove(id, 'despawn');
    await rig.run(3000);
    rig.net.reachable = true;
    await rig.run(4000);
    expect(g.client.status).toBe('online');
    await rig.run(2000);
    const shown = g.client.creatures.latest();
    expect(shown.length).toBe(sim.count);
    for (const c of shown) {
      expect(removed).not.toContain(c.id);
      expect(sim.get(c.id)).not.toBeNull();
    }
  });

  it('a guest drops creatures the host has not confirmed for 2 s', () => {
    const buffer = new CreatureBuffer();
    buffer.apply([[0, 8, 1, 1, 100, 7000, 100, 0, 0]], [], 1000, 10);
    expect(buffer.sample(1400, []).length).toBe(1);
    expect(buffer.sample(2900, []).length).toBe(1);
    // An empty message confirms it.
    buffer.apply([], [], 2900, 48);
    expect(buffer.sample(4800, []).length).toBe(1);
    expect(buffer.sample(5000, []).length).toBe(0);
    expect(buffer.size).toBe(0);
    // Its number stays: a later short row brings it back.
    buffer.apply(
      [
        [0, 100, 7000, 100, 0, 0],
        [1, 9, 2, 1, 0, 7000, 0, 0, 0],
      ],
      [],
      6000,
      100,
    );
    expect(buffer.size).toBe(2);
    // `gone` takes one out at once.
    buffer.apply([], [0], 6100, 102);
    expect(buffer.latest().map((c) => c.id)).toEqual([9]);
  });

  it("Phase 9A2 AC10.5: closing the room keeps the host's creatures; a leaving guest is forgotten", async () => {
    const sim = testSim();
    const rig = new Rig({ creatures: sim, hostChunks: 4 });
    ringOfCamps(sim, rig.hostPose.x, rig.hostPose.z, 14);
    await rig.open();
    const g = rig.guest();
    expect(await rig.join(g)).toBeNull();
    await rig.run(2000);
    expect(rig.host.creatures?.interestOf(2).length).toBe(32);
    g.client.leave();
    await rig.run(200);
    expect(rig.host.creatures?.interestOf(2)).toEqual([]);
    const before = sim.count;
    const ticks = sim.ticks;
    rig.host.close();
    await rig.run(500);
    // The room no longer steps them; the sim and its creatures are the host screen's again.
    expect(sim.ticks).toBe(ticks);
    expect(sim.count).toBe(before);
  });
});

describe('no hostile creatures in rooms before 9D2 (Phase 9D1 AC10.3)', () => {
  it('Phase 9D1 AC10.3: no hostile camp wakes while a room holds the sim; closing it wakes them', async () => {
    const sim = testSim();
    const rig = new Rig({ creatures: sim, hostChunks: 4 });
    const { x, z } = rig.hostPose;
    sim.spawnCamp(SpeciesId.SNARLSTUMP, x + 6, z, 3, 1);
    sim.spawnCamp(SpeciesId.TUFTHOP, x - 6, z, 3);
    await rig.open();
    expect(sim.hostileOn).toBe(false);
    const g = rig.guest();
    expect(await rig.join(g)).toBeNull();
    await rig.run(3000);
    const hostile = (): number =>
      sim.creatures.slice(0, sim.count).filter((c) => c.species.hostile).length;
    expect(sim.count).toBe(3);
    expect(hostile()).toBe(0);
    expect(drawn(g, rig.net.nowMs).every((c) => c.species !== SpeciesId.SNARLSTUMP)).toBe(true);
    expect(drawn(g, rig.net.nowMs).length).toBe(3);
    rig.host.close();
    await rig.run(200);
    expect(sim.hostileOn).toBe(true);
    // The screen ticks the sim again: the hostile camp wakes.
    const view = rig.host.creatures?.view;
    if (!view) throw new Error('no view');
    const pose = { x, y: rig.hostPose.y, z };
    for (let i = 0; i < 10; i++) sim.step(sim.nowMs + 50, [pose], view);
    expect(hostile()).toBe(3);
  });
});
