# src/creatures/ — creatures, camps, species (Phase 9 part A)

Pure core (root `CLAUDE.md`, "Architecture invariants"); tested in Node. Plan:
`docs/phase-9a-plan.md`; decisions: `docs/phase-9a1-report.md`, `docs/phase-9a2-report.md`.

## Files

- `species.ts`: `SPECIES` (append-only ids, pinned by `species.test.ts`: 1 Tufthop, 2
  Bramblebuck, 3 Snarlstump (hostile: `src/enemies/CLAUDE.md`), 4 Cragkeeper (habitat
  `'chamber'`, guard camps: `src/guards/CLAUDE.md`); 0 none; `speciesById` ignores unknown
  ids), `SpawnCondition` (one member, `always`; a new one is a union member and a `case` in `conditionHolds`), `ringOf`,
  `checkSpeciesTable` (a hostile species needs `rings.min ≥ 1`)
- `camps.ts`: `CampPlanner`, `campPlanner(seed, gen)` (cached), `campsIn`, `habitatFits`,
  ids; `checksum.ts`: `campChecksum`, `creatureChecksum`
- `creaturePhysics.ts`: `CreatureWorld`, `creatureWorldOf(World)`, `stepCreature`,
  `canEnter`, standing cells; `brain.ts`: `Creature` (pooled), `think`, `steer`, states
- `CreatureSim.ts`: the pool, sleep and wake, cap, respawn, edits; `creatureModel.ts`: the
  boxes of each species; `creatureMotion.ts`: the drawn gait
- Elsewhere: `src/render/Creatures.ts`, `src/render/textures/creatureTexture.ts` (pure),
  `src/game/CreatureShell.ts`, `src/ui/creatureSheet.ts`; tests' helpers
  `src/testing/campWorlds.ts` (the 40 worlds), `creatureWorlds.ts`, `creatureSoak.ts`;
  `scripts/campStats.ts`.

## Camps

Derived at runtime from `TerrainSource` (`heightAt`, `isGrass`, `treeAt`), never saved,
no generator version. Grid: one candidate per `CAMP_CELL` (48) at `CAMP_CHANCE` (0.5), its
centre hashed in the cell (`deriveSeed(seed, SALT_CAMPS)`); the species that fit habitat
and ring, then a weighted hashed pick. Habitats: centre `isGrass`, no ground below the sea
within 3 (Chebyshev), heights within 2 over 5 × 5; `meadow` no trunk within 4;
`forestEdge` a trunk 3–8 away and none within 2. The **spawn camp** (id 0): the first
meadow on rings 12–64 (step 4) from the spawn at a hashed angle, always Tufthop; grid camps
within 24 of it are left out. Ids: grid `1 + (cx + 2²⁰) · 2²¹ + (cz + 2²⁰)` (below 2⁴²),
story camps from 2⁴⁵ (`setStoryCamps`, Kit 1b), test camps from 2⁴⁶; creature id
`campId · 8 + slot`. A `natural = false` planner has only the sim's own camps. `CAMP_CHECKSUMS_1337`
(`camps.test.ts`) pin the camps within 256 of seed 1337's spawn on generators 1–4 (3 and 4
equal 2); they include `ring`, so `SAFE_RADIUS` moves them: a deliberate change re-pins
them and says why in its report.

**Rings:** ring 0 inside `SAFE_RADIUS` (176, from the bot's measured 140.4:
`src/bot/CLAUDE.md`), then one per `RING_WIDTH` (128). A species fits a camp only within
its `rings`; no hostile species may have ring 0 (`checkSpeciesTable`, `camps.test.ts`).

## Physics and terrain rules

`stepCreature`: gravity, axis-by-axis box collision against `BLOCK_SOLID` (leaves solid),
sub-steps of at most 0.45, one step up per call (walkers), hoppers jump at
`CREATURE_HOP_SPEED` while moving. `canEnter(from, to)` before the centre enters a new
column: at most one up (with head room above the creature), never a feet or below-feet
cell of water, no drop over `CREATURE_MAX_DROP` (2), head room `ceil(height)`; an unloaded
chunk is solid and never entered. A fall from a broken block is allowed. **Inside a
block** (one placed into it): up to the first standing cell within 2, else a spawn cell of
its camp, else despawn with its respawn timer. **In water**: to the nearest dry standing
cell within 4 (a snap), else despawn. Contact with players is pass-through.

`creatureWorldOf(World)` caches chunk lookups until `World.chunkEpoch` changes:
`World.getChunk` builds a string key on a miss, which the tick must not do. Hot paths use
`planar` / `Math.sqrt`, never `Math.hypot` (it allocates).

## Behaviour and the sim

States `idle` (2–6 s, head turns), `wander` (a hashed standing point within the leash,
nearer the centre after blocked attempts; gives up after 8 s or blocked twice), `flee` (a
player within `fleeRadius`, 3D distance; the best of 8 directions `canEnter` allows, at most
`leash + 6` from the centre; ends beyond `calmRadius`), `return` (beyond `leash + 6`). They
think at `CREATURE_THINK_HZ` (4), move every tick; randomness: a per-creature mulberry32
of `(seed, id, life)`. Health, hits, panic, dying: `src/hunting/CLAUDE.md`. A wander that does not move a block in
`CREATURE_STUCK_MS` (60 s) despawns (counted as stuck).

`CreatureSim.step(nowMs, players, world)` runs every `CREATURE_TICK_STEPS` (3) fixed steps
(20 Hz), keeps the previous pose for interpolation (`snapped` skips it) and allocates
nothing (`docs/phase-9a1-report.md`, AC3.4). Camps are looked up when a player crosses a
chunk border; a camp **wakes** (at the think rate, at once after a lookup) within
`CAMP_WAKE_RADIUS` (48) of a player with every chunk within its leash loaded, and
**sleeps** (creatures dropped) beyond `CAMP_SLEEP_RADIUS` (64) or when such a chunk unloads.
**Cap:** an awake camp reserves its whole count; the nearest wake first; a camp that does
not fit waits. **Respawn:** `remove(id, reason)` sets a due time `nowMs + respawnMs` (sim
time, session only); a camp refills slots whose time has passed; a new sim refills all.

## The figure on screen

`creatureModel.ts`: boxes in texels (16 per block) with a role, a pivot and an atlas place;
the creature looks along +z (its yaw 0). `creatureTexture.ts` paints every species (the
Snarlstump in two tier rows) into one 64 × 128 atlas (`creatureTexture.test.ts` pins the checksum) and `creatureView` (the
sheet). `Creatures.ts`: one `InstancedMesh` per species, instance attributes gait (phase,
amplitude from `creatureMotion`), head yaw and the feet cell's sky and block light, turned
and lit in the vertex shader with the chunk shader's rule and uniforms: at most one draw
call per species, none without creatures. No shadow, no name tag.

## In the game

`CreatureShell` (in `Game`) owns the sim while a world is open and `animals` is above 0; a
guest has none. Alone it ticks after the player physics (`sim.tick`, the sim keeps its own
time) and draws at `(steps since the tick + alpha) / 3`; the gait runs on simulation time.
URL `animals=on|off|1–64` (default on, off with `test=1`); the test API, the F3 row
"Creatures 7 / 32 · camps 3 awake" (a guest: "7 (host)"): `docs/testing.md`. The bench runs
with no creatures except its scenario `animals` (`src/bench/CLAUDE.md`).

## Rooms (Phase 9 part A2)

Opening a room hands the screen's
sim to `HostSession` (`HostOptions.creatures`; a host with `animals=off` has none, so its
guests see none); closing it hands it back unchanged. `HostCreatures` (`src/net/`) ticks it
on the host's clock from frames and message handlers (catch-up at most 20 ticks) with every
member's pose; the host's screen draws at `fraction(clock)`. `HostCreatureWorld`: a chunk
counts as loaded if the host has it or it lies within a guest's render distance (`view` in
`hello`, Chebyshev); other blocks come from `FarReader.blocksOf`; camps whose chunks off the
host would pass `AUTHORITY_CACHE_CHUNKS − CREATURE_FAR_RESERVE` (24) wait (`wakeCost`).
**Message** `creatures { tick, c, gone }` at `CREATURE_SEND_HZ` (5) per guest: creatures
within `CREATURE_GUEST_RADIUS` (48, kept to 52) that changed since its last send; an empty
message at least every second while its set is not empty; `welcome.creatures` starts the
set. Rows are compact (9D2: a short number per guest, an entry row naming the creature
once; `docs/architecture.md`, "Network overlay and traffic"). **The guest** (`CreatureBuffer` in
`ClientSession`) places positions by the host's tick (its smallest delay as offset), draws
`CREATURE_INTERP_DELAY_MS` (300) late, holds a creature still until a send before its next
position, shows a new one once the render point reaches it, drops all after 2 s without a
message, and starts empty on a reconnect.
