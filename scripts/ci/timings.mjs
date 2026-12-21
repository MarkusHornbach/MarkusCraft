// CI timing tools: the `report` job's summary from the shards' Playwright JSON; with --refresh,
// `e2e/timings.json` (median seconds per test over several reports, the data that sizes the gate's
// and the nightly's shards); `testSeconds` answers what one test costs, with the defaults of a
// test the file does not know.
// @ts-check
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** How many of the slowest tests the summary lists. */
const SLOWEST = 20;

/**
 * @typedef {{ duration?: number, shardIndex?: number, status?: string }} JsonResult
 * @typedef {{ projectName?: string, status?: string, timeout?: number,
 *   annotations?: { type?: string }[],
 *   results?: JsonResult[] }} JsonTest
 * @typedef {{ title?: string, file?: string, tags?: string[], tests?: JsonTest[] }} JsonSpec
 * @typedef {{ title?: string, file?: string, specs?: JsonSpec[], suites?: JsonSuite[] }} JsonSuite
 * @typedef {{ suites?: JsonSuite[], stats?: { duration?: number } }} JsonReport
 * @typedef {{ project: string, file: string, title: string, durationMs: number,
 *   status: string, shard: number | null, lastMs: number, tags: string[],
 *   outcomes: string[], timeoutMs: number, designSkip: boolean }} TestTime
 */

/**
 * One entry per test and project, with the time of all its attempts. `shard` names the shard
 * of a report merged from one shard's blob alone; otherwise the shard comes from the JSON,
 * where it carries one (Playwright 1.63's merged JSON does not).
 * @param {JsonReport} report
 * @param {number | null} [shard]
 * @returns {TestTime[]}
 */
export function collectTests(report, shard = null) {
  /** @type {TestTime[]} */
  const tests = [];
  /**
   * @param {JsonSuite} suite
   * @param {string[]} path describe titles below the file
   * @param {boolean} isFile
   */
  const walk = (suite, path, isFile) => {
    const inner = isFile ? path : [...path, suite.title ?? ''];
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests ?? []) {
        const results = test.results ?? [];
        const last = results[results.length - 1];
        tests.push({
          project: test.projectName ?? '',
          file: spec.file ?? suite.file ?? '',
          title: [...inner, spec.title ?? ''].join(' › '),
          durationMs: results.reduce((sum, result) => sum + (result.duration ?? 0), 0),
          lastMs: last?.duration ?? 0,
          tags: spec.tags ?? [],
          outcomes: results.map((result) => result.status ?? ''),
          timeoutMs: test.timeout ?? 0,
          designSkip: (test.annotations ?? []).some(
            (note) => note.type === 'skip' || note.type === 'fixme',
          ),
          status: test.status ?? 'unknown',
          shard: shard ?? (typeof last?.shardIndex === 'number' ? last.shardIndex : null),
        });
      }
    }
    for (const child of suite.suites ?? []) walk(child, inner, false);
  };
  for (const fileSuite of report.suites ?? []) walk(fileSuite, [], true);
  return tests;
}

/**
 * Sums per key, in the order keys first appear.
 * @template T
 * @param {readonly TestTime[]} tests
 * @param {(test: TestTime) => T} keyOf
 * @returns {Map<T, { count: number, ms: number }>}
 */
function groupBy(tests, keyOf) {
  /** @type {Map<T, { count: number, ms: number }>} */
  const groups = new Map();
  for (const test of tests) {
    const key = keyOf(test);
    const group = groups.get(key) ?? { count: 0, ms: 0 };
    group.count += 1;
    group.ms += test.durationMs;
    groups.set(key, group);
  }
  return groups;
}

/** @param {number} ms */
function seconds(ms) {
  return `${Math.round(ms / 1000)}`;
}

/** @param {number} ms */
function minutes(ms) {
  return `${(ms / 60_000).toFixed(1)} min`;
}

/**
 * The Markdown summary: totals per project, test time per shard (where the JSON names the
 * shard), every spec longest first, the slowest tests and the tests that failed.
 * @param {readonly TestTime[]} tests
 * @returns {string}
 */
export function summarize(tests) {
  const projects = [...new Set(tests.map((test) => test.project))].sort();
  /** @param {string} project @param {string} status */
  const count = (project, status) =>
    tests.filter((test) => test.project === project && test.status === status).length;
  const lines = ['## Browser test timings', ''];
  lines.push('| Project | Tests | Passed | Failed | Flaky | Skipped | Test time |');
  lines.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const project of projects) {
    const own = tests.filter((test) => test.project === project);
    const ms = own.reduce((sum, test) => sum + test.durationMs, 0);
    lines.push(
      `| ${project} | ${own.length} | ${count(project, 'expected')} | ` +
        `${count(project, 'unexpected')} | ${count(project, 'flaky')} | ` +
        `${count(project, 'skipped')} | ${minutes(ms)} |`,
    );
  }

  const sharded = tests.filter((test) => test.shard !== null);
  if (sharded.length > 0) {
    lines.push('', '### Test time per shard', '');
    lines.push('| Project | Shard | Tests | Test time |', '| --- | ---: | ---: | ---: |');
    const shards = [...groupBy(sharded, (test) => `${test.project}\u0000${test.shard}`)];
    shards.sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }));
    for (const [key, group] of shards) {
      const [project, shard] = key.split('\u0000');
      lines.push(`| ${project} | ${shard} | ${group.count} | ${minutes(group.ms)} |`);
    }
  }

  lines.push('', '### Specs, longest first', '');
  lines.push('| Project | Spec | Tests | Seconds |', '| --- | --- | ---: | ---: |');
  const specs = [...groupBy(tests, (test) => `${test.project}\u0000${test.file}`)];
  specs.sort(([a, x], [b, y]) => y.ms - x.ms || a.localeCompare(b));
  for (const [key, group] of specs) {
    const [project, file] = key.split('\u0000');
    lines.push(`| ${project} | ${file} | ${group.count} | ${seconds(group.ms)} |`);
  }

  lines.push('', `### The ${SLOWEST} slowest tests`, '');
  lines.push('| Seconds | Project | Spec | Test |', '| ---: | --- | --- | --- |');
  const slowest = [...tests].sort((a, b) => b.durationMs - a.durationMs).slice(0, SLOWEST);
  for (const test of slowest) {
    lines.push(`| ${seconds(test.durationMs)} | ${test.project} | ${test.file} | ${test.title} |`);
  }

  const failed = tests.filter((test) => test.status === 'unexpected' || test.status === 'flaky');
  if (failed.length > 0) {
    lines.push('', '### Failed or flaky tests', '');
    lines.push('| Project | Shard | Spec | Test | Status |', '| --- | ---: | --- | --- | --- |');
    for (const test of failed) {
      lines.push(
        `| ${test.project} | ${test.shard ?? '–'} | ${test.file} | ${test.title} | ${test.status} |`,
      );
    }
  }
  return lines.join('\n') + '\n';
}

/**
 * The command line's reports: `<n>=<path>` is the report of shard n alone, a plain path a
 * report whose shards are unknown (or carried in the JSON).
 * @param {readonly string[]} args
 * @returns {{ shard: number | null, path: string }[]}
 */
export function parseReportArgs(args) {
  return args.map((arg) => {
    const match = /^(\d+)=(.+)$/.exec(arg);
    return match ? { shard: Number(match[1]), path: match[2] } : { shard: null, path: arg };
  });
}

/**
 * @typedef {{ project: string, file: string, title: string, seconds: number }} TimedTest
 * @typedef {{ file: string, title: string, seconds: number }} TimingPattern
 * @typedef {{ generated: string, reports: number,
 *   defaults: { game: number, multiplayer: number }, patterns: TimingPattern[],
 *   tests: TimedTest[] }} Timings
 */

/** What a test missing from `e2e/timings.json` counts as (seconds), per project. */
export const DEFAULT_SECONDS = { game: 60, multiplayer: 120 };

/** @param {number[]} values */
function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * The timings file from several merged reports: per test the median of its last attempt's
 * duration over the reports in which it passed (a test that never passed keeps its slowest
 * duration, so a hang is not hidden). The `patterns` of the old file stay: they cost a family of
 * generated tests that no report has yet.
 * @param {readonly JsonReport[]} reports
 * @param {string} generated an ISO date
 * @param {Timings | null} [previous]
 * @returns {Timings}
 */
export function buildTimings(reports, generated, previous = null) {
  /** @type {Map<string, { project: string, file: string, title: string, ok: number[], bad: number[] }>} */
  const seen = new Map();
  for (const report of reports) {
    for (const test of collectTests(report)) {
      const key = `${test.project}\u0000${test.file}\u0000${test.title}`;
      const entry = seen.get(key) ?? {
        project: test.project,
        file: test.file,
        title: test.title,
        ok: [],
        bad: [],
      };
      if (test.status === 'skipped') continue;
      (test.status === 'expected' || test.status === 'flaky' ? entry.ok : entry.bad).push(
        test.lastMs,
      );
      seen.set(key, entry);
    }
  }
  const tests = [...seen.values()]
    .map((entry) => ({
      project: entry.project,
      file: entry.file,
      title: entry.title,
      seconds: Math.round(median(entry.ok.length > 0 ? entry.ok : entry.bad) / 100) / 10,
    }))
    .sort(
      (a, b) =>
        a.project.localeCompare(b.project) ||
        a.file.localeCompare(b.file) ||
        a.title.localeCompare(b.title),
    );
  return {
    generated,
    reports: reports.length,
    defaults: DEFAULT_SECONDS,
    patterns: previous?.patterns ?? [],
    tests,
  };
}

/**
 * What one test costs: its median, else the first matching pattern, else the project default.
 * @param {Timings} timings
 * @param {{ project: string, file: string, title: string }} test
 * @returns {number}
 */
export function testSeconds(timings, test) {
  const known = timings.tests.find(
    (t) => t.project === test.project && t.file === test.file && t.title === test.title,
  );
  if (known) return known.seconds;
  for (const pattern of timings.patterns) {
    if (pattern.file === test.file && new RegExp(pattern.title).test(test.title)) {
      return pattern.seconds;
    }
  }
  return test.project === 'multiplayer' ? timings.defaults.multiplayer : timings.defaults.game;
}

/**
 * Whole days between the file's date and `today` (both ISO dates).
 * @param {Timings} timings
 * @param {string} today
 */
export function timingsAgeDays(timings, today) {
  return Math.floor((Date.parse(today) - Date.parse(timings.generated)) / 86_400_000);
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--refresh') {
    // --refresh <merged.json>...: rewrites e2e/timings.json from the given merged reports.
    const files = args.slice(1);
    if (files.length === 0) {
      console.error('usage: node scripts/ci/timings.mjs --refresh <merged.json>...');
      process.exit(2);
    }
    /** @type {Timings | null} */
    let previous = null;
    try {
      previous = JSON.parse(readFileSync('e2e/timings.json', 'utf8'));
    } catch {
      // The first file has no predecessor.
    }
    const today = new Date().toISOString().slice(0, 10);
    const reports = files.map((file) => JSON.parse(readFileSync(file, 'utf8')));
    const built = buildTimings(reports, today, previous);
    // Tests the suite no longer has (renamed, removed) drop out.
    const { listTests } = await import('./specList.mjs');
    const current = new Set(listTests().map((t) => `${t.project}\u0000${t.file}\u0000${t.title}`));
    built.tests = built.tests.filter((t) =>
      current.has(`${t.project}\u0000${t.file}\u0000${t.title}`),
    );
    writeFileSync('e2e/timings.json', JSON.stringify(built) + '\n');
    console.log(`e2e/timings.json: ${reports.length} report(s); run prettier on it`);
    return;
  }
  const reports = parseReportArgs(args);
  if (reports.length === 0) {
    console.error(
      'usage: node scripts/ci/timings.mjs [<shard>=]<report.json>... | --refresh <report.json>...',
    );
    process.exit(2);
  }
  const tests = reports.flatMap(({ shard, path }) =>
    collectTests(JSON.parse(readFileSync(path, 'utf8')), shard),
  );
  process.stdout.write(summarize(tests));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
