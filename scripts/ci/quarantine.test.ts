// Tests of the quarantine reader and of the list itself (Test 1a, AC1.4).
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  QUARANTINE_FILE,
  gateGrepInvert,
  limitWarnings,
  playwrightGrepInvert,
  playwrightPattern,
  readQuarantine,
  shapeProblems,
  splitTest,
  unitFiles,
  vitestExcludes,
} from './quarantine.mjs';

const ENTRIES = [
  {
    test: 'e2e/mpMenus.spec.ts › Phase 6 AC7.4, AC7.6: list (x)',
    since: '2026-12-01',
    class: 'A',
    evidence: 'run #1',
    issue: null,
  },
  {
    test: 'src/radar/scanCost.solo.test.ts › wide › case',
    since: '2026-12-01',
    class: 'perf',
    evidence: 'run #2',
    issue: 7,
  },
];

describe('filters', () => {
  it('splits file and title at the first separator', () => {
    expect(splitTest('e2e/a.spec.ts › one › two')).toEqual({
      file: 'e2e/a.spec.ts',
      title: 'one › two',
    });
    expect(splitTest('no separator')).toBeNull();
  });

  it('matches the browser tests by file and title, with every regexp character escaped', () => {
    const pattern = playwrightPattern(ENTRIES);
    expect(pattern?.test('mpMenus.spec.ts › Phase 6 AC7.4, AC7.6: list (x)')).toBe(true);
    expect(pattern?.test('mpMenus.spec.ts › Phase 6 AC7.4, AC7.6: list x')).toBe(false);
    expect(pattern?.test('mpRooms.spec.ts › Phase 6 AC7.4, AC7.6: list (x)')).toBe(false);
  });

  it('is off with MC_QUARANTINE=run, and the gate also leaves out @nightly unless MC_NIGHTLY=1', () => {
    expect(playwrightGrepInvert(ENTRIES, {})).toBeInstanceOf(RegExp);
    expect(playwrightGrepInvert(ENTRIES, { MC_QUARANTINE: 'run' })).toBeUndefined();
    expect(gateGrepInvert([], {}).map(String)).toEqual(['/@nightly/']);
    expect(gateGrepInvert([], { MC_NIGHTLY: '1' })).toEqual([]);
    expect(gateGrepInvert(ENTRIES, {})).toHaveLength(2);
  });

  it('excludes the unit files of the list, unless the quarantine is off', () => {
    expect(vitestExcludes(ENTRIES, {})).toEqual(['src/radar/scanCost.solo.test.ts']);
    expect(vitestExcludes(ENTRIES, { MC_QUARANTINE: 'run' })).toEqual([]);
    expect(unitFiles(ENTRIES)).toEqual(['src/radar/scanCost.solo.test.ts']);
  });

  it('reads a missing or broken file as an empty list', () => {
    expect(readQuarantine('tests/does-not-exist.json')).toEqual([]);
  });
});

describe('shape and limits', () => {
  it('names every wrong field', () => {
    expect(shapeProblems(ENTRIES)).toEqual([]);
    expect(shapeProblems({})).toEqual(['the list is not an array']);
    const bad = [{ test: 'x', since: 'yesterday', class: 'Z', evidence: '', issue: 'a' }];
    expect(shapeProblems(bad)).toHaveLength(5);
  });

  it('warns about more than five entries and about old ones', () => {
    expect(limitWarnings(ENTRIES, '2026-12-10')).toEqual([]);
    expect(limitWarnings(ENTRIES, '2027-02-01')).toHaveLength(2);
    expect(limitWarnings(Array(6).fill(ENTRIES[0]), '2026-12-02')).toEqual(['6 entries (limit 5)']);
  });
});

describe('tests/quarantine.json', () => {
  const data: unknown = JSON.parse(readFileSync(QUARANTINE_FILE, 'utf8'));

  it('is well formed', () => {
    expect(shapeProblems(data)).toEqual([]);
  });

  it('names only existing tests', () => {
    const missing: string[] = [];
    for (const entry of data as typeof ENTRIES) {
      const split = splitTest(entry.test);
      if (!split || !existsSync(split.file)) {
        missing.push(entry.test);
        continue;
      }
      const source = readFileSync(split.file, 'utf8');
      // The start of every segment of the title (describe groups and the test) appears in the
      // file; the start only, as a parameterised test builds the rest of its title.
      const found = split.title.split(' › ').every((part) => source.includes(part.slice(0, 30)));
      if (!found) missing.push(entry.test);
    }
    expect(missing).toEqual([]);
  });

  it('states the limits as warnings', () => {
    const warnings = limitWarnings(data as typeof ENTRIES, new Date().toISOString().slice(0, 10));
    // The initial entries of Test 1a are exempt until Test 1c is merged (docs/test-tiers.md).
    for (const warning of warnings) console.warn(`quarantine: ${warning}`);
    expect(Array.isArray(warnings)).toBe(true);
  });
});
