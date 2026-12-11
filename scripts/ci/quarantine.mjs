// The quarantine list `tests/quarantine.json`: reading, checking and the filters that
// `playwright.config.ts` and `vite.config.ts` derive from it (docs/test-tiers.md).
// @ts-check
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Where the list lives, relative to the repository root. */
export const QUARANTINE_FILE = 'tests/quarantine.json';

/** More entries than this, or an older one, makes the next session fix the oldest first. */
export const MAX_ENTRIES = 5;
export const MAX_AGE_DAYS = 30;

/** Cause classes of the list (docs/test-1-plan.md, section 2). */
export const CLASSES = ['A', 'B', 'C', 'D', 'perf'];

/**
 * @typedef {{ test: string, since: string, class: string, evidence: string,
 *   issue: number | null }} QuarantineEntry
 */

/**
 * The entries of the list file; an unreadable or missing file is an empty list (the
 * checks in `quarantine.test.ts` report a broken file, the gate must not crash on it).
 * @param {string} [path]
 * @returns {QuarantineEntry[]}
 */
export function readQuarantine(path = QUARANTINE_FILE) {
  if (!existsSync(path)) return [];
  try {
    const data = JSON.parse(readFileSync(path, 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

/**
 * Splits `file › title` (the file is a repository path; the title may contain `›` itself).
 * @param {string} test
 * @returns {{ file: string, title: string } | null}
 */
export function splitTest(test) {
  const at = test.indexOf(' › ');
  if (at < 1 || at + 3 >= test.length) return null;
  return { file: test.slice(0, at), title: test.slice(at + 3) };
}

/** @param {string} text */
function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * The pattern for one test: the file name, then every segment of the title in order. A
 * describe group is stored joined by ` › `, but Playwright matches a title path joined by
 * spaces, so the segments are matched apart.
 * @param {string} file spec file name below `e2e/`
 * @param {string} title
 */
export function titlePattern(file, title) {
  return [file, ...title.split(' › ')].map(escapeRegExp).join('.*');
}

/** Whether the quarantine is switched off for this run (the nightly's quarantine job). */
export function quarantineOff(env = process.env) {
  return env.MC_QUARANTINE === 'run';
}

/**
 * The regular expression that matches every browser test of the list, by spec file name
 * and title. Undefined when the list holds none.
 * @param {readonly QuarantineEntry[]} entries
 * @returns {RegExp | undefined}
 */
export function playwrightPattern(entries) {
  const parts = [];
  for (const entry of entries) {
    const split = typeof entry.test === 'string' ? splitTest(entry.test) : null;
    if (!split || !split.file.startsWith('e2e/')) continue;
    parts.push(titlePattern(split.file.slice('e2e/'.length), split.title));
  }
  return parts.length > 0 ? new RegExp(parts.join('|')) : undefined;
}

/**
 * Playwright's `grepInvert` for the gate: the list's browser tests, unless the quarantine
 * is switched off.
 * @param {readonly QuarantineEntry[]} entries
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {RegExp | undefined}
 */
export function playwrightGrepInvert(entries, env = process.env) {
  return quarantineOff(env) ? undefined : playwrightPattern(entries);
}

/**
 * Everything the gate leaves out of a browser run: the quarantined tests and the tests
 * tagged `@nightly`. `MC_NIGHTLY=1` keeps the tagged ones in (the nightly's own run).
 * @param {readonly QuarantineEntry[]} entries
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {RegExp[]}
 */
export function gateGrepInvert(entries, env = process.env) {
  const list = [];
  const quarantined = playwrightGrepInvert(entries, env);
  if (quarantined) list.push(quarantined);
  if (env.MC_NIGHTLY !== '1') list.push(/@nightly/);
  return list;
}

/**
 * Unit test files of the list, for Vitest's `exclude`: a unit quarantine skips the whole
 * file (Vitest cannot skip one test from a config).
 * @param {readonly QuarantineEntry[]} entries
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {string[]}
 */
export function vitestExcludes(entries, env = process.env) {
  if (quarantineOff(env)) return [];
  return unitFiles(entries);
}

/**
 * The unit test files of the list.
 * @param {readonly QuarantineEntry[]} entries
 * @returns {string[]}
 */
export function unitFiles(entries) {
  const files = [];
  for (const entry of entries) {
    const split = typeof entry.test === 'string' ? splitTest(entry.test) : null;
    if (split && !split.file.startsWith('e2e/')) files.push(split.file);
  }
  return [...new Set(files)];
}

/**
 * Problems with the shape of the list: not an array, missing or wrong fields.
 * @param {unknown} data
 * @returns {string[]}
 */
export function shapeProblems(data) {
  if (!Array.isArray(data)) return ['the list is not an array'];
  /** @type {string[]} */
  const problems = [];
  data.forEach((entry, i) => {
    const where = `entry ${i + 1}`;
    if (typeof entry !== 'object' || entry === null) {
      problems.push(`${where}: not an object`);
      return;
    }
    if (typeof entry.test !== 'string' || splitTest(entry.test) === null) {
      problems.push(`${where}: "test" must be "<file> › <title>"`);
    }
    if (typeof entry.since !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entry.since)) {
      problems.push(`${where}: "since" must be a date YYYY-MM-DD`);
    }
    if (!CLASSES.includes(entry.class)) {
      problems.push(`${where}: "class" must be one of ${CLASSES.join(', ')}`);
    }
    if (typeof entry.evidence !== 'string' || entry.evidence.length === 0) {
      problems.push(`${where}: "evidence" is missing`);
    }
    if (entry.issue !== null && !Number.isInteger(entry.issue)) {
      problems.push(`${where}: "issue" must be the nightly issue's number or null`);
    }
  });
  return problems;
}

/**
 * Warnings for the limits: too many entries, an entry older than 30 days.
 * @param {readonly QuarantineEntry[]} entries
 * @param {string} today `YYYY-MM-DD`
 * @returns {string[]}
 */
export function limitWarnings(entries, today) {
  const warnings = [];
  if (entries.length > MAX_ENTRIES) {
    warnings.push(`${entries.length} entries (limit ${MAX_ENTRIES})`);
  }
  for (const entry of entries) {
    const days = (Date.parse(today) - Date.parse(entry.since)) / 86_400_000;
    if (days > MAX_AGE_DAYS) warnings.push(`${entry.test}: ${Math.floor(days)} days old`);
  }
  return warnings;
}

// `--grep`: the pattern of the list's browser tests (the nightly runs exactly these);
// `--unit-files`: the list's unit test files, one per line.
function main() {
  const entries = readQuarantine();
  if (process.argv[2] === '--grep') {
    const pattern = playwrightPattern(entries);
    if (pattern) process.stdout.write(pattern.source + '\n');
  } else if (process.argv[2] === '--unit-files') {
    for (const file of unitFiles(entries)) process.stdout.write(file + '\n');
  } else {
    console.error('usage: node scripts/ci/quarantine.mjs --grep | --unit-files');
    process.exit(2);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
