// respawnStand: the fixed order, every blocked case, null when none is free (Camp 1b AC2.5).
import { describe, expect, it } from 'vitest';
import { Block } from '../world/blocks';
import { respawnStand, travelStand } from './respawn';

/** Stone below y 10, a campfire at (0, 10, 0); `blocked` cells hold the given block. */
function reader(extra: Record<string, number> = {}) {
  const cells = new Map<string, number>([['0,10,0', Block.CAMPFIRE], ...Object.entries(extra)]);
  return {
    getBlock: (x: number, y: number, z: number): number =>
      cells.get(`${x},${y},${z}`) ?? (y < 10 ? Block.STONE : Block.AIR),
  };
}
const CELL = [0, 10, 0] as const;

describe('respawnStand (AC2.5)', () => {
  it('takes the north side first', () => {
    expect(respawnStand(CELL, reader())).toEqual({ x: 0.5, y: 10, z: -0.5 });
  });

  it('goes on E, S, W when the sides are blocked, each for its own reason', () => {
    // North: a solid block in the feet cell.
    const r1 = reader({ '0,10,-1': Block.STONE });
    expect(respawnStand(CELL, r1)).toEqual({ x: 1.5, y: 10, z: 0.5 });
    // East: solid in the head cell.
    const r2 = reader({ '0,10,-1': Block.STONE, '1,11,0': Block.STONE });
    expect(respawnStand(CELL, r2)).toEqual({ x: 0.5, y: 10, z: 1.5 });
    // South: water in the feet cell.
    const r3 = reader({ '0,10,-1': Block.STONE, '1,11,0': Block.STONE, '0,10,1': Block.WATER });
    expect(respawnStand(CELL, r3)).toEqual({ x: -0.5, y: 10, z: 0.5 });
  });

  it('needs a solid cube below', () => {
    const r = reader({ '0,9,-1': Block.AIR });
    expect(respawnStand(CELL, r)).toEqual({ x: 1.5, y: 10, z: 0.5 });
  });

  it('takes the corners after the sides, then the campfire cell itself', () => {
    const sides = { '0,10,-1': 1, '1,10,0': 1, '0,10,1': 1, '-1,10,0': 1 } as const;
    expect(respawnStand(CELL, reader({ ...sides }))).toEqual({ x: 1.5, y: 10, z: -0.5 });
    const corners = { ...sides, '1,10,-1': 1, '1,10,1': 1, '-1,10,1': 1, '-1,10,-1': 1 };
    expect(respawnStand(CELL, reader(corners))).toEqual({ x: 0.5, y: 10, z: 0.5 });
  });

  it('is null when none is free', () => {
    const all: Record<string, number> = {};
    for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) all[`${x},9,${z}`] = Block.AIR;
    expect(respawnStand(CELL, reader(all))).toBeNull();
    // Head blocked above the campfire's own cell as well.
    const capped = { ...all };
    expect(respawnStand([0, 10, 0], reader({ ...capped, '0,11,0': Block.STONE }))).toBeNull();
  });
});

describe('travelStand (Story 3 A3)', () => {
  const S = Block.STONE;
  /** Both cells of a wall north, east, south and west of the fire, but for the sides named. */
  const walls = (open: string[] = []): Record<string, number> =>
    Object.fromEntries(
      ['0,-1', '1,0', '0,1', '-1,0']
        .filter((side) => !open.includes(side))
        .flatMap((side) => [10, 11].map((y) => [side.replace(',', `,${y},`), S])),
    );

  it('is where one wakes, as long as a side is free', () => {
    for (const blocked of [{}, { '0,10,-1': S }, walls(['-1,0'])])
      expect(travelStand(CELL, reader(blocked))).toEqual(respawnStand(CELL, reader(blocked)));
  });

  it('never ends round the corner of two walls, nor in the fire', () => {
    expect(respawnStand(CELL, reader(walls()))).not.toBeNull();
    expect(travelStand(CELL, reader(walls()))).toBeNull();
  });

  it('takes a corner one can walk to: past a hole beside the fire', () => {
    const hole = { ...walls(['1,0']), '1,9,0': Block.AIR };
    expect(travelStand(CELL, reader(hole))).toEqual({ x: 1.5, y: 10, z: -0.5 });
  });
});
