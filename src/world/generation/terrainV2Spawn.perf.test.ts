// Generator 2 spawn search is quick (Phase 7 AC3.3: the slowest of 180 searches under 200 ms).
import { describe, it } from 'vitest';
import { expectFasterThan } from '../../testing/timing';
import { findSpawn } from './spawn';
import { TerrainV2 } from './terrainV2';
import { TERRAIN_SHAPES } from './worldOptions';

describe('generator 2 spawn speed', () => {
  it('Phase 7 AC3.3: the spawn is found quickly', () => {
    let slowest = 0;
    for (const t of TERRAIN_SHAPES) {
      for (const trees of ['few', 'normal', 'many'] as const) {
        for (let seed = 1; seed <= 20; seed++) {
          const terrain = new TerrainV2(seed, { terrain: t, trees });
          const start = performance.now();
          findSpawn(terrain);
          slowest = Math.max(slowest, performance.now() - start);
        }
      }
    }
    expectFasterThan(slowest, 200, 'gen.v2.spawn-slowest');
  });
});
