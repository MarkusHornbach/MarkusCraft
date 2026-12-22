// Chunk data layout and coordinate helpers.
import { CHUNK_SIZE, CHUNK_VOLUME } from '../game/config';

export interface Chunk {
  readonly cx: number;
  readonly cz: number;
  /** Block ids, index `x + z*16 + y*256` (see `blockIndex`). */
  readonly blocks: Uint8Array;
  /**
   * Light per cell in the layout of `blocks` (see `packLight`), or null until the chunk is
   * lit. It follows from the blocks and is never saved.
   */
  light: Uint8Array | null;
  /** True once a mesh for the current block data has been handed to the renderer. */
  meshed: boolean;
  /**
   * Stamp of the last change of a block or a light value in the chunk (`World.stamp`): a
   * reader that worked something out from both works it out again when it differs (Trial 1d).
   */
  changed: number;
}

const LAYER = CHUNK_SIZE * CHUNK_SIZE;

/** Index of a block inside a chunk's array, from chunk-local coordinates. */
export function blockIndex(lx: number, y: number, lz: number): number {
  return lx + lz * CHUNK_SIZE + y * LAYER;
}

export function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

/** Chunk coordinate containing a world block coordinate (correct for negatives). */
export function toChunkCoord(v: number): number {
  return Math.floor(v / CHUNK_SIZE);
}

/** Chunk-local coordinate 0..15 of a world block coordinate (correct for negatives). */
export function toLocalCoord(v: number): number {
  return ((v % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
}

export function createChunk(cx: number, cz: number, blocks?: Uint8Array): Chunk {
  const data = blocks ?? new Uint8Array(CHUNK_VOLUME);
  if (data.length !== CHUNK_VOLUME) throw new Error('Chunk data has the wrong size');
  return { cx, cz, blocks: data, light: null, meshed: false, changed: 0 };
}
