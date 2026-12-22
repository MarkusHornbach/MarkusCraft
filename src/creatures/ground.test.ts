// Trial 1b: the cell rules of a closed ground (AC2.1): no step out of it, standing cells in it.
import { describe, expect, it } from 'vitest';
import { flatSim } from '../testing/creatureWorlds';
import { Block } from '../world/blocks';
import { NO_ENTRY } from './creaturePhysics';
import {
  type CreatureGround,
  canEnterGround,
  feetInGround,
  inGround,
  standingInGround,
  standingNear,
} from './ground';

const G = 40;
/** An L: two boxes that share a corner column. */
const L: CreatureGround = [
  { from: [0, G, 0], to: [5, G + 2, 2] },
  { from: [0, G, 0], to: [2, G + 2, 5] },
];

describe('a closed ground (Trial 1b)', () => {
  it('holds the cells of its boxes and feet that rest on their floor', () => {
    expect(inGround(L, 5, G, 2)).toBe(true);
    expect(inGround(L, 5, G, 3)).toBe(false);
    expect(inGround(L, 0, G - 1, 0)).toBe(false);
    expect(feetInGround(L, { x: 5.99, y: G - 1e-9, z: 0 })).toBe(true);
    expect(feetInGround(L, { x: 6, y: G, z: 0 })).toBe(false);
  });

  it('a creature steps within it, never out of it, and freely without one', () => {
    const { view } = flatSim(G, 1);
    expect(canEnterGround(L, view, 4, G, 2, 5, 2, 1)).toBe(G);
    expect(canEnterGround(L, view, 5, G, 2, 6, 2, 1)).toBe(NO_ENTRY);
    expect(canEnterGround(L, view, 4, G, 2, 4, 3, 1)).toBe(NO_ENTRY);
    expect(canEnterGround(null, view, 5, G, 2, 6, 2, 1)).toBe(G);
  });

  it('a camp at its own height finds its floor under a roof', () => {
    const { world, view } = flatSim(G, 1);
    world.setBlock(1, G + 4, 1, Block.STONE);
    const high: CreatureGround = [{ from: [0, G - 1, 0], to: [5, G + 9, 5] }];
    expect(standingInGround(high, view, 1, 1, G + 8, G - 2, 1)).toBe(G + 5);
    expect(standingNear(high, view, 1, 1, G, 8, 2, 1)).toBe(G);
    expect(standingNear(null, view, 1, 1, G + 1, 8, 2, 1)).toBe(G);
    expect(standingNear(L, view, 7, 1, G, 8, 2, 1)).toBe(NO_ENTRY);
  });
});
