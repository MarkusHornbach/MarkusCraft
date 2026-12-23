// The dispatch of `repeat.yml` that runs what the gate deferred, once, before a merge (the
// deferred rule, docs/test-tiers.md). Input: the `gate-plan` artifact of the green gate run.
//   node scripts/ci/deferred.mjs <gate-plan.json> <branch> <sha> > dispatch.json
// @ts-check
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { testSeconds } from './timings.mjs';
import { listTests } from './specList.mjs';

/** Test time one shard gets: about 10 minutes of a slow runner. */
const SHARD_SECONDS = 600;
const MAX_SHARDS = 16;

/**
 * One line per spec file whose every test is deferred (a workflow input holds 65 535
 * characters), else one line per test. A file with `@nightly` tests is always listed by test:
 * `repeat.yml` would run those too.
 * @param {readonly string[]} deferred `e2e/<file> › <title>`
 * @param {readonly { file: string, title: string }[]} suite every browser test
 * @returns {string[]}
 */
export function deferredLines(deferred, suite) {
  const wanted = new Set(deferred);
  /** @type {string[]} */
  const lines = [];
  for (const file of new Set(suite.map((test) => test.file))) {
    const names = suite.filter((t) => t.file === file).map((t) => `e2e/${file} › ${t.title}`);
    const mine = names.filter((name) => wanted.delete(name));
    if (mine.length > 1 && mine.length === names.length) lines.push(`e2e/${file}`);
    else lines.push(...mine);
  }
  if (wanted.size > 0) throw new Error(`not in this checkout: ${[...wanted].join(', ')}`);
  return lines.sort();
}

/** @param {number} seconds the deferred tests' summed test time */
export function shardsFor(seconds) {
  return Math.min(MAX_SHARDS, Math.max(1, Math.ceil(seconds / SHARD_SECONDS)));
}

function main() {
  const [planFile, branch, sha] = process.argv.slice(2);
  if (!planFile || !branch || !sha) {
    console.error('usage: node scripts/ci/deferred.mjs <gate-plan.json> <branch> <sha>');
    process.exit(2);
  }
  /** @type {{ deferred: string[] }} */
  const { deferred } = JSON.parse(readFileSync(planFile, 'utf8'));
  if (deferred.length === 0) {
    console.error('Nothing was deferred: no run is needed.');
    process.exit(3);
  }
  const suite = listTests();
  const timings = JSON.parse(readFileSync('e2e/timings.json', 'utf8'));
  const wanted = new Set(deferred);
  const seconds = suite
    .filter((test) => wanted.has(`e2e/${test.file} › ${test.title}`))
    .reduce((sum, test) => sum + testSeconds(timings, test), 0);
  const lines = deferredLines(deferred, suite);
  const shards = shardsFor(seconds);
  console.error(`${deferred.length} test(s), ${lines.length} line(s), ${shards} shard(s)`);
  const inputs = { ref: sha, tests: lines.join('\n'), repeat: '1', shards: String(shards) };
  console.log(JSON.stringify({ ref: branch, inputs }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
