// What a story world adds to the map (Kit 1b, plan 6.13): story marks and protected footprints.
import type { Area, CellBox } from './areas';
import { type Condition, type ConditionContext, evalCondition } from './conditions';
import type { StartAt, StoryLayout } from './layout';

/** A mark's symbol: a pennant on the map and the circle (one kind now; room for more). */
export type MarkSymbol = 'flag';

/**
 * A story's map mark: shown while `reveal` holds, at a cell or a marker's lowest cell, on
 * the map and the circle (a rim arrow beyond the zoom).
 */
export interface StoryMark {
  readonly id: string;
  readonly at: StartAt;
  readonly symbol: MarkSymbol;
  readonly reveal: Condition;
}

export interface MarkCell {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** A mark's cell, or null for an unknown marker (`checkStory` refuses it). */
export function markCell(mark: StoryMark, layout: StoryLayout): MarkCell | null {
  if (typeof mark.at !== 'string') return { x: mark.at[0], y: mark.at[1], z: mark.at[2] };
  const m = layout.markers.get(mark.at);
  return m ? { x: m.from[0], y: m.from[1], z: m.from[2] } : null;
}

/** The marks whose `reveal` holds, in story order. */
export function marksShown(
  marks: readonly StoryMark[],
  layout: StoryLayout,
  ctx: ConditionContext,
): MarkCell[] {
  const out: MarkCell[] = [];
  for (const mark of marks) {
    if (!evalCondition(mark.reveal, ctx)) continue;
    const cell = markCell(mark, layout);
    if (cell) out.push(cell);
  }
  return out;
}

/** The boxes of the areas whose protection holds now (the map's "Protected areas"). */
export function protectedBoxes(areas: readonly Area[], ctx: ConditionContext): CellBox[] {
  const out: CellBox[] = [];
  for (const area of areas) {
    if (area.protect && evalCondition(area.protect, ctx)) out.push(...area.boxes);
  }
  return out;
}
