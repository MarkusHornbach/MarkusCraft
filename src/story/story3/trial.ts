// The trial section of Story 3 (`story-3-trial`, Trial 1): its start and its small book.
import { Item } from '../../items/items';
import { RECIPES } from '../../items/recipes';
import type { Story, StoryUnlocks } from '../story';
import { STORY3_RULES } from './rules';
import { STORY3_BASE, STORY3_SEED } from './site';
import { TRIAL_NEWEST, TRIAL_SLATE, WORKS_SIGNS } from './voices';
import { OUTSIDE_CAMPS, OUTSIDE_PLACEMENTS } from './outside';
import {
  CLEFT_CROSSED,
  SKETCH_MARKS,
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
  // From the start: Merrin's sketch at the gate puts its marks on a map the player has.
  features: [{ feature: 'radar', unlock: { level: 1 } }],
};

/** What the first sections would have brought: the bowl, the Brow, the first tools (storybook, section 7). */
const START_XP = 70;
const START_CRAFTS = ['planks', 'sticks', 'workbench', 'wooden_pickaxe', 'wooden_axe'];

/** "The Old Works by day": from the gate to the bunkhouse. */
export const STORY_3_TRIAL: Story = {
  id: 'story-3-trial',
  name: { en: 'The Old Works (trial)', de: 'Die Old Works (Probe)' },
  blurb: {
    en: 'A short trial: a locked yard, two old voices and the dark under it.',
    de: 'Eine kurze Probe: ein verschlossener Hof, zwei alte Stimmen und das Dunkel darunter.',
  },
  listed: true,
  version: 7,
  seed: STORY3_SEED,
  base: STORY3_BASE,
  naturalCamps: true,
  // Nothing hops among the plates: the spawn's own Tufthops would live in the yard.
  campsKeepOut: ['yard-zone'],
  // Alone only, for now (plan, section 3): the body rules are not told to guests' screens.
  rooms: false,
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
        title: { en: 'The Old Works', de: 'Die Old Works' },
        intro: {
          en: "The keepers' yard. The Writer knows every plate and lamp of it. It does not know what else is written here.",
          de: 'Der Hof der Hüter. Der Writer kennt hier jede Platte und jede Lampe. Was hier sonst noch geschrieben steht, weiß er nicht.',
        },
      },
    ],
    tasks: [
      {
        id: 1000,
        chapter: 1000,
        label: { en: 'Open the yard door', de: 'Die Tür im Hof öffnen' },
        type: 'flag',
        target: 0,
        count: 1,
        xp: 50,
        flag: YARD_OPEN,
        about: {
          en: 'The door of the Count Yard is shut. The Writer has forgotten the morning count.',
          de: 'Die Tür im Count Yard ist zu. Der Writer hat die Morgenzählung vergessen.',
        },
        hints: [
          {
            en: 'A stone at the well speaks of a place everybody walked over.',
            de: 'Ein Stein am Brunnen erzählt von einer Stelle, über die jeder ging.',
          },
          {
            en: "Look at the floor under the Waygate. Its iron post stands at the same corner as the yard's.",
            de: 'Sieh dir den Boden unter dem Waygate an. Dort steht an einer Ecke ein Eisenpfosten, wie im Hof. Beide Pfosten zeigen dieselbe Ecke des Musters.',
          },
          {
            en: "Press each plate whose lamp glows in the gate's floor, and no other. Beat both stumps first. A block on a plate is enough.",
            de: 'Besiege zuerst beide Snarlstumps. Drücke dann jede Platte, deren Lampe im Boden unter dem Waygate leuchtet. Drücke keine andere. Ein Block auf einer Platte genügt.',
          },
        ],
      },
      {
        id: 1001,
        chapter: 1000,
        label: { en: 'Cross the cleft', de: 'Die Kluft überqueren' },
        type: 'flag',
        target: 0,
        count: 1,
        xp: 40,
        flag: CLEFT_CROSSED,
        about: {
          en: 'The bridge is broken. The keepers went under the cleft.',
          de: 'Die Brücke ist zerbrochen. Die Hüter gingen unten durch die Kluft.',
        },
        hints: [
          {
            en: 'Light the two lamp cups on the walk, then take the stair.',
            de: 'Zünde die beiden Lampenschalen auf dem Weg an. Nimm dann die Treppe.',
          },
          {
            en: 'Below, put a torch in each cup you reach. Run from light to light.',
            de: 'Stell unten eine Fackel in jede Schale, die du erreichst. Lauf von Licht zu Licht.',
          },
          {
            en: 'By day the old shaft gives a third light. At night, rest and wait.',
            de: 'Am Tag gibt der alte Schacht ein drittes Licht. In der Nacht raste und warte.',
          },
        ],
      },
    ],
    ending: {
      en: 'Five beds are empty. Two voices have told you why, each in its own way. The trial ends here. Walk the Works again, and read what is written.',
      de: 'Fünf Betten sind leer. Zwei Stimmen haben dir gesagt, warum. Jede tat es auf ihre Weise. Die Probe endet hier. Geh noch einmal durch die Works und lies, was dort steht.',
    },
  },
  recipes: TRIAL_UNLOCKS,
};
