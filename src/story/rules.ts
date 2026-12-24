// Story rules (Trial 1): the numbers a story sets for the player's body, as plain data.
import type { HostileRules } from '../enemies/hostile';
import type { DarkSpot } from '../health/rest';
import type { HelpFn, HelpText } from '../text/text';
import type { Condition } from './conditions';
import type { LessonRow } from './lessons';

/** Trial 1c: a campfire heals only when it is fed. */
export interface FireRules {
  /** The item that feeds it: held while the campfire is used, one piece is spent. */
  readonly fuel: number;
  /** From the feeding to full health (ms); a hit ends it. */
  readonly healMs: number;
  /** Said once in a world, at the first use of a fire with the fuel carried. */
  readonly hint: HelpText;
  /**
   * Story 3 H6: said once in a world, to the player who has its first piece of fuel; who heard
   * it is not told `hint` too.
   */
  readonly firstPiece?: HelpText;
  /** Story 3 H6: said at the first use of each kind of fire: a fixed bowl, a placed campfire. */
  readonly wake?: HelpText;
  /**
   * Story 3 H6: said once in a world, to the first player near the bowl at `at` (a marker's
   * cell) while it was never used.
   */
  readonly near?: { readonly at: string; readonly say: HelpText };
}

/** Trial 1c: what a death costs: all food, and health. */
export interface DeathRules {
  /** The player wakes with half its full health or its health this long before (ms), the lower. */
  readonly historyMs: number;
  /** … but never with less than this. */
  readonly minHealth: number;
  /** The notices at waking: food was lost, none was carried, and (added) at the bound campfire. */
  readonly says: {
    readonly food: HelpText;
    /** Story 3 H6: the first time in a world that food was lost; absent: `food`. */
    readonly foodFirst?: HelpText;
    readonly plain: HelpText;
    readonly atFire: HelpText;
  };
}

/**
 * Story 3 H3: a rest that reaches the morning heals, each player by the fire it is bound to.
 * With it, nobody sleeps where a Murkling can stand near the fire (`SLEEP_DARK_STEPS`).
 */
export interface SleepRules {
  /** The part of full health a night gives (0–1, rounded down). */
  readonly part: number;
  /** The home: a night at a fire in this area fills health while `full` holds. */
  readonly home?: string;
  readonly full?: Condition;
  /** Flags set by a night slept at home while a condition holds. */
  readonly marks?: readonly { readonly when: Condition; readonly sets: readonly string[] }[];
  /**
   * Story 3 H4: the first rest at a home fire while `when` holds ends at midnight with the bowl
   * cold, once in a world (`MidnightRules`, `src/story/midnight.ts`). Until the bowl burns again
   * nobody rests at home. `marks` wait for a night after it.
   */
  readonly midnight?: { readonly when: Condition };
  /**
   * Notices: the first night that gave a part (once in a world), each full one, the refusal; and
   * with `midnight` that waking, and the refusal while the bowl is cold.
   */
  readonly says: {
    readonly part: HelpText;
    readonly full?: HelpText;
    readonly dark: HelpText;
    /** Story 3 H13: the same where the fire can name the dark place that wants a torch. */
    readonly darkAt?: HelpFn<[spot: DarkSpot]>;
    readonly midnight?: HelpText;
    readonly cold?: HelpText;
    /** Story 3 H13: why a fire gives no rest now: an enemy is after the player, or it is still day. */
    readonly danger?: HelpText;
    readonly day?: HelpText;
  };
}

/**
 * A story's own rules (`Story.rules`, `docs/trial-1-plan.md` section 3). Every field absent
 * means today's behaviour, so a story without rules plays like the adventure.
 */
export interface StoryRules {
  /** Milliseconds per regenerated point of health (default `REGEN_INTERVAL_MS`). */
  readonly regenIntervalMs?: number;
  /** Trial 1b: damage of any tool to a hostile creature (default `MELEE_TOOL.damage`). */
  readonly toolDamage?: number;
  /**
   * Trial 1b: a hostile creature that cannot reach its target for this long goes back to its
   * camp and is whole (ms; default `HOSTILE_STUCK_MS` with the adventure's looser rule).
   */
  readonly stuckMs?: number;
  /**
   * Story 3 H13: no "Needs a pickaxe" at a block that a protected area keeps anyway; it read as
   * "a better tool would do it". Absent: as in the adventure.
   */
  readonly quietProtected?: true;
  /** Trial 1c: full health grows by this per level beyond the first and is filled at a level-up. */
  readonly healthPerLevel?: number;
  /** Trial 1c: campfires that heal when fed (default: a campfire only rests). */
  readonly fire?: FireRules;
  /** Trial 1c: what a death costs (default: nothing, the player wakes with full health). */
  readonly death?: DeathRules;
  /** Trial 1c: pieces of food a player carries at most, all kinds together (default: no limit). */
  readonly foodMax?: number;
  /**
   * Story 3 H1, in rooms: everyone who hit a hostile creature gets its full drops, on a closed
   * ground everyone who hit any creature of the camp since it was last whole (default: only
   * the player of the last hit).
   */
  readonly shareDrops?: boolean;
  /** Story 3 H6: the lesson after a death, by what killed (default: none). */
  readonly lessons?: readonly LessonRow[];
  /** Story 3 H3: what a night's sleep gives (default: nothing but the morning). */
  readonly sleep?: SleepRules;
}

/** The part of the rules the creature simulation follows; null: the adventure's. */
export function hostileRulesOf(rules: StoryRules | undefined): HostileRules | null {
  return rules?.stuckMs === undefined ? null : { stuckMs: rules.stuckMs };
}
