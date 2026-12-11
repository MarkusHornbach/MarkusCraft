// Tests of the nightly's logic on recorded data (Test 1a, AC1.6; plan section 9).
import { describe, expect, it } from 'vitest';
import {
  decideRun,
  flakyCandidates,
  huntPlan,
  isSpecFile,
  issueBody,
  newRows,
  parseDate,
  parsePerfTrend,
  perfTrend,
  PERF_KEEP,
  parseRuns,
  parseSha,
  passRates,
  tally,
  tierResult,
} from './nightly.mjs';
import { titlePattern } from './quarantine.mjs';

type Report = Parameters<typeof passRates>[0];

const SHA = 'abcdef1234567890abcdef1234567890abcdef12';

describe('decideRun', () => {
  it('skips a scheduled run when main has not moved', () => {
    const base = { simulate: false, lastSha: SHA, mainSha: SHA };
    expect(decideRun({ ...base, event: 'schedule' })).toBe(false);
    expect(decideRun({ ...base, event: 'workflow_dispatch', simulate: true })).toBe(false);
  });

  it('runs on a new SHA, without a recorded SHA, and on a plain dispatch', () => {
    expect(
      decideRun({ event: 'schedule', simulate: false, lastSha: 'abc1234', mainSha: SHA }),
    ).toBe(true);
    expect(decideRun({ event: 'schedule', simulate: false, lastSha: null, mainSha: SHA })).toBe(
      true,
    );
    expect(
      decideRun({ event: 'workflow_dispatch', simulate: false, lastSha: SHA, mainSha: SHA }),
    ).toBe(true);
  });
});

describe('issue markers', () => {
  it('reads the SHA and the date back from the body it wrote', () => {
    const body = issueBody({
      date: '2026-12-12T03:30:00.000Z',
      sha: SHA,
      runUrl: 'https://example.invalid/run',
      gate: 'success (#500)',
      tiers: [{ name: 'e2e-nightly', result: 'green (6 runs)', failing: [] }],
      flaky: [{ test: 'e2e/a.spec.ts › one', count: 2, runs: ['10', '11'] }],
      quarantine: [{ test: 'e2e/b.spec.ts › two', since: '2026-12-11', passed: 9, runs: 10 }],
    });
    expect(parseSha(body)).toBe(SHA);
    expect(parseDate(body)).toBe('2026-12-12T03:30:00.000Z');
    expect(body).toContain('**quarantine candidate**');
    expect(body).toContain('| e2e/b.spec.ts › two | 2026-12-11 | 9/10 |');
    expect(body).toContain('### Failing tests');
    expect(parseSha('no marker')).toBeNull();
  });
});

describe('flaky tests', () => {
  const rows = [
    { test: 'a', run: '1', date: '2026-12-10T00:00:00Z' },
    { test: 'a', run: '2', date: '2026-12-11T00:00:00Z' },
    { test: 'b', run: '3', date: '2026-12-11T00:00:00Z' },
    { test: 'c', run: '4', date: '2026-11-01T00:00:00Z' },
    { test: 'c', run: '5', date: '2026-11-02T00:00:00Z' },
  ];

  it('a test flaky twice within 7 days is a candidate', () => {
    expect(flakyCandidates(rows, '2026-12-12T00:00:00Z')).toEqual([
      { test: 'a', count: 2, runs: ['1', '2'] },
    ]);
  });

  it('tallies by test', () => {
    expect(tally(rows).map((row) => `${row.test}${row.count}`)).toEqual(['a2', 'c2', 'b1']);
  });
});

describe('huntPlan', () => {
  it('runs changed specs whole and listed tests by file and title', () => {
    const plan = huntPlan({
      changedSpecs: ['e2e/a.spec.ts', 'e2e/helpers.ts', 'e2e/screenshots/x.png'],
      flaky: ['e2e/mpMenus.spec.ts › Phase 6 AC7.4 (x)'],
      listed: ['e2e/mpMenus.spec.ts › Phase 6 AC7.4 (x)', 'src/x.test.ts › unit'],
    });
    expect(plan.changed).toEqual(['e2e/a.spec.ts']);
    expect(plan.files).toEqual(['e2e/mpMenus.spec.ts']);
    expect(new RegExp(plan.grep).test('mpMenus.spec.ts › Phase 6 AC7.4 (x)')).toBe(true);
  });
});

describe('titlePattern', () => {
  it('matches a title path joined by spaces as well as one joined by the separator', () => {
    const re = new RegExp(titlePattern('x.spec.ts', 'group › the test (a.b)'));
    expect(re.test('x.spec.ts group the test (a.b)')).toBe(true);
    expect(re.test('x.spec.ts › group › the test (a.b)')).toBe(true);
    expect(re.test('x.spec.ts group the test (axb)')).toBe(false);
  });
});

describe('collected runs', () => {
  it('hunts the flaky rows of runs the last nightly had not collected', () => {
    const body = issueBody({
      date: '2026-12-12T03:30:00.000Z',
      sha: SHA,
      runUrl: 'u',
      gate: 'success',
      tiers: [],
      flaky: [],
      quarantine: [],
      collectedRuns: ['11', '12'],
    });
    const seen = parseRuns(body);
    expect([...seen]).toEqual(['11', '12']);
    // A run that completed after the last collection is new whatever its start time.
    const rows = [{ runId: '12' }, { runId: '9' }, { runId: '13' }];
    expect(newRows(rows, seen)).toEqual([{ runId: '9' }, { runId: '13' }]);
    expect(parseRuns('none').size).toBe(0);
  });

  it('leaves out specs the checkout lacks', () => {
    const plan = huntPlan({
      changedSpecs: ['e2e/gone.spec.ts', 'e2e/here.spec.ts'],
      flaky: ['e2e/other.spec.ts › t'],
      listed: [],
      exists: (file) => file === 'e2e/here.spec.ts',
    });
    expect(plan.changed).toEqual(['e2e/here.spec.ts']);
    expect(plan.files).toEqual([]);
  });
});

describe('isSpecFile', () => {
  it('lets only plain spec paths reach a command line', () => {
    expect(isSpecFile('e2e/mpMenus.spec.ts')).toBe(true);
    expect(isSpecFile('e2e/x.spec.ts; rm -rf /')).toBe(false);
    expect(isSpecFile('e2e/../x.spec.ts')).toBe(false);
    expect(isSpecFile('src/x.spec.ts')).toBe(false);
  });
});

const REPORT: Report = {
  suites: [
    {
      file: 'x.spec.ts',
      specs: [
        {
          title: 'steady',
          file: 'x.spec.ts',
          tests: [
            { projectName: 'game', status: 'expected', results: [] },
            { projectName: 'game', status: 'expected', results: [] },
          ],
        },
        {
          title: 'shaky',
          file: 'x.spec.ts',
          tests: [
            { projectName: 'game', status: 'expected', results: [] },
            { projectName: 'game', status: 'unexpected', results: [] },
          ],
        },
        {
          title: 'off',
          file: 'x.spec.ts',
          tests: [{ projectName: 'game', status: 'skipped', results: [] }],
        },
      ],
    },
  ],
};

describe('results', () => {
  it('counts the pass rate per test over its repeats', () => {
    expect(passRates(REPORT)).toEqual([
      { test: 'e2e/x.spec.ts › steady', passed: 2, runs: 2 },
      { test: 'e2e/x.spec.ts › shaky', passed: 1, runs: 2 },
    ]);
  });

  it('names a tier red with its failing tests, green without, and handles a missing report', () => {
    expect(tierResult('hunt', REPORT)).toEqual({
      name: 'hunt',
      result: 'red (1 failing)',
      failing: ['e2e/x.spec.ts › shaky'],
    });
    expect(tierResult('hunt', { suites: [] }).result).toBe('nothing ran');
    expect(tierResult('hunt', null).result).toBe('nothing to run or no result');
    // A job that failed without leaving a report, or died after the others reported, is red.
    expect(tierResult('q', null, 'failure').result).toBe('red (job failure, no report)');
    expect(tierResult('q', { suites: [] }, 'cancelled').result).toContain('red');
    expect(tierResult('q', null, 'skipped').result).toBe('red (job skipped, no report)');
    expect(tierResult('q', REPORT, 'success').result).toBe('red (1 failing)');
  });
});

describe('perf trend', () => {
  const night = (value: number) => [{ test: 'gen.v1', value, limit: 15, unit: 'ms' }];
  const data = {
    date: '2026-12-12T01:00:00.000Z',
    sha: SHA,
    runUrl: 'https://example.invalid/run',
    gate: 'success (#1)',
    tiers: [],
    flaky: [],
    quarantine: [],
  };

  it('starts a series and has no change for a new test', () => {
    const { series, rows } = perfTrend({}, night(0.4));
    expect(series['gen.v1']).toEqual({ unit: 'ms', values: [0.4] });
    expect(rows[0]).toMatchObject({ base: null, change: null, flagged: false });
  });

  it('compares with the median of the earlier nights and flags above +20 %', () => {
    const previous = { 'gen.v1': { unit: 'ms', values: [0.4, 0.5, 0.4, 0.4, 0.45] } };
    const calm = perfTrend(previous, night(0.47));
    expect(calm.rows[0].flagged).toBe(false);
    expect(calm.rows[0].base).toBe(0.4);
    const slow = perfTrend(previous, night(0.5));
    expect(slow.rows[0].change).toBeCloseTo(0.25);
    expect(slow.rows[0].flagged).toBe(true);
  });

  it('keeps the last 14 values and drops tests that no longer report', () => {
    const values = Array.from({ length: 20 }, (_, i) => i + 1);
    const { series } = perfTrend(
      { 'gen.v1': { unit: 'ms', values }, gone: { unit: 'ms', values: [1] } },
      night(21),
    );
    expect(series['gen.v1'].values).toHaveLength(PERF_KEEP);
    expect(series['gen.v1'].values.at(-1)).toBe(21);
    expect(series.gone).toBeUndefined();
  });

  it('round-trips through the issue body and shows the flag', () => {
    const first = perfTrend({}, night(0.4));
    const body1 = issueBody({ ...data, perf: { result: 'green (1 tests, 0 flagged)', ...first } });
    expect(body1).toContain('| Perf (`npm run test:perf`) | green (1 tests, 0 flagged) |');
    expect(parsePerfTrend(body1)).toEqual({ 'gen.v1': { unit: 'ms', values: [0.4] } });
    const second = perfTrend(parsePerfTrend(body1), night(0.6));
    const body2 = issueBody({ ...data, perf: { result: 'green', ...second } });
    expect(body2).toContain('+50 % ⚠');
    expect(parsePerfTrend(body2)['gen.v1'].values).toEqual([0.4, 0.6]);
  });

  it('reads an empty or broken trend as empty', () => {
    expect(parsePerfTrend(undefined)).toEqual({});
    expect(parsePerfTrend('### Perf trend\n\n```json\nnot json\n```')).toEqual({});
    expect(issueBody(data)).toContain('No result tonight.');
  });
});
