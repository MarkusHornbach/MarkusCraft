// Story 3's own body rules (Trial 1): one table, so balancing changes numbers and no logic.
import { STORY3_REGEN_INTERVAL_MS } from '../../game/config';
import type { StoryRules } from '../rules';

export const STORY3_RULES: StoryRules = {
  // Waiting does not heal: a point in two minutes.
  regenIntervalMs: STORY3_REGEN_INTERVAL_MS,
};
