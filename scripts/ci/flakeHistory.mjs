// Flake history: which tests failed in the CI runs of `ci.yml`, grouped by cause class, and
// which runs were green only after a re-run (the table of docs/test-1-plan.md, section 2).
// The pure functions read recorded JSON and log text; `--fetch` collects them with `gh api`.
// @ts-check
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/**
 * Cause classes (plan section 2): A heartbeat or reconnect under a starved page, B room
 * logic on the host's wall clock, C render, pixel or screenshot timing, D single cases,
 * perf = a wall-clock limit of a solo or slow unit test, unit = any other unit test. A pattern matches `file › title` of a test.
 * The first match wins; a test that matches none is "D".
 * @type {{ cls: string, pattern: RegExp }[]}
 */
export const CLASS_RULES = [
  { cls: 'A', pattern: /mpHarden\.spec\.ts.*AC14\.3/ },
  { cls: 'A', pattern: /mpMenus\.spec\.ts.*AC7\.4/ },
  { cls: 'A', pattern: /mpGathering\.spec\.ts.*AC9\.[89]/ },
  { cls: 'A', pattern: /mpFigure\.spec\.ts.*AC12\.4/ },
  { cls: 'A', pattern: /mpProgress\.spec\.ts.*AC8\.4/ },
  { cls: 'B', pattern: /mpHealth\.spec\.ts.*AC9\.8/ },
  { cls: 'C', pattern: /mpPlayers\.spec\.ts.*AC6\.2/ },
  { cls: 'C', pattern: /mpFigure\.spec\.ts.*AC12\.5/ },
  { cls: 'C', pattern: /mapLayers1?b?\.spec\.ts/ },
  { cls: 'C', pattern: /night\.spec\.ts.*AC8\.3/ },
  { cls: 'C', pattern: /chestHint\.spec\.ts.*AC7\.1/ },
  { cls: 'perf', pattern: /^(src|scripts)\/.*\.(solo|slow)\.test\.ts/ },
  { cls: 'unit', pattern: /^(src|scripts)\/.*\.test\.ts/ },
];

/**
 * @param {string} key `file › title`
 * @returns {string}
 */
export function classify(key) {
  for (const rule of CLASS_RULES) if (rule.pattern.test(key)) return rule.cls;
  return 'D';
}

// A Playwright list line of a failed test: `✘  18 [project] › e2e/x.spec.ts:164:1 › title (12s)`;
// a retry carries `(retry #1)` after the time. The numbered detail block repeats the title.
const PLAYWRIGHT_FAIL =
  /✘\s+\d+\s+\[[^\]]+\]\s+›\s+(e2e\/\S+?\.spec\.ts):\d+:\d+\s+›\s+(.+)\s+\(\d+(?:\.\d+)?(?:ms|s|m)\)\s*$/;
// Colour codes of a log line, built from the code point so the pattern holds no control character.
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');
// Vitest: ` FAIL  src/radar/scanCost.solo.test.ts > suite > test`.
const VITEST_FAIL = /\bFAIL\s+(\S+\.test\.ts)\s+>\s+(.+?)\s*$/;

/**
 * The tests named as failed in one job's log, each once, as `file › title`.
 * @param {string} log
 * @returns {string[]}
 */
export function failedTests(log) {
  const found = new Set();
  for (const line of log.split('\n')) {
    const play = PLAYWRIGHT_FAIL.exec(line);
    if (play) {
      found.add(`${play[1]} › ${play[2].replace(/\s+\(retry #\d+\)$/, '')}`);
      continue;
    }
    const unit = VITEST_FAIL.exec(line.replace(ANSI, ''));
    if (unit) found.add(`${unit[1]} › ${unit[2].replace(/\s+>\s+/g, ' › ')}`);
  }
  return [...found];
}

/**
 * @typedef {{ id: number, number: number, branch: string, attempt: number,
 *   conclusion: string | null, tests: string[] }} RunRecord
 * One record per finished run attempt: `tests` are the failed tests of its failed jobs.
 */

/**
 * Failures per test: how often, how often on `main`, and the class.
 * @param {readonly RunRecord[]} runs
 * @returns {{ test: string, cls: string, failures: number, onMain: number }[]}
 */
export function failuresPerTest(runs) {
  /** @type {Map<string, { failures: number, onMain: number }>} */
  const map = new Map();
  for (const run of runs) {
    if (run.conclusion !== 'failure') continue;
    for (const test of run.tests) {
      const entry = map.get(test) ?? { failures: 0, onMain: 0 };
      entry.failures += 1;
      if (run.branch === 'main') entry.onMain += 1;
      map.set(test, entry);
    }
  }
  return [...map]
    .map(([test, entry]) => ({ test, cls: classify(test), ...entry }))
    .sort((a, b) => b.failures - a.failures || a.test.localeCompare(b.test));
}

/**
 * Run numbers whose attempt 1 failed and whose last attempt is green: red once, then
 * green after a manual re-run, with no change in the code.
 * @param {readonly RunRecord[]} runs
 * @returns {{ number: number, branch: string, tests: string[] }[]}
 */
export function rerunFirstAttempts(runs) {
  /** @type {Map<number, RunRecord[]>} */
  const byNumber = new Map();
  for (const run of runs) byNumber.set(run.number, [...(byNumber.get(run.number) ?? []), run]);
  const out = [];
  for (const [number, attempts] of byNumber) {
    attempts.sort((a, b) => a.attempt - b.attempt);
    const first = attempts[0];
    const last = attempts[attempts.length - 1];
    if (attempts.length > 1 && first.conclusion === 'failure' && last.conclusion === 'success') {
      out.push({ number, branch: first.branch, tests: first.tests });
    }
  }
  return out.sort((a, b) => a.number - b.number);
}

/**
 * The Markdown report: failures per class and test, re-run first attempts, and the share
 * of finished `main` runs that failed.
 * @param {readonly RunRecord[]} runs
 * @returns {string}
 */
export function report(runs) {
  const lines = ['## Flake history', ''];
  const finished = runs.filter((run) => run.attempt === 1 || run.conclusion);
  const mainRuns = finished.filter((run) => run.branch === 'main' && run.conclusion);
  const mainRed = mainRuns.filter((run) => run.conclusion === 'failure').length;
  lines.push(
    `Runs: ${runs.length}; finished \`main\` runs: ${mainRuns.length}, failed ${mainRed}.`,
  );
  lines.push('', '| Class | Test | Failures | On main |', '| --- | --- | ---: | ---: |');
  const rows = failuresPerTest(runs).sort((a, b) => a.cls.localeCompare(b.cls));
  for (const row of rows) {
    lines.push(`| ${row.cls} | ${row.test} | ${row.failures} | ${row.onMain} |`);
  }
  const reruns = rerunFirstAttempts(runs);
  lines.push('', `### Green only after a re-run (${reruns.length})`, '');
  for (const run of reruns) {
    lines.push(`- #${run.number} (${run.branch}): ${run.tests.join('; ') || 'no test named'}`);
  }
  return lines.join('\n') + '\n';
}

/**
 * @param {string[]} args
 * @returns {string}
 */
function gh(args) {
  return execFileSync('gh', ['api', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
}

/**
 * Collects the records of the runs `from`..`to` (run numbers) of ci.yml with their failed
 * tests. Needs `gh` and read access to Actions.
 * @param {string} repo `owner/name`
 * @param {number} from
 * @param {number} to
 * @returns {RunRecord[]}
 */
export function fetchRuns(repo, from, to) {
  /** @type {RunRecord[]} */
  const records = [];
  for (let page = 1; page <= 10; page++) {
    const body = JSON.parse(
      gh([`repos/${repo}/actions/workflows/ci.yml/runs?per_page=100&page=${page}`]),
    );
    const runs = body.workflow_runs ?? [];
    if (runs.length === 0) break;
    for (const run of runs) {
      if (run.run_number < from || run.run_number > to || run.status !== 'completed') continue;
      for (let attempt = 1; attempt <= run.run_attempt; attempt++) {
        const url = `repos/${repo}/actions/runs/${run.id}/attempts/${attempt}`;
        const info = JSON.parse(gh([url]));
        /** @type {string[]} */
        let tests = [];
        if (info.conclusion === 'failure') {
          const jobs = JSON.parse(gh([`${url}/jobs?per_page=100`])).jobs ?? [];
          for (const job of jobs) {
            if (job.conclusion !== 'failure' || job.name === 'CI result') continue;
            try {
              tests.push(...failedTests(gh([`repos/${repo}/actions/jobs/${job.id}/logs`])));
            } catch {
              // Logs expire after 90 days; the run still counts as failed.
            }
          }
          tests = [...new Set(tests)];
        }
        records.push({
          id: run.id,
          number: run.run_number,
          branch: run.head_branch,
          attempt,
          conclusion: info.conclusion,
          tests,
        });
      }
    }
  }
  return records;
}

function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--fetch') {
    // --fetch <owner/name> <from> <to> <out.json>
    const [, repo, from, to, out] = args;
    const records = fetchRuns(repo, Number(from), Number(to));
    writeFileSync(out, JSON.stringify(records, null, 1) + '\n');
    return;
  }
  if (!args[0]) {
    console.error(
      'usage: node scripts/ci/flakeHistory.mjs <runs.json> | --fetch <repo> <from> <to> <out>',
    );
    process.exit(2);
  }
  process.stdout.write(report(JSON.parse(readFileSync(args[0], 'utf8'))));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
