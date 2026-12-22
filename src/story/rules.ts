// Story rules (Trial 1): the numbers a story sets for the player's body, as plain data.

/**
 * A story's own rules (`Story.rules`, `docs/trial-1-plan.md` section 3). Every field absent
 * means today's behaviour, so a story without rules plays like the adventure.
 */
export interface StoryRules {
  /** Milliseconds per regenerated point of health (default `REGEN_INTERVAL_MS`). */
  readonly regenIntervalMs?: number;
}
