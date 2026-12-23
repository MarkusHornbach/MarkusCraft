# Test tiers, the gate, the nightly and the rules of no second try

The rules of Test 2 (`docs/test-2-plan.md`; reports `docs/test-2a-report.md` on; the rounds
before it: `docs/test-1-plan.md`, `docs/test-1c-plan.md`). A pull request waits about 10
minutes for `CI result` and sees only failures that come from its own change: the gate runs a
small fixed core plus the tests of the areas the change touches. The full browser suite runs
once a day in the nightly, without retries, and names every failure, timeout and cut-off test.

## Tiers

| Tier                        | Runs                                                              | Holds                                                                                                                                                                                                         |
| --------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Commit** (local)          | `npm run check` before every commit                               | type check, lint, docs budget, the ordinary unit pass (`npm test`); about 90 s in the container                                                                                                               |
| **Affected** (local)        | `npm run affected` once before a push to a branch with an open PR | the slow and solo unit files that the import graph links to the branch, and the browser tests the gate would select (the core left out; `-- --core` adds it); `-- --list` only prints                         |
| **Gate** (`ci.yml`)         | every pull request event, every push to `main`, dispatch          | `select`, `checks` (actionlint, lint, docs budget, type check, ordinary unit pass, related slow and solo files), `build`, the browser core plus the selected tests in shards, `report`, `CI result`           |
| **Nightly** (`nightly.yml`) | schedule once a day, dispatch                                     | the whole browser suite once (`@nightly` tests included), coverage (85 %) over every unit file, the area brakes, `npm run test:perf` × 3, the quarantine × 10, the bounded repeat, the unused-reference check |

`@nightly` keeps its meaning: never in the gate, always in the nightly.

## The gate

`.github/workflows/ci.yml`: triggers `pull_request` (`opened`, `synchronize`, `reopened`,
`ready_for_review`), `push` to `main` only, and `workflow_dispatch` with an optional input
`files` (a list of changed paths, to measure the gate for a change set). A newer push cancels
the older run of a pull request; a run on `main` is never cancelled.

- **`select`** works out the changed files (a pull request: against the first parent of its
  merge commit; `main`: against the commit before the push; a dispatch: `files`) and runs
  `scripts/ci/select.mjs`, which picks the tests, packs the shards, and writes into the job
  summary why each spec runs and which tests were deferred to the nightly. Markdown only:
  no `build`, no `e2e`.
- **`checks`** and **`build`** side by side after `select`. `checks` runs the ordinary pass
  and the slow and solo unit files that `vitest list --changed` links to the change
  (`scripts/ci/unitSelect.mjs`, at most 300 s of measured time in `tests/unit-timings.json`; the
  overflow waits for the nightly). No coverage, no brakes.
- **`e2e`** (matrix from `select`): each job runs its shard's files and `--grep` pattern
  (`scripts/ci/select.mjs args <n>`), Chromium from a cache keyed on the Playwright version
  (`.github/actions/e2e-setup`), `globalTimeout` 10 minutes of a 15-minute job.
- **`report`**: merges the blobs, the timing summary, and the verdict
  (`scripts/ci/gateReport.mjs`): every planned test must have run and passed. A failure, a
  timeout, a test cut off by `globalTimeout`, a test that did not run and a shard that wrote
  no report are named.
- **`CI result`** keeps its name and stays the one required check: green only if `select`,
  `checks` and, unless only Markdown changed, `build`, `e2e` and `report` succeeded.
- **Job limits:** `select` 5, `checks` 12, `build` 10, `e2e` 15, `report` 10, `CI result` 5 minutes.
  Target: 10 minutes from push to `CI result` on a median runner, at most 12 on a slow one.

**The core and the shell set** are lists in `tests/gate.json` (`e2e/<spec>` or `e2e/<spec> ›
<title>`). The core runs in every gate (budget 12 test-minutes at the median timings); the
shell set runs when a shared file changes (`Game.ts`, `config.ts`, `ui.css`, build config,
`e2e/fixtures.ts`, `e2e/game.ts`; budget 10 test-minutes on top of the core). `scripts/ci/gate.test.ts`
fails for an over-budget list, an entry that names no test, and an entry that names a
`@nightly` test.

**The area map** `tests/areas.json`: rules `{ area, paths, specs, rank }` (rank 1 = directly
about the area, 2 = touches it), `selects: "shell"` for shared files, `selects: "rooms"` for
network code (every room spec), and the `nothing` globs (Markdown, `docs/`, unit tests). The
selection (`scripts/ci/select.mjs`):

1. a changed file selects the specs of every rule that matches it;
2. a changed spec selects itself; a changed e2e helper selects the specs that import it
   (`e2e/*.ts` import lines, at rank 2); a changed reference screenshot selects the specs
   that name it;
3. a changed scenario in `src/scenarios/registry.ts` (diffed by id against the base)
   selects its two lab tests; shared text around the list selects every scenario;
4. a file the map does not know selects the shell set and is listed ("not in the area map");
5. shards: a game shard holds at most 6 test-minutes, a multiplayer shard at most 3, at most
   8 `e2e` jobs. Beyond the cap the least related tests (highest rank number, then the least
   direct reason, then the longest) are deferred to the nightly and listed in the summary.

`scripts/ci/select.test.ts` fails when a tracked file matches no rule and no `nothing` glob,
when a spec is reachable from no rule or list, and pins the replay of the 11 failures that
pull requests caused themselves (`tests/replay-11.json`, `scripts/ci/prHistory.mjs`,
`node scripts/ci/replay.mjs`). **A new spec file or directory needs a line in
`tests/areas.json` in the pull request that adds it**, and a test missing from
`e2e/timings.json` counts as 60 s (game) or 120 s (multiplayer).

**Timings:** `e2e/timings.json` (median seconds per test over several runs; `patterns` price
a generated family such as the lab tests). Refresh it with
`node scripts/ci/timings.mjs --refresh <merged.json>…` (the `e2e-timings` artifact of `main` runs, or
the nightly's suite reports) when the nightly issue says it is more than 7 days old, or when
your own new spec is missing from it.

**What may enter the gate:**

1. No assertion on elapsed wall-clock time except one emergency brake per area
   (`*.brake.test.ts`, below). A millisecond comparison is a `*.perf.test.ts` test; the gate
   asserts counters.
2. Waits only on game state and counters (`isReady`, `whenIdle`, frame and draw counts,
   `untilNet`). A Playwright or `expect.poll` timeout is a safety net, never what the test
   checks; no timeout below 10 s on a wait for another page or a rendered result.
3. No dependence on real time passing in a room: room specs use one room time and the
   delivery barrier (Test 1c) unless they are wall-clock specs (`docs/test-1c-plan.md`, 6.3).
4. A new or changed spec is run once by `npm run affected` before a push. Instability
   shows in the nightly's bounded repeat (three runs), not in a repeat of your own.

**Marking.** A browser test of the nightly tier carries the tag: `test('…', { tag:
'@nightly' }, …)`, with a comment that gives the reason (a load or endurance test, or a test
whose subject is real time or the real connection). `playwright.config.ts` leaves `@nightly`
out of the gate (`MC_NIGHTLY=1` keeps them in; the nightly sets it). Never pass
`--grep-invert` on the command line: it would replace the config's list and put the
quarantined tests back. Tagged: `bench.spec.ts`, `soak.spec.ts`, `padSoak.spec.ts`,
`torchSoak.spec.ts`, `netTest.spec.ts`, `mpHarden` AC14.1, AC14.3, AC14.4, `mpMenus` AC7.2,
AC7.4–AC7.6, AC7.8, AC7.9, `mpRooms` AC5.6 and AC5.11.

## Time limits: a net for hangs

1. **Test timeout:** the default stays 120 s per test. A test sets its own timeout only with a
   comment naming its slowest measured nightly duration; the timeout is at least 3 × that
   duration.
2. **Too long:** a test whose slowest duration in the last 7 nightlies is above a third of its
   timeout is listed in the nightly issue under "Too long"; the next session that touches its
   area splits it or speeds it up. Raising the timeout alone does not satisfy rule 1.
3. **Playwright stops before the job:** every browser job runs with `globalTimeout` = job
   limit − 5 minutes (`MC_GLOBAL_TIMEOUT_MIN`), so the report is always written: gate `e2e`
   jobs 15 / 10, nightly suite shards 60 / 55.
4. **Cut-offs count:** a test cut off by `globalTimeout`, interrupted or "did not run" is a
   failure in `report` and in the issue, named with its title; a job without a report is named
   with the specs it was given.

## Unit test passes, counters, brakes and the perf tier

`npm test` is the ordinary pass: all files except `*.slow.test.ts`, `*.solo.test.ts` and
`*.brake.test.ts`. `npm run test:all` runs every pass: ordinary, then solo and brake files one
after the other, then slow (the nightly's coverage run covers all of them). Put a new test into
the kind of file it belongs to; `*.perf.test.ts` files are in no pass (`vite.config.ts` excludes
them unless `MC_PERF=1`). If the ordinary pass makes `npm run check` slower than 90 s, the
slowest ordinary files become `*.slow.test.ts`.

- **Counters** (`src/world/generation/stats.ts`, `lightStats.ts`, `meshStats`, `scanStats`,
  `CreatureSim.creatureTicks`, `CampPlanner.stats`): pure modules count their work in plain
  integers, once per column, queue run or chunk, never per inner-loop cell. Tests pin exact
  values for seed 1337 (`counters.test.ts` next to the code) or assert the ratio of the
  original AC between two counted runs. A deliberate change to a generator, the light code
  or the mesher updates the pins in the same commit, with the reason.
- **Brakes** (`*.brake.test.ts`, one per area: generation, meshing, light, radar, creatures,
  actions, net, input, figure, health): the only wall-clock limits among the unit tests, at
  three times the slowest baseline (a ratio of two same-run measurements where one exists),
  best of several rounds, measured up to three times (`expectBrake`, `bestOfBoth`,
  `src/testing/timing.ts`; Test 2b removes the attempt loop). They run alone, in
  `npm run test:brakes` and in `test:all`, and in the nightly's `brakes` job. A brake that
  fails means a real slowdown; never loosen it to get green.
- **`npm run test:perf`** (`scripts/ci/perf.mjs`): every `*.perf.test.ts` file alone
  (`expectFasterThan(value, limit, name)` prints a `PERF {json}` line), writes
  `perf-results.json`, exits non-zero on a broken limit or a repeated name. The nightly's
  `perf` job runs it three times and keeps the median. Run it locally only when a plan
  touches a hot path.
- **Guard:** `src/util/timingRules.test.ts` fails if either call appears outside those files.

## Quarantine

`tests/quarantine.json`: `[{ "test": "<file> › <full title>", "since": "YYYY-MM-DD",
"class": "A|B|C|D|perf", "evidence": "run #…", "issue": <number or null> }]`. Browser tests
are named as `e2e/<spec> › <title>` (a describe group's title comes between, joined by `›`);
a unit test as `src/… .test.ts › <title>` (a unit entry skips the whole file).

- **What it does.** `playwright.config.ts` (`grepInvert`) and `vite.config.ts` (`exclude`)
  read the list through `scripts/ci/quarantine.mjs`; the gate and the nightly's suite skip the
  tests. `MC_QUARANTINE=run` runs them; the nightly's `quarantine` job runs exactly them × 10
  (`node scripts/ci/quarantine.mjs --grep` prints the pattern).
- **`scripts/ci/quarantine.test.ts`** checks the file's shape, that every entry names an
  existing test, and prints the limits below as warnings.
- **Entering.** A test that fails for a reason unrelated to your change goes to quarantine
  with a named cause (a class and the evidence): one commit `tests: quarantine <test>` in
  your own pull request, a line in the nightly issue's quarantine table and in your report.
  You do not fix it there, and you never skip, disable or weaken a test to get green.
- **Leaving.** A small fix PR removes the entry once the test passed 10 of 10: in the
  nightly's quarantine job, locally under load (`node -e "for(;;);" &` three times, then
  `npx playwright test <file> -g "<title>" --repeat-each 10`, then stop the three loops), or in
  a `repeat.yml` run (below).
- **Limits.** More than 5 entries, or one older than 30 days: the next session's first task
  is a small fix PR for the oldest entry.

## Repeat measurements

`.github/workflows/repeat.yml` (`workflow_dispatch` only) runs listed browser tests × `repeat`
(default 20) over `shards` (default 16, at most 20) parallel jobs, quarantine off, and writes
runs and failures per test into the job summary and the artifact `repeat-results.json`.
`tests` takes one line each: a preset, `e2e/<spec> › <title>` or `e2e/<spec>`. Presets
(`scripts/ci/repeatList.mjs`): `room` (every gate test of `e2e/mp*.spec.ts`),
`former-quarantine` (`tests/repeat-sets.json`). Pass `ref` as a SHA to pin the commit. Each
run is its own concurrency group. Sizing: shards ≈ tests × repeat × 30 s / 40 min.

```bash
gh api -X POST repos/{owner}/{repo}/actions/workflows/repeat.yml/dispatches -f ref=<branch> -f 'inputs[tests]=room' -f 'inputs[repeat]=20' -f 'inputs[shards]=16'
```

## The deferred rule

The gate has a cap of 8 shards; what does not fit is deferred to the nightly. **Before a merge those
tests run once on the branch** (Chain 1; first used in Language 1), so the cap never decides how
large a part or package is:

1. Wait until `CI result` is green on the head commit. Take the artifact `gate-plan` of that run
   (its `deferred` list; the summary of `select` only counts per file).
2. Dispatch them, with the script's shard count:

   ```bash
   gh api repos/{owner}/{repo}/actions/artifacts/<id of gate-plan>/zip > plan.zip
   unzip -o plan.zip gate-plan.json
   node scripts/ci/deferred.mjs gate-plan.json <branch> <head SHA> > dispatch.json
   gh api -X POST repos/{owner}/{repo}/actions/workflows/repeat.yml/dispatches --input dispatch.json
   ```

   Exit code 3 with "Nothing was deferred" means there is nothing to run. Delete the three files.

3. All green, or the pull request is not merged. A failure is fixed on the branch like one of the
   gate (or quarantined, if it is unrelated and that is shown). After the fix the failed tests run
   again, and the whole list only if the fix changed the game (`src/`).
4. The report or the pull request links the run. Never use `nightly.yml` for this: its last job
   writes the nightly issue.

`@nightly` tests are never in the list; they run in the next nightly on `main`.

## No second try

There are no retries: `playwright.config.ts` has `retries: 0` everywhere, `repeat.yml` runs
with `--retries 0`, and a pass on a second attempt does not exist. A failing test is fixed at
its cause or quarantined with a named cause. Nobody re-runs a failed job to get green; the
one exception is an infrastructure failure before any test ran (a browser download), re-run
once and recorded in the report. Test 2b removes the helpers' own repeats (the `joinRoom`
rejoin, the brakes' attempt loop) together with their causes.

## Nightly

`.github/workflows/nightly.yml`: `schedule` once a day (outside 14–17 UTC) and
`workflow_dispatch` with `ref` (default the selected ref), `hunt` (extra tests for the repeat),
`repeat` (default 3), `quarantine_repeat` (default 10) and `simulate_schedule` (acts like the
schedule: skips when the commit is the SHA in the issue). The schedule can start late (up to
20 hours), so a session dispatches it when the issue is stale (session rule below).

Jobs: `plan` (SHA skip; the shard lists of the whole suite from `e2e/timings.json`, at most
about 20 minutes of wall time each; the repeat list), `build`, `suite` (matrix: every browser
test once, `@nightly` tests included, quarantined ones skipped, `MC_NIGHTLY=1`, no retries,
`globalTimeout` 55 of 60 minutes), `coverage` (`npm run test:coverage` over every unit file,
85 % threshold), `brakes` (`npm run test:brakes`), `perf` (× 3, median), `quarantine`
(× `quarantine_repeat`, 3 shards), `repeat` (below), `references` (the unused-reference check
over the suite's report), `status` (writes the issue).

**The bounded repeat** (`repeat` job, 2 shards, at most 60 test-minutes counting each test
once per run): in this order, last night's failing tests, the tests of spec files changed on
`main` since the last nightly (newest change first), the dispatch's `hunt` list; each × 3.
What does not fit is listed as "not hunted".

**The issue "Nightly status"** (label `nightly`, opened by the first run, never closed): date
and SHA; the tiers (gate on `main`, suite, coverage, brakes, perf, quarantine, repeat,
references); **Failing tests**: every failure, timeout, cut-off and did-not-run test of the
suite with its duration and the job link, and every job without a report with its specs;
**Unstable**: tests that failed in the suite and passed their repeat; **Too long**
(time limits, rule 2); **Not hunted**; the age of `e2e/timings.json`; the perf trend (the last
14 medians per test in a JSON block, flagged above +20 %) and the slowest durations of the
last 7 nights; the quarantine table. The body is edited, never commented, so nothing
notifies. The scripts are `scripts/ci/nightly.mjs` with unit tests on recorded JSON.

## Session rule

At its start every session reads the issue "Nightly status" (`gh api
'repos/{owner}/{repo}/issues?labels=nightly&state=all'`).

1. **Stale:** if the SHA in the issue is not `main`'s head, dispatch `nightly.yml` on `main`
   (`gh api -X POST repos/{owner}/{repo}/actions/workflows/nightly.yml/dispatches -f ref=main`)
   and go on with the task. Read the result when it arrives; a red result is handled by rule 2
   before the session's own pull request merges.
2. **Red:** classify each failure first. A real regression gets its own small fix PR before
   the task; an unstable or unrelated test goes to quarantine with a named cause (above).
3. **Issue older than two days after the last `main` commit:** the nightly is not running
   (GitHub disables schedules after 60 days without repository activity). Re-enable it:
   `gh api -X PUT repos/{owner}/{repo}/actions/workflows/nightly.yml/enable`; if refused, say
   so in the report.
4. The report names the nightly state the session found.
5. If the quarantine is over its limits, the oldest entry's fix PR is the first task.
6. **In a chain** (`.claude/skills/implement-plan/chain.md`) every merge moves `main`, so each package
   session dispatches the nightly at its start, and the last one again after its merge. A red
   result that an earlier package of the chain caused gets one fix PR; if that does not solve it,
   the chain stops.
