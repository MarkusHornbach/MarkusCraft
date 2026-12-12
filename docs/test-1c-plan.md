# Test 1c plan – one room time, a delivery barrier, measured stability

Replaces the Test 1c parts of `docs/test-1-plan.md` (sections 6.6, 6.8, the Test 1c
criteria, steps and risks); everything else of that plan (tiers, quarantine, retries,
nightly) stays in force. Planned with the owner on 2026-12-12 after a first attempt that did
not converge. Two parts, each one session, one branch from `main`, one pull request:
**1c1** (mechanism and measurement) and **1c2** (migration and proof). Reports:
`docs/test-1c1-report.md`, `docs/test-1c2-report.md`. Kit 1 may run beside Test 1c under the
rules of `docs/kit-1-plan.md` (owner, 2026-12-12).

**Revised after 1c1** (owner, 2026-12-12): 1c1 ended "barrier insufficient" because of a
transport bug, not the barrier (`docs/test-1c1-report.md`, "Exit statement"). The owner chose
the revised 1c2: the bug was fixed first by Fix Dup (`docs/fix-mp-dup-report.md`), and 1c2
migrates as planned, with a guard in the barrier (decisions 7–10, 6.2, AC2.8).

## 1. Goal

Room specs in the gate are deterministic by construction, not by per-spec patches: room
time moves only when a test moves it, and it moves only over a quiet room. Flakiness is
measured per test with a parallel repeat workflow during the work; the expensive gate
series runs once, at the end, as proof. The work is bounded by a CI budget and stop rules.

## 2. The first attempt (branch `claude/optimistic-curie-39fng5`)

It built `?roomclock=step|wall`, `stepRoom`/`tickRoom`, a ticking `untilNet`,
`untilFrames`/`holdStill`, and fixes for classes C and D; the quarantine fell from 18 to 1.
Seven series of 10 dispatched gate runs each found 1–4 new flaky tests; each was patched on
its own and the count restarted. Hunt batches hit the nightly's 75-minute job limit and its
one-run concurrency. After more than 8 hours the criterion was not met; no PR.

### 2.1 Failures by mechanism (evidence: job logs of runs #658–#696)

| Mechanism                                                                                                                                                                                                                              | Failures                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | State                                                         |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| **M1. Room time and message delivery are not ordered.** Every page has its own step clock; messages travel over real WebRTC whenever they arrive; `untilNet`, `untilTicking`, `ticking` and `tickRoom` move room time while they poll. | `mpRoomClock` AC3.1 (#658), `mpHealth` AC9.8 (#666), `mpRooms` AC7.3 (#687, #696): all "Expected 14, Received 20" – the host capped the guest's fall to 0 (its 10 s peak window, `NET_FALL_WINDOW_MS`, on a clock that polls had moved, or the `hurt` before the high pose). `mpRooms` AC5.11 (#662, #672): a guest's place never answered. `mpFigure` AC12.4 (#689, failed with its retry): the host never drew the guest at its new pose in 60 s. `mpFigure` AC12.5: limbs read mid-settle. `mpGathering` AC9.7 (#682): rate window of a clock that stood still. `mpProgress` AC8.4: a held break is released only by room time. `mpMenus` AC7.4 (#659): order of two joins. Creature counts flickering 0/4/5 (avoided by the wall clock). | **open** – 10 of the 11 flaky events of series 4–7            |
| M2. Test budget of 60 s on slow runners                                                                                                                                                                                                | `night` AC8.3 (7×), AC8.6, `inventory` AC6.8, `sky` AC10.5                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | fixed by a 120 s default; none after run #652                 |
| M3. Picture before the frame that shows the change                                                                                                                                                                                     | `mpPlayers` AC6.2 (measured: wait on x/z, not y), `mapLayers` references, `night` AC8.3, `chestHint` AC7.1                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | fixed by frame waits (`capture`, `holdStill`); not seen again |
| M4. Single-page browser timing, cause open                                                                                                                                                                                             | `gamepadMenus` AC3.7 (#660, popstate after a slow frame), `chestTouch` AC5.3 "invalid", `radarPlaces` circle size, `worldMenu` AC4.6, `breaking` AC7.6, `progressTouch` AC5.5 (1× each)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | hardened or quarantined; low rate                             |
| M5. Real network on purpose                                                                                                                                                                                                            | `netTest` AC1.3 (1×)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | wall clock is right for it                                    |

**Rate.** Series 4–7 (40 runs, after the 120 s budget): 11 flaky events, 10 of them M1;
λ ≈ 0.27 events per gate run, so P(10 clean runs) = e^(−10λ) ≈ 7 %.

### 2.2 What the evidence says about the high-level diagnosis

1. **Confirmed, and the main cause:** a step clock per page plus asynchronous delivery plus
   time moved by polls. The late fixes (`untilPeerAt`, ticks before a fall, ticks after each
   guest action, `noteTeleport` sending at once) treat the same mechanism spec by spec.
2. **Not a cause:** the mix of clocks. The wall-clock specs (old plan 6.6), the creature
   specs and the soaks were not flaky in series 4–7. The mix costs clarity, not stability.
3. **Confirmed, and sharper:** 10 clean runs need λ ≲ 0.02 (about one flake per 5 000
   test executions over the gate). No repeat measurement can prove that: 0 failures in n
   repeats only bounds a test's rate below about 3/n. Measurement finds flakes of 2 % and
   more; the rest must come from a mechanism that is deterministic by design.
4. **Confirmed:** no budget, no stop rule.

Also: 16 unit test files already assert room logic on the in-memory rig
(`src/testing/netRig.ts`); the rig is the natural fallback for room logic that cannot be
made deterministic in the browser.

## 3. Decisions made with the owner (2026-12-12)

1. **Model (c):** one room time and a delivery barrier for every gate room spec; a spec
   that still flakes leaves the gate through the fallback exit (section 6.6).
2. **Old branch:** cherry-pick what is kept (section 6.7); restart from `main`.
3. **Criterion:** two-part – measurement (every gate room spec and the 18 former
   quarantine entries × 20, 0 failures) and proof (10 gate runs, 0 failures, at most 1
   retried pass in total).
4. **Budget:** the standard budget with stop rules (section 7); the former "no abort
   limit" is withdrawn.
5. **Two parts**, 1c1 and 1c2.
6. **This file** holds the 1c plan; `docs/test-1-plan.md` points here.

Revision after 1c1 (owner, 2026-12-12):

7. **Revised 1c2** instead of the fallback for all room specs. Its first step, the transport
   fix (one wrapper per incoming data channel), was done separately as Fix Dup: the three
   pilots that failed in 1c1 passed × 50 with 0 failures (repeat run 48987380799) and
   `mpHealth` AC9.8/AC9.9 and `mpGathering` AC9.7 are back in the gate. 1c2 starts on
   `main` after Fix Dup has merged.
8. **1c2 stays one part** with the budget and time box of section 7 (not split).
9. **The barrier asserts one connection per link** (6.2, AC2.8).
10. **The quarantine deadline** (rule 6, 2027-01-10) applies unchanged: an entry still there
    then takes the fallback as the next session's first task.

## 4. Changes to the original scope

| Change                                                                                                                                                                                                                                                                                                                                         | Reason                                                                                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **One room time and a delivery barrier** (6.1–6.3) instead of a step clock per page with ticking waits.                                                                                                                                                                                                                                        | M1 explains 10 of 11 flaky events after the budget fix; per-spec patches moved the flakiness.                                              |
| **Fallback exit:** a room spec still flaky after one bounded analysis becomes `@nightly` if `netRig` covers its logic (a rig test is added where it lacks one), else it is quarantined with evidence. This narrows the decision "no move of room specs to the in-memory transport" (`docs/test-1-plan.md`, section 4) to a per-test exception. | Gives the stop rule an exit that keeps coverage; the rig is deterministic.                                                                 |
| **Creature room specs on the step clock** (1c2), not on the wall clock as the first attempt chose.                                                                                                                                                                                                                                             | With one room time and the barrier the creature stream is ordered; the guest's 2 s timeout runs on the shared time.                        |
| **New workflow `repeat.yml`** for parallel per-test measurement.                                                                                                                                                                                                                                                                               | The nightly's one-run concurrency and 75-minute job cap made hunting slow; a series of 10 full gate runs is too coarse to find 1 % flakes. |
| **Criterion AC3.7 replaced** by the two-part criterion (8.3).                                                                                                                                                                                                                                                                                  | Strict 10-clean is a coin toss even at λ = 0.05; the new one bounds failures to 0 and measures every room test.                            |
| **CI budget, time box and stop rules** (section 7); the PR opens even when the budget runs out, with the criterion marked "not met".                                                                                                                                                                                                           | The first attempt had no limit and looped for 8 hours.                                                                                     |
| **Split into 1c1 and 1c2**; 1c1 has no 10-run series.                                                                                                                                                                                                                                                                                          | 1c1 proves the mechanism on four pilots before 60 specs move; its result decides whether 1c2 starts as planned.                            |
| **`roomclock` default:** `wall` in 1c1 (step only where a spec asks), `step` in test mode from 1c2.                                                                                                                                                                                                                                            | 1c1 must not disturb the specs it does not migrate.                                                                                        |
| **Transport fix before 1c2** (Fix Dup, owner, 2026-12-12): a host wrapped one guest's data channel twice in about 2 % of joins.                                                                                                                                                                                                                | Found by the barrier in 1c1; a real room bug (a guest's actions applied twice), and the only cause of the pilots' failures.                |
| **Connection guard in the barrier** (6.2, AC2.8), added after 1c1.                                                                                                                                                                                                                                                                             | A doubled wrapper showed only as a 60 s timeout with odd counts; a named failure at once is cheaper to diagnose.                           |

## 5. Out of scope (do not build)

New game features, Kit 1, a CI runner on the Pi, changing what any test checks beyond what
this plan names, a lint rule against `waitForTimeout`, changes to the nightly other than
what 6.5 names, protocol changes (the barrier counts messages in the shell only).
Outside test mode the game's behaviour does not change.

## 6. Specification

### 6.1 One room time

- `RoomClock` and `?roomclock=step|wall` (cherry-picked, `src/game/roomClock.ts`): under
  `step` no 250 ms timer; sessions get `timeouts: false` (no heartbeat, join or stranger
  timeout; a closed transport is still seen). Without `test=1` always `wall`.
- **All pages of a room show the same room time.** `alignRoom(pages)` after every join:
  each guest's clock is moved forward to the host's (`net.tick`, whole steps), and the spec
  helper asserts that `net.roomTime()` is equal on all pages. From then on only `stepRoom`
  and `tickRoom` move time, always on every page by the same amount.
- Room time never moves inside a wait. `untilNet` and the other waits observe; a test that
  needs time to pass (interpolation delay, regeneration, a timed break) steps or ticks
  explicitly by the amount the rule names (e.g. `INTERP_DELAY_MS` plus one slice).

### 6.2 The delivery barrier

- **Link counters** (pure, `src/net/linkCounts.ts`, unit-tested with the memory
  transport): a `Connection` wrapper counts messages sent and messages delivered to the
  session (counted after `onMessage` returns), per remote peer id. `Multiplayer` wraps its
  connections with it only in test mode (unit test: no wrapper without test mode).
- **Test API** (`window.__mc.net`): `links()` → `[{ peer, sent, received }]`, `selfId()`,
  `roomTime()`, `flush()` (runs the room's frame work at the current room time: queued
  host messages go out; no time moves).
- **`settleRoom(pages)`** (`e2e/multiplayer.ts`): repeat { `flush()` on every page; read
  every page's `links()` } until for every pair A, B `A.sent[B] = B.received[A]` and two
  consecutive reads are identical; then `whenIdle()` on every page. The safety timeout
  (60 s) fails with the unequal counters in the message.
- **Connection guard** (revision): every read of `links()` in `settleRoom` and `alignRoom`
  checks `connections` on every link; a value other than 1 fails at once (not after the
  safety timeout) with the page's id, the peer and the counts. The check is a pure helper
  beside `unequalLinks` in `e2e/multiplayer.ts`, tested on built reads in
  `mpRoomClock.spec.ts`.
- **`stepRoom(pages, n)`:** slices of `ROOM_STEP_SLICE` (6 steps = 100 ms, below the
  400 ms break grace and the 1 s rate window); each slice steps every page, then
  `settleRoom`. **`tickRoom(pages, n)`:** the same with `net.tick` (time without
  simulation). Both take the room's pages, never one page.
- **Waits:** `untilNet(page, check)` = `settleRoom` of the page's room, then
  `expect.poll(check)` without moving time (the poll is a safety net for frame work such
  as meshing; the outcome no longer depends on how long it polls).
- The page's own animation frames still run between barriers; they move no room time and
  whatever they send is counted, so the barrier sees it.

### 6.3 Creatures and wall-clock specs

- The creature stream is sampled on the host's room time and the guest hides creatures
  after `CREATURE_GUEST_TIMEOUT_MS` of its room time: with one room time and a barrier per
  slice both are ordered. 1c2 moves `mpAnimals` AC10.6, `mpEnemies`, `mpGuards`, `mpHunting`
  (2) and `mpRooms` AC10.7 to the step clock; one that flakes takes the fallback (6.6).
- **Wall-clock specs that stay in the gate** (`roomclock: 'wall'`, their subject is real
  time or the real connection; unchanged from the old plan 6.6): `mpMenus` AC7.2, AC7.8,
  AC7.9, `mpHarden` AC14.2, `mpRooms` AC5.6, `netTest` (all). None was flaky in series
  4–7. **`@nightly` on the wall clock:** `mpHarden` AC14.3, AC14.4, `padSoak` (2),
  `soak.spec.ts` (2) (the rate limit and heartbeat are their subject).
- Notices and the traffic meter stay on wall time (shown, not simulated).

### 6.4 Render waits (cherry-picked)

`getState().frames`, `framesSuspended`, `untilFrames(page, n)`, `holdStill`, `capture`
waiting for two frames (softly, 5 s); the rule "a pixel check or screenshot follows a wait
for frames or draws after the state change" in `e2e/CLAUDE.md`; the default test budget
120 s.

### 6.5 The repeat workflow

- `.github/workflows/repeat.yml`, `workflow_dispatch` only. Inputs: `ref` (default the
  dispatching branch), `tests` (lines `<file> › <title>` or `<file>`, or a preset), `repeat`
  (default 20), `shards` (default 16, at most 20).
- **Presets** (`scripts/ci/repeatList.mjs`): `room` = every gate test in `e2e/mp*.spec.ts`
  (not `@nightly`; the wall-clock specs of 6.3 included); `former-quarantine` = the 18
  entries of `tests/quarantine.json` at `main` 2026-12-12, committed as
  `tests/repeat-sets.json`.
- Jobs: `build` (once, `dist` artifact), `repeat` (matrix of `shards`, Playwright with
  `--repeat-each <repeat> --retries 0 --shard i/n`, `MC_QUARANTINE=run`, the projects'
  usual workers, `timeout-minutes: 60`), `summary` (per test: runs, failures, first error
  line and the job link; job summary plus `repeat-results.json`). Scripts unit-tested on
  recorded JSON.
- **Concurrency:** `group: repeat-${{ github.run_id }}`, never cancelled; it never shares a
  group with the nightly or `ci.yml`.
- **Sizing:** shards = ⌈tests × repeat × 30 s / 40 min⌉ (room specs average about 30 s);
  the full `room` × 20 needs about 11 runner hours, 16 shards, about 45 minutes. A run
  that would exceed 20 shards is split into two dispatches.

### 6.6 The fallback exit

A test that fails in a measurement gets one cause analysis of at most 45 minutes (logs,
local `--repeat-each` with three busy cores). Fixed: re-measured in the next targeted run.
Not fixed: if its assertions are room logic covered by a `netRig` unit test (or one added
now, which must pass), the browser test becomes `@nightly` with a comment naming the rig
test; otherwise it is quarantined (`docs/test-tiers.md`, "Quarantine") with the
measurement as evidence. Either way the report lists it.

### 6.7 What is kept from the old branch

Cherry-picked by file or hunk, each commit naming the source commit:

- **Kept:** `roomClock.ts` (+ tests), `timeouts` in `HostSession`/`ClientSession` and the
  rig (+ `stepClock.test.ts`), `Multiplayer.now/advance/settle` and the `Game` call sites,
  `urlParams` `roomclock`, `net.tick`, `getState().frames`/`framesSuspended`, `untilFrames`,
  `holdStill`, `capture` frame waits, the 120 s default budget, `mpRoomClock.spec.ts`
  (AC3.1, rewritten onto the barrier), the class C/D spec fixes (`mpPlayers` height wait,
  `mapLayers` and `night` `holdStill`, `radarPlaces` box polls, `chestTouch` settle,
  `worldMenu` safety net), `@nightly` soaks on the wall clock, the causes table of
  `docs/test-1c-report.md` (into the 1c1 report).
- **Not kept:** ticking `untilNet`, `untilTicking`, `ticking`, `tickRoom` without a barrier,
  `stepRoom` without a barrier, the `groups` page map's ticking role, `untilPeerAt`,
  `guestDoes` ticking 12 steps, the 60-step tick before a fall, `joinRoom` ticking,
  `noteTeleport` sending at once, the per-spec tick counts of `mpProgress`/`mpFigure`.
  If the barrier proves one of them necessary after all, it comes back with the measured
  reason.
- The old branch is left untouched as an archive and deleted by the owner after 1c2 merges.

## 7. Measurement, budget and stop rules

**Kinds of CI runs:** a _full measurement_ (`repeat.yml`, presets `room` and
`former-quarantine`, × 20); a _targeted measurement_ (at most 10 tests × 50); a _gate
series_ (10 dispatched `ci.yml` runs on the same commit); ordinary push and PR runs are
not counted.

|                                                                        | 1c1                      | 1c2                    |
| ---------------------------------------------------------------------- | ------------------------ | ---------------------- |
| Time box (session time from the first implementation commit to the PR) | 4 h, checkpoint at 2.5 h | 6 h, checkpoint at 4 h |
| Full measurements                                                      | 1 (the baseline)         | at most 4              |
| Targeted measurements                                                  | at most 4                | at most 6              |
| Gate series                                                            | none                     | at most 2              |

**Rules:**

1. **Measure before changing.** 1c1's first CI action after the workflow works is the
   baseline: `room` and `former-quarantine` × 20 on the branch with no test changed yet.
   Its per-test rates go into the report and order the work.
2. **Fixes are batched** and checked by a targeted measurement, never by a gate series.
   A gate series runs only when the latest full measurement (1c2) had 0 failures.
3. **Per flaky test:** one analysis of at most 45 minutes, then the fallback (6.6).
4. **Checkpoint:** if at the checkpoint the latest measurement still has failures, every
   failing test takes the fallback now, without further analysis.
5. **Budget used up** (any row of the table, or the time box): stop fixing. Every test
   still failing takes the fallback; the report marks the criterion "not met", names those
   tests and the runs; the PR is opened anyway. Merging stays the owner's decision.
6. **Quarantine limits** (`docs/test-tiers.md`) still apply: at most 5 entries after 1c2,
   none older than 30 days (the 18 initial entries date from 2026-12-11; 1c2 must be merged
   or their fate recorded by 2027-01-10).
7. **Bookkeeping:** the report keeps a budget table (run id, kind, commit, result), updated
   in the commit after each run. Waiting on runs follows `docs/architecture.md`, "Waiting
   for CI in a cloud session".

## 8. Acceptance criteria

### 8.1 Test 1c1 – mechanism and measurement

- AC1.1 `repeat.yml` and its scripts (6.5): a dispatched run with both presets reports
  per-test runs and failures in the job summary and `repeat-results.json`; it ran beside a
  nightly or `ci.yml` run without either being cancelled; the scripts have unit tests.
- AC1.2 The baseline measurement (rule 1) is in the report, per test.
- AC1.3 Room clock cherry-picked (6.1, 6.7) with default `wall`; unit tests of the clock
  and `timeouts`; `mpRoomClock` AC3.1 on the barrier: a room held unstepped for 15 s sees no
  drop, no regeneration, no time change; then stepped, it sees all three.
- AC1.4 Link counters, test API and helpers (6.2): unit tests show counts equal after
  delivery and unequal while a message is in flight (memory transport); without test mode
  `Multiplayer` does not wrap connections; `settleRoom`'s timeout message names the counts.
- AC1.5 **Pilots** on the step clock and the barrier, their workarounds removed:
  `mpHealth` AC9.8/AC9.9, `mpRooms` AC7.3, `mpRooms` AC5.11, `mpGathering` AC9.7. Each × 50
  in a targeted measurement with 0 failures.
- AC1.6 Render waits and the class C/D fixes cherry-picked (6.4); `mapLayers` (2), `night`
  AC8.3 and AC8.6, `chestTouch` (2), `worldMenu` AC4.6, `radarPlaces` circle size × 50 in a
  targeted measurement with 0 failures, and they leave the quarantine with `mpHealth` AC9.8
  and `mpGathering` AC9.7 (10 entries leave; 8 room entries stay for 1c2).
- AC1.7 `npm run check`, `npm run build`, the affected specs locally; `CI result` green.
- AC1.8 Report `docs/test-1c1-report.md` with the budget table and an **exit statement for
  1c2**: "barrier sufficient" (AC1.5 met) or "barrier insufficient" with the failing pilots,
  their counters and logs. In the second case 1c2 does not start as planned: the owner
  decides between the fallback for all room specs (option b of the planning session) and a
  revised 1c2.

### 8.2 Test 1c2 – migration and proof

- AC2.1 `roomclock=step` is the test-mode default; every gate room spec except the
  wall-clock specs of 6.3 runs on one room time and the barrier; none of the helpers of
  6.7 "not kept" exists.
- AC2.2 The creature specs of 6.3 on the step clock, or each through the fallback with its
  evidence.
- AC2.3 Outside test mode unchanged: the wall-clock specs of 6.3 pass; a unit test shows
  `Multiplayer` without test mode runs its timer and does not wrap connections.
- AC2.4 The quarantine holds none of the 18 initial entries, or each remaining one went
  through the fallback with evidence; limits of rule 6 hold.
- AC2.5 **Measurement:** the final full measurement (`room` and `former-quarantine` × 20,
  about 1 650 executions) has 0 failures.
- AC2.6 **Proof:** one gate series of 10 dispatched `ci.yml` runs on the final commit with
  0 failures and at most 1 retried pass in total (`flaky.json` of each run). A second
  retried pass or any failure: the cause is fixed or the test takes the fallback, then the
  one remaining series (budget).
- AC2.7 `npm run check`, `npm run build`, affected specs locally; `CI result` green; report
  `docs/test-1c2-report.md` with the budget table, the per-test measurements and, if a stop
  rule fired, the criterion marked "not met" with the tests named.
- AC2.8 (revision) The connection guard of 6.2: a link with `connections` other than 1 fails
  `settleRoom` and `alignRoom` at once, naming page, peer and counts; the helper's test
  shows a read with 2 connections refused and one with 1 accepted. No measurement of 1c2
  shows the guard firing (if it fires, the cause is analysed under rule 3 like any failure).

Starting state of 1c2 (after Fix Dup): `mpHealth` AC9.8/AC9.9, `mpGathering` AC9.7, `mpRooms`
AC7.3 and `mpRoomClock` are on the barrier and in the gate; `mpRooms` AC5.11 stays on the
wall clock with 30 s safety nets (1c1, "Decisions and deviations"); the 8 room entries of the
quarantine are 1c2's (AC2.4); `mpChest` AC3.7 and `mpMenus` AC7.4/AC7.6, red once each in
1c1's baseline, move with their files.

### 8.3 Why this criterion

0 failures in 10 gate runs and 0 failures in about 1 650 room executions bound the room
tests' aggregate rate below about 0.2 % (95 %); a feature PR then fails on a room flake
only if a test fails twice (retry), well below one PR in a hundred. One retried pass is
allowed because a single 1-in-5 000 event elsewhere in 4 550 executions is expected noise,
not a defect.

## 9. Test strategy

- Pure parts (`linkCounts`, `roomClock`, `repeatList`, the summary script) are unit-tested
  in Node on the memory transport and recorded JSON.
- Every changed spec passes `--repeat-each 3` locally (`MC_CONTAINER_GPU_STALL=1`) before
  its commit; the measurements on CI are the evidence, never local runs alone.
- The barrier is checked on itself: a spec in `mpRoomClock.spec.ts` sends a message, reads
  `links()` before and after `settleRoom` and sees the counts unequal, then equal.

## 10. Implementation steps

### Test 1c1

1. `repeat.yml`, `repeatList.mjs`, the summary script, `tests/repeat-sets.json`; one small
   dispatched run to prove it (counts as a targeted measurement). (AC1.1)
2. Baseline full measurement on the unchanged branch. (AC1.2)
3. Cherry-pick the room clock, `timeouts`, render waits, 120 s budget, class C/D fixes.
   (AC1.3 part, AC1.6 part)
4. `linkCounts.ts`, test API, `settleRoom`, `stepRoom`, `tickRoom`, `alignRoom`, the new
   `untilNet` (as new helpers beside the old waits, which stay for unmigrated specs).
   (AC1.4)
5. `mpRoomClock` AC3.1 and the four pilots on the barrier; targeted measurement of pilots
   and class C/D tests × 50. (AC1.3, AC1.5, AC1.6)
6. Quarantine update, report with the exit statement, PR. (AC1.7, AC1.8)

### Test 1c2

0. Read the nightly (session rule) and check that Fix Dup is merged; the connection guard
   and its test. (AC2.8)
1. Default `step`; migrate the room specs file by file (`mpGathering`, `mpProgress`,
   `mpFigure`, `mpPlayers`, `mpMenus`, `mpCaves`, `mpRooms`, the rest); remove the old waits.
   (AC2.1)
2. Creature specs. (AC2.2)
3. Full measurement; analysis and fallback per rule 3; targeted re-measurements. (AC2.4)
4. Final full measurement with 0 failures. (AC2.5)
5. Gate series. (AC2.6)
6. Report, docs, PR. (AC2.3, AC2.7)

## 11. Documentation

- `docs/test-tiers.md`: gate rule 3 points to this plan; a short "Repeat measurements"
  section (how to dispatch `repeat.yml`, presets) in 1c1; the quarantine "Leaving" rule
  accepts a `repeat.yml` run × 10 as the 10 of 10.
- `e2e/CLAUDE.md`: the room rules (one room time, the barrier, no time in waits) and the
  render-wait rule, within 8 000 bytes (details here or in `docs/testing.md`).
- `src/game/CLAUDE.md` / `src/net/CLAUDE.md`: the room clock and link counters in a few
  lines each, within budget (`src/net/CLAUDE.md` is at 7 979 bytes: move a paragraph to
  `docs/architecture.md` first).
- Root `CLAUDE.md`: a status row per part; no new paragraph.

## 12. Risks and fallbacks

- **Hidden asynchronous work outside the counters** (a guest's chunk meshing on frames,
  PeerJS internals, the signaling server during a join): `settleRoom` ends with
  `whenIdle` on every page, and joins are settled by `joinRoom` and `alignRoom` before
  any step. If a pilot still fails, the counters in the failure say whether a message
  was in flight; that decides between a barrier fix and the fallback.
- **The barrier is slower than polling:** a slice costs a few round trips per page. If a
  shard exceeds 15 minutes, rebalance `e2e/shards.json`; if the slice is the cost, measure
  `ROOM_STEP_SLICE` 12 against 6 in a targeted run.
- **Message coalescing per slice** (two 50 ms poses in one 100 ms slice arrive together):
  harmless for the asserted outcomes; a spec that samples motion mid-slice steps by single
  slices.
- **Another transport-level duplicate** (a doubled `connection` event, a reconnect that
  wraps again): the connection guard names it at once; the cause is fixed in
  `src/game/peerTransport.ts` with a unit test on the faked `peerjs`
  (`peerTransport.test.ts`), within rule 3's 45 minutes, else the fallback.
- **The 30-day quarantine limit** (rule 6) if 1c2 slips: the oldest entry's fallback
  becomes the next session's first task, as `docs/test-tiers.md` says.

## 13. The owner's question: a broader refactoring of the browser specs?

**Yes for room specs, no for the rest.** The evidence of series 4–7 shows the single-page
specs settled once the 120 s budget and the frame waits were in (one flaky event in 40
runs, `gamepadMenus` AC3.7). The room specs did not: they need a different model, not more
fixes. One room time with a delivery barrier is that refactoring. It replaces how every
room spec waits and steps, and it is bounded: the shell and pure core change only in test
mode, and what the specs check does not change. The first attempt's "not now" was given
before its stability runs; those runs are the evidence against it.
