// Guards the gate rule of docs/test-tiers.md: wall-clock assertions only in the area brakes
// (`*.brake.test.ts`, `expectBrake`) and in `*.perf.test.ts` (`expectFasterThan`).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
  encoding: 'utf8',
})
  .split('\n')
  .filter((file) => file.length > 0 && (file.startsWith('src/') || file.startsWith('e2e/')))
  .filter((file) => file.endsWith('.ts'));

// Built from parts so this file does not contain the calls itself.
const PERF_CALL = new RegExp('expect' + 'FasterThan\\(');
const BRAKE_CALL = new RegExp('expect' + 'Brake\\(');

/** The areas of plan section 6.2 and 7: one brake each. */
export const BRAKE_AREAS = [
  'generation',
  'meshing',
  'light',
  'radar',
  'creatures',
  'actions',
  'net',
  'input',
  'figure',
  'health',
];

describe('wall-clock rule (Test 1b AC2.1)', () => {
  it('uses the perf comparison only in *.perf.test.ts', () => {
    const offenders = files.filter(
      (file) =>
        !file.endsWith('.perf.test.ts') &&
        file !== 'src/testing/timing.ts' &&
        PERF_CALL.test(readFileSync(file, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });

  it('uses the brake only in *.brake.test.ts', () => {
    const offenders = files.filter(
      (file) =>
        !file.endsWith('.brake.test.ts') &&
        file !== 'src/testing/timing.ts' &&
        BRAKE_CALL.test(readFileSync(file, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });

  it('has one brake file per area', () => {
    const brakes = files.filter((file) => file.endsWith('.brake.test.ts'));
    const names = brakes.map((file) => file.split('/').pop()?.replace('.brake.test.ts', ''));
    expect(names.sort()).toEqual([...BRAKE_AREAS].sort());
  });

  it('keeps no other millisecond limit in a unit test (performance.now only in perf and brake files)', () => {
    const offenders = files.filter(
      (file) =>
        file.endsWith('.test.ts') &&
        !file.endsWith('.perf.test.ts') &&
        !file.endsWith('.brake.test.ts') &&
        file !== 'src/util/timingRules.test.ts' &&
        file.startsWith('src/') &&
        /performance\.now\(\)\s*-\s*start|Date\.now\(\)\s*-/.test(readFileSync(file, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });
});
