// What a dispatch of `repeat.yml` runs: the input lines and presets as spec files and one
// grep pattern, and the shard matrix (docs/test-1c-plan.md, 6.5; docs/test-tiers.md).
// @ts-check
import { appendFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { splitTest, titlePattern } from './quarantine.mjs';

/** The preset lists that are not computed from the spec files. */
export const SETS_FILE = 'tests/repeat-sets.json';

/** Room spec files: the Playwright project `multiplayer` (`playwright.config.ts`). */
export const ROOM_SPEC = /^mp[A-Z]\w*\.spec\.ts$/;

/** More shards than this make the run two dispatches (plan 6.5, sizing). */
export const MAX_SHARDS = 20;

/** @param {string} text */
function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * The spec files and the grep pattern for the dispatch's `tests` input. A line is a
 * preset (`room`, or a key of `tests/repeat-sets.json`), `<file> › <title>` or `<file>`.
 * `room` takes every test of the room specs; the config still leaves `@nightly` out.
 * @param {string} input
 * @param {{ sets: Record<string, string[]>, specs: string[] }} context
 *   `specs`: the file names below `e2e/`
 * @returns {{ files: string[], grep: string, problems: string[] }}
 */
export function repeatPlan(input, { sets, specs }) {
  /** @type {Set<string>} */
  const files = new Set();
  /** @type {string[]} */
  const parts = [];
  /** @type {string[]} */
  const problems = [];
  /** @param {string} line */
  const add = (line) => {
    const split = splitTest(line);
    const file = split ? split.file : line;
    if (!file.startsWith('e2e/') || !specs.includes(file.slice(4))) {
      problems.push(`no spec file: ${line}`);
      return;
    }
    files.add(file);
    const name = file.slice(4);
    parts.push(split ? titlePattern(name, split.title) : escapeRegExp(name));
  };
  for (const raw of input.split('\n')) {
    const line = raw.trim();
    if (line === '') continue;
    if (line === 'room') {
      for (const name of specs.filter((s) => ROOM_SPEC.test(s))) add(`e2e/${name}`);
    } else if (Object.hasOwn(sets, line)) {
      for (const test of sets[line]) add(test);
    } else {
      add(line);
    }
  }
  if (parts.length === 0 && problems.length === 0) problems.push('no test given');
  return { files: [...files].sort(), grep: [...new Set(parts)].join('|'), problems };
}

/**
 * The shard matrix for the `shards` input: 1, 2, …, n.
 * @param {string} text
 * @returns {number[] | null} null when out of range
 */
export function shardMatrix(text) {
  const n = Number(text);
  if (!Number.isInteger(n) || n < 1 || n > MAX_SHARDS) return null;
  return Array.from({ length: n }, (_, i) => i + 1);
}

/**
 * The repeat count: a whole number from 1 to 200.
 * @param {string} text
 */
export function repeatCount(text) {
  const n = Number(text);
  return Number.isInteger(n) && n >= 1 && n <= 200 ? n : null;
}

// Reads INPUT_TESTS, INPUT_REPEAT, INPUT_SHARDS; writes `repeat-grep.txt` and the step
// outputs `files`, `matrix`, `repeat`.
function main() {
  const sets = existsSync(SETS_FILE) ? JSON.parse(readFileSync(SETS_FILE, 'utf8')) : {};
  const specs = readdirSync('e2e').filter((name) => name.endsWith('.spec.ts'));
  const plan = repeatPlan(process.env.INPUT_TESTS ?? '', { sets, specs });
  const matrix = shardMatrix(process.env.INPUT_SHARDS ?? '16');
  const repeat = repeatCount(process.env.INPUT_REPEAT ?? '20');
  if (!matrix) plan.problems.push(`shards must be 1 to ${MAX_SHARDS}`);
  if (!repeat) plan.problems.push('repeat must be 1 to 200');
  if (plan.problems.length > 0) {
    for (const problem of plan.problems) console.error(problem);
    process.exit(1);
  }
  // The pattern goes through a file: titles hold quotes and spaces.
  writeFileSync('repeat-grep.txt', plan.grep);
  const out = process.env.GITHUB_OUTPUT;
  const lines = [
    `files=${plan.files.join(' ')}`,
    `matrix=${JSON.stringify(matrix)}`,
    `repeat=${repeat}`,
  ];
  if (out) appendFileSync(out, lines.join('\n') + '\n');
  else process.stdout.write(lines.join('\n') + '\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
