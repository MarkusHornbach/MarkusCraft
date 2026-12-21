// The gate's fixed lists (`tests/gate.json`): which tests the core and the shell set hold, what
// they cost at the median of `e2e/timings.json`, and what is wrong with a list (over budget, a
// name that matches no test, a test of the nightly tier). Pure; the file checks are in gate.test.ts.
// @ts-check
import { testSeconds } from './timings.mjs';

/**
 * @typedef {{ project: string, file: string, title: string, tags?: string[] }} GateTest
 * @typedef {{ budgetSeconds: { core: number, shell: number }, core: string[], shell: string[] }} GateLists
 */

/** Separates a spec path from a title in an entry, as in `tests/quarantine.json`. */
const SEPARATOR = ' › ';

/**
 * The tests one entry names: `e2e/<spec>` is every test of the file, `e2e/<spec> › <title>` one
 * test (the title as the report spells it, describe groups joined by the same separator).
 * @param {string} entry
 * @param {readonly GateTest[]} tests
 * @returns {GateTest[]}
 */
export function entryTests(entry, tests) {
  const at = entry.indexOf(SEPARATOR);
  const path = at < 0 ? entry : entry.slice(0, at);
  const file = path.replace(/^e2e\//, '');
  if (at < 0) return tests.filter((test) => test.file === file);
  const title = entry.slice(at + SEPARATOR.length);
  return tests.filter((test) => test.file === file && test.title === title);
}

/**
 * Every test of a list, once (an entry may name a test another entry names too).
 * @param {readonly string[]} entries
 * @param {readonly GateTest[]} tests
 * @returns {GateTest[]}
 */
export function listTests(entries, tests) {
  const seen = new Set();
  /** @type {GateTest[]} */
  const out = [];
  for (const entry of entries) {
    for (const test of entryTests(entry, tests)) {
      const key = `${test.project}\u0000${test.file}\u0000${test.title}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(test);
    }
  }
  return out;
}

/**
 * The seconds a list costs at the median timings; with `without`, the tests of that list are not
 * counted again (the shell set is budgeted on top of the core).
 * @param {readonly GateTest[]} list
 * @param {import('./timings.mjs').Timings} timings
 * @param {readonly GateTest[]} [without]
 */
export function listSeconds(list, timings, without = []) {
  const skip = new Set(
    without.map((test) => `${test.project}\u0000${test.file}\u0000${test.title}`),
  );
  return list
    .filter((test) => !skip.has(`${test.project}\u0000${test.file}\u0000${test.title}`))
    .reduce((sum, test) => sum + testSeconds(timings, test), 0);
}

/**
 * What is wrong with the lists: an over-budget core or shell set, an entry that names no test,
 * an entry that names a test of the nightly tier.
 * @param {GateLists} gate
 * @param {readonly GateTest[]} tests every test of the suite, tags included
 * @param {import('./timings.mjs').Timings} timings
 * @returns {string[]}
 */
export function gateProblems(gate, tests, timings) {
  /** @type {string[]} */
  const problems = [];
  for (const name of /** @type {const} */ (['core', 'shell'])) {
    for (const entry of gate[name]) {
      const named = entryTests(entry, tests);
      if (named.length === 0) problems.push(`${name}: "${entry}" names no test`);
      for (const test of named) {
        if ((test.tags ?? []).includes('nightly')) {
          problems.push(`${name}: "${entry}" names the @nightly test "${test.title}"`);
        }
      }
    }
  }
  const core = listTests(gate.core, tests);
  const coreSeconds = listSeconds(core, timings);
  if (coreSeconds > gate.budgetSeconds.core) {
    problems.push(
      `core: ${Math.round(coreSeconds)} s is over its budget of ${gate.budgetSeconds.core} s`,
    );
  }
  const shellSeconds = listSeconds(listTests(gate.shell, tests), timings, core);
  if (shellSeconds > gate.budgetSeconds.shell) {
    problems.push(
      `shell set: ${Math.round(shellSeconds)} s is over its budget of ${gate.budgetSeconds.shell} s`,
    );
  }
  return problems;
}
