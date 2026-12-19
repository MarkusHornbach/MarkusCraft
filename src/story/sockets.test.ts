// Guide 1b AC6.1: the socket rules on small hand-made worlds (a walled-in and a leaf-covered socket).
import { describe, expect, it } from 'vitest';
import { Block } from '../world/blocks';
import { type BlockReader, checkSocket, reachableFaces } from './sockets';

/** A flat world: stone up to y = 0, air above, plus the given cells. */
function world(cells: Record<string, number> = {}): BlockReader {
  return (x, y, z) => cells[`${x},${y},${z}`] ?? (y <= 0 ? Block.STONE : Block.AIR);
}

const ring = (c: [number, number, number], block: number): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const [dx, dy, dz] of [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ]) {
    out[`${c[0] + dx},${c[1] + dy},${c[2] + dz}`] = block;
  }
  return out;
};

describe('checkSocket (Guide 1b AC6.1)', () => {
  it('accepts a cell in front of a wall and one on the ground', () => {
    const wall = world({ '5,1,0': Block.STONE_BRICKS, '5,2,0': Block.STONE_BRICKS });
    expect(checkSocket(wall, [4, 1, 0], 'wall').problems).toEqual([]);
    expect(reachableFaces(wall, [4, 1, 0])).toBeGreaterThan(0);
    expect(checkSocket(world(), [3, 1, 3], 'ground').problems).toEqual([]);
  });

  it('refuses a cell that is not free and one with nothing to place against', () => {
    const solid = world({ '2,1,2': Block.STONE });
    expect(checkSocket(solid, [2, 1, 2], 'cell').problems.join()).toContain('not free');
    expect(checkSocket(world(), [0, 20, 0], 'floating').problems.join()).toContain(
      'nothing to place against',
    );
  });

  it('refuses a walled-in socket and names the blocking cells', () => {
    const walled = world({ ...ring([4, 1, 0], Block.STONE_BRICKS), '4,0,0': Block.STONE });
    const report = checkSocket(walled, [4, 1, 0], 'cell');
    expect(report.faces).toBe(0);
    expect(report.problems[0]).toContain('cannot be reached');
    expect(report.problems[0]).toContain('stone_bricks at (5, 1, 0)');
  });

  it('refuses a socket covered by leaves outside a wall, and sees it again once they are gone', () => {
    const wall = { '5,1,0': Block.STONE_BRICKS, '5,0,0': Block.STONE_BRICKS };
    const covered = world({
      ...wall,
      '3,1,0': Block.LEAVES,
      '4,2,0': Block.LEAVES,
      '4,1,1': Block.LEAVES,
      '4,1,-1': Block.LEAVES,
    });
    const report = checkSocket(covered, [4, 1, 0], 'cell');
    expect(report.problems[0]).toContain('leaves at (3, 1, 0)');
    expect(checkSocket(world(wall), [4, 1, 0], 'cell').problems).toEqual([]);
  });

  it('lets a player hang past the edge to start a bridge over a gap', () => {
    // Stone shelf x ≤ 0; a one-cell-wide gap cell (1, 0, 0) is the socket, shelf top at y = 0.
    const gap = (x: number, y: number): number => (x <= 0 && y <= 0 ? Block.STONE : Block.AIR);
    expect(checkSocket(gap, [1, 0, 0], 'bridge').problems).toEqual([]);
  });
});
