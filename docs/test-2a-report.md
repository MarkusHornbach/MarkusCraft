# Test 2a report: the small gate and the full nightly

Plan: `docs/test-2-plan.md`, part Test 2a (section 7, acceptance criteria AC-A1 to AC-A9). A round of
work on CI and the tests, no game element, so no lab scenario. Rules that came out of it:
`docs/test-tiers.md`, `docs/architecture.md` ("CI jobs", "Waiting for CI in a cloud session").

## What was built

- **Evidence** (`scripts/ci/prHistory.mjs`, `tests/replay-11.json`): the PR-side counts of the plan
  recomputed from the Actions API, and the 11 self-inflicted failures with the files each pull
  request had changed and the tests that failed.
- **The lists** (`tests/gate.json`, `scripts/ci/gate.mjs`, `scripts/ci/gate.test.ts`): a core of
  30 tests (8.5 test-minutes at the median) and a shell set (8.7 test-minutes on top of it);
  `e2e/timings.json` (median seconds per test; `timings.mjs --refresh`) replaces `e2e/shards.json`.
- **The selection** (`tests/areas.json`: 48 rules; `scripts/ci/select.mjs`, `select.test.ts`,
  `replay.mjs`, `specList.mjs`, `unitSelect.mjs`, `affected.mjs`): picks, reasons, ranks, the helper
  import graph, reference screenshots, scenario ids, the shell set, shards by measured time, the cap of
  8 `e2e` jobs and the deferral list; `npm run affected` runs the same module locally.
- **The gate** (`ci.yml`): `select`, `checks` (no coverage; the ordinary pass plus the related slow
  and solo unit files), `build`, the `e2e` matrix, `report` (`gateReport.mjs`: every planned test must
  have run and passed), `CI result` (`ciResult.mjs` for the new job set). `retries: 0`,
  `globalTimeout` (`MC_GLOBAL_TIMEOUT_MIN`), `.github/actions/e2e-setup` (caches).
- **The nightly** (`nightly.yml`, `nightly.mjs`): `plan`, `build`, `suite` (every browser test once, 6
  game and 4 room shards), `coverage`, `brakes`, `perf`, `quarantine`, `repeat` (bounded, two shards),
  `references`, `status` (the issue with failures, cut-offs, unstable, too long, not hunted, timings age).
- **Lab tests:** `labOpen.spec.ts` is gone; `lab.spec.ts` generates one test per scenario and mode
  (82 tests, about 3 s each).
- **`@nightly`** on the wall-clock specs of plan 6.9 (`bench`, `torchSoak`, `netTest`, five tests of
  `mpMenus`, two of `mpRooms`, one of `mpHarden`; `soak`, `padSoak`, two of `mpHarden` were tagged).
- **Commit rule:** `npm test` is the ordinary pass, `npm run test:all` runs every pass; four slow
  ordinary files became `*.slow.test.ts`.
- **Docs:** `docs/test-tiers.md` rewritten, `docs/architecture.md`, `e2e/CLAUDE.md`, `CLAUDE.md`
  (23.4 KB), the implement-plan skill.

## Acceptance criteria

| AC    | Result | Evidence                                                                                                                              |
| ----- | ------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| AC-A1 | met    | `node scripts/ci/prHistory.mjs`: 32 attempts, 11 green, 10 red unrelated, 11 red own, 8 re-runs (table below); fixture committed      |
| AC-A2 | met    | core 513 s (8.5 min) of 720, shell set 525 s (8.7 min) of 600; `gate.test.ts` shows each failure mode on small data                   |
| AC-A3 | met    | `select.test.ts`: every tracked file matched, every spec reachable; replay catches 8 of 11 (table below)                              |
| AC-A4 | met    | `npm run affected -- --list --files src/ui/InventoryScreen.ts` prints the shard table and the reasons of dispatch #994, line for line |
| AC-A5 | met    | three nightly dispatches (below): every job within its limit, the whole suite named, the hang and the cut-off shard named             |
| AC-A6 | met    | ten dispatched gate runs on `43b88f7`: 7:27 to 9:01 (table below)                                                                     |
| AC-A7 | met    | `npm run check` 74 s (73, 74, 75 s); `checks` 2:00 to 3:04 in CI; `npm test` runs no slow, solo or brake file                         |
| AC-A8 | met    | the grep below is empty; `npm run docs:budget` passes; root `CLAUDE.md` 23 426 bytes                                                  |
| AC-A9 | see PR | `CI result` on the part's pull request and this report                                                                                |

### AC-A1: the counts of the brief

`scripts/ci/prHistory.mjs --collect` (needs `gh`) reads PRs #94–#97 and #99–#105: 34 attempts, of which two were
cancelled within a minute by the next push (they ran nothing) and are left out, so **32 attempts**:
**11 green** (the final run of each of the 11 pull requests), **10 red unrelated** (a test or job time
limit and no assertion failure: seven attempts with `mpFigure`, `mpMenus`, `labOpen`/`leafDecay`
timeouts, three jobs cancelled at their limit), **11 red own** (an assertion failed: a reference, a
count, a text), **8 re-runs** (attempt 2 or later). All five numbers equal the brief's. "Self-inflicted" is
defined by the script as: the attempt had a test that failed on an assertion. The 11 fixtures are
the attempts #898, #900, #904 (PR 95), #925, #927, #929 (PR 97), #952, #954 (PR 101), #963, #967
(PR 102), #983 (PR 105).

### AC-A3: the replay of the 11 failures

`node scripts/ci/replay.mjs` runs the selection on the diff of each attempt (the files the pull
request had changed at that point, against its first commit's parent). The scenario rule is left out
of the replay (the old registries are not at hand). **Eight of eleven attempts select at least one of
their failing tests** (`select.test.ts` pins the list: #898, #904, #925, #929, #954, #963, #967,
#983).

| PR   | Run  | Selected | Why                                                                                                                                                                      |
| ---- | ---- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| #95  | #898 | yes      | `crafting.spec.ts › AC12.7 recipe-list reference`: its reference screenshots changed (`e2e/screenshots/recipe-list.png`, rule "reference screenshot")                    |
| #95  | #900 | no       | `enemies.spec.ts › AC6.5` (an inventory picture): matched by `ui-inventory` at rank 1, then deferred: the cumulative diff selects more tests than 8 shards hold          |
| #95  | #904 | yes      | `progress.spec.ts › AC5.2`: references and the `progress` area (`src/progress/progress.ts`)                                                                              |
| #97  | #925 | yes      | `guidePanel.spec.ts`: changed spec, reference `guide-panel-touch.png`, `src/ui/GuidePanel.ts`                                                                            |
| #97  | #927 | no       | `chestScreen.spec.ts › AC6.5` (task notice over the chest screen): rank 1 through `ui-inventory`, deferred by the same cap                                               |
| #97  | #929 | yes      | as #925                                                                                                                                                                  |
| #101 | #952 | no       | `devPanel.spec.ts › AC6.8`: selected through `scenarios` (`registry.ts`) at rank 1, deferred (the cumulative diff touches world, items, actions, render and net at once) |
| #101 | #954 | yes      | `progress.spec.ts › Fix Adventure 1 AC1.5` (`src/progress/tables.ts`, `src/items/recipes.ts`); `touchLayout.spec.ts` was deferred                                        |
| #102 | #963 | yes      | `mapLayers`, `radar`, `radarPlaces` (area `radar`, `src/radar/layers/catalogue.ts`); `devPanel` and the second `radarPlaces` test deferred                               |
| #102 | #967 | yes      | `light`, `radarMap`, `save` (areas `world`, `radar`, `save`); three `save` tests deferred                                                                                |
| #105 | #983 | yes      | `worldList`, `worldMenu`: the changed specs, the helper `menuWorlds.ts`, `src/ui/WorldMenu.ts`, references                                                               |

The three misses are the pull requests that changed four to nine areas in one diff (they were
planned as one large part each); the cap, not a missing rule, defers their tests. The per-test table
(every failing test with its reason) is printed by `node scripts/ci/replay.mjs`.

### AC-A5: the nightly dispatches

All three on `claude/sweet-dijkstra-ewiknz`; every job ended inside its limit (longest: a suite shard
at 19 of 60 minutes; coverage 10, brakes 1, perf 4, quarantine up to 25, repeat up to 26).

1. **Run #30** (`50791022389`, commit `c69415e`): plan, 10 suite shards (6 game, 4 room, 7 to 16 minutes
   of wall time), coverage, brakes, perf, quarantine, references, status all ran and the issue was
   written. It showed a defect: 37 `@nightly` tests of partly held spec files were listed "did not run":
   their title string ends in the tag and the anchored pattern missed it. Fixed in `c49cbe1` (pattern
   allows tags; a skipped repeat job no longer makes a night "incomplete"). The run also named a real
   failure: `mpPiHost.spec.ts › Storage 1b AC-B10` timed out after 138 s.
2. **Run #31** (`50797584495`, commit `4e9b9a7`, the throwaway commit): a hanging test
   (`e2e/zzThrowawayHang.spec.ts`) and a one-minute `globalTimeout` for shard 1. The issue named the hang
   as **timed out, 120 s** and the 84 tests of shard 1 as "did not run" (one line per shard from
   `8da5c1f` on, the issue had been 59 KB, GitHub allows 65 KB), the repeat of `smoke.spec.ts` and the
   previous failures ran, and "unstable" listed two tests that failed in the suite and passed every repeat
   (`netTest` AC2.2, `soak` AC5.2). The throwaway commit is `4e9b9a7`, reverted by `fbb02a3`.
3. **Run #32** (`50817383528`, commit `43b88f7`, final code): see the issue "Nightly status" and the result
   below.

Result of run #32: **the suite is green, 672 tests, no retries**; coverage, brakes and perf green; the repeat
ran 237 runs (the `smoke.spec.ts` of the dispatch's `hunt` and the findings of the earlier nights) and
passed; the unused-reference check is green; the quarantine job is red because the quarantined
`mpFigure` AC12.4/AC12.8 timed out in 6 of its 10 runs (4 min each; 4 of 10 passed) while the other
entry passed 10 of 10: that is the quarantine working as written, and the issue's table says so
(`radarPlaces` "Radar circle size" is ready to leave the list, Test 2b item 1). `mpPiHost` AC-B10 passed
in this run, so it is unstable and not deterministic as run #31 suggested. Perf shows 44 flagged
(+20 %) because the job's runner was slower (7 minutes against 4); the trend is not read from one night.
The wall time of the run was 28 minutes.

### AC-A6: ten gate runs on the final commit

Dispatched in pairs (so the runs do not wait for runners), on `43b88f7`, change sets as the plan names them
(the file is given as `files`, nothing was edited). Time is from dispatch to `CI result`.

| Change set             | Run   | Total | Shards          | `checks` | Longest shard |
| ---------------------- | ----- | ----- | --------------- | -------- | ------------- |
| `src/ui/GuidePanel.ts` | #1001 | 8:32  | 4 game + 1 room | 1:59     | 4:36          |
| `src/ui/GuidePanel.ts` | #1002 | 8:34  | 4 game + 1 room | 2:06     | 4:27          |
| `src/game/Game.ts`     | #1003 | 7:27  | 4 game + 2 room | 2:24     | 3:39          |
| `src/game/Game.ts`     | #1004 | 7:54  | 4 game + 2 room | 2:56     | 4:00          |
| `src/net/protocol.ts`  | #1005 | 8:27  | 2 game + 6 room | 2:11     | 4:34          |
| `src/net/protocol.ts`  | #1006 | 7:52  | 2 game + 6 room | 3:04     | 4:29          |
| `src/world/World.ts`   | #1007 | 7:43  | 5 game + 1 room | 2:04     | 4:13          |
| `src/world/World.ts`   | #1008 | 8:26  | 5 game + 1 room | 2:21     | 4:25          |
| `e2e/multiplayer.ts`   | #1009 | 7:55  | 2 game + 6 room | 2:02     | 4:18          |
| `e2e/multiplayer.ts`   | #1010 | 9:01  | 2 game + 6 room | 2:22     | 5:13          |

Ten of ten green, none above 9:01 (target 12), none red. The `src/net/` set has 8 shards and the UI set 5.
Deferred to the nightly (listed in each run's `select` summary): 42 tests for `src/net/protocol.ts`, 47 for
`e2e/multiplayer.ts`; none for the other three sets.

**The first series did not count.** Seven runs on `c69415e`/`92348a4` (#994 to #1000) ran 9:48, 8:41, 7:59,
**12:34**, 8:53, 10:47 and 9:39 minutes. In #997 one shard spent 5 minutes 18 seconds in setup (a slow apt
mirror in `playwright install --with-deps`; the same step took 45 s in the sibling shard). The cause was
fixed (commit `43b88f7`: `node_modules` and Chromium from caches; the system libraries are installed only
if Chromium cannot start) and the series restarted from zero, as the plan says. `ci.yml` runs used: 18 of 25
before the pull request (1 push run of the old workflow, 7 pre-fix dispatches, 10 in the series).

### AC-A8: the old rules are gone

```bash
grep -rnE "MC_RETRIES|flaky\.json|shards\.json|retries: (process|1)|quarantine candidate|flake-hunt|repeat-each 3|unit-timed|e2e-game|e2e-mp|flake hunt|changes\.mjs|flakeHistory" \
  CLAUDE.md docs/test-tiers.md docs/architecture.md docs/testing.md e2e/CLAUDE.md .claude src/*/CLAUDE.md src/*/*/CLAUDE.md
```

prints nothing (the earlier reports and plans keep their history). The two sentences that name "no
retries" and "nobody re-runs a failed job" state the new rule.

## Decisions and deviations

- **"Self-inflicted"** (prHistory): an attempt with at least one assertion failure; time limits and
  cut-off jobs are "unrelated". An attempt that ended within a minute is not counted (cancelled by
  the next push). With these two rules all five numbers of the brief come out equal.
- **Priority of the cap:** the plan says "lowest map rank first". The selection orders what to defer by
  rank (2 before 1), then by weight (how many different reasons tie the test to the change: a spec rule 2,
  a changed spec, a reference or a scenario 3, network code, the shell set and imports 1; each kind
  counts once so a large area does not outweigh a small one), then the longest test first. Without the
  weight the replay caught 7 of 11.
- **Ranks of shared files:** the shell set counts as rank 1 (it is the whole selection for such a change),
  an unmapped file selects the shell set at rank 2 and is listed in the summary (the plan: "never silently
  nothing").
- **Nightly capacity** (suite): 25 test-minutes per game shard, 15 per room shard (about 20 minutes of wall
  time): 6 game and 4 room shards. The repeat packs both projects into two shards.
- **Tiers `coverage` and `brakes`** are two jobs, not one `unit` job, so the issue names each.
- **`vitest list --changed <base>`** gives the related unit files (no run); the budget of 300 s per gate
  run uses `tests/unit-timings.json` (measured once, refreshed with `unitSelect.mjs --refresh`).
- **Selection by pattern:** a shard receives its spec files and a `--grep` pattern built from the project,
  the file and the title path (a title string ends in the tags, so the pattern allows them); a file held
  whole is named by its prefix.
- **The composite action** `.github/actions/e2e-setup` (cache of `node_modules` by lockfile, of Chromium by
  the Playwright version, `install-deps` only if Chromium cannot start) uses `actions/cache@v4`; the
  repository's other actions were not checked for newer majors (no access to them from the session).
- **Timings** come from five `main` runs and the first nightly's suite reports (13 reports, medians of
  those that ran a test); the tests that exist only since this part (the 82 lab tests) have the nightly's
  measurement.
- **The replay leaves the scenario rule out** (the registries of those commits are not at hand); the other
  rules run unchanged.
- **Unit files moved to slow:** `CreatureSim`, `camps`, `terrainV1`, `ChunkManager` (10.1, 7.3, 5.9,
  5.2 s), because `npm run check` needed 93 s (target 90).
- **No quarantine entry added or removed** (plan: Test 2b). The two entries from 2026-12-19 and 20
  stay.
- A push to a branch without an open pull request starts no run (`push` only on `main`); the measurement
  runs were dispatches.
- The feel values chosen as constants: none (no game code changed).

## Known issues and what the nightly found (for Test 2b)

- `mpPiHost.spec.ts › Storage 1b AC-B10` failed in runs #30 and #31 (`waitForFunction`, 120 s timeout; 3
  of 3 in the repeat of #31) and passed in #32: unstable, plan 2b item 1.
- `lab.spec.ts › AC3.2: test=1&lab=leaf-decay opens` failed once in run #31 (`untilReady`, 30 s,
  36 s in all): the same cause as the `leafDecay` AC1.10 failure of 2026-12-21 (load). Plan 2b item 1.
- Unstable (failed once in the suite, passed every repeat): `netTest` AC2.2, `soak` AC5.2; `smoke.spec.ts ›
renders a non-blank frame` failed once in the repeat of run #31 (1 of 3).
- "Too long" lists about 40 tests above a third of their timeout on the nightly's runners (for example the
  four `mpMenus` and `mpHarden` tests at 100 to 140 s of 180 to 300 s): the rule of plan 6.4 as written.
  They are to be split or sped up by the sessions that touch their areas; none is in the gate's core.
- `e2e/timings.json` is a first measurement; the next two nightlies sharpen it (`timings.mjs --refresh`).

Hard rule 1 is checked: no asset, texture, font or protected name was added (the test font fix is Test 2b).

## Measured numbers

`npm run check`: 74 s (median of 3). Gate: 7:27 to 9:01 dispatch to `CI result` (median 8:27).
Nightly: 26 to 29 minutes of wall time. The software WebGL numbers are no evidence of speed.

## Suggestions for the next part (Test 2b)

Start with the three nightly findings above; the `joinRoom` rejoin and the brakes' attempt loop come out
with their causes. A finer rule for `src/game/Game.ts` (the shell set is 9 minutes) and an area rule per
`src/ui/` screen are cheap to add once the next pull requests show what they miss (`select.test.ts` fails
on an unmapped file, so the map grows with the repository).

## For the Pi side

Nothing. No protocol, save format, server or build variable change.
