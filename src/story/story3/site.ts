// Story 3's world (Trial 1): the seed, the base generator and the places on it. Pure data.
import type { StoryBase } from '../story';

/** The seed `scripts/story3Site.ts` chose (`docs/trial-1-plan.md`, section 2). */
export const STORY3_SEED = 1346;

export const STORY3_BASE: StoryBase = {
  version: 4,
  options: { terrain: 'hilly', trees: 'normal' },
};

/**
 * The author's north is +x in this world: every template is drawn with its front (the gate) in
 * the south and placed with this rotation.
 */
export const STORY3_ROTATION = 90;

/** Columns of the Old Works: the gate's front row and the row through its middle. */
export const WORKS_GATE_X = 123;
export const WORKS_CENTRE_Z = 59;

/** The rock face with coal: the lowest corner of its footprint; a meadow's middle (feet cell). */
export const STORY3_ROCK = [118, 86] as const;
export const STORY3_MEADOW = [124, 53, 28] as const;

/** The other places Merrin's sketch names (feet cells; plan, section 2): the shore's bowl, the Tor's top. */
export const STORY3_LOWFIRE = [-9, 51, 10] as const;
export const STORY3_TOR = [323, 97, -43] as const;
