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

- **The wide scan's cost (AC3.2)**: the first version walked every ore cell column within
  96 for each ore layer and failed the warm 3 × limit in CI (3.01 ×). The plan's fallback
  (restrict the place scan to the regions in the zoom circle) would not have helped: places
  were already cached per region, the cost was the ore walk. The scan now walks the columns
  in square rings outward from the feet and skips a column whose veins cannot come nearer
  than the layer's current last entry (a strict lower bound, so the result is unchanged;
  `scan.test.ts` compares it with a walk over every column). The ores got so cheap that
  B2b's AC5.4 (places at most 1.2 × the ore scan, cold) then failed at 1.25 ×, so the place
  scan walks its regions in rings the same way (a region is skipped past a full list's
  last entry, past the radius once a place is in range, else past the nearest so far);
  `scan.test.ts` compares it with every place in reach. Every scan got cheaper, today's
  included, and no limit was changed. A place that cannot enter its list no longer asks the
  chest probe. With a warm scan now about 0.2 ms, single runs were mostly noise:
  `scanCost.solo.test.ts` takes each warm sample as the mean of 10 scans in a row, and
  AC5.4 measures four rounds like AC5.3 (the places add about 0.003 ms).

- **The issue link** (first CI run): 25 scenarios, the radar lines and `rad` made a quick
  run's link longer than `BENCH_ISSUE_URL_MAX` (7 000) with CI's GPU name (6 875 here), so it
  went without its JSON. A real suite 9 run would too (issue #37, suite 3 with 13 scenarios,
  already needed 4 400). `issueUrl` now tries, before dropping the JSON, the verdict, the
  ready line and the JSON without the table (`TABLE_LEFT_OUT_LINE`): sessions read the JSON
  and the lights come from it. The copied text is unchanged.
- **The phone legend** (CI): the toggles made each legend row a 32 px button and added the
  zoom row. In CI's fallback font (DejaVu Sans; this container renders Inter) the tabs beside
  the map took three rows, and the last legend row ended at 380 of 360 px, breaking B2b AC6.3
  ("no scrolling"). Up to 480 px high the Map tab's tabs have 8 px side padding and 14 px
  text (two rows in both fonts) and rows and zoom buttons are 28 px: the last row ends at
  326 px in DejaVu Sans, Liberation Sans and Inter alike (measured by forcing each font).
- **Test timeouts and load**: the readability sweeps (18 real draws) get 180 s and the
  three references 120 s, like other real-page specs; CI's software-rendered pages took over
  60 s. The sweeps' real pages store render distance 2 first (`storeSmallSettings`, as
  `openMenu` does): at the default distance they starved the other CI workers, and a
  reference screenshot beside them timed out. `map-tab-phone` therefore shows the hatch
  around the loaded 5 × 5 chunks.
- **AC7.1's references run at 960 × 540**: in CI the third reference (`map-legend-toggles`)
  timed out in four runs. CI's step times showed why: captures of the 1280 × 720 page took
  11.5 s (`map-tab-wide`) and over 30 s, every 960 × 540 reference 1 to 3.5 s. The test now
  runs at the test view's size, which gives the same pixels for the Map tab. On the way, the
  legend reference clips the whole Map tab (the legend's own box is as wide as its text, 9 px
  wider in CI's DejaVu Sans) and switches the layers through `__mc.setLayer` (AC2.5 clicks the
  rows). To see CI's layout here, Chromium can be started with a `FONTCONFIG_FILE` that
  rejects Inter (it falls back to DejaVu Sans): the Map 1a specs pass that way.
- **Select opens the map**, so `chestHint.spec.ts` wakes the pad with the right stick click
  (nothing in play) instead of Select; `worldMenu.spec.ts` counts the two new controls rows.

## Feel values chosen as constants (`src/game/config.ts`)

`MAP_ZOOM_RADII` [48, 96, 192], `CIRCLE_ZOOM_RADII` [32, 48, 96] (defaults 48 / 48),
`MAP_ORE_RANGE` 96, `MAP_SYMBOL_PX` [4, 5, 6], `MAP_LABEL_PX` [9, 10, 12],
`MAP_SYMBOL_GROWTH` 1.3, `MAP_OVERLAP_SHARE` 0.25, `MAP_SHRINK` 0.6, `MAP_TAP_MAX_MS` 300,
`MAP_TAP_SLOP_PX` 10, `BENCH_RADAR_SCAN_MS` 4, `BENCH_RADAR_DRAW_MS` 6,
`BENCH_RADAR_MAP_PX` 320. No device test was added (plan section 9).

## Measured performance

Node, this container (`scanCost.solo.test.ts`, best of rounds, seed 1337, generator 4,
balanced, few trees, chunks loaded within 64). First version: today's scan warm 1.32 ms,
cold 14.9 ms; the widest zoom (ores 96, places 192) warm 3.61 ms, cold 48.8 ms. CI then
measured 1.45 → 4.36 ms warm (3.01 ×) and failed the 3 × limit. With the ring walks
(below): today's scan warm 0.20 ms, cold 3.49 ms; the widest zoom warm 0.22 ms, cold
3.51 ms; generator 3 with places 1.02 × the ore scan cold (limit 1.2 ×). The
browser numbers of `radarWide` come from software WebGL here and are no evidence; the next
`perf-run` on a real device gives the radar light.

## Known issues

- Hint labels ("3↓") are not part of the overlap rule; near the player on the map they
  can touch a neighbouring symbol (see `map-tab`).
- The bench start page still says "Takes about 5 minutes"; two more scenarios add about
  40 s to a full run.
- Captures of a 1280 × 720 page take 10 to 30 s in CI (AC7.1 above); a later reference at
  that size should use the test view's 960 × 540.

## For the Pi side

Nothing: no save format, protocol, build variable or package changed.

## Hard rule 1

Checked: every symbol, the hatch and the new `select` glyph are drawn by code; no
third-party names or assets were added.

## Suggestions for Map 1b

- Add the new layers as catalogue rows; reuse the dev tools' ring override for the borders.
- Check the legend on 640 × 360 with all 1b rows (it scrolls already).
- If the wide scan grows with the new layers, do the region restriction first.
