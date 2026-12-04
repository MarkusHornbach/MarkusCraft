// The creature side of a hit (Phase 9C1 AC2.1, AC2.2): health, the push, panic, dying,
// removal and respawn, determinism.
import { describe, expect, it } from 'vitest';
import {
  CREATURE_DEATH_MS,
  CREATURE_MAX_DROP,
  CREATURE_PANIC_MS,
  CREATURE_TICK_STEPS,
  SIM_DT,
} from '../game/config';
import { flatSim } from '../testing/creatureWorlds';
import { Block } from '../world/blocks';
import { type Creature, CreatureState, type PlayerPoint } from './brain';
import { CREATURE_DT, type CreatureSim } from './CreatureSim';
import { creatureChecksum } from './checksum';
import { boxHitsSolid, type CreatureWorld } from './creaturePhysics';
import { SPECIES, SpeciesId } from './species';

const G = 40;
const TICK_MS = CREATURE_DT * 1000;

function run(sim: CreatureSim, view: CreatureWorld, players: PlayerPoint[], n: number): void {
  for (let i = 0; i < n; i++) sim.step(sim.nowMs + TICK_MS, players, view);
}

/** Puts a creature at the centre of cell (x, z) on the ground, idle for a long while. */
function placeAt(c: Creature, x: number, z: number): void {
  c.x = c.px = x + 0.5;
  c.z = c.pz = z + 0.5;
  c.y = c.py = G;
  c.vx = c.vy = c.vz = 0;
  c.groundY = G;
  c.onGround = true;
  c.state = CreatureState.IDLE;
  c.timer = 100;
}

/** A sim with one creature of a species near (0, 0) and a player far enough not to scare it. */
function oneCreature(species: number, seed = 1) {
  const setup = flatSim(G, 3, seed);
  setup.sim.spawnCamp(species, 0, 0, 1);
  const far: PlayerPoint[] = [{ x: 30, y: G, z: 0.5 }];
  run(setup.sim, setup.view, far, 2);
  expect(setup.sim.count).toBe(1);
  const c = setup.sim.creatures[0];
  placeAt(c, 0, 0);
  return { ...setup, c, far };
}

describe('applyHit (Phase 9C1 AC2.1)', () => {
  it('lowers health and pushes the creature away from the hitter', () => {
    const { sim, view, c, far } = oneCreature(SpeciesId.BRAMBLEBUCK);
    expect(c.health).toBe(10);
    expect(sim.applyHit(c.id, { damage: 2, killed: false, fromX: -2.5, fromZ: 0.5 })).toBe(true);
    expect(c.health).toBe(8);
    expect(c.hurtUntilMs).toBeGreaterThan(sim.nowMs);
    const x0 = c.x;
    run(sim, view, far, 3);
    expect(c.x).toBeGreaterThan(x0 + 0.3);
    expect(Math.abs(c.z - 0.5)).toBeLessThan(0.3);
  });

  it('never pushes it through a wall', () => {
    const { sim, view, world, c, far } = oneCreature(SpeciesId.TUFTHOP);
    for (let z = -2; z <= 2; z++) {
      for (let y = G; y <= G + 2; y++) world.setBlock(1, y, z, Block.STONE);
    }
    sim.applyHit(c.id, { damage: 1, killed: false, fromX: -3, fromZ: 0.5 });
    for (let i = 0; i < 10; i++) {
      run(sim, view, far, 1);
      expect(c.x).toBeLessThan(1);
      expect(boxHitsSolid(view, c.x, c.y, c.z, c.width, c.height)).toBe(false);
    }
    expect(world.verifyLight()).toBe(0);
  });

  it('never pushes it down a cliff higher than the drop rule, nor into water', () => {
    for (const edge of ['cliff', 'shore'] as const) {
      const { sim, view, world, c, far } = oneCreature(SpeciesId.TUFTHOP);
      // A pit 4 deep (or a pool) beyond x = 1, along the whole side.
      for (let z = -6; z <= 6; z++) {
        for (let x = 1; x <= 6; x++) {
          for (let y = G - 4; y < G; y++) {
            world.setBlock(x, y, z, edge === 'cliff' ? Block.AIR : Block.WATER);
          }
        }
      }
      sim.applyHit(c.id, { damage: 1, killed: false, fromX: -3, fromZ: 0.5 });
      // The push, then the whole panic.
      const ticks = Math.ceil(CREATURE_PANIC_MS / TICK_MS) + 10;
      for (let i = 0; i < ticks; i++) {
        run(sim, view, far, 1);
        expect(c.y, edge).toBeGreaterThanOrEqual(G - CREATURE_MAX_DROP);
        expect(view.isWaterAt(Math.floor(c.x), Math.floor(c.y), Math.floor(c.z)), edge).toBe(false);
      }
      // It may run round the pit's end, never into it.
      expect(world.verifyLight()).toBe(0);
    }
  });

  it('flees for the panic time even when the hitter stands beyond the flee radius', () => {
    const { sim, view, c, far } = oneCreature(SpeciesId.TUFTHOP);
    const sp = SPECIES[0];
    // The hitter is far: no player within fleeRadius.
    expect(planarDistance(c, far[0])).toBeGreaterThan(sp.calmRadius);
    sim.applyHit(c.id, { damage: 1, killed: false, fromX: -8, fromZ: 0.5 });
    const start = sim.nowMs;
    const x0 = c.x;
    while (sim.nowMs - start < CREATURE_PANIC_MS - TICK_MS) {
      run(sim, view, far, 1);
      expect(c.state).toBe(CreatureState.FLEE);
    }
    // Away from the hit, at flee speed.
    expect(c.x - x0).toBeGreaterThan(4);
    run(sim, view, far, 10);
    expect(c.state).not.toBe(CreatureState.FLEE);
  });

  it('a kill makes it fall over, removes it after the death time and refills it after the respawn time', () => {
    const { sim, view, c, far } = oneCreature(SpeciesId.TUFTHOP);
    const id = c.id;
    expect(sim.applyHit(id, { damage: 4, killed: true, fromX: -2, fromZ: 0.5 })).toBe(true);
    expect(c.state).toBe(CreatureState.DYING);
    expect(c.health).toBe(0);
    // A dying creature takes no more hits.
    expect(sim.applyHit(id, { damage: 1, killed: false, fromX: -2, fromZ: 0.5 })).toBe(false);
    const x = c.x;
    const killedAt = sim.nowMs;
    while (sim.nowMs + TICK_MS < killedAt + CREATURE_DEATH_MS) {
      run(sim, view, far, 1);
      expect(sim.get(id)).not.toBeNull();
      expect(c.x).toBe(x);
    }
    run(sim, view, far, 1);
    expect(sim.get(id)).toBeNull();
    expect(sim.stats.killed).toBe(1);
    const removedAt = sim.nowMs;
    // Not before the species' respawn time, then back in its slot.
    while (sim.nowMs + TICK_MS < removedAt + SPECIES[0].respawnMs) {
      run(sim, view, far, 20);
      if (sim.nowMs < removedAt + SPECIES[0].respawnMs) expect(sim.get(id)).toBeNull();
    }
    run(sim, view, far, 25);
    const back = sim.get(id);
    expect(back?.health).toBe(4);
    expect(back?.state).not.toBe(CreatureState.DYING);
    expect(sim.applyHit(12345, { damage: 1, killed: false, fromX: 0, fromZ: 0 })).toBe(false);
  });
});

function planarDistance(c: Creature, p: PlayerPoint): number {
  return Math.sqrt((c.x - p.x) ** 2 + (c.z - p.z) ** 2);
}

describe('determinism of hits (Phase 9C1 AC2.2)', () => {
  function play(): number {
    const { sim, view } = flatSim(G, 3, 7);
    sim.spawnCamp(SpeciesId.BRAMBLEBUCK, 0, 0, 3);
    sim.spawnCamp(SpeciesId.TUFTHOP, 10, 6, 4);
    let tick = 0;
    for (let i = 0; i < 600; i++) {
      const p: PlayerPoint = { x: 20 - i * 0.04, y: G, z: 3 };
      sim.step(++tick * TICK_MS, [p], view);
      // Every 40 ticks the player hits the lowest id it sees.
      if (i % 40 === 20 && sim.count > 0) {
        let target = sim.creatures[0];
        for (let k = 1; k < sim.count; k++) {
          if (sim.creatures[k].id < target.id) target = sim.creatures[k];
        }
        sim.applyHit(target.id, {
          damage: 2,
          killed: target.health <= 2,
          fromX: p.x,
          fromZ: p.z,
        });
      }
    }
    return creatureChecksum(sim);
  }

  it('the same hits on the same seed and path give the same checksum', () => {
    expect(play()).toBe(play());
    // The tick constant the screen and the sim share.
    expect(TICK_MS).toBeCloseTo(CREATURE_TICK_STEPS * SIM_DT * 1000);
  });
});
