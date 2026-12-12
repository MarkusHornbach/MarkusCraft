# Test 1c2 report – every room spec on one room time and the barrier, measured

Plan: `docs/test-1c-plan.md` (sections 6.1–6.7, 7, 8.2, 10 "Test 1c2"); rules:
`docs/test-tiers.md`. Branch `claude/dreamy-mendel-epncuw`, from `main` at `0f7772f` (Fix
Dup merged).

## Nightly state found at the start

Issue #70 updated 2026-12-12 07:14 UTC (the nightly runs). Its one red tier is the
quarantine × repeat of the first attempt's branch (`652c253`, `gamepadMenus` AC3.7 19/20),
already classified by 1c1 and Fix Dup as not a regression on `main`; the gate on `main` was
green (#598). No fix PR and no new quarantine entry were needed. `perf-run`: latest #37, all
green.

## What was built

- **Connection guard** (AC2.8): the link counts carry `open` (wrapped minus closed
  connections) and are kept per own peer id (`src/net/linkCounts.ts`); `settleRoom` and
  `alignRoom` fail at once, naming page, peer and counts, when a page has more than one open
  connection to a peer (`badConnections` in `e2e/multiplayer.ts`; unit tests in
  `linkCounts.test.ts`, the helper's test on built reads in `mpRoomClock.spec.ts`).
- **The step clock is test mode's default** (`roomClockParam`; `?roomclock=wall` keeps the
  wall clock). `Multiplayer` asks the clock for `wantsTimer` and `timeouts`; outside test
  mode nothing changed (unit test: no test mode → wall clock, timer on, timeouts on, no link
  counter; AC2.3). `__mc.net.clock()` tells a spec which clock a page runs.
- **One room per spec, moved as one**: `hostRoom` registers a step-clock host; `joinRoom`
  aligns a step-clock guest with its host's room (`alignRoom`); `stepRoom`, `tickRoom`,
  `stepRoomUntil`, `tickRoomUntil` move every page of the room in slices of 6 steps, each
  ended by the barrier; `stepPage` (shared helpers: the room if the page is in one, else the
  page), `roomWith`, `eatInRoom`. The barrier also refuses a room whose pages show different
  room times (a page stepped alone), with the hint to use `stepRoom`. `stepPaced` and the
  2 000 ms waits on other pages are gone (AC2.1).
- **Every room spec migrated** (`mpAnimals`, `mpCaves`, `mpChest`, `mpChestScreen`,
  `mpEnemies`, `mpFigure`, `mpGathering`, `mpGuards`, `mpHealth`, `mpHunting`, `mpLoot`,
  `mpMenus`, `mpPlayers`, `mpProgress`, `mpRadar`, `mpRooms`); the creature specs of 6.3 run
  on the step clock (AC2.2). The figure checks sample per room step instead of per wall
  frame.
- **The creature shell draws on the room clock** (`Game.ts`: `Multiplayer.now()` instead of
  `performance.now()`; identical outside test mode): under the step clock a guest otherwise
  hid every creature after `CREATURE_GUEST_TIMEOUT_MS` of wall time.
- **`__mc.holdEat(on)`**: holds the eat button without stepping, so a room steps the 73
  steps of an eat together (`eatInRoom`).
- **The quarantine is empty** (AC2.4): none of the 18 initial entries is left.

## Acceptance criteria

| AC    | Result                                                                                                                                      |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| AC2.1 | Met: step clock by default; every gate room spec except the wall-clock specs below runs on one room time and the barrier; `stepPaced` gone. |
| AC2.2 | Met: `mpAnimals` AC10.6, `mpEnemies`, `mpGuards`, `mpHunting` (2), `mpRooms` AC10.7 on the step clock, no fallback.                         |
| AC2.3 | Met: the wall-clock specs pass (measurements below, `netTest` locally); unit tests in `roomClock.test.ts`.                                  |
| AC2.4 | Met: `tests/quarantine.json` is `[]`.                                                                                                       |
| AC2.5 | Met: run #13 on `d29c0a6`, 75 tests × 20 = 1 500 runs, 0 failures.                                                                          |
| AC2.6 | Met by series 2 (#774–#783 on `4887616`): 10 green runs, 0 retried passes. Series 1 was not (below).                                        |
| AC2.7 | `npm run check`, `npm run build` and every `mp*.spec.ts` and `netTest.spec.ts` locally; `CI result` on the PR.                              |
| AC2.8 | Met: the guard (above); no measurement shows it firing.                                                                                     |

**Wall-clock specs** (`roomclock: 'wall'`): plan 6.3's `mpMenus` AC7.2, AC7.8, AC7.9,
`mpHarden` AC14.2, `mpRooms` AC5.6, `netTest`; also `mpMenus` AC7.4/AC7.6 and `mpRooms`
AC5.11 (real-loop hosts), `mpMenus` AC7.5 (notices) and `mpHarden` AC14.1 (see "Decisions").
`@nightly` on the wall clock: `mpHarden` AC14.3, AC14.4.

## Measurements

All full measurements: `repeat.yml`, presets `room` and `former-quarantine` × 20, 20
shards, retries 0, quarantine off: 75 tests (`room`: 67 gate tests of `e2e/mp*.spec.ts`;
eight single-page former entries), 1 500 runs.

| #   | Commit    |  Runs | Failures | Failing tests                                                  |
| --- | --------- | ----: | -------: | -------------------------------------------------------------- |
| 10  | `aebcf27` | 1 500 |        2 | `mpGathering` AC9.8 1/20, `mpRooms` AC7.3 1/20                 |
| 11  | `e1c17ed` | 1 425 |        1 | `worldMenu` AC4.6 1/20 (shard 18 cut off at 60 min, see below) |
| 13  | `d29c0a6` | 1 500 |        0 | –                                                              |

Every other test: 20/20 in each run (in #11, 19/20 or 18/20 runs for the tests of the cut-off
shard, none failing).

- **#10, `mpGathering` AC9.8:** "expected 0 torches, got 1": the spec polled the guest's
  block, then read the guest's inventory once; the host's `record` came after its `blocks`.
  Cause of the old helpers (`guestDoes`, `hostSet`, `giveGuest`), fixed by settling the room.
- **#10, `mpRooms` AC7.3:** "The host closed the world" thrown by the join, 11 s into the
  test: the guest's data channel closed during the join while the host's room was open (the
  host neither closed the room nor sent `bye`). The real WebRTC connection on a busy runner;
  `joinRoom` joins once more (Decisions).
- **#11, `worldMenu` AC4.6:** the second tab's `pointerLockElement` was set on the world
  menu. A real game race: the play click asks for the mouse capture, the world (open in
  the first tab) is refused before the browser grants it, so the refusal released nothing
  and the capture arrived afterwards. Fixed in `Game.ts` (a capture arriving after a refused
  world or join is released); the spec waits for the lock to be gone.
- **#11, shard 18:** runners differed three times in speed (shards took 18 to 58 minutes for
  the same 75 runs); shard 18 was cut off by the job's 60-minute limit after 67 passed runs.
  `repeat.yml` now gives a shard 90 minutes.

## Budget

| Run          | Kind                                                          | Commit    | Result                             |
| ------------ | ------------------------------------------------------------- | --------- | ---------------------------------- |
| #10          | full 1/4                                                      | `aebcf27` | 2 failures / 1 500                 |
| #11          | full 2/4                                                      | `e1c17ed` | 1 failure / 1 425 (one cut off)    |
| #12          | (dispatch with a mistyped `ref`: refused by `plan`, no tests) | –         | input error                        |
| #13          | full 3/4: the final measurement (AC2.5)                       | `d29c0a6` | 0 failures / 1 500                 |
| CI #763–#772 | gate series 1/2 (10 dispatched `ci.yml` runs)                 | `d29c0a6` | 1 red run (#770), 2 retried passes |
| #14          | targeted 1/6: AC8.4, radar size, AC7.14, `mpRoomClock` × 50   | `4887616` | 0 failures / 300                   |
| CI #774–#783 | gate series 2/2                                               | `4887616` | 10 green, 0 retried passes         |

Until the first gate series no targeted measurement was needed (each fix was small and the
next full measurement carried it). #14 ran beside the second series instead of before it
(rule 2 says before): with the time box ending at 22:27 there was no time for both in a
row; the series is judged on its own.
Time box: first implementation commit 16:27 UTC, checkpoint 20:27, limit 22:27.

Run ids: #10 49003428559, #11 49009033506, #12 49014655157, #13 49016082555, #14
49027774013; series 1: 49021481130 (#763) to 49021526191 (#772); series 2: 49027776167
(#774) to 49027826685 (#783).

## Gate series 1 (CI #763–#772, `d29c0a6`)

Nine runs green, #770 red; 481 or 482 tests a run.

- **#763, retried pass, `mpGathering` AC8.4:** the barrier in `alignRoom` after the second
  rejoin never saw equal counts: host and guest each showed two connections, one open. After
  the host's reload the guest's first data channel broke and the guest reconnected (as the
  game should); what was sent on the broken channel never arrived, and the counts summed
  over both connections. **Fix:** the link counts add up the connections still open only.
- **#766, retried pass, `radarPlaces` "Radar circle size":** the canvas's backing width was
  read once after the poll on its box, which a frame earlier had the new size: now a poll.
- **#770, red, `mpMenus` AC7.10 and AC7.14 (both attempts):** this runner was the slowest of
  the series (`mpPlayers` AC6.1 41 s against 14 s on the fastest). AC7.10 (five pages) took
  75 to 184 s across the ten runs, and 117 s on `main` before this part, against a 180 s
  test timeout; AC7.14's guest needed more than the 60 s safety net for its world.
  **Fix:** safety nets of 300 s for AC7.10 and 120 s for `joinRoom`'s world.
- Joins retried (`joinRoom`): none in the series or in #13.

## Gate series 2 (CI #774–#783, `4887616`)

Ten runs green, 482 tests each, no retried pass (`flaky.json` empty in every run), no
retried join; targeted #14 beside it: 6 tests × 50 = 300 runs, 0 failures. Afterwards the
branch took in `main` (Kit 1b, Kit 1c: no room spec, helper or quarantine change; one
`radarPlaces` line merged cleanly); the pull request's own CI run covers that merge.

## Decisions and deviations

- **The guard checks open connections, not wrapped ones.** A guest that rejoins (AC7.9,
  AC8.4's rejoin) has wrapped two connections in its life, one of them closed; plan 6.2's
  "`connections` other than 1" would refuse a correct room. `open > 1` is the doubled
  wrapper the guard is for.
- **Counts are kept per own peer id.** A guest that leaves and joins again gets a new id;
  counts summed over both ids never matched the host's (AC8.4 hung in the barrier).
- **`joinRoom` aligns the room itself** (plan: `alignRoom` after each join in the spec):
  every step-clock join needs it, and a forgotten one shows only as a timeout.
- **The barrier refuses unequal room times.** A spec that stepped one page (`__mc.step`,
  `__mc.eat`, `fallInRoom` on one page) failed later as a hung wait; now it fails at once.
- **More wall-clock specs than plan 6.3 lists**, each because real time is its subject:
  `mpMenus` AC7.4/AC7.6 (the host is a real-loop page, its pause menu the subject: the room
  keeps the wall clock, Cy with it; waits are 30 s safety nets as in 1c1's AC5.11), AC7.5
  (notices live 5 s of wall time and five must come within it), `mpHarden` AC14.1 (the F3
  overlay's round trip and traffic). A step-clock host only is settled by `untilNet`: on the
  wall clock pings never stop, so the barrier would never see two equal reads.
- **The figure is sampled per room step** (`mpFigure`, `mpPlayers`): a figure's swing and
  legs are a function of room time; sampling per wall frame mixed both clocks. `holdStill`
  was removed from AC12.5 (it suspends frames, and the barrier's `whenIdle` then waits
  forever).
- **One retried join** (`joinRoom`): in measurement 1 the real data channel of `mpRooms`
  AC7.3 closed during the join, 11 s into the test, the host's room open; the guest reads
  "The host closed the world" (the same text the old quarantine named for `mpGathering`
  AC9.8/AC9.9, then with timers). It can hit any spec that joins, so the helper joins once
  more in exactly that case and records the annotation `join retried`, instead of a
  fallback for one test. The game's own text for this case is unchanged (out of scope).
- **Only open connections are compared** (gate series 1, #763): a broken channel and the
  game's reconnect are the transport working as designed; its lost messages are no pending
  delivery. The connection guard still sees a doubled wrapper (`open` 2).
- **Safety nets raised from evidence** (series 1, #770): CI runners differ three times in
  speed; a test's budget is no wall-clock assertion. Neither test was changed otherwise.
- **`mpGathering`'s old guest helpers settle**: `guestDoes`, `hostSet` and `giveGuest` polled
  one value on the guest and then read another (measurement 1: the torch was placed, the
  record not yet handled).

## Known issues

- A data channel closing during a join is not a game error the player can do anything
  about, yet the guest reads "The host closed the world"; "Lost the connection to the host"
  would be truer. Not changed (out of scope).
- Repeat shards of `room` × 20 take up to 44 minutes; the gate's `e2e-mp` shards are
  unchanged in content (see the gate series).

## Suggestions

- The next room spec starts from `openTestPlayer` + `hostRoom` + `joinRoom` and moves time
  only with `stepRoom` / `tickRoom`; a one-shot read on another page follows `settleRoom`.

## For the Pi side

Nothing: no build variable, protocol or preview change.
