// The creature simulation: sleep and wake, the cap, respawn, fleeing, edits, determinism
// (Phase 9A1 AC2.3, AC3.2–AC3.4, AC4.1–AC4.5).
import { describe, expect, it } from 'vitest';
import { CAMP_SLEEP_RADIUS, CAMP_WAKE_RADIUS, CREATURE_CAP, SIM_DT } from '../game/config';
import { flatSim } from '../testing/creatureWorlds';
import { Block } from '../world/blocks';
import { CreatureState, type PlayerPoint } from './brain';
import { CREATURE_DT, type CreatureSim } from './CreatureSim';
import { creatureChecksum } from './checksum';
import { boxHitsSolid, isStandingCell } from './creaturePhysics';
import type { CreatureWorld } from './creaturePhysics';
import { SPECIES, SpeciesId } from './species';

const G = 40;
const TICK_MS = CREATURE_DT * 1000;

/** Steps `n` ticks from `start` ms; returns the time after them. */
function run(
  sim: CreatureSim,
  view: CreatureWorld,
  players: PlayerPoint[],
  n: number,
  start = sim.nowMs,
): number {
  let t = start;
  for (let i = 0; i < n; i++) {
    t += TICK_MS;
    sim.step(t, players, view);
  }
  return t;
}

function campOf(sim: CreatureSim, id: number): ReturnType<CreatureSim['camps']>[number] {
  const camp = sim.camps().find((c) => c.id === id);
  if (!camp) throw new Error(`camp ${id} not known`);
  return camp;
}

describe('waking and standing (Phase 9A1 AC2.3, AC4.1)', () => {
  it('fills a camp near a player with creatures on standing cells with head room', () => {
    const { sim, view } = flatSim(G, 3);
    const camp = sim.spawnCamp(SpeciesId.BRAMBLEBUCK, 0, 0, 3);
    expect(camp?.id).toBeGreaterThanOrEqual(2 ** 30);
    run(sim, view, [{ x: 30, y: G, z: 0 }], 10);
    expect(sim.count).toBe(3);
    for (let i = 0; i < sim.count; i++) {
      const c = sim.creatures[i];
      expect(isStandingCell(view, Math.floor(c.x), Math.floor(c.y), Math.floor(c.z), 2)).toBe(true);
    }
  });

  it('sleeps beyond the sleep radius and holds the hysteresis', () => {
    const { sim, view } = flatSim(G, 6);
    const camp = sim.spawnCamp(SpeciesId.TUFTHOP, 0, 0, 4);
    if (!camp) throw new Error('no camp');
    const at = (d: number): PlayerPoint[] => [{ x: d, y: G, z: 0.5 }];
    run(sim, view, at(CAMP_WAKE_RADIUS + 4), 20);
    expect(sim.count).toBe(0);
    run(sim, view, at(30), 20);
    expect(sim.count).toBe(4);
    run(sim, view, at(CAMP_SLEEP_RADIUS + 4), 20);
    expect(sim.count).toBe(0);
    // Back and forth in the band between the radii: one wake at most.
    run(sim, view, at(30), 10);
    let toggles = 0;
    let awake = campOf(sim, camp.id).awake;
    for (let i = 0; i < 2000; i++) {
      // Walking pace: 56 ± 7 blocks from the centre.
      const d = 56 + 7 * Math.sin((i * CREATURE_DT * 4.3) / 7);
      run(sim, view, at(d), 1);
      const now = campOf(sim, camp.id).awake;
      if (now !== awake) toggles++;
      awake = now;
    }
    expect(toggles).toBeLessThanOrEqual(1);
  });

  it('sleeps when a chunk within its leash unloads', () => {
    const { sim, view, world } = flatSim(G, 3);
    sim.spawnCamp(SpeciesId.TUFTHOP, 8, 8, 3);
    run(sim, view, [{ x: 20, y: G, z: 8 }], 10);
    expect(sim.count).toBe(3);
    world.removeChunk(1, 0);
    run(sim, view, [{ x: 20, y: G, z: 8 }], 1);
    expect(sim.count).toBe(0);
    expect(sim.awakeCamps).toBe(0);
  });
});

describe('the cap (Phase 9A1 AC4.2)', () => {
  it('never holds more than the cap, wakes the nearest first and never half a camp', () => {
    const { sim, view } = flatSim(G, 6);
    const ids: number[] = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = 6 + i * 2;
      const camp = sim.spawnCamp(SpeciesId.TUFTHOP, Math.cos(a) * r, Math.sin(a) * r, 3 + (i % 3));
      if (camp) ids.push(camp.id);
    }
    for (let t = 0; t < 200; t++) {
      run(sim, view, [{ x: 0.5, y: G + 30, z: 0.5 }], 1);
      expect(sim.count).toBeLessThanOrEqual(CREATURE_CAP);
    }
    const camps = ids.map((id) => campOf(sim, id));
    const awake = camps.filter((c) => c.awake);
    expect(awake.length).toBeGreaterThan(4);
    expect(awake.length).toBeLessThan(20);
    // Awake camps are full; the sleeping ones are farther than every awake one.
    for (const c of awake) expect(c.active).toBe(c.count);
    const dist = (c: { x: number; z: number }): number => Math.hypot(c.x + 0.5, c.z + 0.5);
    const farthestAwake = Math.max(...awake.map(dist));
    const nearestAsleep = Math.min(...camps.filter((c) => !c.awake).map(dist));
    expect(nearestAsleep).toBeGreaterThan(farthestAwake);
  });
});

describe('respawn (Phase 9A1 AC4.3)', () => {
  it('brings a removed creature back after respawnMs of sim time, not earlier, not while paused', () => {
    const { sim, view } = flatSim(G, 3);
    sim.spawnCamp(SpeciesId.TUFTHOP, 0, 0, 3);
    const players = [{ x: 30, y: G, z: 0 }];
    run(sim, view, players, 10);
    const id = sim.creatures[0].id;
    expect(sim.remove(id, 'killed')).toBe(true);
    expect(sim.get(id)).toBeNull();
    const removedAt = sim.nowMs;
    // Paused: the sim is stepped (or not) without time passing.
    for (let i = 0; i < 100; i++) sim.step(removedAt, players, view);
    expect(sim.get(id)).toBeNull();
    const respawn = SPECIES[0].respawnMs;
    run(sim, view, players, Math.floor((respawn - 500) / TICK_MS));
    expect(sim.get(id)).toBeNull();
    run(sim, view, players, 40);
    expect(sim.get(id)).not.toBeNull();
    expect(sim.nowMs - removedAt).toBeGreaterThanOrEqual(respawn);
    expect(sim.remove(12345, 'despawn')).toBe(false);
  });

  it('a new sim (a reload) fills every camp at once', () => {
    const a = flatSim(G, 3);
    a.sim.spawnCamp(SpeciesId.TUFTHOP, 0, 0, 5);
    run(a.sim, a.view, [{ x: 20, y: G, z: 0 }], 10);
    a.sim.remove(a.sim.creatures[0].id, 'killed');
    expect(a.sim.count).toBe(4);
    const b = flatSim(G, 3);
    b.sim.spawnCamp(SpeciesId.TUFTHOP, 0, 0, 5);
    run(b.sim, b.view, [{ x: 20, y: G, z: 0 }], 4);
    expect(b.sim.count).toBe(5);
  });
});

describe('fleeing (Phase 9A1 AC3.2)', () => {
  it('reaches the calm radius within 4 s in at least 95 % of 200 cases', () => {
    let ok = 0;
    for (let n = 0; n < 200; n++) {
      const species = SPECIES[n % 2];
      const { sim, view } = flatSim(G, 4, 1000 + n);
      sim.spawnCamp(species.id, 0, 0, 1);
      run(sim, view, [{ x: 40, y: G, z: 0 }], 10);
      const c = sim.creatures[0];
      const a = ((n * 137) % 360) * (Math.PI / 180);
      const d = species.fleeRadius - 1;
      const player = { x: c.x + Math.cos(a) * d, y: c.y, z: c.z + Math.sin(a) * d };
      let reached = false;
      for (let t = 0; t < 4 / CREATURE_DT; t++) {
        run(sim, view, [player], 1);
        if (Math.hypot(c.x - player.x, c.y - player.y, c.z - player.z) >= species.calmRadius) {
          reached = true;
          break;
        }
      }
      if (reached) ok++;
    }
    console.log(`flee: ${ok} of 200 reached the calm radius within 4 s`);
    expect(ok).toBeGreaterThanOrEqual(190);
  });

  it('never flees without a player in range', () => {
    const { sim, view } = flatSim(G, 4, 7);
    sim.spawnCamp(SpeciesId.BRAMBLEBUCK, 0, 0, 3);
    sim.spawnCamp(SpeciesId.TUFTHOP, 10, 10, 5);
    for (let t = 0; t < 2000; t++) {
      run(sim, view, [{ x: 40, y: G, z: 40 }], 1);
      for (let i = 0; i < sim.count; i++)
        expect(sim.creatures[i].state).not.toBe(CreatureState.FLEE);
    }
  });
});

describe('edits under and in creatures (Phase 9A1 AC3.3)', () => {
  it('falls when the block under it breaks', () => {
    const { sim, view, world } = flatSim(G, 3);
    sim.spawnCamp(SpeciesId.BRAMBLEBUCK, 0, 0, 1);
    const players = [{ x: 30, y: G, z: 0 }];
    run(sim, view, players, 10);
    const c = sim.creatures[0];
    // Hold it still: an endless idle.
    c.state = CreatureState.IDLE;
    c.timer = 1e9;
    const x = Math.floor(c.x);
    const z = Math.floor(c.z);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) world.setBlock(x + dx, G - 1, z + dz, Block.AIR);
    }
    run(sim, view, players, 20);
    expect(c.y).toBeCloseTo(G - 1, 5);
    expect(world.verifyLight()).toBe(0);
  });

  it('moves out of a placed block, or despawns with a timer', () => {
    const { sim, view, world } = flatSim(G, 3);
    sim.spawnCamp(SpeciesId.TUFTHOP, 0, 0, 1);
    const players = [{ x: 30, y: G, z: 0 }];
    run(sim, view, players, 10);
    const c = sim.creatures[0];
    world.setBlock(Math.floor(c.x), Math.floor(c.y), Math.floor(c.z), Block.STONE);
    run(sim, view, players, 1);
    expect(sim.count).toBe(1);
    expect(boxHitsSolid(view, c.x, c.y, c.z, c.width, c.height)).toBe(false);
    expect(sim.stats.lifted).toBe(1);
    // Bury the camp area in stone above the spawn search: no free cell anywhere near.
    for (let x = -8; x <= 8; x++) {
      for (let z = -8; z <= 8; z++) {
        for (let y = G; y <= G + 10; y++) world.setBlock(x, y, z, Block.STONE);
      }
    }
    run(sim, view, players, 2);
    expect(sim.count).toBe(0);
    expect(sim.stats.despawned).toBe(1);
    expect(world.verifyLight()).toBe(0);
  });

  it('swims out of water poured on it', () => {
    const { sim, view, world } = flatSim(G, 3);
    sim.spawnCamp(SpeciesId.TUFTHOP, 0, 0, 1);
    const players = [{ x: 30, y: G, z: 0 }];
    run(sim, view, players, 10);
    const c = sim.creatures[0];
    world.setBlock(Math.floor(c.x), Math.floor(c.y), Math.floor(c.z), Block.WATER);
    run(sim, view, players, 1);
    expect(sim.stats.rescued).toBe(1);
    expect(view.isWaterAt(Math.floor(c.x), Math.floor(c.y), Math.floor(c.z))).toBe(false);
    expect(world.verifyLight()).toBe(0);
  });
});

describe('determinism (Phase 9A1 AC4.5)', () => {
  function checksumAfter(seed: number): number {
    const { sim, view, world } = flatSim(G, 4, seed);
    sim.spawnCamp(SpeciesId.TUFTHOP, 0, 0, 5);
    sim.spawnCamp(SpeciesId.BRAMBLEBUCK, 20, 10, 3);
    world.setBlock(2, G, 2, Block.STONE);
    const player = { x: 30, y: G, z: 0 };
    for (let i = 0; i < 10_000 / 3; i++) {
      // A walk past the camps and back.
      const t = i * CREATURE_DT;
      player.x = 30 * Math.cos(t / 20);
      player.z = 30 * Math.sin(t / 20);
      sim.step((i + 1) * 3 * SIM_DT * 1000, [player], view);
    }
    return creatureChecksum(sim);
  }

  it('gives the same checksum for the same inputs and another for another seed', () => {
    const a = checksumAfter(5);
    expect(checksumAfter(5)).toBe(a);
    expect(checksumAfter(6)).not.toBe(a);
  });
});
