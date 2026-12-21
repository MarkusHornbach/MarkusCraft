// The gate's lists against the real suite (AC-A2): within budget, every entry a test, none of the
// nightly tier; and the checks themselves, each shown to fail.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { entryTests, gateProblems, listSeconds, listTests } from './gate.mjs';
import { listTests as listSuite } from './specList.mjs';

type Gate = Parameters<typeof gateProblems>[0];
type Timings = Parameters<typeof gateProblems>[2];

const TESTS = [
  { project: 'game', file: 'a.spec.ts', title: 'one', tags: [] },
  { project: 'game', file: 'a.spec.ts', title: 'group › two', tags: [] },
  { project: 'game', file: 'b.spec.ts', title: 'soak', tags: ['nightly'] },
];
const TIMINGS: Timings = {
  generated: '2026-12-21',
  reports: 1,
  defaults: { game: 60, multiplayer: 120 },
  patterns: [],
  tests: [
    { project: 'game', file: 'a.spec.ts', title: 'one', seconds: 100 },
    { project: 'game', file: 'a.spec.ts', title: 'group › two', seconds: 50 },
    { project: 'game', file: 'b.spec.ts', title: 'soak', seconds: 10 },
  ],
};

function gate(overrides: Partial<Gate>): Gate {
  return { budgetSeconds: { core: 200, shell: 100 }, core: [], shell: [], ...overrides };
}

describe('the checks', () => {
  it('names a spec file as all its tests and a title as one', () => {
    expect(entryTests('e2e/a.spec.ts', TESTS)).toHaveLength(2);
    expect(entryTests('e2e/a.spec.ts › group › two', TESTS)).toHaveLength(1);
    expect(entryTests('e2e/a.spec.ts › nothing', TESTS)).toHaveLength(0);
  });

  it('passes a list within budget', () => {
    expect(gateProblems(gate({ core: ['e2e/a.spec.ts'] }), TESTS, TIMINGS)).toEqual([]);
  });

  it('fails an over-budget core', () => {
    const problems = gateProblems(
      gate({ budgetSeconds: { core: 120, shell: 100 }, core: ['e2e/a.spec.ts'] }),
      TESTS,
      TIMINGS,
    );
    expect(problems).toEqual(['core: 150 s is over its budget of 120 s']);
  });

  it('counts the shell set on top of the core', () => {
    const lists = gate({ core: ['e2e/a.spec.ts › one'], shell: ['e2e/a.spec.ts'] });
    expect(gateProblems(lists, TESTS, TIMINGS)).toEqual([]);
    const tight = gate({
      budgetSeconds: { core: 200, shell: 40 },
      core: ['e2e/a.spec.ts › one'],
      shell: ['e2e/a.spec.ts'],
    });
    expect(gateProblems(tight, TESTS, TIMINGS)).toEqual([
      'shell set: 50 s is over its budget of 40 s',
    ]);
  });

  it('fails an entry that names no test', () => {
    const problems = gateProblems(gate({ core: ['e2e/gone.spec.ts'] }), TESTS, TIMINGS);
    expect(problems).toEqual(['core: "e2e/gone.spec.ts" names no test']);
  });

  it('fails an entry that names a @nightly test', () => {
    const problems = gateProblems(gate({ shell: ['e2e/b.spec.ts › soak'] }), TESTS, TIMINGS);
    expect(problems).toEqual(['shell: "e2e/b.spec.ts › soak" names the @nightly test "soak"']);
  });

  it('prices a test the timings do not know at the default', () => {
    const extra = [...TESTS, { project: 'multiplayer', file: 'mpA.spec.ts', title: 'x', tags: [] }];
    expect(listSeconds(listTests(['e2e/mpA.spec.ts'], extra), TIMINGS)).toBe(120);
  });
});

describe('tests/gate.json against the suite', () => {
  const lists = JSON.parse(readFileSync('tests/gate.json', 'utf8')) as Gate;
  const timings = JSON.parse(readFileSync('e2e/timings.json', 'utf8')) as Timings;
  const suite = listSuite();

  it('has a core of at most 12 test-minutes and a shell set of at most 10', () => {
    expect(lists.budgetSeconds).toEqual({ core: 720, shell: 600 });
  });

  it('is within budget, names real tests only and none of the nightly tier', () => {
    expect(gateProblems(lists, suite, timings)).toEqual([]);
  });
});
