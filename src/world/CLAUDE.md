# src/world/ — blocks, chunks, terrain, light, meshing

Pure core (see "Architecture invariants" in the root `CLAUDE.md`): no `three`, no DOM, no
`Math.random` / `Date.now`; tested in Node.

## Files

- `blocks.ts` (block + tile table), `blockState.ts` (block state), `chunk.ts`, `World.ts`
  (`chunkEpoch` counts changes of the loaded set, for readers that cache chunks),
  `ChunkManager.ts`,
  `raycast.ts`, `dayNight.ts` (time → sun, sky colours, daylight; the clock `timeAfter`/`secondsUntil`: day half 720 s, night half 360 s, Polish 4a)
- `leafDecay.ts` (pure: `decayedLeaves`, `isEditedCell`; Camp 1a)
- `generation/`: the terrain generators (`src/world/generation/CLAUDE.md`)
- `light/`: `lightRules.ts` (levels, packing, the step rule), `lightChunk.ts` (light of a
  chunk from scratch), `lightUpdate.ts` (after an edit), `lightCheck.ts` (slow reference;
  tests and `verifyLight`)
- `meshing/`: `mesher.ts` (pure: block data in, typed arrays out), `atlasLayout.ts`

## Block flags and shapes

`solid` means "collides with the player" (physics, `isSolidAt`); `targetable` means "the
crosshair can hit it" (raycast, break, place against); `shape` is `cube`, `torch` or `campfire`;
`needsSupport` marks blocks that stand on the block below. `isPlaceable` = targetable and
breakable, or `item` (Kit 1b: the wardstones 23–25, unbreakable in both modes but placeable
items for stories; the glowing one emits `WARDSTONE_LIGHT` 10; Trial 1a: the plate 30; 1h: the lamps 32, 33); `isSupport` = solid and a cube. The torch (block 19) is the one block that is
targetable but not solid, not a cube, and needs support.

**The support rule:** placing a block with `needsSupport` needs a solid cube directly
below (otherwise `support`, "Needs a block underneath"); breaking the block under it
removes it in the same action (to air, or water by the water rule), and in Gathering it
goes into the inventory if it fits, otherwise it is lost; the `full` checks look at the
broken block's own item only. Blocks that are not solid may be placed into a cell a
player stands in.

A block that is not a cube is aimed at through its box (`aimBox` in `world/raycast.ts`:
the torch 6/16 × 14/16, the campfire 14/16 × 8/16 × 14/16); a ray that misses the box goes
on, and the target outline has the box's size. The mesher draws a torch with `emitTorch`
(ten quads, the light of its own cell, no ambient occlusion) and a campfire with
`emitCampfire` (Camp 1a; `src/render/CLAUDE.md`). Their icons are painted (`itemIcons.ts`).

**The campfire** (block 29): not solid, targetable, breakable (as planks, no tool class),
`needsSupport`, opacity 0, emits `CAMPFIRE_LIGHT` 13 (the cell beside it reads 12); it
drops itself, and may be placed into a cell a player stands in.

## Leaf decay (Camp 1a)

A rule of the action layer, never of generation (generators 1–5 are frozen). After a log
(block 5) at `broken` is removed, `decayedLeaves(reader, x, y, z, keep)` lists the leaves
(block 6) that go in the same action: candidates lie within `TREE_CANOPY_RADIUS` (2)
horizontally and from 2 below to 1 above the log; a candidate stays if any other log lies
within 2 horizontally and from 1 below to 2 above it (the inverse box: no orphan leaves, no
flood fill) or if `keep` says so. The sessions' `keep` (`ActionContext.keepLeaf` plus
`protectedAt`) holds placed leaves (cells in `World.edits`: `isEditedCell`), protected cells
and cells inside a story placement; a leaf with a torch on it (any `needsSupport` block
above) stays too. Order: y, z, x ascending. Decayed leaves are ordinary block changes
(water rule included) that become edits, drop nothing and count for nothing
(`src/actions/CLAUDE.md`).

## Block state (Phase 8 part B3a)

`BlockState` (`blockState.ts`) is a union of plain, immutable, JSON-safe values with a
`kind`; today one member, `ChestState { kind: 'chest', slots }` with `CHEST_SLOTS` (27)
entries. `STATE_KIND_OF_BLOCK` maps a block to the kind its cells carry (only the chest,
block 20). `World.states` (chunk key → block index → state) is kept for the whole world
like `World.edits`: kept when a chunk unloads, taken over from a loaded world, saved,
sent to joining guests. **Rules:** a state lives only in a cell whose block has its kind;
`World.setBlock` to a block of another kind removes the cell's state in the same call;
`World.setState` refuses a loaded cell of another kind; a loaded state on such a cell is
dropped when its chunk is generated and counted (`droppedStates`, F3). A chest without a
stored state reads as `initialState(block, x, y, z, source)`: the derived loot where the
generator puts a loot chest (`source.lootAt`, generator 4, Phase 8 part B3b), else an empty
chest. Once touched (placed, an item
moved) a chest is stored explicitly, also when empty, so derived contents never come back.
`setState(` is called only by the sessions (`pipeline.test.ts`); state never touches
light. A new kind (the furnace) needs a new save format version (`src/save/CLAUDE.md`).

## Light

Every cell has sky light and block light, each 0–15, in one byte (`Chunk.light`, null
until the chunk is lit). The rules are in `light/lightRules.ts`: a step into a neighbour
costs one level plus the neighbour's `opacity` (air and glass 0, leaves and water 1,
everything else 15); full sky light going straight down into a clear cell stays full.
Light is a pure function of the blocks: it is never saved, and needs no save format or
generator version.

**The invariant:** after any edits, loads and unloads the stored light of every lit chunk
equals what the slow reference (`lightCheck.ts`) works out from the blocks.
`World.verifyLight()` counts the cells that differ; tests of anything that touches blocks
or chunks end with it being 0. If fast code and reference disagree, the reference
decides. Stored light is written only by `World.light` (the lighting job, `lightChunk`)
and `World.setBlock` (`updateLight`, or `lightChunk` again where a chunk around the edit
is not lit); `World.unlight` takes it away (Story 3 H2). `pipeline.test.ts` guards that.

The torch emits 14 (`TORCH_LIGHT`), and so does Emberglass (block 28, a cutout cube of
opacity 0, `EMBERGLASS_LIGHT`, Story 2a); tests of other emitters pass `TEST_LIGHT`
(`src/testing/lightScenes.ts`) with a lamp and a glowing rock through
`World.lightTables`. `LIGHT_CHECKSUM_1337_V1` changes only with the rules or an opacity.
How light reaches the screen: `src/render/CLAUDE.md`.

## Chunk stages

generated → lit (needs its 3 × 3 chunks generated) → meshed (needs its 3 × 3 chunks lit).
To mesh radius `R`, radius `R + 1` is lit and `R + 2` generated; meshes are dropped
beyond `R + 1`, data beyond `R + 2`. One job handles one chunk. `World.setBlock` reports
chunks whose mesh shows changed light through `World.onLightChange`; the chunk manager
remeshes them before it loads anything (`relight`). After an edit only the edited block's
own chunk is remeshed in the same frame (`ChunkManager.remeshAfterEdit`); the other
chunks of `chunksAffectedByEdit` join that queue (`queueRemesh`), and the frame of an edit
gives the chunk manager only what is left of `CHUNK_BUDGET_MS` (Phase 4 part E).
`whenIdle` and `isReady` wait for both. Why only the edited chunk: `docs/phase-4-edit-cost.md`.

## Generator version

Generators 1–5 (caves, mine shafts, loot chests, story worlds), their checksums, spawn, `oreHost` and the cave
budgets: `src/world/generation/CLAUDE.md`.

Hot paths here (meshing, generation) avoid per-block allocations; use typed arrays. Before
changing light, the chunk manager or the mesher read the "Decisions and deviations" of
`docs/phase-4a-report.md` and `docs/phase-4e-report.md`; for the torch and block flags
`docs/phase-4b-report.md`; for generation `docs/phase-3a-report.md`.
