// Story 3 H3: a room that got its roof, what stands at home, food in a chest, kept between edits. Pure.
import { CHUNK_SIZE } from '../game/config';
import { foodCount } from '../hunting/foodLimit';
import { isSolid } from '../world/blocks';
import type { BlockState } from '../world/blockState';
import { chunkKey, toChunkCoord } from '../world/chunk';
import { type CellBox, inBox, normalBox } from './areas';
import type { PlaceLookup } from './conditions';
import type { StoryLayout } from './layout';
import type { Cell3 } from './templates/template';

/** The edits of a world by chunk: block ids by index in the chunk. */
type Edits = ReadonlyMap<string, ReadonlyMap<number, number>>;

/** The stored block states of a world by chunk: only what somebody changed is stored. */
type States = ReadonlyMap<string, ReadonlyMap<number, BlockState>>;

interface Larder {
  readonly boxes: readonly CellBox[];
  readonly most: number;
}

interface Roof {
  /** The cells looked at: those above the marker's. */
  readonly box: CellBox;
  readonly count: number;
}

interface Home {
  readonly boxes: readonly CellBox[];
  readonly blocks: ReadonlySet<number>;
}

/**
 * The answers of `covered`, `blockIn` and `foodIn` leaves. Each is worked out when first asked and again
 * only after an edit in its box (`noteEdits`, from the session that sets the blocks; a changed
 * chest: `noteStates`). What a player placed or put away is read from the world's records, so it counts in unloaded chunks too and the
 * land is never scanned.
 */
export class StoryPlaces implements PlaceLookup {
  /** Counter for tests: answers worked out. */
  scans = 0;
  private readonly roofs = new Map<string, Roof>();
  private readonly homes = new Map<string, Home>();
  private readonly larders = new Map<string, Larder>();
  private readonly own: ReadonlySet<string>;

  constructor(
    private readonly layout: StoryLayout,
    /** The block of a cell, also in a chunk that is not loaded; null: unknown. */
    private readonly cell: (x: number, y: number, z: number) => number | null,
    private readonly edits: () => Edits | undefined,
    /** Cells the story itself fills (`appearing`): no player placed what stands there. */
    own: readonly Cell3[] = [],
    private readonly states: () => States | undefined = () => undefined,
  ) {
    this.own = new Set(own.map(String));
  }

  coveredCells(marker: string, up: number): number {
    const key = `${marker} ${up}`;
    const known = this.roofs.get(key);
    if (known) return known.count;
    const cells = this.layout.markers.get(marker);
    if (!cells) return 0;
    this.scans++;
    const [x0, y0, z0] = cells.from;
    const [x1, y1, z1] = cells.to;
    let count = 0;
    let unknown = false;
    for (let y = y0; y <= y1; y++) {
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          for (let k = 1; k <= up; k++) {
            const id = this.cell(x, y + k, z);
            if (id === null) unknown = true;
            else if (isSolid(id)) {
              count++;
              break;
            }
          }
        }
      }
    }
    // A cell of an unloaded chunk may turn out to be a block: asked again until all is known.
    if (!unknown)
      this.roofs.set(key, { box: { from: [x0, y0 + 1, z0], to: [x1, y1 + up, z1] }, count });
    return count;
  }

  blockIn(area: string, block: number): boolean {
    let home = this.homes.get(area);
    if (!home) {
      const boxes = this.layout.areas.find((a) => a.id === area)?.boxes.map(normalBox) ?? [];
      home = { boxes, blocks: this.placedIn(boxes) };
      this.homes.set(area, home);
    }
    return home.blocks.has(block);
  }

  foodIn(area: string): number {
    let larder = this.larders.get(area);
    if (!larder) {
      const boxes = this.layout.areas.find((a) => a.id === area)?.boxes.map(normalBox) ?? [];
      larder = { boxes, most: this.mostFood(boxes) };
      this.larders.set(area, larder);
    }
    return larder.most;
  }

  /** Block states were set (a chest's slots): what `foodIn` found there may be stale. */
  noteStates(cells: readonly { readonly x: number; readonly y: number; readonly z: number }[]) {
    if (this.larders.size === 0) return;
    for (const { x, y, z } of cells)
      for (const [key, larder] of this.larders)
        if (larder.boxes.some((b) => inBox(b, x, y, z))) this.larders.delete(key);
  }

  /** Blocks were set: the answers whose box holds one of them are worked out again when asked. */
  noteEdits(cells: readonly { readonly x: number; readonly y: number; readonly z: number }[]) {
    // A chest that is broken takes its contents along.
    this.noteStates(cells);
    if (this.roofs.size === 0 && this.homes.size === 0) return;
    for (const { x, y, z } of cells) {
      for (const [key, roof] of this.roofs) if (inBox(roof.box, x, y, z)) this.roofs.delete(key);
      for (const [key, home] of this.homes)
        if (home.boxes.some((b) => inBox(b, x, y, z))) this.homes.delete(key);
    }
  }

  private placedIn(boxes: readonly CellBox[]): Set<number> {
    this.scans++;
    const out = new Set<number>();
    eachRecorded(this.edits(), boxes, (id, x, y, z) => {
      if (!this.own.has(`${x},${y},${z}`)) out.add(id);
    });
    return out;
  }

  private mostFood(boxes: readonly CellBox[]): number {
    this.scans++;
    let most = 0;
    eachRecorded(this.states(), boxes, (state) => {
      most = Math.max(most, foodCount(state.slots));
    });
    return most;
  }
}

/** What a world has recorded by chunk and index in the chunk, for the cells of some boxes. */
function eachRecorded<T>(
  records: ReadonlyMap<string, ReadonlyMap<number, T>> | undefined,
  boxes: readonly CellBox[],
  visit: (value: T, x: number, y: number, z: number) => void,
): void {
  if (!records) return;
  for (const b of boxes) {
    for (let cz = toChunkCoord(b.from[2]); cz <= toChunkCoord(b.to[2]); cz++) {
      for (let cx = toChunkCoord(b.from[0]); cx <= toChunkCoord(b.to[0]); cx++) {
        for (const [i, value] of records.get(chunkKey(cx, cz)) ?? []) {
          // The inverse of `blockIndex`.
          const x = cx * CHUNK_SIZE + (i % CHUNK_SIZE);
          const z = cz * CHUNK_SIZE + (Math.floor(i / CHUNK_SIZE) % CHUNK_SIZE);
          const y = Math.floor(i / (CHUNK_SIZE * CHUNK_SIZE));
          if (inBox(b, x, y, z)) visit(value, x, y, z);
        }
      }
    }
  }
}
