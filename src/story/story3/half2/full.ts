// The full story (`story-3-full`): the first half's own data with the second half's entries, unlisted until the swap (docs/story-3-half-2b-plan.md, B10).
import type { Story } from '../../story';
import type { StoryRules } from '../../rules';
import { HALF1_UNLOCKS } from '../book';
import { STORY_3 } from '../story3';
import { KEY_FOUND } from '../eightStones';
import { HALF1_REMINDERS } from '../voicesHalf1';
import { fullBook, fullUnlocks } from './book';
import { DELVE_AREAS, DELVE_MARK, delvePlacements } from './delve';
import { galleryAreas, galleryDark, galleryPlacement, GALLERY_AREA } from './gallery';
import { COURT_PLACEMENT, OPENING_AREAS } from './opening';
import { ORE_HALL_AREAS, oreHallDark, oreHallPlacement } from './oreHall';
import { ROAD_AREAS, fireRoad, roadTriggers } from './road';
import { HALF2, type Half2Values } from './values';
import { DELVE_SIGNS } from './voicesDelve';
import { roadEvents } from './voicesRoad';

/** An entry of the first half that the full story has in another form, and the package that did it. */
export interface Replaced {
  /** The field and the entry's id, as `src/testing/storyDiff.ts` names it: "signs delve-slate". */
  readonly what: string;
  readonly by: string;
}

/** Every one of them; `full.test.ts` compares the list with the two stories. New entries need no line. */
export const REPLACED: readonly Replaced[] = [
  ...[
    'placements delve',
    'placements court',
    'areas kept-delve',
    'areas kept-broken-road',
    'signs delve-slate',
    'signs court-slate',
    'signs cellar-first',
    'mapLayers iron',
    'mapLayers chest',
    'book ending',
    ...HALF1_UNLOCKS.unlocks
      .filter((u) => 'later' in u.unlock)
      .map((u) => `recipes unlocks ${u.recipe}`),
  ].map((what) => ({ what, by: 'B1' })),
  { what: 'areas kept-gallery', by: 'B2' },
];

/**
 * A list of the first half with entries of the second: one with a known id takes that entry's place, a
 * new one goes to the end. The order stays because camps, dark areas and triggers count by their index.
 */
export function swapById<T extends { readonly id: string | number }>(
  first: readonly T[],
  second: readonly T[],
): readonly T[] {
  const known = new Set(first.map((entry) => entry.id));
  return [
    ...first.map((entry) => second.find((other) => other.id === entry.id) ?? entry),
    ...second.filter((entry) => !known.has(entry.id)),
  ];
}

function rulesOf(rules: StoryRules, { sleepPart }: Half2Values): StoryRules {
  return rules.sleep ? { ...rules, sleep: { ...rules.sleep, part: sleepPart } } : rules;
}

/** What was left undone stays before every event; of the events the later play section comes first. */
function newestOf({ newest = [] }: Story, { road }: Half2Values): Story['newest'] {
  const events = HALF1_REMINDERS.length;
  return [...newest.slice(0, events), ...roadEvents(road.opens), ...newest.slice(events)];
}

/** The story made with these values from this first half, so that a change of the first half arrives by itself. */
export function fullStory(values: Half2Values = HALF2, first: Story = STORY_3): Story {
  return {
    ...first,
    id: 'story-3-full',
    // Nobody takes it for the real one.
    name: { en: 'The Second Hand (test)', de: 'Die zweite Handschrift (Test)' },
    listed: false,
    // Its own first version is the first half's: what a finding there tells a later version belongs to it.
    version: first.version,
    placements: swapById(first.placements ?? [], [
      ...delvePlacements(values),
      COURT_PLACEMENT,
      galleryPlacement(values),
      oreHallPlacement(values),
    ]),
    areas: swapById(first.areas, [
      ...OPENING_AREAS,
      ...DELVE_AREAS,
      ...galleryAreas(values),
      ...ORE_HALL_AREAS,
      ...ROAD_AREAS,
    ]),
    dark: swapById(first.dark ?? [], [galleryDark(values), oreHallDark(values)]),
    mapNarrow: [...(first.mapNarrow ?? []), GALLERY_AREA],
    signs: swapById(first.signs ?? [], DELVE_SIGNS),
    newest: newestOf(first, values),
    triggers: swapById(first.triggers, roadTriggers(values)),
    fireRoad: fireRoad(values),
    marks: swapById(first.marks ?? [], [DELVE_MARK]),
    mapLayers: { ...first.mapLayers, iron: { flag: KEY_FOUND }, chest: { flag: KEY_FOUND } },
    book: fullBook(values, first.book),
    recipes: typeof first.recipes === 'string' ? first.recipes : fullUnlocks(first.recipes),
    ...(first.rules ? { rules: rulesOf(first.rules, values) } : {}),
  };
}

export const STORY_3_FULL: Story = fullStory();
