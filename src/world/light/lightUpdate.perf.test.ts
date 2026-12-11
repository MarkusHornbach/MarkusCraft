// Light update speed (Phase 4 AC2.6): one edit under 0.5 ms on average, opening a hall's roof
// under 5 ms; `npm run test:perf`.
import { describe, expect, it } from 'vitest';
import { COUNT, PLACED, expectCorrect, flatGroup, sky, worldOf } from '../../testing/lightEdits';
import { artificialGroup } from '../../testing/lightScenes';
import { expectFasterThan } from '../../testing/timing';
import { mulberry32, randInt } from '../../util/rng';
import { CHUNK_SIZE } from '../../game/config';
import { Block } from '../blocks';

describe('light update speed', () => {
  it('Phase 4 AC2.6: one edit takes at most 0.5 ms on average', () => {
    const world = worldOf(artificialGroup(78, COUNT));
    const rng = mulberry32(5);
    const edits: [number, number, number, number][] = [];
    for (let i = 0; i < 2000; i++) {
      edits.push([
        32 + randInt(rng, CHUNK_SIZE),
        randInt(rng, 22),
        32 + randInt(rng, CHUNK_SIZE),
        PLACED[randInt(rng, PLACED.length)],
      ]);
    }
    const start = performance.now();
    for (const [x, y, z, id] of edits) world.setBlock(x, y, z, id);
    const average = (performance.now() - start) / edits.length;
    console.log(`light update: ${average.toFixed(4)} ms per edit on average`);
    expectCorrect(world);
    expectFasterThan(average, 0.5, 'light.edit');
  });

  it('Phase 4 AC2.6: opening the roof of a dark hall of 31 × 31 × 4 takes at most 5 ms', () => {
    const group = flatGroup();
    group.fill(24, 11, 24, 56, 15, 56, Block.STONE);
    group.fill(25, 11, 25, 55, 14, 55, Block.AIR);
    const world = worldOf(group);
    expect(sky(world, 40, 11, 40)).toBe(0);
    let best = Infinity;
    for (let round = 0; round < 10; round++) {
      const start = performance.now();
      world.setBlock(40, 15, 40, Block.AIR);
      best = Math.min(best, performance.now() - start);
      expect(sky(world, 40, 11, 40)).toBe(15);
      expect(sky(world, 30, 11, 40)).toBe(5);
      if (round === 0) expectCorrect(world);
      world.setBlock(40, 15, 40, Block.STONE);
      expect(sky(world, 30, 11, 40)).toBe(0);
    }
    console.log(`light update: ${best.toFixed(3)} ms to open the roof of the hall`);
    expectFasterThan(best, 5, 'light.hall');
  });
});
