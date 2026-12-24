// Dark areas of a story (Trial 1d): the only places Murklings live in, resolved for the sim.
import { DARK_CAMP_BASE } from '../creatures/camps';
import type { PlacedDark } from '../enemies/darkPack';
import { normalBox } from './areas';
import { layoutOf } from './baseLayout';
import { type Condition, type ConditionContext, evalCondition } from './conditions';
import type { Story } from './story';

/** An area of the story where Murklings stand in every cell without safe light. */
export interface StoryDark {
  readonly id: string;
  /** The area's id: they never leave its boxes and are struck only from inside them. */
  readonly area: string;
  /** Awake at a time (1–`MURKLING_AWAKE_MAX`). */
  readonly count: number;
  /** Story 3 H3: the area is there only while this holds (world leaves; looked at like camps). */
  readonly when?: Condition;
  /** Story 3 H3: awake by night only: by day there is no creature and nothing is read. */
  readonly night?: true;
  /** Story 3 H3: only where one can walk to from the edge of the box: no roof, tree or closed room. */
  readonly onFoot?: true;
}

const placed = new WeakMap<Story, readonly PlacedDark[]>();
const NONE: readonly PlacedDark[] = Object.freeze([]);

/**
 * The story's dark areas in the sim's terms: the same objects for the same story. With `ctx`
 * only those whose `when` holds.
 */
export function darkAreasOf(
  story: Story | null,
  ctx?: ConditionContext | null,
): readonly PlacedDark[] {
  if (!story?.dark) return NONE;
  const { dark } = story;
  const all = placedDark(story, dark);
  if (!ctx || !dark.some((d) => d.when)) return all;
  return all.filter((p) => {
    const when = dark[p.id - DARK_CAMP_BASE].when;
    return !when || evalCondition(when, ctx);
  });
}

function placedDark(story: Story, dark: readonly StoryDark[]): readonly PlacedDark[] {
  const known = placed.get(story);
  if (known) return known;
  const out: PlacedDark[] = [];
  dark.forEach((d, i) => {
    const area = layoutOf(story).areas.find((a) => a.id === d.area);
    if (area)
      out.push({
        id: DARK_CAMP_BASE + i,
        area: d.area,
        ground: area.boxes.map(normalBox),
        count: d.count,
        ...(d.night ? { night: true } : {}),
        ...(d.onFoot ? { onFoot: true } : {}),
      });
  });
  placed.set(story, out);
  return out;
}
