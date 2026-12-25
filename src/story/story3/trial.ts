// The trial section of Story 3 (`story-3-trial`, Trial 1): its start and its small book.
import { Item } from '../../items/items';
import { RECIPES } from '../../items/recipes';
import type { Story, StoryUnlocks } from '../story';
import { STORY3_RULES } from './rules';
import { STORY3_BASE, STORY3_SEED } from './site';
import { CLEFT_TASK, YARD_DOOR_TASK } from './worksTasks';
import { TRIAL_NEWEST, TRIAL_SLATE, WORKS_SIGNS } from './voices';
import { OUTSIDE_CAMPS, OUTSIDE_PLACEMENTS } from './outside';
import {
  SKETCH_MARKS,
  WORKS_APPEARING,
  WORKS_AREAS,
  WORKS_CAMPS,
  WORKS_DARK,
  WORKS_PLACEMENTS,
  WORKS_TRIGGERS,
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
  // From the start: Merrin's sketch at the gate puts its marks on a map the player has.
  features: [{ feature: 'radar', unlock: { level: 1 } }],
};

/** What the first sections would have brought: the bowl, the Brow, the first tools (storybook, section 7). */
const START_XP = 70;
const START_CRAFTS = ['planks', 'sticks', 'workbench', 'wooden_pickaxe', 'wooden_axe'];

/** "The Old Works by day": from the gate to the bunkhouse. */
export const STORY_3_TRIAL: Story = {
  id: 'story-3-trial',
  name: { en: 'The Old Works (trial)', de: 'Das Alte Werk (Probe)' },
  blurb: {
    en: 'A short trial: a locked yard, two old voices and the dark under it.',
    de: 'Eine kurze Probe: ein verschlossener Hof, zwei alte Stimmen und tief unten die Dunkelheit.',
  },
  // Story 3 H13: its places are the full story's now; worlds of it go on and still open.
  listed: false,
  version: 10,
  seed: STORY3_SEED,
  base: STORY3_BASE,
  naturalCamps: true,
  // Nothing hops among the plates: the spawn's own Tufthops would live in the yard.
  campsKeepOut: ['yard-zone'],
  time: 0.05,
  // Looking along +x, through the gate into the yard.
  start: {
    at: 'gate.start',
    yaw: -Math.PI / 2,
    xp: START_XP,
    items: [
      { item: Item.WOODEN_PICKAXE, count: 1 },
      { item: Item.WOODEN_AXE, count: 1 },
    ],
    crafted: RECIPES.filter((r) => START_CRAFTS.includes(r.name)).map((r) => r.id),
  },
  placements: [...WORKS_PLACEMENTS, ...OUTSIDE_PLACEMENTS],
  areas: WORKS_AREAS,
  triggers: WORKS_TRIGGERS,
  appearing: WORKS_APPEARING,
  // Trial 1g: the meat lies in the shed, not in the pocket, where a first defeat would take it:
  // who comes back with a blade finds the meal that makes the second try a fair one.
  chests: [{ id: 'larder', at: 'gate.larder', items: [{ item: Item.COOKED_MEAT, count: 2 }] }],
  // The yard's camp stays the first: its ids and the duels go by the index.
  camps: [...WORKS_CAMPS, ...OUTSIDE_CAMPS],
  dark: WORKS_DARK,
  signs: [TRIAL_SLATE, ...WORKS_SIGNS],
  newest: TRIAL_NEWEST,
  marks: SKETCH_MARKS,
  rules: STORY3_RULES,
  book: {
    chapters: [
      {
        id: 1000,
        title: { en: 'The Old Works', de: 'Das Alte Werk' },
        intro: {
          en: "The keepers' yard. The Writer knows every plate and lamp of it. It does not know what else is written here.",
          de: 'Der Hof der Hüter. Der Schreiber kennt hier jede Platte und jede Lampe. Was hier sonst noch geschrieben steht, weiß er nicht.',
        },
      },
    ],
    tasks: [
      { id: 1000, chapter: 1000, ...YARD_DOOR_TASK },
      { id: 1001, chapter: 1000, ...CLEFT_TASK },
    ],
    ending: {
      en: 'Five beds are empty. Two voices have told you why, each in its own way. The trial ends here. Walk the Works again, and read what is written.',
      de: 'Fünf Betten sind leer. Warum, haben dir zwei Stimmen erzählt, jede auf ihre Weise. Hier endet die Probe. Geh noch einmal durch das Alte Werk und lies, was dort geschrieben steht.',
    },
  },
  recipes: TRIAL_UNLOCKS,
};
