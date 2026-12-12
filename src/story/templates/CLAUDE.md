# src/story/templates/ — templates, layouts, stamping, protection (Kit 1b)

Pure core like `src/story/` (rules there). Plan: `docs/kit-1-plan.md` (6.9–6.11);
decisions: `docs/kit-1b-report.md`. How to write one: `docs/story-kit.md`.

## Files

- `template.ts` (`Template`, `PaletteEntry`, `KEEP` −1, `ParsedTemplate`, `parseTemplate`,
  `templateOf`, `cellIndex`), `orient.ts` (`ORIENTATIONS`: 4 rotations × mirror,
  `orientedSize`, `toPlaced`, `toLocal`), `stamp.ts` (`PlacedTemplate`, `placeTemplate`,
  `worldCell`, `worldMarker`, `touchesChunk`, `stampChunk`), `capture.ts` (`capture`,
  `compare`), `testTemplates.ts` (`TEST_YARD`, `TEST_ELL`, `TEST_ARCH`)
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

`Area.protect` (a condition) makes `break`, `startBreak` and `place` answer `protected`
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
`src/render/ZoneOutlines.ts`. The bot: `src/story/CLAUDE.md`, "The bot".
