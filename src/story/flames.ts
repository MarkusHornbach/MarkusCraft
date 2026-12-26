// One flame for several cups (Story 3 A2): a block set in one cup empties the others in the same step. Pure.
import type { StoryLayout } from './layout';
import type { Cell3 } from './templates/template';

/**
 * Of the `cups` (markers of one open cell each) at most one holds a `block`: whoever sets one
 * empties the others, and what stood there is used up. Nothing is saved for it: the cups
 * themselves say what burns.
 */
export interface StoryOneFlame {
  readonly cups: readonly string[];
  readonly block: number;
}

/** The cells of the cups, in their order; a cup without a known marker is left out. */
export function cupCells(flame: StoryOneFlame, layout: StoryLayout): Cell3[] {
  return flame.cups.flatMap((cup) => {
    const cell = layout.markers.get(cup)?.from;
    return cell ? [cell] : [];
  });
}

/** The other cups that hold `block` when it is set into the cup at `cell`; none beside a cup. */
export function cupsGoingOut(
  flames: readonly StoryOneFlame[],
  layout: StoryLayout,
  cell: Cell3,
  block: number,
  read: (x: number, y: number, z: number) => number | null,
): readonly Cell3[] {
  const same = (c: Cell3): boolean => c.every((v, k) => v === cell[k]);
  for (const flame of flames) {
    if (flame.block !== block) continue;
    const cells = cupCells(flame, layout);
    if (cells.some(same)) return cells.filter((c) => !same(c) && read(...c) === block);
  }
  return [];
}
