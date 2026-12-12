# Test 1c1 report – the repeat workflow, one room time, the delivery barrier, four pilots

Plan: `docs/test-1c-plan.md` (sections 6.1–6.7, 7, 8.1, 10 "Test 1c1"); rules:
`docs/test-tiers.md`. Branch `claude/nice-mccarthy-5hgbcn`, from `main` at `b89064f`.

## Nightly state found at the start

Issue #70 updated the same day (2026-12-12 07:14 UTC), so the nightly runs. That run was
dispatched on the first attempt's branch (`652c253`, `claude/optimistic-curie-39fng5`): its
one red tier is the quarantine × repeat of that branch's single entry (`gamepadMenus` AC3.7,
19/20), not a regression on `main`. The gate on `main` was green (#598). The listed
quarantine candidates are the 18 initial entries that this plan handles, or tests flaky only
on the old branch; no new entry was needed. `perf-run`: latest #37, all green.

## What was built

- **`repeat.yml`** (`workflow_dispatch` only; a temporary `push` trigger registered it and
  was removed before the PR): `plan` (`scripts/ci/repeatList.mjs`: input lines and presets
  → spec files, one grep pattern, shard matrix), `build`, `repeat` (matrix, `--repeat-each
--retries 0 --shard i/n`, `MC_QUARANTINE=run`), `summary`
  (`scripts/ci/repeatSummary.mjs`: runs, failures, first error line and job link per test
  into the job summary and `repeat-results.json`). Presets `room` and `former-quarantine`
  (`tests/repeat-sets.json`). Concurrency group per run. Unit tests:
  `scripts/ci/repeat.test.ts` (recorded Playwright JSON).
- **Room clock** (cherry-picked, `src/game/roomClock.ts`): `?roomclock=step|wall`, `wall` by
  default in 1c1 and always outside test mode; the step clock counts whole steps, so pages
  that moved as many steps show the identical time. `timeouts: false` in `HostSession`,
  `ClientSession` and the rig (`stepClock.test.ts`). `Multiplayer.now/advance/settle`,
  `net.tick`, `getState().frames` and `framesSuspended`.
- **Link counters** (`src/net/linkCounts.ts`): a `Connection` wrapper counting messages sent
  and handled (after `onMessage` returns) per remote peer id; `Multiplayer` wraps its
  connections only in test mode (`linkCounterFor`, `linkedNetwork`). Test API
  `net.links()`, `selfId()`, `roomTime()`, `flush()`.
- **Spec helpers** (`e2e/multiplayer.ts`): `settleRoom` (flush and read until every pair's
  counts are equal and two reads agree, then `whenIdle`; the 60 s safety net fails with the
  unequal counts), `alignRoom`, `stepRoom` / `tickRoom` (slices of `ROOM_STEP_SLICE` = 6
  steps, the barrier after each), `untilNet` settles a room made by `alignRoom` first. The
  old waits stay for the specs 1c2 migrates.
- **Render waits and class C/D fixes** (cherry-picked): `untilFrames`, `holdStill`, `capture`
  waiting for two frames, the 120 s default budget, `mpPlayers` height wait, `mapLayers` and
  `night` `holdStill`, `radarPlaces` box polls, `chestTouch` settle and retried open,
  `worldMenu` safety net.
- **Pilots** on `roomclock=step` and the barrier: `mpHealth` AC9.8/AC9.9, `mpRooms` AC7.3,
  `mpGathering` AC9.7; `mpRooms` AC5.11 see "Decisions". `mpRoomClock.spec.ts`: AC3.1 and the
  barrier's own check.

## Acceptance criteria

| AC  | Result                                                                                                                                                                                         |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1 | Run #4 (both presets' code paths, 19 tests): job summary and `repeat-results.json`; it ran beside `ci.yml` runs 48972482856 and 48972447679, all three finished, none cancelled. 7 unit tests. |
| 1.2 | Baseline run #5 below, per test.                                                                                                                                                               |
| 1.3 | Room clock with default `wall`; `roomClock.test.ts`, `stepClock.test.ts`; `mpRoomClock` AC3.1 passes (MEASUREMENT).                                                                            |
| 1.4 | `linkCounts.test.ts`: unequal while in flight, equal once handled, not wrapped without test mode; `settleRoom` names the counts.                                                               |
| 1.5 | MEASUREMENT                                                                                                                                                                                    |
| 1.6 | MEASUREMENT                                                                                                                                                                                    |
| 1.7 | `npm run check`, `npm run build`, affected specs locally (commit bodies); `CI result`: PR.                                                                                                     |
| 1.8 | This report; exit statement below.                                                                                                                                                             |

## Baseline measurement (AC1.2)

Run #5 (48973420871), commit `97805d4` (no test changed), `room` + `former-quarantine` × 20,
20 shards, retries 0: 72 tests, 1 440 runs, **24 failures in 6 tests**:

| Test                                      | Failures | First error                                                               |
| ----------------------------------------- | -------: | ------------------------------------------------------------------------- |
| `night` AC8.6 torch-night                 |    17/20 | test timeout of 60 s (setting up "context")                               |
| `night` AC8.3                             |     3/20 | test timeout of 60 s                                                      |
| `mapLayers` AC7.1 legend with a layer off |     1/20 | test timeout of 60 s                                                      |
| `mpChest` AC3.7                           |     1/20 | the guest's slot held 1 stone, not 2 (read once after a poll on the host) |
| `mpHealth` AC9.8/AC9.9                    |     1/20 | hearts "20", not "0", after the death (30 s poll)                         |
| `mpMenus` AC7.4/AC7.6                     |     1/20 | player list order Cy before Bo (2 s poll)                                 |

All other 66 tests: 20/20. The three timeouts are M2 (the 60 s budget); the three room
failures are M1 (room time and delivery not ordered) in its three forms: a one-shot read
after a wait on another page, a timer racing the reads, and join order.

## Targeted measurements

MEASUREMENT

## Budget

| Run | Kind                                                            | Commit    | Result              |
| --- | --------------------------------------------------------------- | --------- | ------------------- |
| #2  | (dispatch with a missing spec: refused by `plan`, no tests ran) | `97805d4` | input error         |
| #3  | (same, my mistake: the spec did not exist at that commit)       | `97805d4` | input error         |
| #4  | targeted 1/4: workflow proof, 19 tests × 1, 3 shards            | `97805d4` | 0 failures          |
| #5  | full 1/1: baseline                                              | `97805d4` | 24 failures (above) |
| #6  | targeted 2/4: pilots × 50                                       | `075b888` | MEASUREMENT         |
| #7  | targeted 3/4: class C/D × 50                                    | `075b888` | MEASUREMENT         |

Time box: first implementation commit 12:08 UTC, checkpoint 14:38, limit 16:08.

## Causes and fixes by test (from the first attempt, kept)

| Test                             | Cause                                                                                                                         | Fix                                                                  |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `mpHealth` AC9.8 (B)             | Regeneration ran on the host's wall clock.                                                                                    | One room time: regeneration after exactly 7 s of stepped room time.  |
| `mpPlayers` AC6.2 (C)            | **Measured:** `untilFigureAt` waited on the host figure's x and z only; its earlier place on the ground has the same x and z. | Wait on the height too; `capture` waits two frames.                  |
| `mapLayers` references (C)       | `toHaveScreenshot` never settled on a page that redrew between captures.                                                      | `holdStill` before each reference.                                   |
| `night` AC8.3 (C)                | The picture was taken before the frame that showed the change; 60 s budget.                                                   | `capture` waits for frames; 120 s.                                   |
| `night` AC8.6 torch-night/tunnel | Slow runner: 2 000 block edits, then a settle loop of `toHaveScreenshot`; 60 s budget (17/20 in the baseline).                | `holdStill`; 120 s.                                                  |
| `chestTouch` AC5.3 ×2 (D)        | `openChest` answered `invalid` once; not reproduced.                                                                          | The chunk is settled (`whenIdle`) and the open is retried by a poll. |
| `worldMenu` AC4.6 (D)            | The browser releases the tab lock when it likes; `toPass` had the default timeout.                                            | `toPass` with a 60 s safety net.                                     |
| `radarPlaces` circle size (D)    | One-shot reads of the circle's size and box right after a layout change.                                                      | Polls on the whole box.                                              |
| `mpGathering` AC9.7 (A)          | Quick guest actions and polls on another page, ordered by luck.                                                               | One room time; every wait is the barrier.                            |

## Decisions and deviations

- **`mpRooms` AC5.11 keeps the wall clock.** Its host is a real-loop page (no `test=1`): the
  pause of its own frame loop is the subject, so it has no step clock and, by AC1.4, no link
  counts. Its guest needs no room time for the place (the host knows the guest's pose from
  `welcome`). The fix is the gate rule: its 2 s wall-clock limit (`Date.now() - started <
2000`, a 2 s poll on another page) became 30 s safety nets. It stays a pilot in the
  measurement.
- **The step clock counts whole steps** (not milliseconds): `alignRoom` asserts identical room
  times, and summed float milliseconds differed between batched and single steps.
- **`noteTeleport` does not send at once** (not kept, plan 6.7): a pilot that teleports
  steps or ticks one slice, which sends the pose and settles it.
- **The barrier's self-check** reads the guest's counts before the host's send and the host's
  counts in the same task as the send: in the browser the message can arrive before a later
  read, so inequality is shown against the earlier read; the unit test shows it in flight.
- **`mpRoomClock` AC3.1** waits 15 s of real time inside the page on purpose (its subject is
  that the room ignores real time); the barrier replaces the old 3 s settle.
- **Two input-error dispatches** (#2, #3) ran no tests; they are listed in the budget but not
  counted as measurements.
- **72 tests**: `room` has 64 gate tests (quarantine off), ten of them former entries; the
  other eight former entries are single-page tests.
- **Shared progress** moved from `src/net/CLAUDE.md` to `docs/architecture.md` to make room
  for the room-clock lines (plan section 11).

## Exit statement for 1c2

EXIT

## Known issues

- `mpChest` AC3.7 and `mpMenus` AC7.4/AC7.6 failed once each in the baseline (M1); they are
  1c2's (migration onto the barrier).
- The nightly still runs the quarantine as listed; 8 room entries stay for 1c2.

## Suggestions for 1c2

- Migrate file by file as planned; `alignRoom` after each join, `stepRoom` where a spec waited
  for time (regeneration, interpolation, breaks), `settleRoom` before one-shot reads.
- `stepPaced` becomes `stepRoom` once both pages are on the step clock.

## For the Pi side

Nothing: no build variable, protocol or preview change.
