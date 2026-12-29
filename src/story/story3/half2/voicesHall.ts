// What is said in the Quiet Hall (B5a): Merrin's stone in the rest room, the task and its hints. Texts and their flag only.
import type { Task } from '../../../progress/tables';
import type { HelpText } from '../../../text/text';
import type { SignVariant, StorySign } from '../../signs';
import { always, lines } from '../voices';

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

const PLATE: HelpText = { en: "A keepers' plate", de: 'Ein Schild der Hüter' };
/** Beside the four doorways of the rest room, which look alike (B8): which half lies behind. */
const PLATES: Readonly<Record<1 | 2, HelpText>> = {
  1: { en: 'Back to the Tor Gate.', de: 'Zurück zum Bergtor.' },
  2: { en: 'On to the Dusk Door.', de: 'Weiter zur Dämmertür.' },
};

/**
 * Where the way down from the gate ends one looks away from the bowl (B8). A notice reaches everybody in a
 * room of two, wherever they are, and only once: so each of these names its place.
 */
export const BOWL_BELOW: HelpText = {
  en: 'Behind the Tor Gate a stair leads down to a room with a fire bowl in its corner.',
  de: 'Hinter dem Bergtor geht es hinunter in einen Raum mit Feuerschale in der Ecke.',
};
/** The side stair: a pair never saw its lever, sixteen steps south of their way, and walked the first half seven times (B8). */
export const SHORT_WAY: Readonly<Record<'lever' | 'opens', HelpText>> = {
  lever: {
    en: "A lever at the south end of the Hall's middle room opens a short way back.",
    de: 'Am Südende des mittleren Raums öffnet ein Hebel einen kurzen Weg zum Feuer.',
  },
  opens: {
    en: 'A door opens in the middle room: the short way back to the fire.',
    de: 'Im mittleren Raum geht eine Tür auf: der kurze Weg zurück zum Feuer.',
  },
};

/** The newest word at the end of the Hall, when "go home" is long past (B8). */
export const HALL_EVENTS: readonly SignVariant[] = [
  {
    if: { flag: HALL_CROSSED },
    lines: lines({
      en: 'You came through the Hall, from light to light. I counted every step. Nobody has come this far since her.',
      de: 'Du bist durch die Halle gekommen, von Licht zu Licht. Ich habe jeden Schritt gezählt. So weit ist seit ihr niemand mehr gekommen.',
    }),
  },
];

export const hallSigns = (oneFlame: boolean): readonly StorySign[] => [
  {
    id: 'rest-stone',
    at: 'hall-rest.words',
    title: { en: 'A cut stone', de: 'Worte in Stein' },
    texts: always(oneFlame ? ONE_FLAME : ALL_STAY),
  },
  {
    // At its lower end, from the start: the way back into the Hall after a death (B8).
    id: 'stair-plate',
    at: 'fire-room.stair-plate',
    title: PLATE,
    texts: always({
      en: 'To the middle room of the Hall. Opened from there.',
      de: 'Zum mittleren Raum der Halle. Wird von dort geöffnet.',
    }),
  },
  ...([1, 2] as const).flatMap((part) =>
    (['middle', 'aisle'] as const).map((row) => ({
      id: `rest-plate-${part}-${row}`,
      at: `hall-rest.plate-${part}-${row}`,
      title: PLATE,
      texts: always(PLATES[part]),
    })),
  ),
];

export const HALL_WORDS: Required<Pick<Task, 'label' | 'about' | 'hints'>> = {
  label: { en: 'Cross the Quiet Hall', de: 'Die Stille Halle durchqueren' },
  about: {
    en: 'From cup to cup. A cup without a flame is a dark ring in the floor, mostly between two pale pillars. Between the cups it is theirs.',
    de: 'Geh von einer Lampenschale zur nächsten. Eine Schale ohne Flamme ist ein dunkler Ring im Boden, meist zwischen zwei hellen Pfeilern. Zwischen den Schalen gehört die Halle ihnen.',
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
