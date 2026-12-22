// Story 3's own body rules (Trial 1): one table, so balancing changes numbers and no logic.
import { STORY3_REGEN_INTERVAL_MS, STORY3_STUCK_MS, STORY3_TOOL_DAMAGE } from '../../game/config';
import type { StoryRules } from '../rules';

export const STORY3_RULES: StoryRules = {
  // Waiting does not heal: a point in two minutes.
  regenIntervalMs: STORY3_REGEN_INTERVAL_MS,
  // A tool is no weapon.
  toolDamage: STORY3_TOOL_DAMAGE,
  // Striking from a pillar wins nothing.
  stuckMs: STORY3_STUCK_MS,
};
