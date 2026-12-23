import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { inGerman, inLanguages } from '../testing/language';
import { chooseHelp, chooseLanguage, languageOf, withLanguage } from './choice';
import {
  type Shown,
  type HelpFn,
  type HelpText,
  type HelpLines,
  type UiFn,
  type UiText,
  comma,
  currentLanguage,
  enOnly,
  english,
  raw,
  resetLanguage,
  setLanguage,
  enOnlyText,
  t,
  tHelp,
  tLines,
} from './text';

const CLOSE: UiText = { en: 'Close', de: 'Schließen' };
const BLOCKS: UiFn<[n: number]> = {
  en: (n) => (n === 1 ? '1 block' : `${n} blocks`),
  de: (n) => (n === 1 ? '1 Block' : `${n} Blöcke`),
};

describe('texts in two languages (Language 1b)', () => {
  beforeEach(resetLanguage);
  afterEach(resetLanguage);

  it('AC2.1 a text without German does not compile', () => {
    // @ts-expect-error a language is missing
    const half: UiText = { en: 'Close' };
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
    const all = () => [raw(4.5), raw('Anna'), enOnly('Test lab'), t(enOnlyText('Fernhold'))];
    expect(inGerman(all)).toEqual(all());
    expect(inGerman(() => [t(CLOSE), english(CLOSE), comma(4.5)])).toEqual([
      'Schließen',
      'Close',
      '4,5',
    ]);
    const lines: HelpLines = { en: ['One', 'line'], de: ['Eine'] };
    expect([tLines(lines), inGerman(() => tLines(lines))]).toEqual([['One', 'line'], ['Eine']]);
  });
});

describe('the language of a page (Language 1c)', () => {
  it("AC6.1: a first start takes the device's first language, German of any country", () => {
    const first = (...device: string[]) => chooseLanguage('?seed=3', null, device);
    expect([first('de-DE', 'en'), first('de-AT'), first('de'), first('DE-ch')]).toEqual([
      ...['de', 'de', 'de', 'de'],
    ]);
    expect([first('fr-FR', 'de'), first('en-GB', 'de'), first('den'), first()]).toEqual([
      ...['en', 'en', 'en', 'en'],
    ]);
  });

  it('AC6.1: a stored choice wins over the device, `lang` over both', () => {
    expect(chooseLanguage('', 'en', ['de-DE'])).toBe('en');
    expect(chooseLanguage('', 'de', ['fr-FR'])).toBe('de');
    expect(chooseLanguage('?lang=de', 'en', ['en'])).toBe('de');
    expect(chooseLanguage('?lang=en', 'de', ['de'])).toBe('en');
    expect(chooseLanguage('?lang=', 'de', ['en'])).toBe('de');
    expect(chooseLanguage('?lang=fr', null, ['de'])).toBe('de');
  });

  it('AC6.1: test pages are English unless they name a language', () => {
    expect(chooseLanguage('?test=1', 'de', ['de'])).toBe('en');
    expect(chooseLanguage('?test=1&lang=', 'de', ['de'])).toBe('en');
    expect(chooseLanguage('?test=1&lang=de', null, ['en'])).toBe('de');
  });

  it('knows only its own languages and keeps the rest of the address', () => {
    expect([languageOf('de'), languageOf('fr'), languageOf(1)]).toEqual(['de', null, null]);
    expect(withLanguage('http://x/a/?lang=en&seed=3', { language: 'de' })).toBe(
      'http://x/a/?lang=de&seed=3',
    );
    // Without `lang` the stored choice decides alone.
    expect(withLanguage('http://x/a/?seed=3', { language: 'de' })).toBe('http://x/a/?seed=3');
  });
});

describe('signs and help in their own language (Language 1d)', () => {
  const LOG: HelpText = { en: 'Log', de: 'Stamm' };
  const LOCKED: HelpFn<[by: string]> = {
    en: (by) => `Locked: ${by}`,
    de: (by) => `Gesperrt: ${by}`,
  };
  const MAKE: UiFn<[item: string]> = { en: (i) => `Craft ${i}`, de: (i) => `${i} herstellen` };
  beforeEach(resetLanguage);
  afterEach(resetLanguage);

  it('AC7.1: a text shown by the other group does not compile', () => {
    // @ts-expect-error a text of signs and help is not the interface's
    expect(t(LOG)).toBe('Log');
    // @ts-expect-error a text of the interface is not of signs and help
    expect(tHelp(CLOSE)).toBe('Close');
    // @ts-expect-error the same for texts with numbers
    expect(t(LOCKED, 'x')).toBe('Locked: x');
    // @ts-expect-error the same for texts with numbers
    expect(tHelp(BLOCKS, 2)).toBe('2 blocks');
    // @ts-expect-error a table of one group does not take a text of the other
    const table: HelpText[] = [CLOSE];
    expect(table).toHaveLength(1);
  });

  it('all four combinations', () => {
    const shown = () => [
      t(CLOSE),
      tHelp(LOG),
      t(MAKE, tHelp(LOG)),
      tLines({ en: ['a'], de: ['b'] }),
    ];
    expect(inLanguages('en', 'en', shown)).toEqual(['Close', 'Log', 'Craft Log', ['a']]);
    expect(inLanguages('en', 'de', shown)).toEqual(['Close', 'Stamm', 'Craft Stamm', ['b']]);
    expect(inLanguages('de', 'en', shown)).toEqual(['Schließen', 'Log', 'Log herstellen', ['a']]);
    expect(inLanguages('de', 'de', shown)).toEqual([
      ...['Schließen', 'Stamm', 'Stamm herstellen', ['b']],
    ]);
  });

  it('is the same as the language unless it is set; neither changes after a text was used', () => {
    setLanguage('de');
    expect([t(CLOSE), tHelp(LOG)]).toEqual(['Schließen', 'Stamm']);
    resetLanguage();
    setLanguage('en', 'de');
    expect([tHelp(LOG), t(CLOSE), currentLanguage()]).toEqual(['Stamm', 'Close', 'en']);
    expect(() => setLanguage('en', 'en')).toThrow('after a text was used');
  });

  it('AC7.3: `help` in the address wins over the stored choice; none is "Same as language"', () => {
    expect(chooseHelp('?lang=en', null)).toBeNull();
    expect(chooseHelp('?lang=en', 'de')).toBe('de');
    expect(chooseHelp('?help=en', 'de')).toBe('en');
    expect(chooseHelp('?help=fr', 'de')).toBe('de');
    // A test page has one language unless its address names two.
    expect(chooseHelp('?test=1', 'de')).toBeNull();
    expect(chooseHelp('?test=1&help=de', null)).toBe('de');
  });

  it('a choice changes only what the address names itself', () => {
    const href = 'http://x/a/?lang=en&help=de';
    expect(withLanguage(href, { helpLanguage: 'en' })).toBe('http://x/a/?lang=en&help=en');
    expect(withLanguage(href, { helpLanguage: null })).toBe('http://x/a/?lang=en');
    expect(withLanguage(href, { language: 'de' })).toBe('http://x/a/?lang=de&help=de');
    expect(withLanguage('http://x/a/?lang=en', { helpLanguage: 'de' })).toBe('http://x/a/?lang=en');
  });
});
