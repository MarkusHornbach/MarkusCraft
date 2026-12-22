// The trial section of Story 3 (`story-3-trial`, Trial 1): its start and its small book.
import type { Story } from '../story';
import { STORY3_RULES } from './rules';
import { STORY3_BASE, STORY3_SEED } from './site';
import {
  WORKS_APPEARING,
  WORKS_AREAS,
  WORKS_CAMPS,
  WORKS_PLACEMENTS,
  WORKS_TRIGGERS,
  YARD_OPEN,
} from './works';

/** "The Old Works by day", before the gate; unlisted until its texts are in (part 1f). */
export const STORY_3_TRIAL: Story = {
  id: 'story-3-trial',
  name: 'The Old Works (trial)',
  version: 3,
  seed: STORY3_SEED,
  base: STORY3_BASE,
  naturalCamps: true,
  // Alone only, for now (plan, section 3): the body rules are not told to guests' screens.
  rooms: false,
  time: 0.05,
  // Looking along +x, through the gate into the yard.
  start: { at: 'gate.start', yaw: -Math.PI / 2 },
  placements: WORKS_PLACEMENTS,
  areas: WORKS_AREAS,
  triggers: WORKS_TRIGGERS,
  appearing: WORKS_APPEARING,
  camps: WORKS_CAMPS,
  rules: STORY3_RULES,
  book: {
    chapters: [{ id: 1000, title: 'The Old Works' }],
    tasks: [
      {
        id: 1000,
        chapter: 1000,
        label: 'Open the yard door',
        type: 'flag',
        target: 0,
        count: 1,
        xp: 50,
        flag: YARD_OPEN,
      },
    ],
  },
  recipes: 'adventureLevels',
};
