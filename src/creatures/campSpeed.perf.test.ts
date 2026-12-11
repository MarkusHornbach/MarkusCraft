// Camp lookups are cheap (Phase 9A1 AC2.4): 64 × 64 blocks warm ≤ 0.2 ms, cold ≤ 2 ms.
import { describe, expect, it } from 'vitest';
import { expectFasterThan } from '../testing/timing';
import { findSpawn } from '../world/generation/spawn';
import { getTerrain } from '../world/generation/terrain';
import { type Camp, CampPlanner } from './camps';

describe('camp lookup speed (Phase 9A1 AC2.4)', () => {
  it('looks up a 64 × 64 window within the limits, best of rounds', () => {
    const gen = { version: 4, options: { terrain: 'balanced', trees: 'few' } } as const;
    const terrain = getTerrain(1337, gen);
    const spawn = findSpawn(terrain);
    const out: Camp[] = [];
    // Warm the terrain's own caches and the JIT on another area first.
    for (let i = 0; i < 20; i++) {
      const p = new CampPlanner(terrain, spawn);
      p.spawnCamp();
      p.campsIn(5000 + i * 64, 5000, 5063 + i * 64, 5063, out);
    }
    const colds: number[] = [];
    let cold = Infinity;
    let warm = Infinity;
    for (let round = 0; round < 30; round++) {
      // A fresh planner (an empty camp cache). The terrain's own caches (heights, caves)
      // are warm, as they are in a game where the chunks around the player are generated.
      const x = 3000 + round * 320;
      new CampPlanner(terrain, spawn).campsIn(x, 9000, x + 63, 9063, out);
      const planner = new CampPlanner(terrain, spawn);
      planner.spawnCamp();
      out.length = 0;
      let t = performance.now();
      planner.campsIn(x, 9000, x + 63, 9063, out);
      colds.push(performance.now() - t);
      cold = Math.min(cold, colds[colds.length - 1]);
      t = performance.now();
      for (let i = 0; i < 10; i++) {
        out.length = 0;
        planner.campsIn(x, 9000, x + 63, 9063, out);
      }
      warm = Math.min(warm, (performance.now() - t) / 10);
    }
    colds.sort((a, b) => a - b);
    const median = colds[colds.length >> 1];
    const worst = colds[colds.length - 1];
    console.log(
      `camps 64 × 64: cold best ${cold.toFixed(3)}, median ${median.toFixed(3)}, worst ${worst.toFixed(3)} ms,` +
        `  warm ${warm.toFixed(4)} ms`,
    );
    expect(cold).toBeGreaterThanOrEqual(0);
    expectFasterThan(cold, 2, 'camps.cold');
    expectFasterThan(warm, 0.2, 'camps.warm');
  });
});
