# Phase 9 part A plan – Life (creatures, camps, two peaceful species)

Read `CLAUDE.md`, `src/world/CLAUDE.md`, `src/world/generation/CLAUDE.md`,
`src/player/CLAUDE.md`, `src/render/CLAUDE.md`, `src/bench/CLAUDE.md`, `src/bot/CLAUDE.md`,
`src/game/CLAUDE.md`, `e2e/CLAUDE.md` and `docs/testing.md` first. For 9A2 also read
`src/net/CLAUDE.md` and `docs/architecture.md`, "Network overlay and traffic". Then read
the "Decisions and deviations" of these reports: `docs/phase-1-report.md` (physics),
`docs/phase-6d-report.md` (the figure), `docs/phase-6e-report.md` (relayed poses, the
`players` scenario), `docs/phase-8b2a-report.md` (shafts, spawn, budgets) and
`docs/phase-8b3b-report.md`.

Phase 9 "Life and combat" adds animals, health, hunting, enemies and guarded mine shafts
in five parts: 9A life, 9B health, 9C hunting, 9D first enemies, 9E guarded shafts. This
plan covers **9A only**. It is split into two parts. Each has its own implementation
session, branch and pull request:

- **9A1, creatures in single-player:** the creature core, camps, two species, the figure,
  the bench scenario, the URL switch and the safe-zone measurement. Branch: the one
  assigned to the cloud session, else `phase-9a1-creatures`.
- **9A2, creatures in rooms:** the host simulates, guests interpolate. Branch: the
  assigned one, else `phase-9a2-creatures-rooms`. It starts from `main` with 9A1 merged.

The sessions are autonomous: do not ask the owner questions. Where this plan leaves a
detail open, choose the simplest option consistent with it. Record the choice in the
part's report (`docs/phase-9a1-report.md` or `docs/phase-9a2-report.md`), section
"Decisions and deviations".

Tests name their criterion in the title as "Phase 9A1 AC3.2" or "Phase 9A2 AC2.1". No
device tests are planned (section 9).

## 1. Goal

Worlds get **life**. **Camps** are fixed spawn points derived from the seed at runtime,
the way shafts and chests are, with no new generator version. Each camp holds a small
group of peaceful animals of one species. The animals idle, wander near their camp, keep
away from players, step up one block, and never enter water or walk off cliffs.

There are two species of the game's own design:

- **Tufthop:** small, hops, lives on open grass.
- **Bramblebuck:** tall, walks, lives at forest edges.

Only camps near a player are simulated; the others sleep and cost nothing. Creatures are
never saved. Reloading refills every camp. A creature that is removed comes back at its
camp after a respawn timer, which 9C will use for hunting. In a room (9A2), the host
simulates and decides everything; guests see interpolated positions with bounded traffic.

The foundation must carry 9B–9E without a rewrite. These ideas are built now, used only
by peaceful entries for the moment, and covered by tests:

- fixed spawn points
- the leash and reset
- respawn timers
- difficulty rings around the spawn, with a **safe zone** (ring 0) measured by the goal bot
- a spawn condition field per species

## 2. Findings of the planning session

- **Most of the cost is in multiplayer.** Single-player creatures add no saved data, no
  actions and no protocol. Rooms need a new message type, an interest set per guest and a
  traffic budget. The host also has to simulate camps near guests far away whose chunks it
  has not loaded. That is the reason for the split into 9A1 and 9A2 (section 4, change 1).
- **Creatures are not actions.** The action layer covers changes to blocks, slots and
  inventory that are written into saves. In 9A, creatures change neither. They are
  simulation state, like the time of day: the screen's session steps them (9A1) and the
  host steps them (9A2). 9C (hunting) adds an action that targets a creature by id, so
  creature ids must be stable within a session: a camp id plus a slot.
- **Draw calls are the phone risk; simulation is not.** Each player figure costs two draw
  calls. Drawn the same way, 32 creatures would cost 64. Instead, one `InstancedMesh` per
  species, with the limbs turned in the vertex shader (the trick the player figure uses),
  costs **one draw call per species whatever the count**, so two in 9A. Simulation is a
  few block reads per creature per tick. At a 20 Hz creature tick (6.4) and a hard cap of
  32, it is far below the chunk work.
- **Creatures must be lit by the world.** Without the world's light they would glow at
  night and inside caves. Each instance therefore carries its cell's sky and block light,
  and the shader uses the chunk shader's light function and uniforms. A creature then looks
  like the ground it stands on.
- **The existing references stay valid only if test pages have no animals.** The world
  menu's worlds in specs are opened on `?test=1` pages, so `test=1` must switch animals
  off for every world on the page, not only for the automatic test world (6.9).
- **Camps need terrain data, not blocks, to be placed, and blocks to be filled.** Placement
  and habitat are read from `TerrainSource` (`heightAt`, `isGrass`, `isUnderWater`,
  `treeAt`), which is pure from the seed and the same on every screen, and available for
  generators 1–4. Where a creature stands when it appears is checked against the current
  blocks, so a player's buildings are respected.
- **The safe zone can be proven now.** The goal bot already plays the main thread (up to
  iron and torches) on 12 worlds. If it records how far from the spawn it ever stands or
  breaks, that gives a measured radius before any hostile camp exists. 9D then only adds
  hostile entries; the rule that no hostile camp lies inside ring 0 is already tested.
- **Root `CLAUDE.md` was near its limit** (23.5 KB of 25). The planning session moved text
  out (section 12), so 9A1 has room for its rows.
- **Pi side:** `sync/status.md` of the Pi repository (read only) shows nothing pending that
  this part depends on.

## 3. Decisions made with the owner

1. **Split** into 9A1 (single-player) and 9A2 (rooms), like 8A1 and 8A2.
2. **All worlds, both modes:** animals live in Adventure and Creative worlds of every
   generator 1–4, old saves included. There is no setting. Test pages and the bench have no
   animals unless a URL parameter asks for them.
3. **Species:**
   - **Tufthop:** small, 0.6 × 0.6 × 0.6. A round cream body with two long upright ears
     with dark tufts. It moves in hops, in groups of 3–5 on open grass.
   - **Bramblebuck:** tall, 0.9 wide and 1.5 high. Slender, with four long legs, a
     moss-green back and branching twig antlers with leaf tips. It walks, in groups of 2–3
     at forest edges, and flees from further away.
4. **No task-book change** in 9A. The book stays at version 2; 9C brings the creature
   tasks.
5. **Safe zone measured in 9A1:**
   - The bot records its maximum distance from the spawn.
   - `SAFE_RADIUS` is set from that measurement.
   - A test asserts that no camp of a hostile species lies inside it.
6. **Pass-through:** players and animals never collide, and animals avoid players by
   behaviour. A block may be placed into an animal's cell; the animal is moved out (6.4).
7. **Device-test housekeeping is done by the planning session**, committed with this plan
   (section 12).

## 4. Changes to the original scope

The owner's starting prompt was a proposal. Agreed changes:

1. **9A is split into 9A1 and 9A2.** Reason: rooms carry most of the risk (protocol,
   interest sets, traffic, camps near guests far from the host). Phase 8 split the same
   way. The network design is fixed in this plan (6.11), so 9A1 does not block it. Until
   9A2 is merged, a room shows no creatures on any screen.
2. **Animals in every world, both modes, every generator** (owner decision 2). Reason: it
   is the simplest rule and needs no setting. A later hostile species can still be limited
   to Adventure through its spawn condition.
3. **The "meet an animal" task is left out.** Reason: it is not nearly free. It would need
   a new task type and event, book version 3 with an upgrade rule, a static-check case, a
   bot skill and new tuning.
4. **Addition: the safe zone is measured and enforced in 9A1** (owner decision 5). Reason:
   it makes the Phase 9 design principle ("the main thread stays completable without
   combat") testable before the first enemy exists.
5. **Contact is pass-through** (owner decision 6). Reason: it is the cheapest option. It
   leaves player physics unchanged and avoids conflicts in rooms, where every player moves
   on its own screen.
6. **Housekeeping moved into the planning session** (owner decision 7). Reason: it is
   docs only and needs no decision during implementation.

## 5. Out of scope (do not build)

- Health, damage, attacking, death, drops, food or hunger.
- Hostile creatures, aggro or threat. The data fields that carry them later (`hostile`,
  rings, `condition`, the leash) are built and tested with peaceful entries and test
  tables only.
- Saving creatures or respawn timers in any form; changing the save format; changing the
  generator version.
- Taming, breeding, feeding, leading, riding, sounds, particles or name tags over
  creatures.
- Task-book chapters or tasks, XP for creatures, and a radar or map kind for creatures or
  camps.
- Creatures in caves, mine shafts or water. Camps are on the surface only.
- Collision between players and creatures, or creatures pushing each other.
- Web Workers.
- New entries in the device-test lists, other than any that meet the testing principle
  (section 9); none is planned.

## 6. Specification

### 6.1 A new pure directory `src/creatures/`

`src/creatures/` is pure core: no `three`, `peerjs` or DOM, no `Math.random` or
`Date.now`, and it is in the coverage scope. 9A1 adds it to these places:

- the ESLint purity rule
- the pure list in the root `CLAUDE.md`
- `pipeline.test.ts`, if that test lists pure directories
- `vite.config.ts` coverage

It gets its own `src/creatures/CLAUDE.md`, which holds all of 9A's rules, including
9A2's network rules. 9A2 does not grow `src/net/CLAUDE.md` (7.5 KB) or
`src/world/generation/CLAUDE.md` (7.6 KB) by more than a pointer line each.

Files (names are a guide):

- `species.ts`: the species table, conditions, rings
- `camps.ts`: camp derivation and habitat
- `creaturePhysics.ts`
- `brain.ts`
- `CreatureSim.ts`: the pool, sleep and wake, the cap, respawn
- `creatureModel.ts`: the box layout of each species as data
- `checksum.ts`

### 6.2 Species table (`species.ts`)

`SPECIES` is an append-only table of plain data. Ids are written into actions and
messages, so they are pinned by `species.test.ts` and never renumbered or reused:
**1 Tufthop, 2 Bramblebuck**. 0 is "none". An unknown id received from a newer build is
ignored, never thrown on. Fields:

- `id`, `name`
- `box: { width, height }`
- `gait`: `'hop' | 'walk'`
- `walkSpeed`, `fleeSpeed`
- `fleeRadius`, `calmRadius`: flee when a player is within `fleeRadius`; stop fleeing
  beyond `calmRadius`
- `leash`: the wander radius around the camp centre
- `group: { min, max }`
- `habitat`: `'meadow' | 'forestEdge'`
- `hostile: false`
- `rings: { min, max }`
- `condition`: a `SpawnCondition`
- `respawnMs`

**`SpawnCondition`** is a tagged union with one member in 9A, `{ kind: 'always' }`.
`conditionHolds(condition, ctx)` takes `{ timeOfDay, skyLight, blockLight, mode }` and
returns a boolean. A later member (`night`, `dark`, `adventureOnly`) is one union member
and one `case`, with no change to the camp logic. The design principle says hostile
creatures spawn independent of time and light; the field exists for species that need a
condition later.

**Rings:**

- `ringOf(distanceFromSpawn)` gives ring 0 inside `SAFE_RADIUS`, then one ring per
  `RING_WIDTH` blocks.
- A camp gets a species only if its ring is within that species' `rings`.
- **Rule (tested):** every species with `hostile: true` has `rings.min ≥ 1`. The test runs
  on the real table, where it is trivially true, and on a test table with a hostile entry,
  which proves that `campsIn` never places that entry inside `SAFE_RADIUS`.

Starting values. They are feel values, chosen conservatively, kept as constants in the
table and recorded in the report:

| Value             | Tufthop   | Bramblebuck |
| ----------------- | --------- | ----------- |
| box w × h         | 0.6 × 0.6 | 0.9 × 1.5   |
| walk / flee (b/s) | 1.6 / 3.6 | 1.4 / 4.8   |
| flee / calm       | 4 / 8     | 9 / 16      |
| leash             | 10        | 14          |
| group             | 3–5       | 2–3         |
| habitat           | meadow    | forestEdge  |
| rings             | 0–∞       | 0–∞         |
| respawn           | 120 s     | 180 s       |

Player walking speed is 4.3 b/s and sprinting 5.6 b/s, so a player can always catch up;
that matters for 9C.

### 6.3 Camps (`camps.ts`)

- **Grid:** one candidate per `CAMP_CELL` × `CAMP_CELL` (48) at `CAMP_CHANCE` (0.5). Its
  centre is hashed inside the cell (`hash2(deriveSeed(seed, SALT_CAMPS), cellX, cellZ)`).
  A candidate becomes a camp if a species fits its habitat and ring. Of those that fit,
  one is chosen by a hashed weighted pick (`weight` field, 1 each).
- **Habitat tests** read only `TerrainSource`:
  - Both habitats need: the centre `isGrass`, not under water, no cell under water within
    3, and heights within 2 over a 5 × 5 sample around the centre.
  - `meadow` also needs no `treeAt` within 4.
  - `forestEdge` also needs at least one `treeAt` within 4–8 and none within 2.

  On generator 3 and 4, `isGrass` is already false on carved and shaft columns, so camps
  never sit on cave mouths or shafts.

- **Spawn camp:** like the spawn shaft. It is the first meadow candidate on rings 12–64
  (step 4) from the spawn, at a hashed angle, and always a Tufthop camp. Grid camps within
  24 of it are left out. This guarantees animals in the safe area by the start, and gives
  tests a reliable target.
- **Camp id:** a stable number from the cell, or 0 for the spawn camp. Creature id is
  `campId * 8 + slot`, an integer that is JSON-safe (cells are bounded by the world's
  coordinate range; the report states the bound).
- **API:**
  - `campsIn(seed, gen, spawn, minX, minZ, maxX, maxZ, out)` appends `Camp { id, x, z,
species, ring, count }` in a fixed order, without generating blocks.
  - Camps are cached per cell in a bounded map.
- **Frozen enough:** camps are not saved, so changing their tables later only moves
  animals. Still, `CAMP_CHECKSUMS_1337` pins the camps within 256 of the spawn for one
  world per generator (1–4, balanced, few trees), so a change is never accidental. A
  deliberate change updates the checksums and says why in its report.

### 6.4 Physics and terrain rules (`creaturePhysics.ts`)

Creatures do not use `stepPlayer`, so player physics stays untouched. `stepCreature` is
its own box step, with no allocation per call:

- gravity (`GRAVITY`, `MAX_FALL_SPEED`) and axis-by-axis collision against
  `CreatureWorld.isSolidAt`, which uses `BLOCK_SOLID`: leaves are solid for creatures
- the species' box

`CreatureWorld` has `isSolidAt`, `isWaterAt` and `isLoaded(cx, cz)`. A cell in an
unloaded chunk counts as solid, so a creature never walks into one.

**Terrain rules.** The brain asks `canEnter(from, to)` before it moves into a new column:

- **Step up:** at most one block. A walker steps up automatically; a hopper jumps.
- **Water:** never into a column whose feet or below-feet cell is water. A creature that
  ends up in water (a player poured it) swims to the nearest dry standing cell within 4,
  else despawns with its respawn timer.
- **Cliffs:** never into a column whose ground is more than `CREATURE_MAX_DROP` (2) below
  its feet. A fall caused by a broken block is allowed.
- **Head room:** box height rounded up to free cells.

**Inside a block:** if a placed block intersects a creature's box, it is moved up to the
first free standing cell within 2, else to the nearest free cell of its camp. Failing
both, it despawns with its respawn timer. This happens on the next tick; no action is
refused.

### 6.5 Behaviour (`brain.ts`)

States: `idle`, `wander`, `flee`, `return`. Decisions are made at `CREATURE_THINK_HZ` (4),
movement at every creature tick. Randomness comes from a per-creature `mulberry32` seeded
from `(seed, creatureId, life)`, where `life` counts respawns. The same inputs always give
the same path.

- **idle:** stand 2–6 s and turn the head now and then. Then wander, or idle again.
- **wander:** walk to a hashed standing point within `leash` of the camp centre that
  `canEnter` allows, at `walkSpeed`. Give up after 8 s or when blocked twice.
- **flee:** when the nearest player is within `fleeRadius`, move away from that player
  at `fleeSpeed`, choosing the best of 8 directions that `canEnter` allows. Return to idle
  beyond `calmRadius`. A flee may leave the leash by up to 6.
- **return:** if beyond `leash + 6` and not fleeing, walk back to the centre. This is the
  leash and reset that 9D's hostile creatures reuse: when they lose their target, they go
  home.

Players are passed in as plain positions. In 9A1 that is the screen's own player; in 9A2,
every member of the room. A player who is flying in Creative counts the same as one who
is walking.

### 6.6 The simulation (`CreatureSim.ts`)

- **The tick:** `CreatureSim.step(nowMs, players, world)` is called once per
  `CREATURE_TICK_STEPS` (3) fixed steps, which is 20 Hz inside the 60 Hz loop. It keeps
  the previous and current position and yaw of each creature. The renderer interpolates
  between them by `(stepsSinceTick + alpha) / 3`, so the fixed-timestep invariant holds.
- **Storage:** creature state lives in typed arrays of capacity `CREATURE_CAP` (32):
  struct of arrays (x, y, z, vx, vy, vz, yaw, state, species, id, timers, gait phase).
  There is no allocation per tick.
- **Sleep and wake:**
  - A camp wakes when a player is within `CAMP_WAKE_RADIUS` (48) of its centre and every
    chunk within its `leash` is loaded.
  - It sleeps beyond `CAMP_SLEEP_RADIUS` (64), or when one of those chunks unloads. Its
    creatures are then dropped.
  - Camps are looked up when a player crosses a chunk border, not every tick. A sleeping
    camp costs nothing per tick.
- **Waking:** a camp fills to its `count` with creatures whose respawn time has passed.
  Each appears on a hashed free standing cell within 4 of the centre, checked against the
  current blocks (no water, head room); if none fits, it appears at the next waking.
- **Cap:** if waking would exceed `CREATURE_CAP`, the nearest camps (to any player) wake
  first. A camp that does not fit waits; it never wakes half-filled.
- **Respawn:** `remove(id, reason: 'despawn' | 'killed')` sets the slot's respawn due time
  to `nowMs + respawnMs`. The time is sim time, so a paused game pauses it. Due times live
  in a map for the session only and are never saved. A reload refills every camp.
  9C calls `remove(id, 'killed')`; 9A uses it only for the despawn rules and in tests.
- **Determinism:** `creatureChecksum()` hashes all active state (positions rounded to 1e-3).
  The same seed, generator, blocks and player path always give the same checksum.
- **Read API** for the shell and 9A2: `active()` iterates without allocating; `get(id)`;
  `camps()` for F3 and the test API.

### 6.7 The figure (`creatureModel.ts`, `src/render/Creatures.ts`, `textures/creatureTexture.ts`)

**Model** (pure data). Each species is a list of boxes in texels (16 per block), with a
pivot and a role (`body`, `head`, `legFL`…, `ear`, `antler`):

- **Tufthop:** round body, head, 2 ears with tufts, 2 short hind legs. Its gait is a hop:
  the whole body arcs, the ears trail.
- **Bramblebuck:** slender body, long neck and head, 4 legs, antlers made of 3–5 thin
  boxes. Its gait is a walk: legs swing by distance walked, the head bobs.

The proportions and silhouettes are the game's own. They must not resemble any animal of
a known block game. The report says so, with a look at `creature-sheet`.

**Texture:** `creatureTexture.ts` follows the pure-core rules, like `figureTexture.ts`.
It paints both species into one 64 × 64 atlas, seeded and deterministic, with noise
shading so the colours are not flat. Its checksum is pinned in `creatureTexture.test.ts`.
It is added to the purity list in root `CLAUDE.md` next to `figureTexture.ts`.

**Rendering:** `Creatures.ts` holds one `InstancedMesh` per species (shared geometry from
the model and one material on the atlas). Per-instance attributes:

- position and yaw, interpolated
- gait phase and amplitude
- head yaw
- light: sky and block, 0–1, of the creature's feet cell, updated per tick

The vertex shader turns the parts about their pivots and applies the chunk shader's light
function (same uniforms: daylight, `uMinLight`, `TORCH_TINT`). The rest:

- `frustumCulled` is off; instances beyond `CREATURE_DRAW_DISTANCE` (48) are not written.
- The instance count is the number of active creatures of the species.
- **At most two draw calls in 9A whatever the count**, none when there is no creature.
- No shadow, no name tag, no outline. The crosshair raycast ignores creatures in 9A.

**Motion** is pure: `creatureMotion.ts` turns distance moved and state into gait phase and
amplitude, like `FigureMotion`, with no allocation. A snap (moved more than 4 blocks in
one tick) resets the phase.

### 6.8 The shell (`Game.ts`, `config.ts`)

- `Game` owns one `CreatureSim` per open world while the session is a `LocalSession`.
  It steps the sim after the player physics, every third step, with the player's
  position and a `CreatureWorld` over `World`.
- **In 9A1**, there is no sim when the session is a room (host or guest). Opening a room
  drops all creatures; closing it rebuilds the sim, which refills camps.
- The bench steps creatures only in its scenario (6.10).
- **F3 row:** `Creatures 7 / 32 · camps 3 awake`, shown only while a sim exists.
- **Constants** in `config.ts`:
  - `CREATURE_CAP`, `CREATURE_TICK_STEPS`, `CREATURE_THINK_HZ`, `CREATURE_MAX_DROP`,
    `CREATURE_DRAW_DISTANCE`
  - `CAMP_CELL`, `CAMP_CHANCE`, `CAMP_WAKE_RADIUS`, `CAMP_SLEEP_RADIUS`
  - `SAFE_RADIUS`, `RING_WIDTH`
  - The species values stay in `SPECIES`.

### 6.9 URL switch and test API (`urlParams.ts`, `testApi.ts`)

- **`animals=`** takes `on`, `off` or `1`–`64`. A number is the cap for this page, for
  bench and load tests.
  - Default: `on` for a page without `test=1`; `off` on every `test=1` page, for the
    automatic test world, menu worlds and the bench alike.
  - `animals=on` on a test page turns them on with the normal cap.
- **Test API** (documented in `docs/testing.md`):
  - `creatures()`: `{ id, species, camp, x, y, z, state }[]`
  - `camps(radius?)`: `{ id, species, x, z, ring, awake, count }[]`
  - `spawnCamp(species, x, z, count)`: a test camp at a position, id ≥ 2³⁰, and only
    through the test API or the bench
  - `removeCreature(id)`: despawn with a respawn timer
  - `creatureChecksum()`
  - `creatureSheet()`: all species from four sides, still, like `figureSheet()`
  - `step(n)` already exists and advances creatures too.

### 6.10 Bench scenario `animals` (`src/bench/scenarios.ts`)

- A new scenario, `animals`, version 1, in the bench's Creative world (seed 1337,
  generator 1). `BENCH_SUITE_VERSION` goes to 6, and `scenarios.test.ts` pins it.
- `Scenario.animals = BENCH_CREATURES`, which equals `CREATURE_CAP` (32). During `settle`
  the runner calls `BenchHost.fillCreatures(n)`. That places test camps along the `walk`
  route, so all 32 creatures are active and most are in view.
- The input is `walk`, with the view turning as in `radar`. When the scenario ends, the
  creatures are dropped and the next block starts without them.
- Every other scenario runs with no sim (`animals=off` behaviour), so their numbers stay
  comparable with older runs.
- The `perf-run` issue gets the new row by itself.

### 6.11 Creatures in rooms (9A2)

- **The host decides.** `HostSession` owns the `CreatureSim`. It steps it on its frames,
  or from its message handlers when it has no frames, the same way it relays poses. The
  players passed in are every member's last pose. The sim's `CreatureWorld` reads through
  `FarReader` wherever a chunk is not loaded on the host. A camp wakes near any member.
  "Every chunk within its leash is loaded" then means loaded on the host or on the guest
  who woke it (the guest's loaded set is not known to the host, so: within that guest's
  render distance, from `hello`).
  - If waking would push `FarReader` past `AUTHORITY_CACHE_CHUNKS`, the camp waits.
  - `HostSession.local` gives the host's own screen the same sim to draw.
- **Message `creatures`:** `{ t: 'creatures', tick, c: [[id, species, x, y, z, yaw,
state], …], gone: [id, …] }`.
  - Positions are integer centimetres; yaw is an integer of 1/256 turn.
  - `state` is the brain state, for the gait.
  - The message is sent to each guest at `CREATURE_SEND_HZ` (5), holding only creatures
    within `CREATURE_GUEST_RADIUS` (48) of that guest that changed since the last send to
    it.
  - `gone` lists ids that left its interest set or were removed.
  - The decoder validates like the other host messages (`protocol.ts`).
  - `welcome` carries the current interest set.
- **The guest** keeps a `CreatureBuffer` (like `PoseBuffer`) and draws at
  `CREATURE_INTERP_DELAY_MS` (300, about 1.5 send intervals). It never simulates. A
  creature not refreshed for 2 s is dropped. Reconnecting starts empty and fills from
  `welcome`.
- **Closing a room:** the host's sim goes on as a local one; a guest's ends with its
  session.
- **Traffic:** creatures are counted by the existing `TrafficMeter`. The F3 network rows
  stay as they are; the F3 creature row on a guest shows `Creatures 7 (host)`.
- The protocol changes, so host and guests must run the same build (`hello` already
  checks `build`).

## 7. Acceptance criteria

### 9A1

**Species and rings**

- **AC1.1** `species.test.ts` pins ids 1 and 2, their names and every field type. An
  unknown species id is ignored by every reader.
- **AC1.2** `conditionHolds` handles every union member (only `always` in 9A). `ringOf`
  gives 0 inside `SAFE_RADIUS`, then one ring per `RING_WIDTH`.
- **AC1.3** With a test table holding a hostile species with `rings.min = 0`, the table
  check fails. With `rings.min = 1`, `campsIn` over 40 worlds never puts it inside
  `SAFE_RADIUS`.

**Camps**

- **AC2.1** `campsIn` is deterministic and independent of the query window and order.
  The camps of overlapping windows agree. `CAMP_CHECKSUMS_1337` pass for generators 1–4.
- **AC2.2** The test set is 40 worlds: seeds 1, 1337, 42 and 2024, each with balanced,
  flat and hilly on generators 2–4, plus generator 1.
  - Every world has a Tufthop spawn camp 12–64 blocks from the spawn.
  - At least 30 of the 40 have a Bramblebuck camp within 160. The count is reported; if it
    falls short, the habitat rule is relaxed and recorded.
- **AC2.3** No camp centre lies on water, beach, rock, a carved column, a shaft footprint
  or a cave mouth. Every creature appears on a standing cell with head room.
- **AC2.4** Camp lookups cost no more than: 64 × 64 blocks warm ≤ 0.2 ms, and cold
  (empty cache) ≤ 2 ms, best of rounds (solo test).

**Movement and behaviour**

- **AC3.1** The soak test: every camp within 128 of the spawn in the 40 worlds, simulated
  for 10 simulated minutes with a scripted player walking by. A creature never:
  - stands in water or inside a solid cell
  - steps up more than 1 or walks down more than `CREATURE_MAX_DROP`
  - stands more than `leash + 6` from its camp while not fleeing
  - stands in an unloaded chunk

  A creature that has not moved 1 block within 60 s while wandering counts as stuck. No
  more than 2 % may be stuck; the number is reported.

- **AC3.2** Fleeing: with a player standing still at `fleeRadius − 1`, the creature's
  distance from the player is at least `calmRadius` within 4 s, in 95 % of 200 seeded
  cases (blocked corners excepted). Without a player in range, no creature flees.
- **AC3.3** Breaking the block under a creature makes it fall. Placing a block into its
  box moves it to a free cell, or despawns it with a timer (6.4). `World.verifyLight()` is
  0 after every test that edits blocks.
- **AC3.4** `stepCreature` and `CreatureSim.step` allocate nothing per call. This is
  checked by a test that runs 10 000 ticks with `--expose-gc` heap deltas, or by a code
  review in the report if that is not reliable.

**Simulation**

- **AC4.1** Sleep and wake:
  - Camps beyond `CAMP_SLEEP_RADIUS` have no creatures.
  - Within `CAMP_WAKE_RADIUS`, and with their chunks loaded, they fill to `count`.
  - The hysteresis holds: walking back and forth over 56 blocks does not toggle a camp
    more than once.
- **AC4.2** The cap: never more than `CREATURE_CAP` active, in any test. With 20 test
  camps around the player, the nearest wake first, and no camp is half-filled.
- **AC4.3** Respawn: `remove(id)` makes the creature return at its camp after `respawnMs`
  of sim time, not earlier, and not while paused. A reload refills every camp at once.
- **AC4.4** Nothing is saved: the saved `WorldMeta` and chunk records are byte-identical
  with animals on and off, after the same edits.
- **AC4.5** Determinism: two runs with the same seed, generator, edits and player path
  give the same `creatureChecksum()` after 10 000 steps. Different seeds give different
  ones.
- **AC4.6** Speed (solo test, container): `CreatureSim.step` with 32 active creatures,
  median ≤ 0.15 ms per tick. A tick with every camp asleep takes ≤ 0.01 ms.

**Figure and screen**

- **AC5.1** `creatureTexture.test.ts` pins the atlas checksum. The same seed always gives
  the same atlas.
- **AC5.2** The reference `creature-sheet` is made, looked at by the session, and judged
  in the report: two clearly different silhouettes that are the game's own (hard rule 1).
- **AC5.3** The reference `animals-meadow` shows the spawn camp of seed 1337 on generator
  4, balanced, at noon. It is looked at. A second picture of the same camp at midnight
  must be darker than the noon one by the same measure `night.spec.ts` uses for open
  ground (within 20 % of that ratio).
- **AC5.4** In the browser, `renderer.info.render.calls` with 32 active creatures exceeds
  the count with none by **at most 2**, and the count with none equals today's.
- **AC5.5** The F3 row shows the active count, the cap and the awake camps, only while a
  sim exists.

**URL switch and older tests**

- **AC6.1** `urlParams.test.ts` covers `animals` (on, off, numbers, junk). It is off on
  `test=1` pages by default and on otherwise.
- **AC6.2** Every existing browser spec and reference passes unchanged; no reference is
  regenerated except the new ones. All unit tests pass unchanged, apart from tests that
  list pure directories or reference counts (`repoHygiene.test.ts`).
- **AC6.3** `e2e/animals.spec.ts` with `animals=on`, on a generator 4 test world:
  - Creatures appear at the spawn camp and move.
  - They flee when the player is teleported next to them.
  - `removeCreature` plus `step` brings a creature back after its timer.
  - After a reload, the camp is full.
  - The console stays clean.
- **AC6.4** In a room (host and guest), no creature is drawn and the F3 creature row is
  absent on both screens. The existing `mpRooms` spec is extended by one check. Closing
  the room brings creatures back on the host.

**Bench**

- **AC7.1** `scenarios.test.ts` pins `animals` version 1 and suite version 6. A headless
  bench run (`scripts/benchRun.mjs`) completes with 32 creatures active during the
  measurement window, and with none in every other scenario.

**Safe zone**

- **AC8.1** `BotRun.maxSpawnDistance` is the largest horizontal distance from the spawn
  of any cell the bot stood in or broke during the book (loot trips excluded and reported
  separately). `scripts/progressRun.ts` prints its median and maximum over the 12 worlds.
- **AC8.2** `SAFE_RADIUS` = the maximum from AC8.1 plus 32, rounded up to a multiple of
  16, and at least 96. `bot.slow.test.ts` asserts `maxSpawnDistance ≤ SAFE_RADIUS − 16` on
  its world. The report gives the measured numbers.

**Docs**

- **AC9.1** `src/creatures/CLAUDE.md` exists. Root `CLAUDE.md` gets a status row and
  lists `src/creatures/` as pure. `npm run docs:budget` passes with no limit raised.

### 9A2

- **AC10.1** `protocol.ts` decodes `creatures` with validation (bad ids, species, numbers,
  lengths). An unknown species is ignored.
- **AC10.2** With `netRig`, one host and three guests, 40 s of moving players and creatures:
  - Every guest's interpolated creature positions are within 0.5 blocks of the host's,
    at the host time of the guest's render point.
  - Every creature within `CREATURE_GUEST_RADIUS` of a guest is present on that guest
    within 1 s.
  - No creature appears on a guest beyond radius + 8.
- **AC10.3** A camp near a guest 300 blocks from the host wakes and is simulated through
  `FarReader`, and its creatures obey AC3.1's rules. `FarReader.cached` never exceeds
  `AUTHORITY_CACHE_CHUNKS`.
- **AC10.4** Traffic, measured in Node with `TrafficMeter`. Four players move as in the
  `players` scenario, 32 creatures are active, and all guests are in range of all of them:
  - The host sends ≤ 8 kB/s for creatures.
  - The host sends ≤ 20 kB/s in total. Fallback: 4 Hz, then 3 Hz, then the radius down to
    32, each step recorded.
- **AC10.5** Joining, leaving and reconnecting:
  - A late joiner gets the creatures near it in `welcome`.
  - A guest who reconnects shows no stale creature after 2 s.
  - Closing the room keeps the host's creatures.
- **AC10.6** `e2e/mpAnimals.spec.ts`, host and guest on `animals=on`: the guest sees the
  spawn camp's creatures move and flee from the host's player. Both consoles stay clean.
  Every `mp*.spec.ts` that 9A2's changes could touch passes.
- **AC10.7** 9A1's AC6.4 is replaced: creatures are shown in rooms. The F3 row on a guest
  says `(host)`.

## 8. Test strategy

- **Unit (Node):** species, rings and conditions; camps (checksums, windows, the 40-world
  set); physics rules; the brain with a fake world; the sim (sleep, cap, respawn,
  determinism); motion; the texture checksum; URL params; scenarios.
- **Solo files:** the speed criteria AC2.4 and AC4.6.
- **Slow files:** the soak test AC3.1 (40 worlds × 10 min) and the safe-zone assertion in
  `bot.slow.test.ts`.
- **A measurement script:** `scripts/campStats.ts` prints camps per world, the spawn
  camp's distance and the nearest Bramblebuck distance. It is used for AC2.2 and the
  report.
- **Browser specs:**
  - 9A1: `e2e/animals.spec.ts`, the references `creature-sheet` and `animals-meadow`, and
    the draw-call check.
  - 9A2: `e2e/mpAnimals.spec.ts`.
  - Run with `MC_CONTAINER_GPU_STALL=1` and alone. New specs land in the last shard (CI
    rebalances only if the time budget says so).
- **Bench:** a headless run of the suite after the scenario is added (AC7.1). Numbers from
  software WebGL are not evidence and are only recorded.
- **Old tests:** the existing references must not change (AC6.2). If one does, the cause
  is a bug in the off switch, not a reason to regenerate.

## 9. Device tests

None planned (the testing principle). The feel values are the constants in 6.2 and 6.8,
recorded in the report. Phone performance is secured by the cap (32), two draw calls, the
20 Hz tick, sleeping camps and the bench scenario `animals`.

A session may add one test only if the owner's answer is needed to unblock a concrete
decision. Such a test must start at once, for example `?seed=1337&gen=4&animals=on` next
to the spawn camp, and name that decision.

## 10. Implementation steps

Each step ends with `npm run check`, `npm run build`, the affected specs, a commit and a
push.

### 9A1

1. **Scaffolding:** `src/creatures/` with the purity rule, coverage and its
   `CLAUDE.md` stub; the species table, conditions and rings with their tests (AC1.x).
2. **Camps:** derivation, habitats, the spawn camp, checksums, `scripts/campStats.ts`, and
   the speed test (AC2.x).
3. **Physics and terrain rules** (AC3.3, part of AC3.1).
4. **Brain and `CreatureSim`:** sleep, wake, cap, respawn, determinism, the soak test, the
   speed test (AC3.x, AC4.x).
5. **Model, motion, texture:** the atlas checksum and the `creatureSheet()` reference
   (AC5.1, AC5.2).
6. **Renderer and `Game`:** instanced meshes, light, the F3 row, the URL switch, the test
   API, off in rooms; `e2e/animals.spec.ts`, `animals-meadow`, the draw-call check
   (AC5.3–AC6.4).
7. **Bench scenario `animals`** (AC7.1).
8. **Safe zone:** `maxSpawnDistance`, the progressRun line, `SAFE_RADIUS` from the
   numbers (AC8.x).
9. **Docs, report and PR:** the status row, `src/creatures/CLAUDE.md`, `docs/testing.md`,
   `docs/phase-9a1-report.md`, hard rule 1 check, the PR (AC9.1). Watch it until merged.

### 9A2

1. Host-owned sim, `CreatureWorld` over `FarReader`, members' poses (AC10.3).
2. Protocol message, interest sets, quantization, `welcome` (AC10.1).
3. Guest `CreatureBuffer` and drawing; the host's own screen draws from `HostSession.local`
   (AC10.2, AC10.5, AC10.7).
4. Traffic test and fallbacks (AC10.4).
5. `e2e/mpAnimals.spec.ts`; the affected mp specs (AC10.6).
6. Docs (`src/creatures/CLAUDE.md` "Rooms", a pointer in `src/net/CLAUDE.md`),
   `docs/phase-9a2-report.md`, the PR. Watch it until merged.

## 11. For the owner and for the Pi side

- **Owner:** nothing to test (section 9). Each part ends with one PR to merge.
- **Pi side, 9A1:** nothing new: no build variables, packages, signaling requests or lazy
  chunks; no protocol, save or generator change. A rollback loses nothing, since
  creatures are not saved.
- **Pi side, 9A2:** the room protocol changes, so host and guests need the same build
  (the build id ensures it). There are no new variables or packages. The 9A2 report
  confirms this under "For the Pi side", without addresses.

## 12. Documentation

**Done by the planning session (committed with this plan):**

- All 89 open tests of `docs/device-tests.md` and `docs/device-tests-2.md` moved
  unchanged into a new section "Not required (no blocker)" of
  `docs/device-tests-done.md`, with one reason line. Every result the owner wrote is kept.
  Both open lists are reduced to their header and an empty list. `docs/device-tests.md`
  now holds the testing principle and the rules for keeping the lists.
- Root `CLAUDE.md`:
  - "Tests on real devices" is rewritten to the testing principle.
  - The docs hygiene rules and DoD item 8 follow it.
  - "Status → Open" names Phase 9 and this plan.
- **Moved out of the root** (23.5 KB → about 20.7 KB):
  - "Playwright in cloud sessions" → `docs/testing.md`, same title.
  - CI "Triggers" and "Time budget" → `docs/architecture.md`, "CI jobs".
  - The status rows of parts 1 to Docs 1 → `docs/architecture.md`, "Status of earlier
    parts".

  The root keeps one pointer line for each.

**By 9A1:**

- A status row; `src/creatures/` in the pure list.
- `creatureTexture.ts` in the purity list of the render rules.
- A line in "Where the rules are" for `src/creatures/CLAUDE.md`.
- `docs/testing.md`: `animals=` and the test API.
- `src/bench/CLAUDE.md`: the scenario `animals`, suite version 6.
- `src/bot/CLAUDE.md`: `maxSpawnDistance` and the safe zone.

**By 9A2:** a status row, `src/creatures/CLAUDE.md` "Rooms", and one pointer line in
`src/net/CLAUDE.md`.

## 13. Risks and fallbacks

- **Bramblebuck habitat too rare** on flat or few-tree worlds. Fallback: widen the tree
  ring to 3–10 or lower the share of land needed, recorded. It must never fall back to
  meadows, so that the two species stay apart.
- **Creatures stuck** on rough terrain (AC3.1 above 2 %). Fallback: after 2 blocked
  attempts, choose a target nearer the camp centre; if stuck for 60 s, despawn with a
  respawn timer.
- **Instanced animation in WebGL2** under software rendering in CI. If the instanced
  attributes misbehave there, fall back to one `InstancedMesh` per part, which costs at
  most 4–6 draw calls per species. AC5.4 is then relaxed to "≤ 10" and recorded.
- **Light on creatures** differs from the ground's. Fallback: the feet cell's light
  averaged with the cell above.
- **9A2 traffic above budget.** Fallbacks are in AC10.4. Beyond them: send only creatures
  that moved more than 5 cm, and positions in decimetres.
- **9A2 `FarReader` thrash** with guests far apart. Fallback: camps near a guest wake only
  if that guest is within 128 of a loaded host chunk or the cache has room, recorded.
- **Root `CLAUDE.md` growth.** Each part adds one row and at most two lines; details go to
  `src/creatures/CLAUDE.md`.
