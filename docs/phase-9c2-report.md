# Phase 9 part C2 report – Hunting in rooms

Plan: `docs/phase-9c-plan.md` (part 9C2, section 6.12). Branch `ccr-ee6828e6-qt91ic` (the
session's branch), started from `main` with 9C1 merged.

## What was built

- **`PositionHistory`** (`src/hunting/history.ts`): per pool object of the host's sim the
  positions of the last `HIT_REWIND_MS` (600), recorded after every creature tick;
  `within(id, eye, limit)` accepts the box at the current position or any kept position of
  the creature's current life within `limit + HIT_REWIND_SLACK` (0.5).
- **The host decides hits** (`HostSession.decide`): `ActionContext.creatures` comes from
  `HostCreatures`; the host's own player reads the sim now (as alone), a guest through the
  history. The cooldown runs on the host's clock with the member's vitals; `hit` counts
  towards `rate`. An accepted hit goes to `CreatureSim.applyHit` in `HostSession` (the
  pipeline rule now names the two sessions). The killing hit's actor gets the drops (its
  `record`) and the `hunt` event; the shared book counts it for the room. The `result`
  message carries `lost` when drops did not fit ("Inventory full" on the guest).
- **Rows:** a hit since a guest's last send is told once as state `CREATURE_ROW_HURT` (5),
  a kill as `DYING` (4), and after a hit every guest's changed creatures go out at once.
- **The guest** (`CreatureBuffer`) starts the red tint and the fall when its drawing (300 ms
  late) reaches the row and keeps a killed creature after `gone` until its fall is over;
  `CreatureShell` draws them and picks the host's creatures as drawn, so a guest aims, sees
  the ring and hits. The host's screen picks its sim's creatures in a room too.
- **Test API:** `creatures()` rows carry `drawn` (`{ hurt, fall }` as drawn now); a guest's
  row of a hit says `hurt`.

## Acceptance criteria

| AC    | Where                                                                                   |
| ----- | --------------------------------------------------------------------------------------- |
| AC9.1 | `src/hunting/history.test.ts`, `history.solo.test.ts` (heap bound)                      |
| AC9.2 | `src/net/huntNet.test.ts` (rewind accepted and refused, credit, two kills, own hit)     |
| AC9.3 | `src/net/huntNet.test.ts` (the room's book counts; every member gets the task notice)   |
| AC9.4 | `src/net/huntNet.test.ts` (rows, late tint and fall); `e2e/mpHunting.spec.ts` (screens) |
| AC9.5 | `src/net/huntNet.test.ts`, "the traffic of hunting" (below)                             |
| AC9.6 | `src/net/huntNet.test.ts` (`early` on the host's clock; `rate` still applies)           |
| AC9.7 | every `e2e/mp*.spec.ts` run here (below)                                                |
| AC9.8 | `src/hunting/CLAUDE.md` "Rooms", the pointer in `src/net/CLAUDE.md`, this report        |

## Measured

**Traffic (AC9.5):** the 9A2 setup (32 creatures on a ring of eight camps, three guests and
the host) with every player stepping next to the nearest live creature and hitting it every
400 ms for 30 s: 224 hits, all accepted, 32 kills. Creatures 2.63 kB/s per guest (limit 8),
the host sends 11.79 kB/s in all (limit 20). The hunt is dense at first and quiet once the
camps are empty; the immediate rows after a hit cost little because only changed creatures
are sent.

**Rewind:** in `e2e/mpHunting.spec.ts` (software WebGL, two pages) the guest's hits were
accepted on the first try in every run (3 repeats); no `reach` refusal appeared in the
normal mp specs, so `HIT_REWIND_MS` stays 600.

## Decisions and deviations

- **13 entries per creature,** not 12: the rewind covers ages 0 to 600 ms inclusive at
  50 ms ticks, which is 13 positions (the newest one included).
- **History per pool object,** found through a `Map` from the object to its index built
  once (the pool never makes new objects). An entry counts only from the creature's
  `bornTick`, so a respawned id never matches positions of its earlier life.
- **The hurt row replaces the state for one row.** The row keeps its 7 fields (decoders of
  9A2 accept any state 0–255); the next send says the brain state again. A kill is the
  brain state `DYING`, which 9C1 already had. `CREATURE_ROW_HURT` lives in `brain.ts` next
  to the states, so the screen does not import the lazy protocol chunk.
- **"Sent at once"** is one extra `messageFor` round for every guest right after an
  accepted hit (all changed creatures, not only the hit one); the regular round keeps its
  rate.
- **The guest keeps a dying creature after `gone`** until its drawn fall is over (else it
  would vanish 300 ms early); it is no target meanwhile. A creature that comes back with
  the same id (a respawn) starts a new track.
- **`result.lost`** is new in the protocol (optional, only `true`), so a guest's screen
  shows "Inventory full" as alone.
- **The heap bound of the history** is a solo file: beside other test files the compiler
  is late and the heap grows by boxed doubles (seen once in `npm run check`); alone, after
  warming up, it stays near 0. Skipped under coverage like the timing limits.
- **9C1's AC7.3 check** in `e2e/mpRooms.spec.ts` ("before 9C2 nobody hunts in a room") is
  replaced by `e2e/mpHunting.spec.ts`; its eat check stays.
- **The new spec** is not in `e2e/shards.json`; the last multiplayer shard picks it up
  (`scripts/ci/timings.mjs`), as for 9C1.

## Tests changed on purpose

- `src/actions/pipeline.test.ts`: `applyHit` may be called in `src/net/HostSession.ts` too.
- `src/net/protocol.test.ts`: a `result` with `lost` round-trips; a non-boolean is refused.
- `e2e/mpRooms.spec.ts`: 9C1 AC7.3 lost its "nobody hunts" half (above).
- `src/hunting/hit.test.ts`: a test title (a room before 9C2 → a host without animals).

## Browser specs run in this container

`MC_CONTAINER_GPU_STALL=1`, alone: `e2e/mpHunting.spec.ts` (3 repeats), every
`e2e/mp*.spec.ts`, `e2e/hunting.spec.ts`, `e2e/animals.spec.ts`: 72 passed in one run
(25 min). No reference
screenshot changed or was added.

## Known issues

- None that fail a test.

## Hard rule 1

No image, font, sound or name of another game was added; the tint and the fall reuse
9C1's drawing.

## Suggestions for the next part

- 9D's creature attacks can reuse the history for a guest's view of an attacker, and
  `HostSession.damage` (9B2) for the hit on a player.

## For the Pi side

Nothing new to configure: no build variables, packages, lazy chunks or signaling
requests; no save format, generator or book change. The room protocol changed (creature
rows may say `hurt`, `result` may carry `lost`, guests' `hit` actions are decided), so host
and guests need the same build, which the build id ensures. A rollback loses nothing.
