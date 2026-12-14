// Enemies in a room (Phase 9D2 AC12.3–AC12.6): the host's sim targets every member, strikes
// go through `HostSession.damage`, the early wind-up and the defender's grace.
import { describe, expect, it } from 'vitest';
import { CREATURE_ROW_HURT, type Creature, CreatureState, NO_TARGET } from '../creatures/brain';
import { CampPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { SpeciesId } from '../creatures/species';
import { boxGap, emptyHostileStats, giveUp } from '../enemies/hostile';
import { tierStats } from '../enemies/tiers';
import {
  CAMP_WINDUP_GAP_MS,
  GROUND_ACCEL,
  HEALTH_MAX,
  PLAYER_WIDTH,
  SNARL_STRIKE_REACH,
  SNARL_WINDUP_MS_1,
  WALK_SPEED,
} from '../game/config';
import { Item } from '../items/items';
import { CreatureBuffer, type GuestCreature } from './creatureBuffer';
import { CREATURE_NUMBERS, CREATURE_POS_UNIT, type NetPose } from './protocol';
import { findSpawn } from '../world/generation/spawn';
import { getTerrain } from '../world/generation/terrain';
import { CLASSIC_GEN } from '../world/generation/worldOptions';
import { Rig, type RigGuest } from '../testing/netRig';
import { TrafficMeter, countedNetwork } from './traffic';

/** A sim with only test camps (no derived ones) for seed 1337, generator 1. */
function testSim(): CreatureSim {
  const terrain = getTerrain(1337, CLASSIC_GEN);
  return new CreatureSim(new CampPlanner(terrain, findSpawn(terrain), undefined, false));
}

async function until(rig: Rig, check: () => boolean, maxMs = 10_000): Promise<void> {
  for (let t = 0; t < maxMs; t += 10) {
    if (check()) return;
    await rig.run(10);
  }
  throw new Error('condition not reached');
}

function stumps(sim: CreatureSim): Creature[] {
  return sim.creatures.slice(0, sim.count).filter((c) => c.species.hostile);
}

function healthOf(g: RigGuest): number {
  return g.client.record.health;
}

/** A pose at (x, y, z). */
function poseAt(x: number, y: number, z: number): NetPose {
  return { x, y, z, yaw: 0, pitch: 0 };
}

const TERRAIN = getTerrain(1337, CLASSIC_GEN);

/** A pose standing on the ground at (x, z). */
function ground(x: number, z: number): NetPose {
  return poseAt(x, TERRAIN.heightAt(Math.floor(x), Math.floor(z)) + 1, z);
}

interface Duel {
  rig: Rig;
  sim: CreatureSim;
  guest: RigGuest;
  pose: NetPose;
  stump: Creature;
}

/**
 * A host and one guest in Adventure, 100 ms each way if asked; one tier-1 Snarlstump
 * placed next to the guest, chasing it. The host stands 30 blocks away.
 */
async function duel(delayMs = 10, tier: 1 | 2 = 1): Promise<Duel> {
  const sim = testSim();
  const rig = new Rig({
    creatures: sim,
    hostChunks: 4,
    mode: 'gathering',
    minDelayMs: delayMs,
    maxDelayMs: delayMs,
  });
  const base = { ...rig.hostPose };
  await rig.open();
  const guest = rig.guest();
  expect(await rig.join(guest, 1000)).toBeNull();
  const pose = ground(base.x + 2, base.z);
  guest.client.setPose(pose, rig.net.nowMs, true);
  rig.hostPose = poseAt(base.x - 30, base.y, base.z);
  await rig.run(300);
  sim.spawnCamp(SpeciesId.SNARLSTUMP, pose.x + 4, pose.z, 1, tier);
  await until(rig, () => stumps(sim).length === 1);
  const stump = stumps(sim)[0];
  // Stand it right next to the guest, on the guest's feet, and let it notice.
  const reach = (stump.width + PLAYER_WIDTH) / 2;
  stump.x = stump.px = pose.x + reach;
  stump.z = stump.pz = pose.z;
  stump.y = stump.py = pose.y;
  await until(rig, () => stump.state === CreatureState.CHASE);
  expect(stump.targetId).toBe(2);
  // Its first wind-up starts at once, before the guest draws it (a creature new to a guest
  // shows once the render point reaches it): the duel starts with its rest after that slam.
  await until(rig, () => stump.state === CreatureState.RECOVER);
  await rig.run(400);
  return { rig, sim, guest, pose, stump };
}

/** Runs until the stump's wind-up has been drawn on the guest: the guest's clock then. */
async function windupSeen(d: Duel): Promise<number> {
  await until(d.rig, () => {
    const shown = d.guest.client.creatures.sample(d.rig.net.nowMs, []);
    return shown.some((c) => c.id === d.stump.id && c.windup > 0);
  });
  return d.rig.net.nowMs;
}

describe('the sim in a room (Phase 9D2 AC12.3)', () => {
  it('Phase 9D2 AC12.3: every member is a target; a strike on a guest goes through HostSession.damage', async () => {
    const sim = testSim();
    const rig = new Rig({ creatures: sim, hostChunks: 4, mode: 'gathering' });
    const base = { ...rig.hostPose };
    await rig.open();
    const guests = [rig.guest(), rig.guest(), rig.guest()];
    for (const g of guests) expect(await rig.join(g, 1000)).toBeNull();
    // Members 1 (host) to 4 on a line, 20 blocks apart (the sea lies west); one Snarlstump next to each.
    const poses = [0, 1, 2, 3].map((i) => ground(base.x + i * 20, base.z));
    rig.hostPose = poses[0];
    guests.forEach((g, i) => g.client.setPose(poses[i + 1], rig.net.nowMs, true));
    await rig.run(300);
    for (const p of poses) sim.spawnCamp(SpeciesId.SNARLSTUMP, p.x, p.z + 3, 1);
    await rig.run(3000);
    await until(rig, () => stumps(sim).length === 4);
    for (const c of stumps(sim)) {
      const p = poses.reduce((a, b) => (Math.abs(b.x - c.x) < Math.abs(a.x - c.x) ? b : a));
      c.x = c.px = p.x + 1;
      c.z = c.pz = p.z;
      c.y = c.py = p.y;
    }
    await until(rig, () => stumps(sim).every((c) => c.targetId !== NO_TARGET));
    const targets = stumps(sim)
      .map((c) => c.targetId)
      .sort();
    expect(targets).toEqual([1, 2, 3, 4]);
    // Slams follow: everyone's hearts fall, the guests' through the host's damage.
    const room = rig.host.creatures;
    if (!room) throw new Error('no creatures');
    await until(rig, () => guests.every((g) => healthOf(g) < HEALTH_MAX), 15_000);
    expect(rig.host.hostRecord.health).toBeLessThan(HEALTH_MAX);
    expect(room.strikeStats.dealt).toBeGreaterThanOrEqual(4);
    // The host decided them: its records of the guests agree with the guests'.
    for (const g of guests) expect(g.records.at(-1)?.health).toBe(healthOf(g));
  });

  it("Phase 9D2 AC12.3: a guest's death ends the chase on it at once; the others get `died` with `creature`", async () => {
    const sim = testSim();
    const rig = new Rig({ creatures: sim, hostChunks: 4, mode: 'gathering' });
    const base = { ...rig.hostPose };
    await rig.open();
    const anna = rig.guest();
    const ben = rig.guest();
    expect(await rig.join(anna, 1000)).toBeNull();
    expect(await rig.join(ben, 1000)).toBeNull();
    const pose = ground(base.x + 2, base.z);
    anna.client.setPose(pose, rig.net.nowMs, true);
    ben.client.setPose(poseAt(base.x - 30, base.y, base.z), rig.net.nowMs, true);
    rig.hostPose = poseAt(base.x - 30, base.y, base.z + 3);
    await rig.run(300);
    // Anna at 2 health: the first tier-1 slam (2) kills her.
    rig.host.damage(2, { cause: 'fall', amount: HEALTH_MAX - 2 });
    await rig.run(100);
    expect(healthOf(anna)).toBe(2);
    sim.spawnCamp(SpeciesId.SNARLSTUMP, pose.x + 4, pose.z, 1);
    await until(rig, () => stumps(sim).length === 1);
    const stump = stumps(sim)[0];
    stump.x = stump.px = pose.x + 1;
    stump.z = stump.pz = pose.z;
    stump.y = stump.py = pose.y;
    const room = rig.host.creatures;
    if (!room) throw new Error('no creatures');
    await until(rig, () => room.strikeStats.dealt === 1, 15_000);
    // In the same host step: no target, back home.
    expect(stump.targetId).toBe(NO_TARGET);
    expect(stump.state).toBe(CreatureState.RETURN);
    await rig.run(300);
    expect(anna.deaths).toEqual(['creature']);
    expect(ben.peers.some((e) => e.kind === 'died' && e.cause === 'creature')).toBe(true);
    expect(rig.hostPeers.some((e) => e.kind === 'died' && e.cause === 'creature')).toBe(true);
    // While she lies dead nobody goes for her, even next to her.
    stump.x = stump.px = pose.x + 1;
    stump.z = stump.pz = pose.z;
    await rig.run(1000);
    expect(stump.targetId).toBe(NO_TARGET);
  });

  it("Phase 9D2 AC12.3: the host's own player is struck at once, as alone", async () => {
    const sim = testSim();
    const rig = new Rig({ creatures: sim, hostChunks: 4, mode: 'gathering' });
    const pose = { ...rig.hostPose };
    await rig.open();
    const g = rig.guest();
    expect(await rig.join(g, 1000)).toBeNull();
    g.client.setPose(poseAt(pose.x - 30, pose.y, pose.z), rig.net.nowMs, true);
    sim.spawnCamp(SpeciesId.SNARLSTUMP, pose.x + 4, pose.z, 1);
    await until(rig, () => stumps(sim).length === 1);
    const stump = stumps(sim)[0];
    stump.x = stump.px = pose.x + 1;
    stump.z = stump.pz = pose.z;
    stump.y = stump.py = pose.y;
    const room = rig.host.creatures;
    if (!room) throw new Error('no creatures');
    await until(rig, () => sim.stats.strikes === 1, 15_000);
    // Dealt in the same step as the slam, never held.
    expect(room.strikeStats.dealt).toBe(1);
    expect(room.heldStrikes).toBe(0);
    expect(rig.hostRecord.health).toBe(HEALTH_MAX - tierStats(1).damage);
  });

  it('Phase 9D2 AC12.3: Creative rooms and a host screen without health give no targets', async () => {
    const sim = testSim();
    const rig = new Rig({ creatures: sim, hostChunks: 4, mode: 'creative' });
    const pose = { ...rig.hostPose };
    await rig.open();
    sim.spawnCamp(SpeciesId.SNARLSTUMP, pose.x + 3, pose.z, 2);
    await until(rig, () => stumps(sim).length === 2);
    await rig.run(3000);
    expect(stumps(sim).every((c) => c.targetId === NO_TARGET)).toBe(true);
  });
});

describe('the early wind-up (Phase 9D2 AC12.4)', () => {
  it('Phase 9D2 AC12.4: with 100 ms each way, the guest draws the wind-up at least 650 ms before a tier-1 slam is decided', async () => {
    const d = await duel(100);
    const seen = await windupSeen(d);
    const slams = d.sim.stats.strikes + d.sim.stats.missed;
    await until(d.rig, () => d.sim.stats.strikes + d.sim.stats.missed > slams);
    // The slam's tick is the step that just ran: at most 10 ms before now.
    const decided = d.rig.net.nowMs;
    console.log(`AC12.4: wind-up drawn ${decided - seen} ms before the slam`);
    expect(decided - seen).toBeGreaterThanOrEqual(650);
    // The guest draws the planted place at once: no drift, no jump of more than a glide.
    const shown = d.guest.client.creatures.sample(d.rig.net.nowMs, []);
    const c = shown.find((k) => k.id === d.stump.id);
    expect(c && Math.hypot(c.x - d.stump.x, c.z - d.stump.z)).toBeLessThan(0.05);
  });
});

describe("the guest's early wind-up drawing (Phase 9D2 AC12.4)", () => {
  it('Phase 9D2 AC12.4: the pose starts on arrival, the drawing glides to the planted place within 100 ms, a hurt row keeps the wind-up', () => {
    const buffer = new CreatureBuffer();
    const U = CREATURE_POS_UNIT;
    // Absolute short rows of number 0 (Phase 9E2: the number plus `CREATURE_NUMBERS`).
    const A = CREATURE_NUMBERS;
    // A chasing tier-1 Snarlstump moving along x, then planted at x = 12.
    buffer.apply(
      [[0, 99, SpeciesId.SNARLSTUMP, 1, 10 * U, 60 * U, 0, 0, CreatureState.CHASE]],
      [],
      1000,
      20,
    );
    buffer.apply([[A, 11 * U, 60 * U, 0, 0, CreatureState.CHASE]], [], 1200, 24);
    buffer.apply([[A, 12 * U, 60 * U, 0, 0, CreatureState.WINDUP]], [], 1400, 28);
    const at = (now: number): GuestCreature => {
      const c = buffer.sample(now, []).find((k) => k.id === 99);
      if (!c) throw new Error('not drawn');
      return c;
    };
    // On arrival: the arms start to rise although the drawing is 300 ms behind.
    expect(at(1400).windup).toBe(0);
    expect(at(1450).windup).toBeGreaterThan(0);
    // Half-way through the glide it is between the late place and the planted one…
    expect(at(1450).x).toBeGreaterThan(at(1400).x);
    expect(at(1450).x).toBeLessThan(12);
    // … and planted after 100 ms.
    expect(at(1500).x).toBeCloseTo(12, 5);
    // A hit (the hurt row) keeps the wind-up's start.
    const before = at(1600).windup;
    buffer.apply([[A, 12 * U, 60 * U, 0, 0, CREATURE_ROW_HURT]], [], 1600, 32);
    expect(at(1600).windup).toBe(before);
    buffer.apply([[A, 12 * U, 60 * U, 0, 0, CreatureState.WINDUP]], [], 1700, 34);
    expect(at(1700).windup).toBe(1);
    // The slam (wind-up → rest) shows on arrival too.
    buffer.apply([[A, 12 * U, 60 * U, 0, 0, CreatureState.RECOVER]], [], 2200, 44);
    expect(at(2200).windup).toBe(1);
    expect(at(2260).slam).toBeGreaterThan(0);
    expect(at(2260).windup).toBeLessThan(1);
    // Animals never wind up: no pose.
    buffer.apply(
      [[1, 200, SpeciesId.TUFTHOP, 1, 0, 60 * U, 0, 0, CreatureState.IDLE]],
      [],
      2300,
      46,
    );
    expect(buffer.sample(2700, []).find((k) => k.id === 200)?.windup).toBe(0);
  });
});

/** The player's walk straight away from the stump: `WALK_SPEED` with `GROUND_ACCEL`. */
class Walker {
  v = 0;
  constructor(
    public x: number,
    readonly dir: number,
  ) {}
  step(ms: number): void {
    const dt = 1 / 60;
    for (let t = 0; t < ms; t += 1000 / 60) {
      const dv = GROUND_ACCEL * dt;
      this.v = Math.min(WALK_SPEED, this.v + dv);
      this.x += this.v * dt * this.dir;
    }
  }
}

describe("the defender's grace (Phase 9D2 AC12.5)", () => {
  it('Phase 9D2 AC12.5: with 100 ms each way, a guest who walks away 500 ms before the slam on its screen (9D2: 300 ms into an 800 ms wind-up) takes no damage', async () => {
    const d = await duel(100);
    const room = d.rig.host.creatures;
    if (!room) throw new Error('no creatures');
    const health = healthOf(d.guest);
    const dealt = room.strikeStats.dealt;
    const seen = await windupSeen(d);
    const slams = d.sim.stats.strikes + d.sim.stats.missed;
    const walker = new Walker(d.pose.x, Math.sign(d.pose.x - d.stump.x));
    let walked = false;
    while (d.sim.stats.strikes + d.sim.stats.missed === slams || room.heldStrikes > 0) {
      const now = d.rig.net.nowMs;
      if (now - seen >= SNARL_WINDUP_MS_1 - 500) {
        walker.step(10);
        walked = true;
        d.guest.client.setPose(poseAt(walker.x, d.pose.y, d.pose.z), now);
      }
      await d.rig.run(10);
    }
    await d.rig.run(300);
    expect(walked).toBe(true);
    console.log(
      `AC12.5: struck by the sim ${d.sim.stats.strikes - 1}, dodged in the grace ${room.strikeStats.dodged}`,
    );
    // The host saw it in reach at the slam (its poses are late), so the grace saved it.
    expect(room.strikeStats.dodged).toBe(1);
    expect(room.strikeStats.dealt).toBe(dealt);
    expect(healthOf(d.guest)).toBe(health);
    expect(boxGap(d.stump, walker.x, d.pose.z)).toBeGreaterThan(SNARL_STRIKE_REACH);
  });

  it('Phase 9D2 AC12.5: a guest who stays is struck', async () => {
    const d = await duel(100);
    const room = d.rig.host.creatures;
    if (!room) throw new Error('no creatures');
    const health = healthOf(d.guest);
    const dealt = room.strikeStats.dealt;
    expect(room.heldStrikes).toBe(0);
    await until(d.rig, () => room.strikeStats.dealt === dealt + 1, 15_000);
    await d.rig.run(300);
    expect(healthOf(d.guest)).toBe(health - tierStats(1).damage);
    expect(room.strikeStats.dodged).toBe(0);
  });
});

/** Player `i`'s pose at time `t`: a slow circle of its own around the base. */
function circling(base: NetPose, i: number, t: number): NetPose {
  const a = t / 1000 + i * 1.7;
  const r = 1.5 + i;
  return ground(base.x + Math.cos(a) * r, base.z + Math.sin(a) * r);
}

describe('the traffic with enemies (Phase 9D2 AC12.6, Phase 9E2 AC12.2)', () => {
  it('Phase 9E2 AC12.2: four players, 16 animals and 16 Snarlstumps fighting for 30 s: delta rows, creatures ≤ baseline + 5 % (Balance 1b), all ≤ 20 kB/s', async () => {
    const sim = testSim();
    const rig = new Rig({
      creatures: sim,
      hostChunks: 4,
      mode: 'gathering',
      minDelayMs: 5,
      maxDelayMs: 20,
    });
    const meter = new TrafficMeter(() => rig.net.nowMs);
    const counted = countedNetwork(
      { signaling: () => rig.net.signaling(), directory: rig.net.directory() },
      meter,
    );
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
    // East of the spawn (the sea lies west): every camp on land.
    const base = ground(rig.hostPose.x + 12, rig.hostPose.z);
    rig.hostPose = base;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      sim.spawnCamp(1 + (i % 2), base.x + Math.cos(a) * 16, base.z + Math.sin(a) * 16, 4);
      sim.spawnCamp(
        SpeciesId.SNARLSTUMP,
        base.x + Math.cos(a + 0.8) * 8,
        base.z + Math.sin(a + 0.8) * 8,
        4,
        i % 2 === 0 ? 1 : 2,
      );
    }
    await rig.settle(hostSignaling.open('mc-test123-r-ABCDEF'));
    for (let i = 0; i < 3; i++) expect(await rig.join(rig.guest(), 1000)).toBeNull();
    rig.guests.forEach((g, i) => g.client.setPose(circling(base, i + 1, 0), rig.net.nowMs, true));
    await rig.run(3000);
    expect(sim.count).toBe(32);
    expect(stumps(sim).length).toBe(16);
    const room = rig.host.creatures;
    if (!room) throw new Error('no creatures');
    const before = meter.outBytes;
    const creaturesBefore = creatureBytes;
    const slamsBefore = sim.stats.strikes + sim.stats.missed;
    const start = rig.net.nowMs;
    let fighting = 0;
    let ticks = 0;
    let lastTick = sim.ticks;
    for (let step = 0; step < 1765; step++) {
      const t = rig.net.nowMs;
      rig.hostPose = circling(base, 0, t);
      rig.guests.forEach((g, i) => g.client.setPose(circling(base, i + 1, t), t));
      await rig.run(10);
      await rig.run(7, true);
      if (sim.ticks !== lastTick) {
        lastTick = sim.ticks;
        ticks++;
        for (const c of stumps(sim)) {
          if (c.state >= CreatureState.CHASE && c.state <= CreatureState.RECOVER) fighting++;
        }
      }
    }
    const seconds = (rig.net.nowMs - start) / 1000;
    const all = (meter.outBytes - before) / seconds;
    const mine = (creatureBytes - creaturesBefore) / seconds;
    const slams = sim.stats.strikes + sim.stats.missed - slamsBefore;
    console.log(
      `AC12.6: ${seconds.toFixed(0)} s, host sends ${(all / 1024).toFixed(2)} kB/s, creatures ${(mine / 1024).toFixed(2)} kB/s; ${(fighting / ticks).toFixed(1)} Snarlstumps fighting, ${slams} slams, ${room.strikeStats.dealt} dealt, ${room.strikeStats.dodged} dodged`,
    );
    expect(seconds).toBeGreaterThanOrEqual(30);
    // Most Snarlstumps fight most of the time, and slam.
    expect(fighting / ticks).toBeGreaterThan(8);
    expect(slams).toBeGreaterThan(30);
    // Balance 1b AC2.4: at most `main`'s baseline at the start of 1b (6.62 kB/s, camp aggro
    // of 1a included) + 5 %; 9D2 measured 7.55 with compact rows, 9E2 5.69 before 1a.
    expect(mine).toBeLessThanOrEqual(6.62 * 1.05 * 1024);
    expect(all).toBeLessThanOrEqual(20 * 1024);
  }, 120_000);
});

/** Puts `item` into the guest's first slot (selected) on the host. */
async function giveHeld(rig: Rig, g: RigGuest, item: number): Promise<void> {
  const door = rig.host.guestRecordDoor(g.client.selfId ?? -1);
  if (!door) throw new Error('no guest');
  const slots = [...door.record.slots];
  slots[0] = { item, count: 1 };
  door.replaceRecord({ ...door.record, slots, selectedSlot: 0 });
  await rig.run(50);
}

/** Whether a creature is in a fight (chase, wind-up or rest). */
function fighting(state: number): boolean {
  return state >= CreatureState.CHASE && state <= CreatureState.RECOVER;
}

/**
 * A host and one guest in Adventure, both far (out of sight) from a calm tier-1 Snarlstump
 * camp of `count` 6 blocks east of the spawn; the guest holds the stone sword.
 */
async function calmCamp(count: number) {
  const sim = testSim();
  const rig = new Rig({
    creatures: sim,
    hostChunks: 4,
    mode: 'gathering',
    minDelayMs: 10,
    maxDelayMs: 10,
  });
  const base = { ...rig.hostPose };
  await rig.open();
  const guest = rig.guest();
  expect(await rig.join(guest, 1000)).toBeNull();
  guest.client.setPose(ground(base.x + 30, base.z), rig.net.nowMs, true);
  rig.hostPose = poseAt(base.x - 30, base.y, base.z);
  await giveHeld(rig, guest, Item.STONE_SWORD);
  await rig.run(300);
  sim.spawnCamp(SpeciesId.SNARLSTUMP, base.x + 6, base.z, count, 1);
  await until(rig, () => stumps(sim).length === count);
  await rig.run(500);
  const cs = stumps(sim);
  expect(cs.every((c) => !fighting(c.state))).toBe(true);
  return { rig, sim, guest, base, cs };
}

/** A standing pose `gap` west of the creature's box, looking at it. */
function westOf(c: Creature, gap: number): NetPose {
  return { x: c.x - c.width / 2 - gap, y: c.y, z: c.z, yaw: -Math.PI / 2, pitch: 0 };
}

describe('camp aggro in a room (Balance 1b AC2.3)', () => {
  it("Balance 1b AC2.3: a guest's hit pulls the camp's mates onto that guest, on the host and the guest", async () => {
    const { rig, sim, guest, cs } = await calmCamp(2);
    const [a, b] = cs;
    const pulls = sim.stats.campPulls;
    // The pose and the hit arrive in the same host step: no tick sees the guest first.
    const answers = guest.answers.length;
    guest.client.setPose(westOf(a, 2.5), rig.net.nowMs, true);
    guest.client.submit({ kind: 'hit', creature: a.id });
    await until(rig, () => guest.answers.length > answers);
    expect(guest.answers.at(-1)?.result).toMatchObject({ ok: true });
    for (const c of [a, b]) {
      expect(fighting(c.state)).toBe(true);
      expect(c.targetId).toBe(guest.client.selfId);
    }
    expect(sim.stats.campPulls - pulls).toBe(1);
    // The guest draws both in the fight (a chase arrives as an ordinary row).
    await until(rig, () => {
      const rows = guest.client.creatures.latest();
      return [a, b].every((c) => {
        const row = rows.find((r) => r.id === c.id);
        return row !== undefined && fighting(row.state);
      });
    });
  });

  it("Balance 1b AC2.3: the host's own hit pulls the camp onto the host's player", async () => {
    const { rig, sim, cs } = await calmCamp(3);
    const pulls = sim.stats.campPulls;
    const answers = rig.hostAnswers.length;
    rig.hostPose = westOf(cs[0], 2);
    rig.host.local.submit({ kind: 'hit', creature: cs[0].id });
    await until(rig, () => rig.hostAnswers.length > answers);
    expect(rig.hostAnswers.at(-1)?.result).toMatchObject({ ok: true });
    for (const c of cs) {
      expect(fighting(c.state)).toBe(true);
      expect(c.targetId).toBe(1);
    }
    expect(sim.stats.campPulls - pulls).toBe(2);
  });

  it(`Balance 1b AC2.3: over a 60 s room soak a camp's wind-ups start at least ${CAMP_WINDUP_GAP_MS} ms apart`, async () => {
    const { rig, sim, guest, cs } = await calmCamp(3);
    const second = rig.guest();
    expect(await rig.join(second, 1000)).toBeNull();
    const centre = { x: cs[0].homeX, z: cs[0].homeZ };
    const players = [guest, second];
    const starts: number[] = [];
    let last = -Infinity;
    const pulls = sim.stats.campPulls;
    for (let t = 0; t < 60_000; t += 10) {
      // The two guests circle the camp at 2–3 blocks; their health is kept up on the host.
      if (t % 100 === 0) {
        players.forEach((g, i) => {
          const angle = t / 4000 + i * Math.PI;
          const r = 2 + i;
          const pose = ground(centre.x + Math.cos(angle) * r, centre.z + Math.sin(angle) * r);
          g.client.setPose(pose, rig.net.nowMs);
          const door = rig.host.guestRecordDoor(g.client.selfId ?? -1);
          if (door && door.record.health < HEALTH_MAX / 2)
            door.replaceRecord({ ...door.record, health: HEALTH_MAX });
        });
      }
      await rig.run(10);
      const at = sim.campLastWindupMs(cs[0]);
      if (at !== last) {
        starts.push(at);
        last = at;
      }
    }
    expect(sim.stats.campPulls).toBeGreaterThan(pulls);
    expect(starts.length).toBeGreaterThan(30);
    for (let i = 1; i < starts.length; i++) {
      expect(starts[i] - starts[i - 1]).toBeGreaterThanOrEqual(CAMP_WINDUP_GAP_MS);
    }
  }, 120_000);
});

describe('the traffic of a pulled camp (Balance 1b AC2.4)', () => {
  it('Balance 1b AC2.4: four players, two tier-1 camps of 3 pulled by one hit each, 30 s: creatures ≤ 8.0 kB/s, all ≤ 20 kB/s', async () => {
    const sim = testSim();
    const rig = new Rig({
      creatures: sim,
      hostChunks: 4,
      mode: 'gathering',
      minDelayMs: 5,
      maxDelayMs: 20,
    });
    const meter = new TrafficMeter(() => rig.net.nowMs);
    const counted = countedNetwork(
      { signaling: () => rig.net.signaling(), directory: rig.net.directory() },
      meter,
    );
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
    // East of the spawn (the sea lies west): the players wait 16 west of the first camp.
    const origin = { ...rig.hostPose };
    const campA = { x: origin.x + 14, z: origin.z };
    const campB = { x: origin.x + 28, z: origin.z };
    const waiting = ground(origin.x - 2, origin.z);
    rig.hostPose = waiting;
    await rig.settle(hostSignaling.open('mc-test123-r-ABCDEF'));
    for (let i = 0; i < 3; i++) expect(await rig.join(rig.guest(), 1000)).toBeNull();
    rig.guests.forEach((g) => g.client.setPose(waiting, rig.net.nowMs, true));
    await giveHeld(rig, rig.guests[0], Item.STONE_SWORD);
    sim.spawnCamp(SpeciesId.SNARLSTUMP, campA.x, campA.z, 3, 1);
    sim.spawnCamp(SpeciesId.SNARLSTUMP, campB.x, campB.z, 3, 1);
    await until(rig, () => stumps(sim).length === 6);
    await rig.run(2000);
    expect(stumps(sim).every((c) => !fighting(c.state))).toBe(true);
    const camps = [
      stumps(sim).filter((c) => c.campId === stumps(sim)[0].campId),
      stumps(sim).filter((c) => c.campId !== stumps(sim)[0].campId),
    ];
    const room = rig.host.creatures;
    if (!room) throw new Error('no creatures');
    const before = meter.outBytes;
    const creaturesBefore = creatureBytes;
    const readoutBefore = room.healthBytes + rig.host.readoutBytes;
    const pulls = sim.stats.campPulls;
    const start = rig.net.nowMs;
    // One hit each: the first guest on the first camp, the host on the second.
    const guest = rig.guests[0];
    const near = westOf(camps[0][0], 2.5);
    guest.client.setPose(near, rig.net.nowMs, true);
    guest.client.submit({ kind: 'hit', creature: camps[0][0].id });
    rig.hostPose = westOf(camps[1][0], 2);
    rig.host.local.submit({ kind: 'hit', creature: camps[1][0].id });
    await rig.run(100);
    expect(sim.stats.campPulls - pulls).toBe(4);
    // Then the players stay in the fight: each circles its camp; health kept up on the host.
    let fightingSum = 0;
    let ticks = 0;
    let lastTick = sim.ticks;
    for (let step = 0; step < 1765; step++) {
      const t = rig.net.nowMs;
      const homes = [camps[1][0], camps[0][0], camps[0][0], camps[1][0]];
      const at = (i: number) => ground(homes[i].homeX, homes[i].homeZ);
      rig.hostPose = circling(at(0), 0, t);
      rig.guests.forEach((g, i) => g.client.setPose(circling(at(i + 1), i + 1, t), t));
      if (step % 10 === 0) {
        for (const g of rig.guests) {
          const door = rig.host.guestRecordDoor(g.client.selfId ?? -1);
          if (door && door.record.health < HEALTH_MAX / 2)
            door.replaceRecord({ ...door.record, health: HEALTH_MAX });
        }
        if (rig.hostRecord.health < HEALTH_MAX / 2)
          rig.host.local.replaceRecord({ ...rig.hostRecord, health: HEALTH_MAX });
      }
      await rig.run(10);
      await rig.run(7, true);
      if (sim.ticks !== lastTick) {
        lastTick = sim.ticks;
        ticks++;
        for (const c of stumps(sim)) if (fighting(c.state)) fightingSum++;
      }
    }
    const seconds = (rig.net.nowMs - start) / 1000;
    const all = (meter.outBytes - before) / seconds;
    const mine = (creatureBytes - creaturesBefore) / seconds;
    // Polish 3 AC4.5: the readout's bytes (health fields and the hit result).
    const readout = (room.healthBytes + rig.host.readoutBytes - readoutBefore) / seconds;
    console.log(
      `Polish 3 AC4.5 camp pulled: readout ${(readout / 1024).toFixed(3)} kB/s (${((100 * readout) / all).toFixed(2)} % of the host's)`,
    );
    expect(readout).toBeLessThanOrEqual(0.03 * all);
    expect(readout).toBeLessThanOrEqual(0.5 * 1024);
    console.log(
      `AC2.4 camp pulled: ${seconds.toFixed(0)} s, host sends ${(all / 1024).toFixed(2)} kB/s, creatures ${(mine / 1024).toFixed(2)} kB/s; ${(fightingSum / ticks).toFixed(1)} of 6 fighting, ${sim.stats.campPulls - pulls} pulls, ${room.strikeStats.dealt} dealt, ${room.strikeStats.dodged} dodged`,
    );
    expect(seconds).toBeGreaterThanOrEqual(30);
    expect(fightingSum / ticks).toBeGreaterThan(4);
    expect(mine).toBeLessThanOrEqual(8.0 * 1024);
    expect(all).toBeLessThanOrEqual(20 * 1024);
  }, 120_000);
});

describe('creature health in a room (Polish 3 AC4.4)', () => {
  /** Whether the guest's buffer holds the creature. */
  function holds(g: RigGuest, id: number): boolean {
    return g.client.creatures.latest().some((c) => c.id === id);
  }

  it("Polish 3 AC4.4: after a give-up's heal both guests hold full health", async () => {
    const { rig, guest, cs } = await calmCamp(1);
    const [a] = cs;
    const max = a.health;
    const far = ground(a.homeX + 24, a.homeZ);
    const other = rig.guest();
    expect(await rig.join(other, 1000)).toBeNull();
    other.client.setPose(far, rig.net.nowMs, true);
    await until(rig, () => holds(other, a.id) && holds(guest, a.id));
    const answers = guest.answers.length;
    guest.client.setPose(westOf(a, 2.5), rig.net.nowMs, true);
    guest.client.submit({ kind: 'hit', creature: a.id });
    await until(rig, () => guest.answers.length > answers);
    expect(a.health).toBeLessThan(max);
    await until(rig, () =>
      [guest, other].every((g) => g.client.creatures.healthOf(a.id) === a.health),
    );
    // A give-up (its rules: `hostile.test.ts`), healed at once on the host's sim.
    giveUp(a, emptyHostileStats());
    expect(a.health).toBe(max);
    await until(rig, () => [guest, other].every((g) => g.client.creatures.healthOf(a.id) === max));
  });

  it('Polish 3 AC4.4: a creature whose health never changes carries no health field in 600 ticks', async () => {
    const { rig, sim, guest, cs } = await calmCamp(1);
    const [a] = cs;
    const room = rig.host.creatures;
    if (!room) throw new Error('no creatures');
    // The guest stands near it, so its rows keep coming (it wanders: delta rows).
    guest.client.setPose(ground(a.homeX + 8, a.homeZ), rig.net.nowMs, true);
    await until(rig, () => holds(guest, a.id));
    const bytes = room.healthBytes;
    const start = sim.ticks;
    await until(rig, () => sim.ticks >= start + 600, 60_000);
    expect(room.healthBytes).toBe(bytes);
    expect(room.healthBytes).toBe(0);
    expect(guest.client.creatures.healthOf(a.id)).toBeNull();
  }, 60_000);

  it('Polish 3 AC4.4: the entry row of a wounded creature carries its health', async () => {
    const { rig, guest, cs } = await calmCamp(1);
    const [a] = cs;
    const answers = guest.answers.length;
    guest.client.setPose(westOf(a, 2.5), rig.net.nowMs, true);
    guest.client.submit({ kind: 'hit', creature: a.id });
    await until(rig, () => guest.answers.length > answers);
    const wounded = a.health;
    expect(wounded).toBeLessThan(tierStats(1).health);
    // A late guest: its first row of the creature is an entry row, with the health.
    const late = rig.guest();
    expect(await rig.join(late, 1000)).toBeNull();
    late.client.setPose(ground(a.homeX + 24, a.homeZ), rig.net.nowMs, true);
    let first: number | null | undefined;
    await until(rig, () => {
      if (first === undefined && holds(late, a.id)) first = late.client.creatures.healthOf(a.id);
      return first !== undefined;
    });
    expect(first).toBe(wounded);
  });
});
