// Work counters of the creature sim and the camp planner (Test 1b AC2.1): creature ticks per
// sim tick, no work for sleeping camps, grid cells worked out per lookup window.
import { describe, expect, it } from 'vitest';
import { CREATURE_CAP } from '../game/config';
import { flatSim } from '../testing/creatureWorlds';
import { findSpawn } from '../world/generation/spawn';
import { getTerrain } from '../world/generation/terrain';
import { type Camp, CampPlanner } from './camps';
import { CREATURE_DT } from './CreatureSim';
import { SpeciesId } from './species';

describe('creature sim work counters', () => {
  it('32 active creatures run one creature tick each per sim tick; sleeping camps run none (Phase 9A1 AC4.6)', () => {
    const { sim, view } = flatSim(40, 5);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      sim.spawnCamp(SpeciesId.TUFTHOP, Math.cos(a) * 20, Math.sin(a) * 20, 4);
    }
    const player = { x: 0, y: 40, z: 0 };
    let t = 0;
    const tick = (p: { x: number; y: number; z: number }): void => {
      t += CREATURE_DT * 1000;
      sim.step(t, [p], view);
    };
    for (let i = 0; i < 400; i++) tick(player);
    expect(sim.count).toBe(CREATURE_CAP);
    const before = sim.creatureTicks;
    for (let i = 0; i < 100; i++) tick(player);
    expect(sim.creatureTicks - before).toBe(CREATURE_CAP * 100);

    // Every camp asleep: the player far away; after the lookup nothing runs and nothing is looked up.
    const far = { x: 500, y: 40, z: 500 };
    for (let i = 0; i < 20; i++) tick(far);
    expect(sim.count).toBe(0);
    const ticks = sim.creatureTicks;
    const lookups = sim.campLookups;
    for (let i = 0; i < 200; i++) tick(far);
    expect(sim.creatureTicks).toBe(ticks);
    // Only the think-rate wake check runs, never a creature tick.
    expect(sim.campLookups - lookups).toBeLessThanOrEqual(200);
  });

  it('a 64 × 64 camp window works out a bounded number of grid cells (Phase 9A1 AC2.4)', () => {
    const gen = { version: 4, options: { terrain: 'balanced', trees: 'few' } } as const;
    const terrain = getTerrain(1337, gen);
    const spawn = findSpawn(terrain);
    const out: Camp[] = [];
    const planner = new CampPlanner(terrain, spawn);
    planner.campsIn(3000, 9000, 3063, 9063, out);
    const cold = planner.stats.cellsComputed;
    expect(cold).toBe(4);
    expect(planner.stats.windows).toBe(1);
    // Warm: the same window again computes nothing new.
    planner.campsIn(3000, 9000, 3063, 9063, out);
    expect(planner.stats.cellsComputed).toBe(cold);
  });
});
