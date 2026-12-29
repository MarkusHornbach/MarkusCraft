// The first half of Story 3 (H7), put together from its places: version 1 of `story-3`, as worlds from before the swap have it. `story3.ts` makes the whole story from it (B10).
import { STORY3_DUSK, STORY3_NIGHT } from '../../game/config';
import { SpeciesId } from '../../creatures/species';
import { Item } from '../../items/items';
import { Block } from '../../world/blocks';
import type { StoryAppearing } from '../appearing';
import type { StoryCamp } from '../camps';
import type { Condition } from '../conditions';
import type { StoryFeed } from '../feeds';
import { MIDNIGHT_COLD_FLAG } from '../flags';
import type { StoryRules } from '../rules';
import type { Story } from '../story';
import type { Trigger } from '../triggers';
import { HALF1_BOOK, HALF1_UNLOCKS } from './book';
import { BROW_AREAS, LOOKOUT_PLACEMENTS } from './brow';
import { CALM_AREA } from './calm';
import {
  STONES_AREAS,
  STONES_CHESTS,
  STONES_KEEPSAKES,
  STONES_MARK,
  STONES_PLACEMENT,
  STONES_TRIGGERS,
} from './eightStones';
import {
  FULL_WORKS_AREAS,
  HOME_STAGE_2,
  HOME_WHOLE,
  HOUSE_APPEARING,
  HOUSE_TRIGGERS,
  SLEPT_KEEPER,
  SLEPT_WHOLE,
} from './keeperHouse';
import { FAR_YARD_PLACEMENT } from './farYard';
import { FULL_WORKS_PLACEMENT } from './lampWalk';
import { LATER_AREAS, LATER_PLACEMENTS } from './later';
import { CUT_AREAS, CUT_CHESTS, CUT_KEEPSAKES, CUT_MARK, CUT_PLACEMENT } from './oldCut';
import {
  VAULT_APPEARING,
  VAULT_AREAS,
  VAULT_CHESTS,
  VAULT_LEVERS,
  VAULT_TRIGGERS,
} from './leverHouse';
import { HOME_DARK, HOME_HAUNTED, HOME_SLEPT, NIGHT_TRIGGERS } from './night';
import { OAK_APPEARING, OAK_AREAS, OAK_CAMP, OAK_CHESTS, OAK_PLACEMENT } from './oak';
import { OUTSIDE_CAMPS, OUTSIDE_PLACEMENTS } from './outside';
import { RESERVED_AREAS, RESERVED_IDS } from './reserved';
import type { Side } from '../../health/rest';
import { STORY3_RULES, STORY3_SLEEP } from './rules';
import { SHORE_AREAS, SHORE_CHESTS, SHORE_PLACEMENT } from './shore';
import { STORY3_BASE, STORY3_SEED, STORY3_WOOD_EDGE } from './site';
import {
  BOWL_FED,
  BOWL_MORNING,
  BROW_SEEN,
  HALF1_NEWEST,
  HALF1_SIGNS,
  HOME_STAGE_1,
  LOCKER_SEEN,
  OAK_BEATEN,
  TORCH_SEEN,
} from './voicesHalf1';
import {
  THORN_AREAS,
  THORN_CAMP,
  THORN_CHESTS,
  THORN_PLACEMENT,
  THORN_TRIGGERS,
} from './thornHeart';
import { FULL_WAYGATE_PLACEMENT } from './waygate';
import {
  CLEFT_CROSSED,
  SKETCH_MARKS,
  WORKS_APPEARING,
  WORKS_CAMPS,
  WORKS_DARK,
  WORKS_PLACEMENTS,
  WORKS_TRIGGERS,
  YARD_OPEN,
} from './works';

/** It is night: story camps follow flags, not the clock. */
export const NIGHT_NOW = 'night.now';
/** The bowl has burned into a night: the next morning the Writer writes. */
const BOWL_NIGHT = 'bowl.night';

const NIGHT: Condition = { time: [STORY3_NIGHT, 0] };
const DAY: Condition = { time: [0, STORY3_NIGHT] };
const NEVER: Condition = { not: { always: true } };

const TRIGGERS: readonly Trigger[] = [
  { id: 'nightfall', when: NIGHT, set: [NIGHT_NOW] },
  { id: 'daybreak', when: DAY, clear: [NIGHT_NOW] },
  { id: 'bowl-night', when: { all: [{ flag: BOWL_FED }, NIGHT] }, set: [BOWL_NIGHT], once: true },
  {
    id: 'bowl-morning',
    when: { all: [{ flag: BOWL_NIGHT }, DAY] },
    set: [BOWL_MORNING],
    once: true,
  },
  {
    id: 'home-stage-1',
    when: {
      all: [
        { blockIn: 'home', block: Block.WORKBENCH },
        { blockIn: 'home', block: Block.CHEST },
      ],
    },
    set: [HOME_STAGE_1],
    once: true,
  },
  { id: 'brow-seen', when: { inArea: 'brow-top' }, set: [BROW_SEEN], once: true },
  { id: 'locker-seen', when: { inArea: 'locker' }, set: [LOCKER_SEEN], once: true },
  { id: 'torch-seen', when: { hasItem: Block.TORCH }, set: [TORCH_SEEN], once: true },
  ...NIGHT_TRIGGERS,
  ...HOUSE_TRIGGERS,
  ...THORN_TRIGGERS,
  ...VAULT_TRIGGERS,
  ...STONES_TRIGGERS,
  // The trial's words at dusk, said only to who is there: at the shore they would be used up.
  ...WORKS_TRIGGERS.map((t): Trigger =>
    t.id !== 'dusk'
      ? t
      : {
          ...t,
          when: {
            all: [
              { time: [STORY3_DUSK, 0.95] },
              { not: { flag: CLEFT_CROSSED } },
              { inArea: 'yard-zone' },
            ],
          },
        },
  ),
];

/** The bowl's one fire: out before its first log and since a midnight. */
const APPEARING: readonly StoryAppearing[] = [
  {
    id: 'cold-bowl',
    at: 'shore.fire',
    block: Block.AIR,
    when: { any: [{ not: { flag: BOWL_FED } }, { flag: MIDNIGHT_COLD_FLAG }] },
  },
];

const FEEDS: readonly StoryFeed[] = [
  { at: 'shore.bowl', block: Block.LOG, when: { not: { flag: BOWL_FED } }, sets: [BOWL_FED] },
  {
    at: 'shore.bowl',
    block: Block.LOG,
    when: { flag: MIDNIGHT_COLD_FLAG },
    clears: [MIDNIGHT_COLD_FLAG],
  },
];

const NIGHT_WALKERS: StoryCamp = {
  id: 'night-walkers',
  species: SpeciesId.SNARLSTUMP,
  count: 2,
  tier: 1,
  at: [STORY3_WOOD_EDGE[0], 0, STORY3_WOOD_EDGE[1]],
  while: { flag: NIGHT_NOW },
};

/** The sides of the compass, as the fire names a dark place. */
const SIDE: Readonly<Record<Side, { readonly en: string; readonly de: string }>> = {
  n: { en: 'north', de: 'nördlich' },
  ne: { en: 'north-east', de: 'nordöstlich' },
  e: { en: 'east', de: 'östlich' },
  se: { en: 'south-east', de: 'südöstlich' },
  s: { en: 'south', de: 'südlich' },
  sw: { en: 'south-west', de: 'südwestlich' },
  w: { en: 'west', de: 'westlich' },
  nw: { en: 'north-west', de: 'nordwestlich' },
};
const LEVEL: Readonly<Record<'up' | 'down', { readonly en: string; readonly de: string }>> = {
  up: { en: 'above', de: 'oben' },
  down: { en: 'below', de: 'unten' },
};

/** The trial's rules and a home: sleep there makes whole, and one midnight. */
const RULES: StoryRules = {
  ...STORY3_RULES,
  quietProtected: true,
  sleep: {
    ...STORY3_SLEEP,
    home: 'home',
    full: HOME_WHOLE,
    marks: [
      { when: { flag: HOME_HAUNTED }, sets: [HOME_SLEPT] },
      { when: HOME_WHOLE, sets: [SLEPT_WHOLE] },
      { when: { all: [HOME_WHOLE, { flag: HOME_STAGE_2 }] }, sets: [SLEPT_KEEPER] },
    ],
    midnight: { when: { all: [{ flag: HOME_HAUNTED }, { not: { flag: HOME_SLEPT } }] } },
    says: {
      ...STORY3_SLEEP.says,
      part: {
        en: 'Sleep gives half your health back. A finished home gives all.',
        de: 'Gut geschlafen. Schlaf bringt die halbe Gesundheit zurück, in einem fertigen Zuhause die ganze.',
      },
      full: {
        en: 'You slept at home. You wake up whole.',
        de: 'Du hast zu Hause geschlafen und bist wieder ganz gesund.',
      },
      midnight: {
        en: 'It is midnight, and the fire bowl is cold. It wants a log.',
        de: 'Es ist Mitternacht, und die Feuerschale ist kalt. Sie braucht einen Stamm.',
      },
      cold: {
        en: 'The fire bowl is cold. Feed it first.',
        de: 'Die Feuerschale ist kalt. Leg erst einen Stamm hinein.',
      },
      // H13: "the dark corners" said neither where nor how far; a player lit five and gave up.
      dark: {
        en: 'Small feet are too near. Light a ring of torches, eight steps round the fire.',
        de: 'Kleine Füße, viel zu nah! Stell Fackeln im Kreis ums Feuer, acht Schritte entfernt.',
      },
      darkAt: {
        en: ({ side, steps, sides, level }) => {
          const where = `${steps} steps ${SIDE[side].en} of the fire`;
          return level
            ? `Too dark ${LEVEL[level].en}, ${where}. Set a torch. Dark sides: ${sides}.`
            : `Too dark ${where}. Set a torch there. Dark sides: ${sides}.`;
        },
        de: ({ side, steps, sides, level }) => {
          const low = level ? ` ${LEVEL[level].de}` : '';
          const left = sides === 1 ? 'nur noch dort' : `noch in ${sides} Richtungen`;
          return `${steps} Schritte ${SIDE[side].de} vom Feuer fehlt${low} eine Fackel. Dunkel ist es ${left}.`;
        },
      },
      danger: {
        en: 'You cannot rest: an enemy is near.',
        de: 'Hier kannst du dich nicht ausruhen. Ein Gegner ist in der Nähe.',
      },
      day: {
        en: 'You wake here if you die. Sleep comes when it is dark.',
        de: 'Wenn du stirbst, wachst du hier auf. Schlafen kannst du erst, wenn es dunkel ist.',
      },
    },
  },
};

/** What the full story has instead of the trial's places, by the same ids. */
const FULL_PLACEMENTS = [FULL_WAYGATE_PLACEMENT, FULL_WORKS_PLACEMENT];

/** In no list: only `fullStory` and the tests of old worlds and of the way back use it. */
export const FIRST_HALF: Story = {
  id: 'story-3',
  name: { en: 'The Second Hand', de: 'Die zweite Handschrift' },
  blurb: {
    en: 'Somebody writes to you. You have never seen them.',
    de: 'Jemand schreibt dir. Gesehen hast du ihn noch nie.',
  },
  listed: true,
  version: 1,
  seed: STORY3_SEED,
  base: STORY3_BASE,
  naturalCamps: true,
  campsKeepOut: ['yard-zone', 'stones-zone', ...RESERVED_IDS],
  enemiesKeepOut: [CALM_AREA.id, 'stones-zone', ...RESERVED_IDS],
  // Late afternoon: about five minutes to the dark.
  time: 0.3,
  // At the water's edge, looking at the bowl, the slate and the old house.
  start: { at: 'shore.start', yaw: 0 },
  placements: [
    ...WORKS_PLACEMENTS.map((p) => FULL_PLACEMENTS.find((full) => full.id === p.id) ?? p),
    FAR_YARD_PLACEMENT,
    ...OUTSIDE_PLACEMENTS,
    SHORE_PLACEMENT,
    ...LOOKOUT_PLACEMENTS,
    OAK_PLACEMENT,
    ...LATER_PLACEMENTS,
    CUT_PLACEMENT,
    THORN_PLACEMENT,
    STONES_PLACEMENT,
  ],
  areas: [
    ...FULL_WORKS_AREAS,
    ...SHORE_AREAS,
    ...BROW_AREAS,
    ...OAK_AREAS,
    ...LATER_AREAS,
    ...CUT_AREAS,
    ...THORN_AREAS,
    ...VAULT_AREAS,
    ...STONES_AREAS,
    ...RESERVED_AREAS,
    CALM_AREA,
  ],
  filled: [...RESERVED_IDS, 'stones-zone'],
  triggers: TRIGGERS,
  appearing: [
    ...WORKS_APPEARING,
    ...APPEARING,
    ...OAK_APPEARING,
    ...HOUSE_APPEARING,
    ...VAULT_APPEARING,
  ],
  levers: VAULT_LEVERS,
  feeds: FEEDS,
  chests: [
    { id: 'larder', at: 'gate.larder', items: [{ item: Item.COOKED_MEAT, count: 2 }] },
    ...SHORE_CHESTS,
    ...OAK_CHESTS,
    ...CUT_CHESTS,
    ...THORN_CHESTS,
    ...VAULT_CHESTS,
    ...STONES_CHESTS,
  ],
  // The yard's camp stays the first: its ids and the duels go by the index.
  camps: [...WORKS_CAMPS, ...OUTSIDE_CAMPS, NIGHT_WALKERS, OAK_CAMP, THORN_CAMP],
  dark: [...WORKS_DARK, ...HOME_DARK],
  signs: HALF1_SIGNS,
  newest: HALF1_NEWEST,
  marks: [...SKETCH_MARKS, CUT_MARK, STONES_MARK],
  // A keeper's lamp is set down and taken again by hand; neither it nor the key is ever lost.
  handLamps: true,
  keepsakes: [...CUT_KEEPSAKES, ...STONES_KEEPSAKES],
  outlinesSeen: true,
  // Below the cleft the map shows only the Undercroft itself.
  mapNarrow: ['undercroft'],
  // "The map shows only what fits the progress": the rest comes with later packages.
  mapLayers: {
    [`animal${SpeciesId.TUFTHOP}`]: { flag: HOME_STAGE_1 },
    [`animal${SpeciesId.BRAMBLEBUCK}`]: { flag: HOME_STAGE_1 },
    coal: { flag: YARD_OPEN },
    // The first camp beaten, the yard's or the oak's.
    camp: { any: [{ campBeaten: 'count-yard' }, OAK_BEATEN] },
    cave: { flag: CLEFT_CROSSED },
    shaft: { flag: CLEFT_CROSSED },
    iron: NEVER,
    chest: NEVER,
    borders: NEVER,
  },
  rules: RULES,
  book: HALF1_BOOK,
  recipes: HALF1_UNLOCKS,
};
