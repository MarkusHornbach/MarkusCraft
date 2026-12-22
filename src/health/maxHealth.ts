// Full health: the adventure's 20 points, or a story's more per level (Trial 1c). Pure.
import type { PlayerRecord } from '../actions/playerRecord';
import { HEALTH_CAP, HEALTH_MAX } from '../game/config';
import { LEVELS, levelIn } from '../progress/tables';
import type { StoryRules } from '../story/rules';

/**
 * The health a player is full at: `HEALTH_MAX`, and with `rules.healthPerLevel` that much more
 * for each level beyond the first (every story uses the adventure's levels), up to `HEALTH_CAP`.
 */
export function maxHealthOf(record: Pick<PlayerRecord, 'xp'>, rules?: StoryRules): number {
  const each = rules?.healthPerLevel;
  if (each === undefined) return HEALTH_MAX;
  return Math.min(HEALTH_CAP, HEALTH_MAX + each * (levelIn(LEVELS, record.xp) - 1));
}

/**
 * `after` with its new full health if XP raised it (a level-up of a story that counts health
 * by level); else `after` itself.
 */
export function filledAtLevelUp(
  before: PlayerRecord,
  after: PlayerRecord,
  rules?: StoryRules,
): PlayerRecord {
  if (rules?.healthPerLevel === undefined || after.xp === before.xp) return after;
  const max = maxHealthOf(after, rules);
  return max > maxHealthOf(before, rules) ? { ...after, health: max } : after;
}
