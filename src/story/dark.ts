// Dark areas of a story (Trial 1d): the only places Murklings live in, resolved for the sim.
import { DARK_CAMP_BASE } from '../creatures/camps';
import type { PlacedDark } from '../enemies/darkPack';
import { normalBox } from './areas';
import { layoutOf } from './baseLayout';
import type { Story } from './story';

/** An area of the story where Murklings stand in every cell without safe light. */
export interface StoryDark {
  readonly id: string;
  /** The area's id: they never leave its boxes and are struck only from inside them. */
  readonly area: string;
  /** Awake at a time (1–`MURKLING_AWAKE_MAX`). */
  readonly count: number;
}

const placed = new WeakMap<Story, readonly PlacedDark[]>();
const NONE: readonly PlacedDark[] = Object.freeze([]);

/** The story's dark areas in the sim's terms: the same list for the same story. */
export function darkAreasOf(story: Story | null): readonly PlacedDark[] {
  if (!story?.dark) return NONE;
  const known = placed.get(story);
  if (known) return known;
  const out: PlacedDark[] = [];
  story.dark.forEach((d, i) => {
    const area = layoutOf(story).areas.find((a) => a.id === d.area);
    if (area)
      out.push({ id: DARK_CAMP_BASE + i, ground: area.boxes.map(normalBox), count: d.count });
  });
  placed.set(story, out);
  return out;
}
