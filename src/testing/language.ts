// Runs a test's code in German and goes back to English, whatever happens.
import { forceLanguage } from '../text/text';

export function inGerman<T>(run: () => T): T {
  forceLanguage('de');
  try {
    return run();
  } finally {
    forceLanguage('en');
  }
}
