// Which language a page has: the address, the stored choice, English. Pure.
import { type Language, LANGUAGES } from './text';

/** A language id from storage or the address; anything else is null. */
export function languageOf(value: unknown): Language | null {
  return LANGUAGES.find((l) => l === value) ?? null;
}

export interface LanguageChoice {
  readonly language: Language;
  /** The settings show the row "Language / Sprache". */
  readonly offered: boolean;
}

/**
 * Until part 1c German is hidden: without `lang` in the address a page is English and has no
 * row. `lang=de|en` decides and is never stored; any other `lang=` leaves it to the stored
 * choice, except on test pages, which are English unless they name a language.
 */
export function chooseLanguage(search: string, stored: Language | null): LanguageChoice {
  const query = new URLSearchParams(search);
  const param = query.get('lang');
  if (param === null) return { language: 'en', offered: false };
  const kept = query.get('test') === '1' ? null : stored;
  return { language: languageOf(param) ?? kept ?? 'en', offered: true };
}

/** The address of the same page in another language (the row was used: the page reloads). */
export function withLanguage(href: string, language: Language): string {
  const url = new URL(href);
  url.searchParams.set('lang', language);
  return url.href;
}
