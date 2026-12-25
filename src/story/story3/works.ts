// The Old Works of Story 3 (Trial 1a, built in 1e): placements, areas, appearing blocks, camps and triggers.
import { SpeciesId } from '../../creatures/species';
import {
  STORY3_DUSK,
  STORY_MARGIN,
  UNDERCROFT_MURKLINGS,
  WINDOW_MURKLINGS,
  WORKS_MARGIN,
} from '../../game/config';
import { Block } from '../../world/blocks';
import type { StoryAppearing } from '../appearing';
import type { StoryCamp } from '../camps';
import type { Condition } from '../conditions';
import type { StoryDark } from '../dark';
import type { StoryArea, StoryPlacement } from '../layout';
import type { StoryMark } from '../mapItems';
import type { Trigger } from '../triggers';
import { COUNT_PLACES } from './count';
import { COUNT_YARD_PLACEMENT } from './countYard';
import { KEEPERS_STAIR_PLACEMENT, WORKS_BODY_PLACEMENT } from './lampWalk';
import { PLATE_FELT, SKETCH_READ } from './voices';
import { STORY3_LOWFIRE, STORY3_TOR } from './site';
import { CROWN_PLACEMENT, WAYGATE_PLACEMENT } from './waygate';

export { COUNT_PLACES, MORNING_COUNT } from './count';

export const WORKS_PLACEMENTS: readonly StoryPlacement[] = [
  WAYGATE_PLACEMENT,
  COUNT_YARD_PLACEMENT,
  KEEPERS_STAIR_PLACEMENT,
  WORKS_BODY_PLACEMENT,
  CROWN_PLACEMENT,
];

/** The lamp cups: the walk's two, the window's, the Undercroft's two. They take a torch. */
export const LAMP_CUPS = [
  'works.walk-cup-1',
  'works.walk-cup-2',
  'works.window-cup',
  'works.under-cup-1',
  'works.under-cup-2',
] as const;

export const WORKS_AREAS: readonly StoryArea[] = [
  { id: 'count-yard', boxes: [{ marker: 'yard.inner' }] },
  {
    id: 'yard-zone',
    // The gate, the ground before it and all behind the yard door, to the sky.
    boxes: [
      { marker: 'yard.walls', margin: STORY_MARGIN, top: true },
      { marker: 'gate.all', margin: STORY_MARGIN, top: true },
      { marker: 'stair.all', margin: STORY_MARGIN, top: true },
      { marker: 'works.all', margin: WORKS_MARGIN, top: true },
    ],
    protect: { always: true },
    open: [
      ...COUNT_PLACES.map(({ place }) => ({ at: `yard.on-${place}`, blocks: 'any' as const })),
      ...LAMP_CUPS.map((at) => ({ at, blocks: [Block.TORCH] })),
    ],
  },
  {
    id: 'undercroft',
    boxes: [
      { marker: 'works.run-1' },
      { marker: 'works.run-2' },
      { marker: 'works.niche-1' },
      { marker: 'works.niche-2' },
    ],
  },
  { id: 'window-ledge', boxes: [{ marker: 'works.ledge' }] },
  { id: 'bunkhouse', boxes: [{ marker: 'works.bunkhouse' }] },
];

export const WORKS_DARK: readonly StoryDark[] = [
  { id: 'undercroft', area: 'undercroft', count: UNDERCROFT_MURKLINGS },
  { id: 'window-ledge', area: 'window-ledge', count: WINDOW_MURKLINGS },
];

const pressed = (place: number): Condition => ({ pressed: `yard.plate-${place}` });

/** The five plates of the keepers who stood, and none of the others. */
export const MORNING_COUNT_PRESSED: Condition = {
  all: COUNT_PLACES.map(({ place, stood }) => (stood ? pressed(place) : { not: pressed(place) })),
};

/** The plates feel nothing while a stump of the yard lives (Trial 1b). */
const YARD_BEATEN: Condition = { campBeaten: 'count-yard' };

/** The flag of the open yard door. */
export const YARD_OPEN = 'yard.open';
/** The flags of the two spans: once woken they stay, so nobody is cut off by taking a torch. */
export const SPAN_FLAGS = ['walk.span-1', 'walk.span-2'] as const;
/** The player stood in the keepers' bunkhouse, on the far side. */
export const CLEFT_CROSSED = 'cleft.crossed';

export const WORKS_TRIGGERS: readonly Trigger[] = [
  {
    id: 'morning-count',
    when: { all: [YARD_BEATEN, MORNING_COUNT_PRESSED] },
    set: [YARD_OPEN],
    once: true,
  },
  {
    id: 'plate-felt',
    when: { all: [YARD_BEATEN, { any: COUNT_PLACES.map(({ place }) => pressed(place)) }] },
    set: [PLATE_FELT],
    once: true,
  },
  // Trial 1h: silence would read as a wrong count.
  {
    id: 'plate-silent',
    when: { all: [{ not: YARD_BEATEN }, { any: COUNT_PLACES.map(({ place }) => pressed(place)) }] },
    once: true,
    say: {
      en: 'The plate does not answer while the stumps walk.',
      de: 'Keine Platte antwortet, solange hier noch ein Knurrstumpf herumläuft.',
    },
  },
  {
    id: 'sketch',
    when: { flag: SKETCH_READ },
    once: true,
    say: { en: 'You copy the old sketch.', de: 'Du zeichnest die alte Skizze ab.' },
  },
  ...SPAN_FLAGS.map((flag, i): Trigger => ({
    id: `walk-span-${i + 1}`,
    when: { blockAt: LAMP_CUPS[i], block: Block.TORCH },
    set: [flag],
    once: true,
  })),
  {
    id: 'cleft-crossed',
    when: { all: [...SPAN_FLAGS.map((flag) => ({ flag })), { inArea: 'bunkhouse' }] },
    set: [CLEFT_CROSSED],
    once: true,
  },
  // Below, the old shaft is no light by night: who still has to cross is told in time, once.
  {
    id: 'dusk',
    when: { all: [{ time: [STORY3_DUSK, 0.95] }, { not: { flag: CLEFT_CROSSED } }] },
    once: true,
    say: {
      en: 'The sun goes down. Rest at the fire by the gate and wait for the day.',
      de: 'Die Sonne geht unter. Ruh dich am Feuer beim Tor aus, bis es hell wird.',
    },
  },
];

export const WORKS_APPEARING: readonly StoryAppearing[] = [
  ...COUNT_PLACES.map(({ place }) => ({
    id: `stone-${place}`,
    at: `yard.stone-${place}`,
    block: Block.KEEPERS_LAMP_LIT,
    when: { all: [YARD_BEATEN, pressed(place)] },
  })),
  { id: 'yard-door', at: 'yard.door', block: Block.AIR, when: { flag: YARD_OPEN } },
  ...SPAN_FLAGS.map((flag, i) => ({
    id: `span-${i + 1}`,
    at: `works.span-${i + 1}`,
    block: Block.WARDSTONE_BRICKS,
    when: { flag },
  })),
];

export const WORKS_CAMPS: readonly StoryCamp[] = [
  {
    id: 'count-yard',
    species: SpeciesId.SNARLSTUMP,
    count: 2,
    tier: 1,
    at: 'yard.camp',
    ground: 'count-yard',
    height: 'marker',
  },
];

/** What Merrin's sketch puts on the map. */
export const SKETCH_MARKS: readonly StoryMark[] = (
  [
    ['lowfire', STORY3_LOWFIRE],
    ['old-works', 'gate.start'],
    ['karn-tor', STORY3_TOR],
  ] as const
).map(([id, at]) => ({ id, at, symbol: 'flag', reveal: { flag: SKETCH_READ } }));
