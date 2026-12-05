# src/radar/layers/ — the map's layer catalogue (Map 1a)

Pure core like `src/radar/`. Plan: `docs/map-1-plan.md` (1a built, 1b planned); decisions:
`docs/map-1a-report.md`. The scan and its rules: `src/radar/CLAUDE.md`; drawing:
`docs/architecture.md`, "Radar on screen".

## Files

- `rules.ts` (`MapRule`, `MapContext`, `evalRule`, `passesFilter`, `eachRule`),
  `catalogue.ts` (`MapLayer`, `MAP_LAYERS`, `ORE_LAYERS`, `PLACE_LAYERS`, `layerByKey`,
  `rangeOf`, `checkLayers`), `states.ts` (`layerStates`, `MapDev`, `NO_DEV`, `focusOf`,
  `effectiveFocus`, `viewLayers`, `shownLayers`, `newlyRevealed`, `progressMapLine`),
  `view.ts` (`scanRadii`, `viewScan`), `declutter.ts` (`Declutter`)
- Tests: `rules.test.ts` (AC1.1), `catalogue.test.ts` (AC1.2, AC1.4: the frozen tables of
  B1–E1's kinds per generator), `states.test.ts` (AC1.3, AC1.5), `declutter.test.ts`
  (AC4.2); helper `src/testing/mapContext.ts`
- Elsewhere: `src/game/Radar.ts` (states, focus and radii per step), `Game` (`mapContext`,
  the notice, `mapDev`), `src/ui/MapTab.ts`, `src/ui/RadarCircle.ts`, `src/ui/DevPanel.ts`

## The catalogue

`MAP_LAYERS` is plain data, one row per layer in legend order: `key` (stable, stored in
settings), `category`, `source` (`veins` or `places`), `block` (an ore's), `label`,
`symbol` (shape, colours), `priority` (lower wins the overlap rule), `limits`
(`{ circle, map }` per layer), `range` (blocks, or `'zoom'`), `default` (the toggle),
`reveal` (a rule), `forced?` (a rule), `focus?` (`'mineTarget'`), `filter?` (an element's
ring) and `views`. Shipped: coal and iron (priority 3, limits 4 / 8, range 96, revealed by
the radar's feature, focus `mineTarget`), shaft and cave (priority 2, limits 2 / 6, range
the zoom, radar and generator 3), chest and camp (as the places, generator 4).
`checkLayers` (unit-tested on `MAP_LAYERS`) refuses unknown or duplicate keys, a layer
without a view and rules naming an unknown feature, task, chapter or item.

## Rules, states, focus

A `MapRule` is JSON-safe: `all`, `any`, `not`, `always`, `feature`, `taskDone`,
`chapterReached`, `tracked`, `playerRing`, `generator`, `mode`, `level`, `hasItem`,
`inRoom`. `MapContext` carries the book, tables, record, tracked task, mode, generator,
feet, ring (`ringOf` of the distance to the spawn), spawn, room, inventory and an unused
`flags` (room for world flags; no rule reads it). Creative has no book: `layerStates`
evaluates with `complete`, so feature, task, chapter and level rules hold there; this is
the one place that rule lives.

A layer is `hidden` (no legend row, not scanned, not drawn), `revealed` (a legend toggle)
or `forced` (drawn always, a disabled row "· always shown"); forced wins. The toggle is the
stored difference (`settings.mapLayers`) or the layer's default. `viewLayers` gives the
drawn layers of a view; on the circle a focus narrows the layers with the same `focus`
rule to the focused one (a forced layer is never narrowed). `focusOf(tracked)`: a `mine`
task whose target the layer's block drops with an iron pickaxe. The map ignores the focus.

**"New on the map"** (`progressMapLine`): after a progress step with a task, chapter,
level or unlock outcome, the layers that went from hidden to shown (states without toggles
or dev overrides) make one notice line ("New on the map: Camp"); nothing for loads, ring
changes, a new tracked task or the radar's own unlock ("Unlocked: Radar" says it).

## Views and the scan

One scan serves both views (`scanRadii`): ores to `min(max(circle, map zoom),
MAP_ORE_RANGE)`, places to the larger zoom; a view not shown adds nothing. The scan covers
every layer that is not hidden, whatever its toggle (the legend keeps its distance texts).
`viewScan` takes per drawn layer the scan's entries within `rangeOf(layer, zoom)`, at most
the view's limit, and a rim arrow for a layer with none. A change of the scanned layers or
the radii makes a scan due; a change of states, toggles, focus, zoom or symbol size a draw.

**The overlap rule** (`Declutter`, scratch typed arrays, no allocation per symbol): in
order of priority, then distance, key, x, y, a symbol that overlaps a placed one by more
than `MAP_OVERLAP_SHARE` of the smaller radius shrinks to `max(MAP_SYMBOL_MIN_PX,
r × MAP_SHRINK)` if that clears it, else it is left out. The result does not depend on
input order. `getState` lists only drawn symbols.

## Dev tools and the lab

The dev tools' "Map" section (lab worlds, F4; `src/scenarios/devTools.ts`: `DEV_MAP_RINGS`,
`DEV_MAP_FOCUS`, `cycleDevLayer`): "Reveal all", one button per layer cycling Auto, Force,
Hide, "Ring" (Auto, 0–3: overrides the context's ring), "Focus" (Auto, None, Coal, Iron).
In memory only (`Game.mapDev`), reset with every world load, never used outside lab
worlds. The bench's `radarWide` reveals every layer the same way. The lab scenario `map`
stands at the anchor `mapView` (spawn + `MAP_VIEW_OFFSET` (12, −147), the ground's y,
generator 4), found by `scripts/mapAnchor.ts`: coal and iron within 48, a shaft, a cave
and a chest within 96, a Snarlstump camp, the ring-1 border and the spawn within 192.

## Extension points

- A new layer: one row in `MAP_LAYERS` (a new key, never reused) with its reveal rule and
  symbol; a new source of entries is a `source` value and a branch in `scanRadar`.
- A new rule kind: one union member in `MapRule`, one case in `evalRule`, its check in
  `checkLayers` and a true and a false case in `rules.test.ts`.
- Map 1b's layers (borders, animals, danger zones, players, targets) come as rows here.
