// Story 3, second half, B6a: the stair from the Bar Room to the Tor's crown (AC6a.6): lit, one gets up and out from every step, no deep fall, shut on both ends before the choice.
import { describe, expect, it } from 'vitest';
import { isStanding, walkTo } from '../../../bot/walk';
import { FALL_FREE_BLOCKS } from '../../../game/config';
import { builtHall } from '../../../testing/hallSite';
import type { Cell } from '../../../testing/landSite';
import { Block, isSolid } from '../../../world/blocks';
import { RESERVED } from '../reserved';
import { crownPlacements } from './crown';

const s = builtHall();
const { world } = s;
const cellsIn = (name: string): Cell[] => {
  const { from: a, to: b } = s.marker(name);
  const out: Cell[] = [];
  for (let y = a[1]; y <= b[1]; y++)
    for (let z = a[2]; z <= b[2]; z++) for (let x = a[0]; x <= b[0]; x++) out.push([x, y, z]);
  return out;
};
const from = (name: string): Cell => s.marker(name).from;
const at = ([x, y, z]: Cell) => ({ x, y, z });
const read = { block: (x: number, y: number, z: number) => world.getBlock(x, y, z) };
const STONES = ['bar-room.crown-door', 'crown-stair.door'];
const shut = (block: number): void => {
  for (const c of STONES.flatMap(cellsIn)) world.setBlock(...c, block);
};
const LAND = { minX: 300, maxX: 332, minZ: -70, maxZ: -34, maxDrop: 1 };
const IN_ROOM = from('bar-room.fire');
const START: Cell = [IN_ROOM[0], IN_ROOM[1], IN_ROOM[2] + 2];
const same =
  (c: Cell) =>
  (x: number, y: number, z: number): boolean =>
    x === c[0] && y === c[1] && z === c[2];
const OUT = from('tor-crown.before-door');
const INSIDE = ['crown-way.lane', 'crown-foot.mouth', 'crown-foot.shaft', 'crown-stair.shaft'];
/** Every cell of the stair one can stand in. */
const steps = INSIDE.flatMap(cellsIn).filter((c) => isStanding(read, ...c));

describe('the stair to the crown (AC6a.6)', () => {
  it('lies in the ground kept for it', () => {
    const boxes = [...RESERVED['under-tor'], ...RESERVED['tor-crown']];
    for (const { id } of crownPlacements()) {
      const all = s.layout.placed.find((p) => p.id === id) ?? expect.fail(id);
      const { from: a, to: b } = all.box;
      for (let x = a[0]; x <= b[0]; x++)
        for (let y = a[1]; y <= b[1]; y++)
          for (let z = a[2]; z <= b[2]; z++)
            expect(
              boxes.some((k) => [x, y, z].every((v, i) => v >= k.from[i] && v <= k.to[i])),
              `${id} ${x},${y},${z}`,
            ).toBe(true);
    }
  });

  it('before the choice one stone at each end shuts it, and nobody walks in or out', () => {
    for (const name of STONES)
      for (const c of cellsIn(name)) expect(world.getBlock(...c)).toBe(Block.WARDSTONE);
    expect(walkTo(read, at(START), same(from('crown-foot.foot')), LAND)).toBeNull();
    expect(walkTo(read, at(OUT), same(from('crown-stair.landing')), LAND)).toBeNull();
  });

  it('opened one walks up, one block at a time, and down again; from every step both ways out are free', () => {
    shut(Block.AIR);
    expect(walkTo(read, at(START), same(OUT), LAND)).not.toBeNull();
    expect(walkTo(read, at(OUT), same(START), LAND)).not.toBeNull();
    expect(steps.length).toBeGreaterThan(80);
    for (const c of steps) {
      expect(walkTo(read, at(c), same(OUT), LAND), `up from ${String(c)}`).not.toBeNull();
      expect(walkTo(read, at(c), same(START), LAND), `down from ${String(c)}`).not.toBeNull();
    }
    shut(Block.WARDSTONE);
    expect(world.verifyLight()).toBe(0);
  });

  it('nobody falls deeper than a fall that hurts not', () => {
    expect(FALL_FREE_BLOCKS).toBeLessThanOrEqual(4);
    const deep: string[] = [];
    for (const [x, y, z] of steps)
      // Running and jumping one gets over the cells round a step, corners too.
      for (let dx = -2; dx <= 2; dx++)
        for (let dz = -2; dz <= 2; dz++) {
          let free = true;
          for (let k = 1; k <= 2 && free; k++) {
            const [ax, az] = [x + Math.round((dx * k) / 2), z + Math.round((dz * k) / 2)];
            free =
              !isSolid(world.getBlock(ax, y + 1, az)) && !isSolid(world.getBlock(ax, y + 2, az));
          }
          if (!free) continue;
          // From a jump's height down to what holds one there.
          let down = -1;
          while (!isSolid(world.getBlock(x + dx, y - 1 - down, z + dz))) down++;
          if (down > 4) deep.push(`${x},${y},${z} to ${dx},${dz}: ${down}`);
        }
    expect(deep).toEqual([]);
  });

  it('from the crown one walks down to Merrin’s camp and over the land, never deeper than four', () => {
    const top = cellsIn('tor-crown.ground').filter((c) => isStanding(read, ...c));
    expect(top.length).toBeGreaterThan(15);
    const camp = same(from('tor-top.firm'));
    for (const c of top) expect(walkTo(read, at(c), camp, { ...LAND, maxDrop: 4 })).not.toBeNull();
    const deep: string[] = [];
    for (const [x, y, z] of top)
      for (const [dx, dz] of [
        ...([
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const),
        ...([
          [2, 0],
          [-2, 0],
          [0, 2],
          [0, -2],
        ] as const),
        ...([
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ] as const),
      ]) {
        let down = -1;
        while (!isSolid(world.getBlock(x + dx, y - 1 - down, z + dz))) down++;
        if (down > 4) deep.push(`${x},${z} to ${dx},${dz}: ${down}`);
      }
    expect(deep).toEqual([]);
  });

  it('is lit from foot to head', () => {
    const light = (c: Cell): number => (world.getLight(...c) ?? 0) & 15;
    const dim = steps.filter((c) => light(c) < 7).map((c) => `${String(c)}: ${light(c)}`);
    expect(dim).toEqual([]);
  });

  it('no stair is seen from outside: the shaft has no hole', () => {
    const seen = new Set<string>();
    const queue: Cell[] = [from('crown-foot.foot')];
    const { from: a, to: b } = {
      from: [315, 44, -52],
      to: [330, 101, -38],
    };
    while (queue.length > 0) {
      const c = queue.pop() ?? expect.fail();
      if (seen.has(String(c)) || isSolid(world.getBlock(...c))) continue;
      seen.add(String(c));
      expect(
        c.every((v, i) => v >= a[i] && v <= b[i]) &&
          INSIDE.some((n) => {
            const m = s.marker(n);
            return c.every((v, i) => v >= m.from[i] - 1 && v <= m.to[i] + 1);
          }),
        String(c),
      ).toBe(true);
      for (const [dx, dy, dz] of [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1],
      ])
        queue.push([c[0] + dx, c[1] + dy, c[2] + dz]);
    }
    expect(seen.size).toBeGreaterThan(300);
  });

  it('the ground before its door is level, firm and under the sky; Merrin’s camp is as it was', () => {
    for (const [x, y, z] of cellsIn('tor-crown.ground')) {
      if (y !== OUT[1]) continue;
      expect(isSolid(world.getBlock(x, y - 1, z)), `${x},${z}`).toBe(true);
      const sky = ((world.getLight(x, y + 1, z) ?? 0) >> 4) & 15;
      expect(sky, `${x},${z}`).toBe(15);
    }
    expect(isStanding(read, ...from('tor-top.firm'))).toBe(true);
  });
});
