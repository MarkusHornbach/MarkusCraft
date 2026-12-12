// Kit 1b AC2.6: a generator 5 chunk with templates costs at most 1.2 × its base chunk (`npm run test:perf`).
import { describe, it } from 'vitest';
import { expectFasterThan } from '../testing/timing';
import { TerrainV2 } from '../world/generation/terrainV2';
import { TerrainV5 } from '../world/generation/terrainV5';
import { KIT_TEMPLATES } from './testStories';

describe('generator 5 speed', () => {
  it('Kit 1b AC2.6: the template story chunks take at most 1.2 × the base chunks', () => {
    // Fresh terrains each round (no warm cache); the 8 × 5 chunks of the gallery and the
    // hillside yard, where nearly every chunk is stamped; the two sides in turn.
    const run = (make: () => { generateChunk(cx: number, cz: number): Uint8Array }): number => {
      const terrain = make();
      const start = performance.now();
      for (let cz = -1; cz <= 3; cz++) {
        for (let cx = -4; cx <= 3; cx++) terrain.generateChunk(cx, cz);
      }
      return (performance.now() - start) / 40;
    };
    const { seed, base } = KIT_TEMPLATES;
    const plain = (): TerrainV2 => new TerrainV2(seed, base.options);
    const story = (): TerrainV5 =>
      new TerrainV5(new TerrainV2(seed, base.options), KIT_TEMPLATES.id);
    for (let round = 0; round < 10; round++) {
      run(plain);
      run(story);
    }
    let one = Infinity;
    let five = Infinity;
    for (let round = 0; round < 40; round++) {
      one = Math.min(one, run(plain));
      five = Math.min(five, run(story));
    }
    expectFasterThan(five, one * 1.2, 'gen.v5-vs-base');
  });
});
