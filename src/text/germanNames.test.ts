// German 1: no German text of the game holds an English name that `docs/german-style.md` translates.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '..', '..');

/**
 * What may stand in no German text: the English names, also in the plural. A name joins this list
 * and the guide's table together.
 */
const TRANSLATED = [
  // Creatures.
  ...['Tufthop', 'Bramblebuck', 'Snarlstump', 'Cragkeeper', 'Murkling'],
  // Story 3.
  ...['Writer', 'Brow', 'Old Works', 'Works', 'Waygate', 'Count Yard', 'Lever House', 'Stone Seat'],
  ...[
    'Old Cut',
    'Lamp Walk',
    'Tor Gate',
    'Undercroft',
    'Delve',
    'Hall',
    'Quiet Hall',
    'Thorn Heart',
  ],
  ...[
    'Eight Stones',
    'Old Oak',
    'Gate Court',
    'Dusk Door',
    'Bar Room',
    'Long Gallery',
    'Second Hand',
  ],
  // Story 2.
  ...['Light', 'Meadow Light', 'Ridge Light', 'Far Light', 'Thorn Grove', 'Cleft', 'Warden'],
  ...['Road Council'],
];
const ENGLISH_NAME = new RegExp(`(?<!\\p{L})(${TRANSLATED.join('|')})s?(?!\\p{L})`, 'u');

interface German {
  readonly at: string;
  readonly text: string;
}

/** Every string of a `de:` in a source file: plain, in lines, or the parts of a sentence that is built. */
function germanOf(file: string, source: string): German[] {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const out: German[] = [];
  const collect = (node: ts.Node): void => {
    if (
      ts.isStringLiteralLike(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddleOrTemplateTail(node)
    ) {
      const line = tree.getLineAndCharacterOfPosition(node.getStart()).line + 1;
      out.push({ at: `${file}:${line}`, text: node.text });
    }
    ts.forEachChild(node, collect);
  };
  const visit = (node: ts.Node): void => {
    if (ts.isPropertyAssignment(node) && node.name.getText() === 'de') collect(node.initializer);
    else ts.forEachChild(node, visit);
  };
  visit(tree);
  return out;
}

const GERMAN = readdirSync(join(ROOT, 'src'), { recursive: true, encoding: 'utf8' })
  .map((file) => `src/${file.replaceAll('\\', '/')}`)
  .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
  .flatMap((file) => germanOf(file, readFileSync(join(ROOT, file), 'utf8')));

/** Where names stand; an area the scan no longer reads would go unnoticed otherwise. */
const AREAS = [
  'src/items/items.ts',
  'src/progress/tables.ts',
  'src/creatures/species.ts',
  'src/radar/layers/',
  'src/story/story2/',
  'src/story/story3/',
];

const named = (texts: readonly German[]): string[] =>
  texts.filter(({ text }) => ENGLISH_NAME.test(text)).map(({ at, text }) => `${at}: ${text}`);

describe('names in German texts (German 1)', () => {
  it('AC1: no German text of the game holds a name that is translated', () => {
    // The whole game: a scan that finds little has lost its way.
    expect(GERMAN.length).toBeGreaterThan(900);
    for (const area of AREAS) {
      expect(
        GERMAN.some(({ at }) => at.startsWith(area)),
        area,
      ).toBe(true);
    }
    expect(named(GERMAN)).toEqual([]);
  });

  it('Karn Tor is a mountain, never "der Tor"', () => {
    const article = /(?<!\p{L})([Dd]e[rmns]|[Dd]as|[Vv]om|[Zz]um|[Ii]m|[Aa]m) Karn Tor/u;
    expect(GERMAN.filter(({ text }) => article.test(text))).toEqual([]);
  });

  it('finds them in a text, in lines, in a plural and in a built sentence, and nowhere else', () => {
    const read = (source: string): number => named(germanOf('a.ts', source)).length;
    expect(read("const a = { en: 'x', de: 'Der Brow ist kahl.' };")).toBe(1);
    expect(read("const a = { en: ['x'], de: ['Zwei', 'Snarlstumps hier.'] };")).toBe(1);
    expect(read('const a = { de: (n) => `${n} Works` };')).toBe(1);
    expect(read("const a = { en: 'The Brow', de: 'Die Kuppe im Halligalli' };")).toBe(0);
  });

  it("every translated name stands in the guide's table", () => {
    const guide = readFileSync(join(ROOT, 'docs', 'german-style.md'), 'utf8');
    for (const name of TRANSLATED) expect(guide, name).toContain(name);
  });
});
