// Neutral test stories of the story kit (Kit 1): data only, no story content. Frozen once pinned.
import {
  STORY3_DEATH_HISTORY_MS,
  STORY3_DEATH_MIN_HEALTH,
  STORY3_FIRE_HEAL_MS,
} from '../game/config';
import { SpeciesId } from '../creatures/species';
import { Item } from '../items/items';
import { RECIPES } from '../items/recipes';
import { Block } from '../world/blocks';
import type { Story } from './story';
import {
  TEST_ARCH,
  TEST_DARK_HALL,
  TEST_BOWL,
  TEST_DUSK,
  TEST_ELL,
  TEST_HEARTH,
  TEST_ROAD,
  TEST_ROOM,
  TEST_HOME,
  TEST_PAD,
  TEST_PLATES,
  TEST_SIGNS,
  TEST_SOCKET,
  TEST_LOCK,
  TEST_TOOLS,
  TEST_YARD,
} from './templates/testTemplates';
import type { StoryPlacement } from './layout';
import { ORIENTATIONS } from './templates/orient';
import type { Condition } from './conditions';
import { MIDNIGHT_COLD_FLAG } from './flags';
import { STORY3_LESSONS } from './story3/lessons';
import { STORY3_RULES, STORY3_SLEEP } from './story3/rules';
import { enOnlyLines, enOnlyText } from '../text/text';

const FLAT_FEW = { terrain: 'flat', trees: 'few' } as const;

/** Story 3's fed fire without its notices of first uses (Story 3 H6): for tests of other things. */
const SILENT_FIRE = {
  fuel: Item.HEARTWOOD,
  healMs: STORY3_FIRE_HEAL_MS,
  hint: enOnlyText('Test notice: it burns.'),
};

/**
 * Kit 1a's test story: two areas east of the start, four `flag` tasks whose triggers use
 * `inArea`, `hasItem`, `time`, `taskDone` and `any` (the bot's sub-goals, AC1.14). The start
 * is generator 2's spawn of seed 1337 (flat, few trees), a standing cell on the base terrain.
 */
export const KIT_FLAGS: Story = {
  id: 'kit-flags',
  name: enOnlyText('Test story: flags'),
  version: 1,
  seed: 1337,
  base: { version: 2, options: FLAT_FEW },
  naturalCamps: false,
  time: 0.25,
  start: { at: [0, 54, 0], yaw: -Math.PI / 2 },
  areas: [
    { id: 'area-a', boxes: [{ from: [6, 50, -2], to: [9, 70, 2] }] },
    { id: 'area-b', boxes: [{ from: [18, 50, 6], to: [21, 75, 9] }] },
  ],
  triggers: [
    { id: 'enter-a', when: { inArea: 'area-a' }, set: ['a.entered'] },
    { id: 'got-log', when: { hasItem: Block.LOG }, set: ['has.log'], once: true },
    {
      id: 'evening',
      when: { all: [{ flag: 'a.entered' }, { time: [0.45, 0.6] }] },
      set: ['evening.seen'],
    },
    {
      id: 'reach-b',
      when: {
        all: [{ taskDone: 1002 }, { any: [{ inArea: 'area-b' }, { hasItem: Block.PLANKS }] }],
      },
      set: ['b.done'],
    },
  ],
  book: {
    chapters: [{ id: 1000, title: enOnlyText('Test chapter: flags') }],
    tasks: [
      {
        id: 1000,
        chapter: 1000,
        label: enOnlyText('Test task: enter area A'),
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: 'a.entered',
      },
      {
        id: 1001,
        chapter: 1000,
        label: enOnlyText('Test task: get a log'),
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: 'has.log',
      },
      {
        id: 1002,
        chapter: 1000,
        label: enOnlyText('Test task: wait for evening'),
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: 'evening.seen',
      },
      {
        id: 1003,
        chapter: 1000,
        label: enOnlyText('Test task: reach area B'),
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: 'b.done',
      },
    ],
  },
  recipes: 'all',
};

/**
 * Kit 1a's version test story (AC1.10): version 3, worlds below version 2 must restart.
 * One area and one task; the same base as `kit-flags`.
 */
export const KIT_VERSIONS: Story = {
  id: 'kit-versions',
  name: enOnlyText('Test story: versions'),
  version: 3,
  resetBelow: 2,
  seed: 1337,
  base: { version: 2, options: FLAT_FEW },
  naturalCamps: false,
  time: 0.25,
  start: { at: [0, 54, 0], yaw: -Math.PI / 2 },
  areas: [{ id: 'area-a', boxes: [{ from: [6, 50, -2], to: [9, 70, 2] }] }],
  triggers: [{ id: 'enter-a', when: { inArea: 'area-a' }, set: ['a.entered'] }],
  book: {
    chapters: [{ id: 1000, title: enOnlyText('Test chapter: versions') }],
    tasks: [
      {
        id: 1000,
        chapter: 1000,
        label: enOnlyText('Test task: enter area A'),
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: 'a.entered',
      },
    ],
  },
  recipes: 'all',
};

/**
 * Kit 1b's zone story (scenario `zones`, AC2.12): the walled test yard east of the start,
 * its gate facing west, protected with the margin rule's 5 cells up to the world top. The
 * book: enter the yard through the gate, then get stone (which must be mined outside the
 * protected zone).
 */
export const KIT_ZONES: Story = {
  id: 'kit-zones',
  name: enOnlyText('Test story: zones'),
  version: 1,
  seed: 1337,
  base: { version: 2, options: FLAT_FEW },
  naturalCamps: false,
  time: 0.25,
  start: { at: [0, 54, 0], yaw: -Math.PI / 2 },
  placements: [{ id: 'yard', template: TEST_YARD, at: [8, 0, -4], rotation: 270, onSurface: true }],
  areas: [
    { id: 'yard-inner', boxes: [{ marker: 'yard.inner' }] },
    {
      id: 'yard-zone',
      boxes: [{ marker: 'yard.walls', margin: 5, top: true }],
      protect: { always: true },
    },
  ],
  triggers: [
    { id: 'enter-yard', when: { inArea: 'yard-inner' }, set: ['yard.entered'] },
    {
      id: 'got-stone',
      when: { all: [{ taskDone: 1000 }, { hasItem: Block.STONE }] },
      set: ['has.stone'],
    },
  ],
  // The meadow camp leaves when the yard is entered (scenario `story-camps`, AC2.8).
  camps: [
    {
      id: 'meadow',
      species: SpeciesId.TUFTHOP,
      count: 3,
      at: [-12, 54, 10],
      while: { not: { flag: 'yard.entered' } },
    },
    { id: 'pasture', species: SpeciesId.BRAMBLEBUCK, count: 2, at: [-14, 54, -14] },
  ],
  // The gate's mark is always on the map; the far mark appears once the yard was entered.
  marks: [
    { id: 'gate', at: 'yard.gate', symbol: 'flag', reveal: { always: true } },
    { id: 'far', at: [-60, 54, 40], symbol: 'flag', reveal: { flag: 'yard.entered' } },
  ],
  book: {
    chapters: [{ id: 1000, title: enOnlyText('Test chapter: zones') }],
    tasks: [
      {
        id: 1000,
        chapter: 1000,
        label: enOnlyText('Test task: enter the yard'),
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: 'yard.entered',
      },
      {
        id: 1001,
        chapter: 1000,
        label: enOnlyText('Test task: get stone'),
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: 'has.stone',
      },
    ],
  },
  recipes: 'all',
};

/** Columns between two gallery placements (each template is at most 9 wide). */
const GALLERY_STEP = 12;

/**
 * Kit 1b's template story (scenario `templates`, AC2.6): every test template in all 8
 * orientations in rows on hilly ground, and the yard on a hillside (its foundation fills
 * the low side, `clearAbove` cuts the high side). The start is the hillside yard's floor.
 */
export const KIT_TEMPLATES: Story = {
  id: 'kit-templates',
  name: enOnlyText('Test story: templates'),
  version: 1,
  seed: 1337,
  base: { version: 2, options: { terrain: 'hilly', trees: 'few' } },
  naturalCamps: false,
  time: 0.25,
  start: { at: 'hill.inner', yaw: Math.PI },
  placements: [
    { id: 'hill', template: TEST_YARD, at: [12, 0, -4], rotation: 0, onSurface: true },
    ...[TEST_YARD, TEST_ELL, TEST_ARCH].flatMap((template, row) =>
      ORIENTATIONS.map((o, i): StoryPlacement => ({
        id: `${template.id}-${o.rotation}${o.mirror ? 'm' : ''}`,
        template,
        at: [-48 + i * GALLERY_STEP, 0, 16 + row * GALLERY_STEP],
        rotation: o.rotation,
        mirror: o.mirror,
        onSurface: true,
      })),
    ),
  ],
  areas: [
    { id: 'hill-yard', boxes: [{ marker: 'hill.inner' }] },
    // Every yard's walls are a closed region: the margin rule wants them protected.
    {
      id: 'yard-zones',
      boxes: [
        'hill',
        ...ORIENTATIONS.map((o) => `test-yard-${o.rotation}${o.mirror ? 'm' : ''}`),
      ].map((id) => ({ marker: `${id}.walls`, margin: 5, top: true as const })),
      protect: { always: true },
    },
  ],
  triggers: [{ id: 'in-yard', when: { inArea: 'hill-yard' }, set: ['in.yard'] }],
  book: {
    chapters: [{ id: 1000, title: enOnlyText('Test chapter: templates') }],
    tasks: [
      {
        id: 1000,
        chapter: 1000,
        label: enOnlyText('Test task: stand in the yard'),
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: 'in.yard',
      },
    ],
  },
  recipes: 'all',
};

/**
 * Kit 1c's sign story (scenario `signs`, AC3.4): three signs in a row east of the start.
 * Sign B's text changes once sign A was read; the middle board has no entry ("Nothing is
 * written here."). The book: read A, then B.
 */
export const KIT_SIGNS: Story = {
  id: 'kit-signs',
  name: enOnlyText('Test story: signs'),
  version: 1,
  seed: 1337,
  base: { version: 2, options: FLAT_FEW },
  naturalCamps: false,
  time: 0.25,
  start: { at: [0, 54, 0], yaw: -Math.PI / 2 },
  placements: [{ id: 'signs', template: TEST_SIGNS, at: [3, 0, -2], rotation: 0, onSurface: true }],
  areas: [],
  triggers: [],
  signs: [
    {
      id: 'sign-a',
      at: 'signs.a',
      title: enOnlyText('Test sign A'),
      texts: [{ lines: enOnlyLines(['Test text: this is sign A.', 'Reading it sets a flag.']) }],
      sets: ['a.read'],
    },
    {
      id: 'sign-b',
      at: 'signs.b',
      title: enOnlyText('Test sign B'),
      texts: [
        { if: { flag: 'a.read' }, lines: enOnlyLines(['Test text: sign A was read.']) },
        { lines: enOnlyLines(['Test text: read sign A first.']) },
      ],
      sets: ['b.read'],
    },
  ],
  book: {
    chapters: [{ id: 1000, title: enOnlyText('Test chapter: signs') }],
    tasks: [
      {
        id: 1000,
        chapter: 1000,
        label: enOnlyText('Test task: read sign A'),
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: 'a.read',
      },
      {
        id: 1001,
        chapter: 1000,
        label: enOnlyText('Test task: read sign B'),
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: 'b.read',
      },
    ],
  },
  recipes: 'all',
};

/**
 * Kit 1c's combined story (scenario `kit-all`, AC3.5, AC3.6): every tool of the kit in one
 * book. Enter the meadow (an area), read the old sign (its text depends on the meadow, it
 * sets a flag), and a trigger chain opens the gate: the yard's protection ends with it, the
 * camp in the yard leaves and the gate's map mark shows; then walk into the yard.
 */
export const KIT_ALL: Story = {
  id: 'kit-all',
  name: enOnlyText('Test story: all tools'),
  version: 1,
  seed: 1337,
  base: { version: 2, options: FLAT_FEW },
  naturalCamps: false,
  time: 0.25,
  start: { at: [0, 54, 0], yaw: -Math.PI / 2 },
  placements: [
    { id: 'yard', template: TEST_YARD, at: [8, 0, -4], rotation: 270, onSurface: true },
    { id: 'post', template: TEST_SIGNS, at: [-6, 0, -6], rotation: 0, onSurface: true },
  ],
  areas: [
    { id: 'meadow', boxes: [{ from: [-3, 50, 6], to: [3, 70, 10] }] },
    { id: 'yard-inner', boxes: [{ marker: 'yard.inner' }] },
    // The closed yard (the margin rule), protected until the gate opens.
    {
      id: 'yard-zone',
      boxes: [{ marker: 'yard.walls', margin: 5, top: true }],
      protect: { not: { flag: 'gate.open' } },
    },
  ],
  triggers: [
    { id: 'enter-meadow', when: { inArea: 'meadow' }, set: ['meadow.entered'] },
    // The chain: the clue needs both flags, the gate opens on the clue.
    {
      id: 'clue',
      when: { all: [{ flag: 'meadow.entered' }, { flag: 'sign.read' }] },
      set: ['clue.found'],
    },
    { id: 'open-gate', when: { flag: 'clue.found' }, set: ['gate.open'], once: true },
    {
      id: 'enter-yard',
      when: { all: [{ flag: 'gate.open' }, { inArea: 'yard-inner' }] },
      set: ['yard.entered'],
    },
  ],
  signs: [
    {
      id: 'old-sign',
      at: 'post.a',
      title: enOnlyText('Test sign: the old sign'),
      texts: [
        {
          if: { flag: 'meadow.entered' },
          lines: enOnlyLines(['Test text: the gate will open now.']),
        },
        { lines: enOnlyLines(['Test text: visit the meadow first.']) },
      ],
      sets: ['sign.read'],
    },
  ],
  camps: [
    {
      id: 'yard-camp',
      species: SpeciesId.TUFTHOP,
      count: 2,
      at: 'yard.inner',
      while: { not: { flag: 'gate.open' } },
    },
  ],
  marks: [{ id: 'gate', at: 'yard.gate', symbol: 'flag', reveal: { flag: 'clue.found' } }],
  book: {
    chapters: [{ id: 1000, title: enOnlyText('Test chapter: all tools') }],
    tasks: [
      {
        id: 1000,
        chapter: 1000,
        label: enOnlyText('Test task: enter the meadow'),
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: 'meadow.entered',
      },
      {
        id: 1001,
        chapter: 1000,
        label: enOnlyText('Test task: read the old sign'),
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: 'sign.read',
      },
      {
        id: 1002,
        chapter: 1000,
        label: enOnlyText('Test task: open the gate'),
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: 'gate.open',
      },
      {
        id: 1003,
        chapter: 1000,
        label: enOnlyText('Test task: enter the yard'),
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: 'yard.entered',
      },
    ],
  },
  recipes: 'all',
};

/** Story 1a: the den's centre column, chosen with `scripts/kitExtrasSite.ts`. */
const KIT_EXTRAS_DEN_AT: readonly [number, number, number] = [30, 54, -16];

/**
 * Story 1a's tool story (scenarios `socket`, `story-chest`, `story-fight`; AC1.7): a story
 * chest holding a sword, food and the socket's block; a socket cell with a `blockAt`
 * trigger that speaks (`say`); a tier-1 hostile story camp that appears when the socket is
 * filled, behind a `hunt` task. The book: take the sword, fill the socket, defeat one.
 */
export const KIT_EXTRAS: Story = {
  id: 'kit-extras',
  name: enOnlyText('Test story: extras'),
  version: 1,
  seed: 1337,
  base: { version: 2, options: FLAT_FEW },
  naturalCamps: false,
  time: 0.25,
  start: { at: [0, 54, 0], yaw: -Math.PI / 2 },
  placements: [{ id: 'altar', template: TEST_SOCKET, at: [4, 0, 4], rotation: 0, onSurface: true }],
  areas: [],
  chests: [
    {
      id: 'supply',
      at: 'altar.chest',
      items: [
        { item: Block.GLOWING_WARDSTONE, count: 1 },
        { item: Item.STONE_SWORD, count: 1 },
        { item: Item.COOKED_MEAT, count: 4 },
      ],
    },
  ],
  triggers: [
    {
      id: 'fill-socket',
      when: { blockAt: 'altar.socket', block: Block.GLOWING_WARDSTONE },
      set: ['socket.lit'],
      once: true,
      say: enOnlyText('Test notice: the socket is filled.'),
    },
    {
      id: 'armed',
      when: { hasItem: Item.STONE_SWORD },
      set: ['sword.taken'],
      once: true,
    },
    {
      id: 'den-cleared',
      when: { taskDone: 1002 },
      set: ['den.cleared'],
      say: enOnlyText('Test notice: the camp is cleared.'),
    },
  ],
  camps: [
    {
      id: 'den',
      species: SpeciesId.SNARLSTUMP,
      count: 2,
      at: KIT_EXTRAS_DEN_AT,
      tier: 1,
      while: { all: [{ flag: 'socket.lit' }, { not: { flag: 'den.cleared' } }] },
    },
  ],
  book: {
    chapters: [{ id: 1000, title: enOnlyText('Test chapter: extras') }],
    tasks: [
      flagTask(1000, 'Test task: take the sword', 'sword.taken'),
      flagTask(1001, 'Test task: fill the socket', 'socket.lit'),
      {
        id: 1002,
        chapter: 1000,
        label: enOnlyText('Test task: defeat a Snarlstump'),
        type: 'hunt',
        target: SpeciesId.SNARLSTUMP,
        count: 1,
        xp: 10,
      },
      flagTask(1003, 'Test task: see the camp cleared', 'den.cleared'),
    ],
  },
  recipes: 'all',
};

/** Story 2a: the building cells of the pad, each to hold planks. */
const PAD_WALL = (['w1', 'w2', 'w3', 'w4', 'w5', 'w6'] as const).map((m) => ({
  blockAt: `pad.${m}`,
  block: Block.PLANKS,
}));

/**
 * Story 2a's engine story (plan 6.6, AC1.2–AC1.8): base generator 4 with natural camps (its
 * guard camps among them), its own unlock table, three chapters: a mine, a six-cell build and
 * a story chest; a craft and a Cragkeeper hunt with a guard-camp map target; a place. The
 * start is generator 4's spawn of seed 1337 (balanced, few trees).
 */
export const KIT_PROGRESS: Story = {
  id: 'kit-progress',
  name: enOnlyText('Test story: progress'),
  version: 1,
  seed: 1337,
  base: { version: 4, options: { terrain: 'balanced', trees: 'few' } },
  naturalCamps: true,
  time: 0.25,
  start: { at: [0, 56, 0], yaw: -Math.PI / 2 },
  placements: [{ id: 'pad', template: TEST_PAD, at: [4, 0, 4], rotation: 0, onSurface: true }],
  areas: [],
  chests: [
    {
      id: 'supply',
      at: 'pad.chest',
      items: [
        { item: Item.IRON_SWORD, count: 1 },
        { item: Item.SALVE_MOSS, count: 8 },
        { item: Item.COOKED_MEAT, count: 8 },
      ],
    },
  ],
  triggers: [
    {
      id: 'wall',
      when: { all: PAD_WALL },
      set: ['wall.built'],
      once: true,
      say: enOnlyText('Test notice: the wall stands.'),
    },
    { id: 'supply', when: { hasItem: Item.IRON_SWORD }, set: ['supply.taken'], once: true },
  ],
  book: {
    chapters: [
      { id: 1000, title: enOnlyText('Test chapter: first') },
      { id: 1001, title: enOnlyText('Test chapter: second') },
      { id: 1002, title: enOnlyText('Test chapter: third') },
    ],
    tasks: [
      {
        id: 1000,
        chapter: 1000,
        label: enOnlyText('Test task: mine 6 logs'),
        type: 'mine',
        target: Block.LOG,
        count: 6,
        xp: 30,
      },
      { ...flagTask(1001, 'Test task: build the wall', 'wall.built'), xp: 30 },
      { ...flagTask(1002, 'Test task: take the supplies', 'supply.taken'), xp: 30 },
      {
        id: 1003,
        chapter: 1001,
        label: enOnlyText('Test task: make a wooden pickaxe'),
        type: 'craft',
        target: Item.WOODEN_PICKAXE,
        count: 1,
        xp: 40,
      },
      {
        id: 1004,
        chapter: 1001,
        label: enOnlyText('Test task: defeat a Cragkeeper'),
        type: 'hunt',
        target: SpeciesId.CRAGKEEPER,
        count: 1,
        xp: 60,
        mapTarget: { kind: 'guardCamp' },
      },
      {
        id: 1005,
        chapter: 1002,
        label: enOnlyText('Test task: place a workbench'),
        type: 'place',
        target: Block.WORKBENCH,
        count: 1,
        xp: 20,
      },
    ],
  },
  recipes: {
    unlocks: [
      // planks, sticks, workbench, wooden pickaxe
      ...[1, 2, 3, 4].map((recipe) => ({ recipe, unlock: { level: 1 } })),
      // wooden axe, wooden shovel, stone pickaxe
      ...[5, 6, 7].map((recipe) => ({ recipe, unlock: { level: 2 } })),
      // stone axe, stone shovel, furnace, coal; the torch after the Cragkeeper
      ...[8, 9, 10, 11].map((recipe) => ({ recipe, unlock: { level: 3 } })),
      { recipe: 20, unlock: { task: 1004 } },
    ],
  },
};

/**
 * Guide 1a's test story (scenario `guide-quest`): base generator 4 with natural camps, two
 * chapters with an intro each, every task with a description and three hints, an ending, a
 * six-cell build (`blockAt` under `all`), a hunt of an animal species, a mark (task-bound in
 * Guide 1b) and a flag task reached on foot. Its texts follow the writing rule
 * (`src/story/plainText.ts`).
 */
export const KIT_GUIDE: Story = {
  id: 'kit-guide',
  name: enOnlyText('Test story: guidance'),
  version: 1,
  seed: 1337,
  base: { version: 4, options: { terrain: 'balanced', trees: 'few' } },
  naturalCamps: true,
  time: 0.25,
  start: { at: [0, 56, 0], yaw: -Math.PI / 2 },
  placements: [{ id: 'pad', template: TEST_PAD, at: [4, 0, 4], rotation: 0, onSurface: true }],
  areas: [{ id: 'meadow', boxes: [{ from: [-4, 30, 12], to: [4, 110, 18] }] }],
  triggers: [
    { id: 'enter-meadow', when: { inArea: 'meadow' }, set: ['meadow.entered'], once: true },
    {
      id: 'wall',
      when: { all: PAD_WALL },
      set: ['wall.built'],
      once: true,
      say: enOnlyText('Test notice: the wall stands.'),
    },
  ],
  marks: [{ id: 'pad-mark', at: 'pad.w1', symbol: 'flag', tasks: [1000] }],
  book: {
    chapters: [
      {
        id: 1000,
        title: enOnlyText('Test chapter: first'),
        intro: enOnlyText(
          'This is the first test chapter. Walk to the meadow and build a small wall on the brick pad. Take your time and look around.',
        ),
      },
      {
        id: 1001,
        title: enOnlyText('Test chapter: second'),
        intro: enOnlyText(
          'The second test chapter is about wood and animals. Cut some logs. Then find a small animal and hunt it.',
        ),
      },
    ],
    tasks: [
      {
        ...flagTask(1000, 'Test task: visit the meadow', 'meadow.entered'),
        about: enOnlyText('Walk to the meadow. It lies south of the start.'),
        hints: [
          enOnlyText('Look around the start. The meadow is not far.'),
          enOnlyText('The meadow is a short walk from the start, to the south.'),
          enOnlyText('Walk about 15 blocks to the south (the map shows south at the bottom).'),
        ],
      },
      {
        ...flagTask(1001, 'Test task: build the wall', 'wall.built'),
        about: enOnlyText('Build the wall on the brick pad. Place 6 planks in a row.'),
        hints: [
          enOnlyText('The brick pad is close to the start.'),
          enOnlyText('The wall is a row of six cells on the far edge of the pad.'),
          enOnlyText('Place one plank in each of the six cells of the row, on the pad.'),
        ],
      },
      {
        id: 1002,
        chapter: 1001,
        label: enOnlyText('Test task: mine 6 logs'),
        type: 'mine',
        target: Block.LOG,
        count: 6,
        xp: 30,
        about: enOnlyText('Cut 6 logs from the trees.'),
        hints: [
          enOnlyText('Logs come from trees.'),
          enOnlyText('Look for a tree and break its trunk.'),
          enOnlyText('Walk up to a tree and hold the break button on the trunk.'),
        ],
      },
      {
        id: 1003,
        chapter: 1001,
        label: enOnlyText('Test task: hunt a Tufthop'),
        type: 'hunt',
        target: SpeciesId.TUFTHOP,
        count: 1,
        xp: 40,
        about: enOnlyText('Hunt a Tufthop. These small animals live in camps.'),
        hints: [
          enOnlyText('Tufthops live in camps on open ground.'),
          enOnlyText('Walk over open ground and look for a small group of animals.'),
          enOnlyText('Find a camp of Tufthops and hit one until it falls.'),
        ],
      },
    ],
    ending: enOnlyText('You finished the test book. Well done. There is nothing more to do here.'),
  },
  recipes: 'all',
};

/**
 * Guide 1b's test story (scenario `guide-sites`): `kit-guide` with the hunt in the first
 * chapter next to the build (so a lab point has a build task and a hunt open together), the
 * mark bound to the meadow task, and no mark on the build task (it gets the implicit
 * `buildSite` target). Same base, pad and texts.
 */
export const KIT_SITES: Story = {
  ...KIT_GUIDE,
  id: 'kit-sites',
  name: enOnlyText('Test story: sites'),
  book: {
    ...KIT_GUIDE.book,
    tasks: KIT_GUIDE.book.tasks.map((t) => (t.id === 1003 ? { ...t, chapter: 1000 } : t)),
  },
};

/** A `flag` task of chapter 1000 worth 10 XP. */
function flagTask(
  id: number,
  label: string,
  flag: string,
  xp = 10,
): Story['book']['tasks'][number] {
  return {
    id,
    chapter: 1000,
    label: enOnlyText(label),
    type: 'flag',
    target: 0,
    count: 1,
    xp,
    flag,
  };
}

/**
 * Trial 1a's plate story (scenario `plates`): a walled, protected yard with two plates that
 * take blocks (`b` dirt only), a stone that glows per plate, a block that appears in the yard
 * while `b` is pressed, and a door that opens for good once `a` alone is pressed after `b` was.
 */
export const KIT_PLATES: Story = {
  id: 'kit-plates',
  name: enOnlyText('Test story: plates'),
  version: 1,
  seed: 1337,
  base: { version: 2, options: FLAT_FEW },
  naturalCamps: false,
  time: 0.25,
  start: { at: [0, 54, 0], yaw: -Math.PI / 2 },
  placements: [
    { id: 'yard', template: TEST_PLATES, at: [8, 0, -3], rotation: 270, onSurface: true },
  ],
  areas: [
    {
      id: 'yard-zone',
      boxes: [{ marker: 'yard.walls', margin: 5, top: true }],
      protect: { always: true },
      open: [
        { at: 'yard.on-a', blocks: 'any' },
        { at: 'yard.on-b', blocks: [Block.DIRT] },
      ],
    },
  ],
  triggers: [
    { id: 'press-b', when: { pressed: 'yard.b' }, set: ['b.pressed'], once: true },
    {
      id: 'only-a',
      when: {
        all: [{ flag: 'b.pressed' }, { pressed: 'yard.a' }, { not: { pressed: 'yard.b' } }],
      },
      set: ['door.open'],
      once: true,
    },
  ],
  appearing: [
    {
      id: 'stone-a',
      at: 'yard.stone-a',
      block: Block.GLOWING_WARDSTONE,
      when: { pressed: 'yard.a' },
    },
    {
      id: 'stone-b',
      at: 'yard.stone-b',
      block: Block.GLOWING_WARDSTONE,
      when: { pressed: 'yard.b' },
    },
    { id: 'block', at: 'yard.block', block: Block.STONE, when: { pressed: 'yard.b' } },
    { id: 'door', at: 'yard.door', block: Block.AIR, when: { flag: 'door.open' } },
  ],
  book: {
    chapters: [{ id: 1000, title: enOnlyText('Test chapter: plates') }],
    tasks: [
      {
        id: 1000,
        chapter: 1000,
        label: enOnlyText('Test task: press plate B'),
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: 'b.pressed',
      },
      {
        id: 1001,
        chapter: 1000,
        label: enOnlyText('Test task: press plate A alone'),
        type: 'flag',
        target: 0,
        count: 1,
        xp: 10,
        flag: 'door.open',
      },
    ],
  },
  recipes: 'all',
};

/**
 * Trial 1c's story of the body rules (scenarios `fed-fire`, `story-death`, `food-limit`):
 * Story 3's rules with neutral texts, a protected hearth with a fixed campfire, a chest with
 * more food than one can carry and one with the fuel. Alone only (`rooms: false`).
 */
export const KIT_BODY: Story = {
  id: 'kit-body',
  name: enOnlyText('Test story: body rules'),
  version: 1,
  seed: 1337,
  base: { version: 2, options: FLAT_FEW },
  naturalCamps: false,
  rooms: false,
  time: 0.25,
  start: { at: 'hearth.stand', yaw: Math.PI },
  placements: [
    { id: 'hearth', template: TEST_HEARTH, at: [8, 0, -3], rotation: 0, onSurface: true },
  ],
  areas: [
    {
      id: 'hearth-zone',
      boxes: [{ marker: 'hearth.floor', margin: 2, top: true }],
      protect: { always: true },
    },
  ],
  chests: [
    {
      id: 'food',
      at: 'hearth.food',
      items: [
        { item: Item.COOKED_MEAT, count: 5 },
        { item: Item.RAW_MEAT, count: 4 },
        { item: Block.TORCH, count: 3 },
      ],
    },
    {
      id: 'fuel',
      at: 'hearth.fuel',
      items: [
        { item: Item.HEARTWOOD, count: 3 },
        { item: Item.TUFT, count: 1 },
      ],
    },
  ],
  // By what only these chests hold: a scenario starts with food or wood without a level-up.
  triggers: [
    {
      id: 'food-taken',
      when: { hasItem: Block.TORCH },
      set: ['food.taken'],
      once: true,
    },
    { id: 'fuel-taken', when: { hasItem: Item.TUFT }, set: ['fuel.taken'], once: true },
  ],
  rules: {
    ...STORY3_RULES,
    // The body alone: `kit-home` has the nights.
    sleep: undefined,
    fire: {
      fuel: Item.HEARTWOOD,
      healMs: STORY3_FIRE_HEAL_MS,
      hint: enOnlyText('Test notice: it burns.'),
    },
    death: {
      historyMs: STORY3_DEATH_HISTORY_MS,
      minHealth: STORY3_DEATH_MIN_HEALTH,
      says: {
        food: enOnlyText('Test notice: you died and lost your food.'),
        foodFirst: enOnlyText('Test notice: your first food is lost; a chest keeps it.'),
        plain: enOnlyText('Test notice: you died.'),
        atFire: enOnlyText('You are at your fire.'),
      },
    },
    // Story 3 H6: Story 3's own lines, in English like every test text.
    lessons: STORY3_LESSONS.map((row) => ({
      ...row,
      lines: row.lines.map((l) => ({ id: l.id, text: enOnlyText(l.text.en) })),
    })),
  },
  book: {
    chapters: [{ id: 1000, title: enOnlyText('Test chapter: body rules') }],
    tasks: [
      // Together they lift the player to level 3: 24 health.
      flagTask(1000, 'Test task: take some food', 'food.taken', 70),
      flagTask(1001, 'Test task: take the fuel', 'fuel.taken', 70),
    ],
  },
  recipes: 'all',
};

/** A trigger that sets a flag at a light of the dark hall. */
const atLight = (n: number) =>
  ({ id: `light-${n}`, when: { inArea: `at-light-${n}` }, set: [`light-${n}.reached`] }) as const;

/**
 * Trial 1d's story of the dark (scenarios `murklings`, `murkling-window`): a hall with four
 * lights, 4, 7 and 9 dark steps between them, and Story 3's body rules. Alone only.
 */
export const KIT_DARK: Story = {
  id: 'kit-dark',
  name: enOnlyText('Test story: dark hall'),
  version: 1,
  seed: 1337,
  base: { version: 2, options: FLAT_FEW },
  naturalCamps: false,
  rooms: false,
  time: 0.25,
  start: { at: 'dark.light-1', yaw: -Math.PI / 2 },
  placements: [
    { id: 'dark', template: TEST_DARK_HALL, at: [8, 0, -7], rotation: 0, onSurface: true },
  ],
  areas: [
    { id: 'hall', boxes: [{ marker: 'dark.hall' }] },
    { id: 'at-light-2', boxes: [{ marker: 'dark.light-2', margin: 1 }] },
    { id: 'at-light-3', boxes: [{ marker: 'dark.light-3', margin: 1 }] },
    { id: 'at-light-4', boxes: [{ marker: 'dark.light-4', margin: 1 }] },
  ],
  dark: [{ id: 'hall', area: 'hall', count: 6 }],
  chests: [
    {
      id: 'supply',
      at: 'dark.supply',
      items: [
        { item: Item.STONE_SWORD, count: 1 },
        { item: Item.COOKED_MEAT, count: 6 },
      ],
    },
  ],
  triggers: [
    { id: 'supply', when: { hasItem: Item.COOKED_MEAT }, set: ['supply.taken'], once: true },
    atLight(2),
    atLight(3),
    atLight(4),
  ],
  rules: { ...STORY3_RULES, fire: SILENT_FIRE },
  book: {
    chapters: [{ id: 1000, title: enOnlyText('Test chapter: the dark hall') }],
    tasks: [
      flagTask(1000, 'Test task: take the supply', 'supply.taken', 10),
      flagTask(1001, 'Test task: reach the second light', 'light-2.reached', 10),
      flagTask(1002, 'Test task: reach the third light', 'light-3.reached', 10),
      flagTask(1003, 'Test task: reach the last light', 'light-4.reached', 10),
    ],
  },
  recipes: 'all',
};

/**
 * Story 3 H1: a room with a door and a plate for two players, and a keepers' lamp that stays in
 * the world: it lies in the store and goes back there when a guest leaves with it.
 */
export const KIT_ROOM: Story = {
  id: 'kit-room',
  name: enOnlyText('Test story: room'),
  version: 1,
  seed: 1337,
  base: { version: 2, options: FLAT_FEW },
  naturalCamps: false,
  time: 0.25,
  start: { at: [0, 54, 0], yaw: -Math.PI / 2 },
  placements: [{ id: 'room', template: TEST_ROOM, at: [8, 0, -3], rotation: 270, onSurface: true }],
  areas: [
    {
      id: 'room-zone',
      boxes: [{ marker: 'room.walls', margin: 5, top: true }],
      protect: { always: true },
    },
  ],
  chests: [
    {
      id: 'store',
      at: 'room.store',
      items: [
        { item: Block.KEEPERS_LAMP, count: 1 },
        { item: Block.TORCH, count: 4 },
      ],
    },
    { id: 'spare', at: 'room.spare', items: [{ item: Item.COOKED_MEAT, count: 4 }] },
  ],
  keepsakes: [{ item: Block.KEEPERS_LAMP, chest: 'store' }],
  triggers: [
    { id: 'plate-pressed', when: { pressed: 'room.plate' }, set: ['door.open'], once: true },
  ],
  appearing: [{ id: 'door', at: 'room.door', block: Block.AIR, when: { flag: 'door.open' } }],
  book: {
    chapters: [{ id: 1000, title: enOnlyText('Test chapter: room') }],
    tasks: [flagTask(1000, 'Test task: open the door', 'door.open')],
  },
  recipes: 'all',
};

/** Story 3 H3: the ruin is a home: a roof (27 of its 30 cells), a furnace and a chest. */
const HOME_DONE: Condition = {
  all: [
    { covered: 'home.floor', atLeast: 27, up: 8 },
    { blockIn: 'home', block: Block.FURNACE },
    { blockIn: 'home', block: Block.CHEST },
  ],
};

/**
 * Story 3 H3: a ruin on flat ground that becomes a home, and Murklings round it by night once the
 * lamp was taken: sleep, roofs and the dark outdoors, the tools of Story 3's shore.
 */
export const KIT_HOME: Story = {
  id: 'kit-home',
  name: enOnlyText('Test story: home'),
  version: 2,
  // The flattest 61 × 61 blocks near a start: one step of height.
  seed: 5,
  base: { version: 2, options: FLAT_FEW },
  naturalCamps: false,
  time: 0.25,
  start: { at: 'home.stand', yaw: 0 },
  placements: [
    { id: 'home', template: TEST_HOME, at: [-15, 0, -83], rotation: 0, onSurface: true },
  ],
  areas: [
    // 12 blocks around the bowl (-12, 57, -72), 8 below to 24 above.
    { id: 'home', boxes: [{ from: [-24, 49, -84], to: [0, 81, -60] }] },
    { id: 'bowl', boxes: [{ marker: 'home.hearth' }], protect: { always: true } },
    { id: 'night', boxes: [{ from: [-42, 53, -102], to: [18, 68, -42] }] },
  ],
  chests: [
    {
      id: 'store',
      at: 'home.store',
      items: [
        { item: Block.STONE, count: 40 },
        { item: Block.TORCH, count: 12 },
        { item: Block.FURNACE, count: 1 },
        { item: Block.CHEST, count: 1 },
        { item: Block.KEEPERS_LAMP, count: 1 },
      ],
    },
  ],
  triggers: [
    {
      id: 'lamp-taken',
      when: { hasItem: Block.KEEPERS_LAMP },
      set: ['home.haunted'],
      once: true,
    },
    { id: 'home-done', when: HOME_DONE, set: ['home.done'], once: true },
    {
      id: 'first-dusk',
      when: { all: [{ flag: 'home.haunted' }, { time: [0.5, 0] }] },
      once: true,
      say: {
        en: 'It gets dark. Something small is moving near your home.',
        de: 'Es wird dunkel. Bei deinem Zuhause bewegt sich etwas Kleines.',
      },
    },
  ],
  // H4: the bowl goes out at midnight; a log anywhere on it lights it again.
  appearing: [
    { id: 'cold-bowl', at: 'home.bowl', block: Block.AIR, when: { flag: MIDNIGHT_COLD_FLAG } },
  ],
  feeds: [
    {
      at: 'home.log',
      block: Block.LOG,
      when: { flag: MIDNIGHT_COLD_FLAG },
      clears: [MIDNIGHT_COLD_FLAG],
    },
  ],
  dark: [
    {
      id: 'night',
      area: 'night',
      count: 6,
      when: { flag: 'home.haunted' },
      night: true,
      onFoot: true,
    },
  ],
  rules: {
    ...STORY3_RULES,
    fire: SILENT_FIRE,
    sleep: {
      ...STORY3_SLEEP,
      home: 'home',
      full: HOME_DONE,
      midnight: { when: { flag: 'home.haunted' } },
      marks: [
        { when: HOME_DONE, sets: ['home.slept'] },
        { when: { flag: 'home.haunted' }, sets: ['home.held'] },
      ],
      says: {
        ...STORY3_SLEEP.says,
        part: {
          en: 'Sleep gives half your health back. A finished home gives all.',
          de: 'Schlaf heilt dich zur Hälfte. Ein fertiges Zuhause heilt dich ganz.',
        },
        full: {
          en: 'You slept at home. You wake up whole.',
          de: 'Du hast zu Hause geschlafen. Du wachst ganz gesund auf.',
        },
        midnight: {
          en: 'It is midnight, and the fire bowl is cold. It wants a log.',
          de: 'Es ist Mitternacht, und die Feuerschale ist kalt. Sie braucht Holz.',
        },
        cold: {
          en: 'The fire bowl is cold. Feed it first.',
          de: 'Die Feuerschale ist kalt. Leg zuerst Holz hinein.',
        },
      },
    },
  },
  book: {
    chapters: [{ id: 1000, title: enOnlyText('Test chapter: home') }],
    tasks: [
      flagTask(1000, 'Test task: finish the home', 'home.done'),
      flagTask(1001, 'Test task: sleep at home', 'home.slept'),
      // The storybook's task of section 9, in its words.
      {
        ...flagTask(1002, '', 'home.held'),
        label: { en: 'Sleep through a night at home', de: 'Eine Nacht zu Hause durchschlafen' },
        about: {
          en: 'Sleep at the fire by your house until morning. Small ones came out of the Works. At night they stand in every dark corner there.',
          de: 'Schlaf am Feuer bei deinem Haus bis zum Morgen. Kleine Wesen kamen aus dem Alten Werk. Nachts stehen sie dort in jeder dunklen Ecke.',
        },
        hints: [
          {
            en: 'They fear light and cannot open a wall. Walk round your home at dusk: where is it dark?',
            de: 'Sie fürchten Licht und kommen durch keine Mauer. Geh am Abend um dein Zuhause: Wo ist es dunkel?',
          },
          {
            en: 'The fire keeps them nine steps away. It must be twelve, or a wall must stand between. If the bowl goes cold, feed it a log.',
            de: 'Das Feuer hält sie neun Schritte fern. Es müssen zwölf sein, oder eine Mauer muss dazwischen stehen. Wird die Schale kalt, leg einen Stamm hinein.',
          },
          {
            en: 'Set eight torches in a ring, eight steps from the fire bowl, and one beside it. Then use the bowl.',
            de: 'Stell acht Fackeln in einen Ring, acht Schritte von der Feuerschale, und eine daneben. Dann benutze die Schale.',
          },
        ],
      },
    ],
  },
  recipes: 'all',
};

/** What `kit-tools` keeps for later. */
const LATER_TOOLS: readonly number[] = [Item.IRON_PICKAXE, Item.IRON_AXE, Item.IRON_SHOVEL];

/**
 * Story 3 H5: one of each tool: a lever that stays (`yard.lever`), one that asks and springs back
 * (`yard.asking`), one of nobody (`yard.dead`); the asking lever opens the door while the first
 * is up, and says so when it is not. The Tor key in a chest (`yard.store`), an empty chest
 * (`yard.own`), a lamp that comes off by hand (`yard.loose`), a cell that takes it (`yard.cup`)
 * and one that never comes off (`yard.fixed`). The iron layer comes with the open door, outlines
 * once seen, a narrow map in `narrow-zone`, the four mark
 * symbols, no natural enemy within 400 blocks, iron tools "later in the story".
 */
export const KIT_TOOLS: Story = {
  id: 'kit-tools',
  name: enOnlyText('Test story: tools'),
  version: 1,
  seed: 1337,
  base: { version: 4, options: FLAT_FEW },
  naturalCamps: true,
  campsKeepOut: ['yard-zone'],
  enemiesKeepOut: ['land'],
  time: 0.25,
  start: { at: [0, 54, 0], yaw: -Math.PI / 2 },
  placements: [{ id: 'yard', template: TEST_TOOLS, at: [8, 0, -3], rotation: 0, onSurface: true }],
  areas: [
    {
      id: 'yard-zone',
      boxes: [{ marker: 'yard.walls', margin: 5, top: true }],
      protect: { always: true },
      open: [
        { at: 'yard.loose', blocks: [Block.KEEPERS_LAMP_LIT] },
        { at: 'yard.cup', blocks: [Block.KEEPERS_LAMP_LIT] },
      ],
    },
    // No natural enemy lives here: ring 1 and more round the start.
    { id: 'land', boxes: [{ from: [-400, 0, -400], to: [400, 0, 400] }] },
    // Closed too: one the map shows once somebody was near, and one it never shows.
    {
      id: 'far-zone',
      boxes: [{ from: [48, 40, -6], to: [58, 90, 6] }],
      protect: { always: true },
    },
    {
      id: 'secret-zone',
      boxes: [{ from: [-16, 40, -6], to: [-8, 90, 6] }],
      protect: { always: true },
      secret: true,
    },
    // Inside it the map narrows to its outline.
    { id: 'narrow-zone', boxes: [{ from: [28, 40, -5], to: [36, 90, 5] }] },
  ],
  outlinesSeen: true,
  mapNarrow: ['narrow-zone'],
  marks: [
    { id: 'house', at: [20, 54, -20], symbol: 'house', reveal: { always: true } },
    { id: 'riddle', at: [0, 54, -20], symbol: 'riddle', reveal: { always: true } },
    { id: 'mine', at: [-20, 54, -20], symbol: 'mine', reveal: { always: true } },
    { id: 'flag', at: [-20, 54, 20], symbol: 'flag', reveal: { always: true } },
  ],
  mapLayers: { iron: { flag: 'door.open' } },
  chests: [{ id: 'store', at: 'yard.store', items: [{ item: Item.TOR_KEY, count: 1 }] }],
  keepsakes: [{ item: Item.TOR_KEY, chest: 'store' }],
  handLamps: true,
  levers: [{ at: 'yard.lever' }, { at: 'yard.asking', springs: true }],
  triggers: [
    {
      id: 'asked-right',
      when: {
        all: [{ blockAt: 'yard.lever', block: Block.LEVER_UP }, { pulled: 'yard.asking' }],
      },
      set: ['door.open'],
      once: true,
    },
    {
      id: 'asked-wrong',
      when: {
        all: [{ blockAt: 'yard.lever', block: Block.LEVER_DOWN }, { pulled: 'yard.asking' }],
      },
      say: enOnlyText('The door does not answer.'),
    },
  ],
  appearing: [{ id: 'door', at: 'yard.door', block: Block.AIR, when: { flag: 'door.open' } }],
  book: {
    chapters: [{ id: 1000, title: enOnlyText('Test chapter: tools') }],
    tasks: [flagTask(1000, 'Test task: open the door', 'door.open')],
  },
  recipes: {
    unlocks: RECIPES.map(({ id, result }) => ({
      recipe: id,
      unlock: LATER_TOOLS.includes(result.item) ? { later: true } : { level: 1 },
    })),
  },
};

/**
 * Story 3 A1: a key and its door. A Snarlstump lives in a walled yard; while it does, a grille covers
 * the keyhole (`yard.lock`). The Tor key from the chest (`yard.store`) opens the door (`yard.door`)
 * to a small room for good. A second door (`yard.shut`) has no key and says why it is shut.
 */
export const KIT_LOCK: Story = {
  id: 'kit-lock',
  name: { en: 'Test story: a lock', de: 'Testgeschichte: Schloss' },
  version: 1,
  seed: 1337,
  base: { version: 4, options: FLAT_FEW },
  naturalCamps: false,
  time: 0.25,
  start: { at: [0, 54, 8], yaw: -Math.PI / 2 },
  placements: [{ id: 'yard', template: TEST_LOCK, at: [8, 0, -6], rotation: 0, onSurface: true }],
  areas: [
    { id: 'yard-ground', boxes: [{ marker: 'yard.inner' }] },
    { id: 'behind', boxes: [{ marker: 'yard.room' }] },
    {
      id: 'yard-zone',
      boxes: [{ marker: 'yard.walls', margin: 5, top: true }],
      protect: { always: true },
    },
  ],
  camps: [
    {
      id: 'warden',
      species: SpeciesId.SNARLSTUMP,
      count: 1,
      tier: 1,
      at: 'yard.den',
      ground: 'yard-ground',
      height: 'marker',
    },
  ],
  chests: [
    {
      id: 'store',
      at: 'yard.store',
      items: [
        { item: Item.TOR_KEY, count: 1 },
        { item: Item.STONE_SWORD, count: 1 },
      ],
    },
  ],
  keepsakes: [{ item: Item.TOR_KEY, chest: 'store' }],
  locks: [
    {
      id: 'door',
      at: 'yard.lock',
      item: Item.TOR_KEY,
      sets: ['door.open'],
      answers: [
        {
          say: {
            en: 'The keyhole is empty. The key lies in the chest.',
            de: 'Das Schlüsselloch ist leer. Der Schlüssel liegt in der Truhe.',
          },
        },
      ],
    },
    {
      id: 'shut',
      at: 'yard.shut',
      answers: [
        {
          if: { flag: 'door.open' },
          say: {
            en: 'This door stays shut. The other one is open.',
            de: 'Diese Tür bleibt zu. Die andere ist offen.',
          },
        },
        {
          say: {
            en: 'This door has no keyhole. Try the other one.',
            de: 'Diese Tür hat kein Schlüsselloch. Versuch es bei der anderen.',
          },
        },
      ],
    },
  ],
  triggers: [{ id: 'inside', when: { inArea: 'behind' }, set: ['room.seen'], once: true }],
  appearing: [
    {
      id: 'grille',
      at: 'yard.lock',
      block: Block.WARDSTONE_BRICKS,
      when: { not: { campBeaten: 'warden' } },
    },
    { id: 'door', at: 'yard.door', block: Block.AIR, when: { flag: 'door.open' } },
  ],
  book: {
    chapters: [
      { id: 1000, title: { en: 'A key and its door', de: 'Ein Schlüssel und seine Tür' } },
    ],
    tasks: [
      {
        ...flagTask(1000, '', 'door.open'),
        label: { en: 'Open the door', de: 'Öffne die Tür' },
      },
      {
        ...flagTask(1001, '', 'room.seen'),
        label: { en: 'Look behind it', de: 'Sieh dahinter nach' },
      },
    ],
  },
  recipes: 'all',
};

/** Story 3 A2: what the door of the hall asks for: no light before it, somebody near, not yet passed. */
const NOT_PASSED: Condition = { not: { flag: 'door.passed' } };
const DUSK_CUPS = ['dusk.cup-1', 'dusk.cup-2', 'dusk.cup-3'] as const;

/**
 * Story 3 A2: a door that opens in the dark. Three cups in a dark hall, of which one burns at a time;
 * the light of the last one reaches the door, and so does the day until a lever shuts the slide in
 * the roof. While no light falls on the door and somebody is near, it stands open; light shuts it
 * again, until somebody has passed.
 */
export const KIT_DUSK: Story = {
  id: 'kit-dusk',
  name: { en: 'Test story: a night door', de: 'Testgeschichte: Nachttür' },
  version: 1,
  seed: 1337,
  base: { version: 4, options: FLAT_FEW },
  naturalCamps: false,
  time: 0.25,
  start: { at: 'dusk.start', yaw: -Math.PI / 2 },
  placements: [{ id: 'dusk', template: TEST_DUSK, at: [8, -2, -7], rotation: 0, onSurface: true }],
  areas: [
    { id: 'hall', boxes: [{ marker: 'dusk.hall' }] },
    // With the doorway, so that nobody in it counts as gone.
    { id: 'stretch', boxes: [{ marker: 'dusk.stretch' }, { marker: 'dusk.door' }] },
    {
      id: 'behind',
      boxes: [{ marker: 'dusk.way' }, { marker: 'dusk.bend' }, { marker: 'dusk.room' }],
    },
    {
      id: 'dusk-zone',
      boxes: [{ marker: 'dusk.walls', margin: 5, top: true }],
      protect: { always: true },
      open: DUSK_CUPS.map((at) => ({ at, blocks: [Block.TORCH] })),
    },
  ],
  dark: [{ id: 'hall', area: 'hall', count: 2 }],
  oneFlame: [{ cups: DUSK_CUPS, block: Block.TORCH }],
  levers: [{ at: 'dusk.lever' }],
  // A door without a key: used in the light it says what keeps it shut.
  locks: [
    {
      id: 'door',
      at: 'dusk.door',
      answers: [
        {
          if: { lightAt: 'dusk.light', atLeast: 1 },
          say: { en: 'Light falls on this door.', de: 'Auf diese Tür fällt Licht.' },
        },
        { say: { en: 'The door does not move.', de: 'Die Tür bewegt sich nicht.' } },
      ],
    },
  ],
  chests: [
    {
      id: 'supply',
      at: 'dusk.supply',
      items: [
        { item: Item.STONE_SWORD, count: 1 },
        { item: Block.TORCH, count: 12 },
        { item: Item.COOKED_MEAT, count: 6 },
      ],
    },
  ],
  triggers: [
    { id: 'supply', when: { hasItem: Block.TORCH }, set: ['supply.taken'], once: true },
    {
      id: 'last-cup',
      when: { blockAt: 'dusk.cup-3', block: Block.TORCH },
      set: ['last.lit'],
      once: true,
    },
    {
      id: 'slide-shut',
      when: { blockAt: 'dusk.lever', block: Block.LEVER_UP },
      set: ['slide.shut'],
      say: { en: 'Above you, something slides shut.', de: 'Über dir schiebt sich etwas zu.' },
    },
    {
      id: 'slide-open',
      when: { blockAt: 'dusk.lever', block: Block.LEVER_DOWN },
      clear: ['slide.shut'],
      say: { en: 'Above you, something slides open.', de: 'Über dir schiebt sich etwas auf.' },
    },
    // The door: passed for good, open in the dark, shut by light, shut when nobody is there.
    { id: 'door-passed', when: { inArea: 'behind' }, set: ['door.passed'], once: true },
    {
      id: 'door-opens',
      when: { all: [NOT_PASSED, { lightAt: 'dusk.light', atMost: 0 }, { anyIn: 'stretch' }] },
      set: ['door.open'],
      say: { en: 'Stone moves. The door is open.', de: 'Stein bewegt sich. Die Tür ist offen.' },
    },
    {
      id: 'door-shuts',
      when: { all: [NOT_PASSED, { lightAt: 'dusk.light', atLeast: 1 }] },
      clear: ['door.open'],
      say: {
        en: 'Stone moves. The door is shut again.',
        de: 'Stein bewegt sich. Die Tür ist wieder zu.',
      },
    },
    {
      id: 'door-left',
      when: { all: [NOT_PASSED, { not: { anyIn: 'stretch' } }] },
      clear: ['door.open'],
    },
  ],
  appearing: [
    {
      id: 'slide',
      at: 'dusk.slide',
      block: Block.WARDSTONE_BRICKS,
      when: { flag: 'slide.shut' },
    },
    {
      id: 'door',
      at: 'dusk.door',
      block: Block.AIR,
      when: { any: [{ flag: 'door.open' }, { flag: 'door.passed' }] },
    },
  ],
  rules: { ...STORY3_RULES, fire: { ...SILENT_FIRE, hint: { en: 'It burns.', de: 'Es brennt.' } } },
  book: {
    chapters: [{ id: 1000, title: { en: 'A door in the dark', de: 'Eine Tür im Dunkeln' } }],
    tasks: [
      {
        ...flagTask(1000, '', 'supply.taken'),
        label: { en: 'Take torches from the chest', de: 'Nimm Fackeln aus der Truhe' },
      },
      {
        ...flagTask(1001, '', 'last.lit'),
        label: { en: 'Set a torch in the last cup', de: 'Fackel in die letzte Schale' },
      },
      {
        ...flagTask(1002, '', 'door.passed'),
        label: { en: 'Go through the door', de: 'Geh durch die Tür' },
      },
    ],
  },
  recipes: 'all',
};

/**
 * Story 3 A3: the fire road. Six pieces of food in one chest of the yard open it; the hall's door
 * opens once the far bowl was used, and a lever behind it ends the road.
 */
export const KIT_ROAD: Story = {
  id: 'kit-road',
  name: { en: 'Test story: fires', de: 'Testgeschichte: Feuer' },
  version: 1,
  seed: 1337,
  base: { version: 4, options: FLAT_FEW },
  naturalCamps: false,
  time: 0.25,
  start: { at: 'yard.stand', yaw: Math.PI / 2 },
  placements: [
    { id: 'yard', template: TEST_ROAD, at: [8, 0, -6], rotation: 0, onSurface: true },
    // Farther than any screen loads.
    { id: 'far', template: TEST_BOWL, at: [150, 0, -4], rotation: 0, onSurface: true },
    // Story 3 A4: more than 250 blocks from that one.
    { id: 'west', template: TEST_BOWL, at: [-110, 0, -4], rotation: 0, onSurface: true },
  ],
  areas: [
    { id: 'larder', boxes: [{ marker: 'yard.larder' }] },
    {
      id: 'bowls',
      boxes: [
        { marker: 'yard.hearth' },
        { marker: 'far.hearth' },
        { marker: 'west.hearth' },
        { marker: 'yard.walls' },
      ],
      protect: { always: true },
    },
  ],
  chests: [
    {
      id: 'store',
      at: 'yard.store',
      // Six pieces as they lie there: nobody put them away.
      items: [
        { item: Item.COOKED_MEAT, count: 4 },
        { item: Item.RAW_MEAT, count: 2 },
        { item: Block.CHEST, count: 2 },
      ],
    },
  ],
  levers: [{ at: 'yard.lever' }],
  triggers: [
    {
      id: 'larder-full',
      when: { foodIn: 'larder', atLeast: 6 },
      set: ['larder.full'],
      once: true,
    },
    {
      id: 'hall-open',
      when: { all: [{ flag: 'larder.full' }, { flag: 'road.far' }] },
      set: ['hall.open'],
      once: true,
    },
    {
      id: 'road-end',
      when: { blockAt: 'yard.lever', block: Block.LEVER_UP },
      set: ['road-end.pulled'],
      once: true,
    },
  ],
  appearing: [{ id: 'door', at: 'yard.door', block: Block.AIR, when: { flag: 'hall.open' } }],
  fireRoad: {
    when: { flag: 'larder.full' },
    ended: {
      when: { flag: 'road-end.pulled' },
      say: {
        en: 'The fires no longer lead to each other. You still wake here.',
        de: 'Die Feuer führen nicht mehr zueinander. Aber du wachst hier noch auf.',
      },
    },
    stops: [
      {
        id: 'yard',
        at: 'yard.fire',
        name: { en: 'The yard', de: 'Der Hof' },
        // Its chest is full, so somebody was there.
        known: { flag: 'larder.full' },
      },
      { id: 'far', at: 'far.fire', name: { en: 'The far bowl', de: 'Die ferne Schale' } },
      { id: 'hall', at: 'yard.hall-fire', name: { en: 'The hall', de: 'Die Halle' } },
      { id: 'west', at: 'west.fire', name: { en: 'The west bowl', de: 'Die Schale im Westen' } },
    ],
  },
  rules: { ...STORY3_RULES, fire: SILENT_FIRE },
  book: {
    chapters: [{ id: 1000, title: { en: 'From fire to fire', de: 'Von Feuer zu Feuer' } }],
    tasks: [
      {
        ...flagTask(1000, '', 'larder.full'),
        label: {
          en: 'Put six pieces of food in one chest',
          de: 'Leg sechs Stück Essen in eine Truhe',
        },
      },
      {
        ...flagTask(1001, '', 'road.far'),
        label: { en: 'Use the far bowl', de: 'Benutze die ferne Schale' },
      },
      {
        ...flagTask(1002, '', 'road.hall'),
        label: { en: 'Use the bowl in the hall', de: 'Benutze die Schale in der Halle' },
      },
      {
        ...flagTask(1003, '', 'road-end.pulled'),
        label: { en: 'Pull the lever in the hall', de: 'Zieh den Hebel in der Halle' },
      },
    ],
  },
  recipes: 'all',
};

/** Every test story, in menu order. */
export const TEST_STORIES: readonly Story[] = [
  KIT_FLAGS,
  KIT_VERSIONS,
  KIT_ZONES,
  KIT_TEMPLATES,
  KIT_SIGNS,
  KIT_ALL,
  KIT_EXTRAS,
  KIT_PROGRESS,
  KIT_GUIDE,
  KIT_SITES,
  KIT_PLATES,
  KIT_BODY,
  KIT_DARK,
  KIT_ROOM,
  KIT_HOME,
  KIT_TOOLS,
  KIT_LOCK,
  KIT_DUSK,
  KIT_ROAD,
];
