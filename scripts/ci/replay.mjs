// The replay of AC-A3: would the gate's selection have caught the 11 failures the pull requests
// caused themselves? Reads `tests/replay-11.json` (prHistory.mjs) and runs `select` on each diff.
// `node scripts/ci/replay.mjs` prints the table of the report.
// @ts-check
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { selectFor } from './select.mjs';
import { selfInflicted } from './prHistory.mjs';

/**
 * For each self-inflicted attempt: the failing assertion tests, whether the selection holds
 * each (not deferred), and the reasons that selected it.
 * @param {readonly import('./select.mjs').Test[]} tests the current suite
 * @param {string} [root]
 */
export function replay(tests, root = '.') {
  const data = JSON.parse(readFileSync(`${root}/tests/replay-11.json`, 'utf8'));
  return selfInflicted(data.attempts).map((attempt) => {
    const { result } = selectFor({
      changed: attempt.files ?? [],
      base: null,
      tests,
      root,
      // The old registries are not at hand: the scenario rule is left out of the replay.
      scenarioIds: null,
    });
    const failing = [
      ...new Map(
        attempt.failed
          .filter((/** @type {any} */ test) => test.kind === 'assertion')
          .map((/** @type {any} */ test) => [`${test.file}\u0000${test.title}`, test]),
      ).values(),
    ];
    const rows = failing.map((/** @type {any} */ test) => {
      const file = test.file.replace(/^e2e\//, '');
      const exact = tests.filter((t) => t.file === file && t.title === test.title);
      // A title renamed since: the spec file stands for it.
      const wanted = exact.length > 0 ? exact : tests.filter((t) => t.file === file);
      const hit = result.picks.find((pick) => wanted.includes(pick.test));
      return {
        test: `${test.file} › ${test.title}`,
        selected: Boolean(hit),
        reasons: hit ? hit.reasons : [],
        deferred: result.deferred.some((pick) => wanted.includes(pick.test)),
      };
    });
    return {
      pr: attempt.pr,
      run: attempt.runNumber,
      caught: rows.some((row) => row.selected),
      rows,
      shards: result.shards.length,
    };
  });
}

async function main() {
  const { listTests } = await import('./specList.mjs');
  const results = replay(listTests());
  const lines = [
    '| PR | Run | Failing test | Selected | Rule that selected it |',
    '| --- | --- | --- | --- | --- |',
  ];
  for (const result of results) {
    for (const row of result.rows) {
      const why = row.reasons.slice(0, 2).join('; ') + (row.reasons.length > 2 ? '; …' : '');
      const yes = row.selected ? 'yes' : row.deferred ? 'no (deferred)' : 'no';
      lines.push(
        `| #${result.pr} | #${result.run} | ${row.test.replace(/\|/g, '\\|')} | ${yes} | ${why} |`,
      );
    }
  }
  console.log(lines.join('\n'));
  const caught = results.filter((result) => result.caught).length;
  console.log(`\nAttempts with at least one failing test selected: ${caught} of ${results.length}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
