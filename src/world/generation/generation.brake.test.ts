// Emergency brake of generation (Test 1b, plan 6.2): fails only at three times the baseline
// ratio generator 3 / generator 2 (about 1.3 on the idle container) and at three times the
// version 1 chunk time (0.5 ms). The tight comparisons live in `*.perf.test.ts`.
import { describe, it } from 'vitest';
import { bestOf, bestOfBoth, expectBrake, timeOf } from '../../testing/timing';
import { Terrain } from './terrain';
import { TerrainV2 } from './terrainV2';
import { TerrainV3 } from './terrainV3';

const OPTIONS = { terrain: 'balanced', trees: 'few' } as const;

function perChunk(make: () => { generateChunk(cx: number, cz: number): unknown }): number {
  return (
    timeOf(() => {
      const terrain = make();
      for (let cz = 0; cz < 5; cz++) for (let cx = 0; cx < 5; cx++) terrain.generateChunk(cx, cz);
    }) / 25
  );
}

describe('brake: generation', () => {
  it('a generator 3 chunk costs less than 3 × the baseline ratio of a generator 2 chunk', () => {
    expectBrake(
      'gen.ratio.g3-g2',
      3 * 1.3,
      () => {
        const [v2, v3] = bestOfBoth(
          8,
          () => perChunk(() => new TerrainV2(1337, OPTIONS)),
          () => perChunk(() => new TerrainV3(1337, OPTIONS)),
        );
        return v3 / v2;
      },
      '×',
    );
  });

  it('a version 1 chunk costs less than 3 × its baseline (0.5 ms)', () => {
    expectBrake('gen.v1.chunk', 1.5, () => bestOf(10, () => perChunk(() => new Terrain(1337))));
  });
});
