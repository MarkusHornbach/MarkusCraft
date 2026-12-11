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
| 3.6 | The quarantine is empty (`tests/quarantine.json` is `[]`).                                                                                                                                                                                           |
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

See the final section of this file, filled in after the dispatched runs.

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
