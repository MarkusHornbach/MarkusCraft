// The gate's selection (docs/test-tiers.md, "The gate"): from the files a change touches to the
// browser tests that run, packed into shards, with the reason for every pick and the tests that
// did not fit and wait for the nightly. Pure functions over plain data (unit-tested in
// select.test.ts); `main` reads git and writes the CI outputs. `npm run affected` calls the same
// module (affected.mjs), so the list on a laptop is the list of the `select` job.
// @ts-check
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { entryTests } from './gate.mjs';
import { readQuarantine } from './quarantine.mjs';
import { testSeconds } from './timings.mjs';

/**
 * @typedef {{ project: string, file: string, title: string, tags?: string[] }} Test
 * @typedef {{ area: string, paths: string[], specs?: string[], selects?: 'shell' | 'rooms',
 *   rank: number }} Rule
 * @typedef {{ nothing: string[], rules: Rule[] }} Areas
 * @typedef {{ budgetSeconds: { core: number, shell: number }, core: string[],
 *   shell: string[] }} Gate
 * @typedef {import('./timings.mjs').Timings} Timings
 * @typedef {{ test: Test, rank: number, reasons: string[], weight: number, kinds: Set<string> }} Pick
 * @typedef {{ id: number, project: string, tests: Test[], seconds: number }} Shard
 */

/** Test-minutes one shard holds, by project (a game shard has two workers, a room shard one). */
export const SHARD_CAPACITY_SECONDS = { game: 360, multiplayer: 180 };

/** The most `e2e` jobs of a run; beyond it the least related tests wait for the nightly. */
export const MAX_SHARDS = 8;

/** @param {string} glob */
export function globToRegExp(glob) {
  let out = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') {
        i += 1;
        if (glob[i + 1] === '/') {
          i += 1;
          out += '(?:.*/)?';
        } else {
          out += '.*';
        }
      } else {
        out += '[^/]*';
      }
    } else if (c === '?') {
      out += '[^/]';
    } else {
      out += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${out}$`);
}

/**
 * @param {string} path
 * @param {readonly string[]} globs
 */
export function matchesAny(path, globs) {
  return globs.some((glob) => globToRegExp(glob).test(path));
}

/**
 * True for a change of Markdown files only; an empty or unknown list is not docs-only.
 * @param {readonly string[] | null} files
 */
export function isDocsOnly(files) {
  return files !== null && files.length > 0 && files.every((file) => file.endsWith('.md'));
}

/**
 * The names a source file imports from the same folder (`from './x'`), as file names with the
 * `.ts` extension.
 * @param {string} source
 */
export function localImports(source) {
  const names = [];
  for (const match of source.matchAll(/from\s+'\.\/([\w.-]+)'/g)) names.push(`${match[1]}.ts`);
  return names;
}

/**
 * For every non-spec file of the e2e folder, the spec files that import it, directly or through
 * other helpers.
 * @param {ReadonlyMap<string, string>} sources file name below `e2e/` to its text
 * @returns {Map<string, Set<string>>}
 */
export function importers(sources) {
  /** @type {Map<string, Set<string>>} */
  const direct = new Map();
  for (const [name, text] of sources) {
    for (const imported of localImports(text)) {
      if (!direct.has(imported)) direct.set(imported, new Set());
      direct.get(imported)?.add(name);
    }
  }
  /** @type {Map<string, Set<string>>} */
  const result = new Map();
  for (const name of direct.keys()) {
    /** @type {Set<string>} */
    const specs = new Set();
    const queue = [name];
    const seen = new Set(queue);
    while (queue.length > 0) {
      const current = /** @type {string} */ (queue.pop());
      for (const user of direct.get(current) ?? []) {
        if (user.endsWith('.spec.ts')) specs.add(user);
        if (!seen.has(user)) {
          seen.add(user);
          queue.push(user);
        }
      }
    }
    result.set(name, specs);
  }
  return result;
}

/**
 * The scenario entries of `registry.ts`: the text of each `{ id: '…' … }` block by id, and
 * the rest of the file (the constants around the list).
 * @param {string} text
 * @returns {{ blocks: Map<string, string>, rest: string }}
 */
export function scenarioBlocks(text) {
  /** @type {Map<string, string>} */
  const blocks = new Map();
  const starts = [...text.matchAll(/^ {2}\{\n(?: {4}\/\/.*\n)* {4}id: '([a-z0-9-]+)',/gm)];
  if (starts.length === 0) return { blocks, rest: text };
  const first = starts[0].index ?? 0;
  const close = text.indexOf('\n];', first) + 1;
  starts.forEach((start, i) => {
    const from = start.index ?? 0;
    blocks.set(start[1], text.slice(from, starts[i + 1]?.index ?? close));
  });
  return { blocks, rest: text.slice(0, first) + text.slice(close) };
}

/**
 * The scenario ids a registry change touches: added, removed and edited entries; `'*'` when the
 * text around the list changed (a shared constant), or when there is no earlier text.
 * @param {string | null} before
 * @param {string} after
 * @returns {string[]}
 */
export function changedScenarios(before, after) {
  if (before === null) return ['*'];
  const old = scenarioBlocks(before);
  const now = scenarioBlocks(after);
  if (old.rest !== now.rest) return ['*'];
  const ids = new Set([...old.blocks.keys(), ...now.blocks.keys()]);
  return [...ids].filter((id) => old.blocks.get(id) !== now.blocks.get(id)).sort();
}

/** The two lab tests of a scenario (generated in `e2e/lab.spec.ts`). */
export const LAB_TITLE = /^AC3\.[12]: (?:lab=(.+) without test=1 opens|test=1&lab=(.+) opens)$/;

/** @param {Test} test */
const keyOf = (test) => `${test.project}\u0000${test.file}\u0000${test.title}`;

/**
 * Everything the selection reads, gathered once (by `main` and by the tests).
 * @typedef {{ tests: readonly Test[], areas: Areas, gate: Gate, timings: Timings,
 *   importers: ReadonlyMap<string, ReadonlySet<string>>,
 *   specSources: ReadonlyMap<string, string>,
 *   quarantined: ReadonlySet<string>,
 *   scenarioIds: readonly string[] | null }} Context
 */

/**
 * @param {readonly string[]} changed repository paths (deleted ones too)
 * @param {Context} ctx
 */
export function select(changed, ctx) {
  const docsOnly = isDocsOnly(changed);
  /** @type {Map<string, Pick>} */
  const picks = new Map();
  /** @type {string[]} */
  const unmapped = [];
  if (docsOnly) return finish(ctx, picks, unmapped, true);

  const candidates = ctx.tests.filter(
    (test) =>
      !(test.tags ?? []).includes('nightly') &&
      !ctx.quarantined.has(`e2e/${test.file} › ${test.title}`),
  );
  /**
   * @param {readonly Test[]} list
   * @param {number} rank
   * @param {string} reason
   * @param {string} kind the area or the kind of reason: a test counts each kind once, so a
   *   large area with many changed files does not outweigh a small one
   * @param {number} [weight] how directly the kind ties the test to the change: a spec rule 2,
   *   a changed spec, a reference or a scenario 3; network code, the shell set and imports 1
   */
  const pick = (list, rank, reason, kind, weight = 1) => {
    for (const test of list) {
      if (!candidates.includes(test)) continue;
      const key = keyOf(test);
      const known = picks.get(key);
      if (known) {
        known.rank = Math.min(known.rank, rank);
        if (!known.reasons.includes(reason)) known.reasons.push(reason);
        if (!known.kinds.has(kind)) {
          known.kinds.add(kind);
          known.weight += weight;
        }
      } else {
        picks.set(key, { test, rank, reasons: [reason], weight, kinds: new Set([kind]) });
      }
    }
  };
  /**
   * @param {readonly string[]} entries
   * @returns {Test[]}
   */
  const expand = (entries) => entries.flatMap((entry) => entryTests(entry, candidates));

  pick(expand(ctx.gate.core), 0, 'core', 'core', 0);
  const shell = expand(ctx.gate.shell);

  for (const path of changed) {
    if (matchesAny(path, ctx.areas.nothing)) continue;
    let matched = false;
    for (const rule of ctx.areas.rules) {
      if (!matchesAny(path, rule.paths)) continue;
      matched = true;
      const why = `${path} (${rule.area})`;
      if (rule.selects === 'shell') {
        pick(shell, rule.rank, `${path} (shared file: shell set)`, 'shell');
      }
      if (rule.selects === 'rooms') {
        pick(
          candidates.filter((test) => test.project === 'multiplayer'),
          rule.rank,
          `${path} (network code: every room spec)`,
          'rooms',
        );
      }
      if (rule.specs) pick(expand(rule.specs), rule.rank, why, rule.area, 2);
    }
    if (!matched) {
      unmapped.push(path);
      pick(shell, 2, `${path} (not in the area map: shell set)`, 'shell');
    }

    const base = path.replace(/^e2e\//, '');
    if (/^e2e\/[\w.-]+\.spec\.ts$/.test(path)) {
      pick(
        candidates.filter((test) => test.file === base),
        1,
        `${path} (changed spec)`,
        'changed spec',
        3,
      );
    } else if (/^e2e\/[\w.-]+\.ts$/.test(path)) {
      const users = ctx.importers.get(base);
      if (users) {
        pick(
          candidates.filter((test) => users.has(test.file)),
          2,
          `${path} (imported by the spec)`,
          'import',
        );
      }
    }
    const shot = /^e2e\/screenshots\/(.+)\.png$/.exec(path);
    if (shot) {
      const name = shot[1].replace(/-(?:chromium|linux)[\w-]*$/, '');
      const quoted = new RegExp(
        `['"\`]${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\.png)?['"\`]`,
      );
      const specs = [...ctx.specSources].filter(([, text]) => quoted.test(text)).map(([f]) => f);
      pick(
        candidates.filter((test) => specs.includes(test.file)),
        1,
        `${path} (reference screenshot)`,
        'reference',
        3,
      );
    }
  }

  if (ctx.scenarioIds !== null && ctx.scenarioIds.length > 0) {
    const all = ctx.scenarioIds.includes('*');
    const lab = candidates.filter((test) => {
      if (test.file !== 'lab.spec.ts') return false;
      const match = LAB_TITLE.exec(test.title);
      if (!match) return false;
      return all || ctx.scenarioIds?.includes(match[1] ?? match[2]);
    });
    pick(
      lab,
      1,
      all ? 'registry.ts (shared text changed: every scenario)' : 'changed scenario',
      'scenario',
      all ? 1 : 3,
    );
    if (!all) {
      for (const test of lab) {
        const id = LAB_TITLE.exec(test.title)
          ?.slice(1)
          .find((part) => part !== undefined);
        const entry = picks.get(keyOf(test));
        if (entry)
          entry.reasons = entry.reasons.map((r) =>
            r === 'changed scenario' ? `scenario ${id}` : r,
          );
      }
    }
  }
  return finish(ctx, picks, unmapped, false);
}

/**
 * Packs the picks into shards, defers what exceeds the cap, and returns the result.
 * @param {Context} ctx
 * @param {Map<string, Pick>} picks
 * @param {string[]} unmapped
 * @param {boolean} docsOnly
 */
function finish(ctx, picks, unmapped, docsOnly) {
  const cost = (/** @type {Test} */ test) => testSeconds(ctx.timings, test);
  /** @type {Pick[]} */
  let kept = [...picks.values()];
  /** @type {Pick[]} */
  const deferred = [];
  /** @param {readonly Pick[]} list */
  const shardCount = (list) =>
    Object.entries(SHARD_CAPACITY_SECONDS).reduce((sum, [project, capacity]) => {
      const seconds = list
        .filter((pick) => pick.test.project === project)
        .reduce((total, pick) => total + cost(pick.test), 0);
      return sum + Math.ceil(seconds / capacity);
    }, 0);
  // The least related first: the highest rank number, then the lowest weight (what ties the test
  // to the change), then the longest (a short test costs the cap less), then by name.
  const order = [...kept]
    .filter((pick) => pick.rank > 0)
    .sort(
      (a, b) =>
        b.rank - a.rank || a.weight - b.weight || keyOf(b.test).localeCompare(keyOf(a.test)),
    );
  for (const pick of order) {
    if (shardCount(kept) <= MAX_SHARDS) break;
    kept = kept.filter((other) => other !== pick);
    deferred.push(pick);
  }
  const shards = pack(
    kept.map((pick) => pick.test),
    ctx.timings,
  );
  kept.sort((a, b) => a.rank - b.rank || keyOf(a.test).localeCompare(keyOf(b.test)));
  return { docsOnly, picks: kept, deferred, shards, unmapped };
}

/**
 * Longest first onto the least loaded of as many shards as the capacity needs, per project.
 * @param {readonly Test[]} tests
 * @param {Timings} timings
 * @param {Record<string, number>} [capacities] seconds one shard holds, per project
 * @returns {Shard[]}
 */
export function pack(tests, timings, capacities = SHARD_CAPACITY_SECONDS) {
  /** @type {Shard[]} */
  const shards = [];
  for (const [project, capacity] of Object.entries(capacities)) {
    const own = tests
      .filter((test) => test.project === project)
      .map((test) => ({ test, seconds: testSeconds(timings, test) }))
      .sort((a, b) => b.seconds - a.seconds || keyOf(a.test).localeCompare(keyOf(b.test)));
    if (own.length === 0) continue;
    const total = own.reduce((sum, item) => sum + item.seconds, 0);
    const count = Math.max(1, Math.ceil(total / capacity));
    const first = shards.length;
    for (let i = 0; i < count; i++)
      shards.push({ id: first + i + 1, project, tests: [], seconds: 0 });
    for (const item of own) {
      const mine = shards.slice(first);
      const least = mine.reduce((a, b) => (b.seconds < a.seconds ? b : a));
      least.tests.push(item.test);
      least.seconds += item.seconds;
    }
  }
  return shards;
}

/**
 * The tests in exactly `count` shards (fewer if there are fewer tests), longest first onto the
 * least loaded; a shard may hold both projects (the repeat does not care).
 * @param {readonly Test[]} tests
 * @param {Timings} timings
 * @param {number} count
 * @returns {Shard[]}
 */
export function packEven(tests, timings, count) {
  const n = Math.max(1, Math.min(count, tests.length));
  /** @type {Shard[]} */
  const shards = Array.from({ length: n }, (_, i) => ({
    id: i + 1,
    project: 'mixed',
    tests: [],
    seconds: 0,
  }));
  const items = tests
    .map((test) => ({ test, seconds: testSeconds(timings, test) }))
    .sort((a, b) => b.seconds - a.seconds || keyOf(a.test).localeCompare(keyOf(b.test)));
  for (const item of items) {
    const least = shards.reduce((a, b) => (b.seconds < a.seconds ? b : a));
    least.tests.push(item.test);
    least.seconds += item.seconds;
  }
  return shards.filter((shard) => shard.tests.length > 0);
}

/** @param {string} text */
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * What one shard job hands to Playwright: the spec files, and a `--grep` pattern that keeps
 * exactly the shard's tests (the pattern is matched against `<project> <file> <title parts>`).
 * @param {Shard} shard
 * @param {readonly Test[]} all every test that may run (the caller leaves out the tiers and the
 *   quarantine it does not run), to see which files a shard holds whole
 * @returns {{ files: string[], grep: string }}
 */
export function shardArgs(shard, all) {
  const files = [...new Set(shard.tests.map((test) => test.file))].sort();
  /** @type {string[]} */
  const parts = [];
  for (const file of files) {
    const mine = shard.tests.filter((test) => test.file === file);
    // A spec file belongs to one project (the mp files to `multiplayer`).
    const project = mine[0].project;
    const whole = all.filter((test) => test.file === file && test.project === project);
    if (mine.length === whole.length) {
      parts.push(`^ ?${project} ${escape(file)} `);
      continue;
    }
    for (const test of mine) {
      // A tagged test's title string ends in its tags (` @nightly`).
      parts.push(
        `^ ?${project} ${escape(file)} ${test.title.split(' › ').map(escape).join(' ')}(?: @[\\w-]+)*$`,
      );
    }
  }
  return { files: files.map((file) => `e2e/${file}`), grep: parts.join('|') };
}

/**
 * The lines of the job summary: the picks with their reasons, the shards, the deferred tests.
 * @param {ReturnType<typeof select>} result
 * @param {Timings} timings
 * @returns {string}
 */
export function summary(result, timings) {
  const lines = ['## Gate selection', ''];
  if (result.docsOnly) {
    lines.push('Only Markdown changed: no build, no browser tests.');
    return lines.join('\n') + '\n';
  }
  const minutes = (/** @type {number} */ s) => `${(s / 60).toFixed(1)} min`;
  const total = result.shards.reduce((sum, shard) => sum + shard.seconds, 0);
  lines.push(
    `${result.picks.length} test(s) in ${result.shards.length} shard(s), ${minutes(total)} of test time` +
      (result.deferred.length > 0 ? `; ${result.deferred.length} deferred to the nightly` : ''),
    '',
  );
  lines.push('| Shard | Project | Tests | Test time |', '| ---: | --- | ---: | ---: |');
  for (const shard of result.shards) {
    lines.push(
      `| ${shard.id} | ${shard.project} | ${shard.tests.length} | ${minutes(shard.seconds)} |`,
    );
  }
  /** @type {Map<string, { reasons: Set<string>, rank: number, tests: number, seconds: number }>} */
  const bySpec = new Map();
  for (const pick of result.picks) {
    const entry = bySpec.get(pick.test.file) ?? {
      reasons: new Set(),
      rank: 9,
      tests: 0,
      seconds: 0,
    };
    pick.reasons.forEach((reason) => entry.reasons.add(reason));
    entry.rank = Math.min(entry.rank, pick.rank);
    entry.tests += 1;
    entry.seconds += testSeconds(timings, pick.test);
    bySpec.set(pick.test.file, entry);
  }
  lines.push(
    '',
    '### Why each spec runs',
    '',
    '| Spec | Tests | Rank | Why |',
    '| --- | ---: | ---: | --- |',
  );
  for (const [file, entry] of [...bySpec].sort(
    (a, b) => a[1].rank - b[1].rank || a[0].localeCompare(b[0]),
  )) {
    const reasons = [...entry.reasons];
    const shown =
      reasons.slice(0, 4).join('; ') + (reasons.length > 4 ? `; … ${reasons.length - 4} more` : '');
    lines.push(`| ${file} | ${entry.tests} | ${entry.rank} | ${shown} |`);
  }
  if (result.deferred.length > 0) {
    lines.push('', '### Deferred to the nightly (over the cap of ' + MAX_SHARDS + ' shards)', '');
    const files = new Map();
    for (const pick of result.deferred)
      files.set(pick.test.file, (files.get(pick.test.file) ?? 0) + 1);
    for (const [file, n] of [...files].sort()) lines.push(`- ${file}: ${n} test(s)`);
  }
  if (result.unmapped.length > 0) {
    lines.push('', '### Files the area map does not know (the shell set ran)', '');
    for (const path of result.unmapped) lines.push(`- ${path}`);
  }
  return lines.join('\n') + '\n';
}

/**
 * The spec file texts of the e2e folder (for references) and every e2e source (for imports).
 * @param {string} root
 */
export function readE2e(root = '.') {
  /** @type {Map<string, string>} */
  const sources = new Map();
  for (const name of readdirSync(`${root}/e2e`)) {
    if (name.endsWith('.ts')) sources.set(name, readFileSync(`${root}/e2e/${name}`, 'utf8'));
  }
  return sources;
}

/**
 * @param {string} cwd
 * @param {string[]} args
 */
function git(cwd, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
}

/**
 * The registry's text at a commit, or null if git cannot say.
 * @param {string} base
 * @param {string} root
 */
function registryAt(base, root) {
  try {
    return git(root, ['show', `${base}:src/scenarios/registry.ts`]);
  } catch {
    return null;
  }
}

/**
 * The selection for a change set, with everything read from the repository at `root`.
 * @param {{ changed: string[], base: string | null, tests: readonly Test[], root?: string,
 *   scenarioIds?: readonly string[] | null }} input scenarioIds: known ids (the replay has no base)
 */
export function selectFor({ changed, base, tests, root = '.', scenarioIds: given }) {
  const sources = readE2e(root);
  const specSources = new Map([...sources].filter(([name]) => name.endsWith('.spec.ts')));
  const helperSources = new Map(
    [...sources].filter(([name]) => !['fixtures.ts', 'game.ts'].includes(name)),
  );
  /** @type {readonly string[] | null} */
  let scenarioIds = given ?? null;
  if (given === undefined && changed.includes('src/scenarios/registry.ts')) {
    const before = base === null ? null : registryAt(base, root);
    scenarioIds = changedScenarios(
      before,
      readFileSync(`${root}/src/scenarios/registry.ts`, 'utf8'),
    );
  }
  /** @type {Context} */
  const ctx = {
    tests,
    areas: JSON.parse(readFileSync(`${root}/tests/areas.json`, 'utf8')),
    gate: JSON.parse(readFileSync(`${root}/tests/gate.json`, 'utf8')),
    timings: JSON.parse(readFileSync(`${root}/e2e/timings.json`, 'utf8')),
    importers: importers(helperSources),
    specSources,
    quarantined: new Set(
      readQuarantine(`${root}/tests/quarantine.json`).map((entry) => entry.test),
    ),
    scenarioIds,
  };
  return { result: select(changed, ctx), ctx };
}

/**
 * Files changed between `base` and the working tree (committed or not), plus untracked ones.
 * @param {string} base
 * @param {string} root
 */
export function changedSince(base, root = '.') {
  const tracked = git(root, ['diff', '--name-only', base]).split('\n');
  const fresh = git(root, ['ls-files', '--others', '--exclude-standard']).split('\n');
  return [...new Set([...tracked, ...fresh].map((line) => line.trim()).filter(Boolean))].sort();
}

/**
 * @param {string} root
 * @returns {Promise<Test[]>}
 */
async function suiteTests(root) {
  const { listTests } = await import('./specList.mjs');
  return listTests(root);
}

/** `args <shard>` in an `e2e` job: the shard's files and pattern, from the plan, into two files. */
function shardFiles() {
  const plan = JSON.parse(readFileSync('plan/gate-plan.json', 'utf8'));
  const shard = plan.shards.find(
    (/** @type {{ id: number }} */ item) => item.id === Number(process.argv[3]),
  );
  if (!shard) {
    console.error(`no shard ${process.argv[3]} in the plan`);
    process.exit(1);
  }
  writeFileSync('shard-files.txt', shard.files.join('\n') + '\n');
  writeFileSync('shard-grep.txt', shard.grep);
  console.log(
    `shard ${shard.id}: ${shard.files.length} spec file(s), ${shard.testNames.length} test(s)`,
  );
}

/** CI entry: `node scripts/ci/select.mjs` in the `select` job. */
async function main() {
  if (process.argv[2] === 'args') return shardFiles();
  const root = process.cwd();
  const event = process.env.GITHUB_EVENT_NAME ?? '';
  /** @type {string[]} */
  let changed;
  /** @type {string | null} */
  let base = null;
  if (event === 'pull_request') {
    base = 'HEAD^1';
    changed = git(root, ['diff', '--name-only', 'HEAD^1', 'HEAD']).split('\n').filter(Boolean);
  } else if (event === 'push' && process.env.BEFORE && !/^0+$/.test(process.env.BEFORE)) {
    base = process.env.BEFORE;
    changed = git(root, ['diff', '--name-only', base, 'HEAD']).split('\n').filter(Boolean);
  } else if (event === 'workflow_dispatch' && process.env.INPUT_FILES) {
    changed = process.env.INPUT_FILES.split(/[\s,]+/).filter(Boolean);
  } else {
    // A first push, a dispatch without a file list: the core and the shell set are the floor,
    // and an unknown change set is "everything the map cannot place".
    changed = ['package.json'];
  }
  const tests = await suiteTests(root);
  const { result, ctx } = selectFor({ changed, base, tests, root });
  const text = summary(result, ctx.timings);
  console.log(`${changed.length} changed file(s)`);
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  const matrix = result.shards.map((shard) => ({ shard: shard.id, project: shard.project }));
  const plan = {
    docsOnly: result.docsOnly,
    changed,
    shards: result.shards.map((shard) => ({
      ...shard,
      tests: undefined,
      ...shardArgs(
        shard,
        tests.filter((test) => !(test.tags ?? []).includes('nightly')),
      ),
      testNames: shard.tests.map((test) => `e2e/${test.file} › ${test.title}`),
    })),
    deferred: result.deferred.map((pick) => `e2e/${pick.test.file} › ${pick.test.title}`),
  };
  writeFileSync('gate-plan.json', JSON.stringify(plan, null, 1) + '\n');
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `full=${!result.docsOnly}\nmatrix=${JSON.stringify(matrix)}\nbase=${base ?? ''}\n`,
    );
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
