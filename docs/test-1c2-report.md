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
| AC2.5 | MEASUREMENT_PENDING                                                                                                                         |
| AC2.6 | GATE_PENDING                                                                                                                                |
| AC2.7 | `npm run check`, `npm run build` and every `mp*.spec.ts` and `netTest.spec.ts` locally; `CI result` on the PR.                              |
| AC2.8 | Met: the guard (above); no measurement shows it firing.                                                                                     |

**Wall-clock specs** (`roomclock: 'wall'`): plan 6.3's `mpMenus` AC7.2, AC7.8, AC7.9,
`mpHarden` AC14.2, `mpRooms` AC5.6, `netTest`; also `mpMenus` AC7.4/AC7.6 and `mpRooms`
AC5.11 (real-loop hosts), `mpMenus` AC7.5 (notices) and `mpHarden` AC14.1 (see "Decisions").
`@nightly` on the wall clock: `mpHarden` AC14.3, AC14.4.

## Measurements

MEASUREMENTS_PENDING

## Budget

BUDGET_PENDING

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
