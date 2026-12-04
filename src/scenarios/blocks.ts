// The blocks of a scenario's world before it is loaded: generated terrain plus placements.
import { WORLD_HEIGHT } from '../game/config';
import { BLOCK_SOLID, Block } from '../world/blocks';
import { blockIndex, chunkKey, toChunkCoord, toLocalCoord } from '../world/chunk';
import { generateChunk } from '../world/generation/terrain';
import type { WorldGen } from '../world/generation/worldOptions';

/**
 * Reads blocks as a world would show them with these edits, generating chunks on demand.
 * Used to resolve a scenario (the surface, the checks) without a `World`.
 */
export class ScenarioBlocks {
  private readonly chunks = new Map<string, Uint8Array>();

  constructor(
    private readonly seed: number,
    private readonly gen: WorldGen,
    readonly edits: Map<string, Map<number, number>> = new Map(),
  ) {}

  get(x: number, y: number, z: number): number {
    if (y >= WORLD_HEIGHT) return Block.AIR;
    if (y < 0) return Block.BEDROCK;
    const cx = toChunkCoord(x);
    const cz = toChunkCoord(z);
    const key = chunkKey(cx, cz);
    const index = blockIndex(toLocalCoord(x), y, toLocalCoord(z));
    const edited = this.edits.get(key)?.get(index);
    if (edited !== undefined) return edited;
    let blocks = this.chunks.get(key);
    if (!blocks) {
      blocks = generateChunk(this.seed, cx, cz, this.gen);
      this.chunks.set(key, blocks);
    }
    return blocks[index];
  }

  /** Records an edit (the edit map is what the world loads). */
  set(x: number, y: number, z: number, id: number): void {
    const key = chunkKey(toChunkCoord(x), toChunkCoord(z));
    let chunk = this.edits.get(key);
    if (!chunk) {
      chunk = new Map();
      this.edits.set(key, chunk);
    }
    chunk.set(blockIndex(toLocalCoord(x), y, toLocalCoord(z)), id);
  }

  isSolid(x: number, y: number, z: number): boolean {
    return BLOCK_SOLID[this.get(x, y, z)] === 1;
  }

  /** Y of the highest block that is neither air nor leaves (as `World.surfaceY`), or -1. */
  surfaceY(x: number, z: number): number {
    for (let y = WORLD_HEIGHT - 1; y >= 0; y--) {
      const id = this.get(x, y, z);
      if (id !== Block.AIR && id !== Block.LEAVES) return y;
    }
    return -1;
  }
}
