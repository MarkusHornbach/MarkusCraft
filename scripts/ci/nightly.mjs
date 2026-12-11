// The nightly's logic (docs/test-tiers.md): `plan` decides whether the run is needed and what
// the flake hunt covers; `status` writes the issue "Nightly status" from the jobs' results.
// The pure functions are tested on recorded JSON; only the `gh` calls need a network.
// @ts-check
import { execFileSync } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { pathToFileURL } from 'node:url';
import { titlePattern } from './quarantine.mjs';
import { collectTests } from './timings.mjs';

export const ISSUE_TITLE = 'Nightly status';
export const ISSUE_LABEL = 'nightly';

/** A test flaky this many times within `CANDIDATE_DAYS` becomes a quarantine candidate. */
export const CANDIDATE_COUNT = 2;
export const CANDIDATE_DAYS = 7;

/**
 * The SHA of the last nightly, recorded in the issue body as `<!-- nightly-sha: … -->`.
 * @param {string | null | undefined} body
 */
export function parseSha(body) {
  const match = /<!-- nightly-sha: ([0-9a-f]{7,40}) -->/.exec(body ?? '');
  return match ? match[1] : null;
}

/**
 * The ISO time of the last nightly, `<!-- nightly-date: … -->`.
 * @param {string | null | undefined} body
 */
export function parseDate(body) {
  const match = /<!-- nightly-date: (\S+) -->/.exec(body ?? '');
  return match ? match[1] : null;
}

/**
 * The ids of the CI runs whose flaky lists an earlier nightly already collected,
 * `<!-- nightly-runs: 1,2,3 -->` in the issue body.
 * @param {string | null | undefined} body
 * @returns {Set<string>}
 */
export function parseRuns(body) {
  const match = /<!-- nightly-runs: ([\d,]*) -->/.exec(body ?? '');
  return new Set(match ? match[1].split(',').filter(Boolean) : []);
}

/**
 * The flaky rows of runs no earlier nightly collected: a run that completed after the last
 * collection is still new, whatever its start time.
 * @template {{ runId: string }} T
 * @param {readonly T[]} rows
 * @param {ReadonlySet<string>} seen
 * @returns {T[]}
 */
export function newRows(rows, seen) {
  return rows.filter((row) => !seen.has(row.runId));
}

/**
 * Whether the run goes on. The schedule (or a dispatch that simulates it) skips when `main`
 * has not moved since the last nightly; any other dispatch always runs.
 * @param {{ event: string, simulate: boolean, lastSha: string | null, mainSha: string }} run
 */
export function decideRun({ event, simulate, lastSha, mainSha }) {
  const scheduled = event === 'schedule' || simulate;
  return !(scheduled && lastSha !== null && lastSha === mainSha);
}

/**
 * Tests flaky at least `CANDIDATE_COUNT` times within `CANDIDATE_DAYS` before `now`.
 * @param {readonly { test: string, run: string, date: string }[]} flaky one row per flaky pass
 * @param {string} now ISO time
 * @returns {{ test: string, count: number, runs: string[] }[]}
 */
export function flakyCandidates(flaky, now) {
  const from = Date.parse(now) - CANDIDATE_DAYS * 86_400_000;
  /** @type {Map<string, string[]>} */
  const byTest = new Map();
  for (const row of flaky) {
    if (Date.parse(row.date) < from) continue;
    byTest.set(row.test, [...(byTest.get(row.test) ?? []), row.run]);
  }
  return [...byTest]
    .filter(([, runs]) => runs.length >= CANDIDATE_COUNT)
    .map(([test, runs]) => ({ test, count: runs.length, runs }))
    .sort((a, b) => b.count - a.count || a.test.localeCompare(b.test));
}

/**
 * A spec file path as it may reach a shell command line.
 * @param {string} file
 */
export function isSpecFile(file) {
  return /^e2e\/[\w.-]+\.spec\.ts$/.test(file);
}

/**
 * What the flake hunt runs: whole spec files (changed on `main` since the last nightly) and
 * single tests (flaky since then, plus the dispatch list), each `file › title`.
 * @param {{ changedSpecs: readonly string[], flaky: readonly string[], listed: readonly string[],
 *   exists?: (file: string) => boolean }} input `exists` drops specs this checkout lacks
 * @returns {{ changed: string[], files: string[], grep: string }} `files` and `grep` belong
 *   together: the spec files of the single tests, and one pattern for their titles
 */
export function huntPlan({ changedSpecs, flaky, listed, exists = () => true }) {
  const tests = [...new Set([...flaky, ...listed])].filter((test) => test.includes(' › '));
  const changed = changedSpecs.filter((file) => isSpecFile(file) && exists(file));
  const files = new Set();
  const patterns = [];
  for (const test of tests) {
    const at = test.indexOf(' › ');
    const file = test.slice(0, at);
    if (!isSpecFile(file) || !exists(file)) continue;
    files.add(file);
    patterns.push(titlePattern(file.slice(4), test.slice(at + 3)));
  }
  return {
    changed: [...new Set(changed)].sort(),
    files: [...files].sort(),
    grep: patterns.join('|'),
  };
}

/**
 * Pass rates per test (`file › title`) of a Playwright JSON report run with --repeat-each.
 * @param {Parameters<typeof collectTests>[0]} report
 * @returns {{ test: string, passed: number, runs: number }[]}
 */
export function passRates(report) {
  /** @type {Map<string, { passed: number, runs: number }>} */
  const map = new Map();
  for (const test of collectTests(report)) {
    if (test.status === 'skipped') continue;
    const key = `e2e/${test.file.replace(/^e2e\//, '')} › ${test.title}`;
    const entry = map.get(key) ?? { passed: 0, runs: 0 };
    entry.runs += 1;
    if (test.status === 'expected') entry.passed += 1;
    map.set(key, entry);
  }
  return [...map].map(([test, entry]) => ({ test, ...entry }));
}

/** How many nightly medians the trend keeps per test, and the change that is flagged. */
export const PERF_KEEP = 14;
export const PERF_FLAG = 0.2;

/**
 * @typedef {{ unit: string, values: number[] }} PerfSeries
 * @typedef {{ test: string, value: number, limit: number, unit: string }} PerfMedian
 * @typedef {{ test: string, value: number, limit: number, unit: string, base: number | null,
 *   change: number | null, flagged: boolean }} PerfRow
 */

/**
 * The trend block of an issue body: the JSON in the fenced block after "Perf trend".
 * @param {string | undefined} body
 * @returns {Record<string, PerfSeries>}
 */
export function parsePerfTrend(body) {
  const at = (body ?? '').indexOf('### Perf trend');
  if (at < 0) return {};
  const match = /```json\n([\s\S]*?)\n```/.exec((body ?? '').slice(at));
  if (!match) return {};
  try {
    const data = JSON.parse(match[1]);
    return data && typeof data.perf === 'object' && !Array.isArray(data.perf) ? data.perf : {};
  } catch {
    return {};
  }
}

/** @param {number[]} values */
function medianOf(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[sorted.length >> 1];
}

/**
 * Adds tonight's medians to the series (the last `PERF_KEEP` stay) and compares each with
 * the median of the nights before it; above +20 % a row is flagged. Tests that no longer
 * report drop out of the trend.
 * @param {Record<string, PerfSeries>} previous
 * @param {PerfMedian[]} tonight
 * @returns {{ series: Record<string, PerfSeries>, rows: PerfRow[] }}
 */
export function perfTrend(previous, tonight) {
  /** @type {Record<string, PerfSeries>} */
  const series = {};
  /** @type {PerfRow[]} */
  const rows = [];
  for (const r of tonight) {
    const before = previous[r.test]?.values ?? [];
    const base = before.length > 0 ? medianOf(before) : null;
    // A base of zero cannot be compared: the first rows of a new test have none.
    const change = base !== null && base > 0 ? r.value / base - 1 : null;
    rows.push({ ...r, base, change, flagged: change !== null && change > PERF_FLAG });
    series[r.test] = { unit: r.unit, values: [...before, r.value].slice(-PERF_KEEP) };
  }
  return { series, rows };
}

/** @param {number} n */
function fixed(n) {
  return n === 0 ? '0' : n >= 100 ? n.toFixed(0) : n >= 1 ? n.toFixed(2) : n.toPrecision(3);
}

/**
 * @typedef {{ name: string, result: string, failing: string[] }} TierResult
 * @typedef {{ date: string, sha: string, collectedRuns?: string[], runUrl: string, gate: string, tiers: TierResult[],
 *   flaky: { test: string, count: number, runs: string[] }[],
 *   quarantine: { test: string, since: string, passed: number, runs: number }[],
 *   perf?: { result: string, rows: PerfRow[], series: Record<string, PerfSeries> } }} NightlyData
 */

/** @param {number} passed @param {number} runs */
function rate(passed, runs) {
  return runs === 0 ? 'not run' : `${passed}/${runs}`;
}

/**
 * The issue body: SHA and date markers first, then one section per part of the status.
 * @param {NightlyData} data
 * @returns {string}
 */
export function issueBody(data) {
  const lines = [
    `<!-- nightly-sha: ${data.sha} -->`,
    `<!-- nightly-date: ${data.date} -->`,
    `<!-- nightly-runs: ${(data.collectedRuns ?? []).join(',')} -->`,
    '',
    `Last run: ${data.date.slice(0, 16).replace('T', ' ')} UTC, \`${data.sha.slice(0, 7)}\`, [run](${data.runUrl}).`,
    '',
    '### Status per tier',
    '',
    '| Tier | Result |',
    '| --- | --- |',
    `| Gate (latest \`ci.yml\` run on \`main\`) | ${data.gate} |`,
    ...data.tiers.map((tier) => `| ${tier.name} | ${tier.result} |`),
    `| Perf (\`npm run test:perf\`) | ${data.perf?.result ?? 'no result'} |`,
    '',
    '### Failing tests',
    '',
  ];
  const failing = data.tiers.flatMap((tier) => tier.failing.map((test) => `${tier.name}: ${test}`));
  lines.push(...(failing.length > 0 ? failing.map((f) => `- ${f}`) : ['None.']));
  lines.push('', '### Flaky in the last 7 days', '');
  if (data.flaky.length === 0) lines.push('None.');
  for (const row of data.flaky) {
    const mark = row.count >= CANDIDATE_COUNT ? ' **quarantine candidate**' : '';
    lines.push(
      `- ${row.test}: ${row.count}× (runs ${row.runs.map((run) => `#${run}`).join(', ')})${mark}`,
    );
  }
  lines.push('', '### Perf trend', '');
  const perf = data.perf;
  if (!perf || perf.rows.length === 0) {
    lines.push('No result tonight.');
  } else {
    lines.push(
      'Median of three runs; the change is against the median of the last nights (flagged above +20 %).',
      '',
      '| Test | Median | Limit | Change |',
      '| --- | ---: | ---: | ---: |',
    );
    for (const row of perf.rows) {
      const change =
        row.change === null
          ? 'new'
          : `${row.change >= 0 ? '+' : ''}${(row.change * 100).toFixed(0)} %`;
      lines.push(
        `| ${row.test} | ${fixed(row.value)} ${row.unit} | ${fixed(row.limit)} | ${change}${row.flagged ? ' ⚠' : ''} |`,
      );
    }
  }
  lines.push('', '```json', JSON.stringify({ perf: perf?.series ?? {} }), '```');
  lines.push('', '### Quarantine', '');
  if (data.quarantine.length === 0) {
    lines.push('Empty.');
  } else {
    lines.push('| Test | Since | Passed |', '| --- | --- | ---: |');
    for (const row of data.quarantine) {
      lines.push(`| ${row.test} | ${row.since} | ${rate(row.passed, row.runs)} |`);
    }
  }
  return lines.join('\n') + '\n';
}

/**
 * One tier's result from a Playwright JSON report (null: the job produced none).
 * @param {string} name
 * @param {Parameters<typeof collectTests>[0] | null} report
 * @returns {TierResult}
 */
export function tierResult(name, report, job = 'success') {
  // A job that failed, was cancelled or was skipped (its upstream failed) without a report is red, never "nothing to run".
  if (report === null) {
    const lost = job === 'failure' || job === 'cancelled' || job === 'skipped';
    return {
      name,
      result: lost ? `red (job ${job}, no report)` : 'nothing to run or no result',
      failing: [],
    };
  }
  const tests = collectTests(report).filter((test) => test.status !== 'skipped');
  const failing = [
    ...new Set(
      tests
        .filter((test) => test.status === 'unexpected' || test.status === 'flaky')
        .map((test) => `e2e/${test.file.replace(/^e2e\//, '')} › ${test.title}`),
    ),
  ];
  const result =
    tests.length === 0
      ? 'nothing ran'
      : failing.length === 0
        ? `green (${tests.length} runs)`
        : `red (${failing.length} failing)`;
  // A shard that died after the others reported leaves the merged report incomplete.
  const lost = job === 'failure' || job === 'cancelled' || job === 'skipped';
  return {
    name,
    result: lost && failing.length === 0 ? `red (job ${job}; ${result})` : result,
    failing,
  };
}

/**
 * @param {string[]} args
 * @returns {string}
 */
function gh(args) {
  return execFileSync('gh', ['api', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
}

/** @param {string} repo @returns {{ number: number, body: string } | null} */
function findIssue(repo) {
  const issues = JSON.parse(
    gh([`repos/${repo}/issues?labels=${ISSUE_LABEL}&state=all&per_page=10`]),
  );
  const issue = issues.find(
    (/** @type {{ title: string, pull_request?: unknown }} */ item) =>
      item.title === ISSUE_TITLE && !item.pull_request,
  );
  return issue ? { number: issue.number, body: issue.body ?? '' } : null;
}

/** @param {string} name @param {string} value */
function setOutput(name, value) {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
  console.log(`${name}=${value}`);
}

/**
 * The flaky.json files of the `ci.yml` runs of the last `CANDIDATE_DAYS` days, one row per
 * flaky pass, and the ids of every completed run seen (the next nightly skips those for its
 * hunt, whatever time they completed at).
 * @param {string} repo
 * @returns {{ rows: { test: string, run: string, runId: string, date: string }[], runIds: string[] }}
 */
function collectFlaky(repo) {
  /** @type {{ test: string, run: string, runId: string, date: string }[]} */
  const rows = [];
  const oldest = Date.now() - CANDIDATE_DAYS * 86_400_000;
  /** @type {{ id: number, run_number: number, created_at: string }[]} */
  const runs = [];
  for (let page = 1; page <= 30; page++) {
    const batch =
      JSON.parse(
        gh([
          `repos/${repo}/actions/workflows/ci.yml/runs?per_page=100&status=completed&page=${page}`,
        ]),
      ).workflow_runs ?? [];
    runs.push(...batch);
    // Newest first: stop once a page reaches back past the window.
    if (batch.length < 100 || Date.parse(batch[batch.length - 1].created_at) < oldest) break;
  }
  mkdirSync('nightly-tmp', { recursive: true });
  const inWindow = runs.filter((run) => Date.parse(run.created_at) >= oldest);
  for (const run of inWindow) {
    try {
      const arts =
        JSON.parse(gh([`repos/${repo}/actions/runs/${run.id}/artifacts?name=e2e-timings`]))
          .artifacts ?? [];
      if (arts.length === 0) continue;
      const zip = `nightly-tmp/${run.id}.zip`;
      execFileSync('sh', [
        '-c',
        `gh api repos/${repo}/actions/artifacts/${arts[0].id}/zip > ${zip}`,
      ]);
      const json = execFileSync('unzip', ['-p', zip, 'flaky.json'], { encoding: 'utf8' });
      for (const row of JSON.parse(json)) {
        rows.push({
          test: row.test,
          run: String(run.run_number),
          runId: String(run.id),
          date: run.created_at,
        });
      }
    } catch {
      // An expired artifact or a run without flaky.json counts as no flaky test.
    }
  }
  return { rows, runIds: inWindow.map((run) => String(run.id)) };
}

function plan() {
  const repo = process.env.GH_REPO ?? '';
  const event = process.env.GITHUB_EVENT_NAME ?? '';
  const simulate = process.env.INPUT_SIMULATE === 'true';
  const issue = findIssue(repo);
  const lastSha = parseSha(issue?.body ?? '');
  // The checked-out commit: main's head on the schedule, the branch's on a dispatch, so a
  // dispatch that simulates the schedule can skip on a branch too.
  const mainSha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const run = decideRun({ event, simulate, lastSha, mainSha });
  const repeat = Number(process.env.INPUT_REPEAT) > 0 ? Number(process.env.INPUT_REPEAT) : 10;
  setOutput('run', String(run));
  setOutput('sha', mainSha);
  setOutput('repeat', String(repeat));
  if (!run) return;
  const collected = collectFlaky(repo);
  const flakyRows = collected.rows;
  /** @type {string[]} */
  let changed = [];
  if (lastSha) {
    try {
      changed = execFileSync('git', ['diff', '--name-only', lastSha, 'HEAD', '--', 'e2e/'], {
        encoding: 'utf8',
      })
        .split('\n')
        // A deleted spec is in the diff but not in the checkout.
        .filter((file) => file.endsWith('.spec.ts') && existsSync(file));
    } catch {
      // The last nightly's commit is gone (a force-push): no changed specs.
    }
  }
  const listed = (process.env.INPUT_HUNT ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const fresh = newRows(flakyRows, parseRuns(issue?.body));
  const hunt = huntPlan({
    changedSpecs: changed,
    flaky: fresh.map((row) => row.test),
    listed,
    exists: existsSync,
  });
  setOutput('hunt_changed', hunt.changed.join(' '));
  setOutput('hunt_files', hunt.files.join(' '));
  setOutput('hunt_grep', hunt.grep ? 'true' : 'false');
  writeFileSync(
    'nightly-plan.json',
    JSON.stringify({ flaky: flakyRows, runIds: collected.runIds, hunt, grep: hunt.grep }, null, 1),
  );
  // The pattern goes through a file: titles hold quotes and spaces.
  writeFileSync('hunt-grep.txt', hunt.grep);
}

/** @param {string | undefined} text @returns {Record<string, any>} */
function readJsonString(text) {
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}

/** @param {string} path @returns {any} */
function readJsonOrNull(path) {
  try {
    return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
  } catch {
    return null;
  }
}

/**
 * The Playwright JSON reports of every artifact folder `<root>/<prefix>*` as one (a job may
 * write several, and the quarantine job runs in shards); null when there are none.
 * @param {string} root
 * @param {string} prefix
 */
function mergedReports(root, prefix) {
  if (!existsSync(root)) return null;
  const suites = readdirSync(root)
    .filter((dir) => dir.startsWith(prefix))
    .flatMap((dir) =>
      readdirSync(`${root}/${dir}`)
        .filter((name) => name.endsWith('.json'))
        .flatMap((name) => readJsonOrNull(`${root}/${dir}/${name}`)?.suites ?? []),
    );
  return suites.length > 0 ? { suites } : null;
}

function status() {
  const repo = process.env.GH_REPO ?? '';
  const now = new Date().toISOString();
  const planned = readJsonOrNull('results/result-plan/nightly-plan.json') ?? { flaky: [] };
  const quarantineList = readJsonOrNull('tests/quarantine.json') ?? [];
  // The conclusions of the jobs before `status` (`toJSON(needs)` of the workflow).
  /** @type {Record<string, string>} */
  const jobs = {};
  for (const [name, job] of Object.entries(readJsonString(process.env.NEEDS))) {
    jobs[name] = job?.result ?? 'unknown';
  }
  const quarantineReport = mergedReports('results', 'result-quarantine-');
  const rates = quarantineReport ? passRates(quarantineReport) : [];
  const gateRuns =
    JSON.parse(
      gh([`repos/${repo}/actions/workflows/ci.yml/runs?branch=main&per_page=5&status=completed`]),
    ).workflow_runs ?? [];
  const gate = gateRuns[0] ? `${gateRuns[0].conclusion} (#${gateRuns[0].run_number})` : 'no run';
  const tiers = [
    tierResult(
      'e2e-nightly (`@nightly` tests)',
      readJsonOrNull('results/result-e2e-nightly/e2e-nightly.json'),
      jobs['e2e-nightly'],
    ),
    tierResult('Quarantine × repeat', quarantineReport, jobs.quarantine),
    tierResult('Flake hunt', mergedReports('results', 'result-flake-hunt'), jobs['flake-hunt']),
  ];
  const perfMedians = readJsonOrNull('results/result-perf/perf-median.json');
  const perfRun = jobs.perf;
  const trend = Array.isArray(perfMedians)
    ? perfTrend(parsePerfTrend(findIssue(repo)?.body), perfMedians)
    : { series: parsePerfTrend(findIssue(repo)?.body), rows: [] };
  const broken = Array.isArray(perfMedians)
    ? perfMedians.filter((r) => !(r.value < r.limit)).length
    : 0;
  const perfResult = !Array.isArray(perfMedians)
    ? perfRun === 'failure' || perfRun === 'cancelled' || perfRun === 'skipped'
      ? `red (job ${perfRun}, no result)`
      : 'nothing to run or no result'
    : broken > 0 || perfRun === 'failure'
      ? `red (${broken} limits broken)`
      : `green (${perfMedians.length} tests, ${trend.rows.filter((r) => r.flagged).length} flagged)`;
  const data = {
    perf: { result: perfResult, ...trend },
    date: now,
    sha: process.env.GITHUB_SHA ?? '',
    runUrl: `${process.env.GITHUB_SERVER_URL}/${repo}/actions/runs/${process.env.GITHUB_RUN_ID}`,
    gate,
    tiers,
    // Only the last seven days count for the issue; the older rows served the hunt plan.
    flaky: tally(
      planned.flaky.filter(
        (/** @type {{ date: string }} */ row) =>
          Date.parse(row.date) >= Date.parse(now) - CANDIDATE_DAYS * 86_400_000,
      ),
    ),
    quarantine: quarantineList.map((/** @type {{ test: string, since: string }} */ entry) => {
      const found = rates.find((row) => row.test === entry.test);
      return {
        test: entry.test,
        since: entry.since,
        passed: found?.passed ?? 0,
        runs: found?.runs ?? 0,
      };
    }),
  };
  // A nightly whose build failed tested nothing: no SHA is recorded, so the next
  // scheduled run does not skip that commit.
  const incomplete = Object.values(jobs).some(
    (result) => result === 'skipped' || result === 'cancelled',
  );
  const sha = incomplete ? 'incomplete' : process.env.NIGHTLY_SHA || data.sha;
  const body = issueBody({ ...data, sha, collectedRuns: planned.runIds ?? [] });
  writeFileSync('nightly-body.md', body);
  const issue = findIssue(repo);
  if (issue) {
    gh(['-X', 'PATCH', `repos/${repo}/issues/${issue.number}`, '-F', 'body=@nightly-body.md']);
  } else {
    gh([
      '-X',
      'POST',
      `repos/${repo}/issues`,
      '-f',
      `title=${ISSUE_TITLE}`,
      '-F',
      'body=@nightly-body.md',
      '-f',
      `labels[]=${ISSUE_LABEL}`,
    ]);
  }
}

/**
 * Every flaky test of the window with its count and runs, most often first.
 * @param {readonly { test: string, run: string }[]} rows
 */
export function tally(rows) {
  /** @type {Map<string, string[]>} */
  const map = new Map();
  for (const row of rows) map.set(row.test, [...(map.get(row.test) ?? []), row.run]);
  return [...map]
    .map(([test, runs]) => ({ test, count: runs.length, runs }))
    .sort((a, b) => b.count - a.count || a.test.localeCompare(b.test));
}

function main() {
  const command = process.argv[2];
  if (command === 'plan') plan();
  else if (command === 'status') status();
  else {
    console.error('usage: node scripts/ci/nightly.mjs plan | status');
    process.exit(2);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
