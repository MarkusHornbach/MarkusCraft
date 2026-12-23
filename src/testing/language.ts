// Runs a test's code in other languages and goes back to English, whatever happens.
import { type Language, forceLanguage } from '../text/text';

export function inGerman<T>(run: () => T): T {
  return inLanguages('de', 'de', run);
}

/** The interface in one language, signs and help in another (Language 1d). */
export function inLanguages<T>(ui: Language, help: Language, run: () => T): T {
  forceLanguage(ui, help);
  try {
    return run();
  } finally {
    forceLanguage('en');
  }
}
