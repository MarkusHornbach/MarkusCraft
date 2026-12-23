// Which language a page has: the address, the stored choice, the device's language. Pure.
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
 * The address of the same page after a choice in the settings: the stored choice decides, so
 * only an address that names a language itself has to name the new one.
 */
export function withLanguage(href: string, language: Language): string {
  const url = new URL(href);
  if (!url.searchParams.has('lang')) return href;
  url.searchParams.set('lang', language);
  return url.href;
}
