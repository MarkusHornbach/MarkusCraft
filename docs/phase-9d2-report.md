# Phase 9 part D2 report – Enemies in rooms

Plan: `docs/phase-9d-plan.md` (part 9D2, sections 6.13 and 7 "9D2"). Branch
`claude/modest-planck-ldbti4` (the session's branch), started from `main` with 9D1 merged.

## What was built

- **Compact creature rows** (step 1, before any Snarlstump reached a guest): per guest the
  host gives each creature in its interest set a short number (the smallest free, below
  `CREATURE_NUMBERS` = `CREATURE_CAP` × 2 = 64). A creature entering the set is sent once
  as an entry row `[n, id, species, tier, x, y, z, yaw, state]`, later as `[n, x, y, z,
yaw, state]`; `gone` lists numbers. `welcome.creatures` uses entry rows; a welcome (join,
  reconnect) numbers afresh. The decoder refuses wrong lengths, numbers ≥ 64 and a number
  twice in a message; the guest's `CreatureBuffer` refuses a whole message whose entry row
  names a number in use or whose short row names one not in use, and never throws.
- **Targets and strikes in rooms** (step 2): `HostCreatures` no longer turns hostile camps
  off. `HostSession` sets each member's `target` before every creature step (an Adventure
  room, not dead, and for the host's own player `HostOptions.hostTarget`: its screen shows
  health and no death overlay). After each tick a strike on the host's own player goes at
  once to `HostSession.damage` (as alone); a strike on a guest is held for
  `STRIKE_GRACE_MS` (150) on the host's clock and misses if a pose of that guest arriving in
  the window is out of reach (`notePose`). Every death in the room calls `playerDied`
  (`sim.forget`, held strikes dropped); the others get `died` with `creature`.
- **Early wind-up** (step 3): a creature entering `windup`, or slamming (`windup` →
  `recover`), is sent at once to every guest that holds it, in a round with only those
  rows. The guest starts the pose on arrival (`poseAt`, the pose rule of 9D1 on any clock)
  and glides the drawn creature to its planted place over `CREATURE_EARLY_GLIDE_MS` (100)
  while its 300 ms late drawing has not reached the wind-up row; the slam shows on arrival
  too. A `hurt` row keeps the wind-up. Guests draw the tier the entry row gave.
- **Test API:** `creatures()` rows' `drawn` carries `windup` and `slam`; a guest's rows the
  tier. **Spec:** `e2e/mpEnemies.spec.ts`.

## Acceptance criteria

| AC     | Where                                                                                     |
| ------ | ----------------------------------------------------------------------------------------- |
| AC12.1 | `src/net/creaturesNet.test.ts` (rows, refusals, numbering, reconnect); `protocol.test.ts` |
| AC12.2 | `src/net/creaturesNet.test.ts`, "the traffic of creatures" (below)                        |
| AC12.3 | `src/net/enemiesNet.test.ts`, "the sim in a room"; `creaturesNet.test.ts` (tiers)         |
| AC12.4 | `src/net/enemiesNet.test.ts`, "the early wind-up" and the guest's drawing                 |
| AC12.5 | `src/net/enemiesNet.test.ts`, "the defender's grace"                                      |
| AC12.6 | `src/net/enemiesNet.test.ts`, "the traffic with enemies" (below)                          |
| AC12.7 | `e2e/mpEnemies.spec.ts`; the other mp specs run here (below)                              |
| AC12.8 | `src/enemies/CLAUDE.md` "Rooms", the pointer in `src/net/CLAUDE.md`, this report          |

## Measured

Node, memory network, seeded delays (5–20 ms one way unless named), 30 s each:

| Scenario                                              | Creatures kB/s | All kB/s | Limit      |
| ----------------------------------------------------- | -------------- | -------- | ---------- |
| 9A2 scenario (4 players, 32 animals), full rows (9A2) | 7.50           | 19.49    | 8 / 20     |
| … compact rows, cm                                    | 4.88           | 16.88    | 5.0 / 17   |
| … compact rows, 5 cm (as built)                       | 4.52           | 16.51    | 5.0 / 17   |
| 16 animals + 16 Snarlstumps fighting, cm              | 7.99           | 19.01    | 8 / 20     |
| … at `CREATURE_SEND_HZ` 4, cm                         | 6.67           | 17.72    | (rejected) |
| … 5 cm (as built)                                     | 7.55           | 18.58    | 8 / 20     |

In the enemies scenario 11 of 16 Snarlstumps fight at a time on average, with 90 slams in
30 s (31 dealt, 3 turned into misses by the grace). With 100 ms one way a guest draws a
tier-1 wind-up 690 ms before the slam is decided (AC12.4: ≥ 650). A guest at gap 0 that
walks away 300 ms after its screen shows the wind-up is struck by the sim (the host still
has it in reach) and saved by the grace (AC12.5). 9A2's drawn-position check (AC10.2,
worst < 0.5 block): 0.472 with cm, 0.493 with 5 cm, 0.576 at 4 Hz.

## Decisions and deviations

- **Positions in 5 cm steps** (`CREATURE_POS_UNIT` 20), the plan's second traffic
  fallback, although cm met both limits: the enemies scenario measured 7.99 of 8 kB/s with
  cm, no margin at all. The first fallback, `CREATURE_SEND_HZ` 4, was measured and
  rejected: it brings 9A2's drawn-position error over its bound (0.576 > 0.5 block); 5 cm
  keeps it (0.493) and gives 0.45 kB/s of room.
- **Refusals are per message.** A row that does not fit the guest's numbering refuses the
  whole message (nothing applied), counted in `CreatureBuffer.refused`. A `gone` for a
  number not in use is ignored. A track dropped by the 2 s timeout keeps its number,
  species and tier, so a later short row brings it back.
- **A number freed by `gone` is reused only in a later message**; a creature that finds no
  free number waits for a later round (only possible with a 64-creature sim).
- **"Not dead"** on the host is `now ≥ deadUntilMs`, set to `DEATH_OVERLAY_MS` after any
  death in the room (the screens' overlays last as long). A guest page's own `health=off`
  is not told to the host: every guest in an Adventure room is a target. The host's own
  page uses its screen's rule (`hostTarget`).
- **The grace window includes its end:** a pose arriving at exactly `dueMs` counts; the
  strike is decided by the first host step after it (message handlers decide before
  reading the message, so a strict `>` keeps the pose first).
- **Urgent rounds** send only the urgent creatures that the guest already holds and say
  nothing about `gone`; the regular round keeps its rate and keepalive.
- **The strike call** is in `HostCreatures.deal` (`StrikeTarget`, i.e. `HostSession`):
  `pipeline.test.ts` now pins exactly one call there.
- **No hostile switch in rooms any more:** the sim's `setHostile` stays (tested by
  `hostile.test.ts`), but nothing in the game turns it off now.
- **The spec's death** comes from ten slams in a row (about 25 s of wall clock), not from a
  test tool: `setHealth` does not reach the host's record of a guest.

## Tests changed on purpose

- `src/net/creaturesNet.test.ts`: the 9A2 message tests (AC10.1) became AC12.1's (entry
  and short rows); the 9A2 traffic test (AC10.4) now asserts AC12.2's limits (5.0 and 17);
  9D1's AC10.3 ("no hostile creatures in rooms before 9D2") is replaced by a test that
  hostile camps wake in rooms and guests get their tier; row literals use 5 cm units.
- `src/net/protocol.test.ts`: the creature rows of the round-trip messages.
- `src/actions/pipeline.test.ts`: `HostCreatures` makes exactly one `creature` damage call.

## Browser specs run in this container

With `MC_CONTAINER_GPU_STALL=1`, alone, after `npm run build`: `e2e/mpEnemies.spec.ts`
(1 passed, 1.0 min); `e2e/mpAnimals.spec.ts`, `mpHunting.spec.ts`, `mpHealth.spec.ts`,
`mpRooms.spec.ts`, `mpHarden.spec.ts` (24 passed, 7.4 min). The console stayed clean
(`e2e/fixtures.ts`). The other mp specs touch no creature code and run in CI.

## Known issues

- A guest whose page has `health=off` is still a target in a room (it never shows the
  overlay, as 9B2 recorded for deaths).

## Hard rule 1

No assets were added; no textures or models changed. The only names are this repo's own
(Snarlstump, heartwood). Nothing from a third-party game.

## Suggestions for the next part

- 9E's guards will meet the creature traffic limit first: the enemies scenario uses 7.55 of
  8 kB/s. Deltas against the last sent position would shorten short rows further.

## For the Pi side

The room protocol changed: compact creature rows (entry and short rows with per-guest
numbers, positions in 5 cm), the hostile states 6–8 in rows, and the cause `creature` in
`died`. Host and guests need the same build, which the build id already ensures. No new
build variables, packages, lazy chunks or signaling requests; no save format, generator or
book change. A rollback loses nothing (creatures are never saved).
