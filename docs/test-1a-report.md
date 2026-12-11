# Test 1a report – tiers, quarantine, retries, nightly, session rule

Plan: `docs/test-1-plan.md` (section 10, "Test 1a"); rules: `docs/test-tiers.md`.

## What was built

- `scripts/ci/flakeHistory.mjs` (+ tests): failures per test and class, runs green only
  after a re-run, from the Actions API (`--fetch`) or recorded JSON.
- `tests/quarantine.json` (16 entries at the end), read by `playwright.config.ts` (`grepInvert`) and
  `vite.config.ts` (`exclude`) through `scripts/ci/quarantine.mjs`; `quarantine.test.ts`.
- `@nightly` on six tests (`mpHarden` AC14.3 and AC14.4, `padSoak` ×2, `soak.spec.ts` ×2).
  The gate lists 463 browser tests (480 with quarantine and nightly: 480 − 11 − 6 = 463 at
  the first measurement; the 12th entry later made it 462 plus the entry's test).
- `retries: 1` in CI (`MC_RETRIES` overrides); the `report` job writes the flaky list into
  the summary and `flaky.json` (`scripts/ci/flaky.mjs`) and fails on an unused reference
  (`scripts/ci/references.mjs`). `ci.yml` has `workflow_dispatch`.
- `.github/workflows/nightly.yml` + `scripts/ci/nightly.mjs` (+ tests): plan, build,
  e2e-nightly, quarantine (3 shards), flake-hunt, status; issue #70 "Nightly status".
- `docs/test-tiers.md`; session rule in root `CLAUDE.md` (24 000 bytes); gate rule in
  `e2e/CLAUDE.md`; `docs/architecture.md` "CI jobs"; `repoHygiene` without the count.

## Acceptance criteria

- **AC1.1** `flakeHistory.mjs` over runs #166–#497 (338 run attempts): 11 of 34 finished
  `main` runs failed (plan: 11 of 32); five runs green only after a re-run (#366, #391,
  #425, #432, #485). Per-test counts differ slightly from the plan's table (titles changed
  over time, so some tests appear under two titles, e.g. `mapLayers` AC7.1). Class A–D
  assignment is by `CLASS_RULES`; tests failing once in a dev branch fall into D.
- **AC1.2** Quarantined tests × 10, three CPU cores busy (`node -e "for(;;);"` ×3), one
  worker, software WebGL: **110 of 110 passed** (58.5 min). The same tests in the nightly
  on GitHub runners fail sometimes (issue #70 shows pass rates such as 9/10 for `mpMenus`
  AC7.4 and `mpFigure` AC12.5): the instability shows on CI runners, not under local load.
  Not run locally: the six nightly tests and the class D single cases.
- **AC1.3** `docs/test-tiers.md`; root `CLAUDE.md` has the session rule and a pointer and is
  24 000 bytes (moved the unit-pass paragraph and shortened the device-test paragraph).
- **AC1.4** Quarantine file, readers, test, 12 entries (all class A–D tests seen failing
  on `main` or green only after a re-run, except those moved to `@nightly`; plus
  `worldMenu` AC4.6, found flaky in stability run #514). `chestHint`, `night` were not on
  `main`/re-runs and stay in the gate.
- **AC1.5** Dispatched run #502 with a throwaway test that passes only on its retry: the
  `report` job's `flaky.json` named it and the summary listed it (game, shard 4).
- **AC1.6** Nightly run 1 (push trigger, temporary) created issue #70 with label `nightly`;
  run 2 edited the body (0 comments, `updated_at` moved); a dispatch with
  `simulate_schedule` on an unchanged SHA skipped everything after `plan`.
- **AC1.7** Gate spec count 463 after tagging; the nightly ran the six (`e2e-nightly`
  green).
- **AC1.8** Throwaway reference `throwaway-unused.png`: the `report` job failed with
  "unused reference" (run #502); removed again.
- **AC1.9** Stability criterion: see the last section.

## Decisions and deviations

- **Dispatching `nightly.yml`** on a branch answers 404 until the file is on the default
  branch. A temporary `push` trigger (limited to this branch and the file) registered it;
  it was removed before the final runs, and dispatch kept working.
- **Quarantine runs by `grepInvert` in the config**, not a fixture: one place, also covers
  specs that do not use `fixtures.ts`. A command-line `--grep-invert` would replace it, so
  the rule says never to pass one. `@nightly` is left out the same way (`MC_NIGHTLY=1`).
- **Unit quarantine skips the whole file** (Vitest cannot skip one test from the config).
- **Unused references (AC1.8):** the merged JSON does not name compared screenshots, so the
  check is static plus the run: a reference is used if a spec names it (literally or in a
  template) and one of those specs ran a test in the merged run.
- **Flaky list window:** the issue lists flaky tests of the last 7 days (the candidate
  window), not "since the last nightly" as in plan 6.5.
- **Perf tier:** the issue has the row and an empty trend block, filled in by Test 1b.
- **Quarantine job in 3 shards** (`--shard i/3` with `--repeat-each`) to stay inside its
  time limit; unit entries run in shard 1.
- **Shards:** `e2e/shards.json` was not rebalanced; the six tagged tests and the
  quarantined ones simply run nothing in their shards. Shard times stayed within budget
  (run #502 total test time 110 min over 7 shards).
- The nightly's flake hunt had nothing to run in runs 1–3 (no changed specs, no flaky
  reports); its tier shows "nothing to run or no result".
- Local `actionlint` lacks shellcheck; CI's found an unused loop variable (fixed).

## Review findings fixed after the pull request opened

Copilot's review of the nightly (8 findings, all accepted): the unit-quarantine step runs
after browser failures and completes every repeat; the flake hunt runs with
`MC_QUARANTINE=run MC_NIGHTLY=1` (it must be able to repeat quarantined tests); the listed
hunt runs after a failed changed-spec hunt; `plan` resolves the SHA once and every job and
the issue use it; the flaky-run collection pages through the history; `status` takes the
jobs' conclusions (`needs`) so a lost shard is red; the issue's flaky tally is limited to
seven days; titles are matched segment by segment (a describe group is joined by spaces in
Playwright's grep). A second Copilot review (5 findings, all accepted): a nightly whose build failed shows its
test tiers red (skipped jobs count as lost) and records no SHA, so the next schedule does
not skip the untested commit; failed-test titles keep a number in parentheses (the last
duration delimiter ends the title); deleted specs and specs the checkout lacks are left out
of the hunt; the hunt collects by run id (`<!-- nightly-runs: … -->` in the issue), so a run
that completed after the last collection is still hunted. Unit entries still have no per-test pass rate (their job result counts).

## Known issues

- Three of the quarantined tests failed in nightly #3 (×10 on runners); that is the data
  Test 1c uses. The quarantine is over its limits (12 entries); 1a's entries are exempt
  until 1c is merged.
- The nightly's quarantine tier is red by design while flaky tests are in it.
- Gate count: 458 browser tests per run at the end (463 before the stability quarantines).

## Suggestions for Test 1b and 1c

- 1b: fill the perf row and trend block (`nightly.mjs` `issueBody`); the `unit-timed` job
  stays until the brakes exist.
- 1c: start with `mpMenus` AC7.4, `mpFigure` AC12.5 and AC12.4 (nightly pass rates 9/10).

## Stability criterion (AC1.9)

Dispatched `ci.yml` runs on the branch, every run attempt 1, counted from the merged report:

1. Runs #506–#515 (`1feb4ba`): all green, but #514 had one retried pass (`worldMenu`
   AC4.6). Quarantined; count restarted.
2. Runs #517–#526 (`26cfc8f`): all green, but four retried passes (#518 `chestTouch` AC5.3
   at 640 × 360, #523 `night` AC8.3, #524 `mpCaves` AC4.3, #525 `radarPlaces` circle
   size). Quarantined; count restarted.
3. **Runs #529–#538 (`e59b44d`): 10 of 10 green, 458 tests each, 0 flaky, 0 failed.** The
   criterion is met on this code. Later commits change only documentation.

Lesson for 1c: five more tests turned out flaky within 20 runs; they are in the
quarantine with their run numbers (16 entries, exempt until 1c). The retry hides these
failures from the gate, so the flaky list is what shows them.
