# Phase 9 part E plan – Guarded shafts (the Cragkeeper)

Read `CLAUDE.md`, `src/enemies/CLAUDE.md`, `src/creatures/CLAUDE.md`,
`src/world/generation/CLAUDE.md` (shafts, loot), `src/radar/CLAUDE.md`,
`src/hunting/CLAUDE.md`, `src/health/CLAUDE.md`, `src/items/CLAUDE.md`,
`src/progress/CLAUDE.md`, `src/bot/CLAUDE.md`, `src/scenarios/CLAUDE.md`,
`src/bench/CLAUDE.md`, `e2e/CLAUDE.md` and `docs/testing.md` first. For 9E2 also read
`src/net/CLAUDE.md` and `docs/architecture.md`, "Network overlay and traffic". Then read
the "Decisions and deviations" of `docs/phase-9d1-report.md`, `docs/lab-1a-report.md`,
`docs/lab-1b-report.md`, `docs/phase-8b3b-report.md` and, for 9E2,
`docs/phase-9d2-report.md` and `docs/phase-9c2-report.md`.

Phase 9 "Life and combat" has five parts: 9A life, 9B health, 9C hunting, 9D first enemies
and 9E guarded shafts. This plan covers **9E only**. It is split into two parts, each with
its own implementation session, branch and pull request:

- **9E1, guarded shafts in single-player:** the Cragkeeper (species 4) with its lunge,
  guard camps in the chambers of generator-4 shafts, the stone and iron sword, salve moss,
  chapter 8, the radar's camp kind and guarded chests, the bot (no guard before chapter 8,
  the fight in the chamber in chapter 8), a lab scenario, dev tools, a bench scenario.
  Branch: the one assigned to the cloud session, else `phase-9e1-guards`.
- **9E2, guarded shafts in rooms:** first delta rows for creature positions, then
  Cragkeepers, their lunge and salve moss in rooms with fair dodging for guests. Branch:
  the assigned one, else `phase-9e2-guards-rooms`. It starts from `main` with 9E1 merged.

The sessions are autonomous: do not ask the owner questions. Where this plan leaves a
detail open, choose the simplest option consistent with it. Record the choice in the
part's report (`docs/phase-9e1-report.md` or `docs/phase-9e2-report.md`), section
"Decisions and deviations".

Tests name their criterion in the title, as "Phase 9E1 AC2.3" or "Phase 9E2 AC12.1". No
device tests are planned (section 9).

## 1. Goal

The chamber at the foot of every mine shaft in **ring 1 and beyond** (176 blocks and more
from the spawn) on a **generator-4** world is guarded by a **Cragkeeper**. It is a hunched
hulk of mossy stone-brick slabs held together by roots, about 1.3 blocks wide and 2.4
tall, its head almost touching the chamber's ceiling. It has long arms ending in knuckle
stones and one amber seam across its face. The seam flares while it gets ready to strike.
In ring 2 and beyond (tier 2) its bricks are darker and the seam is red. The spawn shaft
(always in ring 0) is never guarded. Shafts of generator 3 stay empty.

The Cragkeeper stands by the chest. It notices a player who comes down into its chamber.
It fights with two moves:

- **The slam** (as the Snarlstump's): next to its target it rears back in plain view, then
  slams down. A player who steps away during the wind-up is not hurt. Its long arms reach
  2.5 blocks up, so the lowest steps of the stair are no refuge.
- **The lunge** (new): when its target keeps 2.5–5.5 blocks away, the kiting band from
  which players hit at reach 5, it crouches and its seam flares (the **telegraph**). At the
  start of the telegraph it locks its aim on the spot where the player stands. Then it
  **dashes** a fixed length along that line, to the locked spot plus one block. The dash
  hurts the player only if the player is still at its end. A player who steps sideways (or
  back) about 1.5 blocks during the telegraph is missed. After every dash it stands
  **dazed** for a moment: the time to strike back.

The Cragkeeper is **too big for the stairs**: the spiral is a corridor one block wide, and
the guard fits no step of it. It never leaves its chamber. A player who climbs out of its
reach is safe. If it cannot reach its target for 5 s, it **gives up**, heals fully and
returns to the chest. A hit never pushes it back. A killed Cragkeeper comes back after
10 minutes. Nothing about it is saved.

**Guarding means danger only:** the chest opens at any time, the loot is unchanged, and
opening it wakes nothing.

The Cragkeeper drops **salve moss** (1 at tier 1, 2 at tier 2), a glowing tuft eaten like
food that heals 12 (cooked meat heals 6). Players fight it with a **stone sword** (6) or
an **iron sword** (8). The iron sword needs heartwood, the Snarlstump's drop, so the way
leads from Snarlstumps to guards. Every item with an attribute now says it on screen: the
hotbar label and a new info line in the inventory read "Iron sword · Damage 8", "Salve
moss · Heals 12", "Stone pickaxe · 4× faster · Mines iron ore · Damage 2". A new
**chapter 8** ("Guarded shafts") asks for an iron sword and one defeated Cragkeeper.

The **radar** (from task 8, generator-4 worlds) marks Snarlstump camps as a new place kind
"Camp" and draws a chest in a guarded chamber as a "Guarded chest".

In **Creative** Cragkeepers never notice anyone and never strike; a Creative hit kills
them, as for every creature.

The main thread (chapters 1–5) and chapter 6 stay **combat-free**, and chapter 7 needs
Snarlstumps only: the bot proves it. Only chapter 8 needs a guard.

## 2. Findings of the planning session

- **Pi side:** `sync/status.md` of the Pi repository (read only) shows nothing pending
  that this phase depends on.
- **The chamber is one room around a pillar.** `shaftBlock` (`src/world/generation/
shafts.ts`): the 7 × 7 footprint at the floor's three air layers is open, except the
  central log column, the three lowest plank steps of the spiral (standing at floor + 1 and
  floor + 2) and two corner torches. The chest stands in the corner (−3, +3); the stair
  lands at (2, −2). Above the chamber the spiral is a corridor **one block wide** (ring 1)
  between the log column and stone. So a box wider than 1 and taller than 2 fits no step
  above the floor. That confines the guard without an invisible wall (decision 2).
- **Stair cheese.** Without a rule, a player on the step at floor + 2 hits a guard below
  from reach 5 while a slam (`SNARL_STRIKE_DY` 1.5) cannot reach. The Cragkeeper's strike
  reaches 2.5 up, and 9D's stuck rule, extended to "no progress or out of reach", makes it
  give up and heal after 5 s. Hit-and-run from the stairs therefore gains nothing.
- **Guarded shafts are sparse.** Measured on the bot's 12 worlds (generator 4, trees
  "Few"): the nearest shaft at 176 or more lies 208–285 from the spawn on 9 worlds. On seed
  1 there is none in ring 1: the nearest is ring 2 at 342 (flat, balanced) and 446 (hilly).
  The bot therefore looks within 480 and fights either tier (decision 9). Seed 1's
  chapter 8 is long, and medians decide the targets.
- **No shaft lies between 176 and 192** on the 12 worlds, so the bot's loot trips
  (`LOOT_TRIP_RADIUS` 192) never meet a guard today. 9E1 adds the rule "loot trips skip
  guarded chests" anyway, with no change to the measured numbers.
- **Camps have no height.** `Camp` has a centre column only; the sim finds standing cells
  near the surface (`c.groundY ± 3`). A guard camp needs its chamber's floor and its
  footprint: `Camp` gains optional `floorY` and the guard's home. Wake and sleep stay
  planar (`CAMP_WAKE_RADIUS` 48): a guard camp wakes while a player walks above it and only
  idles. That is cheap and keeps one rule.
- **Combat-free by geometry, again.** A guard never leaves its chamber. It notices only
  targets within its aggro radius (8), `|dy| ≤ HOSTILE_SIGHT_DY` (4) and in sight. So
  nobody outside its shaft's footprint near the chamber's floor is ever noticed. The
  chapter 1–5 bot stays within 140.4 of the spawn and guarded shafts are at least 176
  away. Chapters 6 and 7 walk the surface and never enter a guarded footprint (asserted).
- **Older worlds.** Generators 1–3 have no guarded chambers, so task 30 cannot be done
  there. Chapter 8 opens, task 29 works, and task 30 says why (decision 11). No save, book
  or generator change.
- **Room traffic** (9E2): 9D2's enemies scenario uses 7.55 of 8 kB/s for creatures. The
  room channel is reliable and ordered (`transport.ts`, PeerJS `reliable: true`), so
  positions can be deltas against the last position sent to that guest (decision 10).
  Guards themselves are rare (one per shaft, shafts at least 160 apart), but each lunge
  makes urgent rows.
- **Docs budget.** Root `CLAUDE.md` 22.8 KB of 25; `src/enemies/CLAUDE.md` 7 987,
  `src/creatures/CLAUDE.md` 7 970, `src/bot/CLAUDE.md` 7 963, `src/ui/CLAUDE.md` 7 997,
  `src/scenarios/CLAUDE.md` 7 974, `src/health/CLAUDE.md` 7 932, `src/net/CLAUDE.md`
  7 908 of 8 000. All of 9E's rules go into a new `src/guards/CLAUDE.md` (decision 12).
  Radar (6.6 KB), progress (6.5), hunting (6.3) and items (2.2) have room for their own
  short sections.

## 3. Decisions made with the owner

1. **Generator 4 only.** Guards stand in the chambers of grid shafts of generator-4
   worlds in ring ≥ 1: where there is a chest to guard. Never the spawn shaft, never ring
   0, never generator 3. Derived from the seed and the shafts; no generator change.
2. **Too big for the stairs.** The Cragkeeper's box is about 1.3 × 2.4: it fits the
   7 × 7 × 3 chamber but no step of the one-block spiral. Its slam reaches 2.5 up. Out of
   reach for 5 s → it gives up and heals fully. One guard per chamber. No knockback on it
   ever.
3. **The lunge:** used at a gap of 2.5–5.5; a telegraph (crouch, seam flare) with the aim
   locked at its start on the player's position; a dash of fixed length (the locked spot
   - 1. in about 250 ms; it hurts only a player still at the dash's end; afterwards dazed
        for about 1.5 s.
4. **The species is the Cragkeeper** (design in section 1), species id 4, two tiers by
   ring like the Snarlstump (same size, the look differs).
5. **Swords:** spear 5 < stone sword 6 < iron sword 8. Stone sword: 2 stone + 1 stick,
   workbench, level 1. Iron sword: 2 iron ingots + 2 heartwood, workbench, unlocked by
   task 28.
6. **Salve moss** heals 12 through the existing `eat` action (a `food`, stack 16); the
   Cragkeeper drops 1 at tier 1 and 2 at tier 2. ("Mending" was avoided: a protected name
   in another game.)
7. **Radar:** a place kind "Camp" for Snarlstump camps (a red claw mark), and a chest in a
   guarded chamber drawn as "Guarded chest" (the chest symbol with a red frame). Generator
   4 only, from the radar unlock; camp marks are permanent. Guard camps get no camp mark:
   the guarded chest and the shaft mark the spot.
8. **Chapter 8 "Guarded shafts":** task 29 "Make an iron sword", task 30 "Defeat a
   Cragkeeper" (either tier).
9. **The bot** fights the nearest guarded chamber within `GUARD_TRIP_RADIUS` (480), either
   tier. Medians meet the targets; maxima are recorded.
10. **9E2 starts with delta rows:** the 9D2 enemies scenario at most 6.0 kB/s of creatures
    before any Cragkeeper is sent to a guest; then the guards scenario at most 8 kB/s and 20
    in all.
11. **Older worlds:** in generator 1–3 Adventure worlds chapter 8 opens; task 30 shows
    "Needs a world with loot chests" and the book stays incomplete there.
12. **A new pure directory `src/guards/`** with its own `CLAUDE.md` holds 9E's rules (the
    owner asked where 9E's rules go; this answer is part of the agreed plan).
13. **Items explain their attributes** (owner, added in the plan's review): every item with
    an attribute (weapons, food, tools) says it in the hotbar label and in a new info line
    of the inventory and chest screens, e.g. "Iron sword · Damage 8", "Salve moss · Heals
    12" (6.7.1).

## 4. Changes to the original scope

The owner's starting prompt for 9E listed guard camps in every shaft chamber in ring ≥ 1
(never the spawn shaft or ring 0, from the seed and the shafts, no generator change), the
chest always openable, nothing saved and the camp principle; a new hostile species,
stronger than the Snarlstump, with one telegraphed, dodgeable lunge; a stone and an iron
sword with heartwood in the iron sword; healing loot as a guard drop, used directly and
healing clearly more than 6; chapter 8 with "make an iron sword" and "defeat a guard"; a
distinct radar look for guarded chests and hostile camps (Snarlstump and guard) as a radar
place kind; the split into 9E1 and 9E2; combat-free chapters 1–6, chapter 7 with
Snarlstumps only, and the bot completing chapter 8; Creative peaceful; a traffic step in
9E2; a check of the chamber's space; a lab and a bench scenario with a hard cap per part;
a docs plan. Agreed changes and additions, with reasons:

1. **Generator 4 only** (decision 1), not every chamber. Reason: generator-3 chambers hold
   no chest, so a guard there would be danger without anything to guard, and only
   generator 4 marks chests on the radar.
2. **Confinement by size** (decision 2): a 1.3 × 2.4 box, strike reach 2.5 up, never
   knocked back, one guard per chamber, plus a 9D give-up rule extended to "out of reach".
   Reason: the one-block spiral then holds the guard in its chamber without an invisible
   wall, the stair cheese gains nothing, and knockback cannot push it onto a step.
3. **The lunge's exact rule** (decision 3): aim locked at the telegraph's start, decided
   at the dash's end, a dazed window after it. Reason: it can be dodged by a side-step or a
   step back, the rule is the same one moment as the slam's, and a dodge is rewarded.
4. **Names:** the species is the Cragkeeper, the drop is salve moss, and chapter 8's task
   says "Defeat a Cragkeeper" (decisions 4, 6, 8). Reason: the game's own names; "Warden",
   "Guardian", "Golem" and "Mending" belong to another game.
5. **Sword values and unlock** (decision 5): stone 6 at level 1, iron 8 unlocked by task 28. Reason: each step beats the spear (5), and the iron sword opens when heartwood has
   been used once.
6. **Healing through `eat`** (decision 6), not a new "use" action. Reason: no new action,
   no new room rule; "used directly" holds (no crafting needed).
7. **Radar camp kind for Snarlstump camps only** (decision 7). The prompt asked for both
   species. Reason: a guard camp sits on its guarded chest, so two symbols would stack on
   one spot; the guarded chest marks the guard.
8. **Chapter 8 counts either tier; the bot looks within 480** (decision 9). Reason: 3 of
   the bot's 12 worlds have no ring-1 shaft within 320.
9. **Chapter 8 in older worlds** (decision 11): open, task 30 explains itself. Reason:
   guards exist only on generator 4; a per-world book rule would add logic and a second
   meaning of "complete".
10. **9E2's traffic step is delta rows** with a target of 6.0 kB/s for the old enemies
    scenario (decision 10). Reason: today's margin is 0.45 kB/s; every later creature
    needs room.
11. **`GUARD_CAP` 4** awake guards (within `HOSTILE_CAP` 16), proposed by this plan as the
    bench's hard cap. Reason: it bounds lunges, sight rays and urgent rows whatever the
    layout; natural worlds have one or two at a time.
12. **Loot trips skip guarded chests** (the bot's `--loot` measurement). Reason: a trip in
    chapter 4 must never meet a guard; measured today it changes nothing (section 2).
13. **Rooms in 9E1 wake no guard camp** (as 9D1 did for Snarlstumps). Reason: guards reach
    guests only with 9E2's fair dodging.
14. **A new pure directory `src/guards/`** (decision 12). Reason: the nested files of
    `src/enemies/`, `src/creatures/` and `src/bot/` are full.
15. **Item attributes on screen** (decision 13), for every item with an attribute, the
    older ones included. Reason: with three weapons and three foods a player cannot tell
    damage or healing apart without it; today nothing on screen says what an item does.

## 5. Out of scope (do not build)

- Guards in caves, ravines or anywhere but generator-4 shaft chambers; guards in
  generator 3; more than one guard per chamber.
- Locked or sealed chests, an ambush on opening, any change to loot tables, chest
  contents, shafts or any generator; a generator version.
- A save format change, a book version change; saving guards, their health, aggro or
  respawn timers.
- Armour, shields, blocking, ranged attacks, projectiles; a second new ability beyond the
  lunge; knockback on players, stun, critical hits, sweep attacks.
- More than one new species; more sword tiers than stone and iron; a per-weapon attack
  cooldown; swords as tools (they break blocks at hand speed, like the spear).
- A new "use" action, instant healing, potions, regeneration changes.
- A world option "monsters on/off" or a difficulty setting.
- The lab in rooms (Lab 2).
- Day, night or light conditions; guard sounds, particles, corpses, items on the ground.
- A radar mark for guard camps; creature counts on the radar or the Tasks tab; radar
  places on generators 1–3.
- Changes to the Snarlstump's or the animals' values, habitats or camps;
  `CAMP_CHECKSUMS_1337` and `HOSTILE_CHECKSUMS_1337` stay unchanged.
- Players hitting players; Web Workers.
- New device tests (section 9).

## 6. Specification

### 6.1 A new pure directory `src/guards/`

Pure core: no `three`, `peerjs` or DOM, no `Math.random` or `Date.now`, in the coverage
scope. 9E1 adds it to the ESLint purity rule, the pure list in the root `CLAUDE.md`,
`pipeline.test.ts` (if it lists pure directories) and the `vite.config.ts` coverage.

Its `src/guards/CLAUDE.md` holds all of 9E's rules: guard camps, the chamber, the
Cragkeeper's values, the lunge, the give-up rules, drops and items, chapter 8, the radar's
new kinds (a pointer to `src/radar/CLAUDE.md`), the bot's guard fight, the lab and bench
parts, and 9E2's room rules. `src/enemies/`, `src/creatures/`, `src/bot/`,
`src/scenarios/`, `src/net/` and `src/health/CLAUDE.md` get at most one pointer line each,
made room for by tightening an existing line.

Files (names are a guide):

- `guardCamps.ts`: guard camps from the shafts (6.4), `GUARD_CHECKSUMS_1337`'s function
- `chamber.ts`: a chamber's box, home cell and standing cells; `inChamber`
- `lunge.ts`: telegraph, aim, dash, the hit decision, dazed (`thinkLunge`, `stepLunge`)
- `stats.ts`: the Cragkeeper's `HostileStats` per tier (6.2)

The brain's states and the pooled `Creature` stay in `src/creatures/brain.ts`; the
slam, aggro, chase and give-up stay in `src/enemies/hostile.ts`, parameterised by the
species' stats; `CreatureSim` calls into `src/guards/` for the lunge.

### 6.2 Feel values (`src/game/config.ts`, under "Guarded shafts")

Conservative starting values, kept as constants and named in the 9E1 report:

| Constant                      | Tier 1 | Tier 2 | Meaning                                                    |
| ----------------------------- | ------ | ------ | ---------------------------------------------------------- |
| `CRAG_HEALTH_1/2`             | 40     | 60     | iron 8: 5 / 8 hits; stone 6: 7 / 10; spear 5: 8 / 12       |
| `CRAG_CHASE_SPEED_1/2`        | 3.0    | 3.3    | b/s while chasing (`WALK_SPEED` 4.3)                       |
| `CRAG_AGGRO_RADIUS`           | 8      | 8      | horizontal, with sight and `HOSTILE_SIGHT_DY` (4)          |
| `CRAG_WINDUP_MS_1/2`          | 900    | 800    | the slam's wind-up, planted                                |
| `CRAG_SLAM_DAMAGE_1/2`        | 4      | 5      | standing still at 20: dead at the 5th / 4th slam           |
| `CRAG_COOLDOWN_MS_1/2`        | 1800   | 1600   | rest after a slam                                          |
| `CRAG_TELEGRAPH_MS_1/2`       | 900    | 800    | the lunge's telegraph, planted, aim locked at its start    |
| `CRAG_LUNGE_DAMAGE_1/2`       | 5      | 6      | per lunge that hits                                        |
| `CRAG_DAZED_MS_1/2`           | 1500   | 1200   | standing still after every dash                            |
| `CRAG_LUNGE_COOLDOWN_MS`      | 5000   |        | from one telegraph's start to the next                     |
| `CRAG_LUNGE_MIN_GAP` / `_MAX` | 2.5    | 5.5    | the gap band in which a lunge may start                    |
| `CRAG_LUNGE_SPEED`            | 14     |        | b/s during the dash                                        |
| `CRAG_LUNGE_OVERSHOOT`        | 1.0    |        | the dash runs to the locked spot plus this                 |
| `CRAG_LUNGE_MAX`              | 6.5    |        | the dash's longest length                                  |
| `CRAG_LUNGE_HIT_GAP`          | 1.0    |        | the dash hits if the gap at its end is ≤ this              |
| `CRAG_WIDTH` / `CRAG_HEIGHT`  | 1.3    | 2.4    | the box, both tiers (the chamber is 3 high)                |
| `CRAG_STRIKE_DY`              | 2.5    |        | slam and dash: the feet heights differ by at most this     |
| `CRAG_LEASH`                  | 2      |        | wander radius around its home cell                         |
| `CRAG_RESPAWN_MS`             | 600000 |        | 10 minutes                                                 |
| `GUARD_LOSE_DY`               | 8      |        | gives up at once when the target's feet are this far above |
| `GUARD_CAP`                   | 4      |        | awake guards at most (within `HOSTILE_CAP`)                |
| `SALVE_MOSS_HEAL`             | 12     |        | heal of salve moss                                         |

The slam's engage gap (1.0) and strike reach (1.8) are 9D's. The give-up timer is 9D's
`HOSTILE_STUCK_MS` (5000).

What follows (proved by AC2.3, 6.2 is the source of truth): a player at gap 0 who starts
walking away 300 ms (tier 1) or 200 ms (tier 2) after a slam's wind-up started is not hit.
A player who starts a side-step 300 ms after a telegraph started (either tier) is not hit
by the dash. A player standing still at full health survives 4 tier-1 slams or 3 tier-2
slams. A player who keeps in the kiting band and hits at the cooldown without moving
sideways is lunged at within 6 s.

### 6.3 The species and the figure

- **Species 4 `Cragkeeper`** (append-only, pinned by `species.test.ts`): `hostile: true`,
  `rings: { min: 1, max: Infinity }`, `gait: 'walk'`, `leash` `CRAG_LEASH`, `group` 1,
  `respawnMs` `CRAG_RESPAWN_MS`, the box `CRAG_WIDTH` × `CRAG_HEIGHT`, habitat `'chamber'`
  (only guard camps hold it: neither the animal nor the hostile grid ever picks it).
  `checkSpeciesTable` accepts `'chamber'` for a hostile species only.
- **Tier:** `tierOf(ring)` of 9D. Both tiers have the same size (scale 1); the tier picks
  the atlas row.
- **Never knocked back:** `applyHit` on a Cragkeeper lowers health and tints, in every
  state.
- **Model** (`creatureModel.ts`): a broad trunk of brick slabs, a head block sunk between
  the shoulders with the seam, two long arms with knuckle stones, short thick legs, root
  strands over the slabs. Poses (instance attributes, as 9D): the slam's wind-up, slam and
  rest; the **telegraph** (crouch, the trunk forward, arms back, the seam bright); the
  **dash** (the trunk low and forward); **dazed** (slumped, arms hanging, the seam dim).
- **Texture** (`creatureTexture.ts`, pure): tier 1 grey-green brick slabs with moss and an
  amber seam, tier 2 dark slabs and a red seam, appended to the creature atlas (the old
  regions unchanged; the checksum re-pinned on purpose). The seam is not a light source.
- **Drawing** (`Creatures.ts`): one `InstancedMesh` for the species, as before: **one draw
  call per species** with both tiers.

### 6.4 Guard camps (`src/guards/guardCamps.ts`)

- For every **grid shaft** of a generator-4 world (`ShaftPlanner.gridShaft`, never
  `spawnShaft`) in ring ≥ 1 (`ringOf` of the shaft's centre): one guard camp. Species 4,
  count 1, tier `tierOf(ring)`, `floorY` the chamber's floor, home cell (x − 2, floor,
  z + 2), next to the chest. Generators 1–3 have none.
- Ids in a range of their own: `2⁴⁴ + (gx + 2²⁰) · 2²¹ + (gz + 2²⁰)` from the shaft's grid
  cell, between the hostile grid's (below 2⁴⁴) and the test camps' (from 2⁴⁶).
- `CampPlanner.campsIn` returns animal, hostile and guard camps in that order;
  `animalCampsIn` and the hostile list are unchanged. **`CAMP_CHECKSUMS_1337` and
  `HOSTILE_CHECKSUMS_1337` stay unchanged.** `guardCampChecksum` pins seed 1337's guard
  camps within 480 of the spawn for the three generator-4 presets
  (`GUARD_CHECKSUMS_1337`).
- **The sim:** a guard camp wakes and sleeps like any camp (planar). Its creature spawns
  on the home cell's chamber floor, wanders within `CRAG_LEASH` of home at the floor's
  height, and counts towards `CREATURE_CAP`, `HOSTILE_CAP` and `GUARD_CAP`; a camp that
  would pass one waits. The chamber's box (the footprint, floor to floor + 3) is the
  camp's area: its standing cells are searched there, never on the surface above.
- **The radar's camp source:** `CampPlanner` lists hostile camps for the radar (6.9).
- `scripts/campStats.ts --guards` prints per bot world the nearest guard camp per tier and
  its distance (step 9E1.1).

### 6.5 Behaviour (`src/enemies/hostile.ts`, `src/guards/lunge.ts`, `brain.ts`)

New brain states (row numbers, appended): `telegraph` 9, `lunge` 10, `dazed` 11.

- **Aggro, chase, slam, recover:** 9D's rules with the Cragkeeper's stats (6.2):
  `CRAG_AGGRO_RADIUS`, sight eye to eye, `HOSTILE_SIGHT_DY`; a hit aggroes from any
  distance; the slam strikes iff gap ≤ `SNARL_STRIKE_REACH` and `|feet dy|` ≤
  `CRAG_STRIKE_DY` at the wind-up's end. Planted in the wind-up, and never knocked back.
- **Lunge:** in `chase` or `recover`'s end, when the target's gap is within
  [`CRAG_LUNGE_MIN_GAP`, `CRAG_LUNGE_MAX_GAP`], `|dy|` ≤ `CRAG_STRIKE_DY`, in sight and
  the lunge cooldown has passed: `telegraph`, facing the target, standing still. At its
  start the **aim** is locked: the target's feet position then. Its length is
  min(distance to the aim + `CRAG_LUNGE_OVERSHOOT`, `CRAG_LUNGE_MAX`). At the telegraph's
  end: `lunge`, moving along the locked line at `CRAG_LUNGE_SPEED` through `stepCreature`
  (walls, the log column, the stair foot and the chest stop it; `canEnter`'s rules hold;
  no turn). The dash ends at its length, when blocked, or after length / speed + 100 ms.
  **At its end** a `Strike` (the lunge's damage) is added if the target's gap ≤
  `CRAG_LUNGE_HIT_GAP`, `|dy|` ≤ `CRAG_STRIKE_DY` and it is still a target. Then `dazed`
  for the tier's time (stands, does not turn), then `chase`. A kill in the telegraph means
  no dash.
- **Give up** (to `return`, health full at once): 9D's reasons with the Cragkeeper's
  values, where "got no block closer in `HOSTILE_STUCK_MS`" also counts time in which the
  target was out of `CRAG_STRIKE_DY` as no progress, so a target on a step it cannot reach
  ends the chase after 5 s. At once when the target's feet are more than `GUARD_LOSE_DY`
  above the chamber's floor or the target is no target any more. In `return` it walks to
  its home cell.
- **Confinement** (by size, decision 2): the guard's box fits no standing cell of the
  spiral above the floor. A test proves it for every guarded shaft within 480 of the 12
  bot worlds (AC2.4).
- **A player's death** ends every state on that player in the same tick (9D's `forget`),
  telegraph and dash included: no strike on a dead player.
- **Randomness and cost:** as 9D (the creature's mulberry32, ties by player id); no
  allocation per tick; `creatureChecksum` covers the aim, the dash's length and the new
  timers.

### 6.6 Damage

- Strikes from slams and dashes go the 9D path (`CreatureSim.strikes` →
  `Game.creatureStrike` → `LocalSession.damage({ cause: 'creature', amount })`; the bot in
  `Bot.ts`). No new cause; the death text stays "You lost a fight". `pipeline.test.ts`'s
  callers are unchanged.
- Invulnerable takes nothing; Creative players are never targets.

### 6.7 Items and recipes

Ids are append-only and pinned by `items.test.ts` and `recipes.test.ts`. No new block.

| Id  | Name        | Kind                                       |
| --- | ----------- | ------------------------------------------ |
| 274 | Stone sword | `weapon { damage: 6 }`, stack 1, no place  |
| 275 | Iron sword  | `weapon { damage: 8 }`, stack 1, no place  |
| 276 | Salve moss  | `food { heal: SALVE_MOSS_HEAL }`, stack 16 |

| Recipe | Name          | Station   | Ingredients                | Unlock  |
| ------ | ------------- | --------- | -------------------------- | ------- |
| 26     | `stone_sword` | workbench | 2 stone, 1 stick           | level 1 |
| 27     | `iron_sword`  | workbench | 2 iron ingots, 2 heartwood | task 28 |

- **Drops:** `huntDropsOf(4, tier)`: 1 salve moss at tier 1, 2 at tier 2. A kill emits
  `{ kind: 'hunt', species: 4 }`.
- Swords break blocks at hand speed (no tool class) like the spear.
- Icons by code in `itemIcons.ts`: a grey blade with a wooden grip; a light blade with a
  dark heartwood grip; a glowing green-gold tuft (checksum re-pinned on purpose).
- `eat` refuses salve moss at full health (`healthy`), as any food.

#### 6.7.1 Item attributes on screen (decision 13)

- **Pure text** (`src/items/itemFacts.ts`): `itemFacts(item)` returns the short facts of an
  item from the item table only (no per-item text), in this order:
  - a tool: its speed (`2× faster`, `4× faster`, `8× faster` for wood, stone, iron), then
    what its gating opens for pickaxes (wooden: `Mines stone and coal ore`; stone and iron:
    `Mines iron ore`), then `Damage 2`;
  - a weapon: `Damage N` (antler spear 5, stone sword 6, iron sword 8);
  - a food: `Heals N` (raw meat 2, cooked meat 6, salve moss 12);
  - any other item: none.
- **The line:** `itemLine(item)` joins the label and the facts with " · ": "Stone pickaxe ·
  4× faster · Mines iron ore · Damage 2", "Cooked meat · Heals 6", "Stone" (no facts). An
  unknown item reads "Unknown item". A later item with an attribute gets its text from the
  table with no screen change.
- **Hotbar label** (`Hud.ts`): the name shown when the selected slot changes becomes
  `itemLine` (same place, same timing). On a phone it may wrap to two lines; it never
  covers the hearts.
- **Info line** (`InventoryScreen.ts`, `ChestScreen.ts`): one line of fixed height under
  the slots shows `itemLine` of the slot under the mouse pointer, else the slot the
  controller's focus is on, else the slot last touched; empty (but keeping its height)
  when that slot is empty or none is pointed at. In Creative's palette it shows the
  palette item's line. Its height is reserved from the first frame, so slots never move.
- **Test API:** `hotbarLabel()` and `infoLine()` return the shown texts (`docs/testing.md`).

### 6.8 Chapter 8 (`src/progress/`)

New chapter `{ id: 8, title: 'Guarded shafts' }` after chapter 7:

| Id  | Task                | Type    | Target     | Count | XP  |
| --- | ------------------- | ------- | ---------- | ----- | --- |
| 29  | Make an iron sword  | `craft` | Iron sword | 1     | 40  |
| 30  | Defeat a Cragkeeper | `hunt`  | species 4  | 1     | 60  |

- No new task type, no book version change (a chapter at the end opens for a finished
  book, as in 9C and 9D).
- **Older worlds** (decision 11): in a world whose generator has no guard camps, task 30's
  line in the Tasks tab and the tracker says "Needs a world with loot chests"
  (`view.ts`, from the world's generator); it never counts there. The static check knows
  species 4 as a hunt source with habitat `'chamber'` on generator 4.

### 6.9 The radar (`src/radar/`)

Both new kinds only where `PlaceIndex.hasChests` (generator 4), from the radar unlock,
like chests (B3b):

- **`camp`** (a place kind, label "Camp", a red claw mark drawn by code in
  `radarDraw.ts`): the centre of every **Snarlstump** camp (the hostile grid), from
  `CampPlanner`, not from `placesIn`. Permanent (no probe): shown while its creatures are
  dead too. 2 on the circle, 4 on the map, `beyond` up to `RADAR_PLACE_FAR_RADIUS`.
- **Guarded chest:** a chest place whose shaft has a guard camp carries `guarded: true`
  and is drawn as the chest symbol with a red frame; the legend says "Guarded chest". Its
  world correction (`ChestProbe`) is the chest's: emptied or broken, it leaves the radar.
- The scan's cost bound (`scanCost.solo.test.ts`) holds with the new kind; the agreement
  test proves every listed camp equals a planner camp and every guarded chest a guard camp.
- Worlds of generators 1–3 scan, draw and list exactly what they did.

### 6.10 The screen (`Game`, `src/render/`, `src/ui/`)

- Creatures draw the telegraph, dash and dazed poses (6.3); the red tint works for both
  tiers.
- Strikes show 9B's hurt flash; salve moss is eaten with the hold bar of 9C.
- Every item with an attribute says it in the hotbar label and the inventory's info line
  (6.7.1).
- **Test API** (`docs/testing.md`): `creatures()` rows' state names gain `telegraph`,
  `lunge`, `dazed`, and a guard's row `aim` (x, z, or null); the rest is 9D's.

### 6.11 The bot (`src/bot/`)

- **Chapters 1–7:** the slow tests assert 0 guard aggro and that the bot never stands in a
  guarded shaft's footprint below its collar (`BotRun.enemies` per species). The 9D
  assertions stay.
- **Loot trips** (`--loot`): chests of guarded shafts are skipped.
- **Chapter 8:** task 29 through `obtain` (heartwood from `fightOne` if short; the iron
  sword's recipe). Task 30, skill `fightGuard`:
  - the nearest generator-4 guarded chamber within `GUARD_TRIP_RADIUS` (480) reachable
    over land; walk to its collar (`walkTo`), descend the spiral (`walkTo` with torch
    light, as `caveWalks` proves), stop on the step at floor + 3, eat to full, step down;
  - hold the iron sword (else the best weapon); hit whenever in `HIT_REACH` and the
    cooldown allows;
  - **dodge the slam:** as 9D (`BOT_REACTION_MS` 300 after a wind-up starts, step back);
  - **dodge the lunge:** `BOT_REACTION_MS` after a telegraph starts, side-step
    perpendicular to the guard's facing (the drawn yaw; it never reads the aim) until 1.5
    from the line, towards the side with more free cells;
  - **health guard:** eat salve moss, else cooked meat, below 14; below 12 with no food,
    climb the stair to floor + 6, wait for regeneration to 20 (the guard gives up and
    heals), come back;
  - give up a fight after 120 s of bot time and climb out; 3 give-ups in a row fail the
    run.
- **Time model:** stairs as walking; fight steps and dodges as walking.
- **Targets** (medians): chapters 1–5 30–45 minutes (unchanged), chapter 8 at most 12
  minutes, no task above 5; maxima recorded (seed 1 hilly may exceed 5 for task 30).
- **Report:** `scripts/progressRun.ts`'s "Fights" section gains tasks 29 and 30 and the
  columns lunges dodged and lunges taken; the chamber's tier per world.

### 6.12 Lab, dev tools and bench

- **Lab anchor `guardedChamber`** (`src/scenarios/types.ts`, `resolve.ts`): the nearest
  guarded chamber from the spawn (generator 4 only). The start is the stair step at
  floor + 6 above the landing, looking down the stair.
- **Lab scenario `cragkeeper`**: name "Cragkeeper", line "Side-step the lunge, strike while
  it is dazed". Seed 1337, generator 4, Balanced, Few, anchor `guardedChamber` (tier 1, 255
  from the spawn), noon, health 20. Inventory: iron sword, stone sword, 4 salve moss,
  8 cooked meat.
- **Dev tools** (`devTools.ts`, `LabTools.ts`): the Camp section gains "Cragkeeper camp"
  (a tier-1 guard test camp at the player's spot; its area the 7 × 7 × 3 box around it)
  and the Jump section "Guarded chamber" (the anchor; "None nearby" without one within
  `DEV_CAMP_NEAR`). The Give section has the two swords and salve moss.
- **Bench scenario `guards`** (suite version 8, last): `enemies`' walk; four Cragkeeper
  test camps (two per tier) on a ring of 10, 12 Snarlstumps and 16 animals around the
  start, the bench's player a target with damage off, so guards lunge and slam all the
  time. **Hard caps:** awake guards ≤ `GUARD_CAP`, hostile ≤ `HOSTILE_CAP`, all ≤
  `CREATURE_CAP` (`__mc.benchGuards()`, `benchHostile()`, `benchCreatures()`), draw calls
  with creatures ≤ one per species, and the solo bound of AC9.1. Frame times from software
  WebGL are no evidence.

### 6.13 Rooms in 9E1

Until 9E2 is merged, rooms have **no guards**: `HostCreatures`' sim wakes no guard camp
(a flag set by `HostSession`, like 9D1's). Snarlstumps, animals, swords and salve moss
work in rooms (9D2's rules; `eat` is the existing action). Closing the room wakes guard
camps again. AC10.3 checks it.

### 6.14 Guarded shafts in rooms (9E2)

**Delta rows first** (step 9E2.1, before any Cragkeeper is sent):

- Per guest, the host keeps the last position it sent of each creature in the guest's set.
  A short row carries the position as a **delta** in `CREATURE_POS_UNIT` steps against it:
  `[n, dx, dy, dz, yaw, state]`. Entry rows stay absolute. Every creature gets an
  **absolute row** `[n, 'a', x, y, z, yaw, state]` (or another marker the implementer
  chooses, recorded) at least every 2 s and whenever a delta component would exceed
  ±1024 units, so a guest can never drift for long.
- The guest applies rows in order (the channel is reliable and ordered); its numbering,
  refusals and the 2 s timeout are 9D2's. A refused message drops the guest's last
  positions of the creatures it names until their next absolute row.
- Target: 9D2's enemies scenario at most **6.0 kB/s** of creatures (from 7.55) and the
  9A2 scenario at most 4.5 (from 4.52); 9A2's drawn-position check (worst < 0.5 block)
  holds. If missed, measure and record each fallback (a smaller absolute interval, yaw
  only when changed) and choose the one that meets the target.

**Guards in rooms:**

- `HostCreatures` lifts 6.13's flag; members are targets as in 9D2.
- **Strikes:** slams as 9D2. A **dash** on a guest is held for `STRIKE_GRACE_MS` (150):
  if any pose of that guest arriving in the window has a gap > `CRAG_LUNGE_HIT_GAP` or
  `|dy|` > `CRAG_STRIKE_DY` to the guard's dash end, it misses.
- **Early rows:** a guard entering `telegraph`, `lunge` or `dazed` is sent at once to
  every guest that holds it (9D2's urgent rounds). The guest starts the telegraph pose on
  arrival and glides the drawn guard to its planted place within
  `CREATURE_EARLY_GLIDE_MS`; the dash is drawn from the `lunge` row's arrival to the
  `dazed` row's position over the dash's time (the row carries the facing; the guest moves
  along it). Its locked aim is visible by the facing.
- **Salve moss** in rooms is the existing `eat` (no new rule); drops go to the hitter's
  record (9C2).
- **Traffic** (AC12.6): four players; 16 animals, 12 Snarlstumps and 4 Cragkeepers
  fighting for 30 s: at most 8 kB/s of creatures and 20 in all.

## 7. Acceptance criteria

### 9E1

**Species, camps and chamber**

- **AC1.1** `species.test.ts`: species 4 Cragkeeper, hostile, rings ≥ 1, habitat
  `'chamber'`, box 1.3 × 2.4, pinned; `checkSpeciesTable` passes; the animal and hostile
  grids never pick it.
- **AC1.2** `guardCamps.test.ts`: on the 12 bot worlds and seed 1337 every guard camp is a
  grid shaft of ring ≥ 1 on generator 4, its home the chamber cell next to the chest,
  count 1, tier `tierOf(ring)`; none for the spawn shaft or generators 1–3; the result is
  independent of the query window and order; `CAMP_CHECKSUMS_1337` and
  `HOSTILE_CHECKSUMS_1337` **unchanged**; `GUARD_CHECKSUMS_1337` pinned.
- **AC1.3** Step 1's measurement: per bot world the nearest guard camp per tier, recorded;
  every world has one within `GUARD_TRIP_RADIUS` (480).

**Behaviour** (pure; generated chambers and scripted players)

- **AC2.1** Aggro in the chamber: a target at the landing in sight → `chase`; none for a
  target on the stair at floor + 5, on the surface above, Creative, dead or with health off.
- **AC2.2** Slam: as 9D's AC2.2 with the Cragkeeper's values and `CRAG_STRIKE_DY`; a hit
  never moves it, in any state.
- **AC2.3** Dodgeable (flat test chamber, player at `WALK_SPEED` with `GROUND_ACCEL`):
  - (a) slam: a player at gap 0 who walks away 300 ms (tier 1) or 200 ms (tier 2) after
    the wind-up started takes no damage;
  - (b) lunge: a player at gap 4 who side-steps 300 ms after the telegraph started, or who
    walks straight back from then, takes no damage; one who stands still is struck once
    for the tier's lunge damage;
  - (c) the kiting band: a player keeping a gap of 3–5 and hitting at the cooldown without
    side-stepping is lunged at within 6 s;
  - (d) a player standing still at full health is alive after 4 tier-1 or 3 tier-2 slams
    and dies at the next.
- **AC2.4** Confinement: for every guarded shaft within 480 of the 12 bot worlds, the
  Cragkeeper's box fits no standing cell of the spiral above the floor; in a 10-minute
  sim per world with a scripted player running up and down the stair, the guard's feet
  never leave the chamber's box.
- **AC2.5** Give-up: a target standing on each of the steps at floor + 1 to floor + 3
  and hitting: within 5 s either it is struck or the guard gives up (health full); a
  target above `GUARD_LOSE_DY` ends the chase at once; after a give-up the guard walks
  home.
- **AC2.6** Death and determinism: a death in the telegraph or the dash ends it with no
  strike; the same seed, path and hits give the same `creatureChecksum`; the tick
  allocates nothing (code review as 9D1, with 4 guards lunging).

**Damage and Creative**

- **AC3.1** Slam and dash strikes reach `LocalSession.damage` with the tier's amounts;
  invulnerable takes nothing; `pipeline.test.ts` unchanged.
- **AC3.2** Creative: walking through a chamber, no aggro, no strike; a hit kills.

**Items, recipes, book**

- **AC4.1** `items.test.ts`, `recipes.test.ts` pin items 274–276 and recipes 26–27 (unlocks
  level 1 and task 28); damage 6 and 8; salve moss heals 12 and is refused at full health;
  drops 1 / 2; icon and creature atlas checksums re-pinned (named in the report).
- **AC4.2** `itemFacts.test.ts`: every item of the table has the facts of 6.7.1 (each tool,
  weapon and food named with its text; every other item none; an unknown id "Unknown
  item"). `e2e/itemInfo.spec.ts`: selecting the iron sword shows "Iron sword · Damage 8"
  in the hotbar label; hovering cooked meat in the inventory, focusing it with the
  controller and touching it on a phone each show "Cooked meat · Heals 6" in the info
  line; the line keeps its height when empty; the chest screen shows it too.
- **AC5.1** `tables.test.ts` pins chapter 8 and tasks 29–30; `checkTables` passes; a
  finished book through chapter 7 loads with chapter 8 open and no upgrade; on a generator
  3 world task 30 shows "Needs a world with loot chests" and never counts.

**Radar**

- **AC6.1** `scanPlaces.test.ts` and the agreement test: on generator 4 the `camp` kind
  lists exactly the Snarlstump camps (no guard camp), permanent; a guarded chest is
  `guarded`, others are not; generators 1–3 list exactly what they did;
  `scanCost.solo.test.ts` holds.

**Screen** (`e2e/guards.spec.ts`, from `?test=1&lab=cragkeeper`)

- **AC7.1** Stepping down into the chamber: the guard chases; at gap 3–5 it telegraphs
  (state and drawn pose), dashes and is dazed; a scripted side-step during the telegraph
  takes no damage; a player standing still is struck, health falls by 5 and the hurt flash
  shows.
- **AC7.2** Five iron-sword hits kill a tier-1 Cragkeeper: "+1 Salve moss", task 30
  counts when chapter 8 is open; eating salve moss at 6 health gives 18.
- **AC7.3** Climbing to floor + 6: the guard gives up and its health is full again.
- **AC7.4** The chest opens during a fight.
- **AC7.5** Radar: on the Map tab a Snarlstump camp shows "Camp" and the chamber's chest
  "Guarded chest".
- **AC7.6** References: `crag-tiers` (both tiers side by side, idle), `crag-telegraph`
  (tier 1 frozen mid telegraph from the player's view), `sword-items` (the inventory with
  both swords and salve moss), `radar-camp` (the Map tab with a camp and a guarded chest).
  Each is looked at and judged against hard rule 1 in the report. The console stays clean;
  draw calls with both tiers are one per species.

**Lab, dev tools and bench**

- **AC8.1** `registry.test.ts` passes with `cragkeeper` (the anchor exists on seed 1337
  generator 4, start on the stair); `e2e/lab.spec.ts` opens it with and without `test=1`.
- **AC8.2** `e2e/devPanel.spec.ts`: "Cragkeeper camp" places a guard test camp; the jump
  "Guarded chamber" lands on the stair above a chamber or reads "None nearby".
- **AC8.3** The bench scenario `guards` runs (`e2e/bench.spec.ts`): guards awake ≤ 4,
  hostile ≤ 16, all ≤ 32, draw calls with creatures ≤ one per species.

**Bot and balance**

- **AC9.1** `simSpeed.solo.test.ts`: 4 Cragkeepers lunging, 12 Snarlstumps chasing and 16
  animals ≤ 0.25 ms per tick; the old bounds (0.2, 0.15) still hold.
- **AC9.2** `bot.slow.test.ts`, `botV3.slow.test.ts`, `botLoot.slow.test.ts`: chapters 1–7
  keep 9D's assertions; 0 guard aggro before chapter 8; no stand in a guarded footprint
  below the collar before chapter 8; loot trips never pick a guarded chest.
- **AC9.3** The book completes with chapter 8 on seed 1337 generator 4 and in
  `scripts/progressRun.ts` on all 12 worlds: no death, lowest health ≥ `BOT_MIN_HEALTH`,
  light invariant 0, recipe 27 crafted, one Cragkeeper killed. `botV3.slow.test.ts`
  (generator 3) ends with task 30 open and the "Needs a world with loot chests" text.
- **AC9.4** `scripts/progressRun.ts`: the targets of 6.11 hold (medians), the "Fights"
  section shows tasks 29–30 with lunges dodged and taken; recorded in the report.

**Nothing else changes**

- **AC10.1** `npm run check` and `npm run build` pass with zero warnings.
- **AC10.2** Every existing reference stays unchanged, except the inventory and chest
  screen references that now show the info line (`inventory.png`, `inventory-touch.png`,
  `pad-inventory.png`, `chest-screen.png`, `chest-screen-touch.png`,
  `pad-chest-screen.png` and any other the line reaches): regenerated in the step that adds
  it, each looked at and named in the report. The specs that count the book (30 tasks,
  chapters), the recipes (27 rows), the dev panel's buttons or the radar legend are updated
  in the same step and named in the report.
- **AC10.3** In a room before 9E2 no guard camp wakes and no guest receives a Cragkeeper;
  closing the room wakes them again (`creaturesNet.test.ts`).
- **AC10.4** The older bench scenarios and `e2e/enemies.spec.ts`, `e2e/animals.spec.ts`,
  `e2e/hunting.spec.ts`, `e2e/radar*.spec.ts` pass unchanged.

**Documentation**

- **AC11.1** Section 12 is done; the report exists with the feel values of 6.2, step 1's
  measurement, the bot numbers and the hard rule 1 check.

### 9E2

- **AC12.1** Delta rows: `protocol.test.ts` round-trips delta and absolute rows and refuses
  bad ones without throwing; `creaturesNet.test.ts`: every creature gets an absolute row at
  least every 2 s; a guest that missed a message (refused) is back in step at the next
  absolute row.
- **AC12.2** Traffic before guards: 9D2's enemies scenario at most 6.0 kB/s of creatures;
  the 9A2 scenario at most 4.5; 9A2's drawn-position check < 0.5 block.
- **AC12.3** `guardsNet.test.ts` (a host and three guests in Node): guard camps wake in a
  room; a dash on a guest goes through `HostSession.damage`; a death in the telegraph
  ends it; the host's own player is struck as alone.
- **AC12.4** Early telegraph: with 100 ms one way, a guest draws the telegraph pose at
  least 650 ms (tier 1) before the dash starts on the host.
- **AC12.5** Fair lunge: a guest at gap 4 that side-steps 300 ms after the telegraph
  appeared on its screen, with 100 ms one way, takes no damage; a guest that stays is
  struck.
- **AC12.6** Traffic with guards: the scenario of 6.14 at most 8 kB/s of creatures and 20
  in all.
- **AC12.7** `e2e/mpGuards.spec.ts` (host and guest pages, a test world with a guard test
  camp near the guest): the guest sees the telegraph and the dash, is struck, its hearts
  fall; the guest eats salve moss and its hearts rise. The existing mp specs pass; the
  console stays clean.
- **AC12.8** Docs: `src/guards/CLAUDE.md` "Rooms", the pointer in `src/net/CLAUDE.md`,
  `docs/architecture.md` "Network overlay and traffic" (delta rows, the numbers), the
  report with "For the Pi side".

## 8. Test strategy

- **Unit (Node):** guard camps (12 worlds plus seed 1337), the chamber and confinement
  over real generated chambers, the lunge with scripted players (telegraph, aim, dash,
  walls, dazed, misses), give-up on the stairs, items, recipes, drops, the book and the
  older-world text, radar kinds, the pipeline rules. Helpers in `src/testing/` (a flat
  test chamber for exact timings, the generated ones for geometry).
- **Solo file:** `simSpeed.solo.test.ts` gains the guards case (AC9.1).
- **Slow files:** the bot tests (AC9.2, AC9.3), the confinement sim (AC2.4) and a guard
  soak (30 simulated minutes on seeds 1337 and 42, a scripted player fighting and fleeing
  through two chambers: no guard outside its chamber, no strike beyond reach, light
  invariant 0).
- **Script:** `scripts/campStats.ts --guards` (step 1), `scripts/progressRun.ts`.
- **Browser specs:** 9E1 `e2e/guards.spec.ts` and its references, `e2e/itemInfo.spec.ts`, additions to
  `e2e/lab.spec.ts`, `e2e/devPanel.spec.ts`, `e2e/bench.spec.ts`; 9E2 `e2e/mpGuards.spec.ts`.
  Run with `MC_CONTAINER_GPU_STALL=1` and alone. New specs land in the last shard of their
  kind; rebalance only if the time budget says so.
- **Old tests:** existing references must not change (AC10.2), except the inventory and
  chest screens that gain the info line. If one changes through an atlas, the atlas layout
  is the bug (append the regions).

## 9. Device tests

None planned (the testing principle). The feel values are the constants of 6.2, named in
the 9E1 report; AC2.3 and the bot's 300 ms reaction secure "dodgeable" without a device.
Performance is secured by the bench scenario `guards`, `GUARD_CAP`, `HOSTILE_CAP` and the
solo bound.

A session may add one test only if the owner's answer is needed to unblock a concrete
decision. It must start at once from `?lab=cragkeeper` and name that decision.

## 10. Implementation steps

Each step ends with `npm run check`, `npm run build`, the affected specs, a commit and a
push.

### 9E1

1. **Measure first:** guard camps (6.4) in `src/guards/guardCamps.ts` with their tests and
   `scripts/campStats.ts --guards` (AC1.2, AC1.3). If a world has no guard camp within
   480, apply section 13 before going on.
2. **Scaffolding:** `src/guards/` with the purity rule, coverage and its `CLAUDE.md`
   stub; species 4, habitat `'chamber'`, the camp's floor and home, constants of 6.2
   (AC1.1).
3. **The brain:** the Cragkeeper's stats in the hostile brain, no knockback, the lunge,
   the give-up on the stairs, `GUARD_CAP`, confinement (AC2.1–AC2.6, AC3.1, AC3.2); rooms
   without guards (AC10.3).
4. **Items and recipes:** swords, salve moss, drops, icons (AC4.1); item attributes on
   screen, the hotbar label, the info line, the regenerated screen references (AC4.2,
   AC10.2).
5. **The figure:** model, tiers' texture, the new poses, the test API.
6. **Chapter 8** and the older-world text (AC5.1), the specs that count the book and
   recipes.
7. **The radar:** `camp` kind and guarded chests (AC6.1).
8. **The bot:** zones and loot trips, `fightGuard`, the report, tuning (AC9.2–AC9.4).
9. **Lab, dev tools, bench:** anchor, scenario `cragkeeper`, buttons and jump, bench
   scenario `guards`, the solo bound (AC8.1–AC8.3, AC9.1).
10. **References and specs:** `e2e/guards.spec.ts` and its references (AC7.1–AC7.6,
    AC10.2, AC10.4).
11. **Docs, report and PR:** section 12, `docs/phase-9e1-report.md`, the hard rule 1
    check, the PR (AC11.1). Watch it until merged.

### 9E2

1. **Delta rows** and their measurement before guards (AC12.1, AC12.2).
2. **Guards in rooms:** the flag lifted, dash strikes with the grace window (AC12.3,
   AC12.5).
3. **Early telegraph, dash and dazed rows** and the guest's drawing (AC12.4).
4. **Traffic with guards** (AC12.6), `e2e/mpGuards.spec.ts` and the mp specs (AC12.7).
5. **Docs, `docs/phase-9e2-report.md`, the PR** (AC12.8). Watch it until merged.

## 11. For the owner and for the Pi side

- **Owner:** nothing to test (section 9). Each part ends with one PR to merge. To try it:
  Settings → "Developer tools" → "Test lab" → "Cragkeeper", or `?lab=cragkeeper`.
- **Pi side, 9E1:** no save format change, but worlds saved by 9E1 can hold items 274–276.
  After a rollback of the main build they show as "Unknown item". Rooms of 9E1 have no
  guards; the build id keeps host and guests on the same build. No new build variables,
  packages or lazy chunks.
- **Pi side, 9E2:** the room protocol changes (delta and absolute creature rows, the
  states 9–11). Nothing else is new. The 9E2 report confirms this under "For the Pi side",
  without addresses.

## 12. Documentation

**By 9E1:**

- Root `CLAUDE.md`: a status row; `src/guards/` in the pure list; a line in "Where the
  rules are" for `src/guards/CLAUDE.md`; the Phase 9 "Open" line (9E1 built), shortened so
  that the net growth stays about one row.
- `src/guards/CLAUDE.md`: guard camps, the chamber, the Cragkeeper, the lunge, give-up,
  drops and items, chapter 8 and older worlds, the bot's guard fight, lab, dev tools,
  bench, the test API pointer.
- One pointer line each in `src/enemies/CLAUDE.md` (the Cragkeeper uses the hostile
  brain), `src/creatures/CLAUDE.md` (species 4, guard camps), `src/bot/CLAUDE.md`
  (`fightGuard`, loot trips), `src/scenarios/CLAUDE.md` (anchor `guardedChamber`); each
  within its budget by tightening an existing line.
- Short sections in `src/radar/CLAUDE.md` (camp kind, guarded chests), `src/items/CLAUDE.md`
  (swords, `itemFacts` and where the attributes show; `src/ui/CLAUDE.md` is full and gets
  one pointer line for the info line), `src/hunting/CLAUDE.md` (salve moss, species 4 drops),
  `src/progress/CLAUDE.md` (chapter 8, older worlds), `src/bench/CLAUDE.md` (`guards`).
- `docs/testing.md`: the new test API fields.

**By 9E2:** a status row, `src/guards/CLAUDE.md` "Rooms", one pointer line in
`src/net/CLAUDE.md` (delta rows), `docs/architecture.md` "Network overlay and traffic"
(delta rows, the numbers).

## 13. Risks and fallbacks

- **A bot world without a guard camp within 480.** Measured none (section 2); if step 1
  finds one, raise `GUARD_TRIP_RADIUS` to 640, and if a world still has none, its run ends
  after chapter 7 with "no guarded chamber", accepted for that world only and recorded.
- **The guard fits a step after all** (box collision details, the stair foot). AC2.4
  decides; fallback: `CRAG_WIDTH` 1.4, then an explicit rule that its feet never leave the
  chamber's box, recorded.
- **The guard gets stuck** on the log column, the stair foot or the chest corner. The
  give-up and return home end it; the soak shows the rate. A guard that never reaches its
  target is gentle; one outside its chamber is a bug.
- **The lunge is too hard or too easy for the bot.** Tune the bot first (reaction, side
  choice, retreat); change feel values only if AC2.3 fails, and record it.
- **Chapter 8 is too long** (the walk of 208–446 plus the stair). Tune task 29's need for
  heartwood (the recipe's count, not below 1) and record; the walk stays as measured.
- **The radar's camp kind crowds the map.** 2 on the circle, 4 on the map are the B2b
  numbers; the legend reference decides.
- **9E2: delta rows miss 6.0 kB/s.** The fallbacks of 6.14, each measured; AC12.6 must
  hold before the PR.
- **9E2: the guest's dash looks late or jumpy.** The dash is drawn from its row's arrival
  along the facing; a jump of at most one block at its end is accepted and recorded.
- **Old references change** through an atlas. That is a bug (section 8).
- **Docs budget:** all rules in `src/guards/CLAUDE.md`; pointers only in the full files.
