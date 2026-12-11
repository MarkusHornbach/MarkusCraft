// Emergency brake of meshing (Test 1b, plan 6.2): meshing with light costs less than 3 × the
// baseline ratio (about 1.2) of meshing without, and a chunk less than 3 × its baseline (11 ms).
import { describe, it } from 'vitest';
import { bestOf, bestOfBoth, expectBrake, timeOf } from '../../testing/timing';
import { World } from '../World';
import { meshChunk } from './mesher';

describe('brake: meshing', () => {
  const world = new World(1337);
  for (let cz = -3; cz <= 4; cz++) for (let cx = -3; cx <= 4; cx++) world.generate(cx, cz);
  for (let cz = -2; cz <= 3; cz++) for (let cx = -2; cx <= 3; cx++) world.light(cx, cz);

  const round = (withLight: boolean): number =>
    timeOf(() => {
      for (let cz = 0; cz <= 2; cz++) {
        for (let cx = 0; cx <= 2; cx++) {
          const center = world.getChunk(cx, cz);
          if (!center) throw new Error('chunk missing');
          const blocks = (dx: number, dz: number) =>
            world.getChunk(cx + dx, cz + dz)?.blocks ?? null;
          if (withLight) {
            meshChunk(
              center.blocks,
              blocks,
              (dx, dz) => world.getChunk(cx + dx, cz + dz)?.light ?? null,
            );
          } else {
            meshChunk(center.blocks, blocks);
          }
        }
      }
    }) / 9;

  it('meshing with light stays within 3 × the baseline ratio', () => {
    expectBrake(
      'mesh.ratio.lit-plain',
      3 * 1.2,
      () => {
        const [p, lit] = bestOfBoth(
          8,
          () => round(false),
          () => round(true),
        );
        return lit / p;
      },
      '×',
    );
    expectBrake('mesh.chunk', 33, () => bestOf(8, () => round(false)));
  });
});
