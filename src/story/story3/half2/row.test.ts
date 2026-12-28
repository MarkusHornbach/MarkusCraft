// Story 3, second half, B2 (AC2.1): lanes, cups and niches drawn from a row have the row's dark steps, by the game's own light.
import { describe, expect, it } from 'vitest';
import { safeLight } from '../../../enemies/safeLight';
import { Block } from '../../../world/blocks';
import { World } from '../../../world/World';
import {
  NICHE_DEEP,
  type Row,
  type Spot,
  around,
  nicheBeside,
  nicheStart,
  nicheWidth,
  rowLength,
  rowLights,
  wayThrough,
} from './row';

const FEET = 21;
const SIZE = 90;
const key = ([x, z]: Spot): string => `${x},${z}`;

/** A row in solid rock, straight or with a corner behind its first run's beginning. */
function build(row: Row, side: 1 | -1, corner: number) {
  const length = rowLength(row);
  const way = wayThrough([8, 8], [8 + corner, 8], [8 + corner, 8 + length - corner]);
  const lights = rowLights(row, way, side);
  const spots = lights.map((l) => l.spot);
  const open = new Set<string>();
  for (const [x, z] of way)
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) open.add(key([x + dx, z + dz]));
  const free = (x: number, z: number): boolean =>
    x > 0 && z > 0 && x < SIZE && z < SIZE && !open.has(key([x, z]));
  const niches = Array.from({ length: row.runs }, (_, k) => {
    const niche = nicheBeside(way, nicheStart(row, k), nicheWidth(row), spots, free);
    // Its walls are whole: beside it lies the lane, on its one open side, and rock.
    const own = new Set(niche.map(key));
    const mouths = niche.flatMap(([x, z]) =>
      [[1, 0] as const, [-1, 0] as const, [0, 1] as const, [0, -1] as const]
        .map(([dx, dz]): Spot => [x + dx, z + dz])
        .filter((c) => !own.has(key(c)) && open.has(key(c))),
    );
    for (const c of niche) open.add(key(c));
    return { niche, mouths };
  });
  const world = new World(1, { version: 2, options: { terrain: 'flat', trees: 'few' } });
  for (let cz = -1; cz <= 6; cz++) for (let cx = -1; cx <= 6; cx++) world.generate(cx, cz);
  for (let z = 0; z <= SIZE; z++)
    for (let x = 0; x <= SIZE; x++)
      for (let y = FEET - 1; y <= FEET + 3; y++) {
        const air = y >= FEET && y < FEET + 3 && open.has(key([x, z]));
        world.setBlock(x, y, z, air ? Block.AIR : Block.STONE);
      }
  for (let cz = 0; cz <= 5; cz++) for (let cx = 0; cx <= 5; cx++) world.light(cx, cz);
  return { way, lights, niches, world };
}

const ROWS: readonly Row[] = [
  { runs: 4, steps: 4 },
  { runs: 3, steps: 6 },
  { runs: 2, steps: 7 },
  { runs: 3, steps: 9 },
];

describe('AC2.1: a row of cups', () => {
  const cases = ROWS.flatMap((row) =>
    ([1, -1] as const).flatMap((side) =>
      [0, 7].map((corner) => [row.runs, row.steps, side, corner] as const),
    ),
  );
  it.each(cases)('%i runs of %i, cups on side %i, corner at %i', (runs, steps, side, corner) => {
    const row = { runs, steps };
    const { way, lights, niches, world } = build(row, side, corner);
    expect(way).toHaveLength(rowLength(row) + 1);
    const lit = ([x, z]: Spot): boolean => safeLight(world.getLight(x, FEET, z) ?? 0, false);
    const put = (k: number, block: number): void => {
      const [x, z] = lights[k]?.spot ?? expect.fail('no light');
      world.setBlock(x, FEET, z, block);
    };
    for (let k = 0; k < runs; k++) {
      put(k, Block.TORCH);
      put(k + 1, Block.TORCH);
      const [from, to] = [lights[k]?.at ?? 0, lights[k + 1]?.at ?? 0];
      const run = way.slice(from, to + 1).map(lit);
      const dark = run.filter((l) => !l).length;
      expect(dark).toBe(steps);
      // One piece in the middle, both ends safe.
      expect(run.lastIndexOf(false) - run.indexOf(false) + 1).toBe(steps);
      expect([run[0], run.at(-1)]).toEqual([true, true]);
      put(k, Block.AIR);
      put(k + 1, Block.AIR);
    }
    for (const { niche, mouths } of niches) {
      expect(niche).toHaveLength(NICHE_DEEP * nicheWidth(row));
      // It opens on one side only, as wide as it is.
      expect(mouths).toHaveLength(nicheWidth(row));
      const { from, to } = around(mouths);
      expect(from[0] === to[0] || from[1] === to[1]).toBe(true);
    }
    expect(world.verifyLight()).toBe(0);
  });

  it('says so where a niche has no room', () => {
    const way = wayThrough([0, 0], [20, 0]);
    expect(() => nicheBeside(way, 9, 3, [[0, 1]], () => false)).toThrow('no room');
  });
});
