// The chapter `story-2` (Story 2b: every place, chapters 1–3): data only. Content: `docs/story-2-content.md`.
import { SpeciesId } from '../../creatures/species';
import { Item } from '../../items/items';
import { Block } from '../../world/blocks';
import type { Condition } from '../conditions';
import type { Story } from '../story';
import {
  MEADOW_STAIR,
  S2_ADIT,
  S2_CAIRN,
  S2_CLEFT,
  S2_FAR_LIGHT,
  S2_GROVE,
  S2_HOLD,
  S2_LONE_TREE,
  S2_LOOKOUT,
  S2_MEADOW_LIGHT,
  S2_RIDGE_LIGHT,
  S2_SKIFF,
  S2_STONE_RING,
} from './templates';

/** The seed `scripts/story2Site.ts` chose (generator 4, balanced terrain, normal trees). */
export const STORY2_SEED = 14;

type BookTask = Story['book']['tasks'][number];

function flagTask(id: number, chapter: number, label: string, flag: string, xp: number): BookTask {
  return { id, chapter, label, type: 'flag', target: 0, count: 1, xp, flag };
}

function task(
  id: number,
  chapter: number,
  label: string,
  type: 'mine' | 'craft' | 'hunt' | 'store' | 'place',
  target: number,
  count: number,
  xp: number,
): BookTask {
  return { id, chapter, label, type, target, count, xp };
}

/** Every socket of a build under one `all`, in the order the bot fills them. */
function built(placement: string, name: string, count: number, block: number): Condition {
  return {
    all: Array.from({ length: count }, (_, i) => ({
      blockAt: `${placement}.${name}-${i + 1}`,
      block,
    })),
  };
}

const notYet = (flag: string): Condition => ({ not: { flag } });

/** The second chapter of the story mode (plan `docs/story-2-plan.md`); 2b: chapters 1–3. */
export const STORY_2: Story = {
  id: 'story-2',
  name: 'The Lights of Wenmoor',
  blurb: 'A long tale for one player: about two hours of exploring.',
  listed: false,
  version: 1,
  seed: STORY2_SEED,
  base: { version: 4, options: { terrain: 'balanced', trees: 'normal' } },
  naturalCamps: true,
  time: 0.02,
  start: { at: 'hold.start', yaw: Math.PI },
  placements: [
    { id: 'hold', template: S2_HOLD, at: [-5, 0, -7], rotation: 0, onSurface: true },
    { id: 'meadow', template: S2_MEADOW_LIGHT, at: [50, 0, -164], rotation: 0, onSurface: true },
    { id: 'adit', template: S2_ADIT, at: [67, 34, 131], rotation: 180 },
    { id: 'cleft', template: S2_CLEFT, at: [-256, -9, 167], rotation: 180, onSurface: true },
    { id: 'ridge', template: S2_RIDGE_LIGHT, at: [-270, 0, 226], rotation: 0, onSurface: true },
    { id: 'grove', template: S2_GROVE, at: [-328, 0, -258], rotation: 0, onSurface: true },
    { id: 'far', template: S2_FAR_LIGHT, at: [219, -3, -461], rotation: 0, onSurface: true },
    { id: 'tree', template: S2_LONE_TREE, at: [37, 0, -149], rotation: 0, onSurface: true },
    { id: 'cairn', template: S2_CAIRN, at: [70, 0, 150], rotation: 0, onSurface: true },
    { id: 'skiff', template: S2_SKIFF, at: [-315, -1, -314], rotation: 0, onSurface: true },
    { id: 'lookout', template: S2_LOOKOUT, at: [-238, 0, 189], rotation: 0, onSurface: true },
    { id: 'ring', template: S2_STONE_RING, at: [82, -4, 180], rotation: 0, onSurface: true },
  ],
  areas: [
    { id: 'hold-yard', boxes: [{ marker: 'hold.yard' }] },
    { id: 'meadow-ring', boxes: [{ marker: 'meadow.ring' }] },
    { id: 'meadow-cup', boxes: [{ marker: 'meadow.cup' }], protect: notYet('meadow.stair') },
    { id: 'adit-hall', boxes: [{ marker: 'adit.hall' }] },
  ],
  triggers: [
    {
      id: 'bench',
      when: { blockAt: 'hold.bench', block: Block.WORKBENCH },
      set: ['hold.bench'],
      once: true,
      say: 'Fernhold has a working bench again.',
    },
    {
      id: 'meadow-found',
      when: { inArea: 'meadow-ring' },
      set: ['meadow.found'],
      once: true,
      say: 'The Meadow Light stands cold and broken.',
    },
    {
      id: 'meadow-stair',
      when: built('meadow', 'stair', MEADOW_STAIR.length, Block.STONE),
      set: ['meadow.stair'],
      once: true,
      say: 'The stair holds. The hearth-stone waits.',
    },
    {
      id: 'meadow-lit',
      when: { all: [{ flag: 'meadow.stair' }, { blockAt: 'meadow.cup', block: Block.LOG }] },
      set: ['meadow.lit'],
      once: true,
      say: 'The Meadow Light burns. One of three.',
    },
    {
      id: 'hearth',
      when: { blockAt: 'hold.hearth', block: Block.FURNACE },
      set: ['hold.hearth'],
      once: true,
      say: "Warmth returns to Fernhold's hearth.",
    },
    {
      id: 'adit-found',
      when: { inArea: 'adit-hall' },
      set: ['adit.found'],
      once: true,
      say: 'Old picks lie rusting beside the ore.',
    },
  ],
  signs: [
    {
      id: 'ledger',
      at: 'hold.ledger',
      title: "Warden's ledger",
      texts: [
        {
          if: { chapterReached: 1002 },
          lines: [
            'A Light wants fire, and fire a furnace.',
            "Set one in the hold's hearth, then make",
            'coal and torches. The old adit in the hills',
            'still holds iron, if you dare the dark.',
          ],
        },
        {
          if: { chapterReached: 1001 },
          lines: [
            'The Meadow Light needs its stair mended',
            'and a log laid on its hearth-stone.',
            'Tufthops graze the meadow. A shepherd once',
            'hid his things in the roots of a lone tree',
            'not far from the Light.',
          ],
        },
        {
          lines: [
            'Warden, Fernhold is yours, such as it is.',
            'The Lights of Wenmoor have been cold for',
            'years, and the old road with them.',
            'Make the hold fit to work in: a bench first.',
            'Then go out to the Meadow Light; your map',
            'shows where it stands. - The Road Council',
          ],
        },
      ],
      sets: ['ledger.read'],
    },
    {
      id: 'meadow-stone',
      at: 'meadow.stone',
      title: 'The Meadow Light',
      texts: [
        { if: { flag: 'meadow.lit' }, lines: ['The Meadow Light burns. One of three.'] },
        { if: { flag: 'meadow.stair' }, lines: ['Lay a log on the hearth-stone above.'] },
        {
          lines: [
            'Here the road began, and here the first',
            'Light was lit. Its stair has fallen:',
            'mend it with stone, then lay a log on',
            'the hearth-stone at the top.',
          ],
        },
      ],
    },
    {
      id: 'adit-note',
      at: 'adit.note',
      title: "Miner's slate",
      texts: [
        {
          lines: [
            'Good iron in these walls. Mind the side',
            'drift: it fell in on us. Our coal and a',
            'spear are still behind it. Dig, if you',
            'have the light.',
          ],
        },
      ],
    },
  ],
  chests: [
    {
      id: 's1',
      at: 'tree.s1',
      items: [
        { item: Block.TORCH, count: 16 },
        { item: Item.COOKED_MEAT, count: 4 },
      ],
    },
    {
      id: 's2',
      at: 'cairn.s2',
      items: [
        { item: Item.IRON_INGOT, count: 4 },
        { item: Item.SALVE_MOSS, count: 1 },
      ],
    },
    {
      id: 's3',
      at: 'adit.s3',
      items: [
        { item: Item.COAL, count: 12 },
        { item: Item.ANTLER_SPEAR, count: 1 },
      ],
    },
    {
      id: 's4',
      at: 'skiff.s4',
      items: [
        { item: Block.GLASS, count: 8 },
        { item: Item.SALVE_MOSS, count: 2 },
      ],
    },
    {
      id: 's5',
      at: 'lookout.s5',
      items: [
        { item: Item.HEARTWOOD, count: 2 },
        { item: Item.COOKED_MEAT, count: 4 },
      ],
    },
    {
      id: 's6',
      at: 'cleft.s6',
      items: [
        { item: Item.COOKED_MEAT, count: 6 },
        { item: Block.TORCH, count: 12 },
      ],
    },
    {
      id: 's7',
      at: 'grove.s7',
      items: [
        { item: Item.SALVE_MOSS, count: 4 },
        { item: Item.COOKED_MEAT, count: 8 },
      ],
    },
    {
      id: 's8',
      at: 'far.s8',
      items: [
        { item: Block.EMBERGLASS, count: 4 },
        { item: Item.SALVE_MOSS, count: 2 },
      ],
    },
    {
      id: 's9',
      at: 'ring.s9',
      items: [
        { item: Item.IRON_INGOT, count: 9 },
        { item: Item.COAL, count: 4 },
      ],
    },
  ],
  marks: [
    {
      id: 'meadow',
      at: 'meadow.cup',
      symbol: 'flag',
      reveal: { all: [{ flag: 'ledger.read' }, notYet('meadow.lit')] },
    },
    {
      id: 'hearth',
      at: 'hold.hearth',
      symbol: 'flag',
      reveal: { all: [{ chapterReached: 1002 }, notYet('hold.hearth')] },
    },
    {
      id: 'adit',
      at: 'adit.mouth',
      symbol: 'flag',
      reveal: { all: [{ chapterReached: 1002 }, notYet('adit.found')] },
    },
  ],
  book: {
    chapters: [
      { id: 1000, title: 'Fernhold' },
      { id: 1001, title: 'Meadow Light' },
      { id: 1002, title: 'Fire and iron' },
    ],
    tasks: [
      flagTask(1000, 1000, "Read the warden's ledger", 'ledger.read', 5),
      task(1001, 1000, 'Mine 32 logs', 'mine', Block.LOG, 32, 5),
      flagTask(1002, 1000, 'Set a bench in the hold', 'hold.bench', 10),
      task(1003, 1000, 'Make a wooden pickaxe', 'craft', Item.WOODEN_PICKAXE, 1, 5),
      task(1004, 1000, 'Mine 48 stone', 'mine', Block.STONE, 48, 10),
      // Story 2b tuning (content section 12, step 3): the sixth task of chapter 1000.
      task(1035, 1000, 'Store 16 stone', 'store', Block.STONE, 16, 5),
      task(1005, 1001, 'Make a stone pickaxe', 'craft', Item.STONE_PICKAXE, 1, 8),
      flagTask(1006, 1001, 'Find the Meadow Light', 'meadow.found', 12),
      task(1007, 1001, 'Hunt 3 Tufthops', 'hunt', SpeciesId.TUFTHOP, 3, 8),
      flagTask(1008, 1001, "Mend the Light's stair", 'meadow.stair', 14),
      task(1009, 1001, 'Make a stone sword', 'craft', Item.STONE_SWORD, 1, 8),
      flagTask(1010, 1001, 'Kindle the Meadow Light', 'meadow.lit', 12),
      task(1011, 1002, 'Make a furnace', 'craft', Block.FURNACE, 1, 10),
      flagTask(1012, 1002, 'Set a furnace in the hold', 'hold.hearth', 10),
      task(1013, 1002, 'Make 16 coal', 'craft', Item.COAL, 16, 10),
      flagTask(1014, 1002, 'Find the old adit', 'adit.found', 10),
      task(1015, 1002, 'Make 24 torches', 'craft', Block.TORCH, 24, 10),
      task(1016, 1002, 'Mine 20 iron ore', 'mine', Block.IRON_ORE, 20, 12),
    ],
  },
  recipes: {
    unlocks: [
      ...[1, 2, 3, 4, 5, 24].map((recipe) => ({ recipe, unlock: { level: 1 } })),
      ...[6, 7, 8, 26, 21].map((recipe) => ({ recipe, unlock: { level: 2 } })),
      ...[9, 10, 11, 20, 23, 22].map((recipe) => ({ recipe, unlock: { level: 3 } })),
      ...[16, 17, 18].map((recipe) => ({ recipe, unlock: { level: 4 } })),
      ...[12, 13].map((recipe) => ({ recipe, unlock: { level: 5 } })),
      ...[14, 15, 27, 25].map((recipe) => ({ recipe, unlock: { level: 6 } })),
      ...[19, 28].map((recipe) => ({ recipe, unlock: { level: 7 } })),
    ],
    features: [{ feature: 'radar', unlock: { level: 1 } }],
  },
};
