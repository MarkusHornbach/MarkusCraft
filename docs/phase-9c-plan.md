# Phase 9 part C plan – Hunting (attacks, drops, food, the spear, chapter 6)

Read `CLAUDE.md`, `src/creatures/CLAUDE.md`, `src/health/CLAUDE.md`, `src/actions/CLAUDE.md`,
`src/items/CLAUDE.md`, `src/progress/CLAUDE.md`, `src/bot/CLAUDE.md`, `src/input/CLAUDE.md`,
`src/render/CLAUDE.md`, `src/ui/CLAUDE.md`, `e2e/CLAUDE.md` and `docs/testing.md` first. For
9C2 also read `src/net/CLAUDE.md` and `docs/architecture.md`, "Network overlay and traffic".
Then read the "Decisions and deviations" of `docs/phase-3b-report.md` and
`docs/phase-3c-report.md` (items, tools, recipes), `docs/phase-8a1-report.md` (book, bot
tuning), `docs/phase-8b3a2-report.md` (book 2), `docs/phase-9a1-report.md`,
`docs/phase-9a2-report.md`, `docs/phase-9b1-report.md` and, for 9C2,
`docs/phase-9b2-report.md`.

Phase 9 "Life and combat" has five parts: 9A life, 9B health, 9C hunting, 9D first enemies
and 9E guarded shafts. This plan covers **9C only**. It is split into two parts, each with
its own implementation session, branch and pull request:

- **9C1, hunting in single-player:** the attack, creature health and reactions, drops,
  the five new items and the tuft block, the three recipes, eating, chapter 6, the bot's
  hunting skill. Branch: the one assigned to the cloud session, else `phase-9c1-hunting`.
- **9C2, hunting in rooms:** the host checks hits with a short look back in time, the
  killing hit gets the drops, guests see hurt and dying animals, guests eat through the
  host. Branch: the assigned one, else `phase-9c2-hunting-rooms`. It starts from `main` with
  9C1 merged.

The sessions are autonomous: do not ask the owner questions. Where this plan leaves a
detail open, choose the simplest option consistent with it. Record the choice in the
part's report (`docs/phase-9c1-report.md` or `docs/phase-9c2-report.md`), section
"Decisions and deviations".

Tests name their criterion in the title, as "Phase 9C1 AC2.3" or "Phase 9C2 AC9.1". No
device tests are planned (section 9).

## 1. Goal

Players can **hunt** the two peaceful species of 9A. The break input aimed at an animal
**hits** it. The hand, any tool and the new **antler spear** deal different damage. A hit
animal flashes red, is pushed back a little and flees. At 0 health it falls over and
vanishes, and its **drops go straight into the hunter's inventory**, like a broken block's.
Its camp refills the slot after the respawn timer of 9A.

- **Tufthop** drops 1 raw meat and 4 tufts.
- **Bramblebuck** drops 3 raw meat and 1 antler.

Three new recipes, open from the start (level 1):

- **Antler spear** (workbench): 2 sticks + 1 antler. The strongest weapon.
- **Cooked meat** (furnace): 2 raw meat + 1 coal → 2 cooked meat.
- **Tuft block** (no station): 4 tufts → 1 soft, decorative block.

**Eating:** holding the place input with meat selected for 1.2 s eats one piece. Raw meat
heals 2 points, cooked meat 6. There is no hunger; eating at full health is refused.

A new **chapter 6 "Hunting"** follows the main thread. Chapters 1–5 stay completable
without combat.

In Creative a hit removes an animal at once, with no drops. In a room (9C2) the host
decides every hit; the killing hit gets the drops.

The model must carry 9D without a rewrite. A hostile creature is hit by the same action
and has health in the same pool. 9D adds only creature attacks.

## 2. Findings of the planning session

- **Creatures are not in the action context today.** `applyAction` sees blocks, states,
  records and vitals, but creatures live in `CreatureSim`, owned by `CreatureShell`
  (single-player) or `HostCreatures` (rooms). A hit changes the record (drops, the progress
  event), so it must be an action. The pure `applyAction` therefore needs a **read view of
  creatures** in its context. The session that applies the action then hands the result
  (damage, knockback, a kill) to the sim. `applyAction` never changes the sim (6.4).
- **The sim keeps its own clock.** `CreatureSim.step` runs on simulation time, separate
  from the action clock. Hit flashes, death and respawn times use the sim's clock, which
  is passed in when the session applies a hit.
- **Targeting must use what the player sees.** The crosshair ignores creatures today. The
  screen picks the nearer of the first block hit and the first creature box along the
  view ray, using the **drawn (interpolated) positions**. In single-player those lag by
  less than one creature tick (50 ms), so the session's check against the sim's position
  only needs `REACH_TOLERANCE`. A guest draws creatures 300 ms late
  (`CREATURE_INTERP_DELAY_MS`), and a fleeing Bramblebuck moves 4.8 b/s. So the host needs
  a **short history of positions** per creature and checks the hit against any of them
  (9C2, 6.12).
- **Drops go into the inventory.** There are no item entities on the ground, and breaking
  already puts drops into the slots. A kill must not be refused because the inventory is
  full: the animal is already dead on the host. So what fits is added, and the rest is lost
  with the HUD text "Inventory full".
- **Static check and bot need a new source kind.** Meat, tufts and antlers come from
  hunting, not from `NATURAL_BLOCKS`. The static check gets a list of **hunt drops** per
  species, and the bot's `obtain` gets "hunt" as a source. `hunt` tasks need a species that
  has camps. The Bramblebuck needs forest edges, and the bot's 12 worlds include trees
  "Few". Whether every world has a reachable Bramblebuck camp is **measured first** (step
  9C1.1) with `scripts/campStats.ts`.
- **The bot plays without creatures today.** For chapter 6 it needs a `CreatureSim` that it
  steps in bot time while it walks to a camp and chases an animal. That is the largest new
  piece of bot code. A Tufthop flees at 3.6 b/s, slower than walking (4.3). A Bramblebuck
  flees at 4.8 b/s, faster than walking but slower than sprinting (5.6). It stops fleeing
  beyond `calmRadius` (16) once its panic ends and stays inside its leash. So a chaser at
  walking speed catches up whenever it calms or turns at the leash. The bot chases at
  walking speed, which is the honest, slower case for the time model.
- **The balance targets assume five chapters.** "Total 30–45 minutes" in
  `scripts/progressRun.ts` covers the book. Chapter 6 is optional play after the main
  thread. So the total target applies to chapters 1–5, and chapter 6 gets its own target
  (median at most 12 minutes, no task above 5), the same per-chapter limit as before.
- **No book version change.** Book versions exist so that a task added to a chapter a world
  has finished does not send it back there. A new chapter at the end reopens a finished book
  on chapter 6, which is intended: those players find the new chapter. `BOOK_VERSION` stays 2. Chapter and task ids are append-only (chapter 6, tasks 22–26).
- **No save format change.** Items 268–272 are new ids in slots, block 21 a new id in chunk
  records, and creature health is never saved. An older build already shows unknown items
  as "Unknown item". Step 9C1.1 checks what an older build does with an unknown block id in
  a chunk record and records it. A rollback must never make a world "damaged" (root
  invariant). If today's decoder would mark it damaged, that is a pre-existing gap to fix
  in 9C1 for later rollbacks; this build's id 21 is still the deciding risk (section 11).
- **Docs budget.** `src/creatures/CLAUDE.md` (7.9 KB of 8), `src/health/CLAUDE.md` (7.8),
  `src/bot/CLAUDE.md` (7.6) and `src/net/CLAUDE.md` (7.7) are full. All of 9C's rules go
  into a new `src/hunting/CLAUDE.md`; the others get at most one pointer line each. Root
  `CLAUDE.md` is 21.7 KB of 25.
- **Pi side:** `sync/status.md` of the Pi repository (read only) shows nothing pending that
  this part depends on.

## 3. Decisions made with the owner

1. **Hunting gives food and materials.** Raw meat from both species, tufts from the
   Tufthop, an antler from the Bramblebuck.
2. **Attack with anything:** the hand, any tool and **one new melee weapon**, the antler
   spear. No ranged weapon.
3. **Chapter 6 "Hunting"** after chapter 5, with five tasks (6.8). Chapters 1–5 are
   unchanged and stay combat-free.
4. **Split** into 9C1 (single-player) and 9C2 (rooms).
5. **Materials:** antler (for the spear) and tufts (4 make a tuft block). No hide.
6. **Eating:** hold the place input for 1.2 s. Raw meat heals 2, cooked meat 6. Refused at
   full health. No hunger.
7. **Creative:** one hit removes an animal, with no drops. The respawn timer runs as after
   a hunt.
8. **Drops** go straight into the inventory. The animal falls over (about 0.6 s) and
   vanishes. No items on the ground.
9. **Recipes are open from the start** (level 1). Hunting stays optional for chapters
   1–5, and an early hunter can cook meat once a furnace exists.
10. **Feel values "Gentle"** (6.2). Tufthop 4 health, Bramblebuck 10. Damage: hand 1, tools
    2, spear 5. One hit per 0.4 s, block reach. A hit animal flashes, is knocked back and
    flees.
11. **Kill credit in rooms:** the player whose hit kills gets the drops and the `hunt`
    event. The book is shared, so the task counts for the room.

## 4. Changes to the original scope

The Phase 9 outline named 9C only as "hunting", with one hint from 9A: "an action that
targets a creature by id". Agreed changes and additions, with reasons:

1. **Food and healing come into 9C.** 9B left food and healing items out. Hunting is the
   natural source, and without a use meat would only be a trophy.
2. **Materials and two extra recipes** (spear, tuft block). The spear gives hunting a goal
   inside the game, and the tuft block gives Tufthops a use beyond meat.
3. **A new chapter 6 with one new task type `hunt`** (its craft tasks reuse `craft`).
   The book's chapters are linear, so a side chapter is impossible. Putting it after
   chapter 5 keeps the Phase 9 principle that the main thread needs no combat.
4. **9C is split into 9C1 and 9C2.** Reason: rooms carry the hit check against a guest's
   late view, the kill credit and the protocol, as in 9A and 9B.
5. **The balance target "total 30–45 minutes" now covers chapters 1–5 only;** chapter 6
   gets its own limits. Reason: chapter 6 is optional play after the main thread.

## 5. Out of scope (do not build)

- Hostile creatures, creatures attacking or hurting players, aggro (9D).
- Ranged weapons, projectiles, throwing the spear, ammunition.
- Hunger, a food bar, saturation, status effects, potions, other foods or plants.
- Items on the ground, dropping items into the world, a death animation beyond falling over
  and vanishing, corpses.
- Tool or weapon durability, critical hits, sweep attacks, sneaking, charged attacks.
- Hide, leather, armor, beds, other materials or recipes beyond the three of section 1.
- Breeding, taming, feeding animals, leading, riding, sounds, particles, blood.
- A radar or map kind for creatures or camps; creature counts on the Tasks tab.
- Saving creatures, creature health or respawn timers; a save format change; a generator
  version change; a book version change.
- New species, changed species speeds, leash, habitats or camp placement.
- Players hitting players.
- Web Workers.
- New device tests (section 9).

## 6. Specification

### 6.1 A new pure directory `src/hunting/`

`src/hunting/` is pure core: no `three`, `peerjs` or DOM, no `Math.random` or `Date.now`,
in the coverage scope. 9C1 adds it to the ESLint purity rule, the pure list in the root
`CLAUDE.md`, `pipeline.test.ts` (if it lists pure directories) and `vite.config.ts`
coverage.

It gets its own `src/hunting/CLAUDE.md`, which holds all of 9C's rules: the attack, the
creature side, drops, food, the bot's hunting skill, and 9C2's room rules.
`src/creatures/`, `src/health/`, `src/bot/`, `src/net/`, `src/items/` and
`src/progress/CLAUDE.md` get at most one pointer line each.

Files (names are a guide):

- `attack.ts`: `damageOf(item)`, `HUNT_DROPS`, `checkHit` (reach to a box, cooldown)
- `pick.ts`: `pickCreature(eye, dir, maxDistance, boxes)`, the ray against creature boxes
  (no allocation)
- `food.ts`: `FOODS`, `healOf(item)`
- `eatTimer.ts`: the screen's hold-to-eat timer (pure, like the trackers of 9B)
- `history.ts` (9C2): `PositionHistory`, a ring of recent positions per pool slot

### 6.2 Feel values (`src/game/config.ts`)

Conservative starting values ("Gentle", decision 10), kept as constants and recorded in
the 9C1 report:

| Constant                   | Value | Meaning                                              |
| -------------------------- | ----- | ---------------------------------------------------- |
| `TUFTHOP_HEALTH`           | 4     | health of a Tufthop (a species table field)          |
| `BRAMBLEBUCK_HEALTH`       | 10    | health of a Bramblebuck (a species table field)      |
| `HIT_DAMAGE_HAND`          | 1     | the hand and every item that is not a tool or weapon |
| `HIT_DAMAGE_TOOL`          | 2     | any pickaxe, axe or shovel, any tier                 |
| `SPEAR_DAMAGE`             | 5     | the antler spear (an item table field)               |
| `ATTACK_COOLDOWN_MS`       | 400   | the screen sends at most one hit per interval        |
| `ATTACK_COOLDOWN_SLACK_MS` | 50    | the session refuses hits closer than cooldown − this |
| `CREATURE_KNOCKBACK`       | 4     | b/s horizontal push away from the hitter             |
| `CREATURE_KNOCKBACK_UP`    | 3     | b/s upward with the push (a small hop)               |
| `CREATURE_HURT_FLASH_MS`   | 250   | the red tint of a hit animal                         |
| `CREATURE_DEATH_MS`        | 600   | falling over, then removed                           |
| `CREATURE_PANIC_MS`        | 4000  | a hit animal flees this long, whatever the distance  |
| `EAT_MS`                   | 1200  | hold the place input this long to eat one piece      |
| `RAW_MEAT_HEAL`            | 2     | points                                               |
| `COOKED_MEAT_HEAL`         | 6     | points                                               |

What follows from them: a Tufthop takes 4 hand hits, 2 tool hits or 1 spear hit. A
Bramblebuck takes 10, 5 or 2. Hunting a Bramblebuck by hand takes at least 3.6 s of hits
while it flees, so the spear is worth making. Cooked meat brings 14 health to full with
three pieces.

### 6.3 Items, the block and recipes

Ids are append-only and pinned by `items.test.ts`, `blocks.test.ts` and `recipes.test.ts`.

| Id  | Name         | Kind                                              |
| --- | ------------ | ------------------------------------------------- |
| 268 | Raw meat     | food (heals `RAW_MEAT_HEAL`), stack 64            |
| 269 | Cooked meat  | food (heals `COOKED_MEAT_HEAL`), stack 64         |
| 270 | Antler       | material, stack 64                                |
| 271 | Tuft         | material, stack 64                                |
| 272 | Antler spear | weapon (damage `SPEAR_DAMAGE`), stack 1, no place |
| 21  | Tuft block   | block and item: solid, opaque, hand-speed soft    |

- `ItemDef` gets `food: { heal } | null` and `weapon: { damage } | null`. A weapon is not a
  tool: breaking with the spear counts as the hand.
- The tuft block breaks quickly by hand (like dirt, tool class none needed, yields
  itself), is not a light source and does not fall. Its texture is drawn by code in
  `tiles.ts` with the game's own palette (cream with darker tuft flecks, matching the
  Tufthop). It is in the Creative palette.
- Icons for the five items are drawn by code in `itemIcons.ts`: a reddish cut of meat, a
  browned one, a twig antler with leaf tips (the Bramblebuck's), a cream tuft and a spear
  with an antler tip on a stick.
- Recipes 22 `antler_spear` (workbench: 2 sticks + 1 antler), 23 `cooked_meat` (furnace:
  2 raw meat + 1 coal → 2), 24 `tuft_block` (none: 4 tufts → 1). All three unlock at level 1
  (`RECIPE_UNLOCKS`). The recipe list shows them in table order, after the chest.
- `checkTables` and the recipe table's checks know **hunt drops** as a source (6.8).

### 6.4 The action `hit` (`actions.ts`, `apply.ts`)

- **Action:** `hit { creature }`, where `creature` is an integer id as `CreatureSim` gives
  it (below 2⁵³). No other field; the damage comes from the record's selected slot.
- **`ActionContext.creatures?: CreatureReader`**: `get(id)` → `{ species, x, y, z, health,
dying } | null`, and (9C2) `within(id, eye, limit)` → whether any recent position lies
  within reach. Without it every `hit` is refused `gone`.
- **Checks in order:**
  - `invalid`: decoding.
  - `gone` (new reason, no HUD text): no such creature, or it is dying.
  - `reach`: the distance from the eye to the creature's box is more than `REACH +
REACH_TOLERANCE`.
  - `early`: `vitals.lastHitMs` is less than `ATTACK_COOLDOWN_MS −
ATTACK_COOLDOWN_SLACK_MS` ago (`Vitals` gets `lastHitMs`, not saved).
- **Accepted result:** `creature: { id, damage, killed, fromX, fromZ }` (the hitter's
  position for the knockback), `vitals` and, on a kill in Adventure, `player` with the drops
  added (`addItemsInOrder`, what does not fit is lost, `notices` for what went in, and
  `lost: true` when anything was lost, which the HUD shows as "Inventory full").
- **Adventure:** `damage` from `damageOf(selected item)`, `killed` when `damage ≥ health`.
  A hit clears `record.breaking`.
- **Creative:** `damage` is the creature's health (always `killed`), no drops, no event.
- **Progress:** a kill in Adventure gives the event `{ kind: 'hunt', species }`. A hit that
  does not kill gives none.
- **Pipeline rule:** `pipeline.test.ts` fails if the sim's `applyHit` is called anywhere
  but the sessions (`LocalSession`, `HostSession`) and the test tool.

### 6.5 The creature side (`CreatureSim`, `brain.ts`)

- The pooled `Creature` gets `health`, `hurtUntilMs`, `dyingUntilMs` and `panicUntilMs`.
  A creature appears with its species' health.
- **`sim.applyHit(id, { damage, killed, fromX, fromZ })`** on the sim's own clock:
  - lowers health;
  - sets a horizontal velocity of `CREATURE_KNOCKBACK` away from `(fromX, fromZ)` and
    `CREATURE_KNOCKBACK_UP` upward, then moved by `stepCreature` (so walls and cliffs
    hold: `canEnter` and the drop rule apply as for any move);
  - sets `hurtUntilMs` and `panicUntilMs`; the brain flees from the hitter's position until
    `panicUntilMs`, ignoring `fleeRadius`; the same group does not react;
  - on `killed`: the state `dying` for `CREATURE_DEATH_MS` (no movement, no thinking),
    then `remove(id, 'killed')`, which sets the respawn time of 9A.
- A dying creature is not targetable (`gone`) and still drawn.
- Determinism: the knockback and panic are pure functions of the hit and the sim's state;
  `creatureChecksum` covers health and the new times.
- No allocation per tick (`docs/phase-9a1-report.md`, AC3.4).

### 6.6 The screen (`Game`, `src/render/`, `src/ui/`)

- **Targeting:** each frame the screen casts the view ray once. It picks the nearer of the
  block hit (as today) and `pickCreature` over the drawn creature boxes within `REACH`.
  While a creature is the target, the block outline is hidden and the crosshair gets the
  class `on-creature` (a ring of the game's own design, drawn by CSS).
- **Attacking:** the break input (mouse, touch break button, pad trigger) on a creature
  submits `hit` at once and then every `ATTACK_COOLDOWN_MS` while held and still aimed at a
  creature. A held break on a block is not started, and one in progress stops when the aim
  moves to a creature. Creative too. A guest of a room with no creatures shown cannot
  target any.
- **On screen:** the hit creature's instances get a red tint for `CREATURE_HURT_FLASH_MS`
  and fall over (a roll of 90° about the walking axis over `CREATURE_DEATH_MS`). Both are
  instance attributes in `Creatures.ts`, so it stays one draw call per species.
- **Eating:** in Adventure with `health` on, the place input held with a food item selected
  runs the eat timer. The block is not placed (food is no block). A bar under the crosshair
  (the furnace bar's look) fills over `EAT_MS`. When full the screen submits `eat`, and
  the timer starts again while the input is held. Releasing, changing the slot, opening a
  screen or dying cancels it. At full health the bar does not start, and the HUD shows "You
  are not hurt" once per press.
- **Notices:** drops show as pick-up notices ("+1 Raw meat", "+4 Tuft"). The tracker and
  task notices work as for any task.

### 6.7 The action `eat` and healing (`src/health/`, `src/actions/`)

- **Action:** `eat { slot, item }`. `slot` is 0–35, and `item` is the item the screen
  showed.
- **Refusals in order:** `mode` (Creative), `invalid` (decoding, or `item` is no food),
  `missing` (the slot does not hold `item`), `healthy` (new reason, "You are not hurt": the
  record is at `HEALTH_MAX`).
- **Accepted:** one item is taken from the slot, and `heal(record, points)` in
  `src/health/health.ts` adds `healOf(item)` up to `HEALTH_MAX`. The regeneration timer is
  not touched. No progress event.
- `heal` joins `applyDamage` and `regenerate` as the places that give `health` a value; the
  pipeline rule of 9B is extended.

### 6.8 Chapter 6 and the static check (`src/progress/`)

New chapter `{ id: 6, title: 'Hunting' }`, in book order:

| Id  | Task                 | Type    | Target       | Count | XP  |
| --- | -------------------- | ------- | ------------ | ----- | --- |
| 22  | Hunt 4 Tufthops      | `hunt`  | species 1    | 4     | 35  |
| 23  | Hunt 2 Bramblebucks  | `hunt`  | species 2    | 2     | 35  |
| 24  | Make an antler spear | `craft` | Antler spear | 1     | 35  |
| 25  | Make 8 cooked meat   | `craft` | Cooked meat  | 8     | 35  |
| 26  | Make 4 tuft blocks   | `craft` | Tuft block   | 4     | 35  |

- **Task type `hunt`:** the event `{ kind: 'hunt', species }`, target a species id. One
  member of `TaskType`, one `case` in `advance`, one in `check.ts`, one bot skill
  (`src/progress/CLAUDE.md`, "Extension points").
- **XP and levels:** `LEVELS` stays. Chapter 6's XP goes beyond the last level; nothing is
  unlocked by it. Counts and XP are tuned with the bot.
- **Static check:** `HUNT_DROPS` (species → items, counts) is a source like
  `NATURAL_BLOCKS`. A `hunt` task is possible for a species with at least one habitat.
  The light rule is unchanged (animals live on the surface).
- **The book is the same version** (section 2). A finished book shows chapter 6 open after
  loading, and the Tasks tab, tracker and "Book complete" text follow from the tables.
- Static-check fixtures in `src/testing/startingTables.ts` stay as they are; new engine
  tests for `hunt` use their own small tables.

### 6.9 The bot (`src/bot/`)

- The bot gets a `CreatureSim` (natural planner, the world's seed and generator), stepped
  in bot time. During chapters 1–5 it is stepped too, but the bot ignores creatures there;
  9A's safe-zone measurement is unchanged.
- **Skill `huntOne(species)`:** walk to the nearest camp of the species (`campsIn` around
  the bot), wake it, then chase the nearest live creature: each bot step moves one cell
  towards it by the existing movement rules and advances the sim by that step's bot time.
  When within `REACH`, it submits `hit` every `ATTACK_COOLDOWN_MS` of bot time (selecting
  the spear, else a tool, else the hand). It gives up on one creature after 60 s of bot
  time and takes the next; a hunt task fails the run after 5 give-ups in a row.
- **`obtain`** knows hunt drops: an item with no natural block and no recipe whose source
  is a species is got by `huntOne` until the count is reached.
- **Eating:** the bot eats cooked meat when below `BOT_MIN_HEALTH + 6`, which also exercises
  `eat`. It is not a task.
- **Time model:** `BOT_TIME` gets `huntWalkFactor` if the chase needs one (recorded).
  Chase steps count as walking.
- **Targets** (`report.ts`, medians): total for chapters 1–5 30–45 minutes (unchanged);
  chapter 6 at most 12 minutes; no task above 5; no gap between level-ups above 8 (levels
  end before chapter 6).
- Slow tests: the book now completes with chapter 6 on seed 1337 balanced, generator 3 and
  4 (`bot.slow.test.ts`, `botV3.slow.test.ts`), no death, light invariant 0.

### 6.10 URL switch and test API

No new switch: hunting needs creatures, so `animals=` decides. Test pages have no animals
unless `animals=on`.

Test API (`docs/testing.md`):

- `aimAt(id)` turns the view to a creature's centre.
- `hit()` presses the break input once on the current target.
- `target()` returns `{ kind: 'block' | 'creature' | null, id? }`.
- `creatures()` rows gain `health` and `state` `dying`.
- `eat()` holds the place input for `EAT_MS` (in steps).

`step(n)` advances everything.

### 6.11 Rooms in 9C1

Until 9C2 is merged, nobody hunts in a room. `HostSession` passes no `creatures` in its
`ActionContext`, so every `hit` in a room, the host's own included, is refused `gone` and
changes nothing. The screens of a room (host and guests) keep `pickCreature` off, so they
submit no `hit` and show no ring. Eating works in rooms from 9C1 on: `eat` is a plain
record action, and the host applies it like any other (a guest's healed record arrives by
`record`). AC7.3 checks both.

### 6.12 Hunting in rooms (9C2)

- **Context:** `HostSession` passes `creatures` from `HostCreatures`, with `within`.
- **History:** `PositionHistory` keeps, per pool slot, the positions of the last
  `HIT_REWIND_MS` (600) at the creature tick rate (12 entries, allocated once with the
  pool). `within(id, eye, limit)` is true if the box at any kept position, or the current
  one, is within `REACH + REACH_TOLERANCE + HIT_REWIND_SLACK` (0.5). The host's own hits use
  the current position, as in single-player.
- **Kill credit:** the hit that brings health to 0 kills. Its actor gets the drops (by the
  usual `record` message) and the `hunt` event; the shared book counts it for the room. Two
  hits in the same host step are applied in arrival order; the second meets `gone`.
- **Guests' cooldown:** `hit` counts towards `rate`, and the cooldown check runs on the
  host's clock with the slack.
- **Protocol:** a creature row's `state` gains `hurt` (a tint, at most once per hit) and
  `dying` (the fall). Rows are sent at once on a hit (the next send for that guest, not
  waiting for `CREATURE_SEND_HZ`). `gone` follows after the death. A guest that misses the
  `dying` row sees the creature vanish, which is accepted.
- **Traffic:** with 4 players hunting one camp, creature traffic per guest stays within
  the 9A2 budget (8 kB/s), the room's total within 20 (AC9.5).
- **Guests' targeting** uses the drawn positions (300 ms late), which the history covers.
- **Eating** needs nothing new (6.11).

## 7. Acceptance criteria

### 9C1

**Model**

- **AC1.1** `attack.test.ts`: `damageOf` gives 1 for the hand, a block and a material, 2 for
  every tool of every tier, 5 for the spear. `HUNT_DROPS` gives the table of section 1.
  `checkHit` refuses beyond reach and inside the cooldown minus the slack.
- **AC1.2** `hit` is decoded and validated (ids, extra fields), refused `gone`, `reach`,
  `early` as 6.4 says, never mutates its inputs, gives the `hunt` event only on a kill in
  Adventure and none in Creative. A full inventory keeps what fits, sets `lost` and still
  kills. `pipeline.test.ts` guards `applyHit`.
- **AC1.3** `pickCreature` returns the nearest box along the ray within the distance, none
  behind the eye, and allocates nothing (a heap check like AC3.4 of 9A1). The screen picks
  a block in front of a creature over the creature, and the reverse.

**Creatures**

- **AC2.1** `applyHit`: health falls; the knockback moves the creature away from the hitter
  by `stepCreature` and never through a wall, into water or down more than
  `CREATURE_MAX_DROP`; it flees for `CREATURE_PANIC_MS` even when the hitter is beyond
  `fleeRadius`; a kill sets `dying`, removes it after `CREATURE_DEATH_MS` and refills its
  slot after the respawn time; a dying creature refuses hits (`gone`).
- **AC2.2** Determinism: the same hits on the same seed and path give the same
  `creatureChecksum`. The sim's tick still allocates nothing.

**Items, recipes and food**

- **AC3.1** `items.test.ts`, `blocks.test.ts`, `recipes.test.ts` pin the new ids. The three
  recipes are level 1. The tuft block breaks by hand and yields itself; the spear cannot be
  placed and breaks at hand speed.
- **AC3.2** `eat`: refusals as 6.7 says; raw meat heals 2, cooked 6, never above the
  maximum; one item is taken; the regeneration timer is unchanged. The pipeline rule for
  `health` includes `heal`.
- **AC3.3** The tile atlas and item icon checksums are re-pinned with the new tile and
  icons (deliberate, named in the report). The existing references do not change (AC7.2).

**Book**

- **AC4.1** `tables.test.ts` pins chapter 6 and tasks 22–26. `checkTables` passes with hunt
  drops and fails a test table whose `hunt` task names a species without a habitat.
- **AC4.2** A world with a finished book (`progress=all`) loads with chapter 6 open and no
  upgrade; a book in chapter 3 is unchanged.

**Screen** (`e2e/hunting.spec.ts`, `animals=on`, `health=on`, an Adventure test world near
the spawn camp)

- **AC5.1** Aim at a Tufthop (`aimAt`), hold the break input with the hand: four hits
  0.4 s apart kill it, it flashes and falls over, "+1 Raw meat" and "+4 Tuft" appear, and
  the inventory holds them. After the respawn time (`step`) the camp is full again.
- **AC5.2** With the spear, a Bramblebuck dies in two hits and the antler arrives. A block
  between the eye and the creature takes the break instead.
- **AC5.3** At 10 health, holding the place input with cooked meat selected for 1.2 s
  heals to 16; at full health the bar does not start and "You are not hurt" shows.
- **AC5.4** Creative: one hit removes a creature; the inventory is unchanged.
- **AC5.5** References: `hunt-target` (a Tufthop under the crosshair, ring shown, 1280 ×
  720), `hunt-hurt` (the red tint, frozen by `step`), `eat-bar` (the bar at half), and
  `item-icons-hunting` (the inventory with the five items and the tuft block). Each is
  looked at and judged against hard rule 1 in the report.
- **AC5.6** The console stays clean; draw calls with creatures are unchanged (one per
  species) during a hit and a death.

**Bot and balance**

- **AC6.1** Step 1's measurement: on each of the 12 worlds the nearest Tufthop and
  Bramblebuck camps from the spawn, recorded in the report; every world has one of each
  within 256 blocks, or the plan's fallback applies (section 13).
- **AC6.2** `bot.slow.test.ts` and `botV3.slow.test.ts`: the book completes with chapter
  6, no death, lowest health ≥ `BOT_MIN_HEALTH`, light invariant 0, every recipe crafted
  at least once.
- **AC6.3** `scripts/progressRun.ts`: the targets of 6.9 hold (medians), printed with a
  "Hunting" section (hunts per task, give-ups, hits per kill, eats).

**Nothing else changes**

- **AC7.1** `npm run check` and `npm run build` pass with zero warnings.
- **AC7.2** Every existing reference screenshot stays unchanged without regeneration.
- **AC7.3** In a room before 9C2: a guest's `hit` is refused `gone` and changes nothing;
  `eat` by a guest heals through the host (`e2e/mpRooms.spec.ts`, one check).
- **AC7.4** The bench `animals` scenario: frame time within its 9A1 limit; no new draw
  call.

**Documentation**

- **AC8.1** Section 12 is done; the report exists with the feel values of 6.2, the step 1
  measurement, the bot numbers and the hard rule 1 check.

### 9C2

- **AC9.1** `history.test.ts`: `within` accepts a hit against a position up to
  `HIT_REWIND_MS` old and refuses one older; the history allocates nothing per tick.
- **AC9.2** `huntNet.test.ts` (a host and two guests in Node): a guest's hit on a
  creature that has moved 1.5 blocks since the guest's view is accepted; one on a position
  older than the rewind is refused `reach`. The killing hit's actor gets the drops; the
  other gets none. Two kills in one step: the second is `gone`.
- **AC9.3** Kill credit and the book: a guest's kill counts for the shared book, and every
  member sees the task notice.
- **AC9.4** Guests see `hurt` and `dying`: the tint and the fall play on a guest's screen
  (`e2e/mpHunting.spec.ts`, host and guest pages).
- **AC9.5** Traffic test: four players hunting one camp for 30 s stay within 8 kB/s of
  creatures per guest and 20 in all.
- **AC9.6** Cooldown: a guest's hits faster than the cooldown minus the slack are refused
  `early`; `rate` still applies.
- **AC9.7** The existing mp specs pass; the console stays clean.
- **AC9.8** Docs: `src/hunting/CLAUDE.md` "Rooms", one pointer in `src/net/CLAUDE.md`,
  the report with "For the Pi side".

## 8. Test strategy

- **Unit (Node):** damage, drops, the ray, the action and its refusals, the creature side
  (scripted hits on test camps), food and `eat`, the book and the static check, the eat
  timer, the pipeline rules.
- **Solo file:** none planned. If the hit path shows in a profile, a solo bound like 9B's
  is added and recorded.
- **Slow files:** the bot tests (AC6.2).
- **Script:** `scripts/progressRun.ts` "Hunting" (AC6.3); `scripts/campStats.ts` for step
  1 (AC6.1).
- **Browser specs:** 9C1 `e2e/hunting.spec.ts` and its references, the one check in
  `e2e/mpRooms.spec.ts`; 9C2 `e2e/mpHunting.spec.ts`. Run with `MC_CONTAINER_GPU_STALL=1`
  and alone. New specs land in the last shard of their kind; CI rebalances only if the time
  budget says so.
- **Old tests:** existing references must not change (AC7.2). The atlas grows by one tile;
  if a reference changes because of it, the layout of the atlas is the bug (append the
  tile where existing tiles keep their place), not a reason to regenerate.

## 9. Device tests

None planned (the testing principle). The feel values are the constants of 6.2, recorded
in the 9C1 report. Performance is secured by the bench scenario `animals` (AC7.4) and the
allocation checks.

A session may add one test only if the owner's answer is needed to unblock a concrete
decision. It must start at once (for example `?animals=on&health=on` near the spawn camp)
and name that decision.

## 10. Implementation steps

Each step ends with `npm run check`, `npm run build`, the affected specs, a commit and a
push.

### 9C1

1. **Measure first:** with `scripts/campStats.ts`, the nearest camp of each species from
   the spawn on the bot's 12 worlds (AC6.1). Check how the current decoder treats an unknown
   block id in a chunk record and record it (section 2).
2. **Scaffolding:** `src/hunting/` with the purity rule, coverage and its `CLAUDE.md` stub;
   items 268–272, block 21, recipes 22–24, unlocks, icons and the tile (AC3.1, AC3.3).
3. **The creature side:** health, `applyHit`, knockback, panic, dying (AC2.x).
4. **The action `hit`**, `ActionContext.creatures`, `LocalSession` and `CreatureShell`
   wiring, `Vitals.lastHitMs`, the pipeline rule (AC1.1, AC1.2).
5. **Food:** `heal`, the action `eat`, the eat timer (AC3.2).
6. **The screen:** `pickCreature`, targeting, the crosshair ring, attacking, the tint and
   the fall, the eat bar, the test API (AC1.3, AC5.x, AC7.3).
7. **Chapter 6:** tables, `hunt` type, static check (AC4.x).
8. **The bot:** the sim in the bot, `huntOne`, `obtain` by hunting, eating, the report and
   the tuning of counts and XP (AC6.2, AC6.3).
9. **Bench and references:** the `animals` scenario (AC7.4), the new references, the
   unchanged old ones (AC7.2).
10. **Docs, report and PR:** section 12, `docs/phase-9c1-report.md`, the hard rule 1 check,
    the PR (AC8.1). Watch it until merged.

### 9C2

1. `PositionHistory` and `within` (AC9.1).
2. `HostSession` with `creatures`, hits from guests, kill credit, cooldown on the host's
   clock (AC9.2, AC9.3, AC9.6).
3. The protocol's `hurt` and `dying` rows; the guest's drawing (AC9.4).
4. Traffic test (AC9.5); `e2e/mpHunting.spec.ts` and the affected mp specs (AC9.7).
5. Docs, `docs/phase-9c2-report.md`, the PR (AC9.8). Watch it until merged.

## 11. For the owner and for the Pi side

- **Owner:** nothing to test (section 9). Each part ends with one PR to merge.
- **Pi side, 9C1:** no save format change, but worlds saved by 9C1 can hold the new block
  id 21 and items 268–272. After a rollback of the Pi's main build, items show as "Unknown
  item"; what an older build does with block 21 is measured in step 1 and stated in the
  report. Records in room messages carry the new item ids, so host and guests need the same
  build (the build id ensures it). No new build variables, packages or lazy chunks.
- **Pi side, 9C2:** the room protocol changes (creature row states, `hit`). Nothing else
  is new. The 9C2 report confirms this under "For the Pi side", without addresses.

## 12. Documentation

**By 9C1:**

- A status row; `src/hunting/` in the pure list; a line in "Where the rules are" for
  `src/hunting/CLAUDE.md`; the Phase 9 "Open" line (9C built in part).
- `src/hunting/CLAUDE.md`: the attack, targeting, the creature side, drops, food and `eat`,
  the bot's hunting skill, the test API pointer.
- One pointer line each in `src/creatures/CLAUDE.md`, `src/health/CLAUDE.md` (`heal`),
  `src/actions/CLAUDE.md` (`hit`, `eat`, reasons `gone`, `healthy`), `src/items/CLAUDE.md`
  (food, weapon), `src/progress/CLAUDE.md` (`hunt`, chapter 6, hunt drops) and
  `src/bot/CLAUDE.md` (hunting, the split targets).
- `docs/testing.md`: the new test API calls.

**By 9C2:** a status row, `src/hunting/CLAUDE.md` "Rooms", one pointer line in
`src/net/CLAUDE.md`.

## 13. Risks and fallbacks

- **No Bramblebuck camp near the spawn on some worlds** (trees "Few", flat). Fallback, in
  this order, recorded: the bot walks further (the 192 loot-trip radius, then 256); if a
  world still has none, task 23 counts only on worlds that have one and the bot run on that
  world ends after task 22 with "no habitat", which the slow tests and the report accept for
  that world only. No change to camp placement (out of scope).
- **The chase never ends** (an animal stuck in a corner the bot cannot reach, or water).
  The 60 s give-up and the next creature; 5 give-ups fail the run with the position, which
  is a bug to fix in the bot, not in creatures.
- **Knockback pushes a creature off a cliff or into water.** It moves by `stepCreature`
  with `canEnter`, which never allows either; AC2.1 tests a hit at a cliff edge and a
  shore.
- **Targeting feels sticky** because creature boxes are small and move. The ray uses the
  drawn box grown by 0.1 on each side (`CREATURE_PICK_MARGIN`), recorded.
- **Old references change** through the atlas or a leaking crosshair class. That is a bug
  (section 8), not a reason to regenerate.
- **The chapter 6 time target fails** with honest counts. Tune counts and XP first (the
  tables), then `BOT_TIME.huntWalkFactor`; record the rounds as in Phase 8 A1.
- **9C2: a guest's view far behind** (a lag spike over 600 ms). Its hits are refused
  `reach` and nothing breaks; the history length is a constant to raise if the report's
  measurement shows refusals in the normal mp specs.
- **Docs budget:** all rules in `src/hunting/CLAUDE.md`; pointers only elsewhere.
