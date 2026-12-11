// Tests of `npm run test:perf`'s result handling on recorded output (Test 1b AC2.2).
import { describe, expect, it } from 'vitest';
import { brokenLimits, duplicates, medians, parseResults } from './perf.mjs';

const OUTPUT = [
  'stdout | src/x.perf.test.ts > a > b',
  'PERF {"test":"gen.v1","value":0.35,"limit":15,"unit":"ms"}',
  'some other line',
  'PERF {"test":"mesh.ratio","value":9,"limit":8,"unit":"ms"}',
  'PERF not json',
  'PERF {"test":"bad","value":"x","limit":1,"unit":"ms"}',
].join('\n');

describe('perf results', () => {
  it('collects the marker lines and ignores everything else', () => {
    expect(parseResults(OUTPUT)).toEqual([
      { test: 'gen.v1', value: 0.35, limit: 15, unit: 'ms' },
      { test: 'mesh.ratio', value: 9, limit: 8, unit: 'ms' },
    ]);
  });

  it('names the broken limits and repeated names', () => {
    const results = parseResults(OUTPUT);
    expect(brokenLimits(results).map((r) => r.test)).toEqual(['mesh.ratio']);
    expect(duplicates([...results, results[0]])).toEqual(['gen.v1']);
    expect(duplicates(results)).toEqual([]);
  });

  it('takes the median of each test over runs', () => {
    const run = (v: number) => [{ test: 't', value: v, limit: 10, unit: 'ms' }];
    expect(medians([run(3), run(1), run(2)])).toEqual(run(2));
    expect(medians([])).toEqual([]);
  });
});
