// The gate report's verdict: green only when every planned test ran and passed.
import { describe, expect, it } from 'vitest';
import { gateOutcome, gateSummary } from './gateReport.mjs';

const PLAN = { shards: [{ testNames: ['e2e/a.spec.ts › one', 'e2e/a.spec.ts › two'] }] };

function merged(...tests: [string, string, string[]][]) {
  return {
    suites: [
      {
        file: 'a.spec.ts',
        specs: tests.map(([title, status, outcomes]) => ({
          title,
          file: 'a.spec.ts',
          tags: [],
          tests: [
            {
              projectName: 'game',
              status,
              timeout: 120_000,
              annotations: [],
              results: outcomes.map((o) => ({ duration: 2_000, status: o })),
            },
          ],
        })),
      },
    ],
  };
}

describe('gateOutcome', () => {
  it('is green when every planned test passed', () => {
    const outcome = gateOutcome(
      PLAN,
      merged(['one', 'expected', ['passed']], ['two', 'expected', ['passed']]),
    );
    expect(outcome.failing).toEqual([]);
    expect(gateSummary(outcome, 2)).toContain('2 of 2 planned test(s) passed');
  });

  it('names a timeout and a test that did not run', () => {
    const outcome = gateOutcome(PLAN, merged(['one', 'unexpected', ['timedOut']]));
    expect(outcome.failing.map((row) => [row.test, row.kind])).toEqual([
      ['e2e/a.spec.ts › one', 'timed out'],
      ['e2e/a.spec.ts › two', 'did not run'],
    ]);
    expect(gateSummary(outcome, 2)).toContain('| e2e/a.spec.ts › two | did not run | 0 |');
  });

  it('names every planned test when no report exists', () => {
    const outcome = gateOutcome(PLAN, null);
    expect(outcome.noReport).toEqual([{ shard: 1, specs: ['e2e/a.spec.ts'] }]);
  });
});
