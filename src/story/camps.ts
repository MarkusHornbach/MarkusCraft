// Story camps (Kit 1b, plan 6.12): creature camps of a story that exist while a condition holds.
import { STORY_CAMP_BASE } from '../creatures/camps';
import { type Condition, type ConditionContext, evalCondition } from './conditions';
import { normalBox } from './areas';
import { campBeatenFlag } from './flags';
import type { CreatureGround } from '../creatures/ground';
import type { StartAt, StoryLayout } from './layout';

/**
 * A camp of a story: `at` is a centre column (a feet cell) or a marker whose lowest cell is
 * it; `while` absent means always. Its creatures stand on the terrain's surface there, unless
 * `height` says otherwise.
 */
export interface StoryCamp {
  readonly id: string;
  readonly species: number;
  readonly count: number;
  readonly at: StartAt;
  readonly tier?: 1 | 2;
  readonly while?: Condition;
  /**
   * Trial 1b: the area that is the camp's closed ground. Its creatures never leave it and
   * fight only players inside; with no player inside the living heal and the dead stand
   * again; all dead at once set `camp.<id>.beaten` for good, and the camp is gone.
   */
  readonly ground?: string;
  /**
   * Story 3 B4: how many times beating a closed ground's camp gives one creature's drops;
   * absent: once for each creature of it.
   */
  readonly gives?: number;
  /** Trial 1b: `'marker'`: creatures stand at the height of `at`, not on the terrain. */
  readonly height?: 'marker';
}

/** A story camp in the sim's terms (`CreatureSim.setStoryCamps`). */
export interface PlacedStoryCamp {
  readonly id: number;
  readonly species: number;
  readonly x: number;
  readonly z: number;
  readonly count: number;
  readonly tier: 1 | 2;
  readonly ground?: CreatureGround;
  readonly floorY?: number;
  readonly gives?: number;
}

/** A story camp's sim id: deterministic from its index, so its creature ids are too. */
export function storyCampId(index: number): number {
  return STORY_CAMP_BASE + index;
}

/** The story's camp behind a sim id, or null (a natural or a test camp). */
export function campOfId(camps: readonly StoryCamp[], id: number): StoryCamp | null {
  return camps[id - STORY_CAMP_BASE] ?? null;
}

/** The centre cell of a camp, or null for an unknown marker (`checkStory` refuses it). */
export function campCell(
  camp: StoryCamp,
  layout: StoryLayout,
): { x: number; y: number; z: number } | null {
  const at = typeof camp.at === 'string' ? layout.markers.get(camp.at)?.from : camp.at;
  return at ? { x: at[0], y: at[1], z: at[2] } : null;
}

/** The boxes of a camp's closed ground, each with `from` ≤ `to`; undefined without one. */
export function groundOf(camp: StoryCamp, layout: StoryLayout): CreatureGround | undefined {
  if (camp.ground === undefined) return undefined;
  return layout.areas.find((a) => a.id === camp.ground)?.boxes.map(normalBox);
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
    if (camp.ground !== undefined && ctx.flags.has(campBeatenFlag(camp.id))) return;
    if (camp.while && !evalCondition(camp.while, ctx)) return;
    const at = campCell(camp, layout);
    if (!at) return;
    const ground = groundOf(camp, layout);
    out.push({
      id: storyCampId(i),
      species: camp.species,
      x: at.x,
      z: at.z,
      count: camp.count,
      tier: camp.tier ?? 1,
      ...(ground ? { ground } : {}),
      ...(ground && camp.gives !== undefined ? { gives: camp.gives } : {}),
      ...(camp.height === 'marker' ? { floorY: at.y } : {}),
    });
  });
  return out;
}
