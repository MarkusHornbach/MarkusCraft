// The ground that opens with the second half (B1): what was kept closed for it, the empty court, the broken road, and where who stood on the stones goes.
import type { StoryNews, StoryResettle } from '../../goesOn';
import type { StoryArea } from '../../layout';
import { BRIDGE_WORDS } from '../later';
import { RESERVED_AREAS } from '../reserved';
import { CHAPTER_2 } from './book';

const [BX, BY, BZ] = BRIDGE_WORDS;

/** Open land from here on. The areas stay without protection: caves stay filled, no camp stands in them. */
const OPENS = ['kept-delve', 'kept-broken-road', 'kept-gallery'];

/** The air above the stones that are gone, as high as anybody could have stood. */
export const GONE = { delve: 'gone-delve', court: 'gone-court' } as const;
/** Where the bowl and its stone, the court's stone and Merrin's camp came to stand on open land. */
const CAME = 'came-delve-bowl';
const CAME_COURT_STONE = 'came-court-stone';
const CAME_TOR_TOP = 'came-tor-top';
/** The stair's head and the level ground before it (B6a). */
const CAME_CROWN = 'came-crown';

export const OPENING_AREAS: readonly StoryArea[] = [
  ...RESERVED_AREAS.filter((a) => OPENS.includes(a.id)).map(({ id, boxes }) => ({ id, boxes })),
  // Merrin's stone at the edge of the broken road.
  {
    id: 'road-words',
    boxes: [{ from: [BX, BY - 1, BZ], to: BRIDGE_WORDS }],
    protect: { always: true },
    secret: true,
  },
  { id: GONE.delve, boxes: [{ marker: 'delve.mouth', top: true }] },
  {
    id: GONE.court,
    boxes: [
      { marker: 'court.stones', top: true },
      { marker: 'court.way-in', top: true },
    ],
  },
  { id: CAME, boxes: [{ marker: 'delve-bowl.bowl' }, { marker: 'delve-bowl.words-all' }] },
  { id: CAME_COURT_STONE, boxes: [{ marker: 'court-stone.all' }] },
  { id: CAME_TOR_TOP, boxes: [{ marker: 'tor-top.all' }] },
  { id: CAME_CROWN, boxes: [{ marker: 'crown-stair.all' }, { marker: 'tor-crown.all' }] },
];

/**
 * For the version of `story-3` that brings all this (B10): the full story itself is at its first
 * version, which takes nothing away and has no news.
 */
export const openingResettle = (version: number): readonly StoryResettle[] => [
  { area: GONE.delve, below: version, to: 'delve.firm' },
  { area: GONE.court, below: version, to: 'court.firm' },
  { area: CAME, below: version, to: 'delve.firm' },
  { area: CAME_COURT_STONE, below: version, to: 'court-stone.firm' },
  { area: CAME_TOR_TOP, below: version, to: 'tor-top.firm' },
  { area: CAME_CROWN, below: version, to: 'tor-top.firm' },
];
export const openingNews = (version: number): readonly StoryNews[] => [
  { version, chapters: [CHAPTER_2.iron], layers: ['iron', 'chest'] },
];
