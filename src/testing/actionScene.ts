// Test helper: a small world of cells, a scene with a player on a stone floor and seeded random actions.
import { HOTBAR_SLOTS } from '../game/config';
import { EMPTY_PROGRESS } from '../progress/progress';
import { randInt } from '../util/rng';
import { Block } from '../world/blocks';
import type { Action } from '../actions/actions';
import type { ActionContext } from '../actions/apply';
import { createPlayerRecord } from '../actions/playerRecord';

/** A small world as a map of cells; everything else is air, bedrock below y 0. */
export class Cells {
  readonly cells = new Map<string, number>();
  sets = 0;
  getBlock(x: number, y: number, z: number): number {
    if (y < 0) return Block.BEDROCK;
    return this.cells.get(`${x},${y},${z}`) ?? Block.AIR;
  }
  setBlock(x: number, y: number, z: number, id: number): boolean {
    this.sets++;
    this.cells.set(`${x},${y},${z}`, id);
    return true;
  }
}

/** A stone floor at y 9; the player stands on it at the origin (feet at y 10). */
export function scene(): { world: Cells; ctx: ActionContext } {
  const world = new Cells();
  for (let z = -8; z <= 8; z++) for (let x = -8; x <= 8; x++) world.setBlock(x, 9, z, Block.STONE);
  world.sets = 0;
  const pose = { x: 0.5, y: 10, z: 0.5 };
  return {
    world,
    ctx: {
      world,
      mode: 'creative',
      pose,
      record: createPlayerRecord('creative'),
      players: [pose],
      progress: EMPTY_PROGRESS,
    },
  };
}

export function randomAction(rng: () => number): Action {
  const coord = (): number => randInt(rng, 16) - 8;
  const y = (): number => randInt(rng, 8) + 6;
  switch (randInt(rng, 3)) {
    case 0:
      return { kind: 'selectSlot', slot: randInt(rng, HOTBAR_SLOTS) };
    case 1:
      return { kind: 'break', x: coord(), y: y(), z: coord() };
    default:
      return { kind: 'place', x: coord(), y: y(), z: coord(), slot: randInt(rng, HOTBAR_SLOTS) };
  }
}
