# Test tiers, quarantine, retries and the nightly

The rules of Test 1 (`docs/test-1-plan.md`; reports `docs/test-1a-report.md` on). A red
pull request gate means a real defect; what depends on CPU, real time or the network
leaves the gate for the nightly run, which reports into one GitHub issue.

## Tiers

| Tier        | Runs                                                       | Holds                                                                                                                                         |
| ----------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gate**    | every commit locally (unit part), every PR and `main` push | unit tests (counters, area brakes), coverage, build, browser specs except `@nightly` and quarantined ones                                     |
| **Nightly** | `.github/workflows/nightly.yml`, on `main`                 | `npm run test:perf` (median of three, trend), `@nightly` browser tests, the quarantined tests × 10, a flake hunt over flaky and changed specs |

**What may enter the gate:**

1. No assertion on elapsed wall-clock time except one emergency brake per area (`*.brake.test.ts`,
   below). A millisecond comparison is a `*.perf.test.ts` test; the gate asserts counters.
2. Waits only on game state and counters (`isReady`, `whenIdle`, frame and draw counts,
   `untilNet`). A Playwright or `expect.poll` timeout is a safety net, never what the test
   checks; no timeout below 10 s on a wait for another page or a rendered result.
3. No dependence on real time passing in a room: room specs use one room time and the
   delivery barrier (Test 1c) unless they are wall-clock specs (`docs/test-1c-plan.md`, 6.3).
4. A new or changed browser spec passes `npx playwright test <file> --repeat-each 3`
   locally before its commit (named in the commit body).

**Marking.** A browser test of the nightly tier carries the tag: `test('…', { tag:
'@nightly' }, …)`, with a comment that gives the reason (a load or endurance test whose
subject needs the wall clock, or the fallback exit of `docs/test-1c-plan.md`, 6.6, naming the
`netRig` test that keeps its room logic in the gate). `playwright.config.ts` leaves `@nightly` out of the gate
(`MC_NIGHTLY=1` keeps them in; the nightly sets it and passes `--grep @nightly`). Never pass
`--grep-invert` on the command line: it would replace the config's list and put the
quarantined tests back.

Tagged now: `mpHarden` AC14.3 (soak) and AC14.4 (50 000 edits), `padSoak` (2),
`soak.spec.ts` (2); fallback exit (Test 1c1): `mpHealth` AC9.8/AC9.9, `mpGathering` AC9.7.

## Unit test passes, counters, brakes and the perf tier

`npm test` runs three passes: all ordinary files side by side; then `*.solo.test.ts` and
`*.brake.test.ts` one after the other, alone; last `*.slow.test.ts` (heavy tests without a time limit). Put a new
test into the kind of file it belongs to. `*.perf.test.ts` files are not in any pass
(`vite.config.ts` excludes them unless `MC_PERF=1`).

- **Counters** (`src/world/generation/stats.ts`, `lightStats.ts`, `meshStats`, `scanStats`,
  `CreatureSim.creatureTicks`, `CampPlanner.stats`): pure modules count their work in plain
  integers, once per column, queue run or chunk, never per inner-loop cell. Tests pin exact
  values for seed 1337 (`counters.test.ts` next to the code) or assert the ratio of the
  original AC between two counted runs. A deliberate change to a generator, the light code
  or the mesher updates the pins in the same commit, with the reason. Counting costs below
  2 % per area (`docs/test-1b-report.md`).
- **Brakes** (`*.brake.test.ts`, one per area: generation, meshing, light, radar, creatures,
  actions, net, input, figure, health): the only wall-clock limits of `npm test`, at three
  times the slowest baseline (a ratio of two same-run measurements, the sides in turn, where
  one exists), best of several rounds, measured up to three times: a brake fails only when
  all attempts miss (`expectBrake`, `bestOfBoth`, `src/testing/timing.ts`). They run alone,
  in the solo pass of `npm test` and in `npm run test:brakes`; beside other files a busy
  machine failed two in twenty runs. Skipped under coverage, so the `unit-timed` job of
  `ci.yml` runs `npm run test:brakes` plain. A brake that fails in the gate means a real
  slowdown; never loosen it to get green.
- **`npm run test:perf`** (`scripts/ci/perf.mjs`): every `*.perf.test.ts` file alone, the
  former millisecond tests unchanged (`expectFasterThan(value, limit, name)` prints a
  `PERF {json}` line), writes `perf-results.json` (`{ test, value, limit, unit }`), exits
  non-zero on a broken limit or a repeated name. The nightly's `perf` job runs it three
  times and keeps the median. Run it locally only when a plan touches a hot path.
- **Guard:** `src/util/timingRules.test.ts` fails if either call appears outside those files.

## Quarantine

`tests/quarantine.json`: `[{ "test": "<file> › <full title>", "since": "YYYY-MM-DD",
"class": "A|B|C|D|perf", "evidence": "run #…", "issue": <number or null> }]`. Browser tests
are named as `e2e/<spec> › <title>` (a describe group's title comes between, joined by `›`);
a unit test as `src/… .test.ts › <title>` (a unit entry skips the whole file).

- **What it does.** `playwright.config.ts` (`grepInvert`) and `vite.config.ts`
  (`exclude`) read the list through `scripts/ci/quarantine.mjs`; the gate skips the tests.
  `MC_QUARANTINE=run` runs them; the nightly's `quarantine` job runs exactly them × 10
  (`node scripts/ci/quarantine.mjs --grep` prints the pattern).
- **`scripts/ci/quarantine.test.ts`** checks the file's shape, that every entry names an
  existing test, and prints the limits below as warnings.
- **Entering.** A session that meets an unstable test unrelated to its work adds the
  entry in its own PR (one commit `tests: quarantine <test>`), notes it in the nightly
  issue's quarantine table and in its report. It does not fix it there.
- **Leaving.** A small fix PR removes the entry once the test passed 10 of 10: in the
  nightly flake hunt (dispatch `nightly.yml` on the fix branch with the test in `hunt`) or
  locally with load: run `node -e "for(;;);" &` three times, then
  `npx playwright test <file> -g "<title>" --repeat-each 10`, then stop the three loops; or
  a `repeat.yml` run with the test × 10 or more (below).
- **Limits.** More than 5 entries, or one older than 30 days: the next session's first
  task is a small fix PR for the oldest entry. The initial entries of Test 1a are exempt
  until Test 1c is merged; 1c empties them or records why one stays.

## Repeat measurements

`.github/workflows/repeat.yml` (`workflow_dispatch` only, Test 1c) runs listed browser tests
× `repeat` (default 20) without retries over `shards` (default 16, at most 20) parallel
jobs, quarantine off, and writes runs and failures per test into the job summary and the
artifact `repeat-results.json`. `tests` takes one line each: a preset, `e2e/<spec> › <title>`
or `e2e/<spec>`. Presets (`scripts/ci/repeatList.mjs`): `room` (every gate test of
`e2e/mp*.spec.ts`), `former-quarantine` (the 18 Test 1a entries, `tests/repeat-sets.json`).
Pass `ref` as a SHA to pin the commit. Each run is its own concurrency group, so it never
cancels or waits for the nightly or `ci.yml`. Sizing: shards ≈ tests × repeat × 30 s / 40 min.

```bash
gh api -X POST repos/{owner}/{repo}/actions/workflows/repeat.yml/dispatches -f ref=<branch> -f 'inputs[tests]=room' -f 'inputs[repeat]=20' -f 'inputs[shards]=16'
```

## Retries

`retries: process.env.CI ? 1 : 0` for browser tests, never for unit tests. A test that
passes on its retry is **flaky** in Playwright's report. The `report` job of `ci.yml` lists
flaky tests in the job summary and writes `flaky.json` into the `e2e-timings` artifact. The
nightly collects the `flaky.json` of every CI run since the last nightly; a test flaky
twice within 7 days is a **quarantine candidate**.

## Nightly

`.github/workflows/nightly.yml`: `schedule` once a day (outside 14–17 UTC) and
`workflow_dispatch` with the inputs `ref` (default `main`), `hunt` (extra tests, one
`<file> › <title>` per line), `repeat` (default 10) and `simulate_schedule` (acts like the
schedule: skips when `main`'s SHA is the one in the issue). The first job reads the SHA in
the issue body (`<!-- nightly-sha: … -->`) and skips everything when it equals `main`'s head.
Jobs: `perf` (`npm run test:perf` × 3, median per test), `e2e-nightly` (the `@nightly` tests), `quarantine` (the list × `repeat`),
`flake-hunt` (tests reported flaky since the last nightly, spec files changed on `main`
since then, and the dispatch list, each × `repeat`), `status` (writes the issue).

**The issue "Nightly status"** (label `nightly`, opened by the first run, never closed): date
and SHA of the last run; green or red per tier (the gate on `main`: the latest `ci.yml`
run; e2e-nightly; quarantine; flake hunt); failing tests; flaky tests since the last
nightly (those of the last 7 days) with counts and quarantine candidates; the quarantine table with each test's pass
rate; the perf trend (the last 14 medians per test in a JSON block, the change against the earlier median, flagged above +20 %). The body is edited, never commented, so nothing notifies. The scripts are
`scripts/ci/nightly*.mjs` with unit tests on recorded JSON.

## Session rule

At its start every session reads the issue "Nightly status" (`gh api
'repos/{owner}/{repo}/issues?labels=nightly&state=all'`).

1. **Red:** classify each failure first. A real regression gets its own small fix PR before
   the task; a flaky test goes to quarantine (above); quarantine candidates are quarantined.
2. **Issue older than two days after the last `main` commit:** the nightly is not running
   (GitHub disables schedules after 60 days without repository activity). Re-enable it:
   `gh api -X PUT repos/{owner}/{repo}/actions/workflows/nightly.yml/enable`; if refused, say
   so in the report.
3. The report names the nightly state the session found.
4. If the quarantine is over its limits, the oldest entry's fix PR is the first task.
