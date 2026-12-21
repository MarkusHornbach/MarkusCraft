// The nightly's logic (docs/test-tiers.md): `plan` decides whether the run is needed, packs the
// whole browser suite into shards and plans the bounded repeat; `args` hands one shard its files
// and pattern; `status` writes the issue "Nightly status" from the jobs' results. The pure
// functions are tested on recorded JSON; only the `gh` calls need a network.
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
import { readQuarantine } from './quarantine.mjs';
import { pack, packEven, shardArgs } from './select.mjs';
import { collectTests, testSeconds, timingsAgeDays } from './timings.mjs';

export const ISSUE_TITLE = 'Nightly status';
export const ISSUE_LABEL = 'nightly';

/** Test-seconds one nightly suite shard holds, by project (about 20 minutes of wall time). */
export const NIGHTLY_CAPACITY_SECONDS = { game: 1500, multiplayer: 900 };

/** The bounded repeat: test-seconds in all (each test counted once per repeat) over two shards. */
export const REPEAT_BUDGET_SECONDS = 3600;
export const REPEAT_SHARDS = 2;

/** More tests that did not run in one shard than this are named by their spec files. */
export const NOT_RUN_GROUP = 3;

/** The longest the "Too long" table gets. */
export const TOO_LONG_ROWS = 30;

/** A test is "too long" when its slowest night exceeds this share of its timeout. */
export const TOO_LONG_SHARE = 1 / 3;

/** How many nights the slowest durations keep. */
export const SLOWEST_KEEP = 7;

/**
 * @typedef {{ project: string, file: string, title: string, tags?: string[] }} Test
 * @typedef {import('./timings.mjs').Timings} Timings
 */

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
 * The tests that failed in the last nightly's suite, `<!-- nightly-failed: [...] -->`. The JSON
 * keeps `--` out of the comment (`\u002d`).
 * @param {string | null | undefined} body
 * @returns {string[]}
 */
export function parseFailed(body) {
  const match = /<!-- nightly-failed: (\[.*\]) -->/.exec(body ?? '');
  if (!match) return [];
  try {
    const list = JSON.parse(match[1]);
    return Array.isArray(list) ? list.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

/** @param {readonly string[]} failed */
export function failedMarker(failed) {
  return `<!-- nightly-failed: ${JSON.stringify(failed).replace(/-/g, '\\u002d')} -->`;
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

/** @param {Test} test */
const nameOf = (test) => `e2e/${test.file} › ${test.title}`;

/**
 * The whole suite in shards: every test that is not quarantined, `@nightly` ones included.
 * @param {readonly Test[]} tests
 * @param {Timings} timings
 * @param {ReadonlySet<string>} quarantined `e2e/<file> › <title>` names
 */
export function suitePlan(tests, timings, quarantined) {
  const candidates = tests.filter((test) => !quarantined.has(nameOf(test)));
  const shards = pack(candidates, timings, NIGHTLY_CAPACITY_SECONDS);
  return shards.map((shard) => ({
    id: shard.id,
    project: shard.project,
    seconds: Math.round(shard.seconds),
    count: shard.tests.length,
    ...shardArgs(shard, candidates),
    names: shard.tests.map(nameOf),
  }));
}

/**
 * The bounded repeat. In order: tests that failed in the last nightly's suite, the tests of spec
 * files changed on `main` since (newest change first), the dispatch's list. Each test is counted
 * `repeat` times against the budget; what does not fit is "not hunted".
 * @param {{ tests: readonly Test[], timings: Timings, quarantined: ReadonlySet<string>,
 *   failed: readonly string[], changedSpecs: readonly string[], listed: readonly string[],
 *   repeat: number, budgetSeconds?: number, shards?: number }} input
 */
export function repeatPlan(input) {
  const { tests, timings, quarantined, repeat } = input;
  const budget = input.budgetSeconds ?? REPEAT_BUDGET_SECONDS;
  const candidates = tests.filter((test) => !quarantined.has(nameOf(test)));
  /** @type {Map<string, Test>} */
  const wanted = new Map();
  /** @param {Test} test */
  const want = (test) => {
    if (!wanted.has(nameOf(test))) wanted.set(nameOf(test), test);
  };
  for (const name of input.failed) candidates.filter((test) => nameOf(test) === name).forEach(want);
  for (const spec of input.changedSpecs) {
    candidates.filter((test) => `e2e/${test.file}` === spec).forEach(want);
  }
  for (const name of input.listed) {
    const whole = candidates.filter((test) => `e2e/${test.file}` === name);
    (whole.length > 0 ? whole : candidates.filter((test) => nameOf(test) === name)).forEach(want);
  }
  /** @type {Test[]} */
  const chosen = [];
  /** @type {string[]} */
  const notHunted = [];
  let used = 0;
  for (const test of wanted.values()) {
    const cost = testSeconds(timings, test) * repeat;
    if (used + cost <= budget) {
      chosen.push(test);
      used += cost;
    } else {
      notHunted.push(nameOf(test));
    }
  }
  const shards = packEven(chosen, timings, input.shards ?? REPEAT_SHARDS).map((shard) => ({
    id: shard.id,
    project: 'mixed',
    seconds: Math.round(shard.seconds * repeat),
    count: shard.tests.length,
    ...shardArgs(shard, candidates),
  }));
  return { shards, notHunted, seconds: Math.round(used), count: chosen.length };
}

/** The classes of an outcome in the suite's report. */
export const FAILURE_KINDS = ['failed', 'timed out', 'cut off', 'did not run'];

/**
 * How one test ended: `passed`, `skipped` (by design), or a failure kind.
 * @param {import('./timings.mjs').TestTime} test
 */
export function outcomeOf(test) {
  if (test.status === 'expected' || test.status === 'flaky') return 'passed';
  if (test.status === 'skipped') return test.designSkip ? 'skipped' : 'did not run';
  if (test.outcomes.includes('timedOut')) return 'timed out';
  if (test.outcomes.includes('interrupted')) return 'cut off';
  return 'failed';
}

/**
 * The suite's failures, from the shards' reports and the plan: every failed, timed-out, cut-off
 * and did-not-run test with its duration and shard, and for a shard without a report the specs it
 * was given. A planned test missing from a shard's report counts as "did not run".
 * @param {readonly { id: number, project: string, names: string[] }[]} shards the plan
 * @param {ReadonlyMap<number, Parameters<typeof collectTests>[0] | null>} reports per shard
 * @returns {{ failing: { test: string, kind: string, seconds: number, shard: number }[],
 *   noReport: { shard: number, specs: string[] }[], ran: number }}
 */
export function suiteOutcome(shards, reports) {
  /** @type {{ test: string, kind: string, seconds: number, shard: number }[]} */
  const failing = [];
  /** @type {{ shard: number, specs: string[] }[]} */
  const noReport = [];
  let ran = 0;
  for (const shard of shards) {
    const report = reports.get(shard.id) ?? null;
    if (report === null) {
      const specs = [...new Set(shard.names.map((name) => name.split(' › ')[0]))].sort();
      noReport.push({ shard: shard.id, specs });
      continue;
    }
    const seen = new Set();
    for (const test of collectTests(report)) {
      const name = `e2e/${test.file.replace(/^e2e\//, '')} › ${test.title}`;
      seen.add(name);
      const kind = outcomeOf(test);
      if (kind === 'passed') ran += 1;
      if (FAILURE_KINDS.includes(kind)) {
        failing.push({
          test: name,
          kind,
          seconds: Math.round(test.durationMs / 1000),
          shard: shard.id,
        });
      }
    }
    for (const name of shard.names) {
      if (!seen.has(name))
        failing.push({ test: name, kind: 'did not run', seconds: 0, shard: shard.id });
    }
  }
  return { failing, noReport, ran };
}

/**
 * Tests that failed in the suite and passed every run of the bounded repeat.
 * @param {readonly string[]} failedInSuite
 * @param {readonly { test: string, passed: number, runs: number }[]} rates the repeat's pass rates
 */
export function unstableTests(failedInSuite, rates) {
  return failedInSuite.filter((name) => {
    const row = rates.find((rate) => rate.test === name);
    return row !== undefined && row.runs > 0 && row.passed === row.runs;
  });
}

/**
 * Slowest durations (seconds) of the last nights per test, and the tests whose slowest is above
 * a third of their timeout. Only tests above a fifth of the timeout are kept, so the issue stays
 * small.
 * @param {Record<string, number[]>} previous
 * @param {readonly import('./timings.mjs').TestTime[]} tonight
 * @returns {{ series: Record<string, number[]>, tooLong: { test: string, slowest: number,
 *   timeout: number }[] }}
 */
export function slowTrend(previous, tonight) {
  /** @type {Record<string, number[]>} */
  const series = {};
  /** @type {{ test: string, slowest: number, timeout: number }[]} */
  const tooLong = [];
  /** @type {Map<string, { seconds: number, timeout: number }>} */
  const measured = new Map();
  for (const test of tonight) {
    if (test.status === 'skipped' || test.timeoutMs <= 0) continue;
    const name = `e2e/${test.file.replace(/^e2e\//, '')} › ${test.title}`;
    const seconds = test.durationMs / 1000;
    const known = measured.get(name);
    if (!known || seconds > known.seconds) {
      measured.set(name, { seconds, timeout: test.timeoutMs / 1000 });
    }
  }
  for (const [name, { seconds, timeout }] of measured) {
    const values = [...(previous[name] ?? []), Math.round(seconds * 10) / 10].slice(-SLOWEST_KEEP);
    const slowest = Math.max(...values);
    if (slowest > timeout * TOO_LONG_SHARE) tooLong.push({ test: name, slowest, timeout });
    if (slowest > timeout * 0.2) series[name] = values;
  }
  tooLong.sort(
    (a, b) => b.slowest / b.timeout - a.slowest / a.timeout || a.test.localeCompare(b.test),
  );
  return { series, tooLong };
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
 * The JSON block of an issue body after "Perf trend": the perf series and the slowest durations.
 * @param {string | undefined} body
 * @returns {{ perf: Record<string, PerfSeries>, slowest: Record<string, number[]> }}
 */
export function parseTrendBlock(body) {
  const at = (body ?? '').indexOf('### Perf trend');
  const empty = { perf: {}, slowest: {} };
  if (at < 0) return empty;
  const match = /```json\n([\s\S]*?)\n```/.exec((body ?? '').slice(at));
  if (!match) return empty;
  try {
    const data = JSON.parse(match[1]);
    return {
      perf: data && typeof data.perf === 'object' && !Array.isArray(data.perf) ? data.perf : {},
      slowest:
        data && typeof data.slowest === 'object' && !Array.isArray(data.slowest)
          ? data.slowest
          : {},
    };
  } catch {
    return empty;
  }
}

/** @param {string | undefined} body */
export function parsePerfTrend(body) {
  return parseTrendBlock(body).perf;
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
 * @typedef {{ name: string, result: string }} TierResult
 * @typedef {{ date: string, sha: string, runUrl: string, gate: string, tiers: TierResult[],
 *   failing: { test: string, kind: string, seconds: number, shard: number, url: string }[],
 *   noReport: { job: string, specs: string[], url: string }[],
 *   unstable: string[], tooLong: { test: string, slowest: number, timeout: number }[],
 *   notHunted: string[], timings: { generated: string, ageDays: number },
 *   quarantine: { test: string, since: string, passed: number, runs: number }[],
 *   perf?: { rows: PerfRow[], series: Record<string, PerfSeries> },
 *   slowest: Record<string, number[]> }} NightlyData
 */

/** @param {number} passed @param {number} runs */
function rate(passed, runs) {
  return runs === 0 ? 'not run' : `${passed}/${runs}`;
}

/**
 * The issue body: markers first, then one section per part of the status.
 * @param {NightlyData} data
 * @returns {string}
 */
export function issueBody(data) {
  const lines = [
    `<!-- nightly-sha: ${data.sha} -->`,
    `<!-- nightly-date: ${data.date} -->`,
    // A test that did not run is not "failed": the repeat takes only what ran and broke.
    failedMarker([
      ...new Set(data.failing.filter((row) => row.kind !== 'did not run').map((row) => row.test)),
    ]),
    '',
    `Last run: ${data.date.slice(0, 16).replace('T', ' ')} UTC, \`${data.sha.slice(0, 7)}\`, [run](${data.runUrl}).`,
    '',
    '### Status per tier',
    '',
    '| Tier | Result |',
    '| --- | --- |',
    `| Gate (latest \`ci.yml\` run on \`main\`) | ${data.gate} |`,
    ...data.tiers.map((tier) => `| ${tier.name} | ${tier.result} |`),
    '',
    '### Failing tests',
    '',
  ];
  if (data.failing.length === 0 && data.noReport.length === 0) lines.push('None.');
  // A shard cut off by its globalTimeout leaves dozens of tests that did not run: one line each
  // for the shard keeps the issue under GitHub's size limit; every other failure has its own.
  /** @type {Map<number, typeof data.failing>} */
  const notRun = new Map();
  for (const row of data.failing) {
    if (row.kind === 'did not run') notRun.set(row.shard, [...(notRun.get(row.shard) ?? []), row]);
  }
  for (const row of data.failing) {
    if (row.kind === 'did not run' && (notRun.get(row.shard)?.length ?? 0) > NOT_RUN_GROUP)
      continue;
    lines.push(
      `- ${row.test}: **${row.kind}**, ${row.seconds} s ([shard ${row.shard}](${row.url}))`,
    );
  }
  for (const [shard, rows] of [...notRun].sort((a, b) => a[0] - b[0])) {
    if (rows.length <= NOT_RUN_GROUP) continue;
    /** @type {Map<string, number>} */
    const specs = new Map();
    for (const row of rows) {
      const file = row.test.split(' › ')[0];
      specs.set(file, (specs.get(file) ?? 0) + 1);
    }
    const names = [...specs].map(([file, n]) => `${file.replace(/^e2e\//, '')} (${n})`).join(', ');
    lines.push(
      `- [shard ${shard}](${rows[0].url}): **${rows.length} tests did not run** (the shard was cut off or stopped early): ${names}`,
    );
  }
  for (const job of data.noReport) {
    lines.push(
      `- ${job.url ? `[job without a report](${job.url})` : 'job without a report'}: its specs ${job.specs.join(', ')}`,
    );
  }
  lines.push('', '### Unstable', '');
  lines.push(
    ...(data.unstable.length > 0
      ? [
          'Failed in the suite, passed every run of the repeat: a cause to find, or quarantine.',
          ...data.unstable.map((name) => `- ${name}`),
        ]
      : ['None.']),
  );
  lines.push('', '### Too long', '');
  if (data.tooLong.length === 0) {
    lines.push('None.');
  } else {
    lines.push(
      'Slowest night above a third of the timeout: split the test or speed it up.',
      '',
      '| Test | Slowest | Timeout |',
      '| --- | ---: | ---: |',
      ...data.tooLong
        .slice(0, TOO_LONG_ROWS)
        .map((row) => `| ${row.test} | ${row.slowest} s | ${row.timeout} s |`),
    );
    if (data.tooLong.length > TOO_LONG_ROWS) {
      lines.push('', `… and ${data.tooLong.length - TOO_LONG_ROWS} more.`);
    }
  }
  if (data.notHunted.length > 0) {
    lines.push('', '### Not hunted', '', 'Did not fit the repeat budget:');
    lines.push(...data.notHunted.slice(0, 40).map((name) => `- ${name}`));
    if (data.notHunted.length > 40) lines.push(`- … ${data.notHunted.length - 40} more`);
  }
  lines.push(
    '',
    '### Timings',
    '',
    `\`e2e/timings.json\` is from ${data.timings.generated} (${data.timings.ageDays} days old${data.timings.ageDays > 7 ? ': refresh it with `node scripts/ci/timings.mjs --refresh <suite report>…`' : ''}).`,
  );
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
  lines.push(
    '',
    '```json',
    JSON.stringify({ perf: perf?.series ?? {}, slowest: data.slowest }),
    '```',
  );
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
 * A job's tier line: its conclusion decides, with a note.
 * @param {string} name
 * @param {string | undefined} job the job's result in `needs`
 * @param {string} [green] what green says
 * @returns {TierResult}
 */
export function jobTier(name, job, green = 'green') {
  if (job === 'success') return { name, result: green };
  if (job === undefined || job === 'skipped') return { name, result: 'did not run' };
  return { name, result: `red (job ${job})` };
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
 * The spec files changed on `main` since a commit, newest change first.
 * @param {string} since
 * @returns {string[]}
 */
export function changedSpecsSince(since) {
  const out = execFileSync(
    'git',
    ['log', '--name-only', '--format=@@', `${since}..HEAD`, '--', 'e2e/*.spec.ts'],
    { encoding: 'utf8' },
  );
  return [
    ...new Set(out.split('\n').filter((line) => /^e2e\/[\w.-]+\.spec\.ts$/.test(line))),
  ].filter((file) => existsSync(file));
}

async function plan() {
  const repo = process.env.GH_REPO ?? '';
  const event = process.env.GITHUB_EVENT_NAME ?? '';
  const simulate = process.env.INPUT_SIMULATE === 'true';
  const issue = findIssue(repo);
  const lastSha = parseSha(issue?.body ?? '');
  // The checked-out commit: main's head on the schedule, the branch's on a dispatch, so a
  // dispatch that simulates the schedule can skip on a branch too.
  const mainSha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const run = decideRun({ event, simulate, lastSha, mainSha });
  const repeat = Number(process.env.INPUT_REPEAT) > 0 ? Number(process.env.INPUT_REPEAT) : 3;
  const quarantineRepeat =
    Number(process.env.INPUT_QUARANTINE_REPEAT) > 0
      ? Number(process.env.INPUT_QUARANTINE_REPEAT)
      : 10;
  setOutput('run', String(run));
  setOutput('sha', mainSha);
  setOutput('repeat', String(repeat));
  setOutput('quarantine_repeat', String(quarantineRepeat));
  if (!run) return;
  const { listTests } = await import('./specList.mjs');
  const tests = listTests();
  const timings = JSON.parse(readFileSync('e2e/timings.json', 'utf8'));
  const quarantined = new Set(readQuarantine().map((entry) => entry.test));
  let changedSpecs = /** @type {string[]} */ ([]);
  if (lastSha) {
    try {
      changedSpecs = changedSpecsSince(lastSha);
    } catch {
      // The last nightly's commit is gone (a force-push): no changed specs.
    }
  }
  const listed = (process.env.INPUT_HUNT ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const suite = suitePlan(tests, timings, quarantined);
  const repeatShards = repeatPlan({
    tests,
    timings,
    quarantined,
    failed: parseFailed(issue?.body),
    changedSpecs,
    listed,
    repeat,
  });
  setOutput(
    'suite_matrix',
    JSON.stringify(suite.map((shard) => ({ shard: shard.id, project: shard.project }))),
  );
  setOutput(
    'repeat_matrix',
    JSON.stringify(
      repeatShards.shards.map((shard) => ({ shard: shard.id, project: shard.project })),
    ),
  );
  const today = new Date().toISOString().slice(0, 10);
  writeFileSync(
    'nightly-plan.json',
    JSON.stringify(
      {
        sha: mainSha,
        suite,
        repeat: repeatShards,
        timings: { generated: timings.generated, ageDays: timingsAgeDays(timings, today) },
      },
      null,
      1,
    ),
  );
}

/** `args <suite|repeat> <shard>`: the files and the pattern of one shard, into two files. */
function args() {
  const [, , , kind, id] = process.argv;
  const plan = JSON.parse(readFileSync('plan/nightly-plan.json', 'utf8'));
  const shards = kind === 'repeat' ? plan.repeat.shards : plan.suite;
  const shard = shards.find((/** @type {{ id: number }} */ item) => item.id === Number(id));
  if (!shard) {
    console.error(`no ${kind} shard ${id} in the plan`);
    process.exit(1);
  }
  writeFileSync('shard-files.txt', shard.files.join('\n') + '\n');
  writeFileSync('shard-grep.txt', shard.grep);
  console.log(`${kind} shard ${id}: ${shard.files.length} spec file(s), ${shard.count} test(s)`);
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

/**
 * The jobs of this run from the API: name to URL, for the links of the issue.
 * @param {string} repo
 * @returns {Map<string, string>}
 */
function jobUrls(repo) {
  /** @type {Map<string, string>} */
  const urls = new Map();
  try {
    const jobs = JSON.parse(
      gh([`repos/${repo}/actions/runs/${process.env.GITHUB_RUN_ID}/jobs?per_page=100`]),
    ).jobs;
    for (const job of jobs) urls.set(job.name, job.html_url);
  } catch {
    // Links are a courtesy.
  }
  return urls;
}

function status() {
  const repo = process.env.GH_REPO ?? '';
  const now = new Date().toISOString();
  const planned = readJsonOrNull('results/result-plan/nightly-plan.json') ?? {
    suite: [],
    repeat: { shards: [], notHunted: [] },
    timings: { generated: 'unknown', ageDays: 0 },
  };
  const quarantineList = readJsonOrNull('tests/quarantine.json') ?? [];
  // The conclusions of the jobs before `status` (`toJSON(needs)` of the workflow).
  /** @type {Record<string, string>} */
  const jobs = {};
  for (const [name, job] of Object.entries(readJsonString(process.env.NEEDS))) {
    jobs[name] = job?.result ?? 'unknown';
  }
  const urls = jobUrls(repo);
  const previousBody = findIssue(repo)?.body;

  /** @type {Map<number, any>} */
  const suiteReports = new Map();
  /** @type {import('./timings.mjs').TestTime[]} */
  const suiteTests = [];
  for (const shard of planned.suite) {
    const report = readJsonOrNull(`results/result-suite-${shard.id}/suite-${shard.id}.json`);
    suiteReports.set(shard.id, report);
    if (report) suiteTests.push(...collectTests(report));
  }
  const outcome = suiteOutcome(planned.suite, suiteReports);
  const jobUrlOf = (/** @type {number} */ id) =>
    [...urls].find(([name]) => name.includes(`suite (${id}`))?.[1] ??
    `${process.env.GITHUB_SERVER_URL}/${repo}/actions/runs/${process.env.GITHUB_RUN_ID}`;
  const failing = outcome.failing.map((row) => ({ ...row, url: jobUrlOf(row.shard) }));
  const noReport = outcome.noReport.map((row) => ({
    job: `suite ${row.shard}`,
    specs: row.specs,
    url: jobUrlOf(row.shard),
  }));

  const repeatReport = mergedReports('results', 'result-repeat-');
  const repeatRates = repeatReport ? passRates(repeatReport) : [];
  const unstable = unstableTests([...new Set(failing.map((row) => row.test))], repeatRates);
  const quarantineReport = mergedReports('results', 'result-quarantine-');
  const rates = quarantineReport ? passRates(quarantineReport) : [];

  const gateRuns =
    JSON.parse(
      gh([`repos/${repo}/actions/workflows/ci.yml/runs?branch=main&per_page=5&status=completed`]),
    ).workflow_runs ?? [];
  const gate = gateRuns[0] ? `${gateRuns[0].conclusion} (#${gateRuns[0].run_number})` : 'no run';

  const trend = parseTrendBlock(previousBody);
  const slow = slowTrend(trend.slowest, suiteTests);
  const perfMedians = readJsonOrNull('results/result-perf/perf-median.json');
  const perfRun = jobs.perf;
  const perfSeries = Array.isArray(perfMedians)
    ? perfTrend(trend.perf, perfMedians)
    : { series: trend.perf, rows: [] };
  const broken = Array.isArray(perfMedians)
    ? perfMedians.filter((r) => !(r.value < r.limit)).length
    : 0;
  const perfResult = !Array.isArray(perfMedians)
    ? perfRun === 'failure' || perfRun === 'cancelled' || perfRun === 'skipped'
      ? `red (job ${perfRun}, no result)`
      : 'nothing to run or no result'
    : broken > 0 || perfRun === 'failure'
      ? `red (${broken} limits broken)`
      : `green (${perfMedians.length} tests, ${perfSeries.rows.filter((r) => r.flagged).length} flagged)`;

  const suiteLines =
    failing.length === 0 && noReport.length === 0
      ? `green (${outcome.ran} tests, no retries)`
      : `red (${new Set(failing.map((row) => row.test)).size} failing${noReport.length > 0 ? `, ${noReport.length} job(s) without a report` : ''})`;
  const repeatRan = repeatRates.reduce((sum, row) => sum + row.runs, 0);
  const repeatFailed = repeatRates.filter((row) => row.passed < row.runs).length;
  const tiers = [
    { name: 'Suite (every browser test once, no retries)', result: suiteLines },
    jobTier('Coverage (85 %, every unit file)', jobs.coverage),
    jobTier('Brakes (`npm run test:brakes`)', jobs.brakes),
    { name: 'Perf (`npm run test:perf`)', result: perfResult },
    quarantineReport === null
      ? jobTier('Quarantine × repeat', jobs.quarantine, 'nothing to run')
      : (() => {
          // A quarantined test that still fails is expected to show here: the table below has
          // each test's pass rate, and an entry leaves the list only at 10 of 10.
          const low = rates.filter((row) => row.passed < row.runs);
          return {
            name: 'Quarantine × repeat',
            result:
              low.length === 0
                ? `green (${rates.reduce((sum, row) => sum + row.runs, 0)} runs)`
                : `${low.length} of ${rates.length} tests below ${low[0].runs}/${low[0].runs} (see the table)`,
          };
        })(),
    planned.repeat.shards.length === 0
      ? { name: 'Repeat (bounded)', result: 'nothing to repeat' }
      : repeatReport === null
        ? jobTier('Repeat (bounded)', jobs.repeat, 'nothing to repeat')
        : {
            name: 'Repeat (bounded)',
            result:
              jobs.repeat === 'success' || repeatFailed > 0
                ? repeatFailed > 0
                  ? `red (${repeatFailed} of ${repeatRates.length} tests failed a run)`
                  : `green (${repeatRan} runs)`
                : `red (job ${jobs.repeat})`,
          },
    jobTier('Unused references', jobs.references),
  ];
  const data = {
    date: now,
    sha: process.env.GITHUB_SHA ?? '',
    runUrl: `${process.env.GITHUB_SERVER_URL}/${repo}/actions/runs/${process.env.GITHUB_RUN_ID}`,
    gate,
    tiers,
    failing,
    noReport,
    unstable,
    tooLong: slow.tooLong,
    notHunted: planned.repeat.notHunted ?? [],
    timings: planned.timings,
    perf: perfSeries,
    slowest: slow.series,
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
  const incomplete = Object.entries(jobs).some(
    ([name, result]) => (result === 'skipped' && name !== 'repeat') || result === 'cancelled',
  );
  const sha = incomplete ? 'incomplete' : process.env.NIGHTLY_SHA || data.sha;
  const body = issueBody({ ...data, sha });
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
  mkdirSync('nightly-tmp', { recursive: true });
}

async function main() {
  const command = process.argv[2];
  if (command === 'plan') await plan();
  else if (command === 'args') args();
  else if (command === 'status') status();
  else {
    console.error('usage: node scripts/ci/nightly.mjs plan | args <suite|repeat> <shard> | status');
    process.exit(2);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
