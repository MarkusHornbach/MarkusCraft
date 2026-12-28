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

/** The bowls of the fire road that one can reach before the Tor. */
export type RoadStop = 'shore' | 'gate' | 'delve';

/** As a player calls the place. */
export const STOP_NAMES: Readonly<Record<RoadStop, HelpText>> = {
  shore: { en: 'Lowfire', de: 'Lowfire' },
  gate: { en: 'The Waygate', de: 'Das Wegtor' },
  delve: { en: 'The wheel tower', de: 'Der Turm mit dem Rad' },
};

export const ROAD_OPENS: HelpText = {
  en: 'The fire bowls are joined. Use one to travel to another.',
  de: 'Die Feuerschalen sind jetzt verbunden. Benutz eine und reise zu einer anderen.',
};

/** Pieces of food in words; another number of `HALF2.stores` finds its own here. */
const COUNTS: Readonly<Record<number, HelpText>> = {
  2: { en: 'two', de: 'zwei' },
  3: { en: 'three', de: 'drei' },
  4: { en: 'four', de: 'vier' },
  5: { en: 'five', de: 'fünf' },
  6: { en: 'six', de: 'sechs' },
  8: { en: 'eight', de: 'acht' },
  10: { en: 'ten', de: 'zehn' },
  12: { en: 'twelve', de: 'zwölf' },
};

/** The words of the task "Fill your stores", with the number it asks for. */
export function storesWords(stores: number): Required<Pick<Task, 'label' | 'about' | 'hints'>> {
  const n = COUNTS[stores];
  if (!n) throw new Error(`no words for ${stores} pieces of food`);
  // Only as many as one can carry are a full bag.
  const bag: HelpText =
    stores === STORY3_FOOD_MAX
      ? { en: 'That is a full bag, for the day', de: 'Das ist eine volle Tasche für den Tag' }
      : { en: 'They are for the day', de: 'Sie sind für den Tag' };
  return {
    label: { en: 'Fill your stores', de: 'Vorräte anlegen' },
    about: {
      en: `Put ${n.en} pieces of food into one chest at home. ${bag.en} when you wake without food. The way to Karn Tor is long.`,
      de: `Leg zu Hause ${n.de} Stück Essen in eine einzige Truhe. ${bag.de}, an dem du ohne Essen aufwachst. Der Weg nach Karn Tor ist lang.`,
    },
    hints: [
      {
        en: 'Tufthops live near the shore, Bramblebucks at the edge of the wood.',
        de: 'Flaumhopser findest du in der Nähe vom Ufer, Dornböcke am Waldrand.',
      },
      {
        en: 'Raw meat counts too, but cooked meat heals three times as much.',
        de: 'Rohes Fleisch zählt auch. Gebratenes heilt aber dreimal so viel.',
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
      de: 'Deine Kiste ist schwer geworden. Du packst für den langen Weg. Ich kann ihn kürzer machen. Alle Schalen sind ein Feuer. Bitte es darum, und es trägt dich von einer Schale zur anderen. So wie ich dich einmal aus dem Wasser getragen habe.',
    }),
  },
  {
    if: { flag: IRON_SEEN },
    lines: lines({
      en: 'You carry iron. Merrin carried iron too. I never asked you to. I am not angry. Bring it. The Hall is not kind.',
      de: 'Du trägst Eisen. Merrin hat auch Eisen getragen. Gebeten habe ich dich nie darum. Böse bin ich dir nicht. Bring es mit. Die Halle meint es mit niemandem gut.',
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
    de: 'Du hast den Schlüssel. Unter dem Bergtor liegt eine Halle, in der seit Jahren keine Lampe mehr gebrannt hat. Das Tor wartet auch schon seit Jahren. Es kann warten, bis du geschlafen hast.',
  },
};

/** Its hints speak of the fight before the gate: they come with it (B4). */
export const GATE_WORDS: Required<Pick<Task, 'label' | 'about'>> = {
  label: { en: 'Open the Tor Gate', de: 'Das Bergtor öffnen' },
  about: {
    en: 'The key fits the gate at the foot of Karn Tor.',
    de: 'Der Schlüssel passt in das Tor am Fuß vom Berg Karn Tor.',
  },
};
