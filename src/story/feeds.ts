// Feeding a fire bowl (Story 3 H4): a cell that takes a block, uses it up and changes flags. Pure.
import { type CellBox, inBox } from './areas';
import type { Condition } from './conditions';
import type { StoryLayout } from './layout';

/**
 * While `when` holds, a `block` placed into one of the marker's cells is used up: the cell stays
 * as it was and the flags change. Else the cells take nothing: they lie in a protected area. The
 * fire itself is an appearing block (`Story.appearing`) that reads the flags.
 */
export interface StoryFeed {
  /** A marker: all its cells take the block. */
  readonly at: string;
  readonly block: number;
  readonly when: Condition;
  readonly sets?: readonly string[];
  readonly clears?: readonly string[];
}

/** The cells of a feed; null for an unknown marker. */
export function feedCells(feed: StoryFeed, layout: StoryLayout): CellBox | null {
  return layout.markers.get(feed.at) ?? null;
}

/** The feed that takes `block` in a cell now, or null. */
export function feedAt(
  feeds: readonly StoryFeed[],
  layout: StoryLayout,
  cell: { readonly x: number; readonly y: number; readonly z: number },
  block: number,
  holds: (rule: Condition) => boolean,
): StoryFeed | null {
  for (const feed of feeds) {
    const cells = feedCells(feed, layout);
    if (feed.block !== block || !cells || !inBox(cells, cell.x, cell.y, cell.z)) continue;
    if (holds(feed.when)) return feed;
  }
  return null;
}
