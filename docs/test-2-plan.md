# Test 2 plan – a small, fast pull request gate; the full suite in the nightly

A round of work on CI and the tests, not a game phase. Planned with the owner on 2026-12-21;
built in two parts (Test 2a, Test 2b), each in its own implementation session with one
branch and one pull request (`CLAUDE.md`, rule 5). Reports: `docs/test-2a-report.md`,
`docs/test-2b-report.md`. Earlier rounds: `docs/test-1-plan.md`, `docs/test-1c-plan.md`;
the rules they left are in `docs/test-tiers.md`, which this plan rewrites.

## 1. Goal

An implementation session waits about 10 minutes for `CI result`, not over half an hour.
It sees only failures that come from its own change. The pull request gate runs a small
fixed core plus the tests of the areas the change touches. The full suite runs once a day
in the nightly, without retries, and names every failure, timeout and cut-off test.

## 2. Findings (owner's evidence, checked in planning)

Source: the Actions API, `ci.yml` runs #887–#988 and `nightly.yml` runs #1–#28
(2026-12-11 to 2026-12-21), plus the logs of every red `main` job.

- **Confirmed: the red `main` runs.** There are seven: #893, #907, #936, #945, #957,
  #975 and #978. Each one hit a time limit:
  - `mpFigure` AC12.4/AC12.8: 4.0 min against a 240 s test timeout, on both tries (#893,
    #936)
  - `mpMenus` AC7.5: 3.1 min against 180 s, on both tries (#907)
  - `labOpen` AC3.2 (5.1 min against 300 s) and `leafDecay` AC1.10 (30 s in
    `waitForFunction`, on both tries) in the same shard (#957)
  - job limit, cancelled: `checks` (#945), e2e-game 4/4 (#975), e2e-mp 1/3 (#978)
- **Confirmed: the size of one full browser run.** #986 ran 588 tests in 225 test-minutes
  (game: 513 tests, 173 min; multiplayer: 75 tests, 52 min). The longest specs:
  - `labOpen`: 832 s for 2 tests
  - `mpMenus`: 613 s
  - `mpRooms`: 608 s
  - `crafting`: 555 s
  - `save`: 533 s
  - `lab`: 489 s
- **New: serial files multiply a hang.** `mpFigure.spec.ts` and `mpRooms.spec.ts` run
  serially. One timed-out test leaves the rest of the file "did not run": 6 tests in #893
  and #936.
- **Confirmed: the nightly starts late.** The 03:37 UTC schedule started between 09:35
  and 23:44 UTC. Runs #20, #22, #24 and #28 were cancelled when `flake-hunt` hit its 75
  minutes, so the issue showed "Flake hunt: red (job cancelled, no report)".
- **Fonts.** `system-ui` resolves to Inter in the cloud container. The CI runner uses a
  wider font. DejaVu Sans is installed in both.
- **Not re-derived here.** The PR-side counts (32 attempts, 11 / 10 / 11, the 8 re-runs,
  the 11 self-inflicted failures) are taken from the owner's brief. Test 2a step 1
  recomputes them by script (AC-A1).
- Unit tests, from the owner's brief: the 33 `*.slow.test.ts` files take about 79 % of the
  unit time in `checks`. `npm run check` takes about 4 minutes and runs all of them.

## 3. Owner decisions

From the starting prompt:

1. **The full browser suite runs only in the nightly**, plus manual dispatch. It does not
   run per PR, before the merge or on every push to `main`. A regression outside the
   selected areas may show only after the merge; the next session fixes it first.
2. **No second try, for any test.** That means:
   - no Playwright retries
   - no re-running failed jobs to get green
   - no hidden repeats in helpers
     A failing test is fixed at its cause or quarantined with a named cause. The only
     exception is an infrastructure failure before any test ran (browser installation);
     Test 2 removes that cause where it can.

From the planning questions (2026-12-21):

3. **A push to `main` runs the same gate as a PR.** The selection is made against the
   previous `main` commit.
4. **Coverage runs in the nightly only.** The PR's `checks` runs plain unit tests.
5. **The area map is complete.** A unit test fails when any tracked file matches no rule.
   - Shared files (`Game.ts`, `config.ts`, `ui.css`, build config) select a fixed,
     budgeted shell set.
   - An e2e helper selects the specs that import it, within the budget.
6. **Unit tests are picked by the import graph** (`vitest related`), not by a hand map.
   The hand map covers browser specs only.
7. **The flake hunt becomes a bounded repeat.** It runs tests that failed in the last
   nightly and tests in spec files changed on `main`, × 3, sharded, under a fixed budget.
   What does not fit is listed as "not hunted". The quarantine × 10 stays.
8. **The nightly keeps one schedule.** A session dispatches the nightly at its start when
   the issue's SHA is not `main`'s head, and works on in parallel.
9. **Retries go first, helper repeats later.** Test 2a sets Playwright retries to 0 when
   the heavy and room tests leave the gate. Test 2b removes the `joinRoom` rejoin and the
   brakes' repeated attempts together with their causes.
10. **`--repeat-each 3` leaves the local rule.** Locally, the affected specs run once
    before a push to an open PR. New and changed tests get their × 3 in the nightly's
    bounded repeat.
11. **Large selections get more shards, then a cap.** The shard count follows the measured
    test-minutes, up to a cap. Beyond the cap, the least related specs go to the nightly
    and are listed as "deferred".
12. **Two parts:** 2a (the gate and the nightly together), 2b (causes and stale
    expectations).

## 4. Changes to the original scope

| Change                                                                                                                                                                                                                                                                                                                             | Reason                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Unit tests are selected by the import graph** (`vitest related`) instead of an explicit map; the hand map covers browser specs only.                                                                                                                                                                                             | A new slow test needs no map entry, and the graph cannot forget an importer. Browser specs talk to the built game by URL, so only they need a hand map. |
| **The map must cover every tracked file** (a failing unit test), and shared files select a budgeted shell set. The proposal asked what to do with unmapped paths.                                                                                                                                                                  | The gate never falls back to the full suite or silently to nothing. A new directory forces a map decision in the PR that adds it.                       |
| **Coverage moves to the nightly entirely**, not to a reduced PR variant.                                                                                                                                                                                                                                                           | It is most of `checks`' 15 minutes; a threshold for a subset would have to be measured again and maintained.                                            |
| **The flake hunt is replaced, not only bounded:** the full nightly run is the first try of every test, and the bounded × 3 repeat covers last night's failures and changed specs. Quarantine × 10 stays.                                                                                                                           | The full no-retry run already finds most instabilities; × 10 over changed specs is what hit the 75-minute limit.                                        |
| **Without retries there is no "flaky" in CI any more.** `flaky.json`, its collection by the nightly and the "flaky twice in 7 days" candidate rule are replaced. A test that fails in the nightly is classified by the next session (fix or quarantine). A test that fails once and passes its × 3 repeat is listed as "unstable". | The old rule depends on retries, which decision 2 removes.                                                                                              |
| **New: Playwright stops before the job limit** (`globalTimeout`), and the nightly names the tests of a shard that wrote no report.                                                                                                                                                                                                 | A shard killed by the job limit uploaded no report, so its failures reached no list (owner's evidence).                                                 |
| **New: serial mode removed** where the tests of a file do not depend on each other (`mpFigure`, `mpRooms`, 2b).                                                                                                                                                                                                                    | One hang currently drops the rest of the file (§ 2).                                                                                                    |
| **New: the slowest-test rule.** A test whose slowest nightly duration exceeds a third of its timeout is listed in the issue as too long, to be split or sped up.                                                                                                                                                                   | It makes "real headroom" checkable. Raising a timeout alone does not make a test pass the rule.                                                         |
| **The font fix is test-only:** a test-mode stylesheet sets DejaVu Sans, which both machines have. The product's CSS stays as it is.                                                                                                                                                                                                | Hard rule 1 forbids committing a font file. The players' look must not change for a test concern.                                                       |
| **The session-start nightly rule gains a dispatch:** an issue whose SHA is not `main`'s head means the session dispatches `nightly.yml` and reads the result before its own PR merges.                                                                                                                                             | Decision 8; the schedule starts up to 20 hours late.                                                                                                    |
| **`--repeat-each 3` moves from the local rule to the nightly's bounded repeat.**                                                                                                                                                                                                                                                   | Decision 10; it tripled the local spec time.                                                                                                            |
| **The 11-failure replay has a target:** at least 8 of 11 must be caught by the map. Otherwise the map is extended within the budget, and what stays uncaught is explained.                                                                                                                                                         | A replay without a bar decides nothing.                                                                                                                 |

## 5. Out of scope (do not build)

- new game features, and Menu 1
- paid or self-hosted runners (no runner on the Pi)
- deleting a test without naming what still covers its behaviour
- notifications from the nightly beyond editing the issue body
- changing what a test checks, except the replacements listed in § 6.9 and § 8
- moving room specs out of the browser
- changes to the game's own text or behaviour, except where a root cause in 2b is a game
  bug (then the smallest fix, recorded)

## 6. Specification

### 6.1 Tiers

| Tier                        | Runs                                                              | Holds                                                                                                                                                                                                                                                                                       |
| --------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Commit** (local)          | `npm run check` before every commit                               | type check, lint, docs budget, ordinary unit tests; target below 90 s in the container                                                                                                                                                                                                      |
| **Affected** (local)        | `npm run affected` once before a push to a branch with an open PR | the slow, solo and brake unit files `vitest related` links to the branch's changes; the browser specs the gate would select, without the core                                                                                                                                               |
| **Gate** (`ci.yml`)         | every PR event, every push to `main`, dispatch                    | `checks` (actionlint, lint, docs budget, type check, ordinary unit tests plus the related slow and solo files, no coverage); `build`; the browser **core** plus the **selected** specs, sharded by measured time; `report`; `CI result`                                                     |
| **Nightly** (`nightly.yml`) | schedule once a day, dispatch                                     | the whole browser suite once, without retries (all projects, `@nightly` tests included, quarantine off as a separate job); coverage with the 85 % threshold over every unit file; the area brakes; `npm run test:perf` × 3; quarantine × 10; the bounded repeat; the unused-reference check |

`@nightly` keeps its meaning: never in the gate, always in the nightly. A new tag `@core`
is not used. The core is a list in `tests/gate.json` (§ 6.2), so its budget can be checked.

### 6.2 The PR gate

- **Triggers:**
  - `push` to `main` only; the duplicate push run on branches goes
  - `pull_request` (the same types as today)
  - `workflow_dispatch` with an optional input `files` (a list of changed paths, to measure
    the gate for a change set)

  Concurrency stays as it is: a newer push cancels the older PR run. The rule "fix
  pushes" (§ 6.8) forbids pushing before the run has finished.

- **Jobs:** `select`, then `checks` and `build` side by side, then `e2e` (matrix from
  `select`), then `report`, then `CI result`.
  - `select` (replaces `changes`) works out the changed files. On a PR it diffs against
    the merge-base with the base branch; on `main` against `github.event.before`; on a
    dispatch it takes `files`. It runs `scripts/ci/select.mjs`, which:
    - picks the specs
    - builds the shard matrix
    - lists in the job summary why each spec was picked, and which specs were deferred
    - decides docs-only (only `.md` files: no `build`, no `e2e`, as today)
  - `unit-timed` leaves the gate (the brakes run in the nightly).
  - `CI result` keeps its name and stays the one required check. `ciResult.mjs` learns the
    new job set: `select`, `checks` and `CI result` always; `build`, `e2e` and `report`
    unless docs-only.
- **The core:** a fixed list of specs or single tests in `tests/gate.json` that every gate
  runs. It holds the smoke test, start and world menu, terrain and rendering basics,
  breaking and placing, inventory, saving, one touch and one controller test, one lab
  scenario and one room join on the step clock. **Budget: 12 test-minutes** at the median
  of the committed timings.
- **The shell set:** a second fixed list, picked by shared files. **Budget: 10
  test-minutes** on top of the core.
- **Timings:** `e2e/timings.json` (per test: file, title, project, median seconds over the
  last nightlies) replaces `e2e/shards.json`. It is refreshed from the nightly's artifact
  by `node scripts/ci/timings.mjs --refresh <json>…`. A session runs this when the
  nightly issue says the timings are more than 7 days old, or when its own new spec is
  missing from them. A test missing from the file counts as 60 s (game) or 120 s
  (multiplayer).
- **Budget check:** `scripts/ci/gate.test.ts` fails when:
  - the core or shell set goes over its budget
  - an entry names no existing test
  - `tests/gate.json` names a `@nightly` test
- **Shards:**
  - **Capacity:** a game shard holds at most 6 test-minutes (2 workers, about 3 minutes
    of wall time at the median, about 6 on a runner twice as slow); a multiplayer shard
    holds at most 3 (1 worker).
  - **Count:** `select` assigns specs longest first.
  - **Cap:** 8 `e2e` jobs. Beyond the cap the specs with the lowest map rank are deferred
    to the nightly and listed in the job summary.
- **Target:** 10 minutes from push to `CI result` on a median runner, at most 12 on a
  runner twice as slow (AC-A6). Each `e2e` job installs Chromium from a cache keyed on the
  Playwright version, so a failed download hits only a cache miss.

### 6.3 Area selection

- **Data:** `tests/areas.json`, a list of rules. Each rule has an `area` name, `paths`
  (globs over repository paths), `specs` (spec files or `file › title` entries) and a
  `rank` (1 = directly about this area, 2 = touches it). The core and shell lists are in
  `tests/gate.json`.
- **Selection** (`scripts/ci/select.mjs`, pure, unit-tested):
  1. Every changed file is matched against all rules (several may match). A file under
     `src/` matches its area. The areas are the directories of § "Project structure",
     with finer rules where a directory is broad (e.g. `src/ui/` per screen).
  2. A changed spec file selects itself.
  3. A changed e2e helper selects every spec that imports it (the import lines of
     `e2e/*.ts`), at rank 2.
  4. A changed scenario selects its own lab tests (§ 6.9): `src/scenarios/registry.ts`,
     the lab's scenario files and the story scenario files are diffed by scenario id
     against the base.
  5. Shared files select the shell set: `src/main.ts`, `index.html`, `src/game/Game.ts`,
     `src/game/config.ts`, `src/ui/ui.css`, `vite.config.ts`, `playwright.config.ts`,
     `package.json`, the lockfile, and `e2e/fixtures.ts` and `e2e/game.ts` (imported by
     every spec).
  6. CI files (`.github/`, `scripts/ci/`) select nothing beyond the core; their unit tests
     and actionlint run in `checks`.
  7. Network code (`src/net/`, `src/game/multiplayer.ts`, `e2e/multiplayer.ts`) selects
     every room spec at rank 1, capped by the shard cap.
  8. Docs-only: nothing.
- **Completeness:** `scripts/ci/select.test.ts` checks the map against reality:
  - every file tracked by git matches at least one rule, or one of the explicit "nothing"
    globs (docs, `.md`, `docs/`, licence files, screenshots)
  - every spec file is reachable from at least one rule or list
  - the selection for the recorded diffs of the 11 self-inflicted failures (§ 2) is
    pinned (AC-A3)
- **Unit tests:**
  - `checks` runs the ordinary pass always.
  - It runs the slow and solo files that `vitest related --run <changed files>` links to
    the change, at most **5 minutes** of measured slow-test time. The overflow is deferred
    to the nightly and listed.
  - Brakes and `*.perf.test.ts` never run in the gate.
- **One command, locally and in CI:** `npm run affected` runs `select.mjs` against the
  merge-base with `origin/main`:
  - `-- --list` prints the selection with its reasons
  - without `--list` it runs the related slow and solo unit files, then the selected specs
    (with `MC_CONTAINER_GPU_STALL=1` if set), core excluded
  - `-- --core` adds the core

  The gate's `select` job calls the same module.

### 6.4 Time limits: a net for hangs

The rule (`docs/test-tiers.md`, "Time limits"):

1. **Test timeout:** the default stays 120 s per test. A test sets its own timeout only
   with a comment naming its slowest measured nightly duration. The timeout must be at
   least 3 × that duration.
2. **Too long:** a test whose slowest duration in the last 7 nightlies is above a third of
   its timeout is listed in the issue under "Too long". The next session that touches its
   area splits it or speeds it up. Raising the timeout alone does not satisfy rule 1.
3. **Playwright stops before the job:** every browser job runs Playwright with
   `globalTimeout` = job limit − 5 minutes, so the blob report is always written.
   - gate `e2e` jobs: job limit 15, `globalTimeout` 10
   - nightly suite shards: job limit 60, `globalTimeout` 55; planned at no more than 20
     minutes of wall time at the median
4. **Cut-offs count:** a test cut off by `globalTimeout`, interrupted or "did not run" is
   a failure in `report` and in the issue, named with its title. A job that ends without a
   report is named with the specs it was given (they are known from `select` or `plan`).
5. **Other job limits:** `select` 5, `checks` 12, `build` 10, `report` 10, `CI result` 5.
   Nightly: `unit` jobs 40, quarantine and repeat shards 60.

### 6.5 The nightly

`nightly.yml`, after Test 2a:

- **Triggers:**
  - one schedule (the minute stays jittered)
  - `workflow_dispatch` with `ref`, `hunt`, `repeat` (default 10 for the quarantine, 3
    for the repeat) and `simulate_schedule`

  The SHA skip stays for the schedule.

- **Jobs:**
  - `plan`: SHA skip; the shard lists of the suite, from the timings; the repeat list and
    its budget.
  - `build`.
  - `suite` (matrix): every browser test once, `MC_RETRIES` 0, `MC_NIGHTLY=1`,
    quarantined tests skipped. Game and multiplayer shards sized to at most 20 minutes of
    wall time at the median each (about 6 game and 4 multiplayer shards today).
  - `unit`:
    - `npm run test:coverage` over every unit file, including slow ones, with the 85 %
      threshold
    - `npm run test:brakes`, plain
  - `perf`: unchanged.
  - `quarantine`: × 10, unchanged except retries 0 and `globalTimeout`.
  - `repeat` (replaces `flake-hunt`): each × 3, at most **60 test-minutes** over 2 shards.
    The list, in order:
    1. tests that failed in the previous nightly's suite
    2. the tests of spec files changed on `main` since the last nightly, newest change
       first
    3. the dispatch's `hunt` list

    What does not fit is listed as "not hunted".

  - `references`: the unused-reference check over the merged suite report (moved from
    `ci.yml`'s `report`).
  - `status`.
- **The issue "Nightly status"** keeps its body-only editing and its layout, with these
  changes:
  - The tiers are: suite, coverage, brakes, perf, quarantine, repeat.
  - "Failing tests" names every failure, timeout and cut-off of the suite, with its
    duration and the job's link. It also names "no report" jobs with their specs.
  - "Unstable" lists the tests that failed in the suite and passed their × 3 repeat.
  - "Too long" applies § 6.4 rule 2.
  - The age of `e2e/timings.json` is shown.
  - The quarantine table and the perf trend stay.
  - "Flaky in the last 7 days" goes.
- **Red nightly:** the session rule stays (classify first; a real regression gets its own
  small fix PR before the task; an unstable test goes to quarantine with a named cause).
  The quarantine limits stay: more than 5 entries, or one older than 30 days, makes the
  oldest entry's fix PR the first task.
- **Late start:** the schedule stays. Session rule 2 (§ 6.10) dispatches the nightly when
  the issue is stale.

### 6.6 No second try

After Test 2a:

- `playwright.config.ts` has `retries: 0` everywhere; `MC_RETRIES` goes.
- `repeat.yml` keeps `--retries 0`.
- No session re-runs failed jobs. `docs/architecture.md` and the skill say so, and the only
  exception is named: an infrastructure failure before any test ran, re-run once and
  recorded in the report.

After Test 2b:

- `joinRoom` joins exactly once.
- `expectBrake` and `bestOfBoth` measure once, best of N rounds, with no attempt loop.

### 6.7 Commit and push rule

- **Per commit:** `npm run check` = typecheck + lint + docs budget + the ordinary unit pass.
  The solo, brake and slow passes leave `npm test`, which becomes the ordinary pass. The
  full set of passes is `npm run test:all`, which the nightly and `test:coverage` run.
  Target below 90 s in the container (AC-A7). If the ordinary pass alone misses it, the
  slowest ordinary files become `*.slow.test.ts` (measured, listed in the report).
- **Before a push to a branch with an open PR:** `npm run affected` once (unit and specs),
  plus `npm run build`. The commit body or the report names what ran.
- **Hard rule 4** keeps "every commit passes `npm run check`" and "push after each step".
  The local rule in `CLAUDE.md`, section "CI", changes to the two lines above.

### 6.8 Fix pushes

`docs/architecture.md`, "Waiting for CI in a cloud session", gains:

- **Wait for the whole run.** Do not push a fix while any job of the run is still going.
  An early push cancels unfinished shards that may hold further failures.
- **Collect every failure first:** the failing tests from `report`'s summary, and the
  deferred list.
- **Fix them all, verify locally** (`npm run affected` plus the named specs), **push once.**
- **Never re-run failed jobs.** The one exception is an infrastructure failure before any
  test ran, recorded.

### 6.9 Which test goes where

| Tests                                                                                                                     | Gate                                                                                         | Nightly          | Why; what covers it in the gate                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Core list (`tests/gate.json`)                                                                                             | always                                                                                       | yes              | The basics every change can break.                                                                                                                                                                                                                                                         |
| Specs of the changed areas                                                                                                | by selection                                                                                 | yes              | They are the tests most likely to fail because of the change.                                                                                                                                                                                                                              |
| Lab "every scenario opens" (AC3.1, AC3.2 in `lab.spec.ts` and `labOpen.spec.ts`)                                          | only new or changed scenarios                                                                | all              | They are split into one test per scenario and mode (about 86 tests), generated from the registry, each with the default timeout. `labOpen.spec.ts` goes; the part split was a workaround. The gate runs the scenarios whose registry entry or files changed, plus the core's one scenario. |
| Room specs (`mp*.spec.ts`)                                                                                                | via the map: an area's 1–3 room tests; all of them (up to the cap) when network code changes | all              | The core holds one step-clock join. The others share helpers and transport with it.                                                                                                                                                                                                        |
| Wall-clock room specs (`mpMenus` AC7.2, AC7.4–AC7.6, AC7.8, AC7.9; `mpRooms` AC5.6, AC5.11; `mpHarden` AC14.1; `netTest`) | never (`@nightly`)                                                                           | yes              | Real time is their subject, so they cannot be deterministic. Their room logic is covered on the step clock by the other room specs.                                                                                                                                                        |
| `bench.spec.ts`, `soak`, `padSoak`, `torchSoak`, `mpHarden` AC14.3/14.4                                                   | never (`@nightly`)                                                                           | yes              | Load and endurance tests; software WebGL numbers are no evidence anyway.                                                                                                                                                                                                                   |
| Reference screenshots                                                                                                     | those of selected specs                                                                      | all              | A reference is tested with its spec. The unused-reference check needs the full run, so it moves to the nightly.                                                                                                                                                                            |
| Slow and solo unit files                                                                                                  | those related to the change (import graph)                                                   | all              | Story bots, pacing and long simulations; most of the unit time.                                                                                                                                                                                                                            |
| Brakes (`*.brake.test.ts`)                                                                                                | never                                                                                        | yes (`unit` job) | Wall-clock limits; one per area, best seen as a nightly trend next to `test:perf`.                                                                                                                                                                                                         |
| Coverage (85 %)                                                                                                           | never                                                                                        | yes              | Most of `checks`' time; a drop is a nightly red with its file list.                                                                                                                                                                                                                        |
| `*.perf.test.ts`                                                                                                          | never                                                                                        | yes (`perf`)     | Unchanged from Test 1b.                                                                                                                                                                                                                                                                    |
| Quarantined tests                                                                                                         | never                                                                                        | × 10             | Unchanged.                                                                                                                                                                                                                                                                                 |

No test is deleted. `labOpen.spec.ts` is folded into the generated per-scenario tests in
`lab.spec.ts`.

### 6.10 Session rule and Definition of Done

- **Session start** (`CLAUDE.md`, "Session start: the nightly", and `docs/test-tiers.md`):
  1. Read the issue.
  2. If its SHA is not `main`'s head, dispatch `nightly.yml` on `main` and go on with the
     task. Read the result when it arrives; a red result is handled by the rule in § 6.5
     before the session's own PR merges.
  3. Red: classify, then fix PR or quarantine, as today.
  4. The issue is older than 2 days after the last `main` commit: re-enable the schedule,
     as today.
- **Definition of Done, item 3:** "`CI result` is green on the part's pull request (the
  gate: the core plus the selected areas), and no test of the part's areas is red in the
  latest nightly."
- **Item 2:** "the affected specs pass locally" becomes "`npm run affected` passes locally".
- **The implement-plan skill** (`.claude/skills/implement-plan/SKILL.md`): the merge
  conditions stay. The prompt template adds:
  - dispatch the nightly at the start if it is stale
  - wait for the whole run before a fix push, and collect every failure
  - never re-run failed jobs (except the named infrastructure case)
  - never add a retry
  - a red test unrelated to the change goes to quarantine with a named cause, by the
    rules of `docs/test-tiers.md`

### 6.11 Documentation

Test 2a rewrites these, so that no old rule survives (retry, re-run, full suite per PR,
`--repeat-each 3` locally, flaky collection, DoD 3):

- `docs/test-tiers.md`, almost entirely: tiers, gate, selection, time limits, nightly,
  quarantine, no second try, session rule
- `docs/architecture.md`: "CI jobs" (new job set, budgets, triggers) and "Waiting for CI"
  (fix pushes)
- `e2e/CLAUDE.md`: the gate rule, the core, the map entry for a new spec, no
  `--repeat-each 3`
- `CLAUDE.md`: "CI", "Commands" (`affected`, `test:all`), "Session start", the
  Definition of Done items 2 and 3, a status row
- the implement-plan skill

`CLAUDE.md` is at 24.2 of 25 KB. Test 2a moves text out so that the root ends **at most
23 500 bytes**:

- The section "CI" becomes 5 lines pointing to `docs/test-tiers.md` and
  `docs/architecture.md`.
- "Headless testing" moves to `e2e/CLAUDE.md` / `docs/testing.md`, leaving 2 lines.

Test 2b updates the parts its causes touch (`src/net/CLAUDE.md` for the join,
`docs/test-tiers.md` for brakes).

## 7. Implementation steps

### Test 2a – the small gate and the full nightly

**Budget:**

|                          |                                                                     |
| ------------------------ | ------------------------------------------------------------------- |
| Time box                 | 8 hours from the first implementation commit; checkpoint at 5 hours |
| `ci.yml` runs            | at most 25, the measurement series of AC-A6 included                |
| `nightly.yml` dispatches | at most 4                                                           |
| `repeat.yml` runs        | none                                                                |

**Stop rule:** at the checkpoint, steps 1–6 must be committed. If they are not, finish the
step in progress, then steps 9 and 10 with what exists, and open the PR. The gate must
never shrink before the nightly runs the full suite: step 4 lands before step 6. What is
left is named in the report as the first work of 2b.

**Order** (each step one or more commits, `npm run check` green, pushed):

1. **Evidence script and replay data.** `scripts/ci/prHistory.mjs` (pure parts tested on
   recorded JSON):
   - recomputes § 2's PR-side counts for PRs #94–#97 and #99–#105: attempts, green, red
     unrelated, red own, test-hours, re-runs
   - lists the 11 self-inflicted failures with each run's changed files and failing tests
   - writes them to `tests/replay-11.json`, the fixture of AC-A3

   (AC-A1)

2. **Timings and the gate lists.**
   - `e2e/timings.json` from the latest nightly's or `main` run's report, using
     `timings.mjs --refresh`
   - `tests/gate.json` (core and shell set) and `scripts/ci/gate.test.ts` (budgets, names,
     no `@nightly`)

   (AC-A2)

3. **The area map and the selection.**
   - `tests/areas.json` and `scripts/ci/select.mjs`, covering spec selection, the helper
     import graph, scenario ids, the shell set, ranks, shard packing, the cap and
     deferring
   - `select.test.ts`, covering completeness and every rule of § 6.3
   - the replay of `tests/replay-11.json`, extending the map until at least 8 of 11 are
     caught or the budget forbids it
   - `npm run affected`, with `vitest related` for unit files

   (AC-A3, AC-A4)

4. **The nightly runs the full suite.**
   - `nightly.yml`: `suite` matrix, `unit` (coverage and brakes), `repeat` (bounded),
     `references`, `globalTimeout`, retries 0
   - `nightly.mjs`: plan and status per § 6.5, with unit tests on recorded JSON
   - one dispatch on the branch

   (AC-A5)

5. **Lab scenarios per test.** Generate one test per scenario and mode in `lab.spec.ts`;
   remove `labOpen.spec.ts`; select changed scenario ids. (§ 6.9)
6. **The gate.**
   - `ci.yml`: triggers, `select`, `checks` without coverage, `build`, the `e2e` matrix,
     `report` (failures and cut-offs; no flaky, no unused-reference step), `CI result`
   - `ciResult.mjs` and its tests
   - `retries: 0` in `playwright.config.ts`
   - `@nightly` on the wall-clock specs of § 6.9
   - the Chromium cache

   (AC-A6)

7. **The commit rule.** `npm test` becomes the ordinary pass, plus the new `test:all`.
   Measure `npm run check` in the container; move ordinary files above the budget to slow.
   (AC-A7)
8. **Measurement.**
   - 10 dispatched `ci.yml` runs on the final commit, 2 per change set: a UI screen file,
     `src/game/Game.ts`, a file in `src/net/`, a file in `src/world/`, and
     `e2e/multiplayer.ts`
   - a second nightly dispatch, with a throwaway hanging test in a throwaway commit,
     removed afterwards

   (AC-A6, AC-A5)

9. **Docs and skill** (§ 6.11), including the root size limit. (AC-A8)
10. **Report and PR.** `docs/test-2a-report.md` with the measurements, the replay table,
    the deferred lists seen, the decisions, and "For the Pi side: nothing". (AC-A9)

### Test 2b – causes and stale expectations

Starts from `main` after 2a is merged.

**Budget:**

|                          |                                     |
| ------------------------ | ----------------------------------- |
| Time box                 | 6 hours; checkpoint at 4            |
| Per cause                | at most 60 minutes of investigation |
| `repeat.yml` runs        | at most 4, each at most 16 shards   |
| `nightly.yml` dispatches | at most 3                           |
| `ci.yml` runs            | at most 15                          |

**Stop rule:** a cause not found within its 60 minutes is quarantined (or stays
quarantined) with the class and what was found. It is listed under "Open causes" in the
report, and the session moves on. At the checkpoint, every remaining item is closed the
same way.

1. **Causes of the named failures**, each reproduced first under load: locally with three
   busy cores, `--repeat-each 10`, or one `repeat.yml` run for several at once. Each is
   then fixed at its cause or quarantined with a named cause:
   - `mpFigure` AC12.4/AC12.8 (quarantined)
   - `radarPlaces` "Radar circle size" (quarantined)
   - `mpMenus` AC7.5, AC7.8 (42 s on both tries), AC7.14 (3.0 min on both tries)
   - `mpPiHost` AC-B10
   - `leafDecay` AC1.10 (30 s in `untilReady` while `labOpen` ran beside it)

   Identical failures on both tries count as suspected hangs or races until shown
   otherwise. (AC-B1, AC-B2)

2. **Serial mode** out of `mpFigure.spec.ts` and `mpRooms.spec.ts` wherever the tests do
   not share state. Where they do, say why in the spec. (AC-B3)
3. **The join without a second try:** find why a data channel closes during a join on a
   busy runner, fix it, and remove the rejoin from `joinRoom`. Shown by `repeat.yml`,
   preset `room` × 20. (AC-B4)
4. **Brakes measure once:** remove the attempt loop from `expectBrake` and `bestOfBoth`,
   keeping best of N rounds. `npm run test:brakes` × 20 under load. (AC-B5)
5. **Derived counts.** Every spec that pins a count of a table (dev panel buttons, palette
   blocks, recipe rows, legend rows, save format, layers) reads the count from the table
   it describes (specs may import `src/` modules, as `e2e/labHelpers.ts` does). Pins that
   protect stored data stay in the unit tests (`blocks.test.ts`, `items.test.ts`,
   `recipes.test.ts`, the save format's tests). Each change is listed. (AC-B6)
6. **One test font:**
   - `e2e/fixtures.ts` adds a test-only style that sets `DejaVu Sans` on the page
   - `ci.yml` and `nightly.yml` check that the font is installed (`fc-list`) and fail
     with a clear message if not
   - affected references regenerated in CI's image and looked at

   (AC-B7)

7. **Report and PR.** `docs/test-2b-report.md`, including the table of real PR runs since
   2a merged (AC-B8).

## 8. Acceptance criteria

### Test 2a

- **AC-A1** `scripts/ci/prHistory.mjs` reproduces the PR-side counts of the brief, or the
  report names each difference; `tests/replay-11.json` holds the 11 failures with diffs
  and failing tests.
- **AC-A2** `tests/gate.json` exists. The core is at most 12 test-minutes and the shell
  set at most 10 (median timings). `gate.test.ts` fails for an over-budget core, a missing
  test or a `@nightly` entry (each shown by a unit test).
- **AC-A3** `select.test.ts` passes:
  - every tracked file is matched
  - every spec is reachable
  - the replay is pinned, and at least 8 of the 11 self-inflicted failures are selected,
    or the report says per miss why the budget forbids it

  The report has a table with one row per failure: PR, run, failing test, selected (yes
  or no), the rule that selected it.

- **AC-A4** `npm run affected -- --list` prints the same selection locally as the `select`
  job for the same diff (shown on one dispatch).
- **AC-A5** Two nightly dispatches on the branch complete:
  - every job ends before its limit
  - every browser test of the suite ran once without retries
  - coverage, brakes, perf, quarantine and repeat reported
  - the issue shows the new sections

  In the second dispatch a throwaway hanging test is named as timed out, and the tests
  `globalTimeout` cut off in its shard are named. One shard is given a too-small
  `globalTimeout` on purpose to show this; the throwaway commit is reverted.

- **AC-A6** 10 consecutive dispatched gate runs on the final commit (§ 7, step 8):
  - every run goes from dispatch to `CI result` in at most 12 minutes
  - no run is red for a reason unrelated to its change set
  - the `src/net/` set shows more shards than the UI set
  - any deferred specs are listed in the summary

  If a run fails, its cause is fixed or quarantined and the count starts again (within the
  budget).

- **AC-A7** `npm run check` in the container below 90 s (median of 3), and `checks` in CI
  below 6 minutes in the AC-A6 runs. `npm test` no longer runs slow, solo or brake files;
  `npm run test:all` does.
- **AC-A8** No old rule survives. The docs and the skill are free of:
  - Playwright retries in CI
  - re-running failed jobs
  - the full suite per PR or on `main`
  - `--repeat-each 3` as a local duty
  - `flaky.json` and quarantine candidates from retries
  - the old DoD 2 and 3 wording

  The report lists the grep for these, which is empty. `npm run docs:budget` passes, with
  the root `CLAUDE.md` at most 23 500 bytes.

- **AC-A9** `CI result` is green on the 2a PR, and the report exists.

### Test 2b

- **AC-B1** Each failure of § 7 step 1 has a cause in the report. It is either fixed and
  then passes 20 of 20 without retries (`repeat.yml` or local under load), or quarantined
  with a named cause and evidence.
- **AC-B2** Both quarantine entries of 2026-12-19/20 are removed (10 of 10, as
  `docs/test-tiers.md` says) or kept with a named cause; at most 5 entries remain.
- **AC-B3** No serial file without a written reason.
- **AC-B4** `joinRoom` has no rejoin; `room` × 20 on `repeat.yml`, 0 join failures (or
  the cause stays open and its tests are quarantined, AC-B1).
- **AC-B5** `expectBrake` and `bestOfBoth` measure once; `npm run test:brakes` × 20 with
  three busy cores, 0 failures.
- **AC-B6** No spec pins a count that a table defines, unless the count protects stored
  data. The report lists every spec changed.
- **AC-B7** A text-width probe (one menu label's `getBoundingClientRect().width`, logged
  by a test) is equal within 1 px locally and in CI. The changed references are
  regenerated and looked at.
- **AC-B8** The report lists every real PR run between 2a's merge and 2b's PR (duration,
  result, reason when red). The owner's target, at most 12 minutes in 10 consecutive runs
  with no unrelated red, is reported as met or not, with the causes when not. It is a
  measurement for the owner, not a merge condition for 2b.
- **AC-B9** `CI result` is green on the 2b PR, and the nightly after 2b's merge is green
  or every failure in it is classified.

## 9. Test strategy

- **Scripts:** every new or changed script in `scripts/ci/` (`select`, `gate`, `timings
--refresh`, `prHistory`, `nightly`, `ciResult`) has unit tests on recorded JSON and on
  small fixture repositories (file lists, import lines). Workflows are checked by
  actionlint in `checks`. They are proven by dispatched runs on the branch (AC-A5,
  AC-A6), never by waiting for the schedule.
- **Map:** completeness is tested against `git ls-files` at test time, so a new directory
  fails the PR that adds it. The replay of the 11 failures is a pinned fixture.
- **Cut-offs:** a throwaway hanging test and a too-small `globalTimeout` in a throwaway
  commit (AC-A5), reverted in the next commit; both commits are named in the report.
- **Root causes (2b):** each reproduced before it is fixed, under load: three busy cores
  locally, or `repeat.yml`. A fix counts only with 20 of 20 runs without retries.
- **Locally,** in the cloud container: `MC_CONTAINER_GPU_STALL=1`, the browser suite never
  beside a build or `npm run check`.

## 10. Risks and fallbacks

- **The map misses a regression.** The owner accepted this (decision 1). The nightly finds
  it the next day, and the session rule makes its fix the next session's first task. The
  replay's hit rate (AC-A3) and 2b's PR table (AC-B8) show whether the map needs more
  rules.
- **12 minutes are not reachable on a slow runner.** Job start latency and the build hop
  are the fixed part.
  - Fallback 1: build inside each `e2e` job instead of downloading `dist`.
  - Fallback 2: lower the shard capacity and raise the cap to 10.
  - Fallback 3: shrink the core (with the report naming what moved to the shell set).
  - If none gets there within the budget, the report gives the measured distribution and
    the owner decides.
- **Coverage falls below 85 % unnoticed for a day.** The nightly turns red with the files
  that dropped; the next session fixes it first (the session rule).
- **`vitest related` pulls in too much** (e.g. `config.ts` is imported by almost
  everything). The 5-minute unit cap defers the rest to the nightly. If `config.ts`
  changes are common, the report proposes a finer rule.
- **Branches opened before the change.** The `pull_request` run uses the workflow of the
  merge commit, which means the new `ci.yml` once 2a is on `main`. `CI result` keeps its
  name. A PR that is not rebased still gets the new gate, and stays mergeable.
- **The nightly's minutes.** The repository is public; standard runners cost nothing.
  The suite plus repeat and quarantine is planned within 90 minutes of wall time.

## 11. Execution prompts

The implement-plan skill's template applies unchanged. The part line reads "Execute
`docs/test-2-plan.md`, part Test 2a only" (or 2b). Test 2b starts only after 2a's PR is
merged.
