// Loading speed: the 81 chunks of render distance 4 in under 3 s (AC12.2); `npm run test:perf`.
import { describe, expect, it } from 'vitest';
import { expectFasterThan } from '../testing/timing';
import { ChunkManager } from './ChunkManager';
import { World } from './World';

describe('ChunkManager performance (AC12.2)', () => {
  it('generates and meshes the 81 chunks of render distance 4 in under 3 s', () => {
    const world = new World(1337);
    const manager = new ChunkManager(world, { onMesh() {}, onUnload() {} }, 4);
    manager.setCenter(0, 0);
    const start = performance.now();
    while (manager.pending > 0) manager.update(() => performance.now(), 1000);
    const elapsed = performance.now() - start;
    expect(manager.loaded).toBe(81);
    expectFasterThan(elapsed, 3000, 'chunks.load81');
  });
});
