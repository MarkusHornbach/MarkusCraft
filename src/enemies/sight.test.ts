// Line of sight (Phase 9D1 AC2.1): solid blocks and leaves stop it, water and air do not.
import { describe, expect, it } from 'vitest';
import type { CreatureWorld } from '../creatures/creaturePhysics';
import { canSee } from './sight';

function worldWith(solid: Set<string>): CreatureWorld {
  return {
    isSolidAt: (x, y, z) => solid.has(`${x},${y},${z}`),
    isWaterAt: () => false,
    isLoaded: () => true,
  };
}

describe('canSee (Phase 9D1 AC2.1)', () => {
  it('sees through air, not through a solid cell on the line', () => {
    expect(canSee(worldWith(new Set()), 0.5, 1.5, 0.5, 8.5, 2.5, 3.5)).toBe(true);
    expect(canSee(worldWith(new Set(['4,1,0'])), 0.5, 1.5, 0.5, 8.5, 1.5, 0.5)).toBe(false);
    // A block beside the line does not stop it.
    expect(canSee(worldWith(new Set(['4,1,2'])), 0.5, 1.5, 0.5, 8.5, 1.5, 0.5)).toBe(true);
  });

  it('works in every direction, along axes and diagonals', () => {
    const empty = worldWith(new Set());
    for (const [x, y, z] of [
      [-6.2, 1.1, 0.5],
      [0.5, 1.5, -7.7],
      [-5.5, -2.5, -5.5],
      [0.5, 6.5, 0.5],
      [0.5, 1.5, 0.5],
    ]) {
      expect(canSee(empty, 0.5, 1.5, 0.5, x, y, z)).toBe(true);
    }
    const block = worldWith(new Set(['-3,1,-3']));
    expect(canSee(block, 0.5, 1.5, 0.5, -5.5, 1.5, -5.5)).toBe(false);
  });

  it('gives up beyond its cell limit', () => {
    expect(canSee(worldWith(new Set()), 0.5, 1.5, 0.5, 60.5, 1.5, 0.5)).toBe(false);
  });
});
