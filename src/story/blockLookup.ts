// Story 1a: the block reader of `blockAt` conditions over a world, with markers resolved; Story rooms a: anywhere.
import { CHUNK_SIZE, WORLD_HEIGHT } from '../game/config';
import { Block } from '../world/blocks';
import { blockIndex, chunkKey, toChunkCoord, toLocalCoord } from '../world/chunk';
import { generateChunk } from '../world/generation/terrain';
import type { WorldGen } from '../world/generation/worldOptions';
import { type BlockLookup, type CellRef, type Condition, eachCondition } from './conditions';
import { type StoryLayout, overlayBlockAt, refCell } from './layout';
import type { StorySign } from './signs';
import type { Trigger } from './triggers';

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

/** The block recorded as an edit of cell (x, y, z), or undefined. */
export function editAt(
  edits: ReadonlyMap<string, ReadonlyMap<number, number>>,
  x: number,
  y: number,
  z: number,
): number | undefined {
  return edits
    .get(chunkKey(toChunkCoord(x), toChunkCoord(z)))
    ?.get(blockIndex(toLocalCoord(x), y, toLocalCoord(z)));
}

/**
 * Trial 1a: a story cell's block whether its chunk is loaded or not, without generating: the
 * loaded block, else the recorded edit, else what the story's template has; null elsewhere.
 */
export function storyCell(
  world: BlockSource & { readonly edits?: ReadonlyMap<string, ReadonlyMap<number, number>> },
  layout: StoryLayout | null,
  x: number,
  y: number,
  z: number,
): number | null {
  if (!world.hasChunk || world.hasChunk(toChunkCoord(x), toChunkCoord(z))) {
    return world.getBlock(x, y, z);
  }
  const edit = world.edits ? editAt(world.edits, x, y, z) : undefined;
  return edit ?? (layout ? overlayBlockAt(layout, x, y, z) : null);
}

/** What `StoryBlocks` reads of a world: its loaded chunks, its recorded edits, its terrain. */
export interface StoryBlockWorld {
  readonly seed: number;
  readonly gen: WorldGen;
  readonly edits: ReadonlyMap<string, ReadonlyMap<number, number>>;
  getChunk(cx: number, cz: number): { readonly blocks: Uint8Array } | undefined;
}

/** The cells a story's `blockAt` leaves name (triggers and sign texts), markers resolved. */
export function blockAtCells(
  story: { readonly triggers: readonly Trigger[]; readonly signs?: readonly StorySign[] },
  layout: StoryLayout,
): [number, number, number][] {
  const out = new Map<string, [number, number, number]>();
  const visit = (rule: Condition): void =>
    eachCondition(rule, (r) => {
      if (!('blockAt' in r)) return;
      const cell = typeof r.blockAt === 'string' ? refCell(r.blockAt, layout) : r.blockAt;
      if (cell) out.set(cell.join(','), [cell[0], cell[1], cell[2]]);
    });
  for (const t of story.triggers) visit(t.when);
  for (const sign of story.signs ?? []) for (const text of sign.texts) if (text.if) visit(text.if);
  return [...out.values()];
}

/**
 * Story rooms a (6.3, decision 11): `blockAt` for a room's host, anywhere in the world: the
 * loaded chunk if there is one, else the cell's recorded edit, else its generated block. A
 * chunk is generated once for the story's cells in it (they are kept, the chunk dropped),
 * never through `FarReader`'s cache shared with the creatures. `generated` counts chunk
 * generations.
 */
export class StoryBlocks implements BlockLookup {
  /** Chunk generations so far (at most one per distinct chunk of the story's cells). */
  generated = 0;
  /** The generated block of each cell looked up or named by the story, by `x,y,z`. */
  private readonly terrain = new Map<string, number>();
  /** The story's cells per chunk key, generated together. */
  private readonly named = new Map<string, [number, number, number][]>();

  constructor(
    private readonly world: StoryBlockWorld,
    private readonly layout: StoryLayout | null,
    cells: readonly (readonly [number, number, number])[] = [],
  ) {
    for (const c of cells) {
      const key = chunkKey(toChunkCoord(c[0]), toChunkCoord(c[2]));
      const list = this.named.get(key) ?? [];
      list.push([c[0], c[1], c[2]]);
      this.named.set(key, list);
    }
  }

  blockAt(at: CellRef): number | null {
    const cell = typeof at === 'string' ? (this.layout ? refCell(at, this.layout) : null) : at;
    if (!cell) return null;
    const [x, y, z] = cell;
    if (y >= WORLD_HEIGHT) return Block.AIR;
    if (y < 0) return Block.BEDROCK;
    const cx = toChunkCoord(x);
    const cz = toChunkCoord(z);
    const index = blockIndex(toLocalCoord(x), y, toLocalCoord(z));
    const loaded = this.world.getChunk(cx, cz);
    if (loaded) return loaded.blocks[index];
    const key = chunkKey(cx, cz);
    const edit = this.world.edits.get(key)?.get(index);
    if (edit !== undefined) return edit;
    const cellKey = `${x},${y},${z}`;
    const known = this.terrain.get(cellKey);
    if (known !== undefined) return known;
    const blocks = generateChunk(this.world.seed, cx, cz, this.world.gen);
    this.generated++;
    for (const [nx, ny, nz] of this.named.get(key) ?? []) {
      if (ny < 0 || ny >= WORLD_HEIGHT) continue;
      this.terrain.set(
        `${nx},${ny},${nz}`,
        blocks[blockIndex(toLocalCoord(nx), ny, toLocalCoord(nz))],
      );
    }
    this.terrain.set(cellKey, blocks[index]);
    return blocks[index];
  }
}
