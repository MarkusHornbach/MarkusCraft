// The game's texts in two languages: one value holds both, one language per page and group. Pure.

/** The languages of the game. */
export type Language = 'en' | 'de';
export const LANGUAGES: readonly Language[] = ['en', 'de'];

/**
 * The group of a text (Language 1d). `help`: what guides the player during play (signs, tasks,
 * notices, hints, the names of items and blocks). `ui`: the interface around it.
 */
export type TextGroup = 'ui' | 'help';

/**
 * A text a player sees, in both languages: leaving one out does not compile. `group` never holds
 * a value; it keeps the groups apart, so `t` refuses a `HelpText` and `tHelp` a `UiText`.
 */
interface Both<G extends TextGroup> {
  readonly en: string;
  readonly de: string;
  readonly group?: G;
  /** Made by `enOnlyText`: English on purpose. A listed story may not hold one (`checkStory`). */
  readonly enOnly?: true;
}

/** A text of the interface: menus, settings, buttons, tabs, headings, rooms, map labels. */
export type UiText = Both<'ui'>;
/** A text of signs and help. */
export type HelpText = Both<'help'>;
/** Either, for code that only passes texts on or checks them: neither `t` nor `tHelp` takes it. */
export type Text = UiText | HelpText;

/** A text in lines (a story's sign): each language breaks its own, so the counts may differ. */
export interface HelpLines {
  readonly en: readonly string[];
  readonly de: readonly string[];
  readonly enOnly?: true;
}

/**
 * A text with numbers or names in it: a pair of functions with the same parameters, so each
 * language builds its own sentence and plural.
 */
interface BothFn<G extends TextGroup, A extends readonly unknown[]> {
  readonly en: (...args: A) => string;
  readonly de: (...args: A) => string;
  readonly group?: G;
}
export type UiFn<A extends readonly unknown[]> = BothFn<'ui', A>;
export type HelpFn<A extends readonly unknown[]> = BothFn<'help', A>;

declare const shownBrand: unique symbol;
/**
 * A string that may stand on a screen: made by `t`, `tHelp`, `raw` or `enOnly`, or empty.
 * The page helpers of `src/ui/activate.ts` take nothing else, so a forgotten text does not compile.
 */
export type Shown = (string & { readonly [shownBrand]: true }) | '';

/** The page's two languages: the interface's, and that of signs and help. */
let ui: Language = 'en';
let help: Language = 'en';
/** `t` or `tHelp` was used: from now on the languages are fixed. */
let used = false;

/**
 * Sets the page's languages, once and before any text is taken: screens write their texts when
 * they are built. A text taken while a module loads would keep the wrong language: refused.
 */
export function setLanguage(next: Language, nextHelp: Language = next): void {
  if (used) throw new Error('setLanguage after a text was used');
  ui = next;
  help = nextHelp;
}

/** The language of the page's interface (English in Node, unless a test sets it). */
export function currentLanguage(): Language {
  return ui;
}

/** For tests only (`src/testing/language.ts`): switches although texts were used. */
export function forceLanguage(next: Language, nextHelp: Language = next): void {
  ui = next;
  help = nextHelp;
}

/** For the guard's own test: as on a fresh page. */
export function resetLanguage(): void {
  ui = 'en';
  help = 'en';
  used = false;
}

function show<A extends readonly unknown[]>(
  text: Text | UiFn<A> | HelpFn<A>,
  language: Language,
  args: A,
): Shown {
  used = true;
  const own = text[language];
  return (typeof own === 'function' ? own(...args) : own) as Shown;
}

/** A text of the interface, in the interface's language. */
export function t(text: UiText): Shown;
export function t<A extends readonly unknown[]>(text: UiFn<A>, ...args: A): Shown;
export function t<A extends readonly unknown[]>(text: UiText | UiFn<A>, ...args: A): Shown {
  return show(text, ui, args);
}

/** A text of signs and help, in their language. */
export function tHelp(text: HelpText): Shown;
export function tHelp<A extends readonly unknown[]>(text: HelpFn<A>, ...args: A): Shown;
export function tHelp<A extends readonly unknown[]>(text: HelpText | HelpFn<A>, ...args: A): Shown {
  return show(text, help, args);
}

/** A sign's lines, in the language of signs and help. */
export function tLines(lines: HelpLines): readonly Shown[] {
  used = true;
  return lines[help] as readonly Shown[];
}

/** A text in English, whatever the page's language: developer tools, reports, a saved name. */
export function english(text: Text): string {
  return text.en;
}

/** Numbers, signs, and names: a player's, a world's, a creature's. */
export function raw(value: string | number): Shown {
  return String(value) as Shown;
}

/** An English text on purpose: the developer tools (`enOnly.test.ts` lists the files). */
export function enOnly(text: string): Shown {
  return text as Shown;
}

/** An English table text on purpose, of either group: the test stories and Story 1. */
export function enOnlyText(text: string): UiText & HelpText {
  return { en: text, de: text, enOnly: true };
}

/** The same for a sign's lines. */
export function enOnlyLines(lines: readonly string[]): HelpLines {
  return { en: lines, de: lines, enOnly: true };
}

/** A number the German way: "4,5". */
export function comma(value: string | number): string {
  return String(value).replace('.', ',');
}
