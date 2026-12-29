// Story 3, second half, B0: the turned screws (every value can be turned) and the number words (which sentence says which value).
import { describe, expect, it } from 'vitest';
import { checkStory } from '../../check';
import { storyTexts } from '../../texts';
import { fullStory } from './full';
import { HALF2, type Half2Values } from './values';

/** AC0.3: for every value one other setting that a finding could ask for. */
const TURNED: Half2Values = {
  sleepPart: 1 / 3,
  delve: { gapWide: 4, gapDeep: 3 },
  gallery: { row: { runs: 2, steps: 7 } },
  packs: { gallery: 4, oreHall: 3, hallRow: 4, hallDoor: 3 },
  court: { count: 4, tier: 1, wallHeight: 3 },
  stores: 4,
  road: { opens: { flag: 'road.delve' }, stops: ['shore', 'delve'] },
  hall: {
    half1: { middle: { runs: 2, steps: 8 }, aisle: { runs: 3, steps: 5 }, lit: true },
    half2: { middle: { runs: 2, steps: 8 }, aisle: { runs: 3, steps: 5 } },
    oneFlame: false,
  },
  door: { lastCup: 10 },
  darkAfterOpen: ['brow'],
};

interface NumberWord {
  /** The value's name in `HALF2`. */
  readonly value: string;
  /** The sentence, as `storyTexts` names it. */
  readonly where: string;
  /** How each language says a setting; a setting without words needs new ones here. */
  readonly says: (setting: unknown) => { readonly en: string; readonly de: string } | undefined;
}

/** Each sentence that says one of the values. A new sentence with a number of `HALF2` gets its line here. */
const NUMBER_WORDS: readonly NumberWord[] = [
  {
    value: 'sleepPart',
    where: 'rules sleep part',
    says: (part) =>
      part === 1 / 2
        ? { en: 'half your health', de: 'die halbe Gesundheit' }
        : part === 1 / 3
          ? { en: 'a third of your health', de: 'ein Drittel deiner Gesundheit' }
          : undefined,
  },
  {
    value: 'gallery.row.runs',
    where: 'sign gallery-stone text 0',
    says: (runs) =>
      runs === 3
        ? { en: 'Three cups', de: 'drei Schalen' }
        : runs === 2
          ? { en: 'Two cups', de: 'zwei Schalen' }
          : undefined,
  },
  // Made from the value (`storesWords`), so they follow it.
  ...['task 1901 about', 'task 1901 hint 3'].map((where): NumberWord => ({
    value: 'stores',
    where,
    says: (stores) =>
      stores === 6
        ? { en: 'six pieces', de: 'sechs Stück' }
        : stores === 4
          ? { en: 'four pieces', de: 'vier Stück' }
          : undefined,
  })),
  // Made from the value too (`voicesTor.ts`).
  ...(
    [
      [
        'sign court-stone text 0',
        { en: 'Three old ones', de: 'Drei Alte' },
        { en: 'Four old ones', de: 'Vier Alte' },
      ],
      [
        'sign court-slate text 1',
        { en: 'Six feet', de: 'Sechs Füße' },
        { en: 'Eight feet', de: 'Acht Füße' },
      ],
      [
        'task 2001 hint 2',
        { en: 'all three', de: 'Alle drei' },
        { en: 'all four', de: 'Alle vier' },
      ],
    ] as const
  ).map(([where, three, four]): NumberWord => ({
    value: 'court.count',
    where,
    says: (count) => (count === 3 ? three : count === 4 ? four : undefined),
  })),
  // The rule is told where it holds.
  {
    value: 'hall.oneFlame',
    where: 'sign rest-stone text 0',
    says: (one) =>
      one === true
        ? { en: 'one cup burns at a time', de: 'immer nur eine Lampenschale' }
        : { en: 'rested here', de: 'gerastet' },
  },
];

/** A row of the Hall is one setting: its length must fit the row beside it. */
const isHallRow = (path: string, value: object): boolean =>
  path.startsWith('hall.') && 'runs' in value;

/** The single values of a table, by their path: "sleepPart", "hall.half1.middle". */
function settings(table: object, path = ''): Map<string, unknown> {
  const out = new Map<string, unknown>();
  for (const [key, value] of Object.entries(table) as [string, unknown][]) {
    const table = typeof value === 'object' && value !== null && !Array.isArray(value);
    if (table && !isHallRow(path, value))
      for (const [inner, v] of settings(value, `${path}${key}.`)) out.set(inner, v);
    else out.set(`${path}${key}`, value);
  }
  return out;
}

/** The table with one single value from the turned one. */
function withTurned<T extends object>(table: T, from: T, path: string): T {
  const [key, ...rest] = path.split('.') as [keyof T & string, ...string[]];
  const [mine, other] = [table[key], from[key]];
  const next =
    rest.length > 0 ? withTurned(mine as object, other as object, rest.join('.')) : other;
  return { ...table, [key]: next };
}

/** The sentences of a story that do not say the values it was made with. */
function wrongSentences(values: Half2Values): string[] {
  const texts = storyTexts(fullStory(values));
  const set = settings(values);
  return NUMBER_WORDS.flatMap(({ value, where, says }) => {
    const text = texts.find((t) => t.where === where)?.text;
    const words = says(set.get(value));
    return (['en', 'de'] as const)
      .filter((l) => !text || !words || !text[l].includes(words[l]))
      .map((l) => `${value}: ${where} (${l}): ${text?.[l] ?? 'no such text'}`);
  });
}

describe('the values of the second half', () => {
  const names = [...settings(HALF2).keys()];

  it('AC0.3: each has another setting here', () => {
    const turned = settings(TURNED);
    expect([...turned.keys()].sort()).toEqual([...names].sort());
    for (const name of names) expect(turned.get(name), name).not.toEqual(settings(HALF2).get(name));
  });

  it.each(names)('AC0.3: the check accepts the story with "%s" turned', (name) => {
    const values = withTurned(HALF2, TURNED, name);
    const story = fullStory(values);
    expect(checkStory(story)).toEqual({ ok: true, errors: [], warnings: [] });
  });

  it('the sleep of the story is the value', () => {
    expect(fullStory().rules?.sleep?.part).toBe(HALF2.sleepPart);
    expect(fullStory(TURNED).rules?.sleep?.part).toBe(TURNED.sleepPart);
  });

  it('the number words: every sentence says the value the story is made with', () => {
    expect(wrongSentences(HALF2)).toEqual([]);
  });

  it('a value turned alone names the sentences to write anew, in both languages', () => {
    expect(wrongSentences(TURNED)).toEqual([
      'sleepPart: rules sleep part (en): Sleep gives half your health back. A finished home gives all.',
      'sleepPart: rules sleep part (de): Gut geschlafen. Schlaf bringt die halbe Gesundheit zurück, in einem fertigen Zuhause die ganze.',
      'gallery.row.runs: sign gallery-stone text 0 (en): Fire stands only in the cups from here. Fire in the hand shows them to you and does not stop them. Three cups in the floor. I lit them once. M.',
      'gallery.row.runs: sign gallery-stone text 0 (de): Ab hier hält sich Feuer nur in den Lampenschalen. In der Hand zeigt es sie dir, aber aufhalten wird es sie nicht. Es sind drei Schalen, im Boden eingelassen. Einmal habe ich sie angezündet. M.',
    ]);
  });
});
