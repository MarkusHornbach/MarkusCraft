// `npm run test:perf`: runs every `*.perf.test.ts` file alone, collects the `PERF {json}`
// lines of `src/testing/timing.ts` into `perf-results.json` and exits non-zero when a
// limit broke (docs/test-tiers.md, "Perf tier").
// @ts-check
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The marker `src/testing/timing.ts` prints before a result line. */
export const PERF_MARK = 'PERF ';
export const RESULTS_FILE = 'perf-results.json';

/**
 * @typedef {{ test: string, value: number, limit: number, unit: string }} PerfResult
 */

/**
 * The results named in a test run's output, in order (a repeated name stays: `duplicates`
 * reports it).
 * @param {string} output
 * @returns {PerfResult[]}
 */
export function parseResults(output) {
  /** @type {PerfResult[]} */
  const found = [];
  for (const line of output.split('\n')) {
    const at = line.indexOf(PERF_MARK);
    if (at < 0) continue;
    try {
      const r = JSON.parse(line.slice(at + PERF_MARK.length));
      if (
        r &&
        typeof r.test === 'string' &&
        Number.isFinite(r.value) &&
        Number.isFinite(r.limit) &&
        typeof r.unit === 'string'
      ) {
        found.push({ test: r.test, value: r.value, limit: r.limit, unit: r.unit });
      }
    } catch {
      // A line that only looks like a result is ignored.
    }
  }
  return found;
}

/**
 * Names that more than one result carries (the trend keys on the name).
 * @param {PerfResult[]} results
 */
export function duplicates(results) {
  const seen = new Set();
  const twice = new Set();
  for (const r of results) (seen.has(r.test) ? twice : seen).add(r.test);
  return [...twice];
}

/**
 * Results that did not meet their limit.
 * @param {PerfResult[]} results
 */
export function brokenLimits(results) {
  return results.filter((r) => !(r.value < r.limit));
}

/**
 * The median of each test over several runs.
 * @param {PerfResult[][]} runs
 * @returns {PerfResult[]}
 */
export function medians(runs) {
  /** @type {Map<string, PerfResult[]>} */
  const by = new Map();
  for (const run of runs) for (const r of run) by.set(r.test, [...(by.get(r.test) ?? []), r]);
  return [...by.values()].map((list) => {
    const sorted = [...list].sort((a, b) => a.value - b.value);
    const mid = sorted[sorted.length >> 1];
    return { ...mid };
  });
}

/**
 * Every `*.perf.test.ts` below `dir`, sorted.
 * @param {string} dir
 * @returns {string[]}
 */
export function findPerfFiles(dir = 'src') {
  /** @type {string[]} */
  const out = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...findPerfFiles(path));
    else if (name.endsWith('.perf.test.ts')) out.push(path);
  }
  return out.sort();
}

/**
 * `node scripts/ci/perf.mjs median a.json b.json c.json`: the median of each test over
 * several runs of `test:perf`, as JSON on stdout.
 * @param {string[]} paths
 */
function medianCommand(paths) {
  const runs = paths.map((p) => JSON.parse(readFileSync(p, 'utf8')));
  console.log(JSON.stringify(medians(runs), null, 2));
}

function main() {
  if (process.argv[2] === 'median') {
    medianCommand(process.argv.slice(3));
    return;
  }
  const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  const files = findPerfFiles().filter((f) => only.length === 0 || only.some((o) => f.includes(o)));
  /** @type {PerfResult[]} */
  const all = [];
  let failedFiles = 0;
  for (const file of files) {
    console.log(`perf: ${file}`);
    const run = spawnSync(
      'npx',
      ['vitest', 'run', file, '--no-file-parallelism', '--silent=false'],
      {
        encoding: 'utf8',
        env: { ...process.env, MC_PERF: '1' },
        maxBuffer: 64 * 1024 * 1024,
      },
    );
    const output = `${run.stdout}\n${run.stderr}`;
    all.push(...parseResults(output));
    if (run.status !== 0) {
      failedFiles++;
      console.log(output.split('\n').slice(-40).join('\n'));
    }
  }
  writeFileSync(RESULTS_FILE, JSON.stringify(all, null, 2) + '\n');
  for (const r of all) {
    console.log(`${r.test}: ${r.value} ${r.unit} (limit ${r.limit})`);
  }
  const broken = brokenLimits(all);
  const twice = duplicates(all);
  if (twice.length > 0) console.error(`perf: duplicate result names: ${twice.join(', ')}`);
  if (broken.length > 0 || failedFiles > 0 || twice.length > 0) {
    console.error(`perf: ${broken.length} broken limits, ${failedFiles} failed files`);
    process.exit(1);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
