// What is said in the Quiet Hall (B5a): Merrin's stone in the rest room, the task and its hints. Texts and their flag only.
import type { Task } from '../../../progress/tables';
import type { HelpText } from '../../../text/text';
import type { StorySign } from '../../signs';
import { always } from '../voices';

/** Somebody stood at the last cup. */
export const HALL_CROSSED = 'hall.crossed';

const ONE_FLAME: HelpText = {
  en: 'From this room on, one cup burns at a time. Light the next, and the last goes out. The first keepers built it so. Nobody shall lay a road of light to that door. M.',
  de: 'Ab diesem Raum brennt immer nur eine Lampenschale. Zündest du die nächste an, geht die vorige aus. So haben es die ersten Hüter gebaut. Kein Weg aus Licht soll bis zu jener Tür führen. M.',
};
/** Where all cups stay lit (`hall.oneFlame` false) there is no rule to tell. */
const ALL_STAY: HelpText = {
  en: 'The first keepers rested here, halfway through the dark. Eat before you go on. M.',
  de: 'Hier haben die ersten Hüter gerastet, auf halbem Weg durchs Dunkel. Iss etwas, bevor du weitergehst. M.',
};

export const hallSigns = (oneFlame: boolean): readonly StorySign[] => [
  {
    id: 'rest-stone',
    at: 'hall-rest.words',
    title: { en: 'A cut stone', de: 'Worte in Stein' },
    texts: always(oneFlame ? ONE_FLAME : ALL_STAY),
  },
];

export const HALL_WORDS: Required<Pick<Task, 'label' | 'about' | 'hints'>> = {
  label: { en: 'Cross the Quiet Hall', de: 'Die Stille Halle durchqueren' },
  about: {
    en: 'From cup to cup. Between them it is theirs.',
    de: 'Geh von einer Lampenschale zur nächsten. Dazwischen gehört die Halle ihnen.',
  },
  hints: [
    {
      en: 'Each half has two ways. One has fewer cups and longer dark, one more cups and shorter dark.',
      de: 'In jeder Hälfte der Halle gibt es zwei Wege. Auf dem einen stehen nur wenige Schalen, und du gehst lange im Dunkeln. Auf dem anderen stehen mehr, und die dunklen Strecken sind kürzer.',
    },
    {
      en: 'Eat on the islands, not in the dark.',
      de: 'Iss im Licht einer Schale, nicht im Dunkeln.',
    },
    {
      en: 'The lever in the middle room opens a short way back to the fire.',
      de: 'Der Hebel im mittleren Raum öffnet einen kurzen Weg zurück zum Feuer.',
    },
  ],
};
