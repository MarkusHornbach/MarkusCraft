// The unit tests a change pulls into the gate beyond the ordinary pass: the slow and solo files
// that `vitest` links to the changed files by the import graph, within a budget of measured time
// (`tests/unit-timings.json`); the overflow waits for the nightly. `--refresh <vitest.json>...`
// rewrites the timings from Vitest JSON reports. `npm run affected` and the `checks` job use it.
// @ts-check
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Seconds of slow and solo test time one gate run may add. */
export const UNIT_BUDGET_SECONDS = 300;

/** What a file missing from the timings is counted as (seconds). */
export const DEFAULT_UNIT_SECONDS = 30;

const TIMINGS = 'tests/unit-timings.json';

/**
 * The slow and solo files among the related ones, in order of their weight of evidence: the
 * names sorted, then taken while the budget holds. Brake and perf files never.
 * @param {readonly string[]} related files `vitest list --changed` names
 * @param {Record<string, number>} timings seconds per file
 * @param {number} [budget]
 */
export function chooseUnitFiles(related, timings, budget = UNIT_BUDGET_SECONDS) {
  const wanted = related
    .filter((file) => /\.(slow|solo)\.test\.ts$/.test(file))
    .sort(
      (a, b) =>
        (timings[a] ?? DEFAULT_UNIT_SECONDS) - (timings[b] ?? DEFAULT_UNIT_SECONDS) ||
        a.localeCompare(b),
    );
  /** @type {string[]} */
  const run = [];
  /** @type {string[]} */
  const deferred = [];
  let used = 0;
  for (const file of wanted) {
    const seconds = timings[file] ?? DEFAULT_UNIT_SECONDS;
    if (used + seconds <= budget) {
      run.push(file);
      used += seconds;
    } else {
      deferred.push(file);
    }
  }
  return { run: run.sort(), deferred: deferred.sort(), seconds: Math.round(used) };
}

/**
 * Files Vitest links to the changes since `base`, without running anything.
 * @param {string} base a commit or ref
 * @param {string} [cwd]
 * @returns {string[]}
 */
export function relatedUnitFiles(base, cwd = process.cwd()) {
  const out = execFileSync('npx', ['vitest', 'list', '--filesOnly', '--changed', base], {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  return out
    .split('\n')
    .map((line) => line.trim().replace(`${cwd}/`, ''))
    .filter((line) => line.endsWith('.test.ts'));
}

/** @param {string} root */
export function readUnitTimings(root = '.') {
  try {
    return /** @type {Record<string, number>} */ (
      JSON.parse(readFileSync(`${root}/${TIMINGS}`, 'utf8'))
    );
  } catch {
    return {};
  }
}

function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--refresh') {
    /** @type {Record<string, number>} */
    const timings = readUnitTimings();
    for (const path of args.slice(1)) {
      const report = JSON.parse(readFileSync(path, 'utf8'));
      for (const result of report.testResults) {
        const file = String(result.name).replace(`${process.cwd()}/`, '');
        timings[file] = Math.round((result.endTime - result.startTime) / 100) / 10;
      }
    }
    const sorted = Object.fromEntries(
      Object.entries(timings).sort(([a], [b]) => a.localeCompare(b)),
    );
    writeFileSync(TIMINGS, JSON.stringify(sorted, null, 1) + '\n');
    return;
  }
  const base = args[0];
  if (!base) {
    console.error(
      'usage: node scripts/ci/unitSelect.mjs <base> | --refresh <vitest-report.json>...',
    );
    process.exit(2);
  }
  const chosen = chooseUnitFiles(relatedUnitFiles(base), readUnitTimings());
  console.log(JSON.stringify(chosen));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
