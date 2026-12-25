// Story 3's own body rules (Trial 1): one table, so balancing changes numbers and no logic.
import {
  STORY3_DEATH_HISTORY_MS,
  STORY3_DEATH_MIN_HEALTH,
  STORY3_FIRE_HEAL_MS,
  STORY3_FOOD_MAX,
  STORY3_HEALTH_PER_LEVEL,
  STORY3_REGEN_INTERVAL_MS,
  STORY3_SLEEP_PART,
  STORY3_STUCK_MS,
  STORY3_TOOL_DAMAGE,
} from '../../game/config';
import { Item } from '../../items/items';
import type { SleepRules, StoryRules } from '../rules';
import { STORY3_LESSONS } from './lessons';

/** Sleep alone never makes whole: a night by the fire is half of it (the full story adds a home). */
export const STORY3_SLEEP: SleepRules = {
  part: STORY3_SLEEP_PART,
  says: {
    part: {
      en: 'Sleep gives half your health back.',
      de: 'Gut geschlafen. Schlaf gibt dir die halbe Gesundheit zurück.',
    },
    dark: {
      en: 'Small feet are too near. Light the dark corners, or build a wall.',
      de: 'Kleine Füße, viel zu nah! Mach die dunklen Ecken hell oder bau eine Mauer.',
    },
  },
};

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
    hint: {
      en: 'Heartwood burns hot: one piece heals you here.',
      de: 'Herzholz brennt heiß: Leg hier ein Stück ins Feuer, und es heilt dich.',
    },
    firstPiece: {
      en: 'Heartwood! Hold it and use it on a fire. One piece heals you fully.',
      de: 'Herzholz! Nimm es in die Hand und leg es in ein Feuer. Ein Stück heilt dich ganz.',
    },
    wake: {
      en: 'You will wake here if you die.',
      de: 'Wenn du stirbst, wachst du hier wieder auf.',
    },
    near: {
      at: 'gate.fire',
      say: {
        en: 'An old fire bowl. Use it, and you wake here.',
        de: 'Eine alte Feuerschale. Benutz sie, dann wachst du hier auf, wenn du stirbst.',
      },
    },
  },
  // Dying is no cure.
  death: {
    historyMs: STORY3_DEATH_HISTORY_MS,
    minHealth: STORY3_DEATH_MIN_HEALTH,
    says: {
      food: {
        en: 'The Writer pulled you back. Your food is gone.',
        de: 'Der Schreiber hat dich zurückgeholt. Dein Essen ist weg.',
      },
      foodFirst: {
        en: 'The Writer pulled you back. Carried food is lost; in a chest it is safe.',
        de: 'Der Schreiber hat dich zurückgeholt. Dein Essen ist weg. In einer Truhe wäre es sicher gewesen.',
      },
      plain: { en: 'The Writer pulled you back.', de: 'Der Schreiber hat dich zurückgeholt.' },
      atFire: { en: 'You wake at your fire.', de: 'Du wachst an deinem Feuer auf.' },
    },
  },
  foodMax: STORY3_FOOD_MAX,
  // Heartwood is for everyone who fought for it.
  shareDrops: true,
  sleep: STORY3_SLEEP,
  // One lesson per death, each line twice at most.
  lessons: STORY3_LESSONS,
};
