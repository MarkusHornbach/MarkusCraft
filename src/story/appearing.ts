// Appearing blocks (Trial 1a): cells of a story that hold another block while a condition holds. Pure.
import { APPEARING_RECALL_MS } from '../game/config';
import { playerIntersectsBlock } from '../player/physics';
import { isLever, isSolid } from '../world/blocks';
import type { CellBox } from './areas';
import type { Condition } from './conditions';
import { type StartAt, type StoryLayout, overlayBlockAt, refCell } from './layout';
import type { Cell3 } from './templates/template';

/**
 * While `when` holds (world leaves only) the cells hold `block` (0 is air: a door that
 * opens), else what the story's template has there. `at` is a cell, a box, or a marker (all
 * its cells).
 */
export interface StoryAppearing {
  readonly id: string;
  readonly at: StartAt | CellBox;
  readonly block: number;
  readonly when: Condition;
}

/** The cells of an entry (y, z, x ascending), or null for an unknown marker. */
export function appearingCells(entry: StoryAppearing, layout: StoryLayout): Cell3[] | null {
  const at = entry.at;
  let box: CellBox;
  if (typeof at === 'string') {
    const marker = layout.markers.get(at);
    if (!marker) return null;
    box = marker;
  } else if ('from' in at) {
    box = at;
  } else {
    const cell = refCell(at, layout);
    return cell ? [cell] : null;
  }
  const lo = [0, 1, 2].map((k) => Math.min(box.from[k], box.to[k]));
  const hi = [0, 1, 2].map((k) => Math.max(box.from[k], box.to[k]));
  const out: Cell3[] = [];
  for (let y = lo[1]; y <= hi[1]; y++)
    for (let z = lo[2]; z <= hi[2]; z++) for (let x = lo[0]; x <= hi[0]; x++) out.push([x, y, z]);
  return out;
}

/** A block to set (the shape of the action layer's `BlockChange`). */
export interface AppearingChange {
  x: number;
  y: number;
  z: number;
  id: number;
}

interface Entry {
  readonly when: Condition;
  readonly block: number;
  readonly cells: readonly Cell3[];
  /** What the template has in each cell. */
  readonly base: readonly number[];
  /** The condition's value at the last look; null before the first (after a load). */
  last: boolean | null;
  /** A cell still waits for a player to leave it. */
  waiting: boolean;
  /** Story 3 A2: cells that turned solid lately: what they held before, and since when. */
  readonly shut: Map<number, number>;
  shutMs: number;
}

/**
 * The appearing blocks of a running story. `changes` compares the conditions with the last
 * look and lists the cells to set; the first look after a load brings every cell in line.
 * Between changes a look costs one condition per entry and reads no block.
 */
export class AppearingBlocks {
  private readonly entries: Entry[];

  constructor(list: readonly StoryAppearing[], layout: StoryLayout) {
    this.entries = list.map((a) => {
      const cells = appearingCells(a, layout) ?? [];
      return {
        when: a.when,
        block: a.block,
        cells,
        base: cells.map(([x, y, z]) => overlayBlockAt(layout, x, y, z) ?? 0),
        last: null,
        waiting: false,
        shut: new Map(),
        shutMs: -Infinity,
      };
    });
  }

  /**
   * The cells to set now. `read` gives the block a cell holds, also in a chunk that is not
   * loaded. A solid block never appears in a cell one of `players` (feet) stands in: that
   * cell waits for the next look. Story 3 A2, with `nowMs`: a guest is seen late, so for a moment
   * after a cell turned solid it gives way again to a player who turns out to stand in it.
   */
  changes(
    holds: (rule: Condition) => boolean,
    read: (x: number, y: number, z: number) => number | null,
    players: readonly { readonly x: number; readonly y: number; readonly z: number }[],
    nowMs: number | null = null,
  ): AppearingChange[] {
    const out: AppearingChange[] = [];
    for (const e of this.entries) {
      const on = holds(e.when);
      if (on === e.last && !e.waiting && !(nowMs !== null && this.caught(e, players, nowMs)))
        continue;
      e.last = on;
      e.waiting = false;
      e.cells.forEach(([x, y, z], i) => {
        const have = read(x, y, z) ?? e.base[i];
        // Story 3 B6a: a lever that no other block takes the place of stays as a player set it.
        const lever = isLever(e.base[i]) && isLever(have);
        const want = on ? e.block : lever ? have : e.base[i];
        const inside = (): boolean => players.some((p) => playerIntersectsBlock(p, x, y, z));
        const before = e.shut.get(i);
        if (have === want) {
          if (before === undefined || !inside()) return;
          e.shut.delete(i);
          e.waiting = true;
          out.push({ x, y, z, id: before });
          return;
        }
        if (isSolid(want) && !isSolid(have)) {
          if (inside()) {
            e.waiting = true;
            return;
          }
          if (nowMs !== null) {
            e.shut.set(i, have);
            e.shutMs = nowMs;
          }
        } else {
          e.shut.delete(i);
        }
        out.push({ x, y, z, id: want });
      });
    }
    return out;
  }

  /** Whether a player stands in a cell that turned solid within `APPEARING_RECALL_MS`. */
  private caught(
    e: Entry,
    players: readonly { readonly x: number; readonly y: number; readonly z: number }[],
    nowMs: number,
  ): boolean {
    if (e.shut.size === 0) return false;
    if (nowMs - e.shutMs > APPEARING_RECALL_MS) {
      e.shut.clear();
      return false;
    }
    for (const i of e.shut.keys())
      if (players.some((p) => playerIntersectsBlock(p, ...e.cells[i]))) return true;
    return false;
  }
}
