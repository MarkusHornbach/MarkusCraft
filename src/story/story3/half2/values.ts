// The one table of the second half's numbers that a finding of the owner may turn (docs/story-3-half-2b-plan.md, section 5).
import { MURKLING_AWAKE_MAX, STORY3_FOOD_MAX, STORY3_SLEEP_PART } from '../../../game/config';
import type { Condition } from '../../conditions';
import type { Row } from './row';
import { HOME_STAGE_4, type RoadStop } from './voicesRoad';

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
  /** The Long Gallery (B2): from the mouth's lamps to the last cup; at most `GALLERY_LONGEST` steps in all. */
  readonly gallery: { readonly row: Row };
  /** Murklings awake at a time in each dark place, 1 to 6. */
  readonly packs: {
    readonly gallery: number;
    readonly oreHall: number;
    /** In each of the Quiet Hall's four rows, and in the last stretch to the Dusk Door. */
    readonly hallRow: number;
    readonly hallDoor: number;
  };
  /** The Gate Court (B4): how many stand in it, of which tier, and how high its old walls are, in blocks. */
  readonly court: {
    /** 2 to 6: the words of the place speak of several. */
    readonly count: number;
    readonly tier: 1 | 2;
    /** At 1 a player jumps over them. */
    readonly wallHeight: number;
  };
  /** Pieces of food in one chest at home (B3), 2 to 12. */
  readonly stores: number;
  /** The fire road (B3): what opens it, and its bowls in the order of the list, two at least. */
  readonly road: { readonly opens: Condition; readonly stops: readonly RoadStop[] };
  /** The Quiet Hall (B5a). */
  readonly hall: {
    /** `lit`: its cups burn from the start, so that one half is dark, not two. */
    readonly half1: HallHalf & { readonly lit: boolean };
    readonly half2: HallHalf;
    /** In the second half the next cup lit puts out the last; false: all stay lit. */
    readonly oneFlame: boolean;
  };
  /** The Dusk Door (B5b): steps from the last cup to it, 9 to 12; a torch there lights 13. */
  readonly door: { readonly lastCup: number };
  /** After the open ending (B6a): where Murklings come at night beside Lowfire; any of them, or none. */
  readonly darkAfterOpen: readonly OpenDark[];
}

/** The Brow, before the Works' gate, round the Eight Stones, the Tor's foot. */
export type OpenDark = 'brow' | 'works' | 'stones' | 'tor';

/** The two ways through a half of the Quiet Hall: a middle row of at most 40 steps, an aisle 5 to 14 steps longer. */
export interface HallHalf {
  readonly middle: Row;
  readonly aisle: Row;
}

const LONG_RUNS: Row = Object.freeze({ runs: 2, steps: 9 });
const SHORT_RUNS: Row = Object.freeze({ runs: 3, steps: 6 });

export const HALF2: Half2Values = Object.freeze({
  sleepPart: STORY3_SLEEP_PART,
  delve: Object.freeze({ gapWide: 6, gapDeep: 4 }),
  gallery: Object.freeze({ row: Object.freeze({ runs: 3, steps: 9 }) }),
  packs: Object.freeze({
    gallery: MURKLING_AWAKE_MAX,
    oreHall: MURKLING_AWAKE_MAX,
    hallRow: MURKLING_AWAKE_MAX,
    hallDoor: 4,
  }),
  court: Object.freeze({ count: 3, tier: 2, wallHeight: 2 }),
  stores: STORY3_FOOD_MAX,
  road: Object.freeze({
    opens: Object.freeze({ flag: HOME_STAGE_4 }),
    stops: Object.freeze(['shore', 'gate', 'delve', 'tor'] as const),
  }),
  hall: Object.freeze({
    half1: Object.freeze({ middle: LONG_RUNS, aisle: SHORT_RUNS, lit: false }),
    half2: Object.freeze({ middle: LONG_RUNS, aisle: SHORT_RUNS }),
    oneFlame: true,
  }),
  door: Object.freeze({ lastCup: 12 }),
  darkAfterOpen: Object.freeze(['brow', 'works', 'stones', 'tor'] as const),
});
