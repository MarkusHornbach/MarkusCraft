// Story 3 H3: Murklings outdoors by night, and where nobody can sleep for them.
import { describe, expect, it } from 'vitest';
import { MURKLING_AWAKE_MAX, SLEEP_DARK_STEPS } from '../game/config';
import { DAY, NIGHT, beside, ground, nightsOutside, simOf } from '../testing/homeNights';
import { homeMarker, homeSite, homeSiteFrom } from '../testing/homeSite';
import { Block } from '../world/blocks';
import type { World } from '../world/World';

const [BX, BY, BZ] = homeMarker('bowl').from;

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

  it('a fire outside the box asks for the same places: on the last column, one beyond, far off', () => {
    const { world, view } = homeSite();
    const sim = simOf(world);
    for (let i = 0; i < 30; i++) sim.tick([beside], view);
    expect(sim.darkPacks()[0].grid.whole).toBe(true);
    const { x0, sx } = sim.darkPacks()[0].grid;
    const east = x0 + sx - 1;
    const at = (x: number): boolean =>
      sim.darkNearFire(x, ground(world, x, BZ), BZ, SLEEP_DARK_STEPS);
    expect([at(east), at(east + 1), at(east + 6)]).toEqual([true, true, true]);
    expect(at(east + SLEEP_DARK_STEPS + 1)).toBe(false);
    // Walled in on every side the same fire is out of their reach.
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        for (let y = -1; y <= 3; y++)
          if (dx !== 0 || dz !== 0)
            world.setBlock(east + 4 + dx, ground(world, east + 4, BZ) + y, BZ + dz, Block.STONE);
    for (let i = 0; i < 30; i++) sim.tick([beside], view);
    expect(at(east + 4)).toBe(false);
  });

  it('at a small render distance the area is never whole: the light round the fire decides', () => {
    for (const x of [18, 19, 24]) {
      const { world, view } = homeSiteFrom(x, BZ, 1);
      const y = ground(world, x, BZ);
      const sim = simOf(world);
      const there = { ...beside, x: x + 1.5, y, z: BZ + 0.5 };
      const asked = (): boolean => {
        for (let i = 0; i < 40; i++) sim.tick([there], view);
        expect(sim.darkPacks()[0].grid.whole).toBe(false);
        return sim.darkNearFire(x, y, BZ, SLEEP_DARK_STEPS);
      };
      expect(asked(), `${x} open`).toBe(true);
      for (let dx = -2; dx <= 2; dx++)
        for (let dz = -2; dz <= 2; dz++)
          if (Math.max(Math.abs(dx), Math.abs(dz)) === 2)
            for (let up = -1; up <= 3; up++) world.setBlock(x + dx, y + up, BZ + dz, Block.STONE);
      world.setBlock(x, y, BZ, Block.CAMPFIRE);
      expect(asked(), `${x} walled`).toBe(false);
    }
    // Chunks round the fire not lit: refused.
    const far = homeSiteFrom(18, BZ, 0);
    const sim = simOf(far.world);
    sim.tick([beside], far.view);
    expect(sim.darkNearFire(18, BY, BZ, SLEEP_DARK_STEPS)).toBe(true);
  });

  it('a roof stays safe while the grid is worked out again', () => {
    const { world, view } = homeSite();
    const sim = simOf(world);
    for (let i = 0; i < 30; i++) sim.tick([beside], view);
    const { from } = homeMarker('floor');
    const y = homeMarker('ridge').from[1] + 1;
    const [x, , z] = from;
    world.setBlock(x, y - 1, z, Block.PLANKS);
    for (let i = 0; i < 30; i++) sim.tick([beside], view);
    const [pack] = sim.darkPacks();
    const spot = { x: x + 0.5, y, z: z + 0.5 };
    expect(pack.isSafe(spot)).toBe(true);
    world.setBlock(BX + 8, BY + 4, BZ + 8, Block.STONE);
    sim.tick([beside], view);
    expect(pack.grid.whole).toBe(false);
    expect(pack.isSafe(spot)).toBe(true);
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

  it('AC3.7: two nights: never on a roof, a tree or in a closed room (ten: `homeNight.slow`)', () => {
    expect(nightsOutside(2)).toEqual({ wrong: [], creatures: MURKLING_AWAKE_MAX });
  });
});
