// The `report` job's verdict on the gate's browser tests: every planned test must have run and
// passed. Names each failure, timeout, cut-off and test that did not run (a shard that wrote no
// report included), from the merged Playwright report and `gate-plan.json`.
// @ts-check
import { appendFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { suiteOutcome } from './nightly.mjs';

/**
 * @param {{ shards: { testNames: string[] }[] }} plan
 * @param {Parameters<typeof suiteOutcome>[1] extends ReadonlyMap<number, infer R> ? R : never} merged
 */
export function gateOutcome(plan, merged) {
  const names = plan.shards.flatMap((shard) => shard.testNames);
  return suiteOutcome([{ id: 1, project: 'gate', names }], new Map([[1, merged]]));
}

/**
 * The job summary: a table of what went wrong, or one line.
 * @param {ReturnType<typeof gateOutcome>} outcome
 * @param {number} planned
 */
export function gateSummary(outcome, planned) {
  const lines = ['## Browser tests of the gate', ''];
  if (outcome.failing.length === 0 && outcome.noReport.length === 0) {
    lines.push(`${outcome.ran} of ${planned} planned test(s) passed, none retried.`);
    return lines.join('\n') + '\n';
  }
  lines.push(
    `${outcome.ran} of ${planned} planned test(s) passed.`,
    '',
    '| Test | Outcome | Seconds |',
    '| --- | --- | ---: |',
  );
  for (const row of outcome.failing) {
    lines.push(`| ${row.test.replace(/\|/g, '\\|')} | ${row.kind} | ${row.seconds} |`);
  }
  for (const job of outcome.noReport)
    lines.push(`| (no report) ${job.specs.join(', ')} | no report | 0 |`);
  return lines.join('\n') + '\n';
}

function main() {
  const [planPath, mergedPath] = process.argv.slice(2);
  const plan = JSON.parse(readFileSync(planPath, 'utf8'));
  let merged = null;
  try {
    merged = JSON.parse(readFileSync(mergedPath, 'utf8'));
  } catch {
    // No report at all: every planned test is named as not run.
  }
  const outcome = gateOutcome(plan, merged);
  /** @type {{ testNames: string[] }[]} */
  const shards = plan.shards;
  const planned = shards.reduce((sum, shard) => sum + shard.testNames.length, 0);
  const text = gateSummary(outcome, planned);
  process.stdout.write(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  if (outcome.failing.length > 0 || outcome.noReport.length > 0) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
