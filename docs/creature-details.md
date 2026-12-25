# Creature details (moved from `src/creatures/CLAUDE.md`)

How the creatures are drawn and played in rooms. What a session must know before it changes a line stays in the nested file.

## The figure on screen

`creatureModel.ts`: boxes in texels (16 per block) with a role, a pivot and an atlas place;
the creature looks along +z (its yaw 0). `creatureTexture.ts` paints every species (the
Snarlstump in two tier rows) into one 64 × 288 atlas (`creatureTexture.test.ts` pins the checksum) and `creatureView` (the
sheet). `Creatures.ts`: one `InstancedMesh` per species, instance attributes gait (phase,
amplitude from `creatureMotion`), head yaw and the feet cell's sky and block light, turned
and lit in the vertex shader with the chunk shader's rule and uniforms: at most one draw
call per species, none without creatures. No shadow, no name tag.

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
