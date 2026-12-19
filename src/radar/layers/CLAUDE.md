# src/radar/layers/ — the map's layer catalogue (Map 1a, 1b)

Pure core like `src/radar/`. Plan: `docs/map-1-plan.md` (built); decisions:
`docs/map-1a-report.md`, `docs/map-1b-report.md`. The scan and its rules: `src/radar/CLAUDE.md`; drawing:
`docs/architecture.md`, "Radar on screen".

## Files

- `rules.ts` (`MapRule`, `MapContext`: aliases of `src/story/conditions.ts` since Kit 1a;
  `evalRule`, `passesFilter`, `eachRule`),
  `catalogue.ts` (`MapLayer`, `MAP_LAYERS`, `ORE_LAYERS`, `PLACE_LAYERS`, `layerByKey`,
  `rangeOf`, `checkLayers`), `states.ts` (`layerStates`, `MapDev`, `NO_DEV`, `focusOf`,
  `effectiveFocus`, `viewLayers`, `shownLayers`, `newlyRevealed`, `progressMapLine`),
  `view.ts` (`scanRadii`, `viewScan`), `declutter.ts` (`Declutter`); 1b: `borders.ts`
  (ring borders, the warning edge, `placeBorderLabel`), `zones.ts` (`dangerRadius`,
  `zoneRadiusAt`), `targets.ts` (`taskTarget`, `TargetCache`)
- Tests: `rules.test.ts` (AC1.1), `catalogue.test.ts` (AC1.2, AC1.4: the frozen tables of
  B1–E1's kinds per generator), `states.test.ts` (AC1.3, AC1.5, 1b), `declutter.test.ts`
  (AC4.2), `borders.test.ts` (AC8.1, AC8.3), `zones.test.ts` (AC9.2), `targets.test.ts`
  (AC11.1); `src/radar/scanCamps.test.ts` (AC9.1); helper `src/testing/mapContext.ts`
- Elsewhere: `src/game/Radar.ts` (states, focus and radii per step), `Game` (`mapContext`,
  the notice, `mapDev`), `src/ui/MapTab.ts`, `src/ui/RadarCircle.ts`, `src/ui/DevPanel.ts`

## The catalogue

`MAP_LAYERS` is plain data, one row per layer in legend order: `key` (stable, stored in
settings), `category`, `source` (`veins`, `places`, `camps`; from the shell: `self`,
`players`, `spawn`, `rings`, `target`), `block` (an ore's), `species?` (a camp's), `label`,
`symbol` (shape, colours), `priority` (lower wins the overlap rule), `limits`
(`{ circle, map }` per layer), `range` (blocks, or `'zoom'`), `default` (the toggle),
`reveal` (a rule), `forced?` (a rule), `focus?` (`'mineTarget'`, `'huntSpecies'`),
`filter?` (an element's ring), `views` and `legend?` (false: no row). Shipped: coal and
iron (priority 3, limits 4 / 8, range 96, revealed by the radar's feature, focus
`mineTarget`), shaft and cave (priority 2, limits 2 / 6, range the zoom, radar and
generator 3), chest and camp (as the places, generator 4). Map 1b: `animal<id>` per
non-hostile species ("Tufthop camp", priority 2, limits 2 / 8, radar and (chapter 6 or, Polish
5, `huntReached` of its species: any book, story books too), focus `huntSpecies`), `players` (priority 1, limits 3 / 3, `inRoom`), `spawn` (map only, radar),
`borders` (an overlay, no symbols, radar), `target` (priority 0, limits 1 / 1, revealed and
forced by `hasTarget`), `self` (forced always, no legend row). Kit 1b, revealed by
`storyWorld`: `zones` ("Protected areas", map only, an overlay: the boxes protected now as
translucent red rectangles, legend "· 2 boxes") and `marks` ("Story marks", a violet
swallow-tailed banner, limits 2 / 8, rim arrows); both come from the shell (`RadarStep.marks`,
`.zones`; `src/story/templates/CLAUDE.md`).
`checkLayers` (unit-tested on `MAP_LAYERS`) refuses unknown or duplicate keys, a layer
without a view and rules naming an unknown feature, task, chapter or item.

## Rules, states, focus

A `MapRule` is the story kit's `Condition` (Kit 1a: `src/story/CLAUDE.md`), JSON-safe:
`all`, `any`, `not`, `always`, `feature`, `taskDone`, `chapterReached`, `tracked`,
`playerRing`, `generator`, `mode`, `level`, `hasItem`, `inRoom`, `hasTarget` (1b), and
`flag`, `time`, `inArea`, `storyWorld`. `MapContext` carries the book, tables, record,
tracked task, mode, generator, feet, ring (`ringOf` of the distance to the spawn), spawn,
room, inventory, the tracked task's `target` (1b), the world's flags, the time of day and
the story's areas (empty outside story worlds). Creative has no book: `layerStates`
evaluates with `complete`, so feature, task, chapter and level rules hold there; this is
the one place that rule lives.

A layer is `hidden` (no legend row, not scanned, not drawn), `revealed` (a legend toggle)
or `forced` (drawn always, a disabled row "· always shown"); forced wins. The toggle is the
stored difference (`settings.mapLayers`) or the layer's default. `viewLayers` gives the
drawn layers of a view; on the circle a focus narrows the layers with the same `focus`
rule to the focused one (a forced layer is never narrowed). `focusOf(tracked)`: a `mine`
task whose target the layer's block drops with an iron pickaxe; a `hunt` task the camp
layer of its species (1b). The map ignores the focus.

**Task targets** (1b): a `Task` may carry `mapTarget` (tasks 27: the nearest natural camp
of its species in ring ≤ 1; 30: the nearest guard camp's shaft, one above its collar).
`taskTarget` searches `MAP_TARGET_RADIUS` (512) around the feet; `Game` asks a
`TargetCache` (one search per 16-block square, from its centre) and puts the result in
the context, so `hasTarget` reveals and forces the layer.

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
Hide, "Ring" (Auto, 0–3: overrides the context's ring, the borders and the warning edge),
"Focus" (Auto, None, every layer with a focus rule: coal, iron, the animal camps).
In memory only (`Game.mapDev`), reset with every world load, never used outside lab
worlds. The bench's `radarWide` reveals every layer the same way. The lab scenario `map`
stands at the anchor `mapView` (spawn + `MAP_VIEW_OFFSET` (12, −147), the ground's y,
generator 4), found by `scripts/mapAnchor.ts`: coal and iron within 48, a shaft, a cave
and a chest within 96, a Snarlstump camp, both animal species, the ring-1 border and the
spawn within 192.

## Extension points

- A new layer: one row in `MAP_LAYERS` (a new key, never reused) with its reveal rule and
  symbol; a new source of entries is a `source` value and a branch in `scanRadar` (a
  scanned one, in `SCANNED_SOURCES`) or in `Radar.withExtras` (one from the context).
- A new rule kind: one union member in `Condition`, one case in `evalCondition`, its check
  in `checkLayers` (and `checkStory`) and a true and a false case in `conditions.test.ts`.
- A new task target: one `MapTargetKind` (`src/progress/tables.ts`, checked by
  `checkTables`) and its branch in `taskTarget`.
