// Story 3 H10: seven stones seen through the vault's hole, the eighth behind one of them, and what may be broken when.
import { describe, expect, it } from 'vitest';
import { PLAYER_EYE_HEIGHT, PLAYER_WIDTH } from '../../game/config';
import { countItems } from '../../items/inventory';
import { Item } from '../../items/items';
import { mapTopOf } from '../../radar/map';
import { mapContext } from '../../testing/mapContext';
import { layoutOf } from '../baseLayout';
import { storyMap } from '../mapItems';
import { farRig, farWorld } from '../../testing/farSite';
import { type Cell, landMarker, landReader } from '../../testing/landSite';
import { Block } from '../../world/blocks';
import { KEY_FOUND, STONES } from './eightStones';
import { VAULT_OPEN, VAULT_READ } from './leverHouse';
import { STORY3_STONES } from './site';
import { STORY_3 } from './story3';

const read = landReader(farWorld());
const [CX, , CZ] = STORY3_STONES;
/** The lawn's ground. */
const LAWN = landMarker('stones.slab').from[1];
const [ex, ey, ez] = landMarker('far.eye').from;
type Point = readonly [number, number, number];

/** What a ray in the direction (1, up, side) from an eye meets first: a stone's number, `gap`, or `wall`. */
function look(eye: Point, up: number, side: number, far = 75): number | 'gap' | 'wall' {
  let last = '';
  for (let t = 0; t < far; t += 0.02) {
    const c: Cell = [
      Math.floor(eye[0] + t),
      Math.floor(eye[1] + t * up),
      Math.floor(eye[2] + t * side),
    ];
    if (String(c) === last) continue;
    last = String(c);
    if (read(...c) === Block.AIR) continue;
    const stone = STONES.findIndex(([dx, dz]) => c[0] === CX + dx && c[2] === CZ + dz && c[1] > 50);
    if (stone >= 0) return stone;
    return c[0] < CX - 8 && c[1] >= 51 ? 'wall' : 'gap';
  }
  return 'gap';
}

/** Eyes of a player as near to the hole as the body gets, over the width the hole allows. */
const NEAR = ex + 1 - PLAYER_WIDTH / 2;
const eyes: Point[] = [0, -0.2, 0.2].map((d) => [NEAR, ey + PLAYER_EYE_HEIGHT, ez + 0.5 + d]);

describe('the look through the hole (AC10.2)', () => {
  it('exactly seven stones, with a free line between each two', () => {
    const row = Array.from({ length: 1201 }, (_, i) => look(eyes[0], -0.02, (i - 600) / 4000));
    const seen = new Set(row.filter((r) => typeof r === 'number'));
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
    // From left to right: stone, gap, stone, … and each stone once.
    const order = row.filter((r, i) => r !== row[i - 1]);
    const stones = order.filter((r) => typeof r === 'number');
    expect(stones).toHaveLength(7);
    for (let i = 1; i < order.length; i++)
      if (typeof order[i] === 'number') expect(order[i - 1], `before ${order[i]}`).toBe('gap');
    // A gap is wide enough to be seen: a third of the narrowest stone at least.
    let run = 0;
    const gaps: number[] = [];
    for (const r of row.slice(row.indexOf(stones[0]), row.lastIndexOf(stones[6]) + 1)) {
      if (r === 'gap') run++;
      else {
        if (run > 0) gaps.push(run);
        run = 0;
      }
    }
    expect(gaps.length).toBe(6);
    expect(Math.min(...gaps) / 4000).toBeGreaterThan(0.007);
  });

  it('no ray through the hole meets the eighth, from wherever one stands in the vault', () => {
    const vault = landMarker('far.vault');
    const places: Point[] = [...eyes];
    for (let x = vault.from[0]; x <= vault.to[0]; x++)
      for (let z = vault.from[2]; z <= vault.to[2]; z++)
        places.push([x + 0.5, ey + PLAYER_EYE_HEIGHT, z + 0.5]);
    let met = 0;
    for (const eye of places)
      for (let side = -0.5; side <= 0.5; side += 0.004)
        for (let up = -0.09; up <= 0.06; up += 0.03) {
          const r = look(eye, up, side);
          if (typeof r === 'number') met++;
          expect(r).not.toBe(7);
        }
    expect(met).toBeGreaterThan(500);
  });

  it('from three points beside the path all eight can be counted', () => {
    for (const [x, z] of [
      [205, 62],
      [212, 57],
      [227, 53],
    ]) {
      let y = 70;
      while (read(x, y - 1, z) === Block.AIR || read(x, y - 1, z) === Block.LEAVES) y--;
      const eye = [x + 0.5, y + PLAYER_EYE_HEIGHT, z + 0.5];
      const seen = STONES.filter(([dx, dz]) => {
        const to = [CX + dx + 0.5, 53.7, CZ + dz + 0.5];
        const d = Math.hypot(to[0] - eye[0], to[1] - eye[1], to[2] - eye[2]);
        // Some part of its upper block is seen.
        return [-0.3, 0, 0.3].some((ox) =>
          [-0.3, 0, 0.3].some((oz) => {
            for (let t = 0; t < 1; t += 0.02 / d) {
              const c: Cell = [
                Math.floor(eye[0] + (to[0] + ox - eye[0]) * t),
                Math.floor(eye[1] + (to[1] - eye[1]) * t),
                Math.floor(eye[2] + (to[2] + oz - eye[2]) * t),
              ];
              if (read(...c) !== Block.AIR) return c[0] === CX + dx && c[2] === CZ + dz;
            }
            return true;
          }),
        );
      });
      expect(seen.length, `${x},${z}`).toBe(8);
    }
  });

  it('the stones look alike: three high on the end of a slab of the same length', () => {
    for (const [dx, dz] of STONES) {
      for (let y = 51; y <= 53; y++) expect(read(CX + dx, y, CZ + dz)).toBe(Block.STONE);
      expect(read(CX + dx, 54, CZ + dz)).toBe(Block.AIR);
      for (let i = 0; i < 3; i++) expect(read(CX + dx - i, 50, CZ + dz)).toBe(Block.STONE_BRICKS);
    }
  });
});

const eighth = landMarker('stones.eighth');
const slab = landMarker('stones.slab');
const its = ([x, y, z]: Cell): boolean =>
  [eighth, slab].some(
    ({ from, to }) =>
      x >= from[0] && x <= to[0] && y >= from[1] && y <= to[1] && z >= from[2] && z <= to[2],
  );

/** Every cell of the ring's ground from under the cellar to over the stones. */
function* ringCells(): Generator<Cell> {
  for (let x = CX - 11; x <= CX + 11; x++)
    for (let y = 42; y <= 57; y++) for (let z = CZ - 11; z <= CZ + 11; z++) yield [x, y, z];
}

describe('the map', () => {
  it('shows seven stones, and grass where the eighth, its slab and the way down are', () => {
    const world = farWorld();
    const { veils = [] } = storyMap(STORY_3, layoutOf(STORY_3), mapContext({}));
    const shown = (x: number, z: number): number => {
      const chunk = world.getChunk(Math.floor(x / 16), Math.floor(z / 16));
      if (!chunk) throw new Error('no chunk');
      return mapTopOf(chunk, x & 15, z & 15, veils);
    };
    const stones = STONES.filter(([dx, dz]) => shown(CX + dx, CZ + dz) >> 8 > LAWN);
    expect(stones).toEqual(STONES.slice(0, 7));
    const dig = [...landMarker('stones.eighth').from];
    for (let x = dig[0] - 2; x <= dig[0]; x++) {
      const lawn = Block.GRASS | (LAWN << 8);
      expect(shown(x, dig[2])).toBe(lawn);
      for (let y = LAWN; y < LAWN + 4; y++) world.setBlock(x, y, dig[2], Block.AIR);
      expect(shown(x, dig[2])).toBe(lawn);
    }
    // Everything else as it is.
    expect(shown(CX, CZ)).toBe(Block.GRASS | (LAWN << 8));
  });
});

describe("what Merrin's stone allows (AC10.3)", () => {
  it('before it was read nothing of ring and cellar can be changed; then only the eighth and its slab', () => {
    const closed = farRig().session;
    for (const cell of ringCells()) expect(closed.protectedAt(...cell), String(cell)).toBe(true);
    const open = farRig({ flags: [VAULT_READ] }).session;
    for (const cell of ringCells())
      expect(open.protectedAt(...cell), String(cell)).toBe(!its(cell));
  });

  it('who reads no stone but stands at the hole may dig too, not before the vault is open (H12)', () => {
    // The rig's player stands at the hole from the start.
    const shut = farRig();
    shut.step();
    expect(shut.has(VAULT_READ)).toBe(false);
    const rig = farRig({ flags: [VAULT_OPEN] });
    rig.step();
    expect(rig.has(VAULT_READ)).toBe(true);
    expect(rig.session.protectedAt(...eighth.from)).toBe(false);
  });

  it('read in the vault, dig, take the key: the flag, the task and the mark', () => {
    const rig = farRig({ items: [{ item: Item.STONE_PICKAXE, count: 1 }] });
    const mark = STORY_3.marks?.find((m) => m.id === 'eight-stones');
    expect(mark?.reveal).toEqual({ flag: KEY_FOUND });
    expect(rig.dig(eighth.from)).toBe('protected');
    expect(rig.read(landMarker('far.vault-stone').from)).toBe('ok');
    expect(rig.has(VAULT_READ)).toBe(true);
    for (let y = eighth.from[1]; y <= eighth.to[1]; y++)
      expect(rig.dig([eighth.from[0], y, eighth.from[2]])).toBe('ok');
    for (let x = slab.from[0]; x <= slab.to[0]; x++)
      expect(rig.dig([x, slab.from[1], slab.from[2]])).toBe('ok');
    const [x, y, z] = landMarker('stones.key-chest').from;
    Object.assign(rig.pose, { x: x + 1.5, y, z: z + 0.5 });
    expect(rig.submit({ kind: 'takeAll', x, y, z })).toBe('ok');
    const { slots } = rig.session.record;
    expect([countItems(slots, Item.TOR_KEY), countItems(slots, Block.EMBERGLASS)]).toEqual([1, 4]);
    rig.step();
    expect(rig.has(KEY_FOUND)).toBe(true);
    // The key is no block and nothing takes it away.
    const slot = slots.findIndex((s) => s?.item === Item.TOR_KEY);
    expect(rig.submit({ kind: 'discard', slot })).toBe('keepsake');
  });
});
