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

const STONE: HelpText = { en: 'A cut stone', de: 'Ein behauener Stein' };

export const HOUSE_SIGNS: readonly StorySign[] = [
  {
    id: 'small-stone',
    at: 'works.small-words',
    title: STONE,
    texts: always({
      en: 'The small door opens when its lamp burns. Leave the lamp burning behind you. We did not. M.',
      de: 'Die kleine Tür öffnet sich, wenn ihre Lampe brennt. Lass die Lampe hinter dir brennen. Wir taten es nicht. M.',
    }),
  },
  {
    id: 'inner-stone',
    at: 'works.inner-words',
    title: STONE,
    texts: always({
      en: "This door opens for keepers only. A keeper has a roof, a furnace, a chest and a keeper's lamp. The old house at the shore tells the door. Three lamps burn in the Old Cut, under the crane, for nobody. M.",
      de: 'Diese Tür öffnet sich nur für Hüter. Ein Hüter hat ein Dach und einen Ofen. Er hat eine Truhe und eine Hüterlampe. Das alte Haus am Ufer sagt es der Tür. Drei Lampen brennen im Old Cut unter dem Kran, für niemanden. M.',
    }),
    sets: [CUT_KNOWN],
  },
  {
    id: 'cut-stone',
    at: 'cut.words',
    title: STONE,
    texts: always({
      en: 'The Old Cut. We took coal here, until the wall came down on our lamp store. Dig where you like. M.',
      de: 'Der Old Cut. Hier holten wir Kohle, bis die Wand auf unser Lampenlager stürzte. Grab, wo du willst. M.',
    }),
  },
  {
    id: 'store-stone',
    at: 'cut.store-words',
    title: STONE,
    texts: always({
      en: 'Nine lamps for nine keepers. Three of us went over the water in the Lark, to bring help. Their lamps wait here. If you came from over the water, take them. M.',
      de: 'Neun Lampen für neun Hüter. Drei von uns fuhren mit der Lark über das Wasser, um Hilfe zu holen. Ihre Lampen warten hier. Wenn du über das Wasser kamst, nimm sie. M.',
    }),
  },
];

const ROOF: HelpText = {
  en: 'It is darker in the old house now. A roof? Good. I like roofs. I have had one for a long time. Sleep at your fire beside it. It will do more for you now.',
  de: 'Im alten Haus ist es jetzt dunkler. Ein Dach? Gut. Ich mag Dächer. Ich habe schon lange eines. Schlaf an deinem Feuer daneben. Das hilft dir jetzt mehr.',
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
        de: `Mir fehlt: ${listOf(gone.map((p) => MISSING[p].de))}.`,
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
  de: 'Du bist hinter meiner Kluft. Die nächste Tür hört nicht auf mich. Sie will einen Hüter mit einem Dach und einer Lampe. Am Ufer hast du Mauern. Hinter den Works spüre ich drei Lampen, tief im Boden.',
});

const WOOD = lines({
  en: 'Deep in the wood something of the keepers lies on my stones. I do not know what stands around it. You know how that goes.',
  de: 'Tief im Wald liegt etwas von den Hütern auf meinen Steinen. Was darum herum steht, weiß ich nicht. Du weißt, wie das ist.',
});

/**
 * The newest words of play section 6, the later event first. A roof closed before the bunkhouse was
 * seen is the older event there; a
 * night slept with the inner door open is the later one, a night before it is not.
 */
export const HOUSE_EVENTS: readonly SignVariant[] = [
  { if: { all: [{ flag: SLEPT_KEEPER }, { not: { flag: THORN_SEEN } }] }, lines: WOOD },
  {
    if: { all: [{ flag: HOME_STAGE_2 }, { flag: CLEFT_CROSSED }] },
    lines: lines({
      en: "A keeper's lamp burns on your stones. I had stopped counting. The door behind the beds is open. Not for me. For you.",
      de: 'Eine Hüterlampe brennt auf deinen Steinen. Ich hatte aufgehört zu zählen. Die Tür hinter den Betten ist offen. Nicht für mich. Für dich.',
    }),
  },
  {
    if: { flag: HOME_STAGE_2 },
    lines: lines({
      en: "A keeper's lamp burns on your stones. I had stopped counting. Behind my cleft a door is open now.",
      de: 'Eine Hüterlampe brennt auf deinen Steinen. Ich hatte aufgehört zu zählen. Hinter meiner Kluft ist jetzt eine Tür offen.',
    }),
  },
  { if: { all: [{ flag: CLEFT_CROSSED }, { flag: ROOF_FIRST }] }, lines: BEHIND },
  { if: { all: [{ flag: SLEPT_WHOLE }, { not: { flag: THORN_SEEN } }] }, lines: WOOD },
  { if: { flag: HOME_ROOF }, lines: lines(ROOF) },
  { if: { flag: CLEFT_CROSSED }, lines: BEHIND },
];
