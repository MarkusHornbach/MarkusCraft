// Generator 1 speed: a chunk in under 15 ms on average (Phase 1 AC4.6); `npm run test:perf`.
import { describe, it } from 'vitest';
import { expectFasterThan } from '../../testing/timing';
import { generateChunk } from './terrain';
import { CLASSIC_GEN } from './worldOptions';

describe('generator 1 speed', () => {
  it('generates a chunk in under 15 ms on average (AC4.6)', () => {
    generateChunk(5, 0, 0, CLASSIC_GEN); // warm-up
    let average = Infinity;
    for (let round = 0; round < 3; round++) {
      const start = performance.now();
      for (let i = 0; i < 50; i++) generateChunk(5, i - 25, (i * 7) % 13, CLASSIC_GEN);
      average = Math.min(average, (performance.now() - start) / 50);
    }
    expectFasterThan(average, 15, 'gen.v1.average');
  });
});
