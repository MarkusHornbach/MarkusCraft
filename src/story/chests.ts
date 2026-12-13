// Story chests (Story 1a): a story's chests with fixed contents, derived like generated loot.
import { CHEST_SLOTS } from '../game/config';
import type { ChestState, StateStack } from '../world/blockState';
import { type StartAt, type StoryLayout, refCell } from './layout';

/**
 * A story's chest: the chest block at `at` (a cell, or a marker's lowest cell) holds `items`
 * in slot order until the player changes it; then the chunk's saved state counts.
 */
export interface StoryChest {
  readonly id: string;
  readonly at: StartAt;
  readonly items: readonly StateStack[];
}

/** A story chest's cell, or null for an unknown marker (`checkStory` refuses it). */
export function storyChestCell(
  chest: StoryChest,
  layout: StoryLayout,
): readonly [number, number, number] | null {
  return refCell(chest.at, layout);
}

/** A chest state with the items in slot order (at most `CHEST_SLOTS`; extras are dropped). */
export function chestContents(items: readonly StateStack[]): ChestState {
  const slots: (StateStack | null)[] = new Array<StateStack | null>(CHEST_SLOTS).fill(null);
  items.slice(0, CHEST_SLOTS).forEach((s, i) => (slots[i] = { item: s.item, count: s.count }));
  return Object.freeze({ kind: 'chest', slots: Object.freeze(slots) });
}

/** The story chests by cell (`x,y,z`); a later chest on the same cell is ignored. */
export class StoryChestIndex {
  private readonly byCell = new Map<string, { chest: StoryChest; state: ChestState }>();

  constructor(chests: readonly StoryChest[], layout: StoryLayout) {
    for (const chest of chests) {
      const cell = storyChestCell(chest, layout);
      if (!cell) continue;
      const key = `${cell[0]},${cell[1]},${cell[2]}`;
      if (!this.byCell.has(key)) this.byCell.set(key, { chest, state: chestContents(chest.items) });
    }
  }

  get size(): number {
    return this.byCell.size;
  }

  /** The derived contents of the story chest in cell (x, y, z), or null. */
  contentsAt(x: number, y: number, z: number): ChestState | null {
    return this.byCell.get(`${x},${y},${z}`)?.state ?? null;
  }

  /** The story chest in cell (x, y, z), or null. */
  chestAt(x: number, y: number, z: number): StoryChest | null {
    return this.byCell.get(`${x},${y},${z}`)?.chest ?? null;
  }
}
