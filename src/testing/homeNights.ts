// Test helper: the creature simulation of `kit-home` by night, and whole nights watched (Story 3 H3).
import type { PlayerPoint } from '../creatures/brain';
import { CampPlanner, campPlanner } from '../creatures/camps';
import { CREATURE_TICK_MS, CreatureSim } from '../creatures/CreatureSim';
import { NIGHT_SECONDS } from '../game/config';
import { mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';
import type { World } from '../world/World';
import { HOME_DARK, homeMarker, homeSite } from './homeSite';

const [BX, BY, BZ] = homeMarker('bowl').from;
export const NIGHT = 0.7;
export const DAY = 0.2;
export const beside: PlayerPoint = { x: BX + 1.5, y: BY, z: BZ + 0.5, id: 1, target: true };

/** The feet cell on the ground of a column. */
export const ground = (world: World, x: number, z: number): number => world.surfaceY(x, z) + 1;

export function simOf(world: World, time = NIGHT, dark = HOME_DARK): CreatureSim {
  const natural = campPlanner(world.seed, world.gen);
  const sim = new CreatureSim(new CampPlanner(natural.terrain, natural.spawn, undefined, false));
  sim.setTime(time);
  sim.setDarkAreas([dark]);
  return sim;
}

/**
 * Whole nights with a player walking about; the ruin has its roof and stone in the door, so it is
 * a dark room nobody can enter. `wrong`: where a Murkling stood on a roof or tree or in the room.
 */
export function nightsOutside(nights: number): { wrong: string[]; creatures: number } {
  const { world, view } = homeSite();
  const { from, to } = homeMarker('floor');
  const roof = homeMarker('ridge').from[1];
  for (let z = from[2]; z <= to[2]; z++)
    for (let x = from[0]; x <= to[0]; x++) world.setBlock(x, roof, z, Block.PLANKS);
  for (let y = BY; y <= BY + 1; y++) world.setBlock(BX, y, to[2] + 1, Block.STONE);
  const sim = simOf(world);
  const rng = mulberry32(7);
  const seen = new Set<number>();
  const wrong: string[] = [];
  const built: readonly number[] = [Block.LEAVES, Block.LOG, Block.STONE_BRICKS, Block.PLANKS];
  for (let night = 0; night < nights; night++) {
    sim.setTime(NIGHT);
    let p = beside;
    for (let i = 0; i < (NIGHT_SECONDS * 1000) / CREATURE_TICK_MS; i++) {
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
        const inside =
          x >= from[0] && x <= to[0] && z >= from[2] && z <= to[2] && y >= from[1] && y <= roof;
        if (inside || built.includes(world.getBlock(x, y - 1, z))) wrong.push(`${x},${y},${z}`);
      }
    }
    sim.setTime(DAY);
    sim.tick([beside], view);
  }
  return { wrong, creatures: seen.size };
}
