# src/guards/ — guarded shafts, the Cragkeeper (Phase 9 part E)

Pure core (root `CLAUDE.md`, "Architecture invariants"): no `three`, `peerjs` or DOM, no
`Math.random` / `Date.now`; tested in Node, in the coverage scope. Plan:
`docs/phase-9e-plan.md`; decisions: `docs/phase-9e1-report.md`. The feel values are the
constants under "Guarded shafts" in `src/game/config.ts` (named in the report).

## Files

- `guardCamps.ts`: `GuardGrid` (camps, `campAt`, `shaftOf`), ids, `hasGuards`,
  `nearestGuardCamp`; `chamber.ts`: `GuardSite`, `guardHome`, `inChamber`, `inFootprint`,
  `detourAround`, `stairCellAt`, `chamberEdits`; `stats.ts`: `CRAG_STATS`, `fightStats`;
  `lunge.ts`: `lungeWanted`, `startTelegraph`, `stepLunge`; `lungePose.ts`: the drawn
  telegraph, dash and dazed weights; `guestLunge.ts`: a guest's drawing of the lunge (9E2)
- Tests: `guardCamps.test.ts` (AC1.2, AC1.3), `guard.test.ts` (AC2.1–AC2.6, AC10.3),
  `chamber.test.ts`, `lungePose.test.ts`, `guestLunge.test.ts`, `guards.slow.test.ts`
  (confinement AC2.4, the soak); helpers `src/testing/guardWorlds.ts`; rooms:
  `src/net/guardsNet.test.ts` (AC12.3–AC12.6), `e2e/mpGuards.spec.ts`
- Elsewhere: `src/enemies/hostile.ts` (aggro, chase, slam, give-up with the Cragkeeper's
  stats), `src/creatures/CreatureSim.ts` (`GUARD_CAP`, the lunge's tick),
  `src/bot/guardFight.ts`, `e2e/guards.spec.ts`

## Guard camps

One per **grid shaft** of a generator-4 world (never the spawn shaft) whose centre lies in
ring ≥ 1: species 4 (Cragkeeper), count 1, tier `tierOf(ring)`. `Camp.guard` is the
`GuardSite` (`shaftX`, `shaftZ`: the shaft's centre; `floorY`: the chamber's floor); the
camp's `x`, `z` is the guard's **home** (x − 2, z + 2, next to the chest). Ids
`2⁴⁴ + (gx + 2²⁰) · 2²¹ + (gz + 2²⁰)` from the shaft's grid cell (between the hostile grid
and the test camps). `CampPlanner.campsIn` lists animal, hostile, then guard camps;
`CAMP_CHECKSUMS_1337` and `HOSTILE_CHECKSUMS_1337` never change, `GUARD_CHECKSUMS_1337`
pins seed 1337's guard camps within 480 (three presets). Generators 1–3 have none.
`scripts/campStats.ts --guards` prints the nearest per tier for the bot worlds.

**The chamber** is the 7 × 7 box around the shaft's column, `CHAMBER_HEIGHT` (3) high from
the floor; it is the camp's area (standing cells are searched there, never above). A guard
camp wakes and sleeps like any camp and counts towards `CREATURE_CAP`, `HOSTILE_CAP` and
`GUARD_CAP` (4); one that would pass a cap waits. **Confinement** is by size: the box
`CRAG_WIDTH` × `CRAG_HEIGHT` (1.3 × 2.4) fits no standing cell of the stair (AC2.4 over
every guarded shaft within 480 of the 12 bot worlds). The guard steers round the log
column (`detourAround`: to the next corner of the band when it and its goal lie more than
45° apart round the centre). Guard camps wake in rooms too (below, "Rooms").

## The Cragkeeper

Species 4, hostile, habitat `'chamber'` (only guard camps hold it), rings ≥ 1, group 1,
leash `CRAG_LEASH`, respawn 10 minutes, never knocked back. Health 170 / 200 (Balance 1a).
9D's aggro, chase, slam and recover run with its stats (`fightStats(species, tier)`, a
`TierStats` on `Creature.fight`): aggro radius 8 with sight, slam 5 / 5 after a planted
900 / 1000 ms wind-up, strike height `CRAG_STRIKE_DY` (2.5).

**The lunge** (states `telegraph` 9, `lunge` 10, `dazed` 11): from `chase`, when the
target's box gap is within [2.5, 5.5], `|dy|` ≤ 2.5, in sight and 4 s since the last
telegraph started. The telegraph (900 / 800 ms) is planted, facing the target; its aim (the
target's feet then) and the dash's line and length (to the aim + 1.0, at most 6.5) are
locked at its start. The dash runs at 14 b/s through `stepCreature` (walls, the column, the
stair foot and the chest stop it). At its end it strikes (7 / 8) if the gap ≤ 1.0, `|dy|` ≤
2.5 and it is still a target; then `dazed` (900 / 700 ms, still), then `chase`. A kill in
the telegraph means no dash. A side-step started 300 ms into the telegraph is never hit.

**Give up** (to `return`, health full at once): 9D's reasons; time out of strike height
counts as no progress, so a target on a step out of reach ends the chase after
`HOSTILE_STUCK_MS` (5 s); at once when the target's feet are more than `GUARD_LOSE_DY` (8)
above the floor. A wind-up's rest and a daze do not restart the stuck clock.

**The figure:** brick slabs, a head with a seam, long arms (`creatureModel.ts`); tier 1
grey-green with an amber seam, tier 2 dark with a red seam (`creatureTexture.ts`); poses
crouch (telegraph), low and forward (dash), slumped (dazed). One draw call for both tiers.

## Drops, items, chapter 8

A kill drops salve moss (1 / 2 by tier) and counts `hunt` species 4. Items 274 stone sword
(damage 6), 275 iron sword (8), 276 salve moss (heals 12, stack 16); recipes 26 and 27
(`src/items/CLAUDE.md`). Chapter 8 "Guarded shafts": task 29 "Make an iron sword", task
30 "Defeat a Cragkeeper"; in a world without guard camps task 30 reads "Needs a world with
loot chests" and never counts (`src/progress/CLAUDE.md`).

## The radar

Generator 4 only: the place kind `camp` (Snarlstump camps from `CampPlanner.hostile`, never
guard camps) and the `guarded` flag of a chest in a guarded shaft (red frame, "Guarded
chest"): `src/radar/CLAUDE.md`.

## The bot (`src/bot/guardFight.ts`)

Chapters 1–7 never aggro a guard nor stand in a guarded footprint below the collar
(`BotRun.enemies`, the slow tests); loot trips skip guarded chests. Task 30: the nearest
guard camp within `GUARD_TRIP_RADIUS` (480) reachable over land, down the stair to floor +
3, eat to full, down; the best weapon (iron sword first); slams stepped back from and
lunges side-stepped (away from the drawn facing, to the side with more free cells) after
`BOT_REACTION_MS`; salve moss, else cooked meat, below 14; with none, out of reach on the
step at floor + 6 until healed. 120 s of bot time gives up a fight; 3 give-ups in a row
fail the run. `report.ts` shows lunges taken and dodged and the tiers defeated.

## Lab, dev tools, bench, tests

- Anchor `guardedChamber` (the stair step `GUARD_ANCHOR_ABOVE` (6) above the floor of the
  guard camp nearest the spawn), scenario `cragkeeper` (seed 1337, tier 1, chapter 8 open):
  `src/scenarios/CLAUDE.md`. Dev tools: "Cragkeeper camp" (a tier-1 guard test camp whose
  chamber is the 7 × 7 × 3 box at the player's feet cell, `guardTestSite`) and the jump
  "Guarded chamber" (`guardedJump`, within `DEV_CAMP_NEAR`).
- Bench scenario `guards`: `src/bench/CLAUDE.md`. Test API `spawnGuardCamp`,
  `benchGuards`, the rows' `aim` and `drawn` weights: `docs/testing.md`.

## Rooms (Phase 9 part E2)

Decisions: `docs/phase-9e2-report.md`. Creature rows are deltas since 9E2
(`docs/architecture.md`, "Network overlay and traffic"). Guard camps wake in rooms; every
member is a target as in 9D2 (`src/enemies/CLAUDE.md`, "Rooms"); `setGuards` stays for
tests. **Strikes:** a strike whose creature is `dazed` in its tick is a dash
(`HeldStrike.lunge`). On a guest it is held for `STRIKE_GRACE_MS` (150) like a slam and
misses if a pose arriving in the window has a box gap > `CRAG_LUNGE_HIT_GAP` or `|dy|` >
`CRAG_STRIKE_DY` to the dazed guard; a slam's height is the creature's `fight.strikeDy`.
The host's own player is struck at once. **Early rows:** entering `telegraph`, `lunge` or
`dazed` is sent at once (9D2's urgent rounds). The guest (`guestLunge.ts`) draws from each
row's arrival: the crouch, gliding to the planted place within `CREATURE_EARLY_GLIDE_MS`;
the dash along the facing at `CRAG_LUNGE_SPEED` (at most `CRAG_LUNGE_MAX`), on the line to
the `dazed` row's position once known; the slump from the drawn end; its late drawing takes
over at the `dazed` row. Salve moss is the existing `eat`. Measured: telegraph drawn 790 ms
before a tier-1 dash (100 ms each way, AC12.4); with 4 guards creatures 5.78 kB/s, all
16.99 (AC12.6).
