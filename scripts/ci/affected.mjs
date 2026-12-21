// `npm run affected`: what the gate would run for the branch's changes, run locally, from the
// same selection module as the `select` job. `-- --list` prints the selection and why;
// without it the related slow and solo unit files run, then the selected browser tests (the core
// left out, `-- --core` adds it). `-- --files a,b` takes a change set instead of git's.
// @ts-check
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { changedSince, selectFor, shardArgs, summary } from './select.mjs';
import { chooseUnitFiles, readUnitTimings, relatedUnitFiles } from './unitSelect.mjs';
import { listTests } from './specList.mjs';

/** The merge-base with the main branch, else the previous commit. */
function mergeBase() {
  for (const ref of ['origin/main', 'main']) {
    try {
      return execFileSync('git', ['merge-base', ref, 'HEAD'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
    } catch {
      // Try the next ref.
    }
  }
  return 'HEAD~1';
}

/**
 * @param {string} command
 * @param {string[]} args
 */
function run(command, args) {
  console.log(`\n$ ${command} ${args.join(' ').slice(0, 300)}`);
  const result = spawnSync(command, args, { stdio: 'inherit' });
  return result.status ?? 1;
}

const argv = process.argv.slice(2);
const list = argv.includes('--list');
const withCore = argv.includes('--core');
const filesAt = argv.indexOf('--files');
const base = mergeBase();
const changed =
  filesAt >= 0 ? (argv[filesAt + 1] ?? '').split(',').filter(Boolean) : changedSince(base);
const tests = listTests();
const gateTests = tests.filter((test) => !test.tags.includes('nightly'));
const { result, ctx } = selectFor({ changed, base, tests });

console.log(`Base ${base.slice(0, 8)}, ${changed.length} changed file(s).`);
console.log(summary(result, ctx.timings));

// A given change set has no commit to compare with: the unit part reads the branch's changes only.
const unit =
  filesAt >= 0
    ? { run: [], deferred: [], seconds: 0 }
    : chooseUnitFiles(relatedUnitFiles(base), readUnitTimings());
console.log(`Related slow and solo unit files: ${unit.run.length} (${unit.seconds} s)`);
for (const file of unit.run) console.log(`  ${file}`);
if (unit.deferred.length > 0) {
  console.log(`Deferred to the nightly (over the ${300} s budget):`);
  for (const file of unit.deferred) console.log(`  ${file}`);
}
if (list) process.exit(0);

let status = 0;
const solo = unit.run.filter((file) => file.endsWith('.solo.test.ts'));
const slow = unit.run.filter((file) => file.endsWith('.slow.test.ts'));
if (slow.length > 0) status ||= run('npx', ['vitest', 'run', ...slow]);
if (solo.length > 0) status ||= run('npx', ['vitest', 'run', '--no-file-parallelism', ...solo]);

const picked = result.picks.filter((pick) => withCore || pick.rank > 0).map((pick) => pick.test);
if (picked.length > 0) {
  if (!existsSync('dist/index.html')) status ||= run('npm', ['run', 'build']);
  // One run for all selected tests: the files narrow what Playwright loads, the pattern what runs.
  const args = shardArgs({ id: 1, project: 'game', tests: picked, seconds: 0 }, gateTests);
  const grep = picked.some((test) => test.project === 'multiplayer')
    ? shardArgsBothProjects(picked, gateTests)
    : args.grep;
  const files = [...new Set(picked.map((test) => `e2e/${test.file}`))].sort();
  status ||= run('npx', ['playwright', 'test', ...files, '--grep', grep]);
} else {
  console.log('\nNo browser test to run beyond the core.');
}
process.exit(status);

/**
 * The pattern when both projects are in the list: each project's own pattern, joined.
 * @param {import('./select.mjs').Test[]} picked
 * @param {import('./select.mjs').Test[]} all
 */
function shardArgsBothProjects(picked, all) {
  return ['game', 'multiplayer']
    .map(
      (project) =>
        shardArgs(
          { id: 1, project, tests: picked.filter((test) => test.project === project), seconds: 0 },
          all,
        ).grep,
    )
    .filter(Boolean)
    .join('|');
}
