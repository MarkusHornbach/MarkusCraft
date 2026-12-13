// Guarded shafts in a room (Phase 9E2 AC12.3–AC12.5): guard camps wake, a dash on a guest
// goes through `HostSession.damage` after the defender's grace, the early telegraph.
import { describe, expect, it } from 'vitest';
import { type Creature, CreatureState, NO_TARGET } from '../creatures/brain';
import { CampPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { SpeciesId } from '../creatures/species';
import { boxGap } from '../enemies/hostile';
import {
  CRAG_LUNGE_DAMAGE_1,
  CRAG_LUNGE_HIT_GAP,
  CRAG_WIDTH,
  GROUND_ACCEL,
  HEALTH_MAX,
  PLAYER_WIDTH,
  WALK_SPEED,
} from '../game/config';
import type { GuardSite } from '../guards/chamber';
import { Block } from '../world/blocks';
import { findSpawn } from '../world/generation/spawn';
import { getTerrain } from '../world/generation/terrain';
import { CLASSIC_GEN } from '../world/generation/worldOptions';
import { Rig, type RigGuest } from '../testing/netRig';
import type { NetPose } from './protocol';
import { TrafficMeter, countedNetwork } from './traffic';

const TERRAIN = getTerrain(1337, CLASSIC_GEN);

/** A sim with only test camps (no derived ones) for seed 1337, generator 1. */
function testSim(): CreatureSim {
  return new CreatureSim(new CampPlanner(TERRAIN, findSpawn(TERRAIN), undefined, false));
}

async function until(rig: Rig, check: () => boolean, maxMs = 10_000): Promise<void> {
  for (let t = 0; t < maxMs; t += 10) {
    if (check()) return;
    await rig.run(10);
  }
  throw new Error('condition not reached');
}

function guards(sim: CreatureSim): Creature[] {
  return sim.creatures.slice(0, sim.count).filter((c) => c.species.id === SpeciesId.CRAGKEEPER);
}

function healthOf(g: RigGuest): number {
  return g.client.record.health;
}

function poseAt(x: number, y: number, z: number): NetPose {
  return { x, y, z, yaw: 0, pitch: 0 };
}

/** Half-width of a flat arena cleared around a guard test site: room for a dash and a dodge. */
const ARENA = 9;

/**
 * A flat stone arena on the host's world, 3 high, centred on (cx, cz) with its floor at
 * `floorY` (the blocks under the feet): a guard test site whose chamber lies in it.
 */
function arena(rig: Rig, cx: number, cz: number, floorY: number, half = ARENA): GuardSite {
  for (let dz = -half; dz <= half; dz++) {
    for (let dx = -half; dx <= half; dx++) {
      for (let y = floorY; y < floorY + 4; y++) rig.world.setBlock(cx + dx, y, cz + dz, Block.AIR);
      for (let y = floorY - 3; y < floorY; y++) {
        rig.world.setBlock(cx + dx, y, cz + dz, Block.STONE);
      }
    }
  }
  return { shaftX: cx, shaftZ: cz, floorY };
}

interface Fight {
  rig: Rig;
  sim: CreatureSim;
  guest: RigGuest;
  pose: NetPose;
  guard: Creature;
}

/**
 * A host and one guest in Adventure, `delayMs` each way; a tier-1 Cragkeeper test camp in a
 * flat arena east of the spawn, the guest standing with a box gap of 4 east of the guard.
 * The host stands far away. Returns once the guard chases the guest (no lunge yet).
 */
async function fight(delayMs = 10, hostIsTarget = false): Promise<Fight> {
  const sim = testSim();
  const rig = new Rig({
    creatures: sim,
    hostChunks: 4,
    mode: 'gathering',
    minDelayMs: delayMs,
    maxDelayMs: delayMs,
  });
  const base = { ...rig.hostPose };
  const cx = Math.floor(base.x) + 14;
  const cz = Math.floor(base.z);
  const floorY = TERRAIN.heightAt(cx, cz) + 1;
  const site = arena(rig, cx, cz, floorY);
  await rig.open();
  const guest = rig.guest();
  expect(await rig.join(guest, 1000)).toBeNull();
  const gap = 4 + (CRAG_WIDTH + PLAYER_WIDTH) / 2;
  const pose = poseAt(cx + 0.5 + gap, floorY, cz + 0.5);
  const far = poseAt(base.x - 30, base.y, base.z);
  // Out of its aggro radius first (12 north), so the guest holds and draws the guard
  // before the fight: a creature new to a guest shows only 300 ms late.
  const aside = poseAt(pose.x, pose.y, pose.z - 12);
  if (hostIsTarget) {
    rig.hostPose = aside;
    guest.client.setPose(far, rig.net.nowMs, true);
  } else {
    guest.client.setPose(aside, rig.net.nowMs, true);
    rig.hostPose = far;
  }
  await rig.run(300);
  sim.spawnCamp(SpeciesId.CRAGKEEPER, cx, cz, 1, 1, site);
  await until(rig, () => guards(sim).length === 1);
  const guard = guards(sim)[0];
  guard.x = guard.px = cx + 0.5;
  guard.z = guard.pz = cz + 0.5;
  guard.y = guard.py = floorY;
  if (!hostIsTarget) {
    await until(rig, () =>
      guest.client.creatures.sample(rig.net.nowMs, []).some((c) => c.id === guard.id),
    );
  }
  await rig.run(500);
  expect(guard.targetId).toBe(NO_TARGET);
  if (hostIsTarget) rig.hostPose = pose;
  else guest.client.setPose(pose, rig.net.nowMs, true);
  await until(rig, () => guard.state === CreatureState.CHASE || guard.telegraphStartMs >= 0);
  return { rig, sim, guest, pose, guard };
}

/** Runs until the guest draws the guard's telegraph: the guest's clock then. */
async function telegraphSeen(f: Fight): Promise<number> {
  await until(f.rig, () => {
    const shown = f.guest.client.creatures.sample(f.rig.net.nowMs, []);
    return shown.some((c) => c.id === f.guard.id && c.telegraph > 0);
  });
  return f.rig.net.nowMs;
}

/** A side-step along z: `WALK_SPEED` with `GROUND_ACCEL`. */
class SideStep {
  v = 0;
  constructor(public z: number) {}
  step(ms: number): void {
    const dt = 1 / 60;
    for (let t = 0; t < ms; t += 1000 / 60) {
      this.v = Math.min(WALK_SPEED, this.v + GROUND_ACCEL * dt);
      this.z += this.v * dt;
    }
  }
}

describe('guards in a room (Phase 9E2 AC12.3)', () => {
  it('Phase 9E2 AC12.3: guard camps wake in a room; a dash on a guest goes through HostSession.damage', async () => {
    const f = await fight();
    const room = f.rig.host.creatures;
    if (!room) throw new Error('no creatures');
    expect(f.sim.guardsActive).toBe(1);
    expect(f.guard.targetId).toBe(2);
    const health = healthOf(f.guest);
    // The guest stands still: the dash strikes it.
    await until(f.rig, () => f.sim.stats.lungeStrikes === 1, 15_000);
    expect(room.heldStrikes).toBe(1);
    await f.rig.run(300);
    expect(room.strikeStats.dealt).toBe(1);
    expect(healthOf(f.guest)).toBe(health - CRAG_LUNGE_DAMAGE_1);
    // The host decided it: its record of the guest agrees.
    expect(f.guest.records.at(-1)?.health).toBe(healthOf(f.guest));
  });

  it('Phase 9E2 AC12.3: a death in the telegraph ends it: no dash, no strike', async () => {
    const f = await fight();
    const room = f.rig.host.creatures;
    if (!room) throw new Error('no creatures');
    await until(f.rig, () => f.guard.state === CreatureState.TELEGRAPH, 15_000);
    f.rig.host.damage(2, { cause: 'fall', amount: HEALTH_MAX });
    await f.rig.run(20);
    expect(f.guest.deaths).toEqual(['fall']);
    expect(f.guard.targetId).toBe(NO_TARGET);
    expect(f.guard.state).not.toBe(CreatureState.TELEGRAPH);
    await f.rig.run(2000);
    expect(f.sim.stats.lungeStrikes).toBe(0);
    expect(room.strikeStats.dealt).toBe(0);
  });

  it("Phase 9E2 AC12.3: the host's own player is struck at once, as alone", async () => {
    const f = await fight(10, true);
    const room = f.rig.host.creatures;
    if (!room) throw new Error('no creatures');
    expect(f.guard.targetId).toBe(1);
    await until(f.rig, () => f.sim.stats.lungeStrikes === 1, 15_000);
    // Dealt in the same step as the dash's end, never held.
    expect(room.strikeStats.dealt).toBe(1);
    expect(room.heldStrikes).toBe(0);
    expect(f.rig.hostRecord.health).toBe(HEALTH_MAX - CRAG_LUNGE_DAMAGE_1);
  });
});

describe('the early telegraph (Phase 9E2 AC12.4)', () => {
  it('Phase 9E2 AC12.4: with 100 ms each way, the guest draws the telegraph at least 650 ms before a tier-1 dash starts; the dash and daze are drawn', async () => {
    const f = await fight(100);
    const seen = await telegraphSeen(f);
    await until(f.rig, () => f.guard.state === CreatureState.LUNGE);
    const started = f.rig.net.nowMs;
    console.log(`AC12.4: telegraph drawn ${started - seen} ms before the dash`);
    expect(started - seen).toBeGreaterThanOrEqual(650);
    // The guest draws the dash, then the daze where the host has the guard, ending within a
    // block of it (the plan's limit) and at it once the late drawing catches up.
    let dashDrawn = false;
    let worstJump = 0;
    let last: { x: number; z: number } | null = null;
    while (f.guard.state !== CreatureState.CHASE) {
      await f.rig.run(10);
      const c = f.guest.client.creatures
        .sample(f.rig.net.nowMs, [])
        .find((k) => k.id === f.guard.id);
      if (!c) continue;
      if (c.dash > 0) dashDrawn = true;
      if (last) worstJump = Math.max(worstJump, Math.hypot(c.x - last.x, c.z - last.z));
      last = { x: c.x, z: c.z };
    }
    console.log(`AC12.4: largest drawn step during the lunge ${worstJump.toFixed(2)} blocks`);
    expect(dashDrawn).toBe(true);
    // A dash at 14 b/s moves 0.14 per 10 ms step; a jump at its end is at most one block.
    expect(worstJump).toBeLessThan(1);
    const end = f.guest.client.creatures
      .sample(f.rig.net.nowMs, [])
      .find((k) => k.id === f.guard.id);
    expect(end && Math.hypot(end.x - f.guard.x, end.z - f.guard.z)).toBeLessThan(0.5);
  });
});

describe("the defender's grace for the lunge (Phase 9E2 AC12.5)", () => {
  it('Phase 9E2 AC12.5: with 100 ms each way, a guest at gap 4 who side-steps 300 ms after its screen shows the telegraph takes no damage', async () => {
    const f = await fight(100);
    const room = f.rig.host.creatures;
    if (!room) throw new Error('no creatures');
    const health = healthOf(f.guest);
    const seen = await telegraphSeen(f);
    const step = new SideStep(f.pose.z);
    const ends = f.sim.stats.lungeStrikes + f.sim.stats.lungeMisses;
    while (f.sim.stats.lungeStrikes + f.sim.stats.lungeMisses === ends || room.heldStrikes > 0) {
      const now = f.rig.net.nowMs;
      if (now - seen >= 300) {
        step.step(10);
        f.guest.client.setPose(poseAt(f.pose.x, f.pose.y, step.z), now);
      }
      await f.rig.run(10);
    }
    await f.rig.run(300);
    console.log(
      `AC12.5: dash struck on the host ${f.sim.stats.lungeStrikes}, dodged in the grace ${room.strikeStats.dodged}, side-step ${(step.z - f.pose.z).toFixed(2)}`,
    );
    expect(room.strikeStats.dealt).toBe(0);
    expect(healthOf(f.guest)).toBe(health);
    expect(boxGap(f.guard, f.pose.x, step.z)).toBeGreaterThan(CRAG_LUNGE_HIT_GAP);
  });

  it('Phase 9E2 AC12.5: a dash held for a guest misses when a pose arriving in the grace window is out of the hit gap', async () => {
    const f = await fight(100);
    const room = f.rig.host.creatures;
    if (!room) throw new Error('no creatures');
    const health = healthOf(f.guest);
    // The guest stays until the host's dash strikes, then steps 3 aside at once: its pose
    // reaches the host 100 ms later, inside the 150 ms window.
    await until(f.rig, () => f.sim.stats.lungeStrikes === 1, 15_000);
    expect(room.heldStrikes).toBe(1);
    f.guest.client.setPose(poseAt(f.pose.x, f.pose.y, f.pose.z + 3), f.rig.net.nowMs);
    await f.rig.run(400);
    expect(room.strikeStats.dodged).toBe(1);
    expect(room.strikeStats.dealt).toBe(0);
    expect(healthOf(f.guest)).toBe(health);
  });

  it('Phase 9E2 AC12.5: a guest who stays is struck', async () => {
    const f = await fight(100);
    const room = f.rig.host.creatures;
    if (!room) throw new Error('no creatures');
    const health = healthOf(f.guest);
    await until(f.rig, () => room.strikeStats.dealt === 1, 15_000);
    await f.rig.run(300);
    expect(f.sim.stats.lungeStrikes).toBe(1);
    expect(room.strikeStats.dodged).toBe(0);
    expect(healthOf(f.guest)).toBe(health - CRAG_LUNGE_DAMAGE_1);
  });
});

describe('the traffic with guards (Phase 9E2 AC12.6)', () => {
  it('Phase 9E2 AC12.6: four players, 16 animals, 12 Snarlstumps and 4 Cragkeepers fighting for 30 s: creatures ≤ baseline + 5 % (Balance 1b), all ≤ 20 kB/s', async () => {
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
    // A flat arena east of the spawn (the sea lies west): everyone on one floor.
    const cx = Math.floor(rig.hostPose.x) + 14;
    const cz = Math.floor(rig.hostPose.z);
    const floorY = TERRAIN.heightAt(cx, cz) + 1;
    arena(rig, cx, cz, floorY, 18);
    const base = poseAt(cx + 0.5, floorY, cz + 0.5);
    rig.hostPose = base;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      sim.spawnCamp(1 + (i % 2), base.x + Math.cos(a) * 16, base.z + Math.sin(a) * 16, 4);
      sim.spawnCamp(
        SpeciesId.SNARLSTUMP,
        base.x + Math.cos(a + 0.8) * 9,
        base.z + Math.sin(a + 0.8) * 9,
        3,
        i % 2 === 0 ? 1 : 2,
      );
      // Each guard's chamber: the 7 × 7 box around its home, in the arena.
      const gx = Math.floor(base.x + Math.cos(a + 0.4) * 6);
      const gz = Math.floor(base.z + Math.sin(a + 0.4) * 6);
      sim.spawnCamp(SpeciesId.CRAGKEEPER, gx, gz, 1, i % 2 === 0 ? 1 : 2, {
        shaftX: gx,
        shaftZ: gz,
        floorY,
      });
    }
    await rig.settle(hostSignaling.open('mc-test123-r-ABCDEF'));
    for (let i = 0; i < 3; i++) expect(await rig.join(rig.guest(), 1000)).toBeNull();
    rig.guests.forEach((g, i) => g.client.setPose(circling(base, i + 1, 0), rig.net.nowMs, true));
    await rig.run(3000);
    expect(sim.count).toBe(32);
    expect(guards(sim).length).toBe(4);
    const room = rig.host.creatures;
    if (!room) throw new Error('no creatures');
    const before = meter.outBytes;
    const creaturesBefore = creatureBytes;
    const lungesBefore = sim.stats.lunges;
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
        for (const c of guards(sim)) if (c.targetId !== NO_TARGET) fighting++;
      }
    }
    const seconds = (rig.net.nowMs - start) / 1000;
    const all = (meter.outBytes - before) / seconds;
    const mine = (creatureBytes - creaturesBefore) / seconds;
    const lunges = sim.stats.lunges - lungesBefore;
    console.log(
      `AC12.6: ${seconds.toFixed(0)} s, host sends ${(all / 1024).toFixed(2)} kB/s, creatures ${(mine / 1024).toFixed(2)} kB/s; ${(fighting / ticks).toFixed(1)} guards fighting, ${lunges} lunges, ${room.strikeStats.dealt} dealt, ${room.strikeStats.dodged} dodged`,
    );
    expect(seconds).toBeGreaterThanOrEqual(30);
    expect(fighting / ticks).toBeGreaterThan(2);
    expect(lunges).toBeGreaterThan(4);
    // Balance 1b AC2.4: at most `main`'s baseline at the start of 1b (6.48 kB/s) + 5 %.
    expect(mine).toBeLessThanOrEqual(6.48 * 1.05 * 1024);
    expect(all).toBeLessThanOrEqual(20 * 1024);
  }, 120_000);
});

/** Player `i`'s pose at time `t`: a slow circle of its own around the base (on the floor). */
function circling(base: NetPose, i: number, t: number): NetPose {
  const a = t / 1000 + i * 1.7;
  const r = 1.5 + i;
  return poseAt(base.x + Math.cos(a) * r, base.y, base.z + Math.sin(a) * r);
}
