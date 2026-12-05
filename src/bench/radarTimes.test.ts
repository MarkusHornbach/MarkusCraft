// The radar times of a bench window (Map 1a AC6.3): median, p95, the light, the record.
import { describe, expect, it } from 'vitest';
import { BENCH_RADAR_DRAW_MS, BENCH_RADAR_SCAN_MS } from '../game/config';
import { issueText, parseIssueBody, radarLines } from './benchReport';
import { RadarTimes } from './radarTimes';
import { SAMPLE_RESULT } from './sampleResult';
import { radarLight, scenarioLight } from './verdict';

describe('Map 1a AC6.3: radar times', () => {
  it('gives median and p95 of scans and draws, null without samples', () => {
    const times = new RadarTimes();
    expect(times.summary()).toBeNull();
    for (let i = 1; i <= 20; i++) times.record('scan', i / 10);
    for (let i = 1; i <= 100; i++) times.record('draw', i / 100);
    expect(times.summary()).toEqual({ scanMed: 1, scanP95: 1.9, drawMed: 0.5, drawP95: 0.95 });
    times.reset();
    expect(times.summary()).toBeNull();
    times.record('draw', 2);
    expect(times.summary()).toEqual({ scanMed: 0, scanP95: 0, drawMed: 2, drawP95: 2 });
  });

  it('lights green within the ceilings, yellow above, red above twice', () => {
    const base = SAMPLE_RESULT.scenarios[0];
    expect(radarLight(base)).toBeNull();
    const at = (scanP95: number, drawP95: number) => ({ ...base, radar: { scanP95, drawP95 } });
    expect(radarLight(at(BENCH_RADAR_SCAN_MS, BENCH_RADAR_DRAW_MS))).toBe('green');
    expect(radarLight(at(BENCH_RADAR_SCAN_MS + 0.1, 0))).toBe('yellow');
    expect(radarLight(at(0, 2 * BENCH_RADAR_DRAW_MS))).toBe('yellow');
    expect(radarLight(at(0, 2 * BENCH_RADAR_DRAW_MS + 0.1))).toBe('red');
    expect(scenarioLight(at(2 * BENCH_RADAR_SCAN_MS + 1, 0))).toBe('red');
  });

  it('travels in the issue record and gets a line of its own', () => {
    const scenarios = SAMPLE_RESULT.scenarios.map((s, i) =>
      i === 1
        ? {
            ...s,
            id: 'radarWide',
            radar: { scanMed: 0.4, scanP95: 1.25, drawMed: 1, drawP95: 2.5 },
          }
        : s,
    );
    const result = { ...SAMPLE_RESULT, scenarios };
    expect(parseIssueBody(issueText(result))).toEqual(result);
    expect(radarLines(result)).toEqual([
      `Radar radarWide (rd ${scenarios[1].rd}): scan 0.4 / 1.25 ms, draw 1 / 2.5 ms (median / p95)`,
    ]);
    expect(issueText(result)).toContain('Radar radarWide');
    // A record without radar times has no `rad` key and no line.
    expect(issueText(SAMPLE_RESULT)).not.toContain('"rad"');
    expect(radarLines(SAMPLE_RESULT)).toEqual([]);
  });
});
