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

/** The lookouts of the first half (H7): the top block of each column. */
export const STORY3_BROW = [55, 63, 11] as const;
export const STORY3_SEAT = [109, 50, -48] as const;
/** The first half's places still to come (H8 on), for what is kept clear of enemies. */
export const STORY3_OAK = [20, 66, -50] as const;
/** The Old Cut (H9): the middle of the pit, the top block of the land there at most. */
export const STORY3_CUT = [249, 52, 94] as const;
/** The Thorn Heart (H9): the middle of the clearing, its ground block. */
export const STORY3_THORN = [-159, 61, 130] as const;
export const STORY3_STONES = [243, 53, 59] as const;
/** The edge of the wood beside the shore, 60 from the bowl: where two Snarlstumps walk by night. */
export const STORY3_WOOD_EDGE = [-27, -43] as const;
