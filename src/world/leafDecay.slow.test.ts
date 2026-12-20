import { describe, expect, it } from 'vitest';
import { fell, litWorld, orphans, trees } from '../testing/leafWorlds';
import { mulberry32, randInt } from '../util/rng';
import { Block } from './blocks';
import type { WorldGen } from './generation/worldOptions';

const OPTIONS = { terrain: 'balanced', trees: 'many' } as const;
const GENS: WorldGen[] = [
  { version: 2, options: OPTIONS },
  { version: 3, options: OPTIONS },
  { version: 4, options: OPTIONS },
];
const SEEDS = [1, 1337, 4242];

describe('leaf decay on generated worlds (AC1.1)', () => {
  for (const gen of GENS) {
    for (const seed of SEEDS) {
      it(`leaves no orphan: generator ${gen.version}, seed ${seed}`, () => {
        for (const order of ['top-down', 'bottom-up', 'random'] as const) {
          const world = litWorld(seed, gen);
          const found = trees(world).slice(0, 20);
          expect(found.length).toBeGreaterThan(5);
          // Placed leaves (edits) stand beside some of the trees and must survive.
          const rng = mulberry32(seed);
          const placed: [number, number, number][] = [];
          for (const tree of found.slice(0, 5)) {
            const [x, y, z] = tree[tree.length - 1];
            const px = x + 3 + randInt(rng, 2);
            if (world.getBlock(px, y + 1, z) === Block.AIR) {
              world.setBlock(px, y + 1, z, Block.LEAVES);
              placed.push([px, y + 1, z]);
            }
          }
          const logs = found.flat();
          if (order === 'top-down') logs.sort((a, b) => b[1] - a[1]);
          else if (order === 'bottom-up') logs.sort((a, b) => a[1] - b[1]);
          else {
            for (let i = logs.length - 1; i > 0; i--) {
              const j = randInt(rng, i + 1);
              [logs[i], logs[j]] = [logs[j], logs[i]];
            }
          }
          for (const [x, y, z] of logs) fell(world, x, y, z);
          expect(orphans(world, -24, 40, -24, 40)).toEqual([]);
          for (const [x, y, z] of placed) expect(world.getBlock(x, y, z)).toBe(Block.LEAVES);
          expect(world.verifyLight()).toBe(0);
        }
      });
    }
  }
});
