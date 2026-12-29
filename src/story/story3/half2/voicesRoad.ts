// What is said before the Tor (B3): the stores at home, the bowls as one fire, the newest words of iron and the road, chapters 9 and 10. Texts and their flags only.
import { STORY3_FOOD_MAX } from '../../../game/config';
import type { Task } from '../../../progress/tables';
import type { HelpText } from '../../../text/text';
import type { SignVariant } from '../../signs';
import type { Condition } from '../../conditions';
import { lines } from '../voices';

/** Home stage 4: the stores lie in one chest at home. */
export const HOME_STAGE_4 = 'home.stage-4';
/** Somebody has carried an iron sword. */
export const IRON_SEEN = 'iron.seen';

/** The bowls of the fire road, the last one under the Tor. */
export type RoadStop = 'shore' | 'gate' | 'delve' | 'tor';

/** As a player calls the place. */
export const STOP_NAMES: Readonly<Record<RoadStop, HelpText>> = {
  shore: { en: 'Lowfire', de: 'Lowfire' },
  gate: { en: 'The Waygate', de: 'Das Wegtor' },
  delve: { en: 'The wheel tower', de: 'Der Turm mit dem Rad' },
  tor: { en: 'The Tor Gate', de: 'Das Bergtor' },
};

export const ROAD_OPENS: HelpText = {
  en: 'The fire bowls are joined. Use one to travel to another.',
  de: 'Die Feuerschalen sind jetzt verbunden. Benutz eine und reise zu einer anderen.',
};

/** Another number of `HALF2` finds its own words here. */
const COUNTS: Readonly<Record<number, HelpText>> = {
  2: { en: 'two', de: 'zwei' },
  3: { en: 'three', de: 'drei' },
  4: { en: 'four', de: 'vier' },
  5: { en: 'five', de: 'fünf' },
  6: { en: 'six', de: 'sechs' },
  7: { en: 'seven', de: 'sieben' },
  8: { en: 'eight', de: 'acht' },
  9: { en: 'nine', de: 'neun' },
  10: { en: 'ten', de: 'zehn' },
  11: { en: 'eleven', de: 'elf' },
  12: { en: 'twelve', de: 'zwölf' },
};

/** A number of the second half in a sentence. */
export function countWord(n: number): HelpText {
  const word = COUNTS[n];
  if (!word) throw new Error(`no word for ${n}`);
  return word;
}

/** The words of the task "Fill your stores", with the number it asks for. */
export function storesWords(stores: number): Required<Pick<Task, 'label' | 'about' | 'hints'>> {
  const n = countWord(stores);
  // Only as many as one can carry are a full bag.
  const bag: HelpText =
    stores === STORY3_FOOD_MAX
      ? {
          en: 'That is a full bag, for the day when you wake without food.',
          de: 'Wachst du eines Tages ohne Essen auf, ist deine Tasche damit gleich wieder voll.',
        }
      : {
          en: 'They are for the day when you wake without food.',
          de: 'Die sind für den Tag, an dem du ohne Essen aufwachst.',
        };
  return {
    label: { en: 'Fill your stores', de: 'Vorräte anlegen' },
    about: {
      en: `Put ${n.en} pieces of food into one chest at home. ${bag.en} Be home before dark: at night small feet wait round the house.`,
      de: `Leg zu Hause ${n.de} Stück Essen in eine einzige Truhe. ${bag.de} Sei zu Hause, bevor es dunkel wird: Nachts warten kleine Füße rund ums Haus.`,
    },
    hints: [
      {
        en: 'Tufthops live near the shore, Bramblebucks at the edge of the wood.',
        de: 'Flaumhopser findest du nahe am Ufer, Dornböcke am Waldrand.',
      },
      {
        en: 'Raw meat counts too, but cooked meat heals three times as much. More than you need is no loss: you will come back for it.',
        de: 'Rohes Fleisch zählt auch. Gebratenes heilt aber dreimal so viel. Leg ruhig mehr hinein, du kommst bestimmt wieder.',
      },
      {
        en: `All ${n.en} pieces must lie in one chest, near the fire bowl.`,
        de: `Alle ${n.de} Stück müssen in derselben Truhe liegen, nahe bei der Feuerschale.`,
      },
    ],
  };
}

/** The newest words of play section 11, the later event first; `opens` is what opens the road. */
export const roadEvents = (opens: Condition): readonly SignVariant[] => [
  {
    if: { all: [{ flag: HOME_STAGE_4 }, opens] },
    lines: lines({
      en: 'Your box is heavy. You pack for the long way. I can make it shorter. All bowls are one fire. Ask it, and it carries you from bowl to bowl. As I once carried you out of the water.',
      de: 'Deine Kiste ist schwer geworden. Du packst für den langen Weg, und ich kann ihn kürzer machen. Alle Schalen sind ein einziges Feuer. Bitte es darum, dann trägt es dich von einer Schale zur anderen, so wie ich dich einmal aus dem Wasser getragen habe.',
    }),
  },
  {
    if: { flag: IRON_SEEN },
    lines: lines({
      en: 'You carry iron. Merrin carried iron too. I never asked you to. I am not angry. Bring it. The Hall is not kind.',
      de: 'Du trägst Eisen. Merrin hat auch Eisen getragen. Gebeten habe ich dich nie darum, aber böse bin ich dir nicht. Bring es mit. Die Halle meint es mit niemandem gut.',
    }),
  },
];

export const BEFORE_WORDS: { readonly title: HelpText; readonly intro: HelpText } = {
  title: { en: 'Before the Tor', de: 'Vor Karn Tor' },
  intro: {
    en: 'You carry iron. The way to Karn Tor is long, and nobody waits for you there with food. Go when you are ready, not before.',
    de: 'Du hast jetzt Eisen. Der Weg zum Berg Karn Tor ist lang, und dort wartet niemand mit Essen auf dich. Geh los, wenn du so weit bist, und keinen Tag früher.',
  },
};

/** Its last two sentences are a place to stop for the evening. */
export const UNDER_WORDS: { readonly title: HelpText; readonly intro: HelpText } = {
  title: { en: 'Under Karn Tor', de: 'Unter Karn Tor' },
  intro: {
    en: 'You carry the key. Below the gate is a hall where no lamp has burned for years. The gate has waited for years. It can wait until you have slept.',
    de: 'Du hast den Schlüssel. Unter dem Bergtor liegt eine Halle, in der seit Jahren keine Lampe mehr gebrannt hat. Das Tor wartet auch schon so lange. Da kann es ruhig noch warten, bis du geschlafen hast.',
  },
};

/** Its hints speak of the fight before the gate (`gateHints`). */
export const GATE_WORDS: Required<Pick<Task, 'label' | 'about'>> = {
  label: { en: 'Open the Tor Gate', de: 'Das Bergtor öffnen' },
  about: {
    en: 'The key fits the gate at the foot of Karn Tor.',
    de: 'Unten am Berg Karn Tor ist das Bergtor. Dein Schlüssel passt.',
  },
};
