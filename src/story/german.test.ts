// Language 1c: the stories in German: complete, within the limits, by the writing rule, with the same numbers and directions.
import { describe, expect, it } from 'vitest';
import { SIGN_TEXT_MAX, STORY_SAY_MAX, germanMax } from '../game/config';
import { type HelpLines, type HelpText, type Language, enOnlyText } from '../text/text';
import { checkStory } from './check';
import { plainTextIssues } from './plainText';
import { linesOf } from './signs';
import { STORIES, type Story, listedStories } from './story';
import { STORY_2 } from './story2/story2';
import { STORY_3_TRIAL } from './story3/trial';
import { germanProblems, storyTexts } from './texts';

const errorsOf = (story: Story): string[] => checkStory(story).errors;

describe('the German texts of the listed stories (Language 1c)', () => {
  it('AC4.1, AC5.1: every text is there in German, fits its limit and follows the writing rule', () => {
    expect(listedStories().map((s) => [s.id, storyTexts(s).length])).toEqual([
      ['story-2', 240],
      ['story-3', 346],
    ]);
    for (const story of listedStories()) {
      expect(errorsOf(story), story.id).toEqual([]);
      const issues = storyTexts(story).flatMap(({ where, text }) =>
        plainTextIssues(text.de, 'de').map((issue) => `${where}: ${issue}`),
      );
      expect(issues, story.id).toEqual([]);
    }
  });

  it('Story 3 H13: the trial keeps its German, off the list: saved worlds of it go on', () => {
    expect(storyTexts(STORY_3_TRIAL)).toHaveLength(65);
    expect(germanProblems(STORY_3_TRIAL)).toEqual([]);
    const issues = storyTexts(STORY_3_TRIAL).flatMap(({ text }) => plainTextIssues(text.de, 'de'));
    expect(issues).toEqual([]);
  });

  it('AC4.1: Story 1 and the test stories are English on purpose, every text of them', () => {
    const unlisted = STORIES.filter(
      (s) =>
        s.listed !== true &&
        ![
          'kit-dark',
          'kit-home',
          'kit-lock',
          'kit-dusk',
          'kit-road',
          'story-3-trial',
          'story-3-full',
        ].includes(s.id),
    );
    expect(unlisted.map((s) => s.id)).toContain('story-1');
    for (const story of unlisted) {
      const german = storyTexts(story).filter(({ text }) => text.enOnly !== true);
      expect(german, story.id).toEqual([]);
    }
  });

  it('AC4.4: checkStory refuses a listed story whose German is missing, blank or too long', () => {
    const say = (text: HelpText): string[] => {
      const [first, ...rest] = STORY_3_TRIAL.triggers;
      return errorsOf({
        ...STORY_3_TRIAL,
        listed: true,
        triggers: [{ ...first, say: text }, ...rest],
      });
    };
    expect(say({ en: 'It moves.', de: 'Es bewegt sich.' })).toEqual([]);
    const where = `trigger ${STORY_3_TRIAL.triggers[0].id} say: German`;
    expect(say(enOnlyText('It moves.'))).toEqual([`${where} is missing (English only)`]);
    expect(say({ en: 'It moves.' } as HelpText)).toEqual([`${where} is not a text`]);
    expect(say({ en: 'It moves.', de: ' ' })).toEqual([`${where} is blank`]);
    const max = germanMax(STORY_SAY_MAX);
    expect(say({ en: 'It moves.', de: 'x'.repeat(max) })).toEqual([]);
    expect(say({ en: 'It moves.', de: 'x'.repeat(max + 1) })).toEqual([
      `${where} is ${max + 1} characters (at most ${max})`,
    ]);
    // An unlisted story may be English only.
    const { listed: _, ...unlisted } = STORY_3_TRIAL;
    expect(errorsOf({ ...unlisted, blurb: enOnlyText('A trial.') })).toEqual([]);
  });

  it('AC4.4: the same for a sign: its length and its lines', () => {
    const sign = (de: readonly string[]): string => {
      const [first, ...rest] = STORY_3_TRIAL.signs ?? [];
      const lines: HelpLines = { en: ['A.'], de };
      const signs = [{ ...first, texts: [{ lines }] }, ...rest];
      return errorsOf({ ...STORY_3_TRIAL, listed: true, signs }).join('\n');
    };
    expect(sign(['Ein Schild.'])).toBe('');
    expect(sign([])).toContain('is blank');
    expect(sign(['x'.repeat(49)])).toContain('a line longer than 48');
    expect(sign(Array.from({ length: 9 }, () => 'Zeile'))).toContain('more than 8 lines');
    const full = Array.from({ length: 8 }, () => 'x'.repeat(48));
    expect(sign(full)).toContain(`at most ${germanMax(SIGN_TEXT_MAX)}`);
    expect(() => linesOf('Wort '.repeat(100).trim())).toThrow('too long for a sign');
  });

  it('AC4.5: a translation is no new version', () => {
    // 8: rooms (Story 3 H2); 10: lessons and notices (Story 3 H6).
    expect([STORY_2.version, STORY_2.resetBelow, STORY_3_TRIAL.version]).toEqual([2, 2, 10]);
  });
});

/** Number words from two on ("one" is also "a" in German), by language. */
const NUMBERS: Record<Language, string[]> = {
  en: ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'],
  de: ['zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn'],
};
const COMPASS: Record<Language, Record<string, string>> = {
  en: { north: 'N', south: 'S', east: 'E', west: 'W' },
  de: { nord: 'N', nörd: 'N', süd: 'S', ost: 'E', öst: 'E', west: 'W' },
};

/** The numbers a text names, sorted: digits, words, "twice" and "sechsmal". */
function numbersOf(text: string, language: 'en' | 'de'): number[] {
  const words = text.toLowerCase().match(/[\p{L}\d]+/gu) ?? [];
  return words
    .flatMap((word) => {
      if (/^\d+$/.test(word)) return [Number(word)];
      const bare = word === 'twice' ? 'two' : word.replace(/mal$/, '');
      const at = NUMBERS[language].indexOf(bare);
      return at < 0 ? [] : [at + 2];
    })
    .sort((a, b) => a - b);
}

/** The directions a text names, in order: "north-north-east" and "Nordnordosten" are NNE. */
function directionsOf(text: string, language: 'en' | 'de'): string[] {
  const parts = Object.entries(COMPASS[language]);
  return (text.toLowerCase().match(/[\p{L}-]+/gu) ?? []).flatMap((word) => {
    let rest = word;
    let out = '';
    for (;;) {
      const part = parts.find(([name]) => rest.startsWith(name));
      if (!part) break;
      out += part[1];
      rest = rest.slice(part[0].length).replace(/^-/, '');
    }
    return out === '' ? [] : [out];
  });
}

describe("Story 2's numbers and directions (Language 1c)", () => {
  it('reads both languages alike', () => {
    expect(directionsOf('north-north-east of the north wall', 'en')).toEqual(['NNE', 'N']);
    expect(directionsOf('nach Nordnordosten zur Nordwand, südwestlich', 'de')).toEqual([
      ...['NNE', 'N', 'SW'],
    ]);
    expect(numbersOf('Six crafts make 24, twice', 'en')).toEqual([2, 6, 24]);
    expect(numbersOf('Sechsmal gibt 24, zweimal', 'de')).toEqual([2, 6, 24]);
  });

  it('AC5.1: every text names the same numbers and the same directions in both languages', () => {
    let named = 0;
    for (const { where, text } of storyTexts(STORY_2)) {
      const numbers = numbersOf(text.en, 'en');
      const directions = directionsOf(text.en, 'en').sort();
      expect(numbersOf(text.de, 'de'), where).toEqual(numbers);
      expect(directionsOf(text.de, 'de').sort(), where).toEqual(directions);
      if (numbers.length + directions.length > 0) named++;
    }
    expect(named).toBeGreaterThan(60);
  });
});
