# Camp 1 – leaf decay and the campfire (plan)

Planned with the owner on 2026-12-20. Two parts, each on its own branch with its own pull request:
**Camp 1a** (leaf decay, the campfire block) and **Camp 1b** (respawn point, resting, night skip).
Reports `docs/camp-1a-report.md` and `docs/camp-1b-report.md`, each with "For the Pi side".
1b starts only once 1a is merged.

## 1. Goal

- **Leaf decay:** felling a tree leaves no canopy floating in the air. When a log is broken, the
  generated leaves that no longer have a log nearby vanish in the same action. Leaves that a
  player placed are never touched, and neither are leaves still held by another tree's logs.
- **Campfire:** a craftable, placeable, glowing block that looks like a small fire. Using it sets
  the player's personal respawn point. After a death the player respawns beside it, or at the
  world start if it is gone. The inventory stays, as today.
- **Rest:** using a campfire at night rests there. Single-player skips to the next morning. In a
  room every player has to rest at once.

## 2. Hard constraints (binding for both parts)

- **Generators 1–5 are frozen.** No change to terrain, trees, story layouts, checksums or
  `GENERATOR_VERSION`. Leaf decay is a rule of the action layer, never of generation.
- **Stable ids:** block 29 and item 29 `campfire`, recipe 29 `campfire`, all appended. Nothing is
  renumbered.
- **Save format:** 1a changes nothing (`SAVE_FORMAT_VERSION` stays 8). 1b introduces version 9
  (section 5.1) with a migration. Old worlds load, and a newer build never makes a world
  "damaged".
- **Action layer:** every change (decayed leaves, the respawn point, the time skip) is decided by a
  session (`LocalSession`, or the room's `HostSession`) and reported through its listener. `Game`
  never changes blocks, records or the room's time itself.
- **Rooms:** decayed leaves go out as part of the break's one `blocks` message from the host, so a
  felled canopy never becomes a stream of messages. Guests store nothing. A guest's respawn point
  lives in its record on the host, saved with the host's guest entries.
- **Light invariant:** every test that removes leaves or places or breaks campfires ends with
  `World.verifyLight()` = 0.
- **Story worlds:** every story stays solvable by the story bot (`story1.slow.test.ts`,
  `story2.slow.test.ts`, `story.slow.test.ts`). Protected areas keep refusing places and breaks.
  Story data do not change, except Story 2's recipe unlock table, which gets one row (recipe
  29). That is table data, not world data, so `version` and every checksum stay unchanged.
- **Hard rule 1:** the campfire's tiles and icon are painted by code in this repo (own palette and
  shapes, no reference to any other game's art). "Campfire" is a plain English word. No sounds:
  the game has no audio system, and Camp 1 does not add one.
- **Gate deterministic:** unit tests use seeds and simulation time; browser specs use the lab, the
  test API and the step clock. Root `CLAUDE.md` ≤ 25 000 bytes, nested files ≤ 8 000.
- **Docs:** details go into the nested files (`src/world/CLAUDE.md`, `src/health/CLAUDE.md`,
  `src/save/CLAUDE.md`, `src/actions/CLAUDE.md`, `src/net/CLAUDE.md`) or a new
  `docs/camp-details.md` if a nested file runs out of room. The root only gets the status rows
  and the format number.

## 3. Findings of the planning session

- **Trees** (`src/world/generation/trees.ts`, `terrain.ts`, `terrainV2.ts`): leaves (block 6) fill
  air from `topLog − 2` to `topLog + 1`, within `TREE_CANOPY_RADIUS` (2) of the trunk
  horizontally. The cap at `topLog + 1` is a plus shape. Logs (block 5) win over leaves. So
  every generated leaf has a log at a horizontal offset ≤ 2 and a vertical offset (log y − leaf y)
  in [−1, +2].
- **Placed leaves are edits.** `World.setBlock` writes every change into `World.edits`, which are
  kept for the whole world (also when chunks unload) and saved. A generated leaf is never in
  `edits`, while a placed one (or a broken and placed-again one) always is. Telling them apart needs
  no new field.
- **Story templates contain leaves** (`L: Block.LEAVES` in `story1/templates.ts` and
  `story2/templates.ts`, hedges with no logs). They are generation, not edits, so decay has to
  skip story placements as well as protected cells.
- **A break already returns several changes** (the broken cell, then a carried block above it), and
  the host sends one `blocks` message per result. A full canopy is at most 5 × 5 × 4 = 100 cells,
  about 2 kB of JSON, well under `MAX_MESSAGE_BYTES`.
- **Time of day:** single-player time lives in `Game` (`this.time`, saved in `WorldMeta.time`).
  In a room it lives in `HostSession` (`timeOfDay`, `setTime`), and guests learn it from the
  `pong`. Night is time ∈ [0.5, 1). Day 12 min, night 6 min (Polish 4a).
- **Nothing depends on night yet:** no creature spawn condition uses it (`species.ts` has only
  `always`), and neither Story 1 nor Story 2 uses `time` conditions. Only the kit test story
  `kit-flags` does (`[0.45, 0.6]`).
- **Recipes:** the adventure unlocks the torch (recipe 20) with task 11 "Make 16 coal". Story 2's
  own table has the torch at level 3, and any recipe missing from that table would only open at
  the top level. Story 1 uses `'all'`.
- **Respawn today** (`Game.respawn`, `spawnPosition`): the world spawn, or the story's
  `start` in a story world. The record is full at once, and the overlay lasts `DEATH_OVERLAY_MS`.
- **Aggro:** hostile creatures carry `targetId` (`src/enemies/hostile.ts`). The action context
  already gets a `CreatureReader` for `hit`.
- **Nightly** (issue 70, run 2026-12-19): the gate failure was `mpFigure`, now quarantined (main
  CI green since 47fd526). `e2e/radarPlaces.spec.ts` › "Radar circle size" is a quarantine
  candidate (3 failures in 7 days). Camp 1a handles it at its start by the session rule (owner).

## 4. Part Camp 1a – leaf decay and the campfire block

### 4.1 Step 1: the decay rule (pure)

New `src/world/leafDecay.ts`: `decayedLeaves(reader, broken, keep) → number[]` (flat x, y, z
triples, in a fixed order: y, then z, then x ascending), called after a log at `broken` was
removed. `keep(x, y, z)` says that a cell must never decay.

- **Candidates:** leaf cells (block 6) at a horizontal offset ≤ `TREE_CANOPY_RADIUS` from the
  broken cell and a vertical offset (leaf y − broken y) in [−2, +1], where `keep` is false.
- **Keep-alive:** a candidate stays if any log (block 5, natural or placed) lies at a horizontal
  offset ≤ `TREE_CANOPY_RADIUS` and a vertical offset (log y − leaf y) in [−1, +2]. This box is
  the inverse of the candidate box, so the **no-orphan invariant** holds: after any sequence of log
  breaks, no generated, unkept leaf is left without a log in its keep-alive box.
- **Kept cells** (the sessions build `keep`):
  - cells in `World.edits` (placed leaves);
  - cells where `protectedAt` holds;
  - cells inside a story placement's box (`inPlacement`, generator 5);
  - cells below a `needsSupport` block (a torch on a leaf). The leaf stays, so the support rule
    never takes items here.
- No allocation per cell in the scan: a fixed box, read through the reader. Unloaded cells read
  through the host's `FarReader` as every other room action does.

### 4.2 Step 2: decay in the break

`applyAction` for an accepted `break` (both modes) of a log appends the decayed cells to the
result's block changes, after the broken cell and a carried block. Each decayed leaf becomes air,
or water where the existing water rule for a broken block says so. Decayed leaves:

- **drop nothing.** No inventory change, no `full` check, no notice;
- **count for nothing.** No progress event, no task count, no XP; `eventsOf` ignores them;
- leave a **block change** that the sessions apply with `setBlock` like any other. They become
  edits (air) and are saved with the chunk.

Rooms: the host's result carries them, so the guests get one `blocks` message for the whole
felled canopy. `ClientSession` needs no change. If one result's light update turns out too
slow (AC1.6), the sessions may relight the affected chunks once after the batch instead of once
per cell, as long as `verifyLight` stays 0. That is the fallback, recorded in the report if used.

### 4.3 Step 3: the campfire block, item and look

- **Block 29 `campfire` ("Campfire")**: a new shape `campfire`. It is targetable and breakable
  (hand time like planks, no tool class), not solid (players and creatures walk through it),
  `needsSupport` (a solid cube below, the support rule), opacity 0 and emits `CAMPFIRE_LIGHT`
  (13). It drops itself. `isPlaceable` holds. Placing it into a cell a player stands in is
  allowed (not solid).
- **Shape and mesher:** `emitCampfire` in `mesher.ts` draws a ring of four low stone blocks
  (4/16 high) around a small log cross, plus two crossed flame quads (12/16 high, cutout, the light
  of its own cell, no ambient occlusion), like `emitTorch`. `aimBox`: 14/16 × 8/16 × 14/16,
  centred. The target outline gets the box's size.
- **Tiles** (`render/textures/tiles.ts`, pure, seeded): `CAMPFIRE_STONE` and `CAMPFIRE_FLAME`,
  appended to the tile table. The flame is drawn bright yellow to orange with a dark rim, from the
  repo's own palette. There is no animation (out of scope).
- **Icon** (`itemIcons.ts`): painted, the fire seen at an angle. The Creative palette gets it before
  the chest (the chest stays last).
- **Held light:** the campfire item lights its holder by Polish 4a's held-light rule
  (`HELD_LIGHT_DROP`), with no extra code. Recorded in the report.
- **Recipe 29 `campfire`**: 3 logs + 3 stone + 1 coal → 1 campfire, no station. Unlocks: in the
  adventure `{ recipe: 29, unlock: { task: 11 } }` (with the torch), in Story 2's table at
  level 3 (with the torch). Story 1 (`'all'`) and the kit stories follow their rule. The progress
  check (`check.ts`: every recipe one unlock, reachable) and `checkStory` pass.

### 4.4 Step 4: lab scenarios

Offsets are chosen with a `vite-node` script (`ScenarioBlocks`), never by hand:

- **`leaf-decay`** ("Fell a tree; its leaves go too"): a generated tree next to the stand. A second
  tree's canopy overlaps it, and a player-placed leaf hedge (scenario `blocks`, so edits) stands
  within 2 of it. The bar holds a stone axe. Noon.
- **`campfire`** ("Craft and place a campfire"): open ground, the bar holds 3 logs, 3 stone,
  1 coal and 4 campfires. The book is open past task 11 (the recipe unlocked). Time 0.55 (night),
  so the light shows.

### 4.5 Step 5: docs and report

`src/world/CLAUDE.md` (decay rule, the campfire shape and light), `src/items/CLAUDE.md` (recipe
29), `src/actions/CLAUDE.md` (the break's decayed changes), `src/render/CLAUDE.md` (tiles,
shape), `src/scenarios/CLAUDE.md` (scenarios), `docs/story-kit.md` (decay skips placements and
protected cells; template leaves stay). The root gets one status row. The report covers the
measured decay cost and the bytes of a felled canopy's message.

### 4.6 Acceptance criteria 1a

| AC     | Criterion                                                                                                                                                                                                                                                                                          | Test                                                                    |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| AC1.1  | Breaking the only log of a generated tree (gen 2, 3, 4; seeds 1, 1337, 4242; the first 20 trees near spawn felled top-down, bottom-up and in seeded random order) leaves **no generated leaf** without a log in its keep-alive box, removes no leaf in `edits`, and ends with `verifyLight()` = 0. | `src/world/leafDecay.test.ts` (property)                                |
| AC1.2  | Two trees with overlapping canopies: felling one removes only the leaves that no log of the other keeps. The fixture's count is pinned.                                                                                                                                                            | `leafDecay.test.ts`                                                     |
| AC1.3  | Decay never touches a placed leaf, a protected cell, a cell inside a story placement (a template hedge next to a felled tree stays), or a leaf carrying a torch.                                                                                                                                   | `leafDecay.test.ts`, `src/actions/protection.test.ts`                   |
| AC1.4  | A log `break` in Gathering and in Creative returns the decayed cells after the broken and carried cells. The inventory changes only by the log, there is no notice for leaves, and the progress step counts only the log. `applyAction` does not mutate.                                           | `src/actions/apply.test.ts` (new cases), `src/progress/events.test.ts`  |
| AC1.5  | In a room, a guest's and the host's felling each produce **exactly one** `blocks` message per recipient, holding every decayed cell. Host and guest worlds are equal afterwards (`worldHash`). Bytes of a full canopy ≤ 2.5 kB.                                                                    | `src/net/leafDecayNet.test.ts`                                          |
| AC1.6  | Cost: the break of a full canopy's last log (apply plus `setBlock` with light) under `LEAF_DECAY_MS_LIMIT` (3 × the measured median, at most 8 ms in Node).                                                                                                                                        | `src/world/leafDecay.perf.test.ts` (`test:perf`)                        |
| AC1.7  | Ids: block 29, item 29, recipe 29 are pinned. The campfire is not solid, needs support, emits 13, and its aim box is 14 × 8 × 14 sixteenths.                                                                                                                                                       | `blocks.test.ts`, `items.test.ts`, `recipes.test.ts`, `raycast.test.ts` |
| AC1.8  | Light: placing and breaking a campfire keeps `verifyLight()` = 0. The cell beside it reads block light 12. `LIGHT_CHECKSUM_1337_V1` and every generator checksum are unchanged.                                                                                                                    | `src/world/light/*.test.ts`                                             |
| AC1.9  | The recipe unlocks with task 11 in the adventure and at level 3 in Story 2. Progress check and `checkStory` pass. Story 2's terrain and layout checksums are unchanged.                                                                                                                            | `tables.test.ts`, `check.test.ts`, `story2.test.ts`                     |
| AC1.10 | Browser: in `lab=leaf-decay` the player fells the tree. The canopy is gone, the overlapping canopy and the hedge stay, and there are no console errors.                                                                                                                                            | `e2e/leafDecay.spec.ts`                                                 |
| AC1.11 | Browser: in `lab=campfire` the player crafts a campfire, places it, and the reference screenshot at night shows the fire and its light. Breaking it gives it back. Touch and pad place it like any block.                                                                                          | `e2e/campfire.spec.ts`, reference `campfire-night.png` (looked at)      |
| AC1.12 | Both scenarios open with and without `test=1`, and `registry.test.ts` passes.                                                                                                                                                                                                                      | `e2e/labOpen.spec.ts` or `lab.spec.ts`, `registry.test.ts`              |
| AC1.13 | The bots unchanged: `bot.slow`, `botV3.slow`, `story1.slow`, `story2.slow`, `story.slow` pass. Story 2's pacing check passes; a changed minute count is noted in the report.                                                                                                                       | slow pass of `npm test`                                                 |

## 5. Part Camp 1b – respawn point, rest and night skip

### 5.1 Step 1: the respawn point in the record (save format 9)

- `PlayerRecord.respawn: readonly [x, y, z] | null`, the bound campfire's cell. It is saved for the
  world's player, every guest entry and network records (`encodePlayer`, `decodePlayer`).
- **`SAVE_FORMAT_VERSION` 9:** a format 9 record without a valid `respawn` (null or three
  integers in world bounds) is damaged, and such a guest entry is dropped, as in formats 5 and 7.
  Formats 1–8 load with `respawn: null` and are written back as 9. An older build lists a
  format 9 world as "Saved by a newer version" and never writes it.
- **Pipeline rule** (`pipeline.test.ts`): a record's `respawn` gets a value only in
  `src/actions/`, the save format and the test tools.

### 5.2 Step 2: the action `rest`

`rest { x, y, z }` (both modes) is submitted by the place input aimed at a campfire, as
`read` is for a sign. Crosshair hints: "Right click: Rest", "Place: Rest", LT "Rest".

- **Refusals:** `reach`, `invalid` (no campfire there, decoding), `locked` (a story with
  `campfires: false`, section 5.6).
- **Accepted:** `record.respawn` becomes the cell (the notice "Respawn point set" if it changed).
  If the session's time of day is night, the player also starts **resting**, unless it is in
  danger: hurt within `REST_SAFE_MS` (10 000 ms, `vitals.lastDamageMs`) or a hostile creature
  targets it (`CreatureReader.targets(playerId)`, new). Then the result says
  `rest: 'danger'` and the HUD shows "You can't rest now". By day the result says
  `rest: 'day'` and only binds.
- **Resting** is session state per player (next to the vitals, never saved). It ends when the
  player moves more than `REST_MOVE_SLACK` (0.3 blocks) from where it rested, submits any other
  action, is hurt, dies, leaves the room, or when day comes.
- **Time skip:** when every player of the world rests (single-player: the one player, so at
  once), the session sets the time to `REST_MORNING_TIME` (0.02, just after sunrise) and reports
  it. `LocalSession` gets the time of day through `noteTime` and reports the skip through
  `onTime(time)` (new listener). `Game` sets `this.time`, so the next autosave writes it. The
  host calls `setTime`. Every resting state ends with the skip.
- **On screen:** a fade to dark and back over `REST_FADE_MS` (1 200 ms, wall-clock, CSS overlay
  like the death overlay; no input is blocked after the fade), then "You rested until morning".
  There is no sleep animation and the figure's pose does not change.
- **Stories:** `noteStory` sees the new time in the next step. `docs/story-kit.md` records that
  `time` conditions are states, and that a rest may jump over a time range without its edge
  firing.

### 5.3 Step 3: respawning at the campfire

- `respawnStand(cell, reader)` (new, `src/health/respawn.ts`, pure) gives the first free
  standing cell for the bound campfire in a fixed order: the four sides (N, E, S, W), the four
  corners, then the campfire's own cell. Free means feet and head cells not solid, not water, and
  a solid cube below. It returns null if none is free.
- `Game.respawn` (the screen that died, as today) teleports to `respawnStand` when the record
  has a `respawn` whose cell still holds a campfire, otherwise to the world start (story worlds:
  the story's `start`). The respawn in a room stays the dying screen's teleport pose.
- **Losing the campfire:** when an accepted `break` removes a campfire, the session sets
  `respawn: null` on every record bound to that cell (single-player: the player; the host: every
  present player and every departed guest entry) and reports the changed records. A screen whose
  record's `respawn` goes from a cell to null by someone else's or its own break shows "Your
  respawn point is gone". A binding whose campfire vanished another way (an older save) falls
  back at death through the check above, and the session clears it with the next action of that
  player.
- Inventory, XP, book and `track` stay on death, as today.

### 5.4 Step 4: resting in a room (all must rest)

- The host keeps the resting set. A new message `rest { resting: number[], time?: number }` goes
  to every guest whenever the set changes. `time` is present only with a skip, so guests set the
  time at once instead of waiting for the next `pong`. It is validated strictly (ids, time in
  [0, 1)). It counts towards nothing on the guest side, because only the host sends it.
- A player in the death overlay counts as not resting. A player who leaves is removed from the
  set, and the remaining players may then all be resting, which skips the night.
- **UI:** a resting player sees "Resting – 2 of 3 players" on the notice line until the skip or
  the end of its rest. The others see "Anna is resting" once per rest. The pause menu's player
  list marks resting players with "(resting)".
- Traffic: one small message per change of the set. AC2.8 checks that a rest adds no other
  traffic.

### 5.5 Step 5: the respawn mark on the map

The new map layer `respawn` ("Your campfire") comes from the shell (`RadarStep.respawn`, the
bound cell). It shows a small flame symbol in the layer's own colours, has views map and
circle (with rim arrows when far, like `marks`), priority 1, limits 1 / 1, is revealed like
`spawn` (the radar feature) and on by default. It shows nothing without a binding.
`checkLayers` passes, and the catalogue test freezes the new row.

### 5.6 Step 6: story worlds

- `Story.campfires?: boolean` (default true). With false, `rest` is refused `locked` ("Not in
  this story") and recipe 29 is locked in that story's tables. Story 1 and Story 2 keep the
  default. A kit test story with `campfires: false` covers the switch.
- Campfires cannot be placed in protected cells (existing `protected`). A respawn stand inside a
  protected box is fine (standing is never refused).
- The story bot neither rests nor binds. Its runs must stay unchanged (AC2.11).

### 5.7 Step 7: lab scenarios

- **`campfire-rest`** ("Rest at night until morning"): a campfire beside the stand, time 0.6.
  The scenario field `respawn` (new, an offset: the record's binding) is unset.
- **`campfire-respawn`** ("Die and wake at your campfire"): a campfire 12 blocks from the world
  spawn, `respawn` bound to it, health 2, beside a 6-block drop (falling costs more than 2).

### 5.8 Step 8: docs and report

`src/health/CLAUDE.md` ("Respawn and rest"), `src/save/CLAUDE.md` (version 9),
`src/actions/CLAUDE.md` (`rest`, reason texts), `src/net/CLAUDE.md` (`rest` message, records),
`src/radar/layers/CLAUDE.md` (the layer), `src/story/CLAUDE.md` (`campfires`), and
`docs/story-kit.md` (time conditions and rest). In the root, "Saving" says format 9, plus one
status row. If a nested file would exceed 8 000 bytes, the overflow goes into `docs/camp-details.md`.

### 5.9 Acceptance criteria 1b

| AC     | Criterion                                                                                                                                                                                                                                                                                                | Test                                                                        |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| AC2.1  | Format 9 round trip of `respawn` (world player, guest entry, network record). Formats 1–8 load with null and are written back as 9. An invalid format 9 value makes the world damaged, or drops a guest entry. A format 10 meta is "newer".                                                              | `src/save/respawnSave.test.ts`                                              |
| AC2.2  | `rest`: binds in both modes and by day and night; `reach`, `invalid`, `locked` refusals; no mutation. `respawn` is written only where the pipeline rule allows.                                                                                                                                          | `src/actions/rest.test.ts`, `pipeline.test.ts`                              |
| AC2.3  | Resting: refused into `danger` within 10 s of a hit and while a hostile targets the player. It ends on a move > 0.3, another action, a hit or a death.                                                                                                                                                   | `rest.test.ts`, `src/net/restNet.test.ts`                                   |
| AC2.4  | Single-player: a rest at time 0.7 sets the time to 0.02 in the same step, is reported by `onTime`, and is saved by the next autosave. By day nothing changes the time.                                                                                                                                   | `src/actions/session.test.ts` (new cases), `autosave.test.ts`               |
| AC2.5  | `respawnStand`: fixed order, every blocked case, null when none is free.                                                                                                                                                                                                                                 | `src/health/respawn.test.ts`                                                |
| AC2.6  | Breaking a bound campfire clears every binding to that cell (present and departed players) in the same result. The bound player's screen shows "Your respawn point is gone", and its next death respawns at the world start.                                                                             | `rest.test.ts`, `restNet.test.ts`, `e2e/campfireRespawn.spec.ts`            |
| AC2.7  | Room, all must rest: with 3 players, 2 resting skips nothing and the guests receive `rest` with 2 ids. When the third rests, every screen's time is 0.02 within the same delivery (step clock). When a resting player leaves while the others rest, the night is skipped. A dead player blocks the skip. | `restNet.test.ts`                                                           |
| AC2.8  | Traffic: a rest costs one `rest` message per recipient and change of the set, and nothing else. The traffic numbers of 9E2's scenarios are unchanged.                                                                                                                                                    | `restNet.test.ts`, `guardsNet.test.ts` (unchanged)                          |
| AC2.9  | The map layer `respawn` shows the bound campfire on the Map tab and as a rim arrow on the circle, and nothing when unbound. `checkLayers` and the catalogue freeze pass.                                                                                                                                 | `catalogue.test.ts`, `states.test.ts`, `e2e/campfireRespawn.spec.ts`        |
| AC2.10 | Story switch: in a `campfires: false` kit story `rest` is refused `locked` and recipe 29 is locked. In Story 1 and Story 2 rest works, a time skip runs the story step at the new time, and protected cells still refuse a campfire.                                                                     | `src/story/campfire.test.ts`, `protection.test.ts`                          |
| AC2.11 | The bots unchanged: every slow bot and story bot run passes, and Story 2's pacing check passes.                                                                                                                                                                                                          | slow pass                                                                   |
| AC2.12 | Browser, single-player: in `lab=campfire-rest` using the campfire at night fades, shows "You rested until morning", and `__mc.getState().time` is 0.02. While hurt (`setHealth` plus a hit through the test API) it shows "You can't rest now".                                                          | `e2e/campfireRest.spec.ts`, reference `rest-fade.png` (mid-fade, looked at) |
| AC2.13 | Browser: in `lab=campfire-respawn` the player falls and dies, then respawns beside the campfire. After a reload the binding is still there. After breaking the campfire a death respawns at the world start.                                                                                             | `e2e/campfireRespawn.spec.ts`                                               |
| AC2.14 | Browser, room (host + one guest, step clock): the guest rests and the host's screen says "Anna is resting". Both rest, then both screens show morning. The guest's binding survives leaving and rejoining (host's guest entry).                                                                          | `e2e/mpRest.spec.ts`                                                        |
| AC2.15 | Both scenarios open (with and without `test=1`), and `registry.test.ts` passes, including the new field `respawn`.                                                                                                                                                                                       | `labOpen.spec.ts` or `lab.spec.ts`, `registry.test.ts`                      |

## 6. Test strategy (`docs/test-tiers.md`)

- **Gate:** every unit test above (ordinary pass). The property test of AC1.1 is `*.slow.test.ts`
  if it takes more than 2 s. The bot runs are already in the slow pass. Perf (AC1.6) runs only in
  `test:perf` (nightly), with a limit from the measured median.
- **Browser:** the new specs start from `?test=1&lab=<id>` and wait on game state
  (`whenIdle`). The room spec uses the step clock (`e2e/CLAUDE.md`, "One room time"). Each new
  spec runs locally with `--repeat-each 3` before its commit. The local rule names the touched
  specs in the commit body: `lab`, `labOpen`, `health`, `mpHealth`, `story`, `radarPlaces`
  (quarantined or not), `inventory`, `signs` (the place input's routing).
- **References:** `campfire-night.png` (1a), `rest-fade.png` (1b). Both are opened and judged by
  eye. No existing reference may change in 1a; if one does (a tree in view is not felled, so none
  should), the report says why.
- No device test: feel values are constants (section 9).

## 7. Out of scope (do not build)

Fast travel between campfires and waystones (backlog), beds, sleep animations and poses, changes
to world generation (generators 1–4 frozen; 5 only through stories), creature behaviour tied to
day or night, sounds or an audio system, an animated flame, smoke or particles, fire damage or
spreading fire, cooking at the campfire, healing while resting, saplings or regrowing trees,
resting by day, decay triggered by anything but breaking a log, an adventure task for the
campfire.

## 8. Risks and fallbacks

- **Light cost of a felled canopy** (up to ~60 `setBlock` with light updates in one frame). The
  fallback (section 4.2) is one relight per affected chunk after the batch. AC1.6 measures it.
- **Bot runs shift:** decay changes what the bot meets after felling (less leaf to clear, which
  should help). If a run's pacing minutes change, the report notes them. A failing story bot is a
  blocker: fix the bot, never the story.
- **Edits growth:** a felled tree now writes ~60 more air edits into its chunk record (a few
  hundred bytes). This is acceptable and noted in the report.
- **Time skip and stories:** a skipped time range never fires its edge. No shipped story uses
  `time`. The kit doc warns writers.
- **Respawn in a room when the host has the chunk unloaded:** the dying guest's screen has the
  blocks loaded around its campfire only if it is near. `respawnStand` reads the guest's world.
  If the chunk is not loaded there (far away), the screen loads the chunk first, as a teleport
  does, then checks. If no stand is found, the respawn goes to the world start (noted).
- **CLAUDE.md budget:** this planning session moves the rows Kit 1c and Test 1c2 to
  `docs/architecture.md`. Each part adds one row, and moves the oldest row out if the budget needs
  it.

## 9. Feel values (constants in `src/game/config.ts`, no device test)

`CAMPFIRE_LIGHT` 13, `REST_SAFE_MS` 10 000, `REST_MOVE_SLACK` 0.3, `REST_MORNING_TIME` 0.02,
`REST_FADE_MS` 1 200. Campfire break time: as planks. Each part's report names the values it
used.

## 10. Decisions of the planning session (with the owner)

1. Decay is **instant**, inside the break action, one batch.
2. Only **generated** leaves decay. Placed leaves are recognised by `World.edits`, and protected
   cells and story placements are kept as well.
3. Decayed leaves **drop nothing**.
4. **Keep-alive:** a log within the generator's canopy box (horizontal ≤ 2, log y − leaf y in
   [−1, +2]). There is no flood fill.
5. Campfire: **low shape, not solid, needs support, light 13**, no animation.
6. Recipe: **3 logs + 3 stone + 1 coal**, no station, unlocked with the torch.
7. The respawn point is bound by **using** the campfire (one action `rest`).
8. Room rule: **all players must rest**.
9. No rest when **hurt in the last 10 s or targeted by a hostile**.
10. Story worlds: **allowed**, protected zones refuse placing, with an optional `campfires: false`
    switch per story.
11. Two parts: **1a block + decay, 1b respawn + rest**.
12. Planner's choices (no question needed): campfires and rest work in **Creative** too (no
    danger check there, since Creative has no health). Morning is time 0.02. A leaf carrying a
    torch stays. Decayed leaves follow the water rule of a broken block.

## 11. Changes to the original scope

| Change                                                                                                                          | Reason                                                                                                                                            | Agreed            |
| ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| **Added:** the bound campfire shows on the map (layer `respawn`).                                                               | Players find their respawn point again after wandering off. Small, data-driven.                                                                   | Owner, 2026-12-20 |
| **Added:** "Your respawn point is gone" at once when the bound campfire is broken (by anyone), and the binding is cleared then. | Players learn it when it happens, not at their next death. The break already reports back.                                                        | Owner, 2026-12-20 |
| **Added:** a rest is refused while in danger (hit in the last 10 s, or a hostile targets the player).                           | Without it a night skip ends any fight.                                                                                                           | Owner, 2026-12-20 |
| **Added:** `Story.campfires` (default true) as an opt-out for later stories.                                                    | A future story may need fixed respawns. Costs one field and one check.                                                                            | Owner, 2026-12-20 |
| **Clarified:** no sounds in Camp 1.                                                                                             | The game has no audio system. "Sounds generated in code" applies once one exists.                                                                 | Owner, 2026-12-20 |
| **Split** into Camp 1a and Camp 1b.                                                                                             | The scope is larger than one usual part. 1a ships without a save format change, so the risky part (format 9, rooms, time) is reviewed on its own. | Owner, 2026-12-20 |
| **Not added:** an adventure task "Rest at a campfire".                                                                          | Offered by the planner, not chosen by the owner.                                                                                                  | Owner, 2026-12-20 |

## 12. Implementation steps and commits

Each step is at least one commit (`<area>: <what changed>`), passes `npm run check` and
`npm run build`, runs its touched specs, and is pushed.

- **1a:** 1 `world: leaf decay rule` → 2 `actions: decayed leaves in a log break` (+ net test)
  → 3 `world: campfire block, shape, tiles, icon` and `items: campfire recipe` → 4 `scenarios:
leaf-decay and campfire` (+ specs, reference) → 5 `docs: camp 1a report`.
- **1b:** 1 `save: format 9, the respawn point` → 2 `actions: rest and the time skip` → 3
  `health: respawn at the campfire` → 4 `net: resting in rooms` → 5 `radar: respawn layer` → 6
  `story: campfires switch` → 7 `scenarios: campfire-rest and campfire-respawn` (+ specs) → 8
  `docs: camp 1b report`.

## 13. For the owner and for the Pi side

- 1a: no protocol change, no save change, no build variable. Only the usual deploy.
- 1b: save format 9 (an older build lists such worlds as "newer"). Protocol: records carry
  `respawn`, and there is a new host message `rest`. Builds that differ never meet (`hello` checks
  `build`). Shared worlds on the Pi's main build are migrated on their first save by the new
  build. Only the usual deploy, no build variable.
