// Unit tests of the timing summary of the `report` job and of `e2e/timings.json`.
import { describe, expect, it } from 'vitest';
import {
  buildTimings,
  collectTests,
  parseReportArgs,
  summarize,
  testSeconds,
  timingsAgeDays,
} from './timings.mjs';

type Report = Parameters<typeof collectTests>[0];

/** A small merged report: two game specs (one with a describe group) and one mp spec. */
const REPORT: Report = {
  suites: [
    {
      title: 'light.spec.ts',
      file: 'light.spec.ts',
      specs: [
        {
          title: 'a tunnel is dark',
          file: 'light.spec.ts',
          tests: [
            {
              projectName: 'game',
              status: 'expected',
              results: [{ duration: 30_000, shardIndex: 1 }],
            },
          ],
        },
      ],
      suites: [
        {
          title: 'torches',
          file: 'light.spec.ts',
          specs: [
            {
              title: 'a torch lights the room',
              file: 'light.spec.ts',
              tests: [
                {
                  projectName: 'game',
                  status: 'unexpected',
                  results: [{ duration: 60_000, shardIndex: 2 }],
                },
              ],
            },
            {
              title: 'skipped here',
              file: 'light.spec.ts',
              tests: [
                {
                  projectName: 'game',
                  status: 'skipped',
                  results: [{ duration: 0, shardIndex: 2 }],
                },
              ],
            },
          ],
        },
      ],
    },
    {
      title: 'smoke.spec.ts',
      file: 'smoke.spec.ts',
      specs: [
        {
          title: 'the game starts',
          file: 'smoke.spec.ts',
          tests: [
            {
              projectName: 'game',
              status: 'expected',
              results: [{ duration: 5_000, shardIndex: 1 }],
            },
          ],
        },
      ],
    },
    {
      title: 'mpRooms.spec.ts',
      file: 'mpRooms.spec.ts',
      specs: [
        {
          title: 'two players meet',
          file: 'mpRooms.spec.ts',
          tests: [
            {
              projectName: 'multiplayer',
              status: 'expected',
              results: [{ duration: 90_000, shardIndex: 1 }],
            },
          ],
        },
      ],
    },
  ],
};

/** The duration of the last attempt is tested with buildTimings. */
const withoutLast = ({
  lastMs: _lastMs,
  tags: _tags,
  outcomes: _outcomes,
  timeoutMs: _timeoutMs,
  designSkip: _designSkip,
  ...rest
}: ReturnType<typeof collectTests>[number]) => rest;

describe('collectTests', () => {
  it('lists every test with its project, spec, describe path, time, status and shard', () => {
    expect(collectTests(REPORT).map(withoutLast)).toEqual([
      {
        project: 'game',
        file: 'light.spec.ts',
        title: 'a tunnel is dark',
        durationMs: 30_000,
        status: 'expected',
        shard: 1,
      },
      {
        project: 'game',
        file: 'light.spec.ts',
        title: 'torches › a torch lights the room',
        durationMs: 60_000,
        status: 'unexpected',
        shard: 2,
      },
      {
        project: 'game',
        file: 'light.spec.ts',
        title: 'torches › skipped here',
        durationMs: 0,
        status: 'skipped',
        shard: 2,
      },
      {
        project: 'game',
        file: 'smoke.spec.ts',
        title: 'the game starts',
        durationMs: 5_000,
        status: 'expected',
        shard: 1,
      },
      {
        project: 'multiplayer',
        file: 'mpRooms.spec.ts',
        title: 'two players meet',
        durationMs: 90_000,
        status: 'expected',
        shard: 1,
      },
    ]);
  });

  it('sums the attempts of a test and leaves the shard out where the JSON has none', () => {
    const report: Report = {
      suites: [
        {
          title: 'a.spec.ts',
          specs: [
            {
              title: 't',
              file: 'a.spec.ts',
              tests: [
                {
                  projectName: 'game',
                  status: 'flaky',
                  results: [{ duration: 1_000 }, { duration: 2_000 }],
                },
              ],
            },
          ],
        },
      ],
    };
    expect(collectTests(report).map(withoutLast)).toEqual([
      {
        project: 'game',
        file: 'a.spec.ts',
        title: 't',
        durationMs: 3_000,
        status: 'flaky',
        shard: null,
      },
    ]);
  });

  it('takes the shard given for a report merged from one shard alone', () => {
    const shards = collectTests(REPORT, 3).map((test) => test.shard);
    expect(shards).toEqual([3, 3, 3, 3, 3]);
  });

  it('copes with an empty report', () => {
    expect(collectTests({})).toEqual([]);
  });
});

describe('summarize', () => {
  const text = summarize(collectTests(REPORT));

  it('has totals per project with failed and skipped counts', () => {
    expect(text).toContain('| game | 4 | 2 | 1 | 0 | 1 | 1.6 min |');
    expect(text).toContain('| multiplayer | 1 | 1 | 0 | 0 | 0 | 1.5 min |');
  });

  it('has the test time per shard, separately per project', () => {
    expect(text).toContain('| game | 1 | 2 | 0.6 min |');
    expect(text).toContain('| game | 2 | 2 | 1.0 min |');
    expect(text).toContain('| multiplayer | 1 | 1 | 1.5 min |');
  });

  it('lists the specs longest first', () => {
    const rows = text
      .split('\n')
      .filter((line) => line.includes('.spec.ts | ') && /\| \d+ \|$/.test(line));
    expect(rows).toEqual([
      '| game | light.spec.ts | 3 | 90 |',
      '| multiplayer | mpRooms.spec.ts | 1 | 90 |',
      '| game | smoke.spec.ts | 1 | 5 |',
    ]);
  });

  it('lists the slowest tests and names the failed one with its shard', () => {
    expect(text).toContain('| 90 | multiplayer | mpRooms.spec.ts | two players meet |');
    expect(text).toContain('### Failed or flaky tests');
    expect(text).toContain(
      '| game | 2 | light.spec.ts | torches › a torch lights the room | unexpected |',
    );
  });

  it('has no shard table and no failure table when the JSON gives neither', () => {
    const plain = summarize([
      {
        project: 'game',
        file: 'a.spec.ts',
        title: 't',
        durationMs: 1_000,
        status: 'expected',
        shard: null,
        lastMs: 1_000,
        tags: [],
        outcomes: ['passed'],
        timeoutMs: 120_000,
        designSkip: false,
      },
    ]);
    expect(plain).not.toContain('per shard');
    expect(plain).not.toContain('Failed or flaky');
  });
});

describe('parseReportArgs', () => {
  it('reads <n>=<path> as the report of shard n and a plain path as one without', () => {
    expect(parseReportArgs(['2=shards/game-2.json', 'merged.json'])).toEqual([
      { shard: 2, path: 'shards/game-2.json' },
      { shard: null, path: 'merged.json' },
    ]);
  });
});

describe('buildTimings and testSeconds', () => {
  const report = (duration: number, status = 'expected') =>
    ({
      suites: [
        {
          file: 'a.spec.ts',
          specs: [
            {
              title: 'one',
              file: 'a.spec.ts',
              tests: [{ projectName: 'game', status, results: [{ duration }] }],
            },
          ],
        },
      ],
    }) as Report;

  it('takes the median of the last attempt over the reports, in tenths of a second', () => {
    const timings = buildTimings([report(10_000), report(30_000), report(12_340)], '2026-12-21');
    expect(timings.tests).toEqual([
      { project: 'game', file: 'a.spec.ts', title: 'one', seconds: 12.3 },
    ]);
    expect(timings.reports).toBe(3);
  });

  it('keeps the slowest duration of a test that never passed', () => {
    const timings = buildTimings(
      [report(10_000, 'unexpected'), report(240_000, 'unexpected')],
      '2026-12-21',
    );
    expect(timings.tests[0]?.seconds).toBe(125);
  });

  it('prices a test: its median, then a pattern, then the project default', () => {
    const timings = buildTimings([report(8_000)], '2026-12-21', {
      generated: '',
      reports: 0,
      defaults: { game: 60, multiplayer: 120 },
      patterns: [{ file: 'lab.spec.ts', title: '^AC3', seconds: 4 }],
      tests: [],
    });
    expect(testSeconds(timings, { project: 'game', file: 'a.spec.ts', title: 'one' })).toBe(8);
    expect(testSeconds(timings, { project: 'game', file: 'lab.spec.ts', title: 'AC3.1: x' })).toBe(
      4,
    );
    expect(testSeconds(timings, { project: 'game', file: 'new.spec.ts', title: 'x' })).toBe(60);
    expect(
      testSeconds(timings, { project: 'multiplayer', file: 'mpNew.spec.ts', title: 'x' }),
    ).toBe(120);
  });

  it('counts the age of the file in days', () => {
    const timings = buildTimings([], '2026-12-14');
    expect(timingsAgeDays(timings, '2026-12-21')).toBe(7);
  });
});
