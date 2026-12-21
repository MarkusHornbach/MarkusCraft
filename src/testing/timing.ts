// Test helper: wall-clock limits live only in `*.perf.test.ts` files and in the brakes.
import { expect } from 'vitest';

/**
 * Coverage instrumentation slows hot loops several times over, so a time limit measured
 * under it says nothing about real performance. `vite.config.ts` sets this variable for
 * coverage runs; CI checks the limits in a separate plain `npm test` run.
 */
export const TIMING_ENFORCED = process.env.MC_COVERAGE !== '1';

/** The marker line `scripts/ci/perf.mjs` collects into `perf-results.json`. */
export const PERF_MARK = 'PERF ';

function report(test: string, value: number, limit: number, unit: string): void {
  // One JSON object per line; `value` is the measured number, `limit` the bound it met.
  console.log(`${PERF_MARK}${JSON.stringify({ test, value: +value.toFixed(5), limit, unit })}`);
}

/**
 * A millisecond comparison of `npm run test:perf` (`*.perf.test.ts` files only; a guard
 * test fails any other use). Prints the measured value so the nightly can keep a trend.
 * Skipped under coverage.
 */
export function expectFasterThan(ms: number, limitMs: number, test: string, unit = 'ms'): void {
  if (!TIMING_ENFORCED) return;
  report(test, ms, limitMs, unit);
  expect(ms).toBeLessThan(limitMs);
}

/**
 * The emergency brake of an area in `npm test`: `measure` runs once and must be at or
 * below `limit` (three times the baseline, or a ratio of two same-run measurements). There
 * is no second try: a measure that must survive a busy machine takes the best of N rounds
 * itself (`bestOf`, `bestOfBoth`). Skipped under coverage.
 */
export function expectBrake(test: string, limit: number, measure: () => number, unit = 'ms'): void {
  if (!TIMING_ENFORCED) return;
  const value = measure();
  expect(value, `brake ${test} (${unit})`).toBeLessThan(limit);
}

/**
 * The best of `rounds` rounds of each of two sides, the sides in turn so that a busy moment
 * hits both, after one warm-up of each.
 */
export function bestOfBoth(rounds: number, a: () => number, b: () => number): [number, number] {
  a();
  b();
  let bestA = Infinity;
  let bestB = Infinity;
  for (let i = 0; i < rounds; i++) {
    bestA = Math.min(bestA, a());
    bestB = Math.min(bestB, b());
  }
  return [bestA, bestB];
}

/** The best (smallest) of `rounds` runs of `run`, after one warm-up run. */
export function bestOf(rounds: number, run: () => number): number {
  run();
  let best = Infinity;
  for (let i = 0; i < rounds; i++) best = Math.min(best, run());
  return best;
}

/** `ms` of `run` (one call). */
export function timeOf(run: () => void): number {
  const start = performance.now();
  run();
  return performance.now() - start;
}
