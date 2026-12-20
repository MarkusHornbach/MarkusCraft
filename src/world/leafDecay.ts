// Leaf decay: which generated leaves lose their tree when a log is broken (Camp 1a). Pure.
import { WORLD_HEIGHT } from '../game/config';
import { BLOCK_NEEDS_SUPPORT, Block } from './blocks';
import { blockIndex, chunkKey, toChunkCoord, toLocalCoord } from './chunk';
import { TREE_CANOPY_RADIUS } from './generation/trees';

/** Read access to blocks (a world, or a room host's far reader). */
export interface LeafReader {
  getBlock(x: number, y: number, z: number): number;
}

/** Leaf y minus log y: a canopy reaches two layers below the log and one above it. */
const LEAF_BELOW = 2;
const LEAF_ABOVE = 1;

/**
 * Whether any log keeps the leaf at (x, y, z) alive: one within the generator's canopy box
 * (horizontal reach `TREE_CANOPY_RADIUS`, log y minus leaf y in [-1, +2]), the inverse of the
 * candidate box. The broken cell no longer counts as a log.
 */
function heldByLog(
  reader: LeafReader,
  x: number,
  y: number,
  z: number,
  bx: number,
  by: number,
  bz: number,
): boolean {
  const r = TREE_CANOPY_RADIUS;
  const top = Math.min(y + LEAF_BELOW, WORLD_HEIGHT - 1);
  for (let ly = Math.max(y - LEAF_ABOVE, 0); ly <= top; ly++) {
    for (let lz = z - r; lz <= z + r; lz++) {
      for (let lx = x - r; lx <= x + r; lx++) {
        if (lx === bx && ly === by && lz === bz) continue;
        if (reader.getBlock(lx, ly, lz) === Block.LOG) return true;
      }
    }
  }
  return false;
}

/**
 * The leaves that decay after the log at (bx, by, bz) is removed, as flat x, y, z triples in
 * the order y, then z, then x ascending. The reader still shows the log; it is treated as gone.
 * A leaf stays if `keep` says so (a placed leaf, a protected or story cell), if a torch stands
 * on it, or if another log still holds it (no flood fill: the generator's box, no orphans).
 */
export function decayedLeaves(
  reader: LeafReader,
  bx: number,
  by: number,
  bz: number,
  keep: (x: number, y: number, z: number) => boolean,
): number[] {
  const out: number[] = [];
  const r = TREE_CANOPY_RADIUS;
  const bottom = Math.max(by - LEAF_BELOW, 0);
  const top = Math.min(by + LEAF_ABOVE, WORLD_HEIGHT - 1);
  for (let y = bottom; y <= top; y++) {
    for (let z = bz - r; z <= bz + r; z++) {
      for (let x = bx - r; x <= bx + r; x++) {
        if (reader.getBlock(x, y, z) !== Block.LEAVES) continue;
        if (keep(x, y, z)) continue;
        if (y + 1 < WORLD_HEIGHT && BLOCK_NEEDS_SUPPORT[reader.getBlock(x, y + 1, z)] === 1) {
          continue;
        }
        if (heldByLog(reader, x, y, z, bx, by, bz)) continue;
        out.push(x, y, z);
      }
    }
  }
  return out;
}

/** Whether a cell has a recorded edit (a placed block): `World.edits` keeps them for ever. */
export function isEditedCell(
  edits: ReadonlyMap<string, ReadonlyMap<number, number>>,
  x: number,
  y: number,
  z: number,
): boolean {
  const chunk = edits.get(chunkKey(toChunkCoord(x), toChunkCoord(z)));
  return chunk !== undefined && chunk.has(blockIndex(toLocalCoord(x), y, toLocalCoord(z)));
}
