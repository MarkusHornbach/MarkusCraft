// The areas a story keeps free of natural camps: animals (`campsKeepOut`), enemies (`enemiesKeepOut`).
import { type CellBox, inBox } from '../story/areas';
import type { TerrainSource } from '../world/generation/terrain';
import { TerrainV5 } from '../world/generation/terrainV5';

/** The boxes of the areas a world's story names in `field`; none in any other world. */
export function keepOutOf(
  terrain: TerrainSource,
  field: 'campsKeepOut' | 'enemiesKeepOut',
): readonly CellBox[] {
  if (!(terrain instanceof TerrainV5)) return [];
  const ids = terrain.story[field];
  if (!ids) return [];
  return terrain.layout.areas.filter((a) => ids.includes(a.id)).flatMap((a) => a.boxes);
}

/** Whether a camp's centre column lies in one of the boxes, at any height. */
export function isKeptOut(boxes: readonly CellBox[], x: number, z: number): boolean {
  return boxes.some((b) => inBox(b, x, b.from[1], z));
}
