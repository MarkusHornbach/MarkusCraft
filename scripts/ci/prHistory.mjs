// Evidence for the Test 2 plan: the pull-request-side counts of docs/test-2-plan.md, section 2,
// recomputed from the Actions API, and the replay fixture `tests/replay-11.json` (the attempts
// whose own change broke a test, with the files the pull request had changed at that point).
// `--collect` reads GitHub through the `gh` CLI and rewrites the fixture; without it the fixture
// is read (run `npx prettier --write tests/replay-11.json` after a collect), so the counts are reproducible offline. Pure parts: unit-tested in prHistory.test.ts.
// @ts-check
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** The pull requests of the brief (PR #98 changed a skill only and has no browser run). */
export const PULL_REQUESTS = [94, 95, 96, 97, 99, 100, 101, 102, 103, 104, 105];

/** An attempt that ended within this many seconds was cancelled by the next push: it ran nothing. */
export const INSTANT_SECONDS = 60;

/**
 * @typedef {{ project: string, file: string, line: number, title: string,
 *   kind: 'timeout' | 'assertion' }} FailedTest
 * @typedef {{ pr: number, runId: number, runNumber: number, attempt: number, sha: string,
 *   conclusion: string, startedAt: string, endedAt: string, failed: FailedTest[],
 *   files?: string[] }} Attempt
 * @typedef {'green' | 'instant' | 'unrelated' | 'own'} AttemptClass
 */

/**
 * The failed tests named in one job log (Playwright's list reporter). Each failure block reads
 * `  N) [project] › e2e/file.spec.ts:12:3 › title`, then the first error line; a test timeout or
 * a timed-out wait is a `timeout`, anything else an `assertion` failure. A test that failed on
 * both tries is named once.
 * @param {string} log
 * @returns {FailedTest[]}
 */
export function parseFailures(log) {
  const lines = log.split('\n').map((line) => line.replace(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z ?/, ''));
  /** @type {Map<string, FailedTest>} */
  const found = new Map();
  for (let i = 0; i < lines.length; i++) {
    const head = /^\s+\d+\) \[([\w-]+)\] › (e2e\/[\w./-]+?):(\d+):\d+ › (.*?)\s*$/.exec(lines[i]);
    if (!head) continue;
    let message = '';
    for (let j = i + 1; j < Math.min(lines.length, i + 8); j++) {
      if (lines[j].trim() !== '') {
        message = lines[j].trim();
        break;
      }
    }
    // A timed-out wait inside a test ends in `Error: ... Timeout 30000ms exceeded`; the test
    // timeout can also come after the error line, so look at the next lines too.
    const window = lines.slice(i + 1, i + 6).join('\n');
    const kind = /Test timeout of|Timeout \d+ms exceeded|timed out/i.test(message + '\n' + window)
      ? 'timeout'
      : 'assertion';
    const key = `${head[1]}\u0000${head[2]}\u0000${head[4]}`;
    if (!found.has(key)) {
      found.set(key, {
        project: head[1],
        file: head[2],
        line: Number(head[3]),
        title: head[4],
        kind,
      });
    }
  }
  return [...found.values()];
}

/**
 * How one attempt counts. A green attempt is green. One that ended within a minute was cancelled
 * by the next push and ran nothing (instant, not counted). A red one is `own` when a test failed
 * on an assertion, so the change under test broke it; it is `unrelated` when it hit a time
 * limit (a test timeout, a job cut off) with no assertion failure.
 * @param {Attempt} attempt
 * @returns {AttemptClass}
 */
export function classifyAttempt(attempt) {
  if (attempt.conclusion === 'success') return 'green';
  const seconds = (Date.parse(attempt.endedAt) - Date.parse(attempt.startedAt)) / 1000;
  if (seconds <= INSTANT_SECONDS) return 'instant';
  return attempt.failed.some((test) => test.kind === 'assertion') ? 'own' : 'unrelated';
}

/**
 * The counts of the brief: attempts that ran (instant ones left out), green, red unrelated, red
 * own, re-runs (attempts after the first of a run) and the test-hours the counted attempts used.
 * @param {readonly Attempt[]} attempts
 */
export function tally(attempts) {
  const counts = { attempts: 0, green: 0, unrelated: 0, own: 0, instant: 0, reruns: 0, hours: 0 };
  for (const attempt of attempts) {
    const kind = classifyAttempt(attempt);
    if (attempt.attempt > 1) counts.reruns += 1;
    if (kind === 'instant') {
      counts.instant += 1;
      continue;
    }
    counts.attempts += 1;
    counts[kind] += 1;
    counts.hours += (Date.parse(attempt.endedAt) - Date.parse(attempt.startedAt)) / 3_600_000;
  }
  counts.hours = Math.round(counts.hours * 10) / 10;
  return counts;
}

/**
 * The self-inflicted failures: the attempts classified `own`, in PR and run order.
 * @param {readonly Attempt[]} attempts
 */
export function selfInflicted(attempts) {
  return attempts
    .filter((attempt) => classifyAttempt(attempt) === 'own')
    .sort((a, b) => a.pr - b.pr || a.runNumber - b.runNumber || a.attempt - b.attempt);
}

/**
 * @param {readonly Attempt[]} attempts
 * @returns {string}
 */
export function describe(attempts) {
  const t = tally(attempts);
  const lines = [
    `Attempts that ran: ${t.attempts} (${t.instant} more were cancelled within ${INSTANT_SECONDS} s)`,
    `Green: ${t.green}, red unrelated (time limits): ${t.unrelated}, red own (assertions): ${t.own}`,
    `Re-runs (attempt 2 or later): ${t.reruns}`,
    `Job time of the counted attempts (wall clock): ${t.hours} h`,
    '',
    'Self-inflicted failures:',
  ];
  for (const attempt of selfInflicted(attempts)) {
    const names = [...new Set(attempt.failed.map((test) => `${test.file} › ${test.title}`))];
    lines.push(`- PR #${attempt.pr}, run #${attempt.runNumber}: ${names.join('; ')}`);
  }
  return lines.join('\n');
}

/**
 * @param {string[]} args
 * @returns {unknown}
 */
function gh(args) {
  const out = execFileSync('gh', ['api', ...args], {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  });
  return out.trim() === '' ? null : JSON.parse(out);
}

/** @param {string} path */
function ghText(path) {
  return execFileSync('gh', ['api', path], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
}

/**
 * Every attempt of every CI run of the pull requests, from the Actions API.
 * @param {string} repo `owner/name`
 * @returns {Attempt[]}
 */
function collect(repo) {
  /** @type {Attempt[]} */
  const attempts = [];
  for (const pr of PULL_REQUESTS) {
    const info = /** @type {any} */ (gh([`repos/${repo}/pulls/${pr}`]));
    const commits = /** @type {any[]} */ (gh([`repos/${repo}/pulls/${pr}/commits?per_page=100`]));
    const base = commits[0].parents[0].sha;
    const to = info.merged_at ?? info.closed_at;
    const runs = /** @type {any} */ (
      gh([
        `repos/${repo}/actions/workflows/ci.yml/runs?branch=${info.head.ref}&event=pull_request&per_page=100`,
      ])
    ).workflow_runs.filter(
      (/** @type {any} */ run) => run.created_at >= info.created_at && run.created_at <= to,
    );
    for (const run of runs) {
      for (let n = 1; n <= run.run_attempt; n++) {
        const one = /** @type {any} */ (gh([`repos/${repo}/actions/runs/${run.id}/attempts/${n}`]));
        /** @type {Attempt} */
        const attempt = {
          pr,
          runId: run.id,
          runNumber: run.run_number,
          attempt: n,
          sha: one.head_sha,
          conclusion: one.conclusion,
          startedAt: one.run_started_at,
          endedAt: one.updated_at,
          failed: [],
        };
        if (one.conclusion !== 'success') {
          const jobs = /** @type {any} */ (
            gh([`repos/${repo}/actions/runs/${run.id}/attempts/${n}/jobs?per_page=100`])
          ).jobs;
          for (const job of jobs) {
            if (job.conclusion !== 'failure' && job.conclusion !== 'timed_out') continue;
            if (!/^e2e/.test(job.name)) continue;
            attempt.failed.push(
              ...parseFailures(ghText(`repos/${repo}/actions/jobs/${job.id}/logs`)),
            );
          }
          if (classifyAttempt(attempt) === 'own') {
            const diff = /** @type {any} */ (
              gh([`repos/${repo}/compare/${base}...${attempt.sha}`])
            );
            attempt.files = diff.files.map((/** @type {any} */ file) => file.filename).sort();
          }
        }
        attempts.push(attempt);
      }
    }
  }
  return attempts;
}

function main() {
  const args = process.argv.slice(2);
  const path = 'tests/replay-11.json';
  if (args[0] === '--collect') {
    const repo = args[1] ?? process.env.GH_REPO ?? 'MarkusHornbach/MarkusCraft';
    const attempts = collect(repo);
    writeFileSync(
      path,
      JSON.stringify({ repo, pullRequests: PULL_REQUESTS, attempts }, null, 2) + '\n',
    );
    console.log(describe(attempts));
    return;
  }
  const data = JSON.parse(readFileSync(args[0] ?? path, 'utf8'));
  console.log(describe(data.attempts));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
