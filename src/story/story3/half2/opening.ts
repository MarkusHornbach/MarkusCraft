// The ground that opens with the second half (B1): what was kept closed for it, the empty court, the broken road, and where who stood on the stones goes.
import type { StoryNews, StoryResettle } from '../../goesOn';
import type { StoryArea } from '../../layout';
import { BRIDGE_WORDS, gateCourt, placeLater } from '../later';
import { RESERVED_AREAS } from '../reserved';
import { CHAPTER_2 } from './book';

const [BX, BY, BZ] = BRIDGE_WORDS;

/** The stones are gone; its walls, its ground and the shut gate stay closed (`kept-gate-court`). */
export const COURT_PLACEMENT = placeLater(gateCourt(false));

/** Open land from here on. The areas stay without protection: caves stay filled, no camp stands in them. */
const OPENS = ['kept-delve', 'kept-broken-road', 'kept-gallery'];

/** The air above the stones that are gone, as high as anybody could have stood. */
export const GONE = { delve: 'gone-delve', court: 'gone-court' } as const;
/** Where the bowl and its stone came to stand on open grass. */
const CAME = 'came-delve-bowl';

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
];

/**
 * For the version of `story-3` that brings all this (B10): the full story itself is at its first
 * version, which takes nothing away and has no news.
 */
export const openingResettle = (version: number): readonly StoryResettle[] => [
  { area: GONE.delve, below: version, to: 'delve.firm' },
  { area: GONE.court, below: version, to: 'court.firm' },
  { area: CAME, below: version, to: 'delve.firm' },
];
export const openingNews = (version: number): readonly StoryNews[] => [
  { version, chapters: [CHAPTER_2.iron], layers: ['iron', 'chest'] },
];
