# Phase 9 part A1 report – Creatures in single-player

Plan: `docs/phase-9a-plan.md` (part 9A1). Branch `claude/happy-hamilton-r4zqml` (the
session's branch), started from `main` with the plan merged (pull request #50).

## What was built

- **`src/creatures/`** (6.1), a new pure directory in the ESLint purity rule, the coverage
  scope and the root pure list, with its own `CLAUDE.md`.
- **Species** (6.2, `species.ts`): `SPECIES` with ids 1 Tufthop and 2 Bramblebuck (values of
  the plan's table), `SpawnCondition` (`always`), `conditionHolds`, `ringOf`,
  `checkSpeciesTable`.
- **Camps** (6.3, `camps.ts`): `CampPlanner` (grid, habitats from `TerrainSource`, the spawn
  camp, a bounded cell cache, `natural = false` for test-camp-only sims), `campPlanner`,
  `campsIn`, ids; `checksum.ts` (`campChecksum`, `creatureChecksum`);
  `CAMP_CHECKSUMS_1337` in `camps.test.ts`; `scripts/campStats.ts`.
- **Physics** (6.4, `creaturePhysics.ts`): `stepCreature`, `canEnter`, standing cells,
  `creatureWorldOf` with its own chunk cache (`World.chunkEpoch`, new).
- **Behaviour** (6.5, `brain.ts`) and **the sim** (6.6, `CreatureSim.ts`): idle, wander,
  flee, return; sleep and wake with hysteresis, the cap, respawn timers, placed blocks,
  water, the stuck rule.
- **The figure** (6.7): `creatureModel.ts`, `creatureMotion.ts`,
  `render/textures/creatureTexture.ts` (pure, pinned checksum), `render/Creatures.ts` (one
  `InstancedMesh` per species, the chunk light rule in the vertex shader),
  `ui/creatureSheet.ts`.
- **The shell** (6.8, 6.9): `game/CreatureShell.ts` in `Game` (tick every third step after
  the player, interpolation, no sim in rooms), the F3 row, `animals=`, the test API.
- **Bench** (6.10): scenario `animals` version 1, suite version 6, `BenchHost.fillCreatures`
  and `clearCreatures`, `__mc.benchCreatures()`, `scripts/benchRun.mjs` prints it.
- **Safe zone** (AC8): `BotRun.maxSpawnDistance` (and `maxTripSpawnDistance`),
  `formatSafeZone` and `safeRadiusFor` in `src/bot/report.ts`, the section in
  `scripts/progressRun.ts`, `SAFE_RADIUS` = 176.
- **Specs**: `e2e/animals.spec.ts`, one test in `e2e/mpRooms.spec.ts`; references
  `creature-sheet` and `animals-meadow`.

## Acceptance criteria

| AC    | Where                                                                                   |
| ----- | --------------------------------------------------------------------------------------- |
| AC1.1 | `src/creatures/species.test.ts`                                                         |
| AC1.2 | `species.test.ts` (conditions, rings)                                                   |
| AC1.3 | `species.test.ts` (table check), `camps.test.ts` (40 worlds, hostile test species)      |
| AC2.1 | `camps.test.ts` (windows, order, cache, checksums 1–4)                                  |
| AC2.2 | `camps.test.ts`, `scripts/campStats.ts` (below)                                         |
| AC2.3 | `camps.test.ts` (centres on grass, solid below), `CreatureSim.test.ts` (standing cells) |
| AC2.4 | `campSpeed.solo.test.ts`                                                                |
| AC3.1 | `soakA.slow.test.ts`, `soakB.slow.test.ts` (`src/testing/creatureSoak.ts`)              |
| AC3.2 | `CreatureSim.test.ts` (200 cases; no flee without a player in range)                    |
| AC3.3 | `CreatureSim.test.ts` (fall, lift, despawn, water), `creaturePhysics.test.ts`           |
| AC3.4 | code review (below)                                                                     |
| AC4.1 | `CreatureSim.test.ts` (radii, band of 56 ± 7, unloaded chunk)                           |
| AC4.2 | `CreatureSim.test.ts` (20 camps)                                                        |
| AC4.3 | `CreatureSim.test.ts`, `e2e/animals.spec.ts`                                            |
| AC4.4 | by construction (below)                                                                 |
| AC4.5 | `CreatureSim.test.ts` (10 000 steps)                                                    |
| AC4.6 | `simSpeed.solo.test.ts`                                                                 |
| AC5.1 | `src/render/textures/creatureTexture.test.ts`                                           |
| AC5.2 | reference `creature-sheet`, looked at (below)                                           |
| AC5.3 | `e2e/animals.spec.ts` (reference `animals-meadow`, midnight ratio)                      |
| AC5.4 | `e2e/animals.spec.ts` (draw calls)                                                      |
| AC5.5 | `e2e/animals.spec.ts`, `DebugOverlay.test.ts`                                           |
| AC6.1 | `src/game/urlParams.test.ts`                                                            |
| AC6.2 | unchanged references; specs run below; tests changed on purpose below                   |
| AC6.3 | `e2e/animals.spec.ts`                                                                   |
| AC6.4 | `e2e/mpRooms.spec.ts` ("Phase 9A1 AC6.4")                                               |
| AC7.1 | `scenarios.test.ts`, `BenchRunner.test.ts`, `e2e/bench.spec.ts`, `scripts/benchRun.mjs` |
| AC8.1 | `src/bot/report.test.ts`, `scripts/progressRun.ts`                                      |
| AC8.2 | `bot.slow.test.ts`, `SAFE_RADIUS` in `src/game/config.ts`                               |
| AC9.1 | `src/creatures/CLAUDE.md`, root status row and pure list, `npm run docs:budget`         |

## Measured numbers (Node and Chromium in this container; never device evidence)

- **Camps (AC2.2):** the spawn camp in 40 of 40 worlds, 12–24 blocks from the spawn
  (seed 1337 generator 1: 24, all others 12–16). A Bramblebuck camp within 160 in **31 of
  40** worlds (limit 30). Camps within 160: 3–10 per world. Generators 3 and 4 give the
  same camps as 2 near the spawn.
- **Camp lookups (AC2.4):** 64 × 64 blocks warm 0.0004 ms, cold median 0.08 ms (best
  0.003, worst 0.4; the camp cache empty, the terrain's caches warm as in a game).
- **Soak (AC3.1):** 40 worlds × 10 minutes, every camp within 128 of the spawn awake the
  whole time (a still observer 30 from each, two walkers circling the spawn at 40 and 100):
  2–7 camps per world, about 8.3 million creature ticks, **0 rule violations, 0 stuck**
  (limit 2 %), about 25 s per half (two files, run side by side).
- **Fleeing (AC3.2):** 200 of 200 reach the calm radius within 4 s (limit 190), on flat
  ground.
- **Sim (AC4.6):** 32 creatures median 0.07 ms per tick (limit 0.15), every camp asleep
  0.0004–0.0005 ms (limit 0.01).
- **Draw calls (AC5.4):** with 32 creatures 2 more than without; without, equal to a page
  with `animals=off`.
- **Light (AC5.3):** midnight ÷ noon (gamma-encoded mean luminance, `meanLuminance`'s
  measure) of the creatures' pixels 0.091, of the open ground in the same view 0.077: the
  creatures' ratio is 1.18 × the ground's (limit ± 20 %).
- **Safe zone (AC8.1):** `maxSpawnDistance` over the 12 worlds of `progressRun.ts`
  (generator 4): median **53.4**, maximum **140.4**; loot trips (left out) median 28.1,
  maximum 154.0. `SAFE_RADIUS` = ceil((140.4 + 32) / 16) · 16 = **176**. The test world of
  `bot.slow.test.ts` (seed 1337, generator 2, balanced, few) stays ≤ 160.
- **Bench (AC7.1):** the quick suite headless: 19 scenarios, 32 creatures in both windows
  of `animals`, 0 in every other scenario. The full suite (`node scripts/benchRun.mjs 1`):
  all 19 scenarios in 507 s, the same counts (32 in `animals` at 5 and 8, 0 elsewhere).
  Software WebGL, so the times are only a record.

## References

- `creature-sheet`: both species from the front, the left, the back and the right. The
  Tufthop is a low round cream body with a small head forward, two tall ears with dark
  tufts and pink insides, a pale tail puff; the Bramblebuck a slender bark-brown body high
  on four dark legs, a moss-green back, an upright neck, a long head and two twig antlers
  with side twigs and leaf tips. Two clearly different silhouettes (one squat and low, one
  tall and long-legged), drawn from this game's own box layout and palette; they copy no
  animal of a known block game (hard rule 1).
- `animals-meadow`: the spawn camp of seed 1337, generator 4, balanced, at noon, from 7
  blocks south: five Tufthops on the grass by the sea, lit like the ground.
- No other reference changed (AC6.2).

## Browser specs run in this container

`MC_CONTAINER_GPU_STALL=1`, alone: `e2e/animals.spec.ts` (4), `e2e/bench.spec.ts` (13),
`e2e/smoke.spec.ts`, `e2e/night.spec.ts`, `e2e/world.spec.ts`, `e2e/player.spec.ts`,
`e2e/sky.spec.ts`, `e2e/mpRooms.spec.ts` (the new test). The full suite is CI's.

## Decisions and deviations

- **Struct of arrays → a pool of objects.** Creature state lives in `CREATURE_CAP`
  preallocated `Creature` objects (`CreatureSim.creatures`, the active ones first, swapped
  on removal), not typed arrays. It has the property the plan wants (no allocation per
  tick) and keeps the brain readable.
- **AC3.4 by code review.** A heap test was tried (`node:v8` `--expose-gc` through
  `setFlagsFromString`, heap deltas per 1 000 ticks): in this container even a single
  double field write showed between 0.4 kB and 1.3 MB from run to run, so it cannot prove
  anything and was dropped. It did find two real allocations, now fixed: `World.getChunk`
  builds a string key on a miss (the creature view caches chunks until `chunkEpoch`
  changes) and `Math.hypot` allocates (hot paths use `planar` / `Math.sqrt`). Review of
  `stepCreature`, `canEnter`, `think`, `steer` and `CreatureSim.step`: no `new`, array or
  object literals, closures, strings or spreads; the brain's nearest-player result goes
  through a module object; `Math.max` with three arguments was replaced. What allocates:
  the camp lookup (a `Set` and a sort, only when a player crosses a chunk border), waking a
  camp (an in-place sort with a module comparator), `remove` (two map entries), and the
  test API's `camps()` and `creatureChecksum`.
- **`World.chunkEpoch`** (new, `src/world/World.ts`): counts generate, add and remove, so a
  reader may cache chunk lookups. Nothing else in `World` changed.
- **Habitat water test:** "no cell under water within 3" reads the ground heights of the 7
  × 7 columns once (every generator's `isUnderWater` is a height below the sea) and reuses
  them for the 5 × 5 height spread: the cold lookup went from 3.6 ms to 0.08 ms median.
- **`forestEdge`:** "a trunk within 4–8 and none within 2" is read as Chebyshev distance 3–8
  (a trunk at 3 or 4 counts, none at 0–2). A candidate can fit both habitats (no trunk
  within 4, one at 5–8); the weighted pick (1 : 1) decides. 31 of 40 worlds have a
  Bramblebuck within 160, so no fallback was needed.
- **The spawn camp** is skipped by a planner with `natural = false` (unit tests and the
  bench), not by a flag on the sim.
- **Flee distance** to players is 3D (a player flying above a camp scares it like one who
  walks next to it, which the plan asks for); camp wake and sleep distances are horizontal.
- **Flee start (AC3.2)** is measured on flat ground; "blocked corners excepted" needed no
  exception there.
- **Hysteresis (AC4.1)** "walking back and forth over 56 blocks" is read as a player
  walking back and forth around 56 blocks from the centre (56 ± 7, inside the band between
  48 and 64): the camp does not toggle more than once. A walk across both radii toggles it
  twice per round by design.
- **Water and placed blocks:** a creature in water moves to the dry cell at once (a snap,
  no swimming animation); a creature in a placed block likewise. Both reset the gait.
- **Wake timing:** camps wake at the think rate (every 5 ticks) and at once after a camp
  lookup, so a new sim (a reload) fills its camps on its first tick.
- **Creature ticks in the loop:** `CreatureShell.step` counts fixed steps from the
  world's load; a tick runs on every third step after the player physics. The gait advances
  by simulation time between draws, so test pages draw the same picture every time.
- **Test API additions** beyond the plan: `benchCreatures()` (AC7.1 needs the counts per
  window; a field in `getState().bench` would have broken older `toEqual` checks).
- **Bench `animals`:** the walk with the turning view (as `radar`) keeps the player within
  about 3 blocks of the start, so "test camps along the walk route" are eight camps of four
  on a ring of 10 around the start (Tufthop and Bramblebuck in turn). Its sim has no
  derived camps: the spawn camp of the bench world (24 from its start) would otherwise
  take 5 of the 32. It is placed before `caves`, which must stay last; the order of the
  older scenarios is unchanged.
- **Constants** added to `config.ts` beyond the plan's list: `CREATURE_HOP_SPEED` (9, a hop
  clears one block at the 20 Hz tick), `CREATURE_LEASH_SLACK` (6), `CREATURE_STUCK_MS`
  (60 000), the gait constants (`CREATURE_HOP_STRIDE` 1.1, `CREATURE_WALK_STRIDE` 1.2,
  `CREATURE_SNAP_DISTANCE` 4, `CREATURE_GAIT_SMOOTH_MS` 150, `CREATURE_STAND_SPEED` 0.3),
  `ANIMALS_MAX` (64), `BENCH_CREATURES`, `BENCH_ANIMAL_RING` (10),
  `BENCH_ANIMALS_PER_CAMP` (4). Feel values (no device test, section 9): the species table
  of the plan unchanged, these gait values, idle 2–6 s, wander give-up 8 s, wander share
  0.6, body turn 6 rad/s.
- **`SAFE_RADIUS`** had to be set before the bot measured it (step 1 needs `ringOf`); it
  started at 96 and became 176 in step 8, which moved the camp rings and so the camp
  checksums (re-pinned in the same commit). Nothing is merged with the old values.

## Tests changed on purpose

- `src/game/urlParams.test.ts`: the two `toEqual` objects gain `animals` (AC6.1).
- `src/util/repoHygiene.test.ts`: 62 → 64 reference screenshots.
- `src/bench/scenarios.test.ts`, `BenchRunner.test.ts`, `e2e/bench.spec.ts`: the new
  scenario (19 entries instead of 17, suite version 6), as `radar` and `caves` did.
- `src/bot/report.test.ts`: the run fixture gains the two new `BotRun` fields.
- `e2e/game.ts`: `OpenOptions.animals`.

## Known issues

- The Bramblebuck share is close to its limit (31 of 40 for 30). A later change of tree
  generation (a new generator) should look at `scripts/campStats.ts` first.
- The creatures' night ratio is 1.18 × the ground's, inside the limit of 1.2 but near it:
  the shaded side faces of a small box lose less than lit ground in the gamma measure.
- A creature fleeing towards the edge of the loaded area stops there (unloaded chunks are
  solid); a camp near the edge of the render distance sleeps when its leash area unloads.

## For the Pi side

Nothing new: no build variables, packages, signaling requests, protocol, save format or
generator change. Rooms show no creatures until 9A2; a rollback loses nothing (creatures
are never saved).

## Device tests

None added (testing principle). Phone performance rests on the cap (32), two draw calls,
the 20 Hz tick, sleeping camps and the bench scenario `animals`.

## Suggestions for 9A2

- The host's sim can be the `CreatureSim` as it is: pass every member's last pose as
  `players` and a `CreatureWorld` over `FarReader` (it needs `isLoaded` that answers from
  the host's chunks or the guest's render distance).
- `Creature.snapped` and `bornTick` mark poses that must not be interpolated; the guest's
  buffer will need the same.
- `CreatureShell.sync` is the one place that decides whether a sim exists: 9A2 replaces its
  `inRoom` rule.
