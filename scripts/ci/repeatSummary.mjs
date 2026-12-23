// The result of a `repeat.yml` run: runs and failures per test over every shard's
// Playwright JSON report, as `repeat-results.json` and the job summary (Test 1c, 6.5).
// @ts-check
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/**
 * @typedef {{ status?: string, error?: { message?: string }, errors?: { message?: string }[] }} JsonResult
 * @typedef {{ projectName?: string, status?: string, results?: JsonResult[] }} JsonTest
 * @typedef {{ title?: string, file?: string, tests?: JsonTest[] }} JsonSpec
 * @typedef {{ title?: string, file?: string, specs?: JsonSpec[], suites?: JsonSuite[] }} JsonSuite
 * @typedef {{ suites?: JsonSuite[] }} JsonReport
 * @typedef {{ test: string, runs: number, failures: number, error: string | null,
 *   job: string | null }} RepeatRow
 */

/** @param {string} text */
function stripAnsi(text) {
  // eslint-disable-next-line no-control-regex
  return text.replace(/\u001b\[[0-9;]*m/g, '');
}

/**
 * The first non-empty line of a result's error.
 * @param {JsonResult | undefined} result
 */
export function firstErrorLine(result) {
  const message = result?.error?.message ?? result?.errors?.[0]?.message ?? '';
  const line = stripAnsi(message)
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l !== '');
  return line ?? null;
}

/**
 * Adds one shard's report to the rows (keyed by `e2e/<file> › <title>`).
 * @param {Map<string, RepeatRow>} rows
 * @param {JsonReport} report
 * @param {string | null} job the link of the shard's job
 */
export function addReport(rows, report, job) {
  /** @param {JsonSuite} suite @param {string[]} path @param {boolean} isFile */
  const walk = (suite, path, isFile) => {
    const inner = isFile ? path : [...path, suite.title ?? ''];
    for (const spec of suite.specs ?? []) {
      const file = (spec.file ?? suite.file ?? '').replace(/^e2e\//, '');
      const key = `e2e/${file} › ${[...inner, spec.title ?? ''].join(' › ')}`;
      for (const test of spec.tests ?? []) {
        if (test.status === 'skipped') continue;
        const row = rows.get(key) ?? { test: key, runs: 0, failures: 0, error: null, job: null };
        row.runs += 1;
        if (test.status !== 'expected') {
          row.failures += 1;
          if (row.error === null) {
            const results = test.results ?? [];
            row.error = firstErrorLine(results.find((r) => r.status !== 'passed'));
            row.job = job;
          }
        }
        rows.set(key, row);
      }
    }
    for (const child of suite.suites ?? []) walk(child, inner, false);
  };
  for (const fileSuite of report.suites ?? []) walk(fileSuite, [], true);
}

/**
 * Rows in reading order: failing tests first (most failures first), then by name.
 * @param {Map<string, RepeatRow>} rows
 */
export function sortedRows(rows) {
  return [...rows.values()].sort(
    (a, b) => b.failures - a.failures || (a.test < b.test ? -1 : a.test > b.test ? 1 : 0),
  );
}

/** @param {string} text */
function cell(text) {
  return text.replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

/**
 * The job summary in Markdown.
 * @param {readonly RepeatRow[]} rows
 * @param {{ ref: string, repeat: string, shards: number, missing: number[] }} info
 */
export function summaryMarkdown(rows, info) {
  const runs = rows.reduce((sum, r) => sum + r.runs, 0);
  const failures = rows.reduce((sum, r) => sum + r.failures, 0);
  const failing = rows.filter((r) => r.failures > 0);
  const lines = [
    '## Repeat measurement',
    '',
    `Ref \`${info.ref}\`, × ${info.repeat}, ${info.shards} shards: ${rows.length} tests, ` +
      `${runs} runs, **${failures} failures** in ${failing.length} tests.`,
  ];
  if (info.missing.length > 0) {
    lines.push('', `⚠ No report from shard ${info.missing.join(', ')}: those runs are missing.`);
  }
  lines.push(
    '',
    '| Test | Runs | Failures | First error | Job |',
    '| --- | ---: | ---: | --- | --- |',
  );
  for (const row of rows) {
    const job = row.job ? `[job](${row.job})` : '';
    lines.push(
      `| ${cell(row.test)} | ${row.runs} | ${row.failures} | ${cell(row.error ?? '')} | ${job} |`,
    );
  }
  return lines.join('\n') + '\n';
}

/**
 * The link of every shard's job, from the run's jobs (`gh api …/jobs`): name `repeat (i)`.
 * @param {{ jobs?: { name?: string, html_url?: string }[] } | null} data
 * @returns {Map<number, string>}
 */
export function jobLinks(data) {
  const links = new Map();
  for (const job of data?.jobs ?? []) {
    const match = /^repeat \((\d+)\)$/.exec(job.name ?? '');
    if (match && job.html_url) links.set(Number(match[1]), job.html_url);
  }
  return links;
}

/** @param {string} path */
function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
}

/** @param {string | undefined} text */
function readJsonText(text) {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

/**
 * Where shard `i`'s report lies. `download-artifact` unpacks a pattern's only match straight
 * into its folder, so a run with one shard has no `repeat-1/` (Chain 1).
 * @param {number} i @param {number} shards
 */
export function reportPath(i, shards) {
  return shards === 1 ? 'results/repeat.json' : `results/repeat-${i}/repeat.json`;
}

// Reads the shards' reports (`reportPath`) and `jobs.json`; writes `repeat-results.json` and
// the job summary. Exits 1 when a test failed or a shard has no report.
function main() {
  const matrix = readJsonText(process.env.SHARD_MATRIX);
  const shards = Array.isArray(matrix) ? matrix.length : 0;
  const links = jobLinks(readJson('jobs.json'));
  /** @type {Map<string, RepeatRow>} */
  const rows = new Map();
  const missing = [];
  for (let i = 1; i <= shards; i++) {
    const path = reportPath(i, shards);
    const report = existsSync(path) ? readJson(path) : null;
    if (!report) {
      missing.push(i);
      continue;
    }
    addReport(rows, report, links.get(i) ?? null);
  }
  const sorted = sortedRows(rows);
  const info = {
    ref: process.env.REF ?? '',
    repeat: process.env.REPEAT ?? '',
    shards,
    missing,
  };
  writeFileSync('repeat-results.json', JSON.stringify({ ...info, tests: sorted }, null, 1) + '\n');
  const markdown = summaryMarkdown(sorted, info);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
  process.stdout.write(markdown);
  if (missing.length > 0 || sorted.some((r) => r.failures > 0)) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
