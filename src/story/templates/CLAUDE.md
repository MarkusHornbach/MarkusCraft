# src/story/templates/ — templates, layouts, protection, signs (Kit 1b, 1c)

Pure core like `src/story/` (rules there). Plan: `docs/kit-1-plan.md` (6.9–6.11);
decisions: `docs/kit-1b-report.md`, `docs/kit-1c-report.md`. How to write one:
`docs/story-kit.md`.

## Files

- `template.ts` (`Template`, `PaletteEntry`, `KEEP` −1, `ParsedTemplate`, `parseTemplate`,
  `templateOf`, `cellIndex`), `orient.ts` (`ORIENTATIONS`: 4 rotations × mirror,
  `orientedSize`, `toPlaced`, `toLocal`), `stamp.ts` (`PlacedTemplate`, `placeTemplate`,
  `worldCell`, `worldMarker`, `touchesChunk`, `stampChunk`), `capture.ts` (`capture`,
  `compare`), `testTemplates.ts` (`TEST_YARD`, `TEST_ELL`, `TEST_ARCH`,
  `TEST_SOCKET`: a chest and a socket on a pedestal, Story 1a)
- Elsewhere in `src/story/`: `layout.ts` (`StoryPlacement`, `AreaBox`, `StoryArea`,
  `StartAt`, `buildLayout`, `storyLayout`, `overlayWrites`, `inPlacement`), `baseLayout.ts`
  (`layoutOf(story)`), `overlay.ts` (`applyOverlay`), `camps.ts`, `mapItems.ts`
- Tests: `templates.test.ts` (AC2.5), `../storyGen.slow.test.ts` (AC2.6, AC2.7),
  `../storyGen.perf.test.ts`, `../margin.test.ts` (AC2.2), `../camps.test.ts` (AC2.8),
  `../mapItems.test.ts` (AC2.9), `src/actions/protection.test.ts` (AC2.1)

## Templates

Text layers bottom first, rows north (z 0) to south, characters west to east; a palette
char is a block id, `'air'` or `'keep'` (never water). Limits `TEMPLATE_MAX_X/Y/Z` (64, 48,
64), `TEMPLATE_PALETTE_MAX` 32, `TEMPLATE_MARKERS_MAX` 32. `parseTemplate` refuses unknown
chars, ragged rows, limits, a non-solid foundation and markers outside or with both `at`
and `from`/`to`. Cells are an `Int16Array` at `(y * sz + z) * sx + x`. An orientation
mirrors x first, then turns clockwise seen from above; `toLocal` inverts `toPlaced`.

**Stamping** (`stampChunk`, per chunk, any order): `clearAbove` empties the footprint's
columns above the box, then every cell but `keep`, then `foundation` fills each bottom
column downward through non-solid cells and leaves to the first solid block. The round trip
(stamp, `capture`, `compare`) is 0 in all 8 orientations across a chunk corner.

## Layouts

`buildLayout(story, heightAt)` places every `StoryPlacement` (`onSurface`: y + the base's
`heightAt` at the footprint's centre), names markers `'<placement>.<marker>'`, resolves
area boxes (`{ marker, margin?, top? }`: grown horizontally, `top` to `WORLD_HEIGHT − 1`)
and the start; problems go to `errors` (`checkStory` refuses them), never a throw.
`storyLayout` caches per story. Generator 5 (`TerrainV5.layout`): the base chunk, then
the stamps; `placesIn` drops places inside a placement's box, `oreHost` is false where the
overlay writes, so the radar agrees (AC2.7). Cost 1.04 × the base (limit 1.2).

## Protection and the margin rule

`Area.protect` (a condition; `open` cells take blocks: Trial 1a) makes `break`, `startBreak` and `place` answer `protected`
in its cells, also a break whose carried block above (`needsSupport`) is protected; the
check follows `reach` and the cell checks (`src/actions/CLAUDE.md`). Only
`LocalSession.protectedAt` (one condition context per action) answers it
(`pipeline.test.ts`). **The margin rule** (`checkStory`): every `closed` marker, grown by
`STORY_MARGIN` (5) horizontally, from its bottom to the world top, lies in boxes of
protected areas. `margin.test.ts` proves 5 with the player physics (sprint jumps from any
platform beyond reach no wall top; 4 fails). The ground below the closed marker's bottom
stays open.

## Story camps, marks, the map and the shell

Camps: `storyCampsHolding` gives the camps whose `while` holds, ids `STORY_CAMP_BASE`
(2⁴⁵) + index; `CreatureSim.setStoryCamps` keeps those that stay, drops the others with
their creatures and respawn timers; `Game` calls it on load and after every flag change.
Marks (`marksShown`) and the boxes protected now (`protectedBoxes`) feed the map layers
`marks` and `zones` (`src/radar/layers/CLAUDE.md`). Dev tools "Zone outlines":
`src/render/ZoneOutlines.ts`. The bot: `docs/story-internals.md`, "The bot".

## Signs (Kit 1c)

Blocks 26 Inscribed stone and 27 Sign board (`isSign`): unbreakable cubes that are items
(palette, dev tools), tiles 30–31. A story's `signs: [{ id, at, title?, texts: [{ if?,
lines }], sets? }]` (`../signs.ts`): `SignIndex` finds a sign by its cell (`at` a cell or a
marker's lowest cell), `signText` gives the first variant whose `if` holds, else "Nothing
is written here.". Limits: `STORY_SIGNS_MAX` 64, `SIGN_TITLE_MAX` 32, `SIGN_LINES_MAX` 8
lines of `SIGN_LINE_CHARS` 48, `SIGN_TEXT_MAX` 280 a variant. `checkStory`: a sign block in
the cell after stamping (`overlayBlockAt`), ids, one sign a cell, the limits, its
conditions like a trigger's; a warning when the last variant has a condition. A sign's
`sets` count as settable flags.

**Reading:** `read { x, y, z }` (both modes; `reach`, `invalid` for no sign block) changes
nothing in `applyAction`; after an accepted read `LocalSession` reports `onSign(cell,
view)` with the text chosen **before** the read's own flags, then sets `sets` like a
trigger (`onFlags`, the book's flag event, then the triggers). `pipeline.test.ts`:
`signText` and `readSign` only in `Session.ts`. **The panel** (`src/ui/SignPanel.ts`):
the place input on a sign submits `read` (crosshair hint "Right click: Read", "Place:
Read", LT "Read"); `onSign` opens it over the running game (title or the block's name,
the lines, "Close" with the controller's focus). It closes by Esc, E, B, Y, Start (then
pauses), the browser's Back, "Close", a click or tap outside the panel, out of reach, a
pause, a death or a new session; it frees the mouse, hides the HUD and covers the touch
controls. 640 × 360 shows eight lines of 48 characters without scrolling. Test API:
`ui.screen` `'sign'`, `ui.sign` (cell, title, lines, a slate's `page`).

**Slates (Trial 1f):** block 31 (`isSign`, tile 36). `Story.newest` gives every slate a second page
(`withNewest`, by the block, not by the entry; `SignView.newest`); `docs/story-kit.md`, "Signs". The panel turns
by `.sign-turn`; `Game.slatePage` opens the other page when the slate is used again within `SLATE_TURN_MS`.
A trigger's `say` on a read is shown again when the panel closes (`signSay`), as the panel hides the HUD.

## Sockets (Guide 1b)

`src/story/sockets.ts` (`checkSockets`, slow test `sockets.slow.test.ts` for every story) refuses a
`blockAt` cell that is not free, has nothing to place against or cannot be aimed at. Keep the cells in
front of and behind a socket free and clear base trees near it. Rule and examples:
`docs/story-kit.md`, "Guiding the map and the sites".
