import { describe, expect, it } from 'vitest';
import { BLOCK_NEEDS_SUPPORT, Block } from './blocks';
import { blockIndex, createChunk, toChunkCoord, toLocalCoord } from './chunk';
import { TREE_CANOPY_RADIUS, hasLeaf } from './generation/trees';
import { decayedLeaves, isEditedCell } from './leafDecay';
import { World } from './World';
import { fell, orphans } from '../testing/leafWorlds';

/** A flat world of stone up to y = 10; `plant` builds a tree from the generator's own shape. */
function flatWorld(): World {
  const world = new World(1);
  for (let cz = -1; cz <= 1; cz++) {
    for (let cx = -1; cx <= 1; cx++) {
      const chunk = createChunk(cx, cz);
      for (let y = 0; y <= 10; y++) {
        for (let i = 0; i < 256; i++) chunk.blocks[y * 256 + i] = Block.STONE;
      }
      world.addChunk(chunk);
    }
  }
  return world;
}

/** Writes blocks straight into chunk data, so the cells are generated, never edits. */
function raw(world: World, x: number, y: number, z: number, id: number): void {
  const chunk = world.getChunk(toChunkCoord(x), toChunkCoord(z));
  if (!chunk) throw new Error('no chunk');
  chunk.blocks[blockIndex(toLocalCoord(x), y, toLocalCoord(z))] = id;
}

function plant(world: World, ox: number, oz: number, trunk: number): number[] {
  const top = 10 + trunk;
  for (let dy = -2; dy <= 1; dy++) {
    for (let dz = -TREE_CANOPY_RADIUS; dz <= TREE_CANOPY_RADIUS; dz++) {
      for (let dx = -TREE_CANOPY_RADIUS; dx <= TREE_CANOPY_RADIUS; dx++) {
        if (hasLeaf(1, ox, oz, dx, dy, dz)) raw(world, ox + dx, top + dy, oz + dz, Block.LEAVES);
      }
    }
  }
  const logs: number[] = [];
  for (let y = 11; y <= top; y++) {
    raw(world, ox, y, oz, Block.LOG);
    logs.push(y);
  }
  return logs;
}

function countLeaves(world: World): number {
  let n = 0;
  for (let y = 11; y < 30; y++) {
    for (let z = -8; z <= 8; z++) {
      for (let x = -8; x <= 12; x++) if (world.getBlock(x, y, z) === Block.LEAVES) n++;
    }
  }
  return n;
}

describe('overlapping canopies (AC1.2)', () => {
  it('fells one tree and keeps what the other still holds', () => {
    const world = flatWorld();
    const a = plant(world, 0, 0, 5);
    plant(world, 4, 0, 5);
    const before = countLeaves(world);
    for (const y of [...a].reverse()) fell(world, 0, y, 0);
    const removed = before - countLeaves(world);
    // Pinned: the shared columns x = 2 stay, the rest of tree A's canopy goes.
    expect(removed).toBe(FIXTURE_REMOVED);
    expect(orphans(world, -8, 12, -8, 8)).toEqual([]);
    // Tree B is untouched: the same fixture without A has the same leaves.
    const alone = flatWorld();
    plant(alone, 4, 0, 5);
    expect(countLeaves(world)).toBeGreaterThanOrEqual(countLeaves(alone));
  });
});

const FIXTURE_REMOVED = 57;

describe('what never decays (AC1.3)', () => {
  it('keeps a placed leaf, a protected cell, a story cell and a leaf with a torch', () => {
    const world = flatWorld();
    const logs = plant(world, 0, 0, 5);
    const top = logs[logs.length - 1];
    // A placed leaf (an edit) beside the trunk, a leaf with a torch on it, a kept cell.
    world.setBlock(1, top - 1, 0, Block.LEAVES);
    raw(world, 2, top, 1, Block.TORCH);
    expect(BLOCK_NEEDS_SUPPORT[Block.TORCH]).toBe(1);
    const kept = new Set([`${-1},${top},${0}`]);
    const keep = (x: number, y: number, z: number): boolean =>
      isEditedCell(world.edits, x, y, z) || kept.has(`${x},${y},${z}`);
    for (const y of [...logs].reverse().slice(0, -1)) {
      const decayed = decayedLeaves(world, 0, y, 0, keep);
      world.setBlock(0, y, 0, Block.AIR);
      for (let i = 0; i < decayed.length; i += 3)
        world.setBlock(decayed[i], decayed[i + 1], decayed[i + 2], Block.AIR);
    }
    const last = decayedLeaves(world, 0, logs[0], 0, keep);
    world.setBlock(0, logs[0], 0, Block.AIR);
    for (let i = 0; i < last.length; i += 3)
      world.setBlock(last[i], last[i + 1], last[i + 2], Block.AIR);
    expect(world.getBlock(1, top - 1, 0)).toBe(Block.LEAVES);
    expect(world.getBlock(-1, top, 0)).toBe(Block.LEAVES);
    expect(world.getBlock(2, top - 1, 1)).toBe(Block.LEAVES);
    expect(world.getBlock(2, top, 1)).toBe(Block.TORCH);
    // Everything else of that tree is gone.
    expect(countLeaves(world)).toBe(3);
  });

  it('orders the cells by y, then z, then x', () => {
    const world = flatWorld();
    const logs = plant(world, 0, 0, 5);
    const decayed = decayedLeaves(world, 0, logs[logs.length - 1], 0, () => false);
    const cells: number[][] = [];
    for (let i = 0; i < decayed.length; i += 3) cells.push(decayed.slice(i, i + 3));
    const sorted = [...cells].sort((p, q) => p[1] - q[1] || p[2] - q[2] || p[0] - q[0]);
    expect(cells).toEqual(sorted);
  });
});
