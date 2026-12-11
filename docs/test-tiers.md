# Test tiers, quarantine, retries and the nightly

The rules of Test 1 (`docs/test-1-plan.md`; reports `docs/test-1a-report.md` on). A red
pull request gate means a real defect; what depends on CPU, real time or the network
leaves the gate for the nightly run, which reports into one GitHub issue.

## Tiers

| Tier        | Runs                                                       | Holds                                                                                                                                |
| ----------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| **Gate**    | every commit locally (unit part), every PR and `main` push | unit tests, coverage, build, browser specs except `@nightly` and quarantined ones                                                    |
| **Nightly** | `.github/workflows/nightly.yml`, on `main`                 | `@nightly` browser tests, the quarantined tests × 10, a flake hunt over flaky and changed specs (the perf trend joins it in Test 1b) |

**What may enter the gate:**

1. No assertion on elapsed wall-clock time except one emergency brake per area (Test 1b
   introduces them; until then `expectFasterThan` stays as it is).
2. Waits only on game state and counters (`isReady`, `whenIdle`, frame and draw counts,
   `untilNet`). A Playwright or `expect.poll` timeout is a safety net, never what the test
   checks; no timeout below 10 s on a wait for another page or a rendered result.
3. No dependence on real time passing in a room: room specs use the step clock (Test 1c)
   unless they are listed as wall-clock specs in the plan, section 6.6.
4. A new or changed browser spec passes `npx playwright test <file> --repeat-each 3`
   locally before its commit (named in the commit body).

**Marking.** A browser test of the nightly tier carries the tag: `test('…', { tag:
'@nightly' }, …)`, with a comment that gives the reason (a load or endurance test whose
subject needs the wall clock). `playwright.config.ts` leaves `@nightly` out of the gate
(`MC_NIGHTLY=1` keeps them in; the nightly sets it and passes `--grep @nightly`). Never pass
`--grep-invert` on the command line: it would replace the config's list and put the
quarantined tests back.

Tagged now: `mpHarden` AC14.3 (soak) and AC14.4 (50 000 edits), `padSoak` (2),
`soak.spec.ts` (2).

## Unit test passes

Wall-clock limits go through `expectFasterThan` (`src/testing/timing.ts`): enforced by
`npm test`, skipped under coverage, which distorts timings; CI runs both. `npm test` runs
three passes: all ordinary files side by side; then `*.solo.test.ts` one after the other,
alone (comparisons of two times with a tight limit, e.g. generation at most 20 % slower than
Phase 1, meshing with light, which a busy machine shifts); last `*.slow.test.ts` (heavy
tests without a tight limit, mostly comparisons with the light reference). Put a new test
into the kind of file it belongs to; in a solo file warm both sides up and take the best of
many rounds, the two sides in turn.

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
  `npx playwright test <file> -g "<title>" --repeat-each 10`, then stop the three loops.
- **Limits.** More than 5 entries, or one older than 30 days: the next session's first
  task is a small fix PR for the oldest entry. The initial entries of Test 1a are exempt
  until Test 1c is merged; 1c empties them or records why one stays.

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
Jobs: `e2e-nightly` (the `@nightly` tests), `quarantine` (the list × `repeat`),
`flake-hunt` (tests reported flaky since the last nightly, spec files changed on `main`
since then, and the dispatch list, each × `repeat`), `status` (writes the issue).

**The issue "Nightly status"** (label `nightly`, opened by the first run, never closed): date
and SHA of the last run; green or red per tier (the gate on `main`: the latest `ci.yml`
run; e2e-nightly; quarantine; flake hunt); failing tests; flaky tests since the last
nightly (those of the last 7 days) with counts and quarantine candidates; the quarantine table with each test's pass
rate. The body is edited, never commented, so nothing notifies. The scripts are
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
