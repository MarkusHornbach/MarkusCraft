import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { inGerman } from '../testing/language';
import { chooseLanguage, languageOf, withLanguage } from './choice';
import {
  type Shown,
  type Text,
  type TextFn,
  comma,
  currentLanguage,
  enOnly,
  english,
  raw,
  resetLanguage,
  setLanguage,
  t,
  tableText,
} from './text';

const CLOSE: Text = { en: 'Close', de: 'Schließen' };
const BLOCKS: TextFn<[n: number]> = {
  en: (n) => (n === 1 ? '1 block' : `${n} blocks`),
  de: (n) => (n === 1 ? '1 Block' : `${n} Blöcke`),
};

describe('texts in two languages (Language 1b)', () => {
  beforeEach(resetLanguage);
  afterEach(resetLanguage);

  it('AC2.1 a text without German does not compile', () => {
    // @ts-expect-error a language is missing
    const half: Text = { en: 'Close' };
    // @ts-expect-error a plain string is no shown text
    const plain: Shown = 'Close';
    expect([half.de, plain]).toEqual([undefined, 'Close']);
  });

  it('AC2.2 the language cannot change once a text was used', () => {
    setLanguage('de');
    expect(t(CLOSE)).toBe('Schließen');
    expect(() => setLanguage('en')).toThrow('after a text was used');
    expect(currentLanguage()).toBe('de');
  });

  it('is English until it is set; each language builds its own plural', () => {
    expect([t(CLOSE), t(BLOCKS, 1), t(BLOCKS, 2)]).toEqual(['Close', '1 block', '2 blocks']);
    expect(inGerman(() => [t(CLOSE), t(BLOCKS, 1), t(BLOCKS, 2)])).toEqual([
      'Schließen',
      '1 Block',
      '2 Blöcke',
    ]);
    expect(t(CLOSE)).toBe('Close');
  });

  it('names, numbers and English-only texts are the same in both', () => {
    const all = () => [raw(4.5), raw('Anna'), enOnly('Test lab'), tableText('Fernhold')];
    expect(inGerman(all)).toEqual(all());
    expect(inGerman(() => [tableText(CLOSE), english(CLOSE), comma(4.5)])).toEqual([
      'Schließen',
      'Close',
      '4,5',
    ]);
  });
});

describe('the language of a page (Language 1b)', () => {
  it('AC2.4 is English without `lang`, whatever is stored, and has no row', () => {
    expect(chooseLanguage('?seed=3', 'de')).toEqual({ language: 'en', offered: false });
  });

  it('`lang` wins over the stored choice; an empty one leaves it to that', () => {
    expect(chooseLanguage('?lang=de', 'en')).toEqual({ language: 'de', offered: true });
    expect(chooseLanguage('?lang=en', 'de')).toEqual({ language: 'en', offered: true });
    expect(chooseLanguage('?lang=', 'de')).toEqual({ language: 'de', offered: true });
    expect(chooseLanguage('?lang=fr', null)).toEqual({ language: 'en', offered: true });
  });

  it('test pages are English unless they name a language', () => {
    expect(chooseLanguage('?test=1&lang=', 'de').language).toBe('en');
    expect(chooseLanguage('?test=1&lang=de', null).language).toBe('de');
  });

  it('knows only its own languages and keeps the rest of the address', () => {
    expect([languageOf('de'), languageOf('fr'), languageOf(1)]).toEqual(['de', null, null]);
    expect(withLanguage('http://x/a/?lang=en&seed=3', 'de')).toBe('http://x/a/?lang=de&seed=3');
  });
});
