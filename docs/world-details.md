# World: details moved out of `src/world/CLAUDE.md`

How some things in `src/world/` work inside.

## Aim boxes, the torch and the campfire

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

## Remeshing after an edit

remeshes them before it loads anything (`relight`). After an edit only the edited block's
own chunk is remeshed in the same frame (`ChunkManager.remeshAfterEdit`); the other
chunks of `chunksAffectedByEdit` join that queue (`queueRemesh`), and the frame of an edit
gives the chunk manager only what is left of `CHUNK_BUDGET_MS` (Phase 4 part E).
`whenIdle` and `isReady` wait for both. Why only the edited chunk: `docs/phase-4-edit-cost.md`.
