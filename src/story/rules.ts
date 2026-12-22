// Story rules (Trial 1): the numbers a story sets for the player's body, as plain data.
import type { HostileRules } from '../enemies/hostile';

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
}

/** The part of the rules the creature simulation follows; null: the adventure's. */
export function hostileRulesOf(rules: StoryRules | undefined): HostileRules | null {
  return rules?.stuckMs === undefined ? null : { stuckMs: rules.stuckMs };
}
