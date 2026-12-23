// Tests of the repeat workflow's scripts on recorded data (Test 1c1, AC1.1).
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { repeatCount, repeatPlan, shardMatrix, ROOM_SPEC, SETS_FILE } from './repeatList.mjs';
import {
  addReport,
  firstErrorLine,
  jobLinks,
  reportPath,
  sortedRows,
  summaryMarkdown,
  type RepeatRow,
} from './repeatSummary.mjs';
import { splitTest } from './quarantine.mjs';

const SPECS = ['mpRooms.spec.ts', 'mpHealth.spec.ts', 'night.spec.ts', 'mpHarden.spec.ts'];
const SETS = {
  'former-quarantine': ['e2e/night.spec.ts › Phase 4 AC8.3: at midnight (a tree)'],
};

describe('repeatPlan', () => {
  it('room takes every room spec file, and no other', () => {
    const plan = repeatPlan('room', { sets: SETS, specs: SPECS });
    expect(plan.problems).toEqual([]);
    expect(plan.files).toEqual([
      'e2e/mpHarden.spec.ts',
      'e2e/mpHealth.spec.ts',
      'e2e/mpRooms.spec.ts',
    ]);
    const grep = new RegExp(plan.grep);
    expect(grep.test('multiplayer mpRooms.spec.ts Phase 6 AC5.11')).toBe(true);
    expect(grep.test('game night.spec.ts Phase 4 AC8.3')).toBe(false);
  });

  it('a preset of the sets file and single tests by title, escaped', () => {
    const plan = repeatPlan(
      'former-quarantine\n\n e2e/mpRooms.spec.ts › Phase 6 AC5.11: (pause) ',
      {
        sets: SETS,
        specs: SPECS,
      },
    );
    expect(plan.problems).toEqual([]);
    expect(plan.files).toEqual(['e2e/mpRooms.spec.ts', 'e2e/night.spec.ts']);
    const grep = new RegExp(plan.grep);
    expect(grep.test('game night.spec.ts Phase 4 AC8.3: at midnight (a tree)')).toBe(true);
    expect(grep.test('multiplayer mpRooms.spec.ts Phase 6 AC5.11: (pause)')).toBe(true);
    expect(grep.test('multiplayer mpRooms.spec.ts Phase 6 AC5.12')).toBe(false);
  });

  it('names unknown files and an empty input', () => {
    expect(repeatPlan('e2e/nope.spec.ts', { sets: SETS, specs: SPECS }).problems).toEqual([
      'no spec file: e2e/nope.spec.ts',
    ]);
    expect(repeatPlan('  \n', { sets: SETS, specs: SPECS }).problems).toEqual(['no test given']);
  });

  it('the committed former-quarantine set names 18 tests of existing spec files', () => {
    const sets = JSON.parse(readFileSync(SETS_FILE, 'utf8')) as Record<string, string[]>;
    const list = sets['former-quarantine'] ?? [];
    expect(list).toHaveLength(18);
    const specs = readdirSync('e2e');
    for (const test of list) {
      const split = splitTest(test);
      expect(split, test).not.toBeNull();
      expect(specs).toContain(split?.file.slice(4));
    }
    expect(repeatPlan('room\nformer-quarantine', { sets, specs }).problems).toEqual([]);
    // The room specs are the multiplayer project's (playwright.config.ts).
    expect(specs.filter((s) => ROOM_SPEC.test(s)).length).toBeGreaterThan(10);
  });
});

describe('shardMatrix and repeatCount', () => {
  it('accept 1 to 20 shards and 1 to 200 repeats', () => {
    expect(shardMatrix('3')).toEqual([1, 2, 3]);
    expect(shardMatrix('20')).toHaveLength(20);
    expect(shardMatrix('21')).toBeNull();
    expect(shardMatrix('0')).toBeNull();
    expect(shardMatrix('x')).toBeNull();
    expect(repeatCount('50')).toBe(50);
    expect(repeatCount('201')).toBeNull();
    expect(repeatCount('2.5')).toBeNull();
  });
});

// A recorded shape of Playwright's JSON reporter with --repeat-each 2 (trimmed).
const REPORT = {
  suites: [
    {
      title: 'mpRooms.spec.ts',
      file: 'mpRooms.spec.ts',
      specs: [
        {
          title: 'Phase 6 AC5.11: pause',
          file: 'mpRooms.spec.ts',
          tests: [
            { projectName: 'multiplayer', status: 'expected', results: [{ status: 'passed' }] },
            {
              projectName: 'multiplayer',
              status: 'unexpected',
              results: [
                {
                  status: 'failed',
                  error: {
                    message:
                      '\u001b[31mError: expect(received).toBe(expected)\u001b[39m\n\nExpected: 14',
                  },
                },
              ],
            },
          ],
        },
      ],
      suites: [
        {
          title: 'the back guard',
          file: 'mpRooms.spec.ts',
          specs: [
            {
              title: 'AC3.7',
              file: 'mpRooms.spec.ts',
              tests: [
                { status: 'expected', results: [{ status: 'passed' }] },
                { status: 'skipped', results: [] },
              ],
            },
          ],
        },
      ],
    },
  ],
};

describe('repeat summary', () => {
  it('counts runs and failures per test, with the first error line and the job', () => {
    const rows = new Map<string, RepeatRow>();
    addReport(rows, REPORT, 'https://example.invalid/job/1');
    addReport(rows, REPORT, 'https://example.invalid/job/2');
    const sorted = sortedRows(rows);
    expect(sorted).toEqual([
      {
        test: 'e2e/mpRooms.spec.ts › Phase 6 AC5.11: pause',
        runs: 4,
        failures: 2,
        error: 'Error: expect(received).toBe(expected)',
        job: 'https://example.invalid/job/1',
      },
      {
        test: 'e2e/mpRooms.spec.ts › the back guard › AC3.7',
        runs: 2,
        failures: 0,
        error: null,
        job: null,
      },
    ]);
    const md = summaryMarkdown(sorted, { ref: 'abc', repeat: '2', shards: 2, missing: [3] });
    expect(md).toContain('2 tests, 6 runs, **2 failures** in 1 tests.');
    expect(md).toContain('No report from shard 3');
    expect(md).toContain('| e2e/mpRooms.spec.ts › Phase 6 AC5.11: pause | 4 | 2 |');
  });

  it('finds the only report of a run with one shard, which has no folder of its own', () => {
    expect(reportPath(1, 1)).toBe('results/repeat.json');
    expect(reportPath(1, 2)).toBe('results/repeat-1/repeat.json');
  });

  it('reads the job links of the shards and an error without a message', () => {
    expect(
      jobLinks({
        jobs: [
          { name: 'repeat (2)', html_url: 'u2' },
          { name: 'build', html_url: 'b' },
        ],
      }),
    ).toEqual(new Map([[2, 'u2']]));
    expect(jobLinks(null).size).toBe(0);
    expect(firstErrorLine({ status: 'timedOut', errors: [{ message: '\n Test timeout\n' }] })).toBe(
      'Test timeout',
    );
    expect(firstErrorLine(undefined)).toBeNull();
  });
});
