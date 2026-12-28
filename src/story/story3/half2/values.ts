// The one table of the second half's numbers that a finding of the owner may turn (docs/story-3-half-2b-plan.md, section 5).
import { STORY3_SLEEP_PART } from '../../../game/config';

/** Places are drawn from these; bots, tests and measuring scripts read them. A value enters with the package that uses it. */
export interface Half2Values {
  /** The part of full health a night by a fire gives, in the whole full story. */
  readonly sleepPart: number;
  /** The fallen floor of the Delve's tunnel (B1), in blocks. */
  readonly delve: {
    /** From edge to edge; at most 7, so that floor is left before the gallery. */
    readonly gapWide: number;
    /** Down to its stones; up to 4 a fall costs nothing. */
    readonly gapDeep: number;
  };
}

export const HALF2: Half2Values = Object.freeze({
  sleepPart: STORY3_SLEEP_PART,
  delve: Object.freeze({ gapWide: 6, gapDeep: 4 }),
});
