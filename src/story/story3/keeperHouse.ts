// Chapter 4 of Story 3 (H9), "A keeper's house": the small door, the home's second stage, the inner door, the lamps.
import {
  STORY3_ROOF_CELLS,
  STORY3_ROOF_HALF,
  STORY3_ROOF_NEARLY,
  STORY3_ROOF_UP,
  WORKS_MARGIN,
} from '../../game/config';
import { Block } from '../../world/blocks';
import type { StoryAppearing } from '../appearing';
import type { Condition } from '../conditions';
import type { StoryArea } from '../layout';
import type { Trigger } from '../triggers';
import type { HelpText } from '../../text/text';
import { CLEFT_CROSSED, WORKS_AREAS } from './works';

/** The small door of the bunkhouse stands open, for good. */
export const SMALL_DOOR_OPEN = 'small-door.open';
/** Somebody has held a keeper's lamp, or one burns at home. */
export const LAMP_FOUND = 'lamp.found';
/** The old house's roof was closed once. */
export const HOME_ROOF = 'home.roof';
/** … and that before anybody saw the bunkhouse. */
export const ROOF_FIRST = 'home.roof-first';
/** Home stage 2: roof, furnace, chest and a burning keepers' lamp. It opens the inner door for good. */
export const HOME_STAGE_2 = 'home.stage-2';
/** A night slept at a finished home. */
export const SLEPT_WHOLE = 'home.slept-whole';
/** … and one after the inner door had opened: the later event of the two. */
export const SLEPT_KEEPER = 'home.slept-keeper';

/** The four things a keeper's house has, in the order the slate names them. */
export const HOUSE_PARTS: Readonly<Record<'roof' | 'furnace' | 'chest' | 'lamp', Condition>> = {
  roof: { covered: 'shore.floor', atLeast: STORY3_ROOF_CELLS, up: STORY3_ROOF_UP },
  furnace: { blockIn: 'home', block: Block.FURNACE },
  chest: { blockIn: 'home', block: Block.CHEST },
  lamp: { blockIn: 'home', block: Block.KEEPERS_LAMP_LIT },
};

/** Home stage 2 without its lamp: here a night's sleep makes whole. */
export const HOME_WHOLE: Condition = {
  all: [HOUSE_PARTS.roof, HOUSE_PARTS.furnace, HOUSE_PARTS.chest],
};

/** The trial's areas; the cup at the small door takes a torch too. */
export const FULL_WORKS_AREAS: readonly StoryArea[] = [
  ...WORKS_AREAS.map((a) =>
    a.id === 'yard-zone'
      ? {
          ...a,
          // H10: the far yard behind the Works' old back wall is as closed as they are.
          boxes: [...a.boxes, { marker: 'far.all', margin: WORKS_MARGIN, top: true as const }],
          open: [...(a.open ?? []), { at: 'works.small-cup', blocks: [Block.TORCH] }],
        }
      : a,
  ),
  { id: 'inner-front', boxes: [{ marker: 'works.inner-front' }] },
];

/** H13: how far the roof is, twice on the way: nobody sees from the wall what still counts. */
const roofAt = (id: string, atLeast: number, say: HelpText): Trigger => ({
  id,
  when: {
    all: [
      { covered: 'shore.floor', atLeast, up: STORY3_ROOF_UP },
      { not: HOUSE_PARTS.roof },
      { not: { flag: HOME_ROOF } },
    ],
  },
  once: true,
  say,
});

export const HOUSE_TRIGGERS: readonly Trigger[] = [
  roofAt('roof-half', STORY3_ROOF_HALF, {
    en: 'More than half of the old house has a roof now.',
    de: 'Das Dach vom alten Haus ist schon mehr als halb fertig.',
  }),
  roofAt('roof-nearly', STORY3_ROOF_NEARLY, {
    en: `The roof is nearly closed. ${STORY3_ROOF_CELLS - STORY3_ROOF_NEARLY} more blocks will do. Look for holes from above.`,
    de: `Das Dach ist fast zu, es fehlen nur noch ${STORY3_ROOF_CELLS - STORY3_ROOF_NEARLY} Blöcke. Such die Löcher von oben.`,
  }),
  {
    id: 'small-door',
    when: { blockAt: 'works.small-cup', block: Block.TORCH },
    set: [SMALL_DOOR_OPEN],
    once: true,
    say: {
      en: 'The small door is open. It stays open.',
      de: 'Die kleine Tür ist offen, und sie bleibt es auch.',
    },
  },
  {
    id: 'lamp-found',
    when: { any: [{ hasItem: Block.KEEPERS_LAMP_LIT }, HOUSE_PARTS.lamp] },
    set: [LAMP_FOUND],
    once: true,
    say: {
      en: "A keeper's lamp. Set it down, take it up again: it is never lost.",
      de: 'Eine Hüterlampe. Stell sie hin, nimm sie wieder mit: Verloren geht sie nie.',
    },
  },
  // Before the roof's own trigger: both fire at once.
  {
    id: 'roof-first',
    when: { all: [HOUSE_PARTS.roof, { not: { flag: CLEFT_CROSSED } }] },
    set: [ROOF_FIRST],
    once: true,
  },
  {
    id: 'home-roof',
    when: HOUSE_PARTS.roof,
    set: [HOME_ROOF],
    once: true,
    say: { en: 'The old house has a roof again.', de: 'Das alte Haus hat wieder ein Dach.' },
  },
  {
    id: 'home-stage-2',
    when: { all: Object.values(HOUSE_PARTS) },
    set: [HOME_STAGE_2],
    once: true,
    say: {
      en: 'Far away, in the Old Works, a door opens: the one behind the beds.',
      de: 'Weit weg, im Alten Werk, geht eine Tür auf: die hinter den Betten.',
    },
  },
  {
    id: 'inner-door-shut',
    when: { all: [{ inArea: 'inner-front' }, { not: { flag: HOME_STAGE_2 } }] },
    once: true,
    say: {
      en: 'This door opens for a keeper only.',
      de: 'Diese Tür geht nur für Hüter auf.',
    },
  },
];

export const HOUSE_APPEARING: readonly StoryAppearing[] = [
  {
    id: 'small-door',
    at: 'works.small-door',
    block: Block.AIR,
    when: { flag: SMALL_DOOR_OPEN },
  },
  { id: 'inner-door', at: 'works.inner-door', block: Block.AIR, when: { flag: HOME_STAGE_2 } },
];
