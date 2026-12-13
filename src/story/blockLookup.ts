// Story 1a: the block reader of `blockAt` conditions over a world, with markers resolved.
import { CHUNK_SIZE } from '../game/config';
import type { BlockLookup, CellRef } from './conditions';
import { type StoryLayout, refCell } from './layout';

/** The parts of a world the reader needs; without `hasChunk` every chunk counts as loaded. */
export interface BlockSource {
  getBlock(x: number, y: number, z: number): number;
  hasChunk?(cx: number, cz: number): boolean;
}

/**
 * A `BlockLookup` over `world`: a cell, or a marker of `layout` (its lowest cell); null for
 * an unknown marker or an unloaded chunk.
 */
export function blockLookup(world: BlockSource, layout: StoryLayout | null): BlockLookup {
  return {
    blockAt: (at: CellRef) => {
      const cell = typeof at === 'string' ? (layout ? refCell(at, layout) : null) : at;
      if (!cell) return null;
      const [x, y, z] = cell;
      const cx = Math.floor(x / CHUNK_SIZE);
      const cz = Math.floor(z / CHUNK_SIZE);
      if (world.hasChunk && !world.hasChunk(cx, cz)) return null;
      return world.getBlock(x, y, z);
    },
  };
}
