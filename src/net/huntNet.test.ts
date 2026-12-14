// Hunting in a room (Phase 9C2 AC9.2, AC9.3, AC9.6): the host checks a guest's hit against
// the creature's recent positions, the killing hit gets the drops, the cooldown and the rate.
import { describe, expect, it } from 'vitest';
import type { Action } from '../actions/actions';
import { CREATURE_ROW_HURT, type Creature, CreatureState } from '../creatures/brain';
import { CampPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { SpeciesId } from '../creatures/species';
import {
  ACTION_RATE_LIMIT,
  CREATURE_DEATH_MS,
  CREATURE_HURT_FLASH_MS,
  CREATURE_INTERP_DELAY_MS,
  HIT_REWIND_MS,
  HIT_REWIND_SLACK,
  MELEE_REACH_TOLERANCE,
  PLAYER_EYE_HEIGHT,
  ROOM_HIT_SLACK_MS,
} from '../game/config';
import { distanceToBox, hitLimitOf, meleeOf } from '../hunting/attack';
import { Item } from '../items/items';
import { findSpawn } from '../world/generation/spawn';
import { getTerrain } from '../world/generation/terrain';
import { CLASSIC_GEN } from '../world/generation/worldOptions';
import { Rig, type RigGuest } from '../testing/netRig';
import { TASKS } from '../progress/tables';
import type { GuestCreature } from './creatureBuffer';
import { TrafficMeter, countedNetwork } from './traffic';

/** A sim with only test camps (no derived ones) for seed 1337, generator 1. */
function testSim(): CreatureSim {
  const terrain = getTerrain(1337, CLASSIC_GEN);
  return new CreatureSim(new CampPlanner(terrain, findSpawn(terrain), undefined, false));
}

/** Every task before chapter 6 done: the book is open on "Hunting". */
const HUNTING_BOOK = {
  done: TASKS.filter((t) => t.chapter < 6).map((t) => t.id),
  counts: [],
};

async function until(rig: Rig, check: () => boolean, maxMs = 10_000): Promise<void> {
  for (let t = 0; t < maxMs; t += 10) {
    if (check()) return;
    await rig.run(10);
  }
  throw new Error('condition not reached');
}

const heights = new WeakMap<Creature, number>();

/** Keeps a creature standing at (x, z), idle, at the height where it appeared. */
function hold(c: Creature, x: number, z: number): void {
  const y = heights.get(c) ?? c.y;
  heights.set(c, y);
  c.x = c.px = x;
  c.y = c.py = y;
  c.z = c.pz = z;
  c.vx = c.vy = c.vz = 0;
  c.knocked = false;
  c.onGround = true;
  if (c.state === CreatureState.DYING) return;
  c.state = CreatureState.IDLE;
  c.timer = 100;
}

/** Runs the room for `ms`, holding the creature at (x, z) after every 10 ms. */
async function runHolding(rig: Rig, c: Creature, x: number, z: number, ms: number) {
  for (let t = 0; t < ms; t += 10) {
    hold(c, x, z);
    await rig.run(10);
  }
  hold(c, x, z);
}

/**
 * A room in Adventure with a camp of `count` creatures of `species` 12 blocks east of the
 * spawn and the guests 2.5 blocks west (Balance 1: the hand's reach) of the camp, looking at it.
 */
async function huntingRoom(
  names: string[],
  species: number = SpeciesId.TUFTHOP,
  count = 1,
  delays = { minDelayMs: 10, maxDelayMs: 10 },
) {
  const sim = testSim();
  const rig = new Rig({
    mode: 'gathering',
    creatures: sim,
    progress: HUNTING_BOOK,
    hostChunks: 3,
    ...delays,
  });
  const base = rig.hostPose;
  const camp = { x: Math.floor(base.x) + 12, z: Math.floor(base.z) };
  sim.spawnCamp(species, camp.x, camp.z, count);
  await rig.open();
  const gs: RigGuest[] = [];
  for (const name of names) {
    const g = rig.guest({ name });
    expect(await rig.join(g, 5000)).toBeNull();
    gs.push(g);
  }
  await until(rig, () => sim.count === count);
  const c = sim.creatures[0];
  // Where it appeared: a standing cell (the camp's centre may lie on a slope).
  const at = { x: c.x, z: c.z };
  await runHolding(rig, c, at.x, at.z, 100);
  for (const g of gs) {
    const pose = { x: at.x - 2.5, y: c.y, z: at.z, yaw: -Math.PI / 2, pitch: 0 };
    g.client.setPose(pose, rig.net.nowMs, true, false, false, true);
  }
  await runHolding(rig, c, at.x, at.z, 200);
  return { rig, sim, gs, c, at };
}

/** A guest's action and the host's answer to it, holding the creature meanwhile. */
async function hitHolding(
  rig: Rig,
  g: RigGuest,
  action: Action,
  c: Creature | null = null,
  at: { x: number; z: number } | null = null,
) {
  const answers = g.answers.length;
  g.client.submit(action);
  for (let t = 0; t < 2000 && g.answers.length === answers; t += 10) {
    if (c && at) hold(c, at.x, at.z);
    await rig.run(10);
  }
  const answer = g.answers.at(-1);
  if (!answer || g.answers.length === answers) throw new Error('no answer');
  return answer.result;
}

/** Polish 3: the bytes the readout added to the host's messages so far. */
function readoutBytes(rig: Rig): number {
  return (rig.host.creatures?.healthBytes ?? 0) + rig.host.readoutBytes;
}

function slotsOf(rig: Rig, g: RigGuest) {
  const id = g.client.selfId;
  const door = id === null ? null : rig.host.guestRecordDoor(id);
  if (!door) throw new Error('no member');
  return door.record.slots;
}

function countOf(rig: Rig, g: RigGuest, item: number): number {
  return slotsOf(rig, g).reduce((n, s) => n + (s?.item === item ? s.count : 0), 0);
}

describe('hits in a room (Phase 9C2 AC9.2)', () => {
  it("Phase 9C2 AC9.2: a guest's hit on a creature that moved 1.5 blocks since its view is accepted", async () => {
    const { rig, gs, c, at } = await huntingRoom(['Anna']);
    const [g] = gs;
    expect(g.client.selfId).not.toBeNull();
    // The creature steps 1.5 further away: now out of reach, 200 ms ago within it.
    const away = at.x + 1.5;
    await runHolding(rig, c, away, at.z, 200);
    const eye = { x: at.x - 2.5, y: c.y + PLAYER_EYE_HEIGHT, z: at.z };
    const box = { x: away, y: c.y, z: at.z, width: c.width, height: c.height };
    expect(distanceToBox(eye.x, eye.y, eye.z, box)).toBeGreaterThan(hitLimitOf(null) + 0.5);
    const result = await hitHolding(rig, g, { kind: 'hit', creature: c.id }, c, {
      x: away,
      z: at.z,
    });
    expect(result).toMatchObject({ ok: true });
    expect(c.health).toBe(3);
  });

  it('Phase 9C2 AC9.2: a hit on a position older than the rewind is refused reach', async () => {
    const { rig, gs, c, at } = await huntingRoom(['Anna']);
    const [g] = gs;
    const away = at.x + 1.5;
    await runHolding(rig, c, away, at.z, HIT_REWIND_MS + 300);
    const result = await hitHolding(rig, g, { kind: 'hit', creature: c.id }, c, {
      x: away,
      z: at.z,
    });
    expect(result).toEqual({ ok: false, reason: 'reach' });
    expect(c.health).toBe(4);
  });

  it("Phase 9C2 AC9.2, AC9.3: the killing hit's actor gets the drops, the other none; the kill counts for the room's book", async () => {
    const { rig, gs, c, at } = await huntingRoom(['Anna', 'Bert']);
    const [a, b] = gs;
    // Anna hits three times by hand (4 health, 1 each), Bert makes the kill.
    for (let i = 0; i < 3; i++) {
      expect(await hitHolding(rig, a, { kind: 'hit', creature: c.id }, c, at)).toMatchObject({
        ok: true,
      });
      await runHolding(rig, c, at.x, at.z, 400);
    }
    expect(c.health).toBe(1);
    expect(countOf(rig, a, Item.RAW_MEAT)).toBe(0);
    const kill = await hitHolding(rig, b, { kind: 'hit', creature: c.id }, c, at);
    expect(kill).toMatchObject({ ok: true });
    if (kill.ok) {
      expect(kill.notices).toContainEqual({ item: Item.TUFT, count: 4 });
    }
    expect(c.state).toBe(CreatureState.DYING);
    expect(countOf(rig, b, Item.RAW_MEAT)).toBe(1);
    expect(countOf(rig, b, Item.TUFT)).toBe(4);
    expect(countOf(rig, a, Item.RAW_MEAT)).toBe(0);
    expect(countOf(rig, a, Item.TUFT)).toBe(0);
    // Bert's screen gets its record; the room's book counts the kill for task 22.
    await rig.run(100);
    expect(b.records.at(-1)?.slots.some((s) => s?.item === Item.TUFT)).toBe(true);
    const counted = (p: { counts: readonly { task: number; count: number }[] }) =>
      p.counts.find((t) => t.task === 22)?.count ?? 0;
    expect(counted(rig.hostProgress)).toBe(1);
    expect(counted(a.progress)).toBe(1);
    expect(counted(b.progress)).toBe(1);
  });

  it('Phase 9C2 AC9.3: a guest finishing a hunt task: every member sees the task notice', async () => {
    const book = { done: HUNTING_BOOK.done, counts: [{ task: 22, count: 3 }] };
    const { rig, gs, c, at } = await huntingRoom(['Anna', 'Bert']);
    rig.host.local.replaceProgress(book);
    await rig.run(100);
    const [a, b] = gs;
    c.health = 1;
    expect(await hitHolding(rig, a, { kind: 'hit', creature: c.id }, c, at)).toMatchObject({
      ok: true,
    });
    await rig.run(100);
    expect(rig.hostProgress.done).toContain(22);
    for (const outcomes of [rig.hostOutcomes, a.outcomes, b.outcomes]) {
      expect(outcomes.some((o) => o.kind === 'taskDone' && o.task === 22)).toBe(true);
    }
  });

  it('Phase 9C2 AC9.2: two kills in one host step: the second is gone', async () => {
    const { rig, gs, c, at } = await huntingRoom(['Anna', 'Bert']);
    const [a, b] = gs;
    c.health = 1;
    const before = [a.answers.length, b.answers.length];
    // Both arrive after the same 10 ms delay, in the same host step.
    a.client.submit({ kind: 'hit', creature: c.id });
    b.client.submit({ kind: 'hit', creature: c.id });
    await until(rig, () => a.answers.length > before[0] && b.answers.length > before[1]);
    const results = [a.answers.at(-1)?.result, b.answers.at(-1)?.result];
    expect(results[0]).toMatchObject({ ok: true });
    expect(results[1]).toEqual({ ok: false, reason: 'gone' });
    expect(countOf(rig, a, Item.TUFT)).toBe(4);
    expect(countOf(rig, b, Item.TUFT)).toBe(0);
    void at;
  });

  it("Phase 9C2 AC9.2: the host's own hit uses the current position, as alone", async () => {
    const { rig, sim, c, at } = await huntingRoom([]);
    void sim;
    // The host's player stands 2.5 west of the creature; it then steps 1.5 further away.
    rig.hostPose = { ...rig.hostPose, x: at.x - 2.5, y: c.y, z: at.z };
    await runHolding(rig, c, at.x + 1.5, at.z, 200);
    const answers = rig.hostAnswers.length;
    rig.host.local.submit({ kind: 'hit', creature: c.id });
    await until(rig, () => rig.hostAnswers.length > answers);
    expect(rig.hostAnswers.at(-1)?.result).toEqual({ ok: false, reason: 'reach' });
    hold(c, at.x, at.z);
    rig.host.local.submit({ kind: 'hit', creature: c.id });
    await until(rig, () => rig.hostAnswers.length > answers + 1);
    expect(rig.hostAnswers.at(-1)?.result).toMatchObject({ ok: true });
  });
});

describe("a guest's cooldown and rate (Phase 9C2 AC9.6)", () => {
  it('Phase 9C2 AC9.6: hits faster than the cooldown minus the slack are refused early; rate still applies', async () => {
    const { rig, gs, c, at } = await huntingRoom(['Anna'], SpeciesId.BRAMBLEBUCK);
    const [g] = gs;
    expect(await hitHolding(rig, g, { kind: 'hit', creature: c.id }, c, at)).toMatchObject({
      ok: true,
    });
    // 150 ms later (cooldown 400 − a guest's slack `ROOM_HIT_SLACK_MS` 200, Balance 1b): early.
    expect(400 - ROOM_HIT_SLACK_MS).toBe(200);
    await runHolding(rig, c, at.x, at.z, 150 - 20);
    expect(await hitHolding(rig, g, { kind: 'hit', creature: c.id }, c, at)).toEqual({
      ok: false,
      reason: 'early',
    });
    await runHolding(rig, c, at.x, at.z, 400);
    expect(await hitHolding(rig, g, { kind: 'hit', creature: c.id }, c, at)).toMatchObject({
      ok: true,
    });
    // A burst beyond the rate limit: the extra ones are refused `rate` before any check.
    await runHolding(rig, c, at.x, at.z, 1100);
    const from = g.answers.length;
    for (let i = 0; i < ACTION_RATE_LIMIT + 3; i++)
      g.client.submit({ kind: 'hit', creature: c.id });
    await until(rig, () => g.answers.length >= from + ACTION_RATE_LIMIT + 3);
    const reasons = g.answers.slice(from).map((a) => (a.result.ok ? 'ok' : a.result.reason));
    expect(reasons[0]).toBe('ok');
    expect(reasons.filter((r) => r === 'early').length).toBe(ACTION_RATE_LIMIT - 1);
    expect(reasons.filter((r) => r === 'rate').length).toBe(3);
  });
});

describe('guests see hurt and dying (Phase 9C2 AC9.4)', () => {
  it('Phase 9C2 AC9.4: a hit sends a hurt row at once; the guest tints it late, like its position', async () => {
    const { rig, gs, c, at } = await huntingRoom(['Anna', 'Bert']);
    const [a, b] = gs;
    const sentBefore = rig.host.creatures?.messagesSent ?? 0;
    expect(await hitHolding(rig, a, { kind: 'hit', creature: c.id }, c, at)).toMatchObject({
      ok: true,
    });
    // The answer and the rows left in the same host step: both guests hold `hurt` now.
    expect(rig.host.creatures?.messagesSent).toBeGreaterThan(sentBefore);
    for (const g of [a, b]) {
      expect(g.client.creatures.latest().find((k) => k.id === c.id)?.state).toBe(CREATURE_ROW_HURT);
    }
    const now = rig.net.nowMs;
    const shown = (g: RigGuest, t: number) =>
      g.client.creatures.sample(t, []).find((k) => k.id === c.id);
    expect(shown(b, now)?.hurt).toBe(false);
    expect(shown(b, now + CREATURE_INTERP_DELAY_MS)?.hurt).toBe(true);
    expect(shown(b, now + CREATURE_INTERP_DELAY_MS + CREATURE_HURT_FLASH_MS + 20)?.hurt).toBe(
      false,
    );
    // The next round says the brain state again (it flees).
    await runHolding(rig, c, at.x + 0.3, at.z, 300);
    expect(b.client.creatures.latest().find((k) => k.id === c.id)?.state).not.toBe(
      CREATURE_ROW_HURT,
    );
  });

  it('Phase 9C2 AC9.4: a kill sends dying; the guest draws the whole fall, then drops it', async () => {
    const { rig, gs, c, at } = await huntingRoom(['Anna', 'Bert']);
    const [a, b] = gs;
    c.health = 1;
    expect(await hitHolding(rig, a, { kind: 'hit', creature: c.id }, c, at)).toMatchObject({
      ok: true,
    });
    const id = c.id;
    expect(b.client.creatures.latest().find((k) => k.id === id)?.state).toBe(CreatureState.DYING);
    const start = rig.net.nowMs + CREATURE_INTERP_DELAY_MS;
    const out: GuestCreature[] = [];
    const fallAt = (t: number) => b.client.creatures.sample(t, out).find((k) => k.id === id);
    expect(fallAt(start)?.hurt).toBe(true);
    // Halfway, within one host step of 50 ms (the guests stand nearer since Balance 1).
    expect(Math.abs((fallAt(start + CREATURE_DEATH_MS / 2)?.fall ?? 0) - 0.5)).toBeLessThan(0.1);
    // The host removes it after its fall and says `gone` (within a send round); the guest,
    // 300 ms behind, ends the fall first and then drops it.
    await until(rig, () => rig.host.creatures?.sim.get(id) === null);
    await rig.run(300);
    expect(b.client.creatures.size).toBe(1);
    expect(fallAt(start + CREATURE_DEATH_MS - 50)?.fall).toBeGreaterThan(0.9);
    expect(fallAt(start + CREATURE_DEATH_MS + 50)).toBeUndefined();
    expect(b.client.creatures.size).toBe(0);
  });

  it('Phase 9C2 AC9.2: a full inventory keeps what fits and tells the guest (lost)', async () => {
    const { rig, gs, c, at } = await huntingRoom(['Anna']);
    const [g] = gs;
    const id = g.client.selfId;
    const door = id === null ? null : rig.host.guestRecordDoor(id);
    if (!door) throw new Error('no member');
    const full = door.record.slots.map(() => ({ item: Item.COAL, count: 99 }));
    door.replaceRecord({ ...door.record, slots: full });
    await rig.run(50);
    c.health = 1;
    const result = await hitHolding(rig, g, { kind: 'hit', creature: c.id }, c, at);
    expect(result).toMatchObject({ ok: true, lost: true });
    expect(c.state).toBe(CreatureState.DYING);
  });
});

describe('the readout in a room (Polish 3 AC4.3)', () => {
  it("Polish 3 AC4.3: a guest's accepted hit yields its result.creature with the host's damage and health; a second guest learns it by a row", async () => {
    const { rig, gs, c, at } = await huntingRoom(['Anna', 'Bert'], SpeciesId.BRAMBLEBUCK);
    const [a, b] = gs;
    await holdItem(rig, a, Item.STONE_SWORD);
    const max = c.health;
    const result = await hitHolding(rig, a, { kind: 'hit', creature: c.id }, c, at);
    if (!result.ok || !result.creature) throw new Error('hit refused');
    expect(result.creature).toMatchObject({
      id: c.id,
      damage: 6,
      killed: false,
      health: c.health,
    });
    expect(c.health).toBe(max - 6);
    // The hitter's buffer holds it at once; the other guest by the row sent with it.
    expect(a.client.creatures.healthOf(c.id)).toBe(c.health);
    expect(b.client.creatures.healthOf(c.id)).toBe(c.health);
    expect(b.client.creatures.latest().find((k) => k.id === c.id)).toBeDefined();
    // The kill: health 0 for both, `killed` on the hitter's result.
    await rig.run(800);
    c.health = 2;
    const kill = await hitHolding(rig, a, { kind: 'hit', creature: c.id }, c, at);
    if (!kill.ok || !kill.creature) throw new Error('kill refused');
    expect(kill.creature).toMatchObject({ killed: true, health: 0 });
    expect(b.client.creatures.healthOf(c.id)).toBe(0);
  });
});

describe('the traffic of hunting (Phase 9C2 AC9.5)', () => {
  it('Phase 9C2 AC9.5: four players hunting for 30 s: creatures ≤ 8 kB/s per guest, all ≤ 20 kB/s', async () => {
    const sim = testSim();
    const rig = new Rig({ mode: 'gathering', creatures: sim, hostChunks: 4 });
    const meter = new TrafficMeter(() => rig.net.nowMs);
    const counted = countedNetwork(
      { signaling: () => rig.net.signaling(), directory: rig.net.directory() },
      meter,
    );
    // The creatures' share per connection: what the host sends in `creatures` messages.
    const perGuest: number[] = [];
    const hostSignaling = counted.signaling();
    hostSignaling.onConnection = (conn) => {
      const index = perGuest.length;
      perGuest.push(0);
      const send = conn.send.bind(conn);
      conn.send = (text: string) => {
        if (text.startsWith('{"t":"creatures"')) perGuest[index] += text.length;
        send(text);
      };
      rig.host.accept(conn);
    };
    const base = { ...rig.hostPose };
    // Eight camps of four on a ring: 32 creatures, both species in turn.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      sim.spawnCamp(1 + (i % 2), base.x + Math.cos(a) * 16, base.z + Math.sin(a) * 16, 4);
    }
    await rig.settle(hostSignaling.open('mc-test123-r-ABCDEF'));
    for (let i = 0; i < 3; i++) expect(await rig.join(rig.guest())).toBeNull();
    await rig.run(3000);
    expect(sim.count).toBe(32);
    const before = meter.outBytes;
    const creaturesBefore = [...perGuest];
    const start = rig.net.nowMs;
    const readoutBefore = readoutBytes(rig);
    let hits = 0;

    const hitsBefore = sim.stats.killed;
    const poses = [base, base, base, base];
    for (let step = 0; step < 3000; step++) {
      // Every 400 ms each player steps next to the nearest live creature and hits it.
      for (let p = 0; p < 4; p++) {
        if (step % 40 !== p * 10) continue;
        const from = poses[p];
        let target: Creature | null = null;
        let best = Infinity;
        for (let k = 0; k < sim.count; k++) {
          const c = sim.creatures[k];
          if (c.state === CreatureState.DYING) continue;
          const d = Math.hypot(c.x - from.x, c.z - from.z);
          if (d < best) {
            best = d;
            target = c;
          }
        }
        if (!target) continue;
        const pose = { x: target.x - 2, y: target.y, z: target.z, yaw: -Math.PI / 2, pitch: 0 };
        poses[p] = pose;
        const action: Action = { kind: 'hit', creature: target.id };
        if (p === 0) {
          rig.hostPose = pose;
          rig.host.local.submit(action);
        } else {
          const g = rig.guests[p - 1];
          g.client.setPose(pose, rig.net.nowMs, true, false, false, true);
          g.client.submit(action);
        }
        hits++;
      }
      await rig.run(10);
    }
    const kills = sim.stats.killed - hitsBefore;
    const seconds = (rig.net.nowMs - start) / 1000;
    const all = (meter.outBytes - before) / seconds;
    const mine = perGuest.map((b, i) => (b - creaturesBefore[i]) / seconds);
    const accepted = [
      ...rig.hostAnswers.filter((a) => a.action.kind === 'hit'),
      ...rig.guests.flatMap((g) => g.answers.filter((a) => a.action.kind === 'hit')),
    ].filter((a) => a.result.ok).length;
    // Polish 3 AC4.5: the readout's bytes (health fields, `hit` arrays) in this traffic.
    const readout = (readoutBytes(rig) - readoutBefore) / seconds;
    console.log(
      `AC9.5: host sends ${(all / 1024).toFixed(2)} kB/s, creatures per guest ${mine.map((m) => (m / 1024).toFixed(2)).join(' / ')} kB/s; ${hits} hits, ${accepted} accepted, ${kills} kills; readout ${(readout / 1024).toFixed(3)} kB/s (${((readout / all) * 100).toFixed(2)} %)`,
    );
    expect(readout).toBeGreaterThan(0);
    expect(readout).toBeLessThanOrEqual(0.03 * all);
    expect(readout).toBeLessThanOrEqual(0.5 * 1024);
    expect(accepted).toBeGreaterThan(hits / 2);
    expect(kills).toBeGreaterThan(10);
    for (const m of mine) expect(m).toBeLessThanOrEqual(8 * 1024);
    expect(all).toBeLessThanOrEqual(20 * 1024);
  }, 120_000);
});

/** The weapons of Balance 1 (null: the hand). */
const MELEE_ITEMS: readonly (number | null)[] = [
  null,
  Item.STONE_PICKAXE,
  Item.ANTLER_SPEAR,
  Item.STONE_SWORD,
  Item.IRON_SWORD,
];

/** Puts `item` into the guest's first slot (selected) on the host; null empties it. */
async function holdItem(rig: Rig, g: RigGuest, item: number | null): Promise<void> {
  const door = rig.host.guestRecordDoor(g.client.selfId ?? -1);
  if (!door) throw new Error('no guest');
  const slots = [...door.record.slots];
  slots[0] = item === null ? null : { item, count: 1 };
  door.replaceRecord({ ...door.record, slots, selectedSlot: 0 });
  await rig.run(50);
}

/** The creature's x at which its box lies `gap` from the eye, east of it on the same z. */
function xAtGap(c: Creature, eye: { x: number; y: number }, gap: number): number {
  const dy = Math.max(0, eye.y - (c.y + c.height), c.y - eye.y);
  return eye.x + Math.sqrt(gap * gap - dy * dy) + c.width / 2;
}

describe("the host's hit check per item (Balance 1b AC2.1)", () => {
  it("Balance 1b AC2.1: the host refuses a guest's hit beyond the item's reach + tolerance + rewind slack and accepts it inside, for each weapon", async () => {
    const { rig, gs, c, at } = await huntingRoom(['Anna'], SpeciesId.BRAMBLEBUCK);
    const [g] = gs;
    const eye = { x: at.x - 2.5, y: c.y + PLAYER_EYE_HEIGHT };
    for (const item of MELEE_ITEMS) {
      await holdItem(rig, g, item);
      const limit = hitLimitOf(item) + HIT_REWIND_SLACK;
      expect(limit).toBeCloseTo(meleeOf(item).reach + MELEE_REACH_TOLERANCE + HIT_REWIND_SLACK);
      for (const [gap, ok] of [
        [limit + 0.3, false],
        [limit - 0.3, true],
      ] as const) {
        const spot = { x: xAtGap(c, eye, gap), z: at.z };
        // Every kept position of the rewind window lies near the same gap (a tick may nudge
        // the held creature by up to 0.25 before it is recorded: hence the margin of 0.3).
        await runHolding(rig, c, spot.x, spot.z, HIT_REWIND_MS + 300);
        c.health = 1000;
        const result = await hitHolding(rig, g, { kind: 'hit', creature: c.id }, c, spot);
        if (ok) expect(result, `item ${item} at ${gap.toFixed(2)}`).toMatchObject({ ok: true });
        else
          expect(result, `item ${item} at ${gap.toFixed(2)}`).toEqual({
            ok: false,
            reason: 'reach',
          });
      }
    }
  });
});

describe("a guest's hits at its ready time (Balance 1b AC2.2)", () => {
  it('Balance 1b AC2.2: a guest attacking at its own ready time with delays of 50–200 ms each way is never refused early over 100 hits', async () => {
    const { rig, gs, c, at } = await huntingRoom(['Anna'], SpeciesId.BRAMBLEBUCK, 1, {
      minDelayMs: 50,
      maxDelayMs: 200,
    });
    const [g] = gs;
    const reasons: string[] = [];
    for (const item of [null, Item.ANTLER_SPEAR, Item.IRON_SWORD]) {
      await holdItem(rig, g, item);
      await runHolding(rig, c, at.x, at.z, 1000);
      const from = g.answers.length;
      const cooldown = meleeOf(item).cooldownMs;
      // The guest's screen: a hit when its own ready time has come (held input).
      let readyMs = -Infinity;
      let sent = 0;
      const goal = item === null ? 34 : 33;
      while (sent < goal) {
        const now = rig.net.nowMs;
        if (now >= readyMs) {
          c.health = 1000;
          g.client.submit({ kind: 'hit', creature: c.id });
          readyMs = now + cooldown;
          sent++;
        }
        await runHolding(rig, c, at.x, at.z, 10);
      }
      await until(rig, () => g.answers.length >= from + goal);
      for (const a of g.answers.slice(from)) reasons.push(a.result.ok ? 'ok' : a.result.reason);
    }
    expect(reasons.length).toBe(100);
    expect(reasons.filter((r) => r !== 'ok')).toEqual([]);
  });
});
