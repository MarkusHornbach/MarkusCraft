// Work counters of the mesher (Test 1b AC2.1): layers scanned, faces emitted and light samples
// per face for seed 1337, and the ratio of meshing with light against meshing without it.
import { describe, expect, it } from 'vitest';
import { World } from '../World';
import { type ChunkMeshData, meshChunk, meshStats, resetMeshStats } from './mesher';

function meshOf(world: World, cx: number, cz: number, withLight: boolean): ChunkMeshData {
  const center = world.getChunk(cx, cz);
  if (!center) throw new Error('chunk missing');
  const blocks = (dx: number, dz: number) => world.getChunk(cx + dx, cz + dz)?.blocks ?? null;
  if (!withLight) return meshChunk(center.blocks, blocks);
  return meshChunk(
    center.blocks,
    blocks,
    (dx, dz) => world.getChunk(cx + dx, cz + dz)?.light ?? null,
  );
}

function faces(data: ChunkMeshData): number {
  return (
    (data.opaque.indices.length + data.cutout.indices.length + data.translucent.indices.length) / 6
  );
}

describe('mesher work counters (seed 1337)', () => {
  const world = new World(1337);
  for (let cz = -3; cz <= 4; cz++) for (let cx = -3; cx <= 4; cx++) world.generate(cx, cz);
  for (let cz = -2; cz <= 3; cz++) for (let cx = -2; cx <= 3; cx++) world.light(cx, cz);

  const measure = (withLight: boolean) => {
    resetMeshStats();
    let total = 0;
    for (let cz = -1; cz <= 2; cz++) {
      for (let cx = -1; cx <= 2; cx++) total += faces(meshOf(world, cx, cz, withLight));
    }
    return { chunks: meshStats.chunks, layers: meshStats.layers, faces: total };
  };

  it('meshes 16 chunks and pins layers and faces (Phase 4 AC3.4, Phase 1 AC6.7)', () => {
    const lit = measure(true);
    expect(lit).toEqual({ chunks: 16, layers: 1247, faces: 33662 });
  });

  it('light changes colours, not the work: the same layers and faces with and without', () => {
    const lit = measure(true);
    const plain = measure(false);
    expect(lit.layers).toBe(plain.layers);
    expect(lit.faces).toBe(plain.faces);
  });
});
