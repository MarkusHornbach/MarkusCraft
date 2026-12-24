// What a story world adds to the map (Kit 1b, plan 6.13): story marks and protected footprints.
import type { Area, CellBox } from './areas';
import { type Condition, type ConditionContext, evalCondition } from './conditions';
import type { StartAt, StoryLayout } from './layout';
import { seenFlag } from './flags';
import { NARROW_LAYERS, layersOf } from './mapLayers';
import type { Story } from './story';
import type { MapVeil } from '../radar/map';
import type { MapLayer } from '../radar/layers/catalogue';
import { openChapter } from '../progress/progress';

/** A mark's symbol on the map and the circle: a pennant; Story 3 H5: a house, a riddle, a mine. */
export const MARK_SYMBOLS = ['flag', 'house', 'riddle', 'mine'] as const;
export type MarkSymbol = (typeof MARK_SYMBOLS)[number];

/**
 * A story's map mark: shown while `reveal` holds, at a cell or a marker's lowest cell, on
 * the map and the circle (a rim arrow beyond the zoom).
 */
export interface StoryMark {
  readonly id: string;
  readonly at: StartAt;
  readonly symbol: MarkSymbol;
  /** Without `tasks` the mark follows `reveal` alone (the old meaning). */
  readonly reveal?: Condition;
  /** Guide 1b: the tasks the mark belongs to; it shows while one of them is tracked (or open). */
  readonly tasks?: readonly number[];
  /** Guide 1b: `'tracked'` (default) or `'open'` (an open task of the open chapter). */
  readonly show?: 'tracked' | 'open';
}

/** Whether a mark shows now: its tasks' rule, and its `reveal` if it has one. */
export function markShown(mark: StoryMark, ctx: ConditionContext): boolean {
  if (mark.tasks) {
    let ok = false;
    if ((mark.show ?? 'tracked') === 'tracked') {
      ok = ctx.tracked !== null && mark.tasks.includes(ctx.tracked.id);
    } else if (ctx.progress) {
      const chapter = openChapter(ctx.progress, ctx.tables);
      ok =
        chapter !== null &&
        mark.tasks.some(
          (id) =>
            !ctx.progress?.done.includes(id) &&
            ctx.tables.tasks.some((t) => t.id === id && t.chapter === chapter.id),
        );
    }
    if (!ok) return false;
  }
  return mark.reveal === undefined || evalCondition(mark.reveal, ctx);
}

export interface MarkCell {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Absent: the pennant. */
  readonly symbol?: Exclude<MarkSymbol, 'flag'>;
}

/** A mark's cell, or null for an unknown marker (`checkStory` refuses it). */
export function markCell(mark: StoryMark, layout: StoryLayout): MarkCell | null {
  if (typeof mark.at !== 'string') return { x: mark.at[0], y: mark.at[1], z: mark.at[2] };
  const m = layout.markers.get(mark.at);
  return m ? { x: m.from[0], y: m.from[1], z: m.from[2] } : null;
}

/** The marks that show now, in story order. */
export function marksShown(
  marks: readonly StoryMark[],
  layout: StoryLayout,
  ctx: ConditionContext,
): MarkCell[] {
  const out: MarkCell[] = [];
  for (const mark of marks) {
    if (!markShown(mark, ctx)) continue;
    const cell = markCell(mark, layout);
    if (cell) out.push(mark.symbol === 'flag' ? cell : { ...cell, symbol: mark.symbol });
  }
  return out;
}

/**
 * The boxes of the areas whose protection holds now (the map's "Protected areas"), never a secret
 * one; with `seenOnly` (`Story.outlinesSeen`) only those somebody was near.
 */
export function protectedBoxes(
  areas: readonly Area[],
  ctx: ConditionContext,
  seenOnly = false,
): CellBox[] {
  const out: CellBox[] = [];
  for (const area of areas) {
    if (area.secret || (seenOnly && !ctx.flags?.has(seenFlag(area.id)))) continue;
    if (area.protect && evalCondition(area.protect, ctx)) out.push(...area.boxes);
  }
  return out;
}

/** What a story world puts on a player's map. */
export interface StoryMap {
  readonly layers: readonly MapLayer[];
  readonly marks: readonly MarkCell[];
  readonly zones: readonly CellBox[];
  /** Story 3 H5: the player is in a place of `mapNarrow`: no land behind the outline. */
  readonly bare: boolean;
  /** Story 3 H10: places the map draws as something else (`Area.offMap`); absent: none. */
  readonly veils?: readonly MapVeil[];
}

/** The map of a world for the player of `ctx`; without a story the catalogue alone. */
export function storyMap(
  story: Story | null | undefined,
  layout: StoryLayout | null,
  ctx: ConditionContext,
): StoryMap {
  const layers = layersOf(story);
  if (!story || !layout) return { layers, marks: [], zones: [], bare: false };
  const narrow = story.mapNarrow?.filter((area) => evalCondition({ inArea: area }, ctx)) ?? [];
  if (narrow.length > 0) {
    const zones = layout.areas.filter((a) => narrow.includes(a.id)).flatMap((a) => a.boxes);
    return { layers: NARROW_LAYERS, marks: [], zones, bare: true };
  }
  return {
    layers,
    marks: story.marks ? marksShown(story.marks, layout, ctx) : [],
    zones: protectedBoxes(layout.areas, ctx, story.outlinesSeen),
    bare: false,
    ...veilsOf(layout.areas),
  };
}

/** Worked out once per layout. They must not change in a world: the map keeps its pictures of the land. */
const VEILS = new WeakMap<readonly Area[], { veils?: readonly MapVeil[] }>();

function veilsOf(areas: readonly Area[]): { veils?: readonly MapVeil[] } {
  const known = VEILS.get(areas);
  if (known) return known;
  const veils = areas.flatMap(({ boxes, offMap }) => {
    if (offMap === undefined) return [];
    const y = Math.min(...boxes.map((b) => b.from[1]));
    return boxes.map(({ from, to }): MapVeil => ({
      from: [from[0], y, from[2]],
      to,
      block: offMap,
    }));
  });
  const made = veils.length > 0 ? { veils } : {};
  VEILS.set(areas, made);
  return made;
}

/** The first shown mark that belongs to `task` (it lists the task), or null. */
export function taskMarkCell(
  marks: readonly StoryMark[],
  layout: StoryLayout,
  ctx: ConditionContext,
  task: number,
): MarkCell | null {
  for (const mark of marks) {
    if (!mark.tasks?.includes(task) || !markShown(mark, ctx)) continue;
    const cell = markCell(mark, layout);
    if (cell) return cell;
  }
  return null;
}

/** Whether any mark of the story belongs to `task`. */
export function hasBoundMark(marks: readonly StoryMark[], task: number): boolean {
  return marks.some((m) => m.tasks?.includes(task));
}
