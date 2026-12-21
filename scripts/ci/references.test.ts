// Tests of the unused-reference check (Test 1a, AC1.5).
import { describe, expect, it } from 'vitest';
import { specsThatRan, templatePatterns, unusedReferences } from './references.mjs';

const SOURCES = {
  'a.spec.ts': "await expect(page).toHaveScreenshot('tab.png');",
  'b.spec.ts': 'await expect(page).toHaveScreenshot(`gen-${terrain}-${trees}.png`);',
  'helper.ts': "const name = 'only-in-helper.png';",
};

describe('unusedReferences', () => {
  it('finds a reference no spec names, literal or by template', () => {
    const refs = ['tab.png', 'gen-flat-many.png', 'stray.png', 'only-in-helper.png'];
    expect(unusedReferences(refs, SOURCES)).toEqual(['stray.png', 'only-in-helper.png']);
  });

  it('with a merged run, finds a reference whose specs ran no test', () => {
    const refs = ['tab.png', 'gen-flat-many.png'];
    expect(unusedReferences(refs, SOURCES, new Set(['a.spec.ts']))).toEqual(['gen-flat-many.png']);
  });

  it('builds a pattern from a template', () => {
    const [re] = templatePatterns(SOURCES['b.spec.ts']);
    expect(re.test('gen-flat-many.png')).toBe(true);
    expect(re.test('other.png')).toBe(false);
  });

  it('reads the specs that ran from the merged JSON', () => {
    const report = {
      suites: [
        { file: 'a.spec.ts', specs: [{ file: 'a.spec.ts', tests: [{ status: 'expected' }] }] },
        { file: 'b.spec.ts', specs: [{ file: 'b.spec.ts', tests: [{ status: 'skipped' }] }] },
      ],
    };
    expect([...specsThatRan(report)]).toEqual(['a.spec.ts']);
  });
});
