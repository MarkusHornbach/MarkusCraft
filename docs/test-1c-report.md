# Test 1c report – room clock and render waits

Plan: `docs/test-1-plan.md` (sections 6.6, 6.8, 10 "Test 1c"); rules: `docs/test-tiers.md`.
Branch `claude/optimistic-curie-39fng5`, started from `main` with Test 1a and 1b merged.

## Nightly state found at the start

Issue #70 updated the same day (2026-12-11), gate (`ci.yml` on `main`) green (#545). The
quarantine tier was red by design (`radarPlaces` "Radar circle size" failed in the ×10 run; it
was one of the 18 entries). The nightly is running.

## What was built

- **Room clock** (`src/game/roomClock.ts`, pure): `?roomclock=step|wall`, `step` by default
  in test mode, `wall` everywhere else. `Multiplayer.now()` drives both sessions, the frames
  that run them and the figures' interpolation. Under `step` there is no 250 ms timer; the
  clock moves with `__mc.step(n)` (`advance` per step, `settle` after the batch). The
  sessions take `timeouts: false` (no heartbeat, join or stranger timeout; a closed transport
  is still seen). Without test mode the timer path is the same as before.
- **Test API:** `getState().frames` and `framesSuspended`, `net.tick(steps)` (moves only the
  room clock, no simulation).
- **Spec helpers:** `stepRoom(pages, n)` (slices of `ROOM_STEP_SLICE` = 15, all pages, waits
  between slices; replaces `stepPaced`), `tickRoom`, `untilTicking`, `ticking`, and `untilNet`
  now ticks the room's step clock between its polls; `untilFrames`, `holdStill` (`e2e/game.ts`),
  `capture` waits for two frames. The rule is in `e2e/CLAUDE.md`, "Render waits".
- **Specs:** `mpRoomClock.spec.ts` (AC3.1); `mpHealth`, `mpFigure`, `mpGathering`,
  `mpProgress` step the room; `roomclock: 'wall'` on the specs of plan 6.6 and on the creature
  specs (below).
- **Unit tests:** `roomClock.test.ts`, `stepClock.test.ts` (host keeps a silent guest with
  `timeouts: false`, drops it by default), `urlParams.test.ts`.

## Acceptance criteria

| AC  | Result                                                                                                                                                                                                                                               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3.1 | `roomClock.test.ts`, `stepClock.test.ts`; `mpRoomClock.spec.ts` holds a room unstepped for 15 s: no drop, no regeneration, no time change; then steps and sees all three.                                                                            |
| 3.2 | The wall-clock specs of 6.6 pass (`mpMenus` AC7.2/7.8/7.9, `mpHarden` AC14.2, `mpRooms` AC5.6, `netTest` AC2.1 opens non-test pages). `RoomClock('wall')` ignores `advance`; `Multiplayer` starts its timer only when the clock is not a step clock. |
| 3.3 | Class A and B tests run on the step clock and left the quarantine.                                                                                                                                                                                   |
| 3.4 | `untilFrames`, `holdStill`, the rule in `e2e/CLAUDE.md`; causes of class C below.                                                                                                                                                                    |
| 3.5 | Flake hunt dispatched on the branch (see "Proof").                                                                                                                                                                                                   |
| 3.6 | The quarantine holds one entry (`gamepadMenus` AC3.7, class D; see "Proof").                                                                                                                                                                         |
| 3.7 | Stability runs (see "Proof").                                                                                                                                                                                                                        |

## Causes and fixes by test

Local runs here use `MC_CONTAINER_GPU_STALL=1`; all of the specs below passed in them.

| Test                                                                                                           | Cause                                                                                                                                                                                                                                    | Fix                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `mpMenus` AC7.4, `mpGathering` AC9.7/9.8/9.9, `mpFigure` AC12.4, `mpProgress` AC8.4, `mpCaves` AC4.3 (class A) | Heartbeat/reconnect under a starved page: the 5 s timeout ran on a wall clock a busy page could not serve.                                                                                                                               | Step clock: no heartbeat under `roomclock=step`.                                                                         |
| `mpHealth` AC9.8 (B)                                                                                           | Regeneration ran on the host's wall clock.                                                                                                                                                                                               | Spec steps the room: regeneration after exactly 7 s of room time.                                                        |
| `mpPlayers` AC6.2 (C)                                                                                          | **Measured:** `untilFigureAt` waited on the host figure's x and z only; the host's earlier place on the ground has the same x and z, so the picture was taken before the figure stood on the platform (the screenshot showed no figure). | Wait on the height too; `capture` waits two frames.                                                                      |
| `mpFigure` AC12.5 (C)                                                                                          | The walk was paced against wall time (`waitForTimeout`, `Date.now`); the limbs of the move onto the platform were still swinging.                                                                                                        | Walk and rest measured in steps; wait until the limbs rest first. AC12.7 sampling moved from wall-clock frames to steps. |
| `mapLayers` references (C)                                                                                     | `toHaveScreenshot` never settled on a page that redrew between captures.                                                                                                                                                                 | `holdStill` before each reference.                                                                                       |
| `night` AC8.3 (C)                                                                                              | The picture was taken before the frame that showed the change.                                                                                                                                                                           | `capture` waits for frames.                                                                                              |
| `night` AC8.6 torch-night/tunnel                                                                               | Slow runner: 2 000 block edits, then a settle loop of `toHaveScreenshot`.                                                                                                                                                                | `holdStill`.                                                                                                             |
| `chestTouch` AC5.3 ×2 (D)                                                                                      | `openChest` answered `invalid` once; the cause is not proven (not reproduced here).                                                                                                                                                      | The chunk is settled (`whenIdle`) and the open is retried by a poll. Evidence is the flake hunt.                         |
| `worldMenu` AC4.6 (D)                                                                                          | The browser releases the tab lock when it likes; the final `toPass` used the default timeout.                                                                                                                                            | `toPass` with a safety-net timeout of 60 s.                                                                              |
| `radarPlaces` circle size (D)                                                                                  | One-shot reads of the circle's size and box right after a layout change.                                                                                                                                                                 | Polls on the whole box.                                                                                                  |
| `chestHint` AC7.1 glyph (C)                                                                                    | Not in the quarantine; it passes with `capture` waiting for frames.                                                                                                                                                                      | –                                                                                                                        |

## Decisions and deviations

- **Creature specs keep the wall clock** (`mpAnimals` AC10.6, `mpEnemies`, `mpGuards`,
  `mpHunting` ×2, `mpRooms` AC10.7). Creatures reach a guest as a stream sampled on the room
  clock, and a guest hides them after 2 s without news (`CREATURE_GUEST_TIMEOUT_MS`). A
  ticking poll moves the guest's clock past the messages still in flight, so a count read
  there flickers between 0, 4 and 5 (measured). None of them was flaky in the history, so
  nothing is lost against section 2; making creature rooms step-deterministic would need the
  stream to carry the host's step instead of the clock.
- **Ticks are sliced** (`tickRoom`: 6 steps per slice) and `untilNet` ticks 6 steps per poll,
  `ticking` 60 steps per read, so a room moves about as fast as the wall clock did.
- **`Multiplayer.noteTeleport` sends the pose at once under the step clock.** Otherwise a
  guest's `setPlayer` is not seen by the host until 50 ms of room time pass, and its next
  `place` is judged against the old pose.
- **Notices and the traffic meter stay on wall time** (they are shown, not simulated).
- **`capture` waits for two frames, softly** (5 s) so that menus, which draw no frames, are
  not held.
- **The nightly dispatched on the branch writes the shared issue "Nightly status"**; this is
  how Test 1a/1b proved it.

## The owner's question: a broader refactoring of the browser specs?

Judgement: **not now.** The 18 quarantined tests had four causes, and each is gone with a
small, general mechanism (the step clock, `untilNet` that moves room time, `capture` that
waits for frames, `holdStill`), not with 18 separate fixes. The last measured cause, a wait
on x and z while y mattered (`mpPlayers` AC6.2), is a bug in one helper, not a design
problem. What a refactoring would buy later is the creature stream (above) and replacing
the remaining `expect.poll` waits in room specs by `untilTicking`; both are listed as
suggestions. The stability runs below decide if this holds.

## Proof

**Status: unfinished, the part is NOT done (no pull request is open).** Handed over mid-way on
2026-12-12; the branch `claude/optimistic-curie-39fng5` is pushed and clean. What is left is
only evidence (stability runs, flake hunt), the "Decisions and deviations" entries for the later fixes, and the pull request.

### Stability runs (AC3.7: 10 consecutive full gate runs, no failure, no retried pass)

Dispatched with `workflow_dispatch` of `ci.yml` on the branch (10 at once; the runs are
independent). A run counts only if it is green and no e2e job log contains `retry #`. Each
series found more flakes, each fixed in the spec (the cause is in the commit message):

| Series | Result                                                                                                                                                  |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1      | 3 of 10 green. `mpRoomClock` AC3.1 (pong in flight), `mpProgress` AC8.4, `mpMenus` AC7.10 (5 pages), `inventory` AC6.8 and `sky` AC10.5 (60 s budget)   |
| 2      | 8 of 10 green; `mpProgress` AC8.4 again (a break found early restarts only in steps)                                                                    |
| 3      | 10 green, 1 retried pass: `night` AC8.3 (60 s budget; the default budget is now 120 s)                                                                  |
| 4      | 10 green, 4 retried passes: `mpRoomClock` AC3.1, `mpMenus` AC7.4, `mpRooms` AC5.11, `gamepadMenus` AC3.7 (quarantined, below)                           |
| 5      | 10 green, 2 retried passes: `mpHealth` AC9.8, `mpRooms` AC5.11 (`untilPeerAt`: the host has the guest's pose first)                                     |
| 6      | 10 green, 2 retried passes: `mpHealth` AC9.8, `mpGathering` AC9.7 (rate window of a frozen clock; `tickRoom` after each guest action)                   |
| 7      | **9 of 10 green** on the latest commit: `mpFigure` AC12.4/AC12.8 failed (`untilNet` 60 s timeout, retry too); 2 retried passes: `mpRooms` AC7.3 (twice) |

Series 7 (runs 48944953754 to 48944995532) is the latest; **the criterion is not met.** Not yet
investigated: the `mpFigure` AC12.4/AC12.8 failure, the `mpRooms` AC7.3 retries (a guest's eat
heals through the host).

### Flake hunt (AC3.5)

18 former quarantine entries (`tests/quarantine.json` before this part), dispatched as
`nightly.yml` inputs `hunt` (one `e2e/<spec> › <title>` per line) and `repeat`. **All 18 in one
job exceed its 75 minutes**: the workflow allows one nightly at a time (a second dispatch is
cancelled), so hunt in batches of 3 tests, `repeat` 20 (batch of slow specs: 8). Done:

- Batch 05 (old commit): the job ran 120 repeats in total (listed and changed specs), 119 passed; the failure was `mpProgress` AC8.4, fixed since.
- Batch 01 and 02: `mpFigure` AC12.5 failed 1 of 20 and 5 of 20 (the limbs read mid-settle after
  the stop); fixed by polling in steps until they rest. The other tests of these batches passed
  all repeats.
- Batch 00 (the first dispatch) did not report its numbers in this session.
- Batch 03 (`mapLayers` AC7.1 legend, `chestTouch` AC5.3 915 × 412, `worldMenu` AC4.6) was
  cancelled at the 75 minute limit at 20 repeats: run it again with `repeat` 8.
- Batch 04 (`chestTouch` AC5.3 640 × 360, `night` AC8.3, `mpCaves` AC4.3), run 48943852012,
  **failed; which test is not yet read.**

The 18 former quarantine entries (the hunt's tests; `git show fca9541~1:tests/quarantine.json` has the dates and evidence):

- `e2e/mpMenus.spec.ts › Phase 6 AC7.4, AC7.6: the player list follows joins and leaves; "Leave world"`
- `e2e/mpGathering.spec.ts › Phase 6 AC9.8: a guest places a torch on stone and breaks the stone; the torch goes with it`
- `e2e/mpGathering.spec.ts › Phase 6 AC9.9: a guest cannot fly in a Gathering world, by key or touch button`
- `e2e/mpFigure.spec.ts › Phase 6 AC12.4, AC12.8: three guests, draw calls, the look and the belt`
- `e2e/mpProgress.spec.ts › Phase 8 AC8.4: a guest mines the last log of "Mine 32 logs"; both see the notice, the Tasks tab and their XP rise`
- `e2e/mpHealth.spec.ts › Phase 9B2 AC9.8 AC9.9: a guest falls, regenerates on the host clock, dies and respawns; the host sees the notice`
- `e2e/mpPlayers.spec.ts › Phase 6 AC6.2, AC6.3, AC12.4: figure, name tag, head and draw calls`
- `e2e/mpFigure.spec.ts › Phase 6 AC12.5: a walking guest swings its legs, and they come to rest`
- `e2e/mapLayers.spec.ts › AC7.1: references of the zoomed circle and the wide map`
- `e2e/mapLayers.spec.ts › AC7.1: reference of the legend with a layer off`
- `e2e/chestTouch.spec.ts › Phase 8B3a AC5.3: the chest screen fits 915 × 412 without scrolling; slots of 38 px`
- `e2e/worldMenu.spec.ts › a world that is open in another tab cannot be opened a second time (Phase 3 AC4.6)`
- `e2e/chestTouch.spec.ts › Phase 8B3a AC5.3: the chest screen fits 640 × 360 without scrolling; slots of 38 px`
- `e2e/night.spec.ts › Phase 4 AC8.3: at midnight the horizon and a tree against the sky stay visible`
- `e2e/mpCaves.spec.ts › Phase 8B2a AC4.3: a guest joins a generator 3 world and sees the same tunnel`
- `e2e/radarPlaces.spec.ts › Phase 8B2b: "Radar circle size": Medium by default, Small and Large on the PC, survives a reload`
- `e2e/mpGathering.spec.ts › Phase 6 AC9.7: a guest crafts, places a workbench and a furnace, and smelts with the 2 s bar`
- `e2e/night.spec.ts › Phase 4 AC8.6: matches the torch-night reference (three torches on open ground at midnight)`

A test that fails the hunt goes back to `tests/quarantine.json` (at most 5 entries, none older
than 30 days) with its date and reason (`docs/test-tiers.md`, "Quarantine").

### Other proof

- `e2e-nightly` (soaks): green in the dispatched nightly runs after `mpHarden` AC14.3 and AC14.4
  got the wall clock (they test the rate limit, which runs on the room clock).
- Quarantine: one entry, `gamepadMenus` AC3.7 (class D, 2026-12-12): the back guard's popstate
  never unpaused after a slow frame (180 s), a browser-timing test Test 1c did not touch.
- `npm run check` and `npm run build` passed at every commit; the changed specs pass locally with
  `--repeat-each 3` and `--retries 0`.

### To continue in a new session

1. Read the failing logs of series 7 (`gh api repos/<owner>/<repo>/actions/jobs/<id>/logs`),
   fix or quarantine `mpFigure` AC12.4/AC12.8 and `mpRooms` AC7.3, and read the batch 04 failure.
2. Re-run hunt batch 03 (`repeat` 8) and batch 04; quarantine what still fails.
3. Dispatch series 8: 10 times `ci.yml` on the branch; scan every e2e log for `retry #`.
   Repeat until one series has 10 green runs and no retried pass.
4. Fill this section with the final numbers, set the quarantine row 3.6 to what the list holds,
   and add the new fixes of this section to "Causes and fixes".
5. `npm run check`, `npm run build`, then open the one pull request into `main` and watch it.
6. Do not run busy loops for load tests without killing them by pid afterwards (they once made
   a whole local run invalid).

## Known issues

- Creature room specs depend on wall time (above).
- `chestTouch` "invalid" is not understood; the retry hides it. If it shows again in the
  flake hunt, the test goes back to the quarantine with its date.

## Suggestions

- A step-carrying creature stream so creature room specs can use the step clock.
- Replace the remaining local `expect.poll` waits in room specs by `untilTicking`.
- A lint rule against `waitForTimeout` in specs of the gate.

## For the Pi side

Nothing: the room clock only changes test mode.
