// The game's texts in two languages: one value holds both, one language per page. Pure.

/** The languages of the game. */
export type Language = 'en' | 'de';
export const LANGUAGES: readonly Language[] = ['en', 'de'];

/** A text a player sees, in both languages: leaving one out does not compile. */
export interface Text {
  readonly en: string;
  readonly de: string;
}

/**
 * A text with numbers or names in it: a pair of functions with the same parameters, so each
 * language builds its own sentence and plural.
 */
export interface TextFn<A extends readonly unknown[]> {
  readonly en: (...args: A) => string;
  readonly de: (...args: A) => string;
}

declare const shownBrand: unique symbol;
/**
 * A string that may stand on a screen: made by `t`, `tableText`, `raw` or `enOnly`, or empty.
 * The page helpers of `src/ui/activate.ts` take nothing else, so a forgotten text does not compile.
 */
export type Shown = (string & { readonly [shownBrand]: true }) | '';

let language: Language = 'en';
/** `t` was used: from now on the language is fixed. */
let used = false;

/**
 * Sets the page's language, once and before any text is taken: screens write their texts when
 * they are built. A text taken while a module loads would keep the wrong language: refused.
 */
export function setLanguage(next: Language): void {
  if (used) throw new Error('setLanguage after a text was used');
  language = next;
}

/** The page's language (English in Node, unless a test sets it). */
export function currentLanguage(): Language {
  return language;
}

/** For tests only (`src/testing/language.ts`): switches although texts were used. */
export function forceLanguage(next: Language): void {
  language = next;
}

/** For the guard's own test: as on a fresh page. */
export function resetLanguage(): void {
  language = 'en';
  used = false;
}

/** The text in the page's language. */
export function t(text: Text): Shown;
export function t<A extends readonly unknown[]>(text: TextFn<A>, ...args: A): Shown;
export function t<A extends readonly unknown[]>(text: Text | TextFn<A>, ...args: A): Shown {
  used = true;
  const own = text[language];
  return (typeof own === 'function' ? own(...args) : own) as Shown;
}

/**
 * A table's text. Until part 1c the stories' tables hold plain English strings, which show as
 * they are; then `string` goes and this is `t`.
 */
export function tableText(text: Text | string): Shown {
  return typeof text === 'string' ? (text as Shown) : t(text);
}

/** A table's text in English, whatever the page's language: developer tools and reports. */
export function english(text: Text | string): string {
  return typeof text === 'string' ? text : text.en;
}

/** Numbers, signs, and names: a player's, a world's, a creature's. */
export function raw(value: string | number): Shown {
  return String(value) as Shown;
}

/** An English text on purpose: the developer tools, the test stories and Story 1. */
export function enOnly(text: string): Shown {
  return text as Shown;
}

/** A number the German way: "4,5". */
export function comma(value: string | number): string {
  return String(value).replace('.', ',');
}
