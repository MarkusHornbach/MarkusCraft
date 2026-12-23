// Where a player stands when it respawns at its campfire (Camp 1b). Pure.
import { WORLD_HEIGHT } from '../game/config';
import { BLOCK_SOLID, Block } from '../world/blocks';

/** The blocks around the campfire; cells of unloaded chunks must read as they would be. */
export interface StandReader {
  getBlock(x: number, y: number, z: number): number;
}

/** A feet position (cell centre, feet on the cell's floor). */
export interface Stand {
  x: number;
  y: number;
  z: number;
}

/** Offsets tried in order: the four sides (N, E, S, W), the four corners, then the cell itself. */
const ORDER: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
  [1, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
  [0, 0],
];

/** Free: feet and head cells neither solid nor water, and a solid cube below. */
function freeToStand(reader: StandReader, x: number, y: number, z: number): boolean {
  if (y < 1 || y + 1 >= WORLD_HEIGHT) return false;
  for (const dy of [0, 1]) {
    const id = reader.getBlock(x, y + dy, z);
    if (BLOCK_SOLID[id] === 1 || id === Block.WATER) return false;
  }
  return BLOCK_SOLID[reader.getBlock(x, y - 1, z)] === 1;
}

/**
 * Where a player bound to the campfire in `cell` wakes: beside it if it still stands and has
 * room; null (also without a binding): at the world start.
 */
export function campfireStand(
  cell: readonly [number, number, number] | null,
  reader: StandReader,
): Stand | null {
  if (!cell || reader.getBlock(cell[0], cell[1], cell[2]) !== Block.CAMPFIRE) return null;
  return respawnStand(cell, reader);
}

/**
 * The first free standing cell beside the campfire in `cell`, in a fixed order; null if none
 * is free (the caller falls back to the world start).
 */
export function respawnStand(
  cell: readonly [number, number, number],
  reader: StandReader,
): Stand | null {
  const [cx, cy, cz] = cell;
  for (const [dx, dz] of ORDER) {
    if (freeToStand(reader, cx + dx, cy, cz + dz))
      return { x: cx + dx + 0.5, y: cy, z: cz + dz + 0.5 };
  }
  return null;
}
