// Unit tests of the pull request history evidence: the log parser, the classes and the pinned
// counts of docs/test-2-plan.md, section 2 (AC-A1).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { classifyAttempt, parseFailures, selfInflicted, tally } from './prHistory.mjs';

type Attempt = Parameters<typeof classifyAttempt>[0];

const TIMEOUT_LOG = `
2026-12-19T10:32:35.3652106Z   1) [multiplayer] › e2e/mpMenus.spec.ts:167:1 › Phase 6 AC7.5: notices come and go 
2026-12-19T10:32:35.3652919Z 
2026-12-19T10:32:35.3653202Z     Test timeout of 180000ms exceeded.
2026-12-19T10:32:35.3653557Z 
2026-12-19T10:32:35.3654104Z     Error: page.waitForFunction: Target page, context or browser has been closed
`;

const ASSERT_LOG = `
2026-12-20T13:00:00.0000000Z   1) [game] › e2e/touchLayout.spec.ts:534:3 › Phase 3 AC12.6: the recipe list fits a 640 × 360 phone 
2026-12-20T13:00:00.0000001Z 
2026-12-20T13:00:00.0000002Z     Error: expect(received).toHaveLength(expected)
2026-12-20T13:00:00.0000003Z   2) [game] › e2e/touchLayout.spec.ts:534:3 › Phase 3 AC12.6: the recipe list fits a 640 × 360 phone 
2026-12-20T13:00:00.0000004Z     Error: expect(received).toHaveLength(expected)
`;

function attempt(overrides: Partial<Attempt>): Attempt {
  return {
    pr: 1,
    runId: 1,
    runNumber: 1,
    attempt: 1,
    sha: 'abc',
    conclusion: 'failure',
    startedAt: '2026-12-20T10:00:00Z',
    endedAt: '2026-12-20T10:30:00Z',
    failed: [],
    ...overrides,
  };
}

describe('parseFailures', () => {
  it('reads a timed-out test from the failure block', () => {
    expect(parseFailures(TIMEOUT_LOG)).toEqual([
      {
        project: 'multiplayer',
        file: 'e2e/mpMenus.spec.ts',
        line: 167,
        title: 'Phase 6 AC7.5: notices come and go',
        kind: 'timeout',
      },
    ]);
  });

  it('reads an assertion failure and names a test once', () => {
    const failed = parseFailures(ASSERT_LOG);
    expect(failed).toHaveLength(1);
    expect(failed[0]?.kind).toBe('assertion');
  });

  it('finds nothing in a log without failures', () => {
    expect(parseFailures('✓ 1 [game] › e2e/smoke.spec.ts:3:1 › starts (1.0s)\n')).toEqual([]);
  });
});

describe('classifyAttempt', () => {
  it('knows green, instant, unrelated and own attempts', () => {
    expect(classifyAttempt(attempt({ conclusion: 'success' }))).toBe('green');
    expect(classifyAttempt(attempt({ endedAt: '2026-12-20T10:00:30Z' }))).toBe('instant');
    expect(classifyAttempt(attempt({ conclusion: 'cancelled' }))).toBe('unrelated');
    const test = { project: 'game', file: 'e2e/a.spec.ts', line: 1, title: 't' };
    expect(classifyAttempt(attempt({ failed: [{ ...test, kind: 'timeout' }] }))).toBe('unrelated');
    expect(classifyAttempt(attempt({ failed: [{ ...test, kind: 'assertion' }] }))).toBe('own');
  });
});

describe('the recorded history (tests/replay-11.json)', () => {
  const data = JSON.parse(readFileSync('tests/replay-11.json', 'utf8')) as {
    attempts: Attempt[];
  };

  it('reproduces the counts of the brief', () => {
    const counts = tally(data.attempts);
    expect(counts.attempts).toBe(32);
    expect(counts.green).toBe(11);
    expect(counts.unrelated).toBe(10);
    expect(counts.own).toBe(11);
    expect(counts.reruns).toBe(8);
  });

  it('holds the 11 self-inflicted failures with their diffs and failing tests', () => {
    const own = selfInflicted(data.attempts);
    expect(own).toHaveLength(11);
    for (const one of own) {
      expect(one.files?.length ?? 0).toBeGreaterThan(0);
      expect(one.failed.length).toBeGreaterThan(0);
    }
  });
});
