// Emergency brake of light (Test 1b, plan 6.2): lighting a terrain chunk costs less than 3 × the
// baseline share (0.24) of meshing it.
import { describe, it } from 'vitest';
import { bestOfBoth, expectBrake, timeOf } from '../../testing/timing';
import { generateChunk } from '../generation/terrain';
import { CLASSIC_GEN } from '../generation/worldOptions';
import { meshChunk } from '../meshing/mesher';
import { lightChunk } from './lightChunk';

describe('brake: light', () => {
  const cache = new Map<string, Uint8Array>();
  const get = (cx: number, cz: number): Uint8Array => {
    const key = `${cx},${cz}`;
    let blocks = cache.get(key);
    if (!blocks) {
      blocks = generateChunk(1337, cx, cz, CLASSIC_GEN);
      cache.set(key, blocks);
    }
    return blocks;
  };

  it('lighting costs less than 3 × the baseline share of meshing', () => {
    for (let cz = -1; cz <= 3; cz++) for (let cx = -1; cx <= 3; cx++) get(cx, cz);
    const each = (run: (cx: number, cz: number) => void) => () =>
      timeOf(() => {
        for (let cz = 0; cz < 3; cz++) for (let cx = 0; cx < 3; cx++) run(cx, cz);
      });
    expectBrake(
      'light.ratio.light-mesh',
      3 * 0.24,
      () => {
        const [light, mesh] = bestOfBoth(
          8,
          each((cx, cz) => lightChunk((dx, dz) => get(cx + dx, cz + dz))),
          each((cx, cz) => meshChunk(get(cx, cz), (dx, dz) => get(cx + dx, cz + dz))),
        );
        return light / mesh;
      },
      '×',
    );
  });
});
