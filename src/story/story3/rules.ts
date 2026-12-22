// Story 3's own body rules (Trial 1): one table, so balancing changes numbers and no logic.
import {
  STORY3_DEATH_HISTORY_MS,
  STORY3_DEATH_MIN_HEALTH,
  STORY3_FIRE_HEAL_MS,
  STORY3_FOOD_MAX,
  STORY3_HEALTH_PER_LEVEL,
  STORY3_REGEN_INTERVAL_MS,
  STORY3_STUCK_MS,
  STORY3_TOOL_DAMAGE,
} from '../../game/config';
import { Item } from '../../items/items';
import type { StoryRules } from '../rules';

export const STORY3_RULES: StoryRules = {
  // Waiting does not heal: a point in two minutes.
  regenIntervalMs: STORY3_REGEN_INTERVAL_MS,
  // A tool is no weapon.
  toolDamage: STORY3_TOOL_DAMAGE,
  // Striking from a pillar wins nothing.
  stuckMs: STORY3_STUCK_MS,
  // A level is felt: 20 points at level 1, 32 at level 7.
  healthPerLevel: STORY3_HEALTH_PER_LEVEL,
  // A full heal is a fight won earlier. The storybook's words, here and below.
  fire: {
    fuel: Item.HEARTWOOD,
    healMs: STORY3_FIRE_HEAL_MS,
    hint: 'Heartwood burns hot: one piece heals you here.',
  },
  // Dying is no cure.
  death: {
    historyMs: STORY3_DEATH_HISTORY_MS,
    minHealth: STORY3_DEATH_MIN_HEALTH,
    says: {
      food: 'The Writer pulled you back. Your food is gone.',
      plain: 'The Writer pulled you back.',
      atFire: 'You wake at your fire.',
    },
  },
  foodMax: STORY3_FOOD_MAX,
};
