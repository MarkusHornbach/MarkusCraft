// Story 3 H3: Murklings outdoors by night, and where nobody can sleep for them.
import { describe, expect, it } from 'vitest';
import type { PlayerPoint } from '../creatures/brain';
import { CampPlanner, campPlanner } from '../creatures/camps';
import { CREATURE_TICK_MS, CreatureSim } from '../creatures/CreatureSim';
import { MURKLING_AWAKE_MAX, SLEEP_DARK_STEPS } from '../game/config';
import { HOME_DARK, homeMarker, homeSite } from '../testing/homeSite';
import { mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';
import type { World } from '../world/World';

const [BX, BY, BZ] = homeMarker('bowl').from;
const NIGHT = 0.7;
const DAY = 0.2;

function simOf(world: World, time = NIGHT): CreatureSim {
  const natural = campPlanner(world.seed, world.gen);
  const sim = new CreatureSim(new CampPlanner(natural.terrain, natural.spawn, undefined, false));
  sim.setTime(time);
  sim.setDarkAreas([HOME_DARK]);
  return sim;
}
const beside: PlayerPoint = { x: BX + 1.5, y: BY, z: BZ + 0.5, id: 1, target: true };

/** The feet cell on the ground of a column. */
const ground = (world: World, x: number, z: number): number => world.surfaceY(x, z) + 1;

/** Whether nobody may sleep at the bowl once the grid is whole. */
function refused(site: ReturnType<typeof homeSite>): boolean {
  const sim = simOf(site.world);
  sim.setHostile(true);
  // At first the grid is not whole: refused.
  sim.tick([beside], site.view);
  expect(sim.darkNearFire(BX, BY, BZ, SLEEP_DARK_STEPS)).toBe(true);
  for (let i = 0; i < 30; i++) sim.tick([beside], site.view);
  expect(sim.darkPacks()[0].grid.whole).toBe(true);
  return sim.darkNearFire(BX, BY, BZ, SLEEP_DARK_STEPS);
}

/** A closed wall, two high, six blocks from the bowl; `gap` leaves one column of it open. */
function wall(world: World, gap: boolean): void {
  for (let dx = -6; dx <= 6; dx++) {
    for (let dz = -6; dz <= 6; dz++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== 6 || (gap && dx === 6 && dz === 0)) continue;
      // From the lowest ground beside it to two above the highest.
      for (let y = BY; y <= BY + 2; y++) world.setBlock(BX + dx, y, BZ + dz, Block.STONE);
    }
  }
}

describe('sleep near the dark (AC3.4)', () => {
  it('the bowl alone is refused; with eight torches eight steps away it is not', () => {
    const site = homeSite();
    expect(refused(site)).toBe(true);
    for (const [dx, dz] of [
      [8, 0],
      [4, 4],
      [0, 8],
      [-4, 4],
      [-8, 0],
      [-4, -4],
      [0, -8],
      [4, -4],
    ]) {
      const [x, z] = [BX + dx, BZ + dz];
      const y = dz === -8 ? BY : ground(site.world, x, z);
      expect(site.world.setBlock(x, y, z, Block.TORCH)).toBe(true);
    }
    expect(refused(site)).toBe(false);
  });

  it('a closed wall needs no torch; one gap is refused, a torch in the gap is enough', () => {
    const closed = homeSite();
    wall(closed.world, false);
    expect(refused(closed)).toBe(false);
    const open = homeSite();
    wall(open.world, true);
    expect(refused(open)).toBe(true);
    open.world.setBlock(BX + 6, ground(open.world, BX + 6, BZ), BZ, Block.TORCH);
    expect(refused(open)).toBe(false);
  });

  it('by day, outside the box and with no enemies nobody is refused', () => {
    const { world, view } = homeSite();
    const sim = simOf(world);
    sim.tick([beside], view);
    expect(sim.darkNearFire(BX + 100, BY, BZ, SLEEP_DARK_STEPS)).toBe(false);
    sim.setTime(DAY);
    expect(sim.darkNearFire(BX, BY, BZ, SLEEP_DARK_STEPS)).toBe(false);
    sim.setTime(NIGHT);
    expect(sim.darkNearFire(BX, BY, BZ, SLEEP_DARK_STEPS)).toBe(true);
    sim.setHostile(false);
    expect(sim.darkNearFire(BX, BY, BZ, SLEEP_DARK_STEPS)).toBe(false);
  });
});

describe('the night outdoors', () => {
  it('nobody by day and nothing read; six by night; gone in the morning', () => {
    const { world, view } = homeSite();
    const sim = simOf(world, DAY);
    const [pack] = sim.darkPacks();
    for (let i = 0; i < 100; i++) sim.tick([beside], view);
    world.setBlock(BX + 3, BY, BZ, Block.TORCH);
    for (let i = 0; i < 100; i++) sim.tick([beside], view);
    expect([pack.grid.cellsRead, pack.rebuilds, sim.count]).toEqual([0, 0, 0]);
    sim.setTime(NIGHT);
    for (let i = 0; i < 100; i++) sim.tick([beside], view);
    expect(sim.count).toBe(MURKLING_AWAKE_MAX);
    sim.setTime(DAY);
    sim.tick([beside], view);
    expect(sim.count).toBe(0);
  });

  it('AC3.7: ten nights: never on a roof, a tree or in a closed room', () => {
    const { world, view } = homeSite();
    const { from, to } = homeMarker('floor');
    const roof = homeMarker('ridge').from[1];
    // The ruin gets its whole roof, and stone in its door: a dark room nobody can enter.
    for (let z = from[2]; z <= to[2]; z++)
      for (let x = from[0]; x <= to[0]; x++) world.setBlock(x, roof, z, Block.PLANKS);
    for (let y = BY; y <= BY + 1; y++) world.setBlock(BX, y, to[2] + 1, Block.STONE);
    const sim = simOf(world);
    const rng = mulberry32(7);
    const seen = new Set<number>();
    for (let night = 0; night < 10; night++) {
      sim.setTime(NIGHT);
      let p = beside;
      for (let i = 0; i < 60_000 / CREATURE_TICK_MS; i++) {
        if (i % 200 === 0) {
          const x = BX - 25 + Math.floor(rng() * 50);
          const z = BZ - 25 + Math.floor(rng() * 50);
          p = { ...beside, x: x + 0.5, y: ground(world, x, z), z: z + 0.5 };
        }
        sim.tick([p], view);
        for (let k = 0; k < sim.count; k++) {
          const c = sim.creatures[k];
          const [x, y, z] = [Math.floor(c.x), Math.floor(c.y + 1e-6), Math.floor(c.z)];
          seen.add(c.id);
          const under = world.getBlock(x, y - 1, z);
          expect([Block.LEAVES, Block.LOG, Block.STONE_BRICKS, Block.PLANKS]).not.toContain(under);
          const inside =
            x >= from[0] && x <= to[0] && z >= from[2] && z <= to[2] && y >= from[1] && y <= roof;
          expect(inside).toBe(false);
        }
      }
      sim.setTime(DAY);
      sim.tick([beside], view);
    }
    expect(seen.size).toBe(MURKLING_AWAKE_MAX);
  });
});
