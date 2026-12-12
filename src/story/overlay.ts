// The story overlay of generator 5 (Kit 1a frame, Kit 1b stamping): what a story lays over its base.
import type { StoryLayout } from './layout';
import { stampChunk } from './templates/stamp';

/**
 * Writes the story's blocks into a base chunk's block data, before lighting (plan 6.8): the
 * layout's placed templates (Kit 1b). A story without placements changes nothing.
 */
export function applyOverlay(
  layout: StoryLayout,
  cx: number,
  cz: number,
  blocks: Uint8Array,
): void {
  if (layout.placed.length > 0) stampChunk(layout.placed, cx, cz, blocks);
}
