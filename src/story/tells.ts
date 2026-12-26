// What a session tells one player in words (Story 3 H1): the table of codes, the same alone and in a room. Pure.
import {
  type DarkSpot,
  type FireOutcome,
  type RestOutcome,
  SIDES,
  type Side,
} from '../health/rest';
import { INVENTORY_FULL } from '../text/common';
import type { HelpFn, HelpText } from '../text/text';
import type { LessonId } from './lessons';
import { type LockCode, type LockUse, type StoryLock, lockCode, lockOfCode } from './locks';
import type { StoryFireRoad } from './fireRoad';
import type { StoryRules } from './rules';

const lessonTell = (id: LessonId): Tell => ({
  place: 'lesson',
  text: (r) => r?.lessons?.flatMap((row) => row.lines).find((l) => l.id === id)?.text,
});

/** Eating or feeding a fire at full health. */
export const NOT_HURT: HelpText = { en: 'You are not hurt', de: 'Du bist nicht verletzt' };

const FOOD_LIMIT: HelpFn<[max: number]> = {
  en: (max) => `You can carry only ${max} pieces of food`,
  de: (max) => `Du kannst nur ${max} Stück Essen tragen`,
};

/**
 * Where a word stands: on the message line under the crosshair, on the notice line (the
 * story's own voice), or there once the player wakes from a death: the waking's notice, and
 * after it (Story 3 H6) the lesson's own.
 */
export type TellPlace = 'message' | 'notice' | 'waking' | 'lesson';

/** Whether a word waits for the player to wake from its death. */
export function isWakingPlace(place: TellPlace): boolean {
  return place === 'waking' || place === 'lesson';
}

export interface Tell {
  readonly place: TellPlace;
  /** The words in both languages; undefined in a story without what they belong to. */
  readonly text: (
    rules: StoryRules | undefined,
    locks?: readonly StoryLock[],
    road?: StoryFireRoad,
  ) => HelpText | undefined;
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
  'food-lost-first': { place: 'waking', text: (r) => r?.death?.says.foodFirst },
  'woke.plain': { place: 'waking', text: (r) => r?.death?.says.plain },
  'woke.fire': { place: 'waking', text: (r) => r?.death?.says.atFire },
  /** Story 3 H6: what killed, and what to do; each line twice in a world at most. */
  'lesson.murkling': lessonTell('murkling'),
  'lesson.undercroft-night': lessonTell('undercroft-night'),
  'lesson.no-weapon': lessonTell('no-weapon'),
  'lesson.weapon-away': lessonTell('weapon-away'),
  'lesson.rear-up': lessonTell('rear-up'),
  'lesson.eat': lessonTell('eat'),
  'lesson.ground': lessonTell('ground'),
  'lesson.fall': lessonTell('fall'),
  'lesson.water': lessonTell('water'),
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
  /** Story 3 H6: the first piece of fuel; the first use of a kind of fire; a bowl not used yet. */
  'fire.first-piece': { place: 'notice', text: (r) => r?.fire?.firstPiece },
  'fire.wake': { place: 'notice', text: (r) => r?.fire?.wake },
  'fire.near': { place: 'notice', text: (r) => r?.fire?.near?.say },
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

/** Story 3 H13: a refused sleep that names a dark place, e.g. `sleep.dark.ne.9.5`, `sleep.dark.e.8.1.down`. */
type DarkCode = `sleep.dark.${Side}.${number}.${number}${'' | '.up' | '.down'}`;

function darkCode({ side, steps, sides, level }: DarkSpot): DarkCode {
  return `sleep.dark.${side}.${steps}.${sides}${level ? (`.${level}` as const) : ''}`;
}

/** Story 3 A3: the fire road ended; said at the first use of a bowl after it (`Story.fireRoad`). */
export const ROAD_ENDED = 'road.ended';

export type TellCode = keyof typeof TELLS | DarkCode | LockCode | typeof ROAD_ENDED;

const DARK_CODE = new RegExp(
  `^sleep\\.dark\\.(${SIDES.join('|')})\\.([1-9][0-9]?)\\.([1-8])(?:\\.(up|down))?$`,
);

function spotOf(code: string): DarkSpot | null {
  const m = DARK_CODE.exec(code);
  if (!m) return null;
  const spot = { side: m[1] as Side, steps: Number(m[2]), sides: Number(m[3]) };
  return m[4] ? { ...spot, level: m[4] as 'up' | 'down' } : spot;
}

export function isTellCode(code: string): code is TellCode {
  if (code === ROAD_ENDED || Object.hasOwn(TELLS, code)) return true;
  return spotOf(code) !== null || lockOfCode(code) !== null;
}

/** The entry of a code. */
export function tellOf(code: TellCode): Tell {
  // Story 3 A1: a shut lock's answer, from the story's own list.
  const lock = lockOfCode(code);
  if (lock) {
    return {
      place: 'notice',
      text: (_, locks) => locks?.find((l) => l.id === lock.lock)?.answers[lock.answer]?.say,
    };
  }
  if (code === ROAD_ENDED) return { place: 'notice', text: (_, __, road) => road?.ended?.say };
  const spot = spotOf(code);
  if (!spot) return TELLS[code as keyof typeof TELLS];
  return {
    place: 'notice',
    text: (r) => {
      const says = r?.sleep?.says;
      const at = says?.darkAt;
      return at ? { en: at.en(spot), de: at.de(spot) } : says?.dark;
    },
  };
}

/** What the player is told of its accepted action: the fire it used, why it cannot sleep, food that stayed behind, why a lock is shut. */
export function tellsOfResult(result: {
  readonly fire?: FireOutcome;
  readonly rest?: RestOutcome;
  readonly dark?: DarkSpot;
  readonly foodLeft?: true;
  readonly lock?: LockUse;
}): TellCode[] {
  return [
    ...(result.fire ? [`fire.${result.fire}` as const] : []),
    ...(result.dark
      ? [darkCode(result.dark)]
      : result.rest === 'dark' || result.rest === 'cold'
        ? [`sleep.${result.rest}` as const]
        : []),
    ...(result.foodLeft ? (['food.left'] as const) : []),
    ...(result.lock && 'answer' in result.lock
      ? [lockCode(result.lock.lock, result.lock.answer)]
      : []),
  ];
}

/**
 * What a death tells the player it cost; nothing in a story without such a rule. `first`: it
 * is the first food lost in this world (Story 3 H6).
 */
export function tellsOfDeath(
  rules: StoryRules | undefined,
  foodLost: boolean,
  atFire: boolean,
  first = false,
): TellCode[] {
  if (!rules?.death) return [];
  const food = first && rules.death.says.foodFirst ? 'food-lost-first' : 'woke.food';
  return [foodLost ? food : 'woke.plain', ...(atFire ? (['woke.fire'] as const) : [])];
}
