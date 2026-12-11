// Work counters of the light code (Test 1b AC2.1): what `lightSpeed` and `caveLight` stood
// for, as exact values for seed 1337 and ratios. They do not depend on the machine's speed.
import { describe, expect, it } from 'vitest';
import { caveGroup } from '../../testing/lightScenes';
import { World } from '../World';
import { generateChunk } from '../generation/terrain';
import { CLASSIC_GEN } from '../generation/worldOptions';
import { lightChunk } from './lightChunk';
import { lightStats, resetLightStats } from './lightStats';

const SEED = 1337;
const terrain = new Map<string, Uint8Array>();
function terrainChunk(cx: number, cz: number): Uint8Array {
  const key = `${cx},${cz}`;
  let blocks = terrain.get(key);
  if (!blocks) {
    blocks = generateChunk(SEED, cx, cz, CLASSIC_GEN);
    terrain.set(key, blocks);
  }
  return blocks;
}

describe('light work counters (seed 1337)', () => {
  it('lights 16 terrain chunks with a pinned number of queue entries (Phase 4 AC1.7)', () => {
    resetLightStats();
    for (let cz = 0; cz < 4; cz++) {
      for (let cx = 0; cx < 4; cx++) {
        lightChunk((dx, dz) => terrainChunk(cx + dx, cz + dz));
      }
    }
    expect(lightStats.chunks).toBe(16);
    expect(lightStats.chunkQueued).toBe(127215);
  });

  it('a chunk full of caves queues at most four times a terrain chunk (Phase 4 AC1.7)', () => {
    const caves = caveGroup(SEED, 1, 1);
    expect(caves.carvedShare).toBeGreaterThan(0.25);
    resetLightStats();
    lightChunk((dx, dz) => caves.at(dx + 1, dz + 1));
    const cave = lightStats.chunkQueued;
    resetLightStats();
    lightChunk((dx, dz) => terrainChunk(1 + dx, 1 + dz));
    const plain = lightStats.chunkQueued;
    expect([cave, plain]).toEqual([22281, 8496]);
    expect(cave).toBeLessThanOrEqual(plain * 4);
  });

  it('generator 3 chunks queue at most 1.5 × generator 2 chunks (Phase 8B2a AC2.3)', () => {
    const OPTIONS = { terrain: 'balanced', trees: 'few' } as const;
    const queued = (version: 2 | 3): number => {
      let total = 0;
      for (const seed of [1, 42, 1337, 2024]) {
        const world = new World(seed, { version, options: OPTIONS });
        for (let cz = -3; cz <= 4; cz++) for (let cx = -3; cx <= 4; cx++) world.generate(cx, cz);
        resetLightStats();
        for (let cz = -1; cz <= 2; cz++) for (let cx = -1; cx <= 2; cx++) world.light(cx, cz);
        total += lightStats.chunkQueued;
      }
      return total;
    };
    const two = queued(2);
    const three = queued(3);
    expect([two, three]).toEqual([278952, 331824]);
    expect(three).toBeLessThanOrEqual(two * 1.5);
  });
});
