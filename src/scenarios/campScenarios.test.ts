// Camp 1a AC1.10, AC1.11, AC1.12: what the scenarios `leaf-decay` and `campfire` promise, in Node.
import { describe, expect, it } from 'vitest';
import { Item } from '../items/items';
import { Block } from '../world/blocks';
import { decayedLeaves, isEditedCell } from '../world/leafDecay';
import { resolveScenario, scenarioBlocks } from './resolve';
import { scenarioById } from './registry';

function scenario(id: string) {
  const s = scenarioById(id);
  if (!s) throw new Error(id);
  const resolved = resolveScenario(s);
  return { s, resolved, blocks: scenarioBlocks(s, resolved) };
}

describe('the leaf-decay scenario', () => {
  it('stands before a generated tree; felling it leaves the hedge and the second canopy', () => {
    const { resolved, blocks } = scenario('leaf-decay');
    expect(resolved.record.slots[0]).toEqual({ item: Item.STONE_AXE, count: 1 });
    // The trunk the player looks at, found from the stand cell: the nearest log column ahead.
    const sx = Math.floor(resolved.pose.x);
    const sz = Math.floor(resolved.pose.z);
    const sy = resolved.stand.y;
    const trunk = [sx - 1, sx - 2, sx - 3].find((x) => blocks.get(x, sy + 1, sz) === Block.LOG);
    expect(trunk).toBeDefined();
    const x = trunk as number;
    const logs: number[] = [];
    for (let y = 0; y < 128; y++) if (blocks.get(x, y, sz) === Block.LOG) logs.push(y);
    expect(logs.length).toBeGreaterThanOrEqual(4);
    // The hedge: placed leaves (edits) within two of the trunk.
    const hedge = [0, 1].map((dy) => [x - 2, logs[0] + dy, sz] as const);
    for (const [hx, hy, hz] of hedge) {
      expect(blocks.get(hx, hy, hz)).toBe(Block.LEAVES);
      expect(isEditedCell(resolved.edits, hx, hy, hz)).toBe(true);
    }
    const leavesAround = (): number => {
      let n = 0;
      for (let y = logs[0] - 2; y <= logs[logs.length - 1] + 2; y++) {
        for (let z = sz - 6; z <= sz + 6; z++) {
          for (let xx = x - 6; xx <= x + 6; xx++) if (blocks.get(xx, y, z) === Block.LEAVES) n++;
        }
      }
      return n;
    };
    const before = leavesAround();
    let removed = 0;
    // Bottom-up, as a player breaks a trunk from the ground.
    for (const y of logs) {
      const cells = decayedLeaves(
        { getBlock: (a, b, c) => blocks.get(a, b, c) },
        x,
        y,
        sz,
        (kx, ky, kz) => isEditedCell(resolved.edits, kx, ky, kz),
      );
      blocks.set(x, y, sz, Block.AIR);
      for (let i = 0; i < cells.length; i += 3) blocks.set(cells[i], cells[i + 1], cells[i + 2], 0);
      removed += cells.length / 3;
    }
    // A canopy went, but not all of what stands near: the second tree and the hedge hold theirs.
    expect(removed).toBeGreaterThan(15);
    expect(leavesAround()).toBe(before - removed);
    expect(leavesAround()).toBeGreaterThan(10);
    for (const [hx, hy, hz] of hedge) expect(blocks.get(hx, hy, hz)).toBe(Block.LEAVES);
  });
});

describe('the campfire scenario', () => {
  it('starts at night with the ingredients, four campfires and the recipe open', () => {
    const { resolved } = scenario('campfire');
    expect(resolved.time).toBe(0.7);
    const items = resolved.record.slots.filter((s) => s !== null);
    expect(items).toEqual([
      { item: Block.LOG, count: 3 },
      { item: Block.STONE, count: 3 },
      { item: Item.COAL, count: 1 },
      { item: Block.CAMPFIRE, count: 4 },
    ]);
    expect(resolved.progress.done).toContain(11);
  });
});
