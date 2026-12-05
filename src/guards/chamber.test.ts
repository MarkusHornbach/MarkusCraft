// The chamber helpers (Phase 9 part E1): the stair cell is covered in `guardCamps.test.ts`;
// here `chamberEdits`, which levels a chamber for the bench's guard test camps.
import { describe, expect, it } from 'vitest';
import { BLOCK_SOLID, Block } from '../world/blocks';
import { CHAMBER_HEIGHT, chamberEdits, inChamber } from './chamber';

describe('chamberEdits (Phase 9E1 AC8.3)', () => {
  it('clears the 7 × 7 × 3 box and fills under it down to solid ground; a level one needs none', () => {
    const site = { shaftX: 10, shaftZ: -4, floorY: 60 };
    // A slope: ground height 57 + (x - 7) along x.
    const blocks = new Map<string, number>();
    const ground = (x: number) => 57 + (x - 7);
    const get = (x: number, y: number, z: number) =>
      blocks.get(`${x},${y},${z}`) ?? (y < ground(x) ? Block.STONE : Block.AIR);
    const edits = chamberEdits(get, site);
    expect(edits.length).toBeGreaterThan(0);
    for (const e of edits) blocks.set(`${e.x},${e.y},${e.z}`, e.id);
    for (let dz = -3; dz <= 3; dz++) {
      for (let dx = -3; dx <= 3; dx++) {
        const x = site.shaftX + dx;
        const z = site.shaftZ + dz;
        expect(BLOCK_SOLID[get(x, site.floorY - 1, z)], `${x},${z}`).toBe(1);
        for (let y = site.floorY; y < site.floorY + CHAMBER_HEIGHT; y++) {
          expect(get(x, y, z)).toBe(Block.AIR);
          expect(inChamber(site, x, y, z)).toBe(true);
        }
      }
    }
    expect(chamberEdits(get, site)).toEqual([]);
  });
});
