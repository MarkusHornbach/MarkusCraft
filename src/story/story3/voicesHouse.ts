// The two voices of chapter 4 (Story 3 H9): the two doors, the Old Cut, the slate at Lowfire, the newest words. Texts only.
import type { Condition } from '../conditions';
import type { SignVariant, StorySign } from '../signs';
import type { HelpText } from '../../text/text';
import {
  HOME_ROOF,
  HOME_STAGE_2,
  HOUSE_PARTS,
  ROOF_FIRST,
  SLEPT_KEEPER,
  SLEPT_WHOLE,
} from './keeperHouse';
import { always, lines } from './voices';
import { CLEFT_CROSSED } from './works';

/** The chapter whose second task the slate at Lowfire helps with (`book.ts`). */
export const HOUSE_CHAPTER = 1004;
/** Merrin's word of the Old Cut was read: the pit is on the map. */
export const CUT_KNOWN = 'cut.known';
/** The player stood in the clearing of the Thorn Heart. */
export const THORN_SEEN = 'thorn.seen';

const STONE: HelpText = { en: 'A cut stone', de: 'Worte in Stein' };

export const HOUSE_SIGNS: readonly StorySign[] = [
  {
    id: 'small-stone',
    at: 'works.small-words',
    title: STONE,
    texts: always({
      en: 'The small door opens when its lamp burns. Leave the lamp burning behind you. We did not. M.',
      de: 'Die kleine Tür geht auf, wenn ihre Lampe brennt. Lass sie brennen, wenn du gehst. Wir haben sie ausgehen lassen. M.',
    }),
  },
  {
    id: 'inner-stone',
    at: 'works.inner-words',
    title: STONE,
    texts: always({
      en: "This door opens for keepers only. A keeper has a roof, a furnace, a chest and a keeper's lamp. The old house at the shore tells the door. Three lamps burn in the Old Cut, under the crane, for nobody. M.",
      de: 'Diese Tür geht nur für Hüter auf. Ein Hüter hat ein Dach über dem Kopf, einen Ofen, eine Truhe und eine Hüterlampe. Ob du das alles hast, weiß die Tür vom alten Haus am Ufer. In der Alten Grube, unter dem Kran, brennen drei Lampen für niemanden. M.',
    }),
    sets: [CUT_KNOWN],
  },
  {
    id: 'cut-stone',
    at: 'cut.words',
    title: STONE,
    texts: always({
      en: 'The Old Cut. We took coal here, until the wall came down on our lamp store. Dig where you like. M.',
      de: 'Die Alte Grube. Hier haben wir Kohle geholt, bis die Wand auf unser Lampenlager gestürzt ist. Grab, wo du willst. M.',
    }),
  },
  {
    id: 'store-stone',
    at: 'cut.store-words',
    title: STONE,
    texts: always({
      en: 'Nine lamps for nine keepers. Three of us went over the water in the Lark, to bring help. Their lamps wait here. If you came from over the water, take them. M.',
      de: 'Neun Lampen für neun Hüter. Drei von uns sind mit der Lark übers Wasser gefahren, um Hilfe zu holen. Ihre Lampen warten hier. Falls du übers Wasser gekommen bist, nimm sie. M.',
    }),
  },
];

const ROOF: HelpText = {
  en: 'It is darker in the old house now. A roof? Good. I like roofs. I have had one for a long time. Sleep at your fire beside it. It will do more for you now.',
  de: 'Im alten Haus ist es dunkler geworden. Ein Dach? Gut. Ich mag Dächer, ich habe selbst schon lange eins über mir. Schlaf an deinem Feuer nebenan. Das wird dir jetzt besser tun als früher.',
};

/** What the slate says of a part that is not there. */
const MISSING: Readonly<Record<keyof typeof HOUSE_PARTS, HelpText>> = {
  roof: { en: 'a roof', de: 'ein Dach' },
  furnace: { en: 'a furnace', de: 'ein Ofen' },
  chest: { en: 'a chest', de: 'eine Truhe' },
  lamp: { en: 'a lamp', de: 'eine Lampe' },
};
const PARTS = Object.keys(MISSING) as (keyof typeof HOUSE_PARTS)[];

function listOf(words: readonly string[]): string {
  return words.map((w, i) => (i === 0 ? w : w[0].toUpperCase() + w.slice(1))).join('. ');
}

/** "ein Dach, ein Ofen und eine Lampe". */
function germanList(words: readonly string[]): string {
  const last = words[words.length - 1];
  return words.length === 1 ? last : `${words.slice(0, -1).join(', ')} und ${last}`;
}

/** While the house is the task: one text for each set of parts that are not there. */
const MISSING_LISTS: readonly SignVariant[] = Array.from(
  { length: 2 ** PARTS.length - 1 },
  (_, i) => {
    const gone = PARTS.filter((_part, k) => ((i + 1) >> k) & 1);
    return {
      if: {
        all: [
          { chapterReached: HOUSE_CHAPTER },
          { not: { flag: HOME_STAGE_2 } },
          ...PARTS.map((p): Condition =>
            gone.includes(p) ? { not: HOUSE_PARTS[p] } : HOUSE_PARTS[p],
          ),
        ],
      },
      lines: lines({
        en: `I miss: ${listOf(gone.map((p) => MISSING[p].en))}.`,
        de: `Ich habe nachgezählt. Es ${gone.length === 1 ? 'fehlt' : 'fehlen'} noch ${germanList(gone.map((p) => MISSING[p].de))}.`,
      }),
    };
  },
);

/** What the slate at Lowfire says before its older texts. */
export const LOWFIRE_HOUSE: readonly SignVariant[] = [
  ...MISSING_LISTS,
  { if: { flag: HOME_ROOF }, lines: lines(ROOF) },
];

const BEHIND = lines({
  en: 'You are behind my cleft. The next door does not listen to me. It wants a keeper, with a roof and a lamp. At the shore you have walls. Behind the Works I feel three lamps, deep in the ground.',
  de: 'Meine Kluft liegt hinter dir. Die nächste Tür hört nicht auf mich. Sie will einen Hüter, und ein Hüter hat ein Dach und eine Lampe. Mauern hast du schon, am Ufer. Und hinter dem Alten Werk spüre ich drei Lampen, tief im Boden.',
});

const WOOD = lines({
  en: 'Deep in the wood something of the keepers lies on my stones. I do not know what stands around it. You know how that goes.',
  de: 'Tief im Wald haben die Hüter noch etwas auf meinen Steinen stehen lassen. Was drum herum steht, weiß ich nicht. Du kennst das ja.',
});

/**
 * The newest words of play section 6, the later event first. A roof closed before the bunkhouse was
 * seen is the older event there. A night after the inner door opened is the later one of the two.
 */
export const HOUSE_EVENTS: readonly SignVariant[] = [
  { if: { all: [{ flag: SLEPT_KEEPER }, { not: { flag: THORN_SEEN } }] }, lines: WOOD },
  {
    if: { all: [{ flag: HOME_STAGE_2 }, { flag: CLEFT_CROSSED }] },
    lines: lines({
      en: "A keeper's lamp burns on your stones. I had stopped counting. The door behind the beds is open. Not for me. For you.",
      de: 'Auf deinen Steinen brennt eine Hüterlampe. So eine habe ich lange nicht mehr gezählt. Die Tür hinter den Betten steht offen. Nicht für mich. Für dich.',
    }),
  },
  {
    if: { flag: HOME_STAGE_2 },
    lines: lines({
      en: "A keeper's lamp burns on your stones. I had stopped counting. Behind my cleft a door is open now.",
      de: 'Auf deinen Steinen brennt eine Hüterlampe. So eine habe ich lange nicht mehr gezählt. Hinter meiner Kluft steht jetzt eine Tür offen.',
    }),
  },
  { if: { all: [{ flag: CLEFT_CROSSED }, { flag: ROOF_FIRST }] }, lines: BEHIND },
  { if: { all: [{ flag: SLEPT_WHOLE }, { not: { flag: THORN_SEEN } }] }, lines: WOOD },
  { if: { flag: HOME_ROOF }, lines: lines(ROOF) },
  { if: { flag: CLEFT_CROSSED }, lines: BEHIND },
];
