// The open valley (B6a): the chamber can be entered, a cairn stands on the Tor's crown, and Murklings come at night to more places than Lowfire.
import { Item } from '../../../items/items';
import { Block } from '../../../world/blocks';
import type { CellBox } from '../../areas';
import type { StoryAppearing } from '../../appearing';
import type { StoryChest } from '../../chests';
import type { Condition } from '../../conditions';
import type { StoryDark } from '../../dark';
import type { StoryArea } from '../../layout';
import { CAIRN } from './crown';
import { HALL_IN } from './hall';
import type { Half2Values, OpenDark } from './values';
import { END_OPEN } from './voicesEnd';

const OPEN: Condition = { flag: END_OPEN };

/** Merrin's pack. */
export const OPEN_CHESTS: readonly StoryChest[] = [
  {
    id: 'pack',
    at: 'bar-room.pack',
    items: [
      { item: Block.EMBERGLASS, count: 8 },
      { item: Item.SALVE_MOSS, count: 2 },
      { item: Item.STONE_PICKAXE, count: 1 },
    ],
  },
];

export const OPEN_APPEARING: readonly StoryAppearing[] = [
  { id: 'bars', at: 'bar-room.bars', block: Block.AIR, when: OPEN },
  { id: 'last-door', at: 'bar-room.last-door', block: Block.AIR, when: OPEN },
  ...CAIRN.map((part) => ({
    id: part,
    at: `tor-crown.${part}`,
    block: Block.STONE_BRICKS,
    when: OPEN,
  })),
  // A sign has to be in the template: it is hidden until then.
  { id: 'crown-slate', at: 'tor-crown.slate', block: Block.AIR, when: { not: OPEN } },
];

interface DarkPlace {
  readonly box: CellBox;
  readonly count: number;
  readonly when?: Condition;
}
/**
 * At most 61 × 61 × 16 each. The counts share `HOSTILE_CAP` with what else is awake within
 * `CAMP_WAKE_RADIUS`, flat: `half2/awake.test.ts`.
 */
const NOT_IN_HALL: Condition = {
  all: [OPEN, { not: { flag: HALL_IN[1] } }, { not: { flag: HALL_IN[2] } }],
};
const PLACES: Readonly<Record<OpenDark, DarkPlace>> = {
  brow: { box: { from: [34, 53, -12], to: [71, 68, 28] }, count: 3 },
  works: { box: { from: [98, 46, 36], to: [126, 61, 82] }, count: 4 },
  // The Hall's rows need all the room under the cap: while somebody is down there nothing wakes above it.
  stones: { box: { from: [224, 46, 36], to: [268, 61, 82] }, count: 6, when: NOT_IN_HALL },
  tor: { box: { from: [240, 45, -44], to: [262, 60, 4] }, count: 4, when: NOT_IN_HALL },
};
const areaOf = (place: OpenDark): string => `night-${place}`;

export const openAreas = ({ darkAfterOpen }: Half2Values): readonly StoryArea[] =>
  darkAfterOpen.map((place) => ({ id: areaOf(place), boxes: [PLACES[place].box] }));

/** Beside Lowfire's own, which stays as it is. */
export const openDark = ({ darkAfterOpen }: Half2Values): readonly StoryDark[] =>
  darkAfterOpen.map((place) => ({
    id: areaOf(place),
    area: areaOf(place),
    count: PLACES[place].count,
    when: PLACES[place].when ?? OPEN,
    night: true,
    onFoot: true,
  }));
