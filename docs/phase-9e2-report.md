# Phase 9 part E2 report – Guarded shafts in rooms

Plan: `docs/phase-9e-plan.md` (part 9E2, sections 6.14 and 7 "9E2"). Branch
`ccr-f856f68b-8sps7b` (the session's branch), started from `main` with 9E1 merged.

## What was built

- **Delta rows** (step 1, before any Cragkeeper reached a guest): per guest the host keeps
  the last position it sent of each creature. A later row is a **delta row** `[n, dx, dy,
dz, yaw, state]` in `CREATURE_POS_UNIT` steps against it, without `state` (5 fields) or
  `yaw` and `state` (4) when they did not change. Every creature of a guest's set gets an
  **absolute row** `[n + 64, x, y, z, yaw, state]` at least every `CREATURE_ABSOLUTE_MS`
  (2 s), also one that stands still, and whenever a component would pass
  `CREATURE_DELTA_MAX` (± 1024). Entry rows stay absolute. An empty `gone` is left out. The
  guest keeps the last position, yaw and state per number; after a refused message it
  skips the deltas of the numbers that message named until their next absolute row
  (`CreatureBuffer.skipped`). Numbering, refusals and the 2 s timeout are 9D2's.
- **Guards in rooms** (step 2): `HostCreatures` no longer switches guard camps off. A
  strike whose creature is `dazed` in its tick is a dash (`HeldStrike.lunge`); on a guest it
  is held for `STRIKE_GRACE_MS` (150) and misses if a pose arriving in the window has a box
  gap > `CRAG_LUNGE_HIT_GAP` or `|dy|` > `CRAG_STRIKE_DY` to the dazed guard. A slam's
  height in the grace is now the creature's `fight.strikeDy` (1.5 for the Snarlstump as
  before, 2.5 for the Cragkeeper).
- **Early telegraph, dash and daze** (step 3): a creature entering `telegraph`, `lunge`
  or `dazed` is sent at once to the guests that hold it (9D2's urgent rounds). The guest
  draws them from each row's arrival (`src/guards/guestLunge.ts`): the crouch with a glide
  to the planted place within `CREATURE_EARLY_GLIDE_MS`; the dash along the row's facing at
  `CRAG_LUNGE_SPEED`, on the line to the `dazed` row's position once that is known; the
  slump from the drawn end; once its 300 ms late drawing reaches the `dazed` row, the
  samples draw it again. `CreatureShell` passes the weights to the figure; a guest's
  `creatures()` rows carry them in `drawn`.
- **Traffic with guards and the browser spec** (step 4): `src/net/guardsNet.test.ts`
  (AC12.3–AC12.6), `e2e/mpGuards.spec.ts` (AC12.7).

## Acceptance criteria

| AC     | Where                                                                                       |
| ------ | ------------------------------------------------------------------------------------------- |
| AC12.1 | `src/net/creaturesNet.test.ts`, "delta rows" and the message tests; `protocol.test.ts`      |
| AC12.2 | `creaturesNet.test.ts` (9A2 scenario, AC10.2's drawn error), `enemiesNet.test.ts` (traffic) |
| AC12.3 | `src/net/guardsNet.test.ts`, "guards in a room"                                             |
| AC12.4 | `guardsNet.test.ts`, "the early telegraph"; `src/guards/guestLunge.test.ts`                 |
| AC12.5 | `guardsNet.test.ts`, "the defender's grace for the lunge"                                   |
| AC12.6 | `guardsNet.test.ts`, "the traffic with guards"                                              |
| AC12.7 | `e2e/mpGuards.spec.ts`                                                                      |
| AC12.8 | `src/guards/CLAUDE.md` "Rooms", `src/net/CLAUDE.md`, `docs/architecture.md`, this report    |

## Measured (Node, 30 s, `MemoryNetwork`)

| Scenario                                                | Creatures (kB/s) | All (kB/s) | Limits   |
| ------------------------------------------------------- | ---------------- | ---------- | -------- |
| 9A2: four moving players, 32 animals                    | 3.51 (9D2 4.52)  | 15.50      | 4.5 / 17 |
| 9D2: plus 16 Snarlstumps fighting (16 animals)          | 5.69 (9D2 7.55)  | 16.71      | 6.0 / 20 |
| 9E2: 16 animals, 12 Snarlstumps, 4 Cragkeepers fighting | 5.78             | 16.99      | 8.0 / 20 |

9A2's drawn-position check (AC10.2): worst 0.493 block (bound 0.5), unchanged by delta rows
(positions are exact integers either way). The early telegraph with 100 ms each way: drawn
790 ms before a tier-1 dash starts (AC12.4, at least 650); the largest drawn step of the
guard during a lunge is 0.21 block per 10 ms frame. In the AC12.6 scenario: 12 lunges, 3.0
guards fighting on average, 52 strikes dealt.

**How the target was met** (the plan's fallbacks, each measured on the enemies scenario):

| Variant                                                      | Creatures (kB/s) |
| ------------------------------------------------------------ | ---------------- |
| 9D2 compact rows                                             | 7.55             |
| Delta rows, yaw always                                       | 6.67             |
| Delta rows, yaw only when changed                            | 6.39             |
| Delta rows, yaw and state only when changed, no empty `gone` | 5.69             |

A row count of the enemies run showed why: 85 % of delta rows keep their state, about half
keep their yaw, and the message frame (`{"t":"creatures","tick":…,"c":…,"gone":[]}`, about
43 bytes) goes 32 times a second (15 regular rounds and about 17 urgent ones).

## Decisions and deviations

- **The absolute row's marker is its number plus `CREATURE_NUMBERS`** (64–127), not an
  `'a'` field: the plan left the marker to the implementer, and this costs no byte. Delta
  and absolute rows both have 6 fields; the number tells them apart.
- **Yaw and state only when they changed** (5- and 4-field delta rows) and **no empty
  `gone`**: the plan's fallback "yaw only when changed" alone gave 6.39 kB/s, above the 6.0
  target; leaving out an unchanged state and an empty `gone` is the same idea one step
  further and met it (table above). `CreaturesMessage.gone` is optional; the decoder
  refuses an empty one.
- **Absolute rows go for still creatures too**, as AC12.1 asks; they are about 18 % of the
  enemies scenario's creature bytes. A longer interval was not needed.
- **A row whose number's position is unknown** (after a refusal) is skipped whole, its
  state included; the next absolute row brings it back.
- **A dash is told from a slam by the creature's state** in the tick of the strike
  (`dazed`), so the `Strike` record and `StrikeList` stay as they were.
- **A slam's height in the grace** is now `fight.strikeDy` (the Cragkeeper's 2.5) instead of
  9D2's fixed `SNARL_STRIKE_DY`; the Snarlstump's value is the same.
- **The guest's dash before its end is known** runs at most `CRAG_LUNGE_MAX` (the guest
  does not know the aim); a dash a wall stopped early can therefore be drawn too far until
  the `dazed` row arrives, then it moves back along the line. The plan accepts a jump of at
  most one block at the dash's end; in the open the largest drawn step was 0.21.
- **A telegraph a guest never saw** (the guard was new to it, shown 300 ms late) is not
  drawn; a `lunge` or `dazed` row without the earlier one starts the drawing where the row
  puts the guard. The tests and the spec let the guest draw the guard before the fight.
- **Steps 1–3 are one commit**: they were written together and an attempt to split the
  shared files afterwards was dropped. Each step's tests are named in the commit message.
- **The 9E1 room switch** (`CreatureSim.setGuards`) stays, tested by `guard.test.ts`;
  nothing in the game turns it off any more (as 9D2 kept `setHostile`).

## Tests changed on purpose

- `src/net/creaturesNet.test.ts`: the 9D2 message test became AC12.1's (entry, delta and
  absolute rows, the refusals); new "delta rows" tests; the 9A2 traffic limit is now
  AC12.2's 4.5 kB/s.
- `src/net/enemiesNet.test.ts`: the guest drawing test's row literals are absolute rows;
  the traffic test asserts AC12.2's 6.0 kB/s.
- `src/net/protocol.test.ts`: the round-trip messages carry delta and absolute rows and a
  message without `gone`.

## Browser specs run in this container

With `MC_CONTAINER_GPU_STALL=1`, alone, after `npm run build`: `e2e/mpGuards.spec.ts`
(three repeats) and `e2e/mpEnemies.spec.ts`, `mpAnimals.spec.ts`, `mpHunting.spec.ts`,
`mpHealth.spec.ts`, `mpRooms.spec.ts`, `mpHarden.spec.ts`: 3 passed (44 s) and 25 passed
(7.4 min). The console stayed clean (`e2e/fixtures.ts`). No reference screenshot changed
or was added.

## Known issues

- None found. The dash drawn past a wall until its `dazed` row arrives is described above.

## Hard rule 1

Checked: no third-party assets, textures or names added; this part adds no picture, icon or
text a player sees beyond what 9E1 drew.

## For the Pi side

- The room protocol changes (delta and absolute creature rows, rows without yaw or state,
  `gone` left out when empty, the states 9–11 reach guests). Host and guests need the same
  build; the build id ensures it. Nothing is saved differently: a rollback of the main build
  loses nothing.
- No new build variables, packages, lazy chunks or signaling requests.

## Suggestions for the next phase

- Urgent rounds are now about half of the creature messages in a fight; folding an urgent
  round into a regular round due within the same host step would save their frames.
- Absolute rows of still creatures could be skipped if a guest told the host about a
  refused message; refusals have never been seen outside tests.
