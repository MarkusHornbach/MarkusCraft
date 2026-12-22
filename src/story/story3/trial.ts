// The trial section of Story 3 (`story-3-trial`, Trial 1): its start and its small book.
import { RECIPES } from '../../items/recipes';
import type { Story, StoryUnlocks } from '../story';
import { STORY3_RULES } from './rules';
import { STORY3_BASE, STORY3_SEED } from './site';
import { OUTSIDE_CAMPS, OUTSIDE_PLACEMENTS } from './outside';
import {
  CLEFT_CROSSED,
  WORKS_APPEARING,
  WORKS_AREAS,
  WORKS_CAMPS,
  WORKS_DARK,
  WORKS_PLACEMENTS,
  WORKS_TRIGGERS,
  YARD_OPEN,
} from './works';

/**
 * The storybook's table (its section 7). The trial starts as at level 2, so what opens there is
 * open from the start; coal from logs and torches come with the yard door's task.
 */
const OPENS: readonly (readonly [
  readonly string[],
  { readonly level: number } | { readonly task: number },
])[] = [
  [
    [
      ...['planks', 'sticks', 'workbench', 'wooden_pickaxe', 'wooden_axe', 'wooden_shovel'],
      ...['chest', 'antler_spear', 'tuft_block', 'heartwood_block'],
      ...['stone_pickaxe', 'stone_axe', 'stone_shovel', 'stone_sword', 'furnace', 'cooked_meat'],
    ],
    { level: 1 },
  ],
  [['coal', 'torch'], { task: 1000 }],
  [['campfire', 'glass', 'bricks', 'stone_bricks'], { level: 4 }],
  [['iron_ingot', 'iron_pickaxe', 'iron_axe', 'iron_shovel', 'iron_sword'], { level: 5 }],
  [['emberglass', 'iron_block'], { level: 6 }],
];

const TRIAL_UNLOCKS: StoryUnlocks = {
  unlocks: OPENS.flatMap(([names, unlock]) =>
    RECIPES.filter((r) => names.includes(r.name)).map((r) => ({ recipe: r.id, unlock })),
  ),
  features: [{ feature: 'radar', unlock: { level: 3 } }],
};

/** "The Old Works by day", before the gate; unlisted until its texts are in (part 1f). */
export const STORY_3_TRIAL: Story = {
  id: 'story-3-trial',
  name: 'The Old Works (trial)',
  version: 4,
  seed: STORY3_SEED,
  base: STORY3_BASE,
  naturalCamps: true,
  // Alone only, for now (plan, section 3): the body rules are not told to guests' screens.
  rooms: false,
  time: 0.05,
  // Looking along +x, through the gate into the yard.
  start: { at: 'gate.start', yaw: -Math.PI / 2 },
  placements: [...WORKS_PLACEMENTS, ...OUTSIDE_PLACEMENTS],
  areas: WORKS_AREAS,
  triggers: WORKS_TRIGGERS,
  appearing: WORKS_APPEARING,
  // The yard's camp stays the first: its ids and the duels go by the index.
  camps: [...WORKS_CAMPS, ...OUTSIDE_CAMPS],
  dark: WORKS_DARK,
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
      {
        id: 1001,
        chapter: 1000,
        label: 'Cross the cleft',
        type: 'flag',
        target: 0,
        count: 1,
        xp: 40,
        flag: CLEFT_CROSSED,
      },
    ],
  },
  recipes: TRIAL_UNLOCKS,
};
