# Camp 1b details: the respawn point, rest and the night skip

Read before changing `rest`, the respawn, the `respawn` layer or the `campfires` switch.
Plan `docs/camp-1-plan.md`, report `docs/camp-1b-report.md`. Block, recipe and decay (1a):
`docs/camp-1a-report.md`.

## The record and the save (format 9)

`PlayerRecord.respawn: readonly [x, y, z] | null`, the cell of the bound campfire. Written only
by actions (`rest`, `withoutBinding` in `src/actions/respawnBinding.ts`) and the save format
(`pipeline.test.ts`, rule `RECORD_RESPAWN_FIELD`). Formats 1–8 load with `null`. In format 9 a
value that is not `null` or three integers (x, z within `COORD_LIMIT`, y within the world
height) makes the world damaged; a guest entry with one is dropped. Format 10 is "newer".

## The action `rest { x, y, z }`

Both modes. Refusals: `reach`, `invalid` (no campfire in the cell), `locked` (the story says
`campfires: false`). It binds `respawn` (the record is untouched when it already holds the
cell). `result.rest` is `'day'` (only bound), `'resting'` (night: time in [0.5, 1), no danger) or
`'danger'` (hurt within `REST_SAFE_MS`, or a hostile targets the player; Creative never), in a story with sleep
rules also `'dark'` and `'cold'` (what a night gives there and when it is refused: `docs/story-3-details.md`, H3, H4). The
context carries `time`, `targeted` and `campfires`. A `break` lists the campfires it removed
(itself or carried) in `result.campfires`; the sessions clear every binding to those cells
(`withoutBinding`): the screen says "Your respawn point is gone".

`src/health/rest.ts` (pure): `isNight`, `inDanger`, `movedAway`. The place input on a campfire
sends `rest` (as a sign sends `read`), so nothing can be built against a campfire's own faces.
The crosshair hint says "Rest" (right click, touch "Place: Rest", pad "LT Rest").

## Single-player and rooms

`LocalSession` learns the time of day from the host's `time()` (the screen's clock), else from
`noteStory`. On `'resting'` it sets the time to `REST_MORNING_TIME` (0.02), moves the story
runner's clock and calls `onTime`; `Game.onNightSkipped` sets the clock, fades
(`HurtEffects.fade`, `REST_FADE_MS`) and shows "You rested until morning". Single-player has
no resting state: the skip is instant.

`HostSession` keeps `resting` (id → feet spot). Any other action, a move of more than
`REST_MOVE_SLACK`, damage, death, leaving, or day ends a rest. When every member rests (a dead
one is not in the set and so blocks) the host sets the time to 0.02. One host message
`rest { resting: number[], time? }` per change of the set; a danger refusal reaches the guest
as `rest: 'danger'` on the result. `Multiplayer.onRest` shows "Anna is resting", the own line
"Resting – n of m players" and marks "(resting)" in the pause menu's list.

## Respawn

`respawnStand(cell, reader)` (`src/health/respawn.ts`): the first free spot in the order N, E,
S, W, the four corners, then the cell itself; free = feet and head neither solid nor water, a
solid cube below. `Game.respawn` calls `teleportToCampfire`, which reads far chunks through
`World.peekBlock` and falls back to `teleportToSpawn` (no binding, no free spot). Health, items
and XP stay as for any respawn.

## The map layer and the story switch

Layer `respawn` ("Your campfire", shape `flame`, source `respawn`, priority 1, limits 1/1,
both views, reveal `RADAR`, default on), fed by `RadarStep.respawn` from the record.
`Story.campfires?: boolean` (default true): false refuses `rest` and locks recipe 29 through
`ProgressTables.lockedRecipes`. A time skip may jump over a time range: a time condition is
a state, an edge inside the skipped range does not fire (`docs/story-kit.md`).

## Lab and test API

Scenarios `campfire-rest` and `campfire-respawn` (`Scenario.respawn` offset, resolved to
`record.respawn`). `__mc.getState().respawn` and `__mc.holdRestFade(on)` (a steady half-dark
picture). Feel values in `src/game/config.ts`: `REST_SAFE_MS` 10 000, `REST_MOVE_SLACK` 0.3,
`REST_MORNING_TIME` 0.02, `REST_FADE_MS` 1200.
