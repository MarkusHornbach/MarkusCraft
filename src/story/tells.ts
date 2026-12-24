// What a session tells one player in words (Story 3 H1): the table of codes, the same alone and in a room. Pure.
import type { FireOutcome, RestOutcome } from '../health/rest';
import { INVENTORY_FULL } from '../text/common';
import type { HelpFn, HelpText } from '../text/text';
import type { StoryRules } from './rules';

/** Eating or feeding a fire at full health. */
export const NOT_HURT: HelpText = { en: 'You are not hurt', de: 'Du bist nicht verletzt' };

const FOOD_LIMIT: HelpFn<[max: number]> = {
  en: (max) => `You can carry only ${max} pieces of food`,
  de: (max) => `Du kannst nur ${max} Stück Essen tragen`,
};

/**
 * Where a word stands: on the message line under the crosshair, on the notice line (the
 * story's own voice), or there once the player wakes from a death.
 */
export type TellPlace = 'message' | 'notice' | 'waking';

export interface Tell {
  readonly place: TellPlace;
  /** The words in both languages; undefined in a story without the rule they belong to. */
  readonly text: (rules: StoryRules | undefined) => HelpText | undefined;
}

const always = (place: TellPlace, text: HelpText): Tell => ({ place, text: () => text });

/**
 * Every code a session may tell. A room's host sends the code alone (`tell`); each screen
 * shows the words in its own language. Codes are only added; one that a build does not know
 * is ignored.
 */
export const TELLS = {
  /** A death took the food the player carried; it carried none; it wakes at its bound fire. */
  'woke.food': { place: 'waking', text: (r) => r?.death?.says.food },
  'woke.plain': { place: 'waking', text: (r) => r?.death?.says.plain },
  'woke.fire': { place: 'waking', text: (r) => r?.death?.says.atFire },
  /** A fire used with the story's fuel in the hand. */
  'fire.fed': always('message', { en: 'The fire heals you', de: 'Das Feuer heilt dich' }),
  'fire.full': always('message', NOT_HURT),
  'fire.burning': always('message', {
    en: 'The fire already heals you',
    de: 'Das Feuer heilt dich schon',
  }),
  'fire.danger': always('message', {
    en: 'Not with an enemy near',
    de: 'Nicht, solange ein Gegner in der Nähe ist',
  }),
  /** The first fire used in a world with the fuel carried. */
  'fire.hint': { place: 'notice', text: (r) => r?.fire?.hint },
  /** Story 3 H3: a night gave a part of full health (once in a world), or all; or no sleep. */
  'sleep.part': { place: 'notice', text: (r) => r?.sleep?.says.part },
  'sleep.full': { place: 'notice', text: (r) => r?.sleep?.says.full },
  'sleep.dark': { place: 'notice', text: (r) => r?.sleep?.says.dark },
  /** Story 3 H4: the one sleep that ended at midnight; no rest at home while the bowl is cold. */
  'sleep.midnight': { place: 'notice', text: (r) => r?.sleep?.says.midnight },
  'sleep.cold': { place: 'notice', text: (r) => r?.sleep?.says.cold },
  /** Food stayed behind (in a chest, or a kill's): the player carries all the story allows. */
  'food.left': {
    place: 'message',
    text: (r) => {
      const max = r?.foodMax ?? 0;
      return { en: FOOD_LIMIT.en(max), de: FOOD_LIMIT.de(max) };
    },
  },
  /** Another player landed the last blow (`shareDrops`): the drops came, or did not all fit. */
  'drops.shared': always('message', {
    en: 'You fought too: you get the same drops',
    de: 'Du hast mitgekämpft: Du bekommst die gleiche Beute',
  }),
  'drops.lost': always('message', INVENTORY_FULL),
} as const satisfies Record<string, Tell>;

export type TellCode = keyof typeof TELLS;

export function isTellCode(code: string): code is TellCode {
  return Object.hasOwn(TELLS, code);
}

/** The entry of a code. */
export function tellOf(code: TellCode): Tell {
  return TELLS[code];
}

/** What the player is told of its accepted action: the fire it used, why it cannot sleep, food that stayed behind. */
export function tellsOfResult(result: {
  readonly fire?: FireOutcome;
  readonly rest?: RestOutcome;
  readonly foodLeft?: true;
}): TellCode[] {
  return [
    ...(result.fire ? [`fire.${result.fire}` as const] : []),
    ...(result.rest === 'dark' || result.rest === 'cold' ? [`sleep.${result.rest}` as const] : []),
    ...(result.foodLeft ? (['food.left'] as const) : []),
  ];
}

/** What a death tells the player it cost; nothing in a story without such a rule. */
export function tellsOfDeath(
  rules: StoryRules | undefined,
  foodLost: boolean,
  atFire: boolean,
): TellCode[] {
  if (!rules?.death) return [];
  return [foodLost ? 'woke.food' : 'woke.plain', ...(atFire ? (['woke.fire'] as const) : [])];
}
