# Map 1a report: zoom and the layer catalogue

Plan: `docs/map-1-plan.md` (part 1a). Rules now: `src/radar/layers/CLAUDE.md`,
`src/radar/CLAUDE.md`, `docs/architecture.md` ("Radar on screen"), `src/input/CLAUDE.md`,
`src/bench/CLAUDE.md`.

## What was built

- **Layer catalogue** (`src/radar/layers/`): `MAP_LAYERS` (coal, iron, shaft, cave,
  chest, camp) as plain data with JSON-safe reveal rules (`MapRule`, `evalRule`), the
  static check `checkLayers`, layer states (hidden, revealed, forced), the focus of a
  tracked `mine` task, the "New on the map" notice line and the per-view selection
  (`scanRadii`, `viewScan`). `src/radar/kinds.ts` and `src/radar/focus.ts` are gone; the
  old behaviour is pinned by the frozen expectation table of AC1.4.
- **Zoom**: the circle 32 / 48 / 96 (`KeyZ`, D-pad up, settings row), the map 48 / 96 /
  192 ("−" / "+", the wheel, D-pad down / up on the tab). Ores reach at most 96, places the
  zoom; the map hatches ground without loaded chunks; rings at thirds with labels; an "N"
  on the circle's rim and above the map's centre.
- **Symbols**: a fixed radius by "Map symbol size" (4 / 5 / 6 px) independent of the
  circle's size, growth on the map capped at 1.3 ×, and the overlap rule (`Declutter`).
- **Legend toggles**: one button per shown layer, stored as differences in
  `settings.mapLayers`; forced rows are disabled ("· always shown").
- **Opening the map**: `KeyM`, pad Select, a tap on the touch circle. Controls list and
  pad hints name the new inputs (a new `select` glyph).
- **Settings**: `mapZoom`, `circleZoom`, `mapSymbolSize`, `mapLayers`, decoded tolerantly.
- **Dev tools "Map"** (reveal all, per-layer Auto / Force / Hide, ring, focus), the lab
  scenario `map` at the new anchor `mapView`, the bench scenario `radarWide` (suite 9) with
  radar scan and draw times in the result and a radar light.
- **Tests**: unit tests for rules, catalogue, states, declutter, settings, dev tools,
  bench radar times and the scenario; `scanCost.solo.test.ts` wide case; new
  `e2e/mapLayers.spec.ts` (readability sweep on the real 1280 × 720 and 640 × 360 layouts,
  zoom, rings, toggles and their storage, hatch) and additions to `radar`, `radarMap`,
  `radarTouch`, `gamepad`, `devPanel`, `bench`, `ui`, `gamepadMenus`, `touchLayout`.

## Decisions and deviations

- **`RADAR_MAP_PLACES` 4 → 6**: the plan's catalogue gives places a map limit of 6. AC3.1
  ("the scan at 48 / 48 equals today's") is read as the scan function and the agreement
  tests unchanged with the same inputs; the places tie test pins `placesPerKind: 4`.
- **The circle's entries come from the shared scan**: the scan keeps 8 per ore layer and 6
  per place layer; the circle takes the first entries of each layer within its range. The
  scan covers every layer that is not hidden, whatever its toggle, so the legend keeps its
  distance texts for a layer switched off.
- **Overlap**: a shrunk symbol never gets smaller than `MAP_SYMBOL_MIN_PX` (3.5), so AC4.1's
  lower bound holds; a symbol that would still overlap is left out. `getState` lists only
  drawn symbols (the circle's `entries` too), so a spec that counted 4 coal entries on the
  circle now accepts 3–4.
- **A forced legend row** is a disabled button with `data-pad-skip` (not a plain row), so
  the layout of rows stays one kind.
- **On the map the "N"** sits left of the top ring label, the ring labels right of the
  centre line, so neither covers the other.
- **Pad hints only exist on screens**: the "in play" hints of AC2.4 are the controls list
  (pause menu); the Map tab's hints say "Zoom" and "Show / hide".
- **D-pad on the Map tab**: up zooms in, down zooms out; `PadFrame.navDpad` keeps those
  from the focus system, so the legend rows are reached with the left stick (or left /
  right). Select closes the tab again.
- **Touch tap**: down on the circle and up anywhere within `MAP_TAP_MAX_MS` and
  `MAP_TAP_SLOP_PX`; the touch controls still get the finger, so a drag turns as before.
- **Dev overrides** act only in lab worlds and are reset with every world load. The layer
  chooser is one button per layer cycling Auto → Force → Hide (instead of a chooser plus
  three buttons): fewer presses with the pad and one button per answer line.
- **Lab scenario `map`**: the plan asks for "book open at chapter 8, task 27 tracked", but
  task 27 belongs to chapter 7; `openChapter: 7` tracks task 27 by itself (its first
  task). `scripts/mapAnchor.ts` found offset (12, −147) from the spawn, 147.5 blocks away,
  missing nothing (coal 6, iron 12, cave 47, shaft 86, chest 94, camp 106 blocks; the
  ring-1 border is 29 blocks outward). The anchor exists for generator 4 only, like the
  other generator-4 anchors.
- **Bench `radarWide` plays in a generator 4 world** (from its spawn), not in the bench's
  generator 1 world: generator 1 has no places, so the wide map would draw only ores. It
  loads its world inside the block like `caves` (before it, which stays last). The
  off-screen map is a detached `MapTab` of 320 px (`BENCH_RADAR_MAP_PX`), about a phone's.
- **Radar times in the record**: an extra JSON key `rad` beside the fixed columns, so the
  format stays 1 and older readers still parse new records; scenario ids may now contain
  capitals (`radarWide`). The `radar` scenario reports its times as well.
- **Phones**: a world's pause menu at most 480 px high leaves "Radar circle zoom" and "Map
  symbol size" to the settings page; with them the menu would be 48 px taller than 360 px.
  Touch players zoom the map on the tab itself and the circle from the settings page.
- **The readability sweep (AC4.1) runs without `test=1`**: test mode keeps a 960 × 540
  view whatever the window, so the sweep opens `?lab=map`, starts it with its play button
  and waits on draw counts.

## Feel values chosen as constants (`src/game/config.ts`)

`MAP_ZOOM_RADII` [48, 96, 192], `CIRCLE_ZOOM_RADII` [32, 48, 96] (defaults 48 / 48),
`MAP_ORE_RANGE` 96, `MAP_SYMBOL_PX` [4, 5, 6], `MAP_LABEL_PX` [9, 10, 12],
`MAP_SYMBOL_GROWTH` 1.3, `MAP_OVERLAP_SHARE` 0.25, `MAP_SHRINK` 0.6, `MAP_TAP_MAX_MS` 300,
`MAP_TAP_SLOP_PX` 10, `BENCH_RADAR_SCAN_MS` 4, `BENCH_RADAR_DRAW_MS` 6,
`BENCH_RADAR_MAP_PX` 320. No device test was added (plan section 9).

## Measured performance

Node, this container (`scanCost.solo.test.ts`, best of rounds, seed 1337, generator 4,
balanced, few trees, chunks loaded within 64): today's scan warm 1.32 ms, cold 14.9 ms;
the widest zoom (ores 96, places 192) warm 3.61 ms (limit 3 × = 3.96 ms), cold 48.8 ms
(limit 60 ms). Both hold, the warm one with about 10 % to spare. The browser numbers of
`radarWide` come from software WebGL here and are no evidence; the next `perf-run` on a
real device gives the radar light.

## Known issues

- The warm wide scan is close to its limit (2.7 × of 3 ×). If it fails on a busy machine,
  the plan's fallback applies: restrict the place scan to the regions inside the zoom
  circle and cache their sorted lists.
- Hint labels ("3↓") are not part of the overlap rule; near the player on the map they
  can touch a neighbouring symbol (see `map-tab`).
- The bench start page still says "Takes about 5 minutes"; two more scenarios add about
  40 s to a full run.

## For the Pi side

Nothing: no save format, protocol, build variable or package changed.

## Hard rule 1

Checked: every symbol, the hatch and the new `select` glyph are drawn by code; no
third-party names or assets were added.

## Suggestions for Map 1b

- Add the new layers as catalogue rows; reuse the dev tools' ring override for the borders.
- Check the legend on 640 × 360 with all 1b rows (it scrolls already).
- If the wide scan grows with the new layers, do the region restriction first.
