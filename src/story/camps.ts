// Story camps (Kit 1b, plan 6.12): creature camps of a story that exist while a condition holds.
import { STORY_CAMP_BASE } from '../creatures/camps';
import { type Condition, type ConditionContext, evalCondition } from './conditions';
import type { StartAt, StoryLayout } from './layout';

/**
 * A camp of a story: `at` is a centre column (a feet cell) or a marker whose lowest cell is
 * it; `while` absent means always. Its creatures stand on the terrain's surface there.
 */
export interface StoryCamp {
  readonly id: string;
  readonly species: number;
  readonly count: number;
  readonly at: StartAt;
  readonly tier?: 1 | 2;
  readonly while?: Condition;
}

/** A story camp in the sim's terms (`CreatureSim.setStoryCamps`). */
export interface PlacedStoryCamp {
  readonly id: number;
  readonly species: number;
  readonly x: number;
  readonly z: number;
  readonly count: number;
  readonly tier: 1 | 2;
}

/** A story camp's sim id: deterministic from its index, so its creature ids are too. */
export function storyCampId(index: number): number {
  return STORY_CAMP_BASE + index;
}

/** The centre column of a camp, or null for an unknown marker (`checkStory` refuses it). */
export function campColumn(camp: StoryCamp, layout: StoryLayout): { x: number; z: number } | null {
  if (typeof camp.at !== 'string') return { x: camp.at[0], z: camp.at[2] };
  const m = layout.markers.get(camp.at);
  return m ? { x: m.from[0], z: m.from[2] } : null;
}

/**
 * The story camps whose condition holds in `ctx`, in story order. The shell calls it on
 * load and whenever the flags change; the sim keeps camps that stay and drops the others.
 */
export function storyCampsHolding(
  camps: readonly StoryCamp[],
  layout: StoryLayout,
  ctx: ConditionContext,
): PlacedStoryCamp[] {
  const out: PlacedStoryCamp[] = [];
  camps.forEach((camp, i) => {
    if (camp.while && !evalCondition(camp.while, ctx)) return;
    const at = campColumn(camp, layout);
    if (!at) return;
    out.push({
      id: storyCampId(i),
      species: camp.species,
      x: at.x,
      z: at.z,
      count: camp.count,
      tier: camp.tier ?? 1,
    });
  });
  return out;
}
