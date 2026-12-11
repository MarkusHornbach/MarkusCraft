// Tests of the flake history on recorded log text and run records (Test 1a, AC1.1).
import { describe, expect, it } from 'vitest';
import {
  classify,
  failedTests,
  failuresPerTest,
  rerunFirstAttempts,
  report,
} from './flakeHistory.mjs';

const LOG = [
  '2026-12-06T00:06:02Z   ✘  18 [multiplayer] › e2e/mpPlayers.spec.ts:164:1 › Phase 6 AC6.2, AC6.3: figure (12.2s)',
  '2026-12-06T00:06:30Z   ✓  19 [multiplayer] › e2e/mpRooms.spec.ts:10:1 › fine (3.0s)',
  '2026-12-06T00:06:40Z   ✘  20 [multiplayer] › e2e/mpPlayers.spec.ts:164:1 › Phase 6 AC6.2, AC6.3: figure (retry #1) (11.0s)',
  '2026-12-06T00:07:12Z   1) [multiplayer] › e2e/mpPlayers.spec.ts:164:1 › Phase 6 AC6.2, AC6.3: figure',
  '2026-12-06T00:07:13Z  FAIL  src/radar/scanCost.solo.test.ts > wide scan > stays cheap',
].join('\n');

describe('failedTests', () => {
  it('keeps a number in parentheses that belongs to the title', () => {
    const line =
      '  ✘  3 [game] › e2e/a.spec.ts:1:1 › AC4.1: readable at every zoom (1280 × 720) (4.4s)';
    expect(failedTests(line)).toEqual([
      'e2e/a.spec.ts › AC4.1: readable at every zoom (1280 × 720)',
    ]);
  });

  it('names each failed test once, browser and unit', () => {
    expect(failedTests(LOG)).toEqual([
      'e2e/mpPlayers.spec.ts › Phase 6 AC6.2, AC6.3: figure',
      'src/radar/scanCost.solo.test.ts › wide scan › stays cheap',
    ]);
  });
});

describe('classify', () => {
  it('follows the plan table', () => {
    expect(classify('e2e/mpHarden.spec.ts › Phase 6 AC14.3 soak')).toBe('A');
    expect(classify('e2e/mpHealth.spec.ts › Phase 9 AC9.8 hearts')).toBe('B');
    expect(classify('e2e/mpPlayers.spec.ts › Phase 6 AC6.2 colour')).toBe('C');
    expect(classify('src/radar/scanCost.solo.test.ts › wide')).toBe('perf');
    expect(classify('e2e/padSoak.spec.ts › AC4.1')).toBe('D');
  });
});

/** @param {number} number */
const run = (
  number: number,
  attempt: number,
  conclusion: string,
  tests: string[] = [],
  branch = 'main',
) => ({ id: number * 10 + attempt, number, attempt, branch, conclusion, tests });

describe('history', () => {
  const runs = [
    run(1, 1, 'failure', ['e2e/mpMenus.spec.ts › Phase 6 AC7.4 x']),
    run(2, 1, 'failure', ['e2e/mpMenus.spec.ts › Phase 6 AC7.4 x'], 'feature'),
    run(2, 2, 'success', [], 'feature'),
    run(3, 1, 'success'),
  ];

  it('counts failures per test and on main', () => {
    expect(failuresPerTest(runs)).toEqual([
      { test: 'e2e/mpMenus.spec.ts › Phase 6 AC7.4 x', cls: 'A', failures: 2, onMain: 1 },
    ]);
  });

  it('finds runs that were green only after a re-run', () => {
    expect(rerunFirstAttempts(runs)).toEqual([
      { number: 2, branch: 'feature', tests: ['e2e/mpMenus.spec.ts › Phase 6 AC7.4 x'] },
    ]);
  });

  it('writes a report with the main failure share', () => {
    const text = report(runs);
    expect(text).toContain('failed 1');
    expect(text).toContain('| A | e2e/mpMenus.spec.ts');
    expect(text).toContain('Green only after a re-run (1)');
  });
});
