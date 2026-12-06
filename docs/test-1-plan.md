# Test 1 plan – Test stability: tiers, nightly, quarantine, counters, room clock

A round of work on the tests, not a game phase. Planned with the owner on 2026-12-06; built
in three parts (Test 1a, 1b, 1c), each in its own implementation session with one branch
and one pull request (CLAUDE.md, rule 5). Reports: `docs/test-1a-report.md`,
`docs/test-1b-report.md`, `docs/test-1c-report.md`. Kit 1 waits until all three are merged.

## 1. Goal

Feature PRs stop paying for test instability. A red PR gate means a real defect; anything
that depends on CPU, real time or the network leaves the gate for a nightly run that
reports into one GitHub issue. There is a written rule for what may enter the gate, a
quarantine with an exit, and a measured stability criterion.

## 2. Findings of the planning session (measured, not guessed)

Source: GitHub Actions history of `ci.yml`, runs #166–#494 (2026-11-22 to 2026-12-05,
since CI 1), the logs of every failed job and of the first attempts of re-run runs. The
script that produced it becomes `scripts/ci/flakeHistory.mjs` (step 1a.1).

- **`main` is red a third of the time:** 11 of 32 finished `main` runs failed, every one on
  a flaky browser test; none of them was a real regression. Five more PR runs were green
  only after a manual re-run (all `e2e-mp`).
- **Browser failures by cause** (failures counted over all branches; "main" = also on main):

| Class                                         | Tests (failures)                                                                                                                                                                                            |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. Heartbeat / reconnect under a starved page | `mpHarden` AC14.3 soak (5, main), `mpMenus` AC7.4 (4, main), `mpGathering` AC9.8/AC9.9 "host closed the world" (2, main), `mpFigure` AC12.4 look `[3,3,6]` (2, main), `mpProgress` AC8.4 (2)                |
| B. Room logic on the host's wall clock        | `mpHealth` AC9.8 (3, all main): hearts 15 instead of 0, regeneration ran on real time                                                                                                                       |
| C. Render, pixel or screenshot timing         | `mpPlayers` AC6.2 colour check (5, main), `mpFigure` AC12.5 legs (5, main), `mapLayers` sweeps and screenshot timeouts (7, main), `night` AC8.3 screenshot timeout, `chestHint` AC7.1 glyph (2)             |
| D. Single cases, cause open                   | `padSoak` AC4.1 B (1, main), `chestTouch` AC5.3 "invalid" (1, main), `radarPlaces` layout 374 > 360 (2, one branch), `netTest` AC2.1 (1), `taskTracker` AC3.2, `devPanel`, `labTouch`, `worldMenu` (1 each) |

- **Unit tests:** in CI only **one** wall-clock failure (`scanCost.solo` wide case, #454).
  The cost of `scanCost.solo`, `terrainV3Speed.solo` and the other solo files falls mainly
  on sessions **locally**: `npm run check` (the gate of every commit) runs them on a shared
  container (e.g. `docs/phase-8b3a2-report.md`).
- **Not flaky but recurring:** `src/util/repoHygiene.test.ts` pins the exact number of
  reference screenshots; it went red in 6 runs whenever a part added a reference.
- **Time:** full PR runs take 15–23 min (budget 25); push runs of branches 8–9 min.
- **Existing pieces:** the pure net core already takes a `clock` and has an in-memory
  transport (`src/net/memoryTransport.ts`, used by 6 net test files); the shell
  (`src/game/multiplayer.ts`) drives rooms with `setInterval(…, 250)` and `performance.now()`,
  and `HEARTBEAT_TIMEOUT_MS` (5 s) is measured on that wall clock.

## 3. Decisions made with the owner

1. **Rooms:** a step-driven room clock in test mode (sim, regeneration, time of day,
   break timing, heartbeat and join timeouts); real WebRTC stays the transport of all
   room specs. A few named specs keep the wall clock (section 6.6).
2. **Render timing (class C):** a general rule and helpers (visual assertions wait on
   frame and draw counters), and the known offenders are fixed with them in 1c; what is
   not fixed stays quarantined.
3. **Retries:** 1 in CI for browser tests only, counted (section 6.4).
4. **Performance:** counters plus one emergency brake per area in `npm test`; the tight
   millisecond comparisons move to `npm run test:perf`, run by the nightly as a trend and
   by a session locally only when its plan touches a hot path.
5. **Quarantine:** one committed list file with limits (section 6.3).
6. **Stability criterion:** N = 10 (section 8).
7. **`repoHygiene`'s screenshot count** is replaced by a structural check.
8. **Three parts** (section 10).

## 4. Changes to the original scope

| Change                                                                                                                                                    | Reason                                                                                                                                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Diagnosis largely done in planning** (section 2); 1a only reproduces it as a script and adds the local repeat runs.                                     | The CI history was available; the classification is the basis of the decisions below.                                                                                                                   |
| **Counters also replace the limits in the local `npm run check`**, not only in CI.                                                                        | The solo files hurt sessions locally; CI saw one timing failure.                                                                                                                                        |
| **No move of room specs to the in-memory transport.** Instead the room clock also covers heartbeat and join timeouts; all room specs stay in the browser. | Two browser pages cannot share memory; moving specs out of the browser would drop shell coverage. Class A (heartbeat under starvation) is the largest group and is fixed by the clock alone.            |
| **New: class C (render timing)** gets a rule, helpers and fixes of the known offenders.                                                                   | Second largest group; the original scope had no item for it.                                                                                                                                            |
| **New: retries 1, counted, with a promotion rule** (flaky twice in 7 days → quarantine).                                                                  | Decided with the owner; keeps `main` green without hiding flakiness.                                                                                                                                    |
| **New: the nightly's flake hunt also runs every spec file changed on `main` since the last nightly × 10.**                                                | Screens new and changed tests automatically before they become a feature PR's problem.                                                                                                                  |
| **New: `repoHygiene`'s pinned screenshot count** replaced by a structural check.                                                                          | Not flaky, but 6 red runs of pure bookkeeping.                                                                                                                                                          |
| **Quarantine limits** (more than 5 entries or one older than 30 days → a fix PR first); 1a's initial entries are exempt until 1c is merged.               | A quarantine without an exit grows forever; 1a must be able to quarantine all known offenders at once.                                                                                                  |
| **Three parts instead of two.**                                                                                                                           | 1a improves the gate at once; the room clock touches game and net code and is kept apart from the unit counters.                                                                                        |
| **60-day rule noticed by the session-start rule** (a stale nightly issue) rather than by any keep-alive.                                                  | GitHub counts repository activity, not workflow runs: an active repo keeps the schedule; after a quiet spell it stays off even when work resumes, which the next session notices from the issue's date. |

## 5. Out of scope (do not build)

New game features, Kit 1, a CI runner on the Pi, alerts for the nightly outside the GitHub
issue (also no issue comments that would notify: the nightly edits the issue body only),
CI round 2 (only if a PR run breaks 25 minutes), moving room specs out of the browser,
changing what any test checks beyond the replacements listed in section 7.

## 6. Specification

### 6.1 Tiers

| Tier                                   | Runs                                                       | Holds                                                                                                                                                            |
| -------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gate** (PR, `main`, `npm run check`) | every commit locally (unit part), every PR and `main` push | deterministic correctness: unit tests with counters and emergency brakes, coverage, build, browser specs on the step clock, the few wall-clock room specs of 6.6 |
| **Nightly**                            | `nightly.yml` on `main`                                    | `npm run test:perf` (millisecond comparisons, trend), soaks, the large-world join, quarantined tests × 10, flake hunt                                            |

**What may enter the gate** (the rule, written short into `docs/test-tiers.md`):

1. No assertion on elapsed wall-clock time except the one emergency brake per area (6.2).
2. Waits only on game state and counters (`isReady`, `whenIdle`, frame and draw counts,
   `untilNet`); a Playwright or `expect.poll` timeout is a safety net, never what the test
   checks. No timeout below 10 s on a wait for another page or a rendered result.
3. No dependence on real time passing in a room: room specs use the step clock unless
   they are listed in 6.6.
4. A new or changed browser spec passes `--repeat-each 3` locally before its commit
   (named in the commit body); the nightly then runs it × 10 (6.5).

Marking: browser tests of the nightly tier carry the Playwright tag `@nightly`
(`test('…', { tag: '@nightly' }, …)`); the gate runs `--grep-invert @nightly`. Unit
millisecond tests live in `*.perf.test.ts` files, which `npm test` excludes and
`npm run test:perf` runs (one file at a time, as the solo pass today).

### 6.2 Counters and emergency brakes (1b)

- **Counters:** pure modules count their own work in plain integer fields read by tests
  (cells generated, noise columns evaluated, light queue operations, faces emitted, cells
  scanned, chunks visited, creature ticks, messages and bytes). Increments happen at most
  once per column, queue operation or emitted face, never per inner-loop cell, and are
  not allocated per call. The cost of the counting is measured with `test:perf` and must
  stay below 2 % per area (1b report). Counters are deterministic: a test asserts exact
  values for a fixed seed (pinned like checksums) or bounds and ratios between two
  counted runs (e.g. "a generator 4 scan visits at most 1.2 × the cells of a generator 2
  scan").
- **Emergency brake:** one test per area (generation, meshing, light, radar scan,
  creature sim, actions, net, input and figure motion) asserts the measured time is below
  3 × its baseline. Where a same-run reference exists (generator 2, meshing without
  light) the brake is a ratio of the two, best of 5 rounds each side; otherwise an
  absolute limit at 3 × the slowest value of the 1b baseline (CI `unit-timed` logs and
  this container). The brakes stay in `npm test` (ordinary pass; one solo file only if a
  brake measured beside other files fails in 20 runs under load, step 1b.4).
- **`test:perf`:** every millisecond comparison of section 7, unchanged in content, best
  of several rounds; it writes `perf-results.json` (`{ test, value, limit, unit }`) and
  exits non-zero on a broken limit. The nightly keeps the trend (6.5).
- `expectFasterThan` stays for the brakes; `TIMING_ENFORCED` keeps skipping them under
  coverage, so CI still needs one plain `npm test` run for the brakes: the `unit-timed`
  job stays for that (it no longer runs any tight limit), unless step 1b.5 measures that
  `checks` can run the plain pass itself within its 8 minutes; then `unit-timed` goes.

### 6.3 Quarantine

- File `tests/quarantine.json`: `[{ "test": "e2e/mpMenus.spec.ts › Phase 6 AC7.4 …" |
"src/radar/scanCost.test.ts › …", "since": "2026-12-…", "class": "A|B|C|D|perf",
"evidence": "run #494 …", "issue": <nightly issue number> }]`.
- `playwright.config.ts` and `vite.config.ts` read it: the gate skips listed tests (by
  file and full title); the nightly's `quarantine` job runs exactly them × 10.
  `src/util/quarantine.test.ts` checks the file is well formed, every entry names an
  existing test, and states the limits below as warnings in its output.
- **Entering:** a session that meets an unstable test unrelated to its work adds the
  entry in its own PR (one commit `tests: quarantine <test>`), notes it in the nightly
  issue's quarantine table (edit, 6.5) and in its report. It does not fix it in that PR.
- **Leaving:** a small fix PR removes the entry once the test passed 10 of 10 in the
  nightly flake hunt (dispatched on the fix branch) or locally with `--repeat-each 10`
  under load (`docs/test-tiers.md` gives the command).
- **Limits:** more than 5 entries, or one entry older than 30 days: the next session's
  first task is a small fix PR for the oldest entry. 1a's initial entries are exempt
  until 1c is merged; 1c empties them or records why one stays.

### 6.4 Retries in the gate

- `retries: process.env.CI ? 1 : 0` for browser tests; never for unit tests.
- A test that passes on its retry is **flaky** in Playwright's report. The `report` job of
  `ci.yml` lists flaky tests in the job summary and writes `flaky.json` into the
  `e2e-timings` artifact.
- The nightly collects `flaky.json` of every CI run (PRs and `main`) since the last
  nightly and lists them in the issue with run numbers. A test flaky twice within 7 days
  is a **quarantine candidate**; the next session quarantines it (6.7).
- Budget: a retry adds at most one test's time to a shard; the gate stays within 25 min
  per run and 15 per shard (CLAUDE.md, "CI").

### 6.5 Nightly workflow and issue

- `.github/workflows/nightly.yml`: `schedule` once a day (cron at a jittered minute,
  outside 14–17 UTC) and `workflow_dispatch` with inputs `ref` (default `main`), `hunt`
  (extra test list) and `repeat` (default 10).
- **Only when `main` changed:** the first job reads the SHA recorded in the issue body
  (`<!-- nightly-sha: … -->`) and skips everything if it equals `main`'s head
  (dispatch always runs).
- Jobs (parallel after `build`; whole nightly within 90 minutes):
  - `perf`: `npm run test:perf`, three runs, median per test, `perf-results.json`.
  - `e2e-nightly`: the `@nightly` browser tests (soaks, large world).
  - `quarantine`: every quarantined test × 10 (unit and browser).
  - `flake-hunt`: tests reported flaky since the last nightly, spec files changed on
    `main` since the last nightly, and the dispatch list, each × `repeat`.
  - `status`: needs all; writes the issue body with `gh api` (`issues: write`,
    `actions: read`).
- **Issue "Nightly status"** (label `nightly`, opened by the first run, never closed):
  date and SHA of the last run; green/red per tier (gate on `main`: the latest `ci.yml`
  run; perf; e2e-nightly; quarantine; flake hunt); failing tests; flaky tests since the
  last nightly with counts and quarantine candidates; the quarantine table with each
  test's pass rate; the perf trend (the last 14 medians per test, kept as a JSON block in
  the body, with the change against the 14-night median, flagged above +20 %). The body is
  edited, never commented, so nothing notifies.

### 6.6 Room clock in test mode (1c)

- `?roomclock=step|wall` (with `test=1`; default `step`). With `step`, the `Multiplayer`
  room no longer runs `setInterval`; its `frame(now)` gets a room clock that advances by
  the step length on every `__mc.step(n)`. Host sim, creatures, regeneration, time of
  day and break timing follow it. Heartbeat and join timeouts are not checked under the
  step clock; a closed connection is still seen through the transport's close event.
- `stepRoom(pages, n)` (`e2e/multiplayer.ts`) steps all pages of a room in lockstep (in
  slices of `ROOM_STEP_SLICE` steps, waiting for each page between slices), so a guest's
  timed break and the host's view of it agree. `stepPaced` is retired where the step
  clock replaces it.
- Outside test mode nothing changes: the wall-clock path is the one that runs today, and
  the specs below keep testing it.
- **Wall-clock specs that stay in the gate** (`roomclock=wall`, their subject is real
  time or the real connection): `mpMenus` AC7.2 (room list), AC7.8 (abrupt host,
  reconnecting), AC7.9 (dropped connection), `mpHarden` AC14.2 (host without frames),
  `mpRooms` AC5.6 (unreachable server), `netTest` AC2.1. If one of them fails in the 1c
  criterion runs, it goes to `@nightly` with the reason in the 1c report.
- **To the nightly** (`@nightly`): `mpHarden` AC14.3 (soak), AC14.4 (50 000 edits within
  20 s), `padSoak` both tests, `soak.spec.ts` both tests.

### 6.7 Session rule (root `CLAUDE.md`, 1a)

At its start every session reads the issue "Nightly status". If it is red: classify each
failure first; a real regression gets its own small fix PR before the task, a flaky test
goes to quarantine (6.3); quarantine candidates are quarantined. If the issue was not
updated within two days of the last `main` commit, the nightly is not running (GitHub
disables schedules after 60 days without repository activity): re-enable it
(`gh api -X PUT repos/{owner}/{repo}/actions/workflows/nightly.yml/enable`) or, if
refused, say so in the report. The report names the nightly state it found.

### 6.8 Render waits (1c)

- Test API: `getState().frames` (frames rendered since load, one counter) if the existing
  `perf.frames` (last ten seconds) does not serve; helper `untilFrames(page, n)` waits for
  n frames after the call; figures and map draws already have counters (`net.figures`,
  `drawn`, `map.draws`, `radar.draws`).
- Rule (`e2e/CLAUDE.md`): a pixel check or screenshot follows a wait for frames or draws
  after the state change; a screenshot of anything animated is taken with the animation
  stopped (`suspendFrames` and one rendered frame, or a frozen clock).
- 1c finds the cause of each class C test by measurement (local repeat runs with a slow
  frame fixture, as in `docs/fix-pad-flaky-report.md`) before changing it.

## 7. Tests that move or change (no silent loss of coverage)

**Unit millisecond tests → `test:perf` (content unchanged), replaced in the gate by:**

| File (tests)                                                         | Gate replacement                                                                                        |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `terrainSpeed.solo` (AC1.10, ≤ 1.2 × Phase 1)                        | counter: noise columns per chunk vs. Phase 1; brake generation                                          |
| `terrainV2Speed.solo` (AC4.3, ≤ 1.15 × v1)                           | counter ratio v2/v1; brake generation                                                                   |
| `terrainV3Speed.solo` (3 tests: g3, g4 ≤ 1.35 × g2, first chunk)     | counters: columns, cave carve cells, shaft cells per chunk, ratio g3, g4 / g2; brake                    |
| `terrain.test` (15 ms avg), `terrainV2.test` (timed parts)           | brake generation                                                                                        |
| `caveLight.solo` (2: light and meshing ≤ 1.5 × g2)                   | counters: light queue operations, faces per chunk, ratio g3 / g2                                        |
| `lightSpeed.solo` (2: ≤ 40 % of meshing, caves ≤ 4 ×)                | counters: queue operations terrain vs. caves chunk; brake light                                         |
| `lightUpdate.slow` (AC2.6: 0.5 ms per edit, 5 ms hall)               | counters: cells relit per edit and for the hall; brake light                                            |
| `mesher.test` (20 ms), `mesherSpeed.solo` (AC3.4)                    | counters: cells visited, faces, light samples per face; brake meshing (ratio with/without light)        |
| `ChunkManager.test` (81 chunks < 3 s)                                | counter: jobs run; brake via the generation and meshing brakes                                          |
| `scanCost.solo` (5: AC1.7, AC2.4, AC5.4, AC5.3, AC3.2)               | counters: chunks and cells scanned, generator calls (cold), per kind; ratios as the ACs; brake radar    |
| `campSpeed.solo`, `simSpeed.solo` (4)                                | counters: grid cells looked up, creature ticks, collision queries, 0 work for sleeping camps; brake sim |
| `healthSpeed.solo`, `padMappingSpeed.solo`, `figureMotionSpeed.solo` | allocation-free checks stay; brakes health, input, figure motion                                        |
| `apply.test` (AC2.8 0.2 ms), `hardening.test` (AC14.5 ×2)            | brakes actions, net; AC14.6 (bytes per second, counted) stays as it is                                  |

`src/hunting/history.solo.test.ts` (a heap bound, no time) stays in the gate's solo pass;
it never failed in CI.

**Browser tests → nightly (`@nightly`):** `mpHarden` AC14.3 soak and AC14.4 large world,
`padSoak` (2), `soak.spec.ts` (2) — each a load or endurance test whose subject needs the
wall clock; reason recorded with the tag.

**Changed:** `repoHygiene` drops the exact count and keeps the folder rule; whether every
reference is still used is checked in the `report` job from the merged run (a reference
no test compared is an error there).

## 8. Acceptance criteria

**Stability criterion (every part):** 10 consecutive full PR-gate runs on the part's
final code (`workflow_dispatch` of `ci.yml`, added in 1a) with **no failure and no
retried pass**. A new flaky test found during them is quarantined (1a, 1b) or fixed (1c),
and the count starts again. At today's rate (~1 of 3 runs red) 10 clean runs in a row by
chance have a probability of about 2 %.

### Test 1a

- AC1.1 `scripts/ci/flakeHistory.mjs` reproduces section 2's table from the API (failures
  per test and class, re-run first attempts), tested on recorded JSON.
- AC1.2 Local repeat runs: the class A–D tests × 10 with three CPU cores busy, results in
  the report (pass rate per test).
- AC1.3 `docs/test-tiers.md` holds tiers, the gate rule, quarantine, retries, nightly and
  the session rule; root `CLAUDE.md` has the session rule and a pointer, and ends at most
  24 000 bytes.
- AC1.4 `tests/quarantine.json` exists, read by Playwright and Vitest; the gate skips its
  tests; `quarantine.test.ts` passes. Every test of section 2 seen failing on `main` or in a
  re-run, and not moved to `@nightly`, is quarantined with its evidence.
- AC1.5 Retries 1 in CI; the `report` job's summary lists flaky tests and `flaky.json`
  exists (shown with a deliberately flaky throwaway test, then removed).
- AC1.6 `nightly.yml`: a dispatched run on the branch creates the issue "Nightly status"
  (label `nightly`) with every section of 6.5; a second dispatch updates the body, makes
  no comment; a scheduled run with an unchanged SHA skips (shown by dispatch with an input
  that simulates the schedule).
- AC1.7 `@nightly` tags on the tests of section 7; the gate's spec count drops by exactly
  them; the nightly ran them.
- AC1.8 `repoHygiene` without the count; the `report` job fails on an unused reference
  (shown once with a throwaway file).
- AC1.9 The stability criterion.

### Test 1b

- AC2.1 Every row of section 7's unit table has its counter test (exact values pinned for
  seed 1337 or the stated ratio) and the area's brake; no `expectFasterThan` outside the
  brakes and `*.perf.test.ts`.
- AC2.2 `npm run test:perf` runs every former millisecond test with unchanged limits and
  writes `perf-results.json`; the nightly's `perf` job shows them in the issue.
- AC2.3 Counting costs below 2 % per area (`test:perf`, before and after, in the report).
- AC2.4 `npm test` 20 times in a row with three CPU cores busy: 0 failures; it takes no
  longer than today.
- AC2.5 The `unit-timed` job is gone or reduced to what 6.2 leaves; `checks` stays within
  8 minutes.
- AC2.6 The stability criterion.

### Test 1c

- AC3.1 `roomclock=step|wall`; under `step` the host's sim, regeneration, time of day,
  break timing advance only with `step(n)` (unit tests of the clock plumbing; a spec that
  holds a room unstepped for 15 s and sees no drop, no regeneration, no time change).
- AC3.2 Behaviour outside test mode unchanged: the wall-clock specs of 6.6 pass; a unit
  test shows `Multiplayer` without test mode uses the timer as before.
- AC3.3 Class A and B tests of section 2 use the step clock and leave quarantine.
- AC3.4 `untilFrames` and the rule in `e2e/CLAUDE.md`; each class C test has its measured
  cause and fix in the report and leaves quarantine.
- AC3.5 Flake hunt dispatched on the branch: every test of section 2 × 20, 0 failures.
- AC3.6 The quarantine list holds none of 1a's entries, or each remaining one has a
  reason in the report and a date within the 30-day limit.
- AC3.7 The stability criterion.

## 9. Test strategy

- Workflows: actionlint (already in `checks`); every script of `scripts/ci/` gets unit
  tests on recorded API JSON (issue body writing, SHA skip, flaky collection, history);
  the nightly is proven by dispatched runs on the branch (AC1.6), never by waiting for
  the schedule.
- Counters: pinned values for seed 1337 like the checksums; a deliberate change to a
  generator or the mesher shows in them and is updated in the same PR, with the reason.
- Room clock: unit tests of `Multiplayer`'s clock choice with a fake timer; the room
  specs themselves are the integration tests.
- Each part runs the affected specs locally with `MC_CONTAINER_GPU_STALL=1`, and the
  formerly flaky ones with `--repeat-each 10`.

## 10. Implementation steps

### Test 1a – tiers, quarantine, retries, nightly, session rule

1. `scripts/ci/flakeHistory.mjs` (+ tests); local repeat runs; classification in the
   report. (AC1.1, AC1.2)
2. `docs/test-tiers.md`, root `CLAUDE.md` (session rule, pointer, "Where the rules are"),
   `e2e/CLAUDE.md` (gate rule for specs); move details out to keep budgets. (AC1.3)
3. `tests/quarantine.json`, config readers, `quarantine.test.ts`; quarantine the offenders.
   (AC1.4)
4. `@nightly` tags and the gate's `--grep-invert`; rebalance `e2e/shards.json`. (AC1.7)
5. Retries and flaky reporting in `ci.yml`'s `report`; `workflow_dispatch` for `ci.yml`.
   (AC1.5)
6. `nightly.yml` and its scripts; dispatched runs. (AC1.6)
7. `repoHygiene` and the unused-reference check. (AC1.8)
8. Stability runs, report, PR. (AC1.9)

### Test 1b – counters and brakes

1. Baseline: every timed test's values from CI logs and this container (report table).
2. Counters per area, area by area, each with its pinned tests; cost measured.
3. Rename the millisecond tests to `*.perf.test.ts`, `npm run test:perf`, JSON output.
4. Brakes per area; `npm test` × 20 under load.
5. `unit-timed` job and the nightly `perf` job; root `CLAUDE.md` "Project structure"
   paragraph on test passes moves to `docs/test-tiers.md`.
6. Stability runs, report, PR.

### Test 1c – room clock and render waits

1. Measure: each class A–C test under the local slow-frame and busy-CPU conditions;
   cause per test.
2. Room clock (`roomclock`, `Multiplayer` plumbing, `stepRoom`), unit tests.
3. Move room specs to the step clock; `roomclock=wall` on the specs of 6.6.
4. `untilFrames`, the `e2e/CLAUDE.md` rule; fix the class C tests.
5. Class D tests: fix if the cause is found, else they stay quarantined with evidence.
6. Flake hunt × 20 on the branch; empty 1a's quarantine; stability runs; report, PR.

## 11. Documentation

- New `docs/test-tiers.md` (tiers, gate rule, quarantine, retries, nightly, perf, the
  session rule in full); `docs/architecture.md` "CI jobs" gets the nightly and the
  retries; `docs/testing.md` changes its "Unit tests" paragraph only (net size ≤ 0);
  `e2e/CLAUDE.md` gets the gate and render-wait rules within 8 000 bytes (details moved to
  `docs/test-tiers.md`); `src/net/CLAUDE.md` or `src/game/CLAUDE.md` get the room clock in
  1c within budget.
- Root `CLAUDE.md`: the session rule (at most 4 lines), "Where the rules are" gains
  `docs/test-tiers.md`; a status row per part.

## 12. Risks and fallbacks

- **Counters that cost speed:** if a counter costs more than 2 % in an area, count at a
  coarser level (per chunk) or derive the count from existing state; if neither works,
  that area keeps only its brake and the 1b report says so.
- **Lockstep stepping is slower than today's specs:** `stepRoom` slices trade a few round
  trips for determinism; if a shard exceeds 15 minutes, rebalance (CLAUDE.md, "CI").
- **A guest's own timers under the step clock** (pings, interpolation) behave unlike a
  device: the wall-clock specs of 6.6 keep that path tested.
- **The nightly's token rights:** if `issues: write` from `GITHUB_TOKEN` is refused, the
  report says so and the owner grants it; nothing else changes.
- **Ten clean runs are expensive** (about 3 hours of CI per part): they run unattended by
  dispatch; a session waits on them through the PR subscription, not by polling.
