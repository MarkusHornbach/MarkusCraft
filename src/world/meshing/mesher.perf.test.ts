// Meshing speed: a generated terrain chunk in under 20 ms on average (AC6.7); `npm run test:perf`.
import { describe, it } from 'vitest';
import { expectFasterThan } from '../../testing/timing';
import { generateChunk } from '../generation/terrain';
import { CLASSIC_GEN } from '../generation/worldOptions';
import { meshChunk } from './mesher';

describe('meshChunk performance (AC6.7)', () => {
  it('meshes a generated terrain chunk in under 20 ms on average', () => {
    const seed = 1337;
    const cache = new Map<string, Uint8Array>();
    const get = (cx: number, cz: number): Uint8Array => {
      const key = `${cx},${cz}`;
      let blocks = cache.get(key);
      if (!blocks) {
        blocks = generateChunk(seed, cx, cz, CLASSIC_GEN);
        cache.set(key, blocks);
      }
      return blocks;
    };
    for (let cz = -1; cz <= 4; cz++) for (let cx = -1; cx <= 4; cx++) get(cx, cz);
    meshChunk(get(0, 0), (dx, dz) => get(dx, dz)); // warm-up
    // Best of several rounds: other test files run in parallel and disturb single timings.
    let average = Infinity;
    for (let round = 0; round < 5; round++) {
      const start = performance.now();
      let count = 0;
      for (let cz = 0; cz <= 3; cz++) {
        for (let cx = 0; cx <= 3; cx++) {
          meshChunk(get(cx, cz), (dx, dz) => get(cx + dx, cz + dz));
          count++;
        }
      }
      average = Math.min(average, (performance.now() - start) / count);
    }
    expectFasterThan(average, 20, 'mesh.average');
  });
});
