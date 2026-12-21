// Tests of the nightly's logic on recorded data: the plan of the whole suite and of the bounded
// repeat, the outcome of the suite (failures, timeouts, cut-offs, jobs without a report), the
// unstable and too-long lists, the issue body and the perf trend (Test 2a, AC-A5).
import { describe, expect, it } from 'vitest';
import {
  FAILURE_KINDS,
  decideRun,
  failedMarker,
  issueBody,
  jobTier,
  outcomeOf,
  parseDate,
  parseFailed,
  parsePerfTrend,
  parseSha,
  parseTrendBlock,
  passRates,
  perfTrend,
  PERF_KEEP,
  repeatPlan,
  slowTrend,
  suiteOutcome,
  suitePlan,
  unstableTests,
} from './nightly.mjs';
import { collectTests } from './timings.mjs';

type Report = Parameters<typeof passRates>[0];
type Data = Parameters<typeof issueBody>[0];

const SHA = 'abcdef1234567890abcdef1234567890abcdef12';

const TIMINGS = {
  generated: '2026-12-21',
  reports: 1,
  defaults: { game: 60, multiplayer: 120 },
  patterns: [],
  tests: [
    { project: 'game', file: 'a.spec.ts', title: 'one', seconds: 100 },
    { project: 'game', file: 'a.spec.ts', title: 'two', seconds: 100 },
    { project: 'game', file: 'b.spec.ts', title: 'soak', seconds: 1000 },
    { project: 'multiplayer', file: 'mpA.spec.ts', title: 'join', seconds: 200 },
  ],
};

const TESTS = [
  { project: 'game', file: 'a.spec.ts', title: 'one', tags: [] },
  { project: 'game', file: 'a.spec.ts', title: 'two', tags: [] },
  { project: 'game', file: 'b.spec.ts', title: 'soak', tags: ['nightly'] },
  { project: 'game', file: 'c.spec.ts', title: 'quarantined', tags: [] },
  { project: 'multiplayer', file: 'mpA.spec.ts', title: 'join', tags: [] },
];

/** One test of a Playwright JSON report. */
function entry(file: string, title: string, status: string, outcomes: string[], timeout = 120_000) {
  return {
    title,
    file,
    tags: [],
    tests: [
      {
        projectName: file.startsWith('mp') ? 'multiplayer' : 'game',
        status,
        timeout,
        annotations: [],
        results: outcomes.map((outcome) => ({ duration: 5_000, status: outcome })),
      },
    ],
  };
}

function report(...specs: ReturnType<typeof entry>[]): Report {
  return { suites: [{ file: specs[0]?.file, specs }] } as Report;
}

describe('decideRun and the markers', () => {
  it('skips a scheduled run when main has not moved, and runs otherwise', () => {
    const base = { simulate: false, lastSha: SHA, mainSha: SHA };
    expect(decideRun({ ...base, event: 'schedule' })).toBe(false);
    expect(decideRun({ ...base, event: 'workflow_dispatch', simulate: true })).toBe(false);
    expect(decideRun({ ...base, event: 'workflow_dispatch' })).toBe(true);
    expect(decideRun({ ...base, event: 'schedule', mainSha: 'other' })).toBe(true);
    expect(decideRun({ ...base, event: 'schedule', lastSha: null })).toBe(true);
  });

  it('reads the SHA, the date and the failed tests back from the body', () => {
    const body = issueBody(data({ failing: [row('e2e/a.spec.ts › one --> x')] }));
    expect(parseSha(body)).toBe(SHA);
    expect(parseDate(body)).toBe('2026-12-21T01:00:00.000Z');
    expect(parseFailed(body)).toEqual(['e2e/a.spec.ts › one --> x']);
    expect(parseFailed('<!-- nightly-failed: not json -->')).toEqual([]);
    expect(failedMarker(['a-b'])).not.toContain('a-b');
  });
});

describe('suitePlan', () => {
  it('holds every test but the quarantined ones, @nightly included, and names each shard', () => {
    const plan = suitePlan(TESTS, TIMINGS, new Set(['e2e/c.spec.ts › quarantined']));
    const names = plan.flatMap((shard) => shard.names).sort();
    expect(names).toEqual([
      'e2e/a.spec.ts › one',
      'e2e/a.spec.ts › two',
      'e2e/b.spec.ts › soak',
      'e2e/mpA.spec.ts › join',
    ]);
    const mp = plan.find((shard) => shard.project === 'multiplayer');
    expect(mp?.files).toEqual(['e2e/mpA.spec.ts']);
    expect(mp?.grep).toBe('^ ?multiplayer mpA\\.spec\\.ts ');
  });
});

describe('repeatPlan', () => {
  const input = {
    tests: TESTS,
    timings: TIMINGS,
    quarantined: new Set<string>(),
    failed: ['e2e/a.spec.ts › two'],
    changedSpecs: ['e2e/mpA.spec.ts', 'e2e/a.spec.ts'],
    listed: ['e2e/b.spec.ts › soak'],
    repeat: 3,
  };

  it('takes last night’s failures first, then changed specs, then the dispatch list', () => {
    const plan = repeatPlan({ ...input, budgetSeconds: 100_000 });
    expect(plan.count).toBe(4);
    expect(plan.notHunted).toEqual([]);
    expect(plan.seconds).toBe((100 + 100 + 200 + 1000) * 3);
  });

  it('lists what does not fit the budget as not hunted, in order', () => {
    const plan = repeatPlan({ ...input, budgetSeconds: 1000 });
    // two (100×3) and then the changed specs: mpA (600) fits, one (300) does not, soak does not.
    expect(plan.count).toBe(2);
    expect(plan.notHunted).toEqual(['e2e/a.spec.ts › one', 'e2e/b.spec.ts › soak']);
    expect(plan.shards.length).toBeLessThanOrEqual(2);
  });
});

describe('suiteOutcome', () => {
  const shards = [
    {
      id: 1,
      project: 'game',
      names: ['e2e/a.spec.ts › one', 'e2e/a.spec.ts › two', 'e2e/a.spec.ts › three'],
    },
    { id: 2, project: 'game', names: ['e2e/b.spec.ts › soak'] },
  ];

  it('names a failure, a timeout, a cut-off and a test that did not run, with their duration', () => {
    const reports = new Map<number, Report | null>([
      [
        1,
        report(
          entry('a.spec.ts', 'one', 'unexpected', ['timedOut']),
          entry('a.spec.ts', 'two', 'unexpected', ['failed']),
        ),
      ],
      [2, report(entry('b.spec.ts', 'soak', 'unexpected', ['interrupted']))],
    ]);
    const result = suiteOutcome(shards, reports);
    expect(result.failing.map((row) => [row.test, row.kind])).toEqual([
      ['e2e/a.spec.ts › one', 'timed out'],
      ['e2e/a.spec.ts › two', 'failed'],
      ['e2e/a.spec.ts › three', 'did not run'],
      ['e2e/b.spec.ts › soak', 'cut off'],
    ]);
    expect(result.failing[0]?.seconds).toBe(5);
    expect(result.noReport).toEqual([]);
  });

  it('names a job that wrote no report with the specs it was given', () => {
    const result = suiteOutcome(
      shards,
      new Map([
        [1, null],
        [2, null],
      ]),
    );
    expect(result.noReport).toEqual([
      { shard: 1, specs: ['e2e/a.spec.ts'] },
      { shard: 2, specs: ['e2e/b.spec.ts'] },
    ]);
    expect(result.failing).toEqual([]);
  });

  it('counts a green suite', () => {
    const reports = new Map<number, Report | null>([
      [
        1,
        report(
          entry('a.spec.ts', 'one', 'expected', ['passed']),
          entry('a.spec.ts', 'two', 'expected', ['passed']),
          entry('a.spec.ts', 'three', 'expected', ['passed']),
        ),
      ],
      [2, report(entry('b.spec.ts', 'soak', 'expected', ['passed']))],
    ]);
    const result = suiteOutcome(shards, reports);
    expect(result.failing).toEqual([]);
    expect(result.ran).toBe(4);
  });

  it('knows the outcome kinds', () => {
    const one = (status: string, outcomes: string[]) =>
      collectTests(report(entry('a.spec.ts', 'x', status, outcomes)))[0];
    expect(outcomeOf(one('expected', ['passed']))).toBe('passed');
    expect(outcomeOf(one('skipped', ['skipped']))).toBe('did not run');
    expect(FAILURE_KINDS).toContain(outcomeOf(one('unexpected', ['failed'])));
  });
});

describe('unstable and too long', () => {
  it('calls a test unstable when it failed in the suite and passed every repeat', () => {
    const rates = [
      { test: 'e2e/a.spec.ts › one', passed: 3, runs: 3 },
      { test: 'e2e/a.spec.ts › two', passed: 2, runs: 3 },
    ];
    expect(
      unstableTests(['e2e/a.spec.ts › one', 'e2e/a.spec.ts › two', 'e2e/a.spec.ts › three'], rates),
    ).toEqual(['e2e/a.spec.ts › one']);
  });

  it('lists a test whose slowest night is above a third of its timeout', () => {
    const slow = collectTests(report(entry('a.spec.ts', 'long', 'expected', ['passed'], 12_000)));
    const prev = { 'e2e/a.spec.ts › long': [3.9, 2] };
    const none = slowTrend({}, [{ ...slow[0], durationMs: 2_000 }]);
    expect(none.tooLong).toEqual([]);
    const trend = slowTrend({ 'e2e/a.spec.ts › long': [3.9] }, [{ ...slow[0], durationMs: 4_200 }]);
    expect(trend.tooLong).toEqual([{ test: 'e2e/a.spec.ts › long', slowest: 4.2, timeout: 12 }]);
    expect(trend.series['e2e/a.spec.ts › long']).toEqual([3.9, 4.2]);
    expect(prev).toBeTruthy();
  });
});

describe('jobTier', () => {
  it('reads a job result', () => {
    expect(jobTier('Coverage', 'success').result).toBe('green');
    expect(jobTier('Coverage', 'failure').result).toBe('red (job failure)');
    expect(jobTier('Coverage', 'skipped').result).toBe('did not run');
  });
});

describe('results', () => {
  it('counts the pass rate per test over its repeats', () => {
    const two = {
      suites: [
        {
          file: 'a.spec.ts',
          specs: [
            {
              title: 'x',
              file: 'a.spec.ts',
              tests: [
                { projectName: 'game', status: 'expected', results: [{ duration: 1 }] },
                { projectName: 'game', status: 'unexpected', results: [{ duration: 1 }] },
              ],
            },
          ],
        },
      ],
    } as Report;
    expect(passRates(two)).toEqual([{ test: 'e2e/a.spec.ts › x', passed: 1, runs: 2 }]);
  });
});

function row(test: string) {
  return { test, kind: 'failed', seconds: 12, shard: 1, url: 'https://example.invalid/job' };
}

function data(overrides: Partial<Data> = {}): Data {
  return {
    date: '2026-12-21T01:00:00.000Z',
    sha: SHA,
    runUrl: 'https://example.invalid/run',
    gate: 'success (#1)',
    tiers: [{ name: 'Suite', result: 'green' }],
    failing: [],
    noReport: [],
    unstable: [],
    tooLong: [],
    notHunted: [],
    timings: { generated: '2026-12-14', ageDays: 7 },
    quarantine: [],
    slowest: {},
    ...overrides,
  };
}

describe('the issue body', () => {
  it('shows failures with kind, duration and job link, jobs without a report, and the new sections', () => {
    const body = issueBody(
      data({
        failing: [{ ...row('e2e/a.spec.ts › one'), kind: 'timed out', seconds: 240 }],
        noReport: [{ job: 'suite 2', specs: ['e2e/b.spec.ts'], url: 'https://example.invalid/j2' }],
        unstable: ['e2e/a.spec.ts › one'],
        tooLong: [{ test: 'e2e/a.spec.ts › one', slowest: 70, timeout: 120 }],
        notHunted: ['e2e/z.spec.ts › z'],
      }),
    );
    expect(body).toContain(
      '- e2e/a.spec.ts › one: **timed out**, 240 s ([shard 1](https://example.invalid/job))',
    );
    expect(body).toContain(
      '[job without a report](https://example.invalid/j2): its specs e2e/b.spec.ts',
    );
    expect(body).toContain('### Unstable');
    expect(body).toContain('| e2e/a.spec.ts › one | 70 s | 120 s |');
    expect(body).toContain('### Not hunted');
    expect(body).toContain('### Timings');
    expect(body).not.toContain('Flaky in the last 7 days');
  });

  it('names a cut-off shard by its spec files, not test by test, and caps the too-long table', () => {
    const cut = Array.from({ length: 6 }, (_, i) => ({
      ...row(`e2e/${i < 4 ? 'a' : 'b'}.spec.ts › t${i}`),
      kind: 'did not run',
      seconds: 0,
      shard: 2,
    }));
    const long = Array.from({ length: 40 }, (_, i) => ({
      test: `e2e/x.spec.ts › t${i}`,
      slowest: 50,
      timeout: 120,
    }));
    const body = issueBody(data({ failing: cut, tooLong: long }));
    expect(body).toContain('**6 tests did not run**');
    expect(body).toContain('a.spec.ts (4), b.spec.ts (2)');
    expect(body).not.toContain('e2e/a.spec.ts › t0');
    expect(body).toContain('… and 10 more.');
    expect(body.length).toBeLessThan(20_000);
  });

  it('says None for a green night and asks for a refresh of old timings', () => {
    const body = issueBody(data({ timings: { generated: '2026-12-01', ageDays: 20 } }));
    expect(body).toContain('### Failing tests\n\nNone.');
    expect(body).toContain('20 days old: refresh it');
  });
});

describe('perf trend', () => {
  const night = (value: number) => [{ test: 'gen.v1', value, limit: 15, unit: 'ms' }];

  it('starts a series and has no change for a new test', () => {
    const { series, rows } = perfTrend({}, night(0.4));
    expect(series['gen.v1']).toEqual({ unit: 'ms', values: [0.4] });
    expect(rows[0]).toMatchObject({ base: null, change: null, flagged: false });
  });

  it('compares with the median of the earlier nights and flags above +20 %', () => {
    const previous = { 'gen.v1': { unit: 'ms', values: [0.4, 0.5, 0.4, 0.4, 0.45] } };
    expect(perfTrend(previous, night(0.47)).rows[0].flagged).toBe(false);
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
    expect(series.gone).toBeUndefined();
  });

  it('round-trips through the issue body together with the slowest durations', () => {
    const first = perfTrend({}, night(0.4));
    const body = issueBody(data({ perf: first, slowest: { 'e2e/a.spec.ts › one': [50] } }));
    expect(parsePerfTrend(body)).toEqual({ 'gen.v1': { unit: 'ms', values: [0.4] } });
    expect(parseTrendBlock(body).slowest).toEqual({ 'e2e/a.spec.ts › one': [50] });
    const second = perfTrend(parsePerfTrend(body), night(0.6));
    expect(issueBody(data({ perf: second }))).toContain('+50 % ⚠');
  });

  it('reads an empty or broken trend as empty', () => {
    expect(parsePerfTrend(undefined)).toEqual({});
    expect(parsePerfTrend('### Perf trend\n\n```json\nnot json\n```')).toEqual({});
    expect(issueBody(data())).toContain('No result tonight.');
  });
});
