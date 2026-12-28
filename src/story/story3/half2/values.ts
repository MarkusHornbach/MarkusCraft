// The one table of the second half's numbers that a finding of the owner may turn (docs/story-3-half-2b-plan.md, section 5).
import { STORY3_SLEEP_PART } from '../../../game/config';

/** Places are drawn from these; bots, tests and measuring scripts read them. A value enters with the package that uses it. */
export interface Half2Values {
  /** The part of full health a night by a fire gives, in the whole full story. */
  readonly sleepPart: number;
}

export const HALF2: Half2Values = Object.freeze({
  sleepPart: STORY3_SLEEP_PART,
});
