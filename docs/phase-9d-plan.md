# Phase 9 part D plan – First enemies (the Snarlstump)

Read `CLAUDE.md`, `src/creatures/CLAUDE.md`, `src/health/CLAUDE.md`, `src/hunting/CLAUDE.md`,
`src/scenarios/CLAUDE.md`, `src/actions/CLAUDE.md`, `src/items/CLAUDE.md`,
`src/progress/CLAUDE.md`, `src/bot/CLAUDE.md`, `src/bench/CLAUDE.md`,
`src/render/CLAUDE.md`, `e2e/CLAUDE.md` and `docs/testing.md` first. For 9D2 also read
`src/net/CLAUDE.md` and `docs/architecture.md`, "Network overlay and traffic". Then read
the "Decisions and deviations" of `docs/phase-9a1-report.md`, `docs/phase-9b1-report.md`,
`docs/phase-9c1-report.md`, `docs/lab-1a-report.md`, `docs/lab-1b-report.md` and, for
9D2, `docs/phase-9a2-report.md`, `docs/phase-9b2-report.md`, `docs/phase-9c2-report.md`.

Phase 9 "Life and combat" has five parts: 9A life, 9B health, 9C hunting, 9D first enemies
and 9E guarded shafts. This plan covers **9D only**. It is split into two parts, each with
its own implementation session, branch and pull request:

- **9D1, enemies in single-player:** the Snarlstump in two strengths, its own camp grid,
  aggro, chase, wind-up and strike, the leash, damage through `applyDamage`, the drop and
  the heartwood block, chapter 7, the bot (avoiding enemies in chapters 1–6 and fighting
  in chapter 7), a lab scenario, dev tools, a bench scenario. Branch: the one assigned to
  the cloud session, else `phase-9d1-enemies`.
- **9D2, enemies in rooms:** first a more compact creature message, then the host decides
  every attack, guests see the wind-up early and keep a fair chance to dodge. Branch: the
  assigned one, else `phase-9d2-enemies-rooms`. It starts from `main` with 9D1 merged.

The sessions are autonomous: do not ask the owner questions. Where this plan leaves a
detail open, choose the simplest option consistent with it. Record the choice in the
part's report (`docs/phase-9d1-report.md` or `docs/phase-9d2-report.md`), section
"Decisions and deviations".

Tests name their criterion in the title, as "Phase 9D1 AC2.3" or "Phase 9D2 AC12.1". No
device tests are planned (section 9).

## 1. Goal

Beyond the safe zone live **Snarlstumps**: walking tree stumps, knee to hip high, on two
short legs, with bark plates and two glowing eye slits. They live in small groups (2–3)
around camps in **ring 1 and beyond** (176 blocks and more from the spawn). They come in
two strengths:

- **Ring 1:** light bark, amber eyes.
- **Ring 2 and beyond** (304 blocks and more): dark mossy bark, red eyes, drawn and boxed
  1.2× larger. More health, more damage, a shorter wind-up.

A Snarlstump **notices** an Adventure player who comes near and can be seen. It
**chases** at a speed below the player's walking speed. Next to its target it
**winds up** in plain view: it rears back and lifts both root-arms, standing still. Then
it **slams** down. The slam hurts the player if the player is still within its short
reach. A player who steps away during the wind-up is not hurt. After a slam it rests
briefly, then winds up again.

It **gives up** when it strays too far from its camp, loses its target or makes no
progress. Then it heals fully and walks home. A player's death ends every chase on that
player. A killed Snarlstump comes back at its camp after 5 minutes.

Players fight it with what 9C gave them: the hand, tools and the antler spear, through
the same `hit` action, health and knockback. While it winds up, a Snarlstump is
**planted**: a hit hurts it and tints it red, but does not push it, and its slam still
comes. The fight rhythm: watch the wind-up, step back, strike during its rest.

A Snarlstump drops **heartwood** (1 in ring 1, 2 beyond), straight into the inventory.
4 heartwood make a **heartwood block**, a dark decorative block. A new **chapter 7**
("First fights") asks for 4 defeated Snarlstumps and one heartwood block.

In **Creative** Snarlstumps never notice anyone and never strike. A Creative hit kills
them, as for animals.

The main thread (chapters 1–5) and the hunting chapter 6 stay **combat-free**: the bot
proves it. Only chapter 7 needs combat.

## 2. Findings of the planning session

- **Rings and the safe zone already carry 9D.** Ring 0 ends at `SAFE_RADIUS` (176), ring
  1 is 176–304, ring 2 starts at 304 (`RING_WIDTH` 128). `checkSpeciesTable` already
  refuses a hostile species with `rings.min < 1`. In chapters 1–5 the bot goes at most
  140.4 blocks from the spawn (`docs/phase-9a1-report.md`).
- **Combat-free by geometry.** A Snarlstump wanders at most its leash plus
  `CREATURE_LEASH_SLACK` (8 + 6 = 14) from its camp's centre before it notices anyone, and
  notices within its aggro radius (at most 12). So no Snarlstump can notice a player who
  stays more than `HOSTILE_ZONE` = 14 + 12 = **26** blocks from every hostile camp centre.
  With camp centres at least 176 from the spawn, a player within 150 of the spawn is never
  noticed. The bot's 140.4 is inside that, so chapters 1–5 need no creature sim to prove
  it: a stronger assertion than today's (`SAFE_RADIUS − 16`) does.
- **Camp checksums.** Adding a hostile species to today's weighted pick would change
  `CAMP_CHECKSUMS_1337` and turn some ring-1 animal camps hostile. One is the Bramblebuck
  camp 260 from seed 1 hilly's spawn, which 9C1's bot hunts. Hostile camps therefore get
  **their own grid** (owner decision 3). Every animal camp stays where it is and the old
  checksums stay unchanged.
- **Damage already has its door.** `Session.damage` (`LocalSession`) and
  `HostSession.damage` run `applyDamage` and the death path (9B). Lab 1b's "Invulnerable"
  sets `protectedUntilMs` to `Infinity`, so it covers creature hits without new code.
  Lab 1b suggested a test for it, which 9D1 adds.
- **Death texts must work for "You" and a name.** `deathText` builds "You <text>" and
  `roomDeathText` builds "<name> <text>". "lost a fight" reads right in both ("You lost a
  fight", "Anna lost a fight") and needs no species in the protocol.
- **The sim is pure and owns its clock.** A strike is decided inside the creature tick.
  The sim cannot call a session. It collects **strikes** (creature, player, damage) in a
  pooled out-list that its owner (`CreatureShell`, the bot, `HostCreatures`) passes to the
  session's `damage`. That is the only path, and `pipeline.test.ts` guards it.
- **Hitting from range is easy.** A player hits from `REACH` 5 (plus tolerance), while a
  Snarlstump strikes within 1.8 of its box. A player can walk backwards and hit (kiting).
  That is accepted as gentle. A stronger enemy in 9E may close that gap.
- **Room traffic is the main 9D2 risk.** 9A2 measured 7.6 of 8 kB/s for creatures and
  19.6 of 20 in all, with 37 % of creatures moving. A chasing Snarlstump moves all the
  time. Each row carries the full creature id (up to about 15 JSON digits) and the
  species. 9D2 therefore starts with **compact rows** (owner decision 7) before any
  Snarlstump goes to a guest. In 9D1, rooms wake no hostile camp (6.12).
- **A guest sees creatures 300 ms late** (`CREATURE_INTERP_DELAY_MS`), and its own pose
  reaches the host about 50 ms plus latency late. With an 800 ms wind-up, a guest would
  see about 450 ms of it. Hence the early wind-up row and the defender's grace (owner
  decision 8, 6.13).
- **Docs budget.** `src/creatures/CLAUDE.md` (7.9 KB of 8) and `src/bot/CLAUDE.md` (7.9)
  are full; `src/health/CLAUDE.md` (7.9) and `src/scenarios/CLAUDE.md` (7.9) nearly. All
  of 9D's rules go into a new `src/enemies/CLAUDE.md`; the others get at most one pointer
  line each, made room for by tightening an existing line. Root `CLAUDE.md` is 22.9 KB of
  25: 9D1's new pure directory and its "Where the rules are" line are offset by a shorter
  "Open" paragraph. The root's net growth stays one status row per part.
- **Pi side:** `sync/status.md` of the Pi repository (read only) shows nothing pending
  that this phase depends on.

## 3. Decisions made with the owner

1. **The species is the Snarlstump** (design in section 1), species id 3.
2. **Two strengths:** one species entry with a **tier** derived from the camp's ring
   (tier 1 in ring 1, tier 2 in ring 2 and beyond). Tier 2 has darker, mossy bark, red
   eyes and is 1.2× larger (box and drawing).
3. **Own camp grid** for hostile camps, with its own salt and a spacing to animal camps.
   `CAMP_CHECKSUMS_1337` stay unchanged; a new checksum pins the hostile camps.
4. **Feel values "Gentle"** (6.2): tier 1 / tier 2 health 12 / 24, chase 3.4 / 3.8 b/s,
   aggro radius 10 / 12, wind-up 800 / 650 ms, damage 2 / 3, cooldown 1.6 / 1.4 s; strike
   reach 1.8 from its box; leash 24 from the camp centre; respawn 5 minutes; groups of 2–3;
   no knockback on players.
5. **Drop and block:** heartwood (1 from tier 1, 2 from tier 2) and one recipe, 4
   heartwood → 1 heartwood block (decorative, like the tuft block).
6. **Chapter 7:** task 27 "Defeat 4 Snarlstumps" (any tier) and task 28 "Make a heartwood
   block".
7. **9D2 traffic:** compact rows (a short per-guest number; id, species and tier only when
   a creature enters a guest's set). `CREATURE_SEND_HZ` 4 is the measured fallback.
8. **Fair dodging in rooms:** the wind-up start is sent to guests at once and shown on
   arrival. For a guest target the host waits `STRIKE_GRACE_MS` (150) after the slam: if
   any pose of the target that arrives in that window is out of reach, the slam misses.
9. **The bot avoids hostile camps in chapters 1–6** (walks and chases treat their zone as
   blocked) and proves 0 aggro and 0 creature damage there. It fights only in chapter 7.
10. **Planted wind-up:** a hit during the wind-up does damage and the red tint, but no
    knockback, and the slam still comes.
11. **Aggro needs sight:** within the aggro radius, at most 4 blocks up or down, with a
    free line from eye to eye (no solid block or leaf in the way). A hit aggroes from any
    distance. No progress towards the target for 5 s ends the chase.

## 4. Changes to the original scope

The owner's starting prompt for 9D listed one hostile species in two strengths, camps in
ring 1 and beyond, the camp principle (aggro, chase, visible wind-up, leash, respawn),
damage through `applyDamage` with cause `'creature'`, 9C's weapons, no aggro in Creative,
one drop and a chapter of 1–2 tasks, a combat-free main thread proved by the bot, a lab
scenario, dev tools and a bench scenario, and the split into 9D1 and 9D2 with lower
creature traffic first. Agreed changes and additions, with reasons:

1. **Hostile camps on their own grid** (decision 3). Reason: animal camps and their
   checksums stay unchanged, the Bramblebuck camps the bot hunts cannot turn hostile, and
   hostile density is tuned on its own.
2. **The drop gets a use now:** the heartwood block and recipe 25 (decision 5). Reason:
   a reward without a use until 9E would be a trophy only.
3. **Chapter 7's second task is a craft task** ("Make a heartwood block"), not a ring-2
   kill (decision 6). Reason: ring 1 is enough, so the bot never needs a walk of 300+
   blocks.
4. **"Combat-free" covers chapter 6 too** (decision 9). Reason: the bot walks up to 256
   from the spawn to hunt, past ring-1 camps; proving 0 aggro there keeps hunting as safe
   as the main thread.
5. **Aggro needs line of sight and a height limit; a hit always aggroes; 5 s without
   progress ends a chase** (decision 11). Reason: without sight, players mining under a
   camp would be chased by creatures that cannot reach them.
6. **Planted wind-up** (decision 10). Reason: with 9C's knockback a hit during the
   wind-up pushes the creature out of reach, and standing and hitting always wins.
7. **9D2's traffic step is compact rows** (decision 7), with a measured target for the old
   scenario (≤ 5.0 kB/s) before any Snarlstump is sent. Reason: the full id is the largest
   field of a row. A lower send rate would also delay the wind-up on guests.
8. **Early wind-up rows and the defender's grace in rooms** (decision 8). Reason: without
   them a guest sees about half the wind-up a single player sees.
9. **A hard cap on awake hostile creatures**, `HOSTILE_CAP` 16 of `CREATURE_CAP` 32
   (proposed by this plan as the bench's hard cap). Reason: it bounds the sim's cost,
   sight rays and room traffic of chasing creatures, whatever the camp layout.
10. **A new pure directory `src/enemies/`** with its own `CLAUDE.md`. Reason: the nested
    files of `src/creatures/`, `src/health/` and `src/bot/` are full. The root's growth is
    offset (section 2).

## 5. Out of scope (do not build)

- Guards at loot chests or in caves, sword tiers, healing loot (all 9E).
- Armour, shields, blocking, ranged attacks, projectiles, enemy abilities beyond the slam.
- Knockback on players, stagger or stun, critical hits, sweep attacks.
- Day, night or light conditions for spawning or behaviour; a new `SpawnCondition`.
- Saving camps, creatures, their health, aggro or respawn timers; a save format change;
  a generator version change; a book version change.
- A world option "monsters on/off" or a difficulty setting.
- The lab in rooms (Lab 2).
- A second hostile species, a tier-2 name of its own, more than two tiers.
- Enemies breaking or placing blocks, swimming, climbing more than one block, fighting
  animals, hearing, or following players into water.
- Enemy sounds, particles, blood, corpses, items on the ground.
- A radar or map kind for hostile camps; creature counts on the Tasks tab.
- Changes to the animals' species values, habitats or camp placement.
- Players hitting players.
- Web Workers.
- New device tests (section 9).

## 6. Specification

### 6.1 A new pure directory `src/enemies/`

Pure core: no `three`, `peerjs` or DOM, no `Math.random` or `Date.now`, in the coverage
scope. 9D1 adds it to the ESLint purity rule, the pure list in the root `CLAUDE.md`,
`pipeline.test.ts` (if it lists pure directories) and `vite.config.ts` coverage.

Its `src/enemies/CLAUDE.md` holds all of 9D's rules: tiers, hostile camps, aggro, chase,
wind-up, slam, leash, strikes and damage, the bot's fighting skill, the lab and bench
parts, and 9D2's room rules. `src/creatures/`, `src/health/`, `src/hunting/`,
`src/scenarios/`, `src/progress/`, `src/bot/` and (9D2) `src/net/CLAUDE.md` get at most one
pointer line each.

Files (names are a guide):

- `tiers.ts`: `tierOf(ring)`, `TIER_STATS` (per tier: health, chase speed, aggro radius,
  wind-up, damage, cooldown, scale), `HOSTILE_ZONE`
- `hostileCamps.ts`: the hostile grid (6.4)
- `sight.ts`: `canSee(world, from, to)`, a voxel walk without allocation
- `hostile.ts`: the hostile brain (`thinkHostile`, `stepHostile`): aggro, chase, wind-up,
  slam, recover, give-up
- `strikes.ts`: the pooled strike list (`Strike { creature, player, damage }`)

The brain's states and the pooled `Creature` stay in `src/creatures/brain.ts`;
`CreatureSim` calls into `src/enemies/` for a hostile species.

### 6.2 Feel values (`src/game/config.ts`)

Conservative starting values ("Gentle", decision 4), kept as constants and named in the
9D1 report:

| Constant                 | Tier 1 | Tier 2 | Meaning                                                 |
| ------------------------ | ------ | ------ | ------------------------------------------------------- |
| `SNARL_HEALTH_1/2`       | 12     | 24     | health (spear 5: 3 / 5 hits; tool 2: 6 / 12)            |
| `SNARL_CHASE_SPEED_1/2`  | 3.4    | 3.8    | b/s while chasing (`WALK_SPEED` 4.3)                    |
| `SNARL_AGGRO_RADIUS_1/2` | 10     | 12     | horizontal blocks to notice a player                    |
| `SNARL_WINDUP_MS_1/2`    | 800    | 650    | standing still, rearing back, before the slam           |
| `SNARL_DAMAGE_1/2`       | 2      | 3      | points per slam (hits to die from 20: 10 / 7)           |
| `SNARL_COOLDOWN_MS_1/2`  | 1600   | 1400   | rest after a slam before the next wind-up may start     |
| `SNARL_SCALE_2`          | –      | 1.2    | tier 2's box and drawing                                |
| `SNARL_ENGAGE_GAP`       | 1.0    |        | a wind-up starts when the gap between boxes is ≤ this   |
| `SNARL_STRIKE_REACH`     | 1.8    |        | the slam hits when the gap between boxes is ≤ this      |
| `SNARL_STRIKE_DY`        | 1.5    |        | and the feet heights differ by at most this             |
| `SNARL_WALK_SPEED`       | 1.2    |        | wandering                                               |
| `SNARL_LEASH`            | 8      |        | the wander radius (the species' `leash`)                |
| `HOSTILE_CHASE_LEASH`    | 24     |        | a chase gives up beyond this from the camp centre       |
| `HOSTILE_LOSE_SLACK`     | 8      |        | gives up when the target is beyond aggro radius + this  |
| `HOSTILE_STUCK_MS`       | 5000   |        | gives up after this long without getting 1 block closer |
| `HOSTILE_SIGHT_DY`       | 4      |        | notices only players at most this far up or down        |
| `SNARL_RESPAWN_MS`       | 300000 |        | 5 minutes                                               |
| `SNARL_GROUP`            | 2–3    |        | the species' group                                      |
| `HOSTILE_CAP`            | 16     |        | awake hostile creatures at most (within `CREATURE_CAP`) |
| `HOSTILE_CAMP_CELL`      | 96     |        | the hostile grid's cell                                 |
| `HOSTILE_CAMP_CHANCE`    | 0.6    |        | a candidate per cell                                    |
| `HOSTILE_CAMP_SPACING`   | 24     |        | no hostile camp this close to an animal camp's centre   |

"Gap between boxes" is the horizontal distance between the creature's and the player's
boxes (0 when they touch or overlap).

What follows (proved by AC2.3, 6.2 is the source of truth): a player who starts walking
away at `WALK_SPEED` from a gap of 0 needs about 0.45 s to reach the strike reach. Ring 1
leaves at least 300 ms to react, ring 2 at least 150 ms. A player walking straight away
gains 0.9 b/s (tier 1) or 0.5 b/s (tier 2), so the chase ends at the leash, the lose
radius or the stuck timer. A player standing still at full health survives 9 tier-1 slams
(about 22 s) or 6 tier-2 slams (about 12 s).

### 6.3 The species, tiers and the figure

- **Species 3 `Snarlstump`** (append-only, pinned by `species.test.ts`): `hostile: true`,
  `rings: { min: 1, max: Infinity }`, `gait: 'walk'`, `walkSpeed` `SNARL_WALK_SPEED`,
  `leash` `SNARL_LEASH`, `group` `SNARL_GROUP`, `respawnMs` `SNARL_RESPAWN_MS`, `health`
  the tier 1 value (the tier decides the real health), box about 0.8 × 1.1 at tier 1.
  New habitat `'open'`: the common camp checks only (grass, no ground below the sea within
  3, heights within 2 over 5 × 5), so hostile camps exist with every tree option.
  `checkSpeciesTable` skips the flee checks for a hostile species (it never flees).
- **Tier:** a field of the camp, given to its creatures: `tierOf(ring)` = 1 for ring 1, 2
  for ring 2 and beyond. Test camps (lab, dev tools, specs, bench) name their tier.
  Animals have tier 1 and nothing reads it.
- **Model** (`creatureModel.ts`): a trunk box with bark plates, two short legs, two
  root-arms, a crown of stubby twigs, eye slits on the trunk's front. Wind-up pose: the
  trunk leans back about 25° and the arms lift above the crown; slam: the arms and trunk
  swing forward and down over about 150 ms; rest: the arms hang. These are poses of the
  gait animation (instance attributes), not new meshes.
- **Texture** (`creatureTexture.ts`, pure): tier 1 light bark with amber eye slits, tier 2
  dark bark with moss patches and red eye slits, both in the creature atlas; the atlas
  checksum is re-pinned on purpose. The eyes are not a light source.
- **Drawing** (`Creatures.ts`): one `InstancedMesh` per species, as before. The tier picks
  the atlas region (an instance attribute) and the scale (the instance matrix). So it
  stays **one draw call per species** with both tiers.

### 6.4 Hostile camps (`src/enemies/hostileCamps.ts`)

- Their own grid of `HOSTILE_CAMP_CELL` (96) with `HOSTILE_CAMP_CHANCE` (0.6), the centre
  hashed in the cell with its own salt (`deriveSeed(seed, SALT_HOSTILE_CAMPS)`).
- A candidate becomes a camp if it is in ring ≥ 1, fits the habitat `'open'`, and lies
  more than `HOSTILE_CAMP_SPACING` (24) from every animal camp's centre (the spawn camp
  included). Its species is the hashed pick among hostile species that fit (today only
  the Snarlstump), its count the hashed group size, its tier `tierOf(ring)`.
- Ids in a range of their own between the animal grid's (below 2⁴²) and the test camps'
  (from 2⁴⁶); creature ids stay `campId · 8 + slot`, below 2⁵³.
- `CampPlanner` returns animal and hostile camps together; derived at runtime, never
  saved, no generator version. `campChecksum` covers the animal camps as before
  (**`CAMP_CHECKSUMS_1337` unchanged**); `hostileCampChecksum` pins seed 1337's hostile
  camps within 448 of the spawn on generators 1–4 (`HOSTILE_CHECKSUMS_1337`).
- **The sim:** a hostile camp wakes and sleeps like an animal camp. Awake hostile
  creatures count towards `CREATURE_CAP` and also towards `HOSTILE_CAP` (16): a hostile
  camp that would pass it waits, as the cap rule of 9A does.
- `scripts/campStats.ts` gains the nearest hostile camp per tier (step 9D1.1).

### 6.5 Behaviour (`src/enemies/hostile.ts`, `brain.ts`)

New brain states (row numbers; 5 stays the row's `hurt`): `chase` 6, `windup` 7,
`recover` 8. A hostile creature also uses `idle`, `wander`, `return` and `dying`; it never
`flee`s and ignores panic.

- **Targets:** the players the sim is given carry a flag `target`: Adventure, health on
  (`healthShown`; `health=off` test pages have no targets), and not dead (not in the death
  overlay). Creative players are never targets.
- **Aggro** (at the think rate, `CREATURE_THINK_HZ`): in `idle` or `wander`, the nearest
  target with horizontal distance ≤ the tier's aggro radius, `|dy| ≤ HOSTILE_SIGHT_DY`
  and `canSee` from the creature's eye to the player's eye (solid blocks and leaves stop
  it; water and air do not). A hit by a player (`applyHit`) makes that player the target
  from any distance, in any state but `dying`. Once chasing, sight is not needed.
- **Chase:** move towards the target at the tier's chase speed with `steer` and
  `stepCreature` (`canEnter` rules: one block up, no water, no drop over
  `CREATURE_MAX_DROP`).
- **Wind-up:** when the gap to the target is ≤ `SNARL_ENGAGE_GAP` and the cooldown has
  passed: stand still, face the target, wind up for the tier's time. **Planted:**
  `applyHit` during the wind-up lowers health and tints, but gives no knockback. A kill
  during the wind-up ends it (no slam).
- **Slam:** at the end of the wind-up, if the target's gap is ≤ `SNARL_STRIKE_REACH`,
  `|feet dy| ≤ SNARL_STRIKE_DY` and the target is still a target, a `Strike { creature,
player, damage }` is added to the sim's strike list. Then `recover` for the tier's
  cooldown (stands, may turn), then `chase` again.
- **Give up** (to `return`) when: the creature is more than `HOSTILE_CHASE_LEASH` (24)
  from its camp centre; the target is beyond aggro radius + `HOSTILE_LOSE_SLACK`; the
  creature got no block closer to the target in `HOSTILE_STUCK_MS`; or the target is no
  target any more (dead, Creative, gone). **At give-up its health is full at once.** In
  `return` it notices nobody until it is back within its wander leash (a hit still
  aggroes). This is 9A's `return`.
- **A player's death** removes that player as a target at once: every chase, wind-up and
  recover on it ends (`return`), in the same tick.
- **Randomness:** the creature's own mulberry32 of 9A; aggro picks the nearest target, a
  tie by player id. Deterministic; `creatureChecksum` covers the new fields (target,
  state timers, tier).
- **Cost:** no allocation per tick; `canSee` walks at most aggro radius + 2 cells and only
  for targets that passed the distance and height checks.

### 6.6 Damage (`src/health/`, the sessions)

- `DamageCause` gains `'creature'` (appended; `DAMAGE_CAUSES`, `isDamageCause`). Death
  text "lost a fight": "You lost a fight", "Anna lost a fight".
- The sim's owner passes each strike after the tick to the session: `CreatureShell` (alone)
  to `LocalSession.damage({ cause: 'creature', amount })`; the bot to its session the
  same way; `HostCreatures` (9D2) to `HostSession.damage(id, …)`. The hurt flash, the
  hearts and the death path are 9B's. A death reported by `onDeath` also removes the
  player as a target (6.5).
- `hurt` (the screen's action) does not accept `'creature'`: a screen cannot report a
  creature hit. Refused `invalid`.
- **Pipeline rule** (`pipeline.test.ts`): `damage` with cause `'creature'` is called only
  by `CreatureShell`, the bot and `HostCreatures`.
- **Invulnerable** (Lab 1b): a strike against an invulnerable player changes nothing
  (`invulnerable.test.ts` gets the "creature hits" case).
- Regeneration is unchanged: 5 s after the last hit it starts again.

### 6.7 Items, the block and the recipe

Ids are append-only and pinned by `items.test.ts`, `blocks.test.ts` and `recipes.test.ts`.

| Id  | Name            | Kind                                              |
| --- | --------------- | ------------------------------------------------- |
| 273 | Heartwood       | material, stack 64                                |
| 22  | Heartwood block | block and item: solid, opaque, axe class, tile 26 |

- **Drops:** `HUNT_DROPS` becomes tier-aware (`huntDropsOf(species, tier)`): the Snarlstump
  drops 1 heartwood at tier 1 and 2 at tier 2. Animals are unchanged. A kill is the event
  `{ kind: 'hunt', species: 3 }`, whatever the tier.
- **Heartwood block:** breaks like planks (axe faster), yields itself, no light, does not
  fall, in the Creative palette after the tuft block. Tile 26 drawn by code in `tiles.ts`:
  dark red-brown rings with a faint amber grain. Icon of heartwood in `itemIcons.ts`: a
  dark knot of wood with an amber core.
- **Recipe 25 `heartwood_block`** (no station): 4 heartwood → 1 heartwood block, level 1.
- The static check knows the Snarlstump as a hunt source with the habitat `'open'`.

### 6.8 Chapter 7 (`src/progress/`)

New chapter `{ id: 7, title: 'First fights' }`, after chapter 6, in book order:

| Id  | Task                   | Type    | Target          | Count | XP  |
| --- | ---------------------- | ------- | --------------- | ----- | --- |
| 27  | Defeat 4 Snarlstumps   | `hunt`  | species 3       | 4     | 40  |
| 28  | Make a heartwood block | `craft` | Heartwood block | 1     | 40  |

- No new task type: `hunt` counts kills of the target species. The task text says
  "Defeat" (the table's text), the tracker and notices follow from the tables.
- No book version change: a new chapter at the end opens for a finished book, as in 9C.
- XP goes beyond the last level, as chapter 6's. Counts and XP may be tuned with the bot
  (recorded).

### 6.9 The screen (`Game`, `src/render/`, `src/ui/`)

- Creatures draw the wind-up, slam and rest poses (6.3). The red tint and the fall of 9C
  work for both tiers.
- A strike shows 9B's hurt flash and shakes the hearts; the death overlay shows "You lost
  a fight".
- Targeting, hitting and the crosshair ring are 9C's; tier 2's larger box is picked as
  drawn.
- **Test API** (`docs/testing.md`): `creatures()` rows gain `tier`, `target` (a player id
  or null) and the new state names; `strikes()` returns the strikes of the session so far
  (`{ creature, damage, tick }`). Existing calls are unchanged.

### 6.10 The bot (`src/bot/`)

- **Chapters 1–5:** unchanged. The slow tests assert `maxSpawnDistance ≤ SAFE_RADIUS −
HOSTILE_ZONE` (150) in addition to today's check: with camp centres in ring ≥ 1, no
  Snarlstump can notice the bot (section 2).
- **Chapter 6:** the bot's sim (created when chapter 6 opens, as in 9C1) holds hostile
  camps too. `walkTo` and the chase get an `allowed` test that refuses cells within
  `HOSTILE_ZONE` of a hostile camp's centre, and animal camps inside such a zone are
  skipped. `BotRun.enemies` counts aggro events and creature damage per chapter; the slow
  tests want 0 in chapters 1–6.
- **Chapter 7:** skill `fightOne(species)`: walk to the nearest hostile camp within
  `FIGHT_CAMP_RADIUS` (320), wake it, take the spear (else a tool, else the hand) and
  fight the nearest Snarlstump:
  - hit whenever it is within `HIT_REACH` and the attack cooldown has passed;
  - **dodge:** when the creature's wind-up started `BOT_REACTION_MS` (300) of bot time ago
    and the bot is within `SNARL_STRIKE_REACH + 0.5`, walk straight away until it is
    out of that distance; it never reads the remaining wind-up time;
  - **health guard:** eat cooked meat below `BOT_MIN_HEALTH + 6` (14); below
    `BOT_MIN_HEALTH + 4` (12) with no food, walk away beyond the chase leash, wait for
    regeneration to 20, come back;
  - give up a fight after 90 s of bot time and try another camp; 5 give-ups in a row
    fail the run. A camp without a live Snarlstump waits for its respawn.
- `obtain` knows heartwood as a hunt drop of species 3 (`fightOne`).
- **Time model:** fight steps count as walking; a dodge as walking.
- **Targets** (`report.ts`, medians): chapters 1–5 30–45 minutes (unchanged), chapter 6
  and chapter 7 each at most 12 minutes, no task above 5.
- **Report:** `scripts/progressRun.ts` prints a "Fights" section: per task the fights,
  give-ups, slams taken, slams dodged, the lowest health, eats, retreats.

### 6.11 Lab, dev tools and bench

- **Lab scenario `snarlstumps`** (`src/scenarios/registry.ts`): name "Snarlstumps", line
  "Dodge the wind-up, strike back in the rest". Seed 1337, generator 4, Balanced, Few,
  anchor `spawn`, on the surface, noon, health 20. Inventory: antler spear, stone pickaxe,
  8 cooked meat. Camps: a tier-1 Snarlstump test camp of 2 about 16 blocks ahead and a
  tier-2 test camp of 2 about 16 blocks behind (both on land, `registry.test.ts`), so the
  player stands between them, outside both aggro radii. `Scenario.camps` entries gain an
  optional `tier` (default 1).
- **Dev tools** (`devTools.ts`, `LabTools.ts`): the Camp section gains "Snarlstump camp"
  (tier 1) and "Strong snarlstump camp" (tier 2) (`DEV_CAMPS` entries name a tier). The
  Jump section's camp jumps include "Snarlstump camp" (the nearest natural hostile camp
  within `DEV_CAMP_NEAR`, else "None nearby").
- **Bench scenario `enemies`** (suite version 7, before `caves`): `radar`'s walk with the
  turning view; 16 Snarlstumps (8 per tier, four test camps on a ring of 10) and 16
  animals around the start, the bench's player a target with damage off, so the
  Snarlstumps chase, wind up and slam all the time. **Hard caps:** awake hostile creatures
  ≤ `HOSTILE_CAP` and all ≤ `CREATURE_CAP` (`__mc.benchCreatures()`), draw calls with
  creatures ≤ one per species, and the solo bound of AC9.1. Frame times from software WebGL
  are no evidence; the next `perf-run` on a real device covers them.

### 6.12 Rooms in 9D1

Until 9D2 is merged, rooms have **no hostile creatures**: `HostCreatures` gives its sim no
targets, and the sim wakes no hostile camp while it is a room's (a flag set by
`HostSession`). Animals, hunting and eating in rooms are unchanged. Closing the room hands
the sim back, and hostile camps wake again. AC10.3 checks it.

### 6.13 Enemies in rooms (9D2)

**Compact rows first** (step 9D2.1, before any Snarlstump is sent):

- Per guest, `CreatureBuffer`'s partner on the host keeps a **short number** per creature
  in the guest's set (the smallest free number from 0; freed when the creature leaves the
  set with `gone`, reused only after that).
- A creature entering the set is sent once as an **entry row** `[n, id, species, tier, x, y,
z, yaw, state]`; later rows are `[n, x, y, z, yaw, state]`; `gone` lists short numbers.
  `welcome.creatures` uses entry rows. Units stay as in 9A2 (cm, 1/256 turn).
- The decoder refuses a row of the wrong length, an entry row for a number in use, a short
  row for an unknown number, and numbers ≥ 64 (`CREATURE_CAP` × 2); never throws.
- Target: the 9A2 traffic scenario at most **5.0 kB/s** of creatures (from 7.6) and at
  most 17 in all. If missed, `CREATURE_SEND_HZ` 4, then positions in 5 cm, each measured.

**Hostile creatures in rooms:**

- `HostCreatures` gives the sim every member as a target (6.5's flag from the member's
  mode, health and death state) and lifts 6.12's flag.
- **Strikes:** a strike on the host's own player goes to `HostSession`'s local damage path
  (as 9B2's host player). A strike on a guest is **held for `STRIKE_GRACE_MS` (150)** on
  the host's clock: if any pose of that guest that arrives in that window has a gap >
  `SNARL_STRIKE_REACH` or `|dy| > SNARL_STRIKE_DY` to the creature, it misses; else
  `HostSession.damage(id, { cause: 'creature', amount })`. A death ends chases on that
  member at once; the other members get `died` with the cause `creature` ("Anna lost a
  fight").
- **Early wind-up:** when a creature enters `windup`, the host sends that creature's row
  to every guest that has it in its set **at once** (as 9C2's immediate rows after a hit).
  The guest starts the wind-up pose on arrival, not when its 300 ms late drawing reaches
  the row, and moves the creature's drawn position to the planted one over at most 100 ms.
  Slam and recover rows are sent at once too.
- **Rewind:** guests' hits on Snarlstumps use 9C2's `PositionHistory` unchanged.
- **Traffic** (AC12.4): four players, 16 animals as in 9A2's scenario plus 16 Snarlstumps
  that chase, wind up and slam for 30 s: at most 8 kB/s of creatures and 20 in all.

## 7. Acceptance criteria

### 9D1

**Model and camps**

- **AC1.1** `species.test.ts`: species 3 Snarlstump, hostile, rings ≥ 1, habitat
  `'open'`, pinned; `checkSpeciesTable` passes. `tiers.test.ts`: `tierOf` gives 1 for ring
  1 and 2 for rings 2, 3, 10; `TIER_STATS` equals 6.2.
- **AC1.2** `hostileCamps.test.ts`: on the 40 test worlds no hostile camp lies inside
  `SAFE_RADIUS` and none within `HOSTILE_CAMP_SPACING` of an animal camp's centre; every
  camp's tier is `tierOf(ring)`; the result is independent of the query window and order;
  `CAMP_CHECKSUMS_1337` are **unchanged**; `HOSTILE_CHECKSUMS_1337` pinned for generators
  1–4.
- **AC1.3** Step 1's measurement: on each of the bot's 12 worlds the nearest tier-1 and
  tier-2 hostile camps from the spawn, recorded in the report; every world has a tier-1
  camp within `FIGHT_CAMP_RADIUS` (320), or the fallback of section 13 applies.

**Behaviour** (pure, scripted players on flat and shaped test worlds)

- **AC2.1** Aggro: a target within the radius, `|dy| ≤ 4`, in sight → `chase`. None for:
  a wall or a leaf between them, a player 5 below in a tunnel, a Creative player, a dead
  player, a page with health off, a player beyond the radius. A hit aggroes from 30
  blocks.
- **AC2.2** Wind-up and slam: it starts at a gap ≤ 1.0 after the cooldown; the creature
  does not move during it; a hit during it lowers health and tints but does not move it,
  and the slam still comes; a kill during it means no slam; the slam strikes iff gap ≤ 1.8
  and `|dy| ≤ 1.5` at its end, for the tier's damage; then `recover` for the tier's
  cooldown.
- **AC2.3** Gentle (escape) on flat ground, player at `WALK_SPEED` with
  `GROUND_ACCEL`:
  - (a) a player at gap 0 who starts walking straight away 300 ms (tier 1) or 150 ms
    (tier 2) after the wind-up started takes no damage;
  - (b) a player who walks straight away from a camp centre is never struck after the
    first wind-up it walked away from, and the chase ends within 25 s;
  - (c) a player standing still at full health is alive after 9 tier-1 slams and 6 tier-2
    slams, and dies at the 10th and 7th.
- **AC2.4** Leash: each give-up reason of 6.5 ends the chase; health is full at the
  give-up; in `return` it notices nobody until back within its wander leash, but a hit
  aggroes.
- **AC2.5** A player's death ends every chase, wind-up and recover on that player in the
  same tick; no strike on a dead player.
- **AC2.6** Determinism: the same seed, path and hits give the same `creatureChecksum`.
  The tick allocates nothing (the 9A1 heap check) with 16 Snarlstumps chasing.

**Damage**

- **AC3.1** `'creature'` is a `DamageCause`; texts "You lost a fight", "Anna lost a
  fight"; `hurt` with `'creature'` is refused `invalid`; strikes reach
  `LocalSession.damage` with the tier's amount; `invulnerable.test.ts` "creature hits":
  invulnerable takes nothing; `pipeline.test.ts` guards who calls `damage` with
  `'creature'`.
- **AC3.2** Creative: walking through a camp, nobody aggroes and no strike is made; a hit
  kills at once (9C's rule).

**Items and recipe**

- **AC4.1** `items.test.ts`, `blocks.test.ts`, `recipes.test.ts` pin item 273, block 22
  and recipe 25 (level 1). Drops: tier 1 one heartwood, tier 2 two. The heartwood block
  breaks faster with an axe and yields itself. The tile atlas, item icon and creature
  atlas checksums are re-pinned (deliberate, named in the report).

**Book**

- **AC5.1** `tables.test.ts` pins chapter 7 and tasks 27–28; `checkTables` passes with the
  Snarlstump as a hunt source; a finished book through chapter 6 loads with chapter 7
  open and no upgrade.

**Screen** (`e2e/enemies.spec.ts`, from `?test=1&lab=snarlstumps`)

- **AC6.1** Walking towards the tier-1 camp: a Snarlstump chases, winds up (state
  `windup`, drawn pose), slams; the hearts fall by 2 and the hurt flash shows. Walking
  away during a wind-up (scripted with `step`) takes no damage.
- **AC6.2** Ten tier-1 slams (scripted) kill the player: the overlay says "You lost a
  fight", the chase ends, and the player respawns. With "Invulnerable" on, slams take
  nothing.
- **AC6.3** Three spear hits kill a tier-1 Snarlstump: "+1 Heartwood", task 27 counts
  when chapter 7 is open; a tier-2 kill gives 2.
- **AC6.4** Creative (`mode=creative` on a test world with a hostile test camp): nobody
  aggroes.
- **AC6.5** References: `snarl-tiers` (both tiers side by side, idle), `snarl-windup`
  (tier 1 frozen mid wind-up, from the player's view), `heartwood-items` (the inventory
  with heartwood and the block). Each is looked at and judged against hard rule 1 in the
  report. The console stays clean; draw calls with both tiers are one per species.

**Lab, dev tools and bench**

- **AC7.1** `registry.test.ts` passes with `snarlstumps` (camps on land, both tiers);
  `e2e/lab.spec.ts` opens it with and without `test=1`; in it both camps hold their
  tier.
- **AC7.2** `e2e/devPanel.spec.ts`: both new camp buttons place a camp of their tier;
  the "Snarlstump camp" jump lands facing a natural hostile camp, or reads "None nearby"
  where there is none within 256.
- **AC7.3** The bench scenario `enemies` runs (`e2e/bench.spec.ts`): hostile awake ≤
  16, all ≤ 32, draw calls with creatures ≤ one per species.

**Bot and balance**

- **AC8.1** `bot.slow.test.ts`, `botV3.slow.test.ts`: chapters 1–5 keep
  `maxSpawnDistance ≤ SAFE_RADIUS − HOSTILE_ZONE`; chapters 1–6 have 0 aggro events and 0
  creature damage.
- **AC8.2** The book completes with chapter 7 on seed 1337 (generators 3 and 4) and in
  `scripts/progressRun.ts` on all 12 worlds: no death, lowest health ≥ `BOT_MIN_HEALTH`,
  light invariant 0, recipe 25 crafted.
- **AC8.3** `scripts/progressRun.ts`: the targets of 6.10 hold (medians) and the "Fights"
  section is printed; recorded in the report.

**Bench bound**

- **AC9.1** `simSpeed.solo.test.ts`: 16 Snarlstumps chasing (with sight checks) plus 16
  animals ≤ 0.2 ms per tick; the old 32-animal bound (0.15) still holds.

**Nothing else changes**

- **AC10.1** `npm run check` and `npm run build` pass with zero warnings.
- **AC10.2** Every existing reference stays unchanged, except `palette.png`, which gains
  the heartwood block (regenerated, looked at; as 9C1 did for the tuft block).
- **AC10.3** In a room before 9D2 no hostile camp wakes and no guest receives a
  Snarlstump; closing the room wakes them again (`creaturesNet.test.ts`).
- **AC10.4** The older bench scenarios and `e2e/animals.spec.ts`, `e2e/hunting.spec.ts`
  pass unchanged.

**Documentation**

- **AC11.1** Section 12 is done; the report exists with the feel values of 6.2, step 1's
  measurement, the bot numbers and the hard rule 1 check.

### 9D2

- **AC12.1** Compact rows: `protocol.test.ts` round-trips entry and short rows, refuses
  each bad case of 6.13 without throwing; `creaturesNet.test.ts`: numbers are reused only
  after `gone`; a reconnect starts a fresh numbering.
- **AC12.2** Traffic before enemies: the 9A2 scenario (AC10.4 of 9A2) at most 5.0 kB/s of
  creatures and 17 in all.
- **AC12.3** `enemiesNet.test.ts` (a host and three guests in Node): the sim targets
  every member; a strike on a guest goes through `HostSession.damage`; a guest's death
  ends chases on it at once and the others get `died` with `creature`; the host's own
  player is struck as alone.
- **AC12.4** Early wind-up: with a memory network of 100 ms one-way delay, a guest's
  drawing shows the wind-up pose at least 650 ms before a tier-1 slam is decided.
- **AC12.5** Defender's grace: a guest at gap 0 who starts walking away 300 ms after the
  wind-up appeared on its screen, with 100 ms one-way delay, takes no damage; a guest who
  stays is struck.
- **AC12.6** Traffic with enemies: the scenario of 6.13 at most 8 kB/s of creatures and
  20 in all.
- **AC12.7** `e2e/mpEnemies.spec.ts` (host and guest pages, a lab-free test world with a
  hostile test camp near the guest): the guest sees the wind-up, is struck, its hearts
  fall; the host sees the notice of a guest's death. The existing mp specs pass; the
  console stays clean.
- **AC12.8** Docs: `src/enemies/CLAUDE.md` "Rooms", one pointer in `src/net/CLAUDE.md`,
  the report with "For the Pi side".

## 8. Test strategy

- **Unit (Node):** tiers, hostile camps (40 worlds), sight, the hostile brain with
  scripted players (aggro, chase, wind-up, slam, recover, give-up, death), the escape
  proofs of AC2.3, the strike path into `damage`, invulnerable, items, recipe, drops, the
  book, the pipeline rules. Test camps and flat test worlds from `src/testing/`
  (`creatureWorlds.ts`).
- **Solo file:** `simSpeed.solo.test.ts` gains the enemies case (AC9.1).
- **Slow files:** the bot tests (AC8.1, AC8.2); a hostile soak (one hour of sim time, two
  scripted players walking through ring-1 camps: no stuck creature, no strike beyond
  reach, light invariant 0), as `soakA`/`soakB`.
- **Script:** `scripts/campStats.ts` (step 1), `scripts/progressRun.ts` "Fights".
- **Browser specs:** 9D1 `e2e/enemies.spec.ts` and its references, additions to
  `e2e/lab.spec.ts`, `e2e/devPanel.spec.ts`, `e2e/bench.spec.ts`; 9D2
  `e2e/mpEnemies.spec.ts`. Run with `MC_CONTAINER_GPU_STALL=1` and alone. New specs land in
  the last shard of their kind; rebalance only if the time budget says so.
- **Old tests:** existing references must not change except `palette.png` (AC10.2). If
  another changes through the atlases, the atlas layout is the bug (append the new
  regions), not a reason to regenerate. Specs that count the book (28 tasks, chapters),
  the recipes (25 rows) or the palette (20 slots) are updated in the same step and named
  in the report (9C1 missed these at first).

## 9. Device tests

None planned (the testing principle). The feel values are the constants of 6.2, named in
the 9D1 report; AC2.3 and the bot's 300 ms reaction (6.10) secure "dodgeable" without a
device. Performance is secured by the bench scenario `enemies`, `HOSTILE_CAP` and the
solo bound.

A session may add one test only if the owner's answer is needed to unblock a concrete
decision. It must start at once from `?lab=snarlstumps` and name that decision.

## 10. Implementation steps

Each step ends with `npm run check`, `npm run build`, the affected specs, a commit and a
push.

### 9D1

1. **Measure first:** the hostile grid (6.4) in `src/enemies/hostileCamps.ts` with its
   tests, and `scripts/campStats.ts` for the nearest hostile camp per tier on the 12 bot
   worlds (AC1.2, AC1.3). If a world has no tier-1 camp within 320, apply section 13
   before going on.
2. **Scaffolding:** `src/enemies/` with the purity rule, coverage and its `CLAUDE.md`
   stub; species 3, habitat `'open'`, tiers, constants of 6.2 (AC1.1).
3. **The hostile brain:** sight, aggro, chase, wind-up, planted hits, slam, recover,
   give-up, the strike list, `HOSTILE_CAP`, the checksum (AC2.1–AC2.6).
4. **Damage:** `'creature'`, the death text, strikes into `LocalSession.damage` in
   `CreatureShell`, the pipeline rule, invulnerable, Creative (AC3.1, AC3.2); rooms
   without hostile camps (AC10.3).
5. **Items, block, recipe, drops** with tile, icon and palette (AC4.1).
6. **The figure:** model, tiers' texture and scale, wind-up, slam and rest poses, the
   test API (AC6.x without references yet).
7. **Chapter 7** (AC5.1) and the specs that count the book, recipes and palette.
8. **The bot:** zones in chapter 6, `fightOne`, the health guard, the report, tuning
   (AC8.1–AC8.3).
9. **Lab, dev tools, bench:** scenario `snarlstumps`, camp buttons and jump, bench
   scenario `enemies`, the solo bound (AC7.1–AC7.3, AC9.1).
10. **References and specs:** `e2e/enemies.spec.ts` and its references, `palette.png`
    (AC6.1–AC6.5, AC10.2, AC10.4).
11. **Docs, report and PR:** section 12, `docs/phase-9d1-report.md`, the hard rule 1
    check, the PR (AC11.1). Watch it until merged.

### 9D2

1. **Compact rows** and their measurement before enemies (AC12.1, AC12.2).
2. **Targets and strikes in rooms:** `HostCreatures` targets, the grace window,
   `HostSession.damage`, deaths and `died` (AC12.3, AC12.5).
3. **Early wind-up rows** and the guest's drawing (AC12.4).
4. **Traffic with enemies** (AC12.6), `e2e/mpEnemies.spec.ts` and the mp specs (AC12.7).
5. **Docs, `docs/phase-9d2-report.md`, the PR** (AC12.8). Watch it until merged.

## 11. For the owner and for the Pi side

- **Owner:** nothing to test (section 9). Each part ends with one PR to merge. To try it:
  Settings → "Developer tools" → "Test lab" → "Snarlstumps", or `?lab=snarlstumps`.
- **Pi side, 9D1:** no save format change, but worlds saved by 9D1 can hold block 22 and
  item 273. After a rollback of the main build, heartwood shows as "Unknown item" and the
  heartwood block behaves as air (as measured for block 21 in 9C1). Room messages carry
  the new ids; the build id keeps host and guests on the same build. No new build
  variables, packages or lazy chunks.
- **Pi side, 9D2:** the room protocol changes (compact creature rows, new states, the
  `creature` cause in `died`). Nothing else is new. The 9D2 report confirms this under
  "For the Pi side", without addresses.

## 12. Documentation

**By 9D1:**

- Root `CLAUDE.md`: a status row; `src/enemies/` in the pure list; a line in "Where the
  rules are" for `src/enemies/CLAUDE.md`; the Phase 9 "Open" line (9D1 built), shortened
  so that the net growth stays about one row.
- `src/enemies/CLAUDE.md`: tiers, hostile camps, the brain, strikes and damage, the bot's
  fighting skill and zones, the lab scenario, dev tools, the bench scenario, the test API
  pointer.
- One pointer line each in `src/creatures/CLAUDE.md` (hostile species, the grid),
  `src/health/CLAUDE.md` (`'creature'`), `src/hunting/CLAUDE.md` (tier drops),
  `src/scenarios/CLAUDE.md` (camp tiers), `src/progress/CLAUDE.md` (chapter 7),
  `src/bot/CLAUDE.md` (zones, fights, targets), `src/bench/CLAUDE.md` (`enemies`); each
  within its budget by tightening an existing line where needed.
- `docs/testing.md`: the new test API fields and `strikes()`.

**By 9D2:** a status row, `src/enemies/CLAUDE.md` "Rooms", one pointer line in
`src/net/CLAUDE.md` (compact rows), `docs/architecture.md` "Network overlay and traffic"
(the new numbers).

## 13. Risks and fallbacks

- **No tier-1 camp within 320 on some bot worlds.** Fallback, in this order, recorded:
  `HOSTILE_CAMP_CHANCE` 0.8, then `HOSTILE_CAMP_CELL` 80 (both re-pin the hostile
  checksum, never the animal one); if a world still has none, that world's run ends after
  chapter 6 with "no hostile camp", accepted for that world only.
- **Chasing creatures get stuck** on terrain (steps of two, trees). `HOSTILE_STUCK_MS`
  ends the chase; the soak test shows the rate. A creature that cannot reach the player
  is gentle, not a bug; one that leaves its camp for good is.
- **The bot dies or falls below `BOT_MIN_HEALTH` in chapter 7.** Tune the bot first
  (retreat threshold, dodge margin); change feel values only if AC2.3 fails, and record
  it.
- **Chapter 7 is too long** (walks to ring 1). Tune the count of task 27 (not below 3)
  and the camp radius, recorded as in 9C1.
- **Sight rays cost too much.** Rays only at the think rate and only for targets that
  passed distance and height; `HOSTILE_CAP` bounds the rest; AC9.1 decides.
- **9D2: compact rows miss 5.0 kB/s.** `CREATURE_SEND_HZ` 4, then 5 cm positions, each
  measured; AC12.6 must hold before the PR.
- **9D2: the guest's early wind-up jumps visibly.** The glide of at most 100 ms over at
  most about one block is accepted and recorded; a creature in `windup` does not move, so
  nothing else drifts.
- **Old references change** through an atlas. That is a bug (section 8).
- **Docs budget:** all rules in `src/enemies/CLAUDE.md`; pointers only elsewhere.
