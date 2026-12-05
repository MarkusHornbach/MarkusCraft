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
