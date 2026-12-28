// The second half's chapters and tasks (docs/story-3/storybook.md, section 3) and what opens with the key.
import { Item } from '../../../items/items';
import type { Chapter, Task } from '../../../progress/tables';
import type { StoryBook, StoryUnlocks } from '../../story';
import { HALF1_BOOK, HALF1_UNLOCKS, TASK } from '../book';
import type { Half2Values } from './values';
import { BEFORE_WORDS, GATE_WORDS, HOME_STAGE_4, UNDER_WORDS, storesWords } from './voicesRoad';
import { BAR_SEEN, DOOR_WORDS } from './voicesDoor';
import { CHOSEN, DECIDE_WORDS, ENDING, LEVERS_WORDS } from './voicesEnd';
import { HALL_CROSSED, HALL_WORDS } from './voicesHall';
import { GATE_OPEN, gateHints } from './voicesTor';

/** The ids go on as in the first half's `CHAPTER` and `TASK`. */
export const CHAPTER_2 = { iron: 1008, before: 1009, under: 1010, levers: 1011 } as const;
export const TASK_2 = {
  sword: 1801,
  stores: 1901,
  gate: 2001,
  hall: 2002,
  door: 2003,
  decide: 2101,
} as const;

const CHAPTERS: readonly Chapter[] = [
  {
    id: CHAPTER_2.iron,
    title: { en: 'Iron', de: 'Eisen' },
    intro: {
      en: 'Stone needs two cuts where iron needs one. In the dark there is no time for two.',
      de: 'Wo Stein zwei Hiebe braucht, genügt mit Eisen einer. Und für zwei bleibt im Dunkeln keine Zeit.',
    },
  },
  { id: CHAPTER_2.before, ...BEFORE_WORDS },
  { id: CHAPTER_2.under, ...UNDER_WORDS },
  { id: CHAPTER_2.levers, ...LEVERS_WORDS },
];

const tasksOf = ({ stores, court }: Half2Values): readonly Task[] => [
  {
    id: TASK_2.sword,
    chapter: CHAPTER_2.iron,
    label: { en: 'Forge an iron sword', de: 'Ein Eisenschwert schmieden' },
    // Wherever the iron came from.
    type: 'craft',
    target: Item.IRON_SWORD,
    count: 1,
    xp: 40,
    about: {
      en: 'Stone needs two cuts, iron one.',
      de: 'Mit Stein brauchst du zwei Hiebe, mit Eisen nur einen.',
    },
    hints: [
      {
        en: 'Iron ore lies deep: under the wheel tower, or in any deep cave. It needs a stone pickaxe.',
        de: 'Eisenerz liegt tief unten: unter dem Turm mit dem Rad oder in jeder tiefen Höhle. Du brauchst dafür eine Steinspitzhacke.',
      },
      {
        en: 'Smelt it with coal. A sword takes two ingots and two heartwood.',
        de: 'Schmilz das Erz mit Kohle. Für ein Schwert brauchst du zwei Eisenbarren und zwei Herzholz.',
      },
      {
        en: 'Heartwood falls from Snarlstumps. Do not burn your last two.',
        de: 'Herzholz bekommst du von Knurrstümpfen. Verbrenn deine letzten zwei nicht.',
      },
    ],
  },
  {
    id: TASK_2.stores,
    chapter: CHAPTER_2.before,
    ...storesWords(stores),
    ...{ type: 'flag', target: 0, count: 1, xp: 5, flag: HOME_STAGE_4 },
  },
  {
    id: TASK_2.gate,
    chapter: CHAPTER_2.under,
    ...GATE_WORDS,
    ...gateHints(court.count),
    ...{ type: 'flag', target: 0, count: 1, xp: 75, flag: GATE_OPEN },
  },
  {
    id: TASK_2.hall,
    chapter: CHAPTER_2.under,
    ...HALL_WORDS,
    ...{ type: 'flag', target: 0, count: 1, xp: 50, flag: HALL_CROSSED },
  },
  {
    id: TASK_2.door,
    chapter: CHAPTER_2.under,
    ...DOOR_WORDS,
    ...{ type: 'flag', target: 0, count: 1, xp: 40, flag: BAR_SEEN },
  },
  {
    id: TASK_2.decide,
    chapter: CHAPTER_2.levers,
    ...DECIDE_WORDS,
    ...{ type: 'flag', target: 0, count: 1, xp: 0, flag: CHOSEN },
  },
];

/** The first half's ending is not told here; the book's own comes with the last choice. */
export function fullBook(
  values: Half2Values,
  { chapters, tasks }: StoryBook = HALF1_BOOK,
): StoryBook {
  return {
    chapters: [...chapters, ...CHAPTERS],
    tasks: [...tasks, ...tasksOf(values)],
    ending: ENDING,
  };
}

/** What said "later in the story" comes with the key. */
export function fullUnlocks(first: StoryUnlocks = HALF1_UNLOCKS): StoryUnlocks {
  return {
    ...first,
    unlocks: first.unlocks.map((u) =>
      'later' in u.unlock ? { ...u, unlock: { task: TASK.key } } : u,
    ),
  };
}
