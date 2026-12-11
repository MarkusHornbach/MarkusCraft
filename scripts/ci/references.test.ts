// Tests of the unused-reference check and the flaky list (Test 1a, AC1.5, AC1.8).
import { describe, expect, it } from 'vitest';
import { flakySummary, flakyTests } from './flaky.mjs';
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

describe('flaky', () => {
  const report = {
    suites: [
      {
        file: 'mpMenus.spec.ts',
        specs: [
          {
            title: 'steady',
            file: 'mpMenus.spec.ts',
            tests: [{ projectName: 'multiplayer', status: 'expected', results: [] }],
          },
          {
            title: 'shaky',
            file: 'mpMenus.spec.ts',
            tests: [{ projectName: 'multiplayer', status: 'flaky', results: [] }],
          },
        ],
      },
    ],
  };

  it('lists only tests that passed on a retry', () => {
    expect(flakyTests(report, '12')).toEqual([
      { test: 'e2e/mpMenus.spec.ts › shaky', project: 'multiplayer', run: '12' },
    ]);
  });

  it('writes a summary, also for none', () => {
    expect(flakySummary([])).toContain('None');
    expect(flakySummary(flakyTests(report, '12'))).toContain(
      '[multiplayer] e2e/mpMenus.spec.ts › shaky',
    );
  });
});
