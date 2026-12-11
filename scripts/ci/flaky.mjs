// The flaky tests of a merged Playwright JSON report (tests that passed only on a retry):
// a Markdown list for the job summary and `flaky.json` for the nightly (docs/test-tiers.md).
// @ts-check
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { collectTests } from './timings.mjs';

/**
 * @param {Parameters<typeof collectTests>[0]} report
 * @param {string} run `GITHUB_RUN_NUMBER` or any label of the run
 * @returns {{ test: string, project: string, run: string }[]}
 */
export function flakyTests(report, run) {
  return collectTests(report)
    .filter((test) => test.status === 'flaky')
    .map((test) => ({
      test: `e2e/${test.file.replace(/^e2e\//, '')} › ${test.title}`,
      project: test.project,
      run,
    }));
}

/**
 * @param {readonly { test: string, project: string, run: string }[]} flaky
 * @returns {string}
 */
export function flakySummary(flaky) {
  if (flaky.length === 0) return '### Flaky tests\n\nNone: no test needed its retry.\n';
  const lines = ['### Flaky tests (passed only on the retry)', ''];
  for (const entry of flaky) lines.push(`- [${entry.project}] ${entry.test}`);
  return lines.join('\n') + '\n';
}

function main() {
  const [reportPath, outPath] = process.argv.slice(2);
  if (!reportPath || !outPath) {
    console.error('usage: node scripts/ci/flaky.mjs <merged.json> <flaky.json>');
    process.exit(2);
  }
  const flaky = flakyTests(
    JSON.parse(readFileSync(reportPath, 'utf8')),
    process.env.GITHUB_RUN_NUMBER ?? '',
  );
  writeFileSync(outPath, JSON.stringify(flaky, null, 1) + '\n');
  process.stdout.write(flakySummary(flaky));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
