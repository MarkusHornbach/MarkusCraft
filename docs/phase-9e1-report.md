# Phase 9 part E1 report – Guarded shafts in single-player

Plan: `docs/phase-9e-plan.md`. Status: in progress.

## Decisions and deviations

- **A guard camp's `x`, `z` is the guard's home cell** (x − 2, z + 2 from the shaft's
  centre), and `Camp.guard` (`GuardSite`: the shaft's centre and the chamber's floor) names
  the chamber. Wake and sleep stay planar around the home.
- **`guardCampChecksum` lives in `src/creatures/checksum.ts`** next to the other camp
  checksums (the plan named `guardCamps.ts`); `GUARD_CHECKSUMS_1337` is pinned in
  `src/guards/guardCamps.test.ts`.
- **The fight values travel with the creature** (`Creature.fight`, a `TierStats` from
  `fightStats(species, tier)`); `TierStats` gained `strikeDy` and `lunge` (null for the
  Snarlstump). Its pinned values are unchanged.
- **Walking around the pillar.** The guard's home and the stair's landing lie in
  diagonally opposite corners of the chamber, with the log column between them: a straight
  chase stuck on the column for good. A guard inside its footprint steers to the next
  corner of the band around the well when it and its goal lie more than 45° apart around
  the centre (`detourAround`, no allocation). For the same reason **the landing cell itself
  is out of the guard's sight from its home**; one step into the chamber is seen (AC2.1's
  test stands there).
- **The stuck clock of a guard** keeps running through a wind-up's rest and a daze
  (`startChase(…, resume)`), a guard never winds up against a target out of its strike
  height, and a hit from the same target during a chase does not restart the clock: a
  target on a step out of reach ends the chase after `HOSTILE_STUCK_MS` whatever it does
  (AC2.5). The Snarlstump's rules are unchanged.
- **`CRAG_WALK_SPEED` (1.0)** is a new constant: the species table needs a wander speed.
