# Phase 9 part E1 report – Guarded shafts in single-player

Plan: `docs/phase-9e-plan.md` (part 9E1). Status: done; one pull request into `main`.

## What was built

- **Guard camps** (`src/guards/`, a new pure directory): one Cragkeeper per grid shaft of a
  generator-4 world in ring ≥ 1, in the 7 × 7 × 3 chamber at the shaft's foot, tier by ring.
  Confined by its size, steered round the log column, capped by `GUARD_CAP` (4).
- **The Cragkeeper** (species 4): 9D's hostile brain with its own stats, never knocked
  back, and the **lunge**: a planted telegraph with a locked aim, a dash along the locked
  line, a strike at its end, a daze. It gives up on a target out of its strike height or 8
  above the floor and is whole again. Its figure (brick slabs, two tiers, a seam that
  glows in the telegraph) with telegraph, dash and dazed poses, one draw call per species.
- **Items and recipes:** stone sword (274, damage 6, recipe 26), iron sword (275, damage
  8, recipe 27 after task 28), salve moss (276, heals 12, a Cragkeeper's drop). **Item
  facts** in the hotbar label and a new info line under the slots of the inventory and the
  chest screen (`itemFacts.ts`).
- **Chapter 8 "Guarded shafts"**: tasks 29 (iron sword) and 30 (a Cragkeeper); "Needs a
  world with loot chests" in older worlds.
- **The radar:** the place kind `camp` (Snarlstump camps) and guarded chests (a red
  frame, "Guarded chest" in the legend), generator 4 only.
- **The bot:** no guard aggro before chapter 8, loot trips skip guarded chests, the guard
  fight of task 30 (`guardFight.ts`), the report's lunges and tiers.
- **Lab and bench:** anchor `guardedChamber`, scenario `cragkeeper`, the dev tools'
  "Cragkeeper camp" and "Guarded chamber", the bench scenario `guards` (suite 8).
- **Specs:** `e2e/guards.spec.ts`, `e2e/itemInfo.spec.ts`; additions to `lab`, `devPanel`,
  `bench`, `radarPlaces`, `touchLayout` and the specs that count the book and recipes.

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
- **Item facts are derived from the tables.** A pickaxe's "Mines …" names the gated
  blocks of the highest tier it reaches (`gatedBlocks()` in `hardness.ts`), so a new gated
  block needs no text. A tool's damage is `HIT_DAMAGE_TOOL` from the config.
- **The info line's sources** (`src/ui/InfoLine.ts`): slots carry `data-item-id`; the
  mouse pointer (`pointerover` / `pointerout`, mouse only) wins over the controller's
  focus (`FocusManager` now dispatches a bubbling `padfocus` event on the focused element)
  and that over the last pressed slot (`pointerdown`, any pointer). It is reset when the
  screen closes. On touch and in narrow windows the hotbar label lies above the hearts
  (`bottom` 102 / 98 px), so a long line never covers them.
- **The Cragkeeper's atlas rows.** The atlas grew to 64 × 256: the Cragkeeper's tier 1 in
  rows 128–191 and tier 2 in rows 192–255 (`tierAtlasRows(species)`); rows 0–127 keep
  9D1's checksum, which a test pins. The sheet view (`creatureView`, 32 texels high) cuts
  the top of the 35-texel figure; the sheet shows animals only, so it was left as it is.
- **The lunge's pose** is a second instance attribute `aLunge` (telegraph, dash, dazed
  from `src/guards/lungePose.ts`), so 9D's `poseOf` and its tests stay as they were. The
  seam is told apart in the fragment shader by its colour (much more red than blue) and
  brightened in the telegraph, dimmed while dazed; it lights nothing.
- **Older worlds:** `unavailableText(task, gen)` in `src/progress/view.ts`; `bookView`,
  `trackerCount` and `trackerText` take the world's generator. Task 30 needs no rule to
  "never count": no Cragkeeper exists there.
- **The bot restarts a break a strike ended** (`breakBlock`): with chapter 8 the bot crafts
  near Snarlstump camps after its fights, and a strike during the break time cleared
  `breaking` (as on screen). A world without guard camps ends the bot's run at task 30
  (`BotRun.stoppedAt`).
- **The bot leaves a Snarlstump camp after a won fight** (`fight.ts`, over land with
  `landWay`, beyond the chase leash; it stays if there is no such way). With chapter 8 the
  bot crafts the iron sword right after its heartwood fights, and the camp's other
  Snarlstumps struck it down to 5 health (below `BOT_MIN_HEALTH`) on seed 42 hilly. A walk
  that digs (`goTo`) was too slow with two of them chasing and ended in a death. Chapter 7's
  times grew a little through these walks.
- **Lunges in the bot's fights are rare.** The bot walks straight in and strikes, so the
  guard is mostly in slam range; over the 12 worlds no lunge struck or missed it. The
  side-step is in `guardFight.ts` all the same; dodging is proven by the brain's tests
  (AC2.3).
- **A creature's strike on the bot** is booked as a slam in `struck`, and lunge strikes are
  moved from slams to lunges when the sim's stats are read.
- **The chest screen on a 360 px phone** (AC5.3 of 8B3a): the info line made it 20 px too
  tall. Below 480 px of height the panel's gap is 2 px, its padding 4 px, the info line
  14 px high, and the header buttons on touch are 36 px (the test's floor) instead of 40.
  Slots stay at 38 px; it fits exactly.
- **Radar camps and guarded chests come from `PlaceIndex`** (generator 4): a region lists
  the generator's places, then the Snarlstump camps whose centre lies in it
  (`CampPlanner.hostile`); a camp's cell is one above the surface of its centre (where its
  creatures stand), so its hint is a height difference like the others. A chest is
  `guarded` where `GuardGrid.campAt` finds a guard camp for its column. The Map tab's legend
  has one Chest row: it reads "Guarded chest · …" when the nearest chest is guarded. The
  guarded symbol is the chest with a red frame; a flag in the scan's `TopList` carries it
  without allocations. `map-tab-loot.png` gained the Camp row (`radarPlaces.spec.ts`
  expects six rows).
- **The lab scenario `cragkeeper`** stands on the shaft stair `GUARD_ANCHOR_ABOVE` (6)
  above the floor of the guard camp nearest seed 1337's spawn (the new anchor
  `guardedChamber`, generator 4 only), looking down into the chamber, with chapter 8 open.
  That camp is a tier-1 camp 257 from the spawn (the plan said about 255).
  `stairCellAt` and `nearestGuardCamp` live in `src/guards/`.
- **Dev tools:** "Cragkeeper camp" makes the player's feet cell the chamber's centre and
  floor (`guardTestSite`, tier 1), and "Guarded chamber" jumps to the stair above the
  nearest natural chamber within `DEV_CAMP_NEAR` (256). From seed 1337's spawn it is
  disabled ("None nearby") because that chamber lies at 257; the button belongs to the
  scenario's world, where the player starts beside one.
- **The bench scenario `guards`** (suite 8) puts four guard camps (tiers 1, 2, 1, 2) on a
  ring of 6 chunks, not 10 as for the hostile camps, so the walk passes within a lunge's
  range. The sloped bench world has no flat 3 × 3 floor, so `Game` levels each chamber
  with `chamberEdits` (air box, stone below) through the test tools' block path before the
  sim starts. `guards` sits before `caves`, which stays last.
- **The controller walk in specs** (`focusOn`, `e2e/gamepad.ts`): the fifth camp button
  wraps to a short row of its own. "Down" from the row's right end skips it (to
  "Midnight"), as `nextFocus` should, and "up" comes back. The walker now turns sideways
  when a vertical move would only undo the last one, as a player would. `nextFocus` is
  unchanged.
- **`e2e/guards.spec.ts` places the player from the chamber's site** (the guard camp below
  the scenario's start, from the camp planner), never from the guard's position: the guard
  wanders within its leash, and a cell five from it can lie in the wall. The cell (3, 2)
  from the shaft's column lies five from the home at the east wall; the side-step goes to
  (3, −1), three blocks off the locked line.
- **The Map tab's Camp row in the scenario** reads "Camp · 48 blocks · far" (the
  Snarlstump camp north-west of the chamber); `map.draws` is not counted in test mode, so
  the spec waits on steps. `RadarStateEntry` in the test API names the `guarded` field
  the entries already carried.

## Step 1: guard camps per bot world

`npx vite-node scripts/campStats.ts --guards` (generator 4, the 12 bot worlds; distance
from the spawn, the chamber's floor in brackets):

| World         | Nearest tier 1 | Nearest tier 2 | Guard camps within 480 |
| ------------- | -------------- | -------------- | ---------------------- |
| 1 flat        | none           | 340 (10)       | 3                      |
| 1 balanced    | none           | 340 (10)       | 3                      |
| 1 hilly       | none           | 448 (11)       | 1                      |
| 1337 flat     | 257 (10)       | 336 (11)       | 5                      |
| 1337 balanced | 257 (10)       | 336 (11)       | 4                      |
| 1337 hilly    | 257 (10)       | 326 (10)       | 5                      |
| 42 flat       | 209 (13)       | 361 (10)       | 6                      |
| 42 balanced   | 209 (13)       | 361 (10)       | 5                      |
| 42 hilly      | 282 (10)       | 361 (10)       | 2                      |
| 2024 flat     | 277 (10)       | 366 (12)       | 9                      |
| 2024 balanced | 277 (10)       | 366 (12)       | 9                      |
| 2024 hilly    | 277 (10)       | 388 (12)       | 7                      |

Every world has a guard camp within `GUARD_TRIP_RADIUS` (480): section 13's fallback was
not needed.

## Feel values (constants, `src/game/config.ts`, "Guarded shafts")

All as section 6.2 of the plan: `CRAG_HEALTH_1/2` 40 / 60, `CRAG_CHASE_SPEED_1/2` 3.0 /
3.3, `CRAG_AGGRO_RADIUS` 8, `CRAG_WINDUP_MS_1/2` 900 / 800, `CRAG_SLAM_DAMAGE_1/2` 4 / 5,
`CRAG_COOLDOWN_MS_1/2` 1800 / 1600, `CRAG_TELEGRAPH_MS_1/2` 900 / 800,
`CRAG_LUNGE_DAMAGE_1/2` 5 / 6, `CRAG_DAZED_MS_1/2` 1500 / 1200, `CRAG_LUNGE_COOLDOWN_MS`
5000, `CRAG_LUNGE_MIN_GAP` / `_MAX_GAP` 2.5 / 5.5, `CRAG_LUNGE_SPEED` 14,
`CRAG_LUNGE_OVERSHOOT` 1.0, `CRAG_LUNGE_MAX` 6.5, `CRAG_LUNGE_HIT_GAP` 1.0, `CRAG_WIDTH` /
`CRAG_HEIGHT` 1.3 / 2.4, `CRAG_STRIKE_DY` 2.5, `CRAG_LEASH` 2, `CRAG_RESPAWN_MS` 600 000,
`GUARD_LOSE_DY` 8, `GUARD_CAP` 4, `SALVE_MOSS_HEAL` 12, `SALVE_MOSS_STACK` 16,
`STONE_SWORD_DAMAGE` 6, `IRON_SWORD_DAMAGE` 8. New: `CRAG_WALK_SPEED` 1.0 (the wander
speed) and the pose blends `CRAG_POSE_CROUCH_MS` 250, `CRAG_POSE_DAZE_MS` 200. None needs
a device test (plan, section 9).

## The bot (`scripts/progressRun.ts`, 12 worlds, generator 4)

All 12 runs complete the book with chapter 8: no death, lowest health 14 (`BOT_MIN_HEALTH`
holds), light invariant 0, recipe 27 crafted, one Cragkeeper defeated per run (tier 1 in
4 runs, tier 2 in 8).

| Measure (bot minutes)  | Median | Maximum |
| ---------------------- | ------ | ------- |
| The whole book         | 32.8   | 38.8    |
| Task 29 (iron sword)   | 1.8    | 6.8     |
| Task 30 (a Cragkeeper) | 3.8    | 8.5     |
| Chapter 8              | 7.9    | 13.0    |

Chapter 8's median is within its 12-minute target and no task's median is above 5 (the
largest is 4.3); all 41 target checks of the report hold. Guard
aggro before chapter 8: 0 in every run and in the slow tests. Lunges taken / dodged: 0 / 0
(the bot rushes in; see the decisions). `botV3.slow.test.ts` (generator 3) ends at task 30
with "Needs a world with loot chests".

## Performance

- `simSpeed.solo.test.ts` (AC9.1): 4 Cragkeepers lunging, 12 Snarlstumps chasing and 16
  animals: 0.106 ms per tick (bound 0.25); the old bounds hold.
- The bench scenario `guards` (AC8.3, `e2e/bench.spec.ts`): 4 guards awake, 16 hostile,
  32 creatures, draw calls with creatures ≤ one per species. Frame times from software
  WebGL are no evidence and are not recorded.
- `scanCost.solo.test.ts`: holds; see "Known issues".

## References

New: `crag-tiers`, `crag-telegraph`, `sword-items`, `radar-camp`. Regenerated because the
info line or the new items reach them: `inventory`, `inventory-touch`, `pad-inventory`, `chest-screen`,
`chest-screen-touch`, `pad-chest-screen`, `palette`, `heartwood-items`, `item-icons` (the
three new icons appended), `map-tab-loot` (the Camp row). Each was looked at: the figures
and icons are drawn by code, the slots do not move, the line keeps its height.

## Hard rule 1

Checked: no third-party assets. Every texture, icon and the figure are generated in
`src/render/textures/` and `src/render/`; the only images added are test references. The
new names (Cragkeeper, Salve moss, Stone sword, Iron sword, "Guarded shafts") are generic
or original; no protected names anywhere in the code, docs or tests.

## Known issues

- **`scanCost.solo.test.ts`, the generator 3 places ratio** (warm 1.2×) fails about one
  run in three on this 4-core container, on `main` as on this branch (measured 1.21–1.25×
  on both). It is a tight ratio of two ~1 ms times. Not changed here; a later part may
  take the best of more rounds.
- `terrainV3Speed.solo.test.ts` failed once in five gate runs in this session and passed
  alone at once; this part changes nothing under `src/world/generation/`.
- The bot never meets a lunge (it fights at slam range); dodging is proven by the brain's
  unit tests and `e2e/guards.spec.ts`, not by the bot.
- The creature sheet (`creatureView`) shows animals only; the Cragkeeper's taller figure
  would be cut there.

## For the Pi side

No save format change and no protocol change. Worlds saved by this build can hold items
274–276; after a rollback of the main build they show as "Unknown item". Rooms of 9E1
have no guards (no guard camp wakes while a room is open); the build id keeps host and
guests on the same build. No new build variables, packages or lazy chunks.

## Suggestions for the next part (9E2)

- Delta creature rows first (plan decision 10), then the states 9–11 and `aim` in rooms.
- `e2e/mpGuards.spec.ts` can start from the guest side of `?lab=cragkeeper`-like rooms with
  `spawnGuardCamp` on a levelled floor (`chamberEdits`), as `guards.spec.ts`' tiers test.
- Consider a bot variant that kites at lunge range, so the report measures dodges.
