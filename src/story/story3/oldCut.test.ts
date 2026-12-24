// Story 3 H9: the Old Cut (its crane, ways out, the buried lamps) and the Thorn Heart as they stand on the land.
import { describe, expect, it } from 'vitest';
import { FALL_FREE_BLOCKS, PLAYER_EYE_HEIGHT } from '../../game/config';
import { Item } from '../../items/items';
import { type Cell, blockedAt, landMarker, landReader, shoreRig } from '../../testing/landSite';
import { BLOCK_SOLID, Block, getBlockDef } from '../../world/blocks';
import { STORY_3 } from './story3';

const read = landReader();
const middle = (c: readonly number[]) => [c[0] + 0.5, c[1] + 0.5, c[2] + 0.5] as const;
const all = landMarker('cut.all');
const floor = landMarker('cut.floor').from;
const { session } = shoreRig();
const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

const open = (x: number, y: number, z: number): boolean => BLOCK_SOLID[read(x, y, z)] === 0;
const stands = (x: number, y: number, z: number): boolean =>
  !open(x, y - 1, z) && open(x, y, z) && open(x, y + 1, z);
/** A cell a pickaxe can free: nothing closed, nothing that never breaks. */
const free = (x: number, y: number, z: number): boolean =>
  open(x, y, z) || (!session.protectedAt(x, y, z) && getBlockDef(read(x, y, z)).breakable);
const onLand = ([x, , z]: Cell): boolean =>
  x <= all.from[0] || x >= all.to[0] || z <= all.from[2] || z >= all.to[2];

/** Every cell inside the pit a player can stand on, under the open sky. */
function standing(): Cell[] {
  const cells: Cell[] = [];
  for (let x = all.from[0]; x <= all.to[0]; x++)
    for (let z = all.from[2]; z <= all.to[2]; z++)
      for (let y = floor[1]; y <= all.to[1] + 1; y++) if (stands(x, y, z)) cells.push([x, y, z]);
  return cells;
}

/** The fewest blocks laid on the way from a cell up to the land: a rise of h costs h − 1. */
function blocksToLand(start: Cell): number {
  const best = new Map<string, number>([[String(start), 0]]);
  const queue: { cell: Cell; cost: number }[] = [{ cell: start, cost: 0 }];
  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const { cell, cost } = queue.shift() ?? { cell: start, cost: 0 };
    if (cost > (best.get(String(cell)) ?? Infinity)) continue;
    if (onLand(cell)) return cost;
    const [x, y, z] = cell;
    for (const [dx, dz] of SIDES)
      for (let ny = y - FALL_FREE_BLOCKS; ny <= y + 5; ny++) {
        if (!stands(x + dx, ny, z + dz)) continue;
        // The column above the player must be free as far as it climbs.
        let clear = true;
        for (let h = y; h <= ny + 1; h++) clear &&= open(x, h, z);
        if (!clear) continue;
        const next = cost + Math.max(0, ny - y - 1);
        const key = String([x + dx, ny, z + dz]);
        if (next >= (best.get(key) ?? Infinity)) continue;
        best.set(key, next);
        queue.push({ cell: [x + dx, ny, z + dz], cost: next });
      }
  }
  return Infinity;
}

/** Everything a player with a pickaxe reaches from a cell by steps of one, digging. */
function dugFrom(start: Cell, done: (c: Cell) => boolean): boolean {
  const seen = new Set<string>([String(start)]);
  const queue: Cell[] = [start];
  for (const [x, y, z] of queue) {
    if (done([x, y, z])) return true;
    for (const [dx, dz] of SIDES)
      for (const dy of [1, 0, -1]) {
        const next: Cell = [x + dx, y + dy, z + dz];
        const [nx, ny, nz] = next;
        if (seen.has(String(next)) || ny < floor[1] || ny > all.to[1] + 1) continue;
        if (nx < all.from[0] || nx > all.to[0] || nz < all.from[2] || nz > all.to[2]) continue;
        // Something under the feet that stays, feet and head free (stepping down: the way over it).
        if (open(nx, ny - 1, nz) || !free(nx, ny, nz) || !free(nx, ny + 1, nz)) continue;
        if (dy === 1 && !free(x, y + 2, z)) continue;
        if (dy === -1 && !free(nx, ny + 2, nz)) continue;
        seen.add(String(next));
        queue.push(next);
      }
  }
  return false;
}

describe('the Old Cut (AC9.2, AC9.3)', () => {
  it("AC9.2: from the small door's threshold a free line to the crane's top, 63 blocks away", () => {
    const [x, y, z] = landMarker('works.threshold').from;
    const top = middle(landMarker('cut.crane').from);
    for (const right of [0, 1]) {
      // In the doorway: the open door is no block any more.
      const eye = [x + 0.9, y + PLAYER_EYE_HEIGHT, z + right + 0.5] as const;
      const ahead = [x + 1.05, eye[1], eye[2]] as const;
      expect(blockedAt(read, ahead, top, 1.6)).toBeNull();
      expect(Math.hypot(top[0] - eye[0], top[2] - eye[2])).toBeLessThan(80);
    }
    const [cx, cy, cz] = landMarker('cut.crane').from;
    expect(read(cx, cy, cz)).toBe(Block.PLANKS);
    expect(cy - 52).toBe(12);
  });

  it('no step down inside is more than a safe fall, from the land to the floor', () => {
    const cells = standing();
    expect(cells.length).toBeGreaterThan(300);
    for (const [x, y, z] of cells)
      for (const [dx, dz] of SIDES) {
        if (!open(x + dx, y, z + dz) || !open(x + dx, y + 1, z + dz)) continue;
        let ny = y;
        while (open(x + dx, ny - 1, z + dz)) ny--;
        // The foot of the crane and its box are no way.
        if (y > all.to[1] + 1) continue;
        expect(y - ny, `${x},${y},${z}`).toBeLessThanOrEqual(FALL_FREE_BLOCKS);
      }
  });

  it('H13: the plank steps lead from the floor to the land without a block laid', () => {
    expect(blocksToLand(floor)).toBe(0);
    const from = landMarker('cut.store').from;
    expect(blocksToLand([from[0] - 3, from[1], from[2] + 2])).toBe(0);
  });

  it('AC9.3: ten blocks of any kind lead out of it, and a pickaxe alone from every cell', () => {
    expect(blocksToLand(floor)).toBeLessThanOrEqual(10);
    for (const cell of standing()) expect(dugFrom(cell, onLand), String(cell)).toBe(true);
  });

  it('AC9.3: the lamp store is reached from the floor and from above, only by digging', () => {
    const { from, to } = landMarker('cut.store');
    const inside = ([x, y, z]: Cell): boolean =>
      x >= from[0] && x <= to[0] && y >= from[1] && y <= to[1] && z >= from[2] && z <= to[2];
    expect(dugFrom(floor, inside)).toBe(true);
    expect(dugFrom([to[0] - 2, to[1] + 5, to[2] - 2], inside)).toBe(true);
    // Without digging nobody gets in: no opening next to it is two high.
    for (let y = from[1]; y <= to[1]; y++)
      for (let z = from[2]; z <= to[2]; z++) {
        const x = from[0] - 1;
        const passes = (h: number): boolean =>
          open(x, h, z) && open(x, h + 1, z) && open(from[0], h, z) && open(from[0], h + 1, z);
        expect(passes(y), `${y},${z}`).toBe(false);
      }
  });

  it('one lamp glows between the stones, seen from the floor and from the edge', () => {
    const lamp = landMarker('cut.lamp').from;
    expect(read(...lamp)).toBe(Block.KEEPERS_LAMP_LIT);
    const sees = ([x, y, z]: Cell): boolean =>
      !blockedAt(read, [x + 0.5, y + PLAYER_EYE_HEIGHT, z + 0.5], middle(lamp), 0.75);
    const [ex, , ez] = landMarker('cut.edge').from;
    const edge: Cell[] = [-3, -2, -1, 0, 1, 2, 3].flatMap((dz) =>
      [51, 52, 53].filter((y) => stands(ex, y, ez + dz)).map((y): Cell => [ex, y, ez + dz]),
    );
    expect(edge.filter(sees).length).toBeGreaterThanOrEqual(3);
    expect(standing().filter((c) => c[1] === floor[1] && sees(c)).length).toBeGreaterThan(1);
  });

  it('holds what the storybook says: coal in the walls, two lamps and meat in the chest', () => {
    let coal = 0;
    for (let x = all.from[0]; x <= all.to[0]; x++)
      for (let z = all.from[2]; z <= all.to[2]; z++)
        for (let y = floor[1] - 1; y <= all.to[1]; y++)
          if (
            read(x, y, z) === Block.COAL_ORE &&
            (open(x, y + 1, z) || SIDES.some(([dx, dz]) => open(x + dx, y, z + dz)))
          )
            coal++;
    expect(coal).toBeGreaterThanOrEqual(20);
    expect(read(...landMarker('cut.chest').from)).toBe(Block.CHEST);
    expect(STORY_3.chests?.find((c) => c.id === 'lamp-store')?.items).toEqual([
      { item: Block.KEEPERS_LAMP_LIT, count: 2 },
      { item: Item.COOKED_MEAT, count: 2 },
    ]);
    expect(STORY_3.keepsakes?.filter((k) => k.chest === 'lamp-store')).toHaveLength(3);
  });

  it('only the chest, the lamp’s place and the two stones are closed', () => {
    let closed = 0;
    for (let x = all.from[0]; x <= all.to[0]; x++)
      for (let z = all.from[2]; z <= all.to[2]; z++)
        for (let y = all.from[1]; y <= all.to[1] + 3; y++)
          if (session.protectedAt(x, y, z)) closed++;
    // Two stones with a foot each, the chest, the lamp.
    expect(closed).toBe(6);
  });
});

/** Logs of a column round a place with open sky just over them: a trunk that was cut off. */
function stumps(from: Cell, to: Cell, top: number): string[] {
  const found: string[] = [];
  for (let x = from[0]; x <= to[0]; x++)
    for (let z = from[2]; z <= to[2]; z++)
      for (let y = top - 3; y <= top; y++)
        if (read(x, y, z) === Block.LOG && read(x, y + 1, z) === Block.AIR)
          found.push(`${x},${y},${z}`);
  return found;
}

it('no wild tree is left as a stump, at the pit or round the clearing', () => {
  expect(stumps(all.from, all.to, 52)).toEqual([]);
  const { from, to } = landMarker('thorn.clearing');
  expect(stumps([from[0] - 3, 0, from[2] - 3], [to[0] + 3, 0, to[2] + 3], 61)).toEqual([]);
});

it('no crown of a felled tree hangs in the air beside the pit', () => {
  const [x0, z0, x1, z1] = [all.from[0] - 10, all.from[2] - 10, all.to[0] + 10, all.to[2] + 10];
  const seen = new Set<string>();
  for (let x = x0; x <= x1; x++)
    for (let z = z0; z <= z1; z++)
      for (let y = 48; y <= 66; y++) {
        if (read(x, y, z) !== Block.LEAVES || seen.has(`${x},${y},${z}`)) continue;
        // One piece of leaves: it touches a log, or goes on beyond the box.
        let held = false;
        const piece: Cell[] = [[x, y, z]];
        seen.add(`${x},${y},${z}`);
        for (const [cx, cy, cz] of piece)
          for (const [dx, dy, dz] of [...SIDES.map(([a, b]) => [a, 0, b]), [0, 1, 0], [0, -1, 0]]) {
            const next: Cell = [cx + dx, cy + dy, cz + dz];
            const id = read(...next);
            held ||= id === Block.LOG;
            if (id !== Block.LEAVES || seen.has(String(next))) continue;
            if (next[0] < x0 || next[0] > x1 || next[2] < z0 || next[2] > z1) held = true;
            else {
              seen.add(String(next));
              piece.push(next);
            }
          }
        expect(held, `${piece.length} leaves at ${x},${y},${z}`).toBe(true);
      }
});

describe('the Thorn Heart', () => {
  it('six trees round a level clearing, a chest of moss and heartwood, three strong stumps', () => {
    const { from, to } = landMarker('thorn.clearing');
    const [cx, cy, cz] = landMarker('thorn.camp').from;
    for (let x = from[0]; x <= to[0]; x++)
      for (let z = from[2]; z <= to[2]; z++)
        if (Math.hypot(x - cx, z - cz) <= 7 && Math.hypot(x - cx + 4, z - cz) > 2)
          expect(stands(x, cy, z), `${x},${z}`).toBe(true);
    let trunks = 0;
    for (const [dx, dz] of [
      [12, 0],
      [6, 11],
      [-6, 11],
      [-12, 0],
      [-6, -11],
      [6, -11],
    ])
      if (read(cx + dx, cy + 8, cz + dz) === Block.LOG) trunks++;
    expect(trunks).toBe(6);
    expect(read(...landMarker('thorn.chest').from)).toBe(Block.CHEST);
    expect(STORY_3.chests?.find((c) => c.id === 'thorn-box')?.items).toEqual([
      { item: Item.SALVE_MOSS, count: 2 },
      { item: Item.HEARTWOOD, count: 4 },
    ]);
    const camp = STORY_3.camps?.find((c) => c.id === 'thorn-heart');
    expect(camp).toMatchObject({ count: 3, tier: 2 });
    // Open ground, and no word leads to it but the newest one.
    expect(camp?.ground).toBeUndefined();
    expect(session.protectedAt(cx, cy, cz)).toBe(false);
  });
});
