// The story overlay of generator 5 (Kit 1a frame, Kit 1b stamping): what a story lays over its base.
import { CHUNK_SIZE, WORLD_HEIGHT } from '../game/config';
import { BLOCK_SOLID, Block } from '../world/blocks';
import type { CellBox } from './areas';
import type { StoryLayout } from './layout';
import { stampChunk } from './templates/stamp';

/** What the fill asks the base terrain: its surface and what grows there. */
export interface FillGround {
  heightAt(x: number, z: number): number;
  isGrass(x: number, z: number): boolean;
  isRock(x: number, z: number): boolean;
}

/** Earth under the grass where a cave's mouth is closed. */
const FILL_EARTH = 3;

/**
 * Writes the story's blocks into a base chunk's block data, before lighting (plan 6.8): the
 * filled ground (Story 3 H7), then the layout's placed templates (Kit 1b). A story without
 * either changes nothing.
 */
export function applyOverlay(
  layout: StoryLayout,
  cx: number,
  cz: number,
  blocks: Uint8Array,
  ground: FillGround,
): void {
  for (const box of layout.filled) fillCaves(box, cx, cz, blocks, ground);
  if (layout.placed.length > 0) stampChunk(layout.placed, cx, cz, blocks);
}

/** Closes every cave in the box's part of a chunk, up to the land's own surface. */
function fillCaves(
  { from, to }: CellBox,
  cx: number,
  cz: number,
  blocks: Uint8Array,
  ground: FillGround,
): void {
  const x0 = cx * CHUNK_SIZE;
  const z0 = cz * CHUNK_SIZE;
  const layer = CHUNK_SIZE * CHUNK_SIZE;
  for (let z = Math.max(from[2], z0); z <= Math.min(to[2], z0 + CHUNK_SIZE - 1); z++) {
    for (let x = Math.max(from[0], x0); x <= Math.min(to[0], x0 + CHUNK_SIZE - 1); x++) {
      const column = x - x0 + (z - z0) * CHUNK_SIZE;
      const top = ground.heightAt(x, z);
      for (let y = Math.max(0, from[1]); y <= Math.min(to[1], top, WORLD_HEIGHT - 1); y++) {
        const at = column + y * layer;
        if (BLOCK_SOLID[blocks[at]] === 1) continue;
        // A mouth is closed as the land around it looks.
        if (y <= top - FILL_EARTH || ground.isRock(x, z)) blocks[at] = Block.STONE;
        else if (!ground.isGrass(x, z)) blocks[at] = Block.SAND;
        else blocks[at] = y === top ? Block.GRASS : Block.DIRT;
      }
    }
  }
}
