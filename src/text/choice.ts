// Which languages a page has: the address, the stored choices, the device's language. Pure.
import { type Language, LANGUAGES } from './text';

/** A language id from storage or the address; anything else is null. */
export function languageOf(value: unknown): Language | null {
  return LANGUAGES.find((l) => l === value) ?? null;
}

/** The language a device asks for first: German from Germany, Austria or anywhere, else English. */
function ofDevice(languages: readonly string[]): Language {
  return /^de(-|$)/i.test(languages[0] ?? '') ? 'de' : 'en';
}

/**
 * The language of a page: `lang=de|en` in the address decides and is never stored; then the
 * stored choice; then the device's first language (`navigator.languages`). Test pages are
 * English unless they name a language, whatever the machine they run on.
 */
export function chooseLanguage(
  search: string,
  stored: Language | null,
  device: readonly string[],
): Language {
  const query = new URLSearchParams(search);
  const named = languageOf(query.get('lang'));
  if (named) return named;
  if (query.get('test') === '1') return 'en';
  return stored ?? ofDevice(device);
}

/**
 * The choice for signs and help (Language 1d); null is "Same as language". `help=de|en` in the
 * address decides and is never stored; then the stored choice. A test page knows only the
 * address, so it has one language unless it names two.
 */
export function chooseHelp(search: string, stored: Language | null): Language | null {
  const query = new URLSearchParams(search);
  return languageOf(query.get('help')) ?? (query.get('test') === '1' ? null : stored);
}

/** The two choices of the settings; `helpLanguage` null: "Same as language". */
export interface LanguageChoice {
  readonly language?: Language;
  readonly helpLanguage?: Language | null;
}

/**
 * The address of the same page after a choice in the settings: the stored choice decides, so
 * only an address that names a language itself has to name the new one ("Same as language":
 * none).
 */
export function withLanguage(href: string, choice: LanguageChoice): string {
  const url = new URL(href);
  const { language, helpLanguage } = choice;
  const setsLanguage = language !== undefined && url.searchParams.has('lang');
  const setsHelp = helpLanguage !== undefined && url.searchParams.has('help');
  if (setsLanguage) url.searchParams.set('lang', language);
  if (setsHelp && helpLanguage === null) url.searchParams.delete('help');
  else if (setsHelp && helpLanguage) url.searchParams.set('help', helpLanguage);
  return setsLanguage || setsHelp ? url.href : href;
}
