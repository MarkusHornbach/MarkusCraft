// Story 3, "The Second Hand" (`story-3`, H7): the first half, put together from its places. Not listed before H13.
import {
  HOME_MURKLINGS,
  STORY3_DUSK,
  STORY3_NIGHT,
  STORY3_ROOF_CELLS,
  STORY3_ROOF_UP,
} from '../../game/config';
import { SpeciesId } from '../../creatures/species';
import { Item } from '../../items/items';
import { Block } from '../../world/blocks';
import type { StoryAppearing } from '../appearing';
import type { StoryCamp } from '../camps';
import type { Condition } from '../conditions';
import type { StoryDark } from '../dark';
import type { StoryFeed } from '../feeds';
import { MIDNIGHT_COLD_FLAG } from '../flags';
import type { StoryRules } from '../rules';
import type { Story } from '../story';
import type { Trigger } from '../triggers';
import { HALF1_BOOK, HALF1_UNLOCKS } from './book';
import { BROW_AREAS, LOOKOUT_PLACEMENTS } from './brow';
import { CALM_AREA } from './calm';
import { LATER_AREAS, LATER_PLACEMENTS } from './later';
import { OAK_APPEARING, OAK_AREAS, OAK_CAMP, OAK_CHESTS, OAK_PLACEMENT } from './oak';
import { OUTSIDE_CAMPS, OUTSIDE_PLACEMENTS } from './outside';
import { RESERVED_AREAS, RESERVED_IDS } from './reserved';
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
import { FULL_WAYGATE_PLACEMENT } from './waygate';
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

/** It is night: story camps follow flags, not the clock. */
export const NIGHT_NOW = 'night.now';
/** The bowl has burned into a night: the next morning the Writer writes. */
const BOWL_NIGHT = 'bowl.night';
/** Murklings come home from now on. Nobody sets it before H11. */
export const HOME_HAUNTED = 'home.haunted';
/** A night slept at home after that. */
export const HOME_SLEPT = 'home.slept';

const NIGHT: Condition = { time: [STORY3_NIGHT, 0] };
const DAY: Condition = { time: [0, STORY3_NIGHT] };
const NEVER: Condition = { not: { always: true } };

/** Home stage 2 without its lamp: here a night's sleep makes whole. */
export const HOME_WHOLE: Condition = {
  all: [
    { covered: 'shore.floor', atLeast: STORY3_ROOF_CELLS, up: STORY3_ROOF_UP },
    { blockIn: 'home', block: Block.FURNACE },
    { blockIn: 'home', block: Block.CHEST },
  ],
};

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
  // H11 puts the key here.
  { id: 'home-haunted', when: NEVER, set: [HOME_HAUNTED], once: true },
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

const HOME_NIGHT: StoryDark = {
  id: 'home-night',
  area: 'home-night',
  count: HOME_MURKLINGS,
  when: { flag: HOME_HAUNTED },
  night: true,
  onFoot: true,
};

/** The trial's rules and a home: sleep there makes whole, and one midnight. */
const RULES: StoryRules = {
  ...STORY3_RULES,
  sleep: {
    ...STORY3_SLEEP,
    home: 'home',
    full: HOME_WHOLE,
    marks: [{ when: { flag: HOME_HAUNTED }, sets: [HOME_SLEPT] }],
    midnight: { when: { all: [{ flag: HOME_HAUNTED }, { not: { flag: HOME_SLEPT } }] } },
    says: {
      ...STORY3_SLEEP.says,
      part: {
        en: 'Sleep gives half your health back. A finished home gives all.',
        de: 'Schlaf gibt dir die Hälfte deiner Gesundheit zurück. Ein fertiges Zuhause gibt alles.',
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
};

export const STORY_3: Story = {
  id: 'story-3',
  name: { en: 'The Second Hand', de: 'Die zweite Hand' },
  blurb: {
    en: 'Somebody writes to you. You have never seen them.',
    de: 'Jemand schreibt dir. Wer es ist, hast du nie gesehen.',
  },
  listed: false,
  version: 1,
  seed: STORY3_SEED,
  base: STORY3_BASE,
  naturalCamps: true,
  campsKeepOut: ['yard-zone', ...RESERVED_IDS],
  enemiesKeepOut: [CALM_AREA.id, ...RESERVED_IDS],
  // Late afternoon: about five minutes to the dark.
  time: 0.3,
  // At the water's edge, looking at the bowl, the slate and the old house.
  start: { at: 'shore.start', yaw: 0 },
  placements: [
    ...WORKS_PLACEMENTS.map((p) => (p.id === 'gate' ? FULL_WAYGATE_PLACEMENT : p)),
    ...OUTSIDE_PLACEMENTS,
    SHORE_PLACEMENT,
    ...LOOKOUT_PLACEMENTS,
    OAK_PLACEMENT,
    ...LATER_PLACEMENTS,
  ],
  areas: [
    ...WORKS_AREAS,
    ...SHORE_AREAS,
    ...BROW_AREAS,
    ...OAK_AREAS,
    ...LATER_AREAS,
    ...RESERVED_AREAS,
    CALM_AREA,
  ],
  filled: RESERVED_IDS,
  triggers: TRIGGERS,
  appearing: [...WORKS_APPEARING, ...APPEARING, ...OAK_APPEARING],
  feeds: FEEDS,
  chests: [
    { id: 'larder', at: 'gate.larder', items: [{ item: Item.COOKED_MEAT, count: 2 }] },
    ...SHORE_CHESTS,
    ...OAK_CHESTS,
  ],
  // The yard's camp stays the first: its ids and the duels go by the index.
  camps: [...WORKS_CAMPS, ...OUTSIDE_CAMPS, NIGHT_WALKERS, OAK_CAMP],
  dark: [...WORKS_DARK, HOME_NIGHT],
  signs: HALF1_SIGNS,
  newest: HALF1_NEWEST,
  marks: SKETCH_MARKS,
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
