# Map 1 plan – Radar and map: controls, layer model, new layers

Read `CLAUDE.md`, `src/radar/CLAUDE.md`, `docs/architecture.md` ("Radar on screen"),
`src/ui/CLAUDE.md`, `src/input/CLAUDE.md`, `src/progress/CLAUDE.md`,
`src/scenarios/CLAUDE.md`, `src/bench/CLAUDE.md`, `e2e/CLAUDE.md` and `docs/testing.md`
first. For Map 1b also read `src/creatures/CLAUDE.md`, `src/enemies/CLAUDE.md`,
`src/guards/CLAUDE.md` and `src/net/CLAUDE.md`. Then read the "Decisions and deviations"
of `docs/phase-8b1-report.md`, `docs/phase-8b2b-report.md`, `docs/phase-8b3b-report.md`,
`docs/fix-ui-1-report.md`, `docs/lab-1b-report.md` and `docs/phase-9e1-report.md`.

Map 1 has two parts, each with its own implementation session, branch and pull request:

- **Map 1a, controls and layer model:** zoom for the circle and the Map tab, opening the
  Map tab directly, layer toggles in the legend, the setting "Map symbol size", the
  overlap rule, the data-driven layer catalogue with reveal rules and three layer states,
  the "New on the map" notice, the Map section of the dev tools, the lab scenario `map`,
  the bench scenario `radarWide`. It ships the layers that exist today (coal, iron, shaft,
  cave, chest, camp) and must be shippable on its own. Branch: the one assigned to the
  cloud session, else `map-1a-controls`.
- **Map 1b, new layers and task markers:** other players in a room, animal camps (one
  layer per species), hostile camps as danger zones, ring borders with the circle's warning
  edge, the spawn point, task target markers (tasks 27 and 30). Branch: the assigned one,
  else `map-1b-layers`. It starts from `main` with Map 1a merged.

The sessions are autonomous: do not ask the owner questions. Where this plan leaves a
detail open, choose the simplest option consistent with it and record it in the part's
report (`docs/map-1a-report.md`, `docs/map-1b-report.md`), section "Decisions and
deviations". Tests name their criterion in the title ("Map 1a AC2.3"). No device tests
are planned (section 9).

## 1. Goal

The radar becomes a small map system. The player can zoom the circle and the Map tab, open
the map with one key or button, and choose what it shows. What a layer shows comes from
one catalogue. Each layer has a reveal rule over the player's progress and position, so
later parts (and a later story mode) add layers and rules without touching the drawing
code. Symbols stay readable at every zoom on a 640 × 360 phone and on PC: a bigger circle
gives more room, not bigger symbols, and crowded symbols give way by importance.

## 2. Findings of the planning session

1. **Hostile camps and guarded chests are already on the radar** (9E1): Snarlstump camps
   are the place kind `camp` (a point), guarded chests the chest with a red frame, both on
   generator 4 from radar unlock. Map 1 keeps their reveal and changes the camp's drawing
   to a danger zone in 1b.
2. **Ores cannot follow a 176+ zoom.** `VeinIndex` holds at most 2 048 ore columns of
   6 × 6 blocks, about a 150-block radius, and depth hints mean little that far out. Places
   are cached per 64-block region (256 regions): a 192 radius is 49 regions, cheap.
3. **The loaded terrain is small.** Touch loads 5 chunks (about 80 blocks), PC 8 (about
   128). At zoom 192 most of the map has no loaded chunks under it.
4. **Free inputs:** `KeyM` and `KeyZ` are unused on the keyboard; pad `SELECT` (8) and
   D-pad `UP` (12) are unused in play. The circle takes no pointer today.
5. **Docs budget:** `src/radar/CLAUDE.md` is at 7 250 of 8 000 bytes,
   `src/ui/CLAUDE.md` at 7 995, `src/scenarios/CLAUDE.md` at 7 986. The layer model gets a
   nested file of its own (`src/radar/layers/CLAUDE.md`). Screen details go to
   `docs/architecture.md`, "Radar on screen".
6. **Iron** is first asked for by task 16 (chapter 4). The radar unlocks with task 8
   (chapter 2), and `radarFocus` already narrows the circle to iron while task 16 is
   tracked.
7. **Animal camps exist on every generator** (`CampPlanner`, 48-block grid plus the spawn
   camp). Hostile camps exist on generator 4 only. Guard camps (9E1) lie in ring ≥ 1 at
   the foot of grid shafts, 209–448 blocks from the spawn on the bot's worlds.

## 3. Decisions made with the owner

1. **Zoom with a range per layer.** Map tab radius 48 / 96 / 192, circle 32 / 48 / 96.
   Ore layers reach at most `MAP_ORE_RANGE` (96) at every level. Places, camps, borders,
   players and markers reach the zoom radius. Default: the circle's middle level (48,
   today's), the Map tab's smallest level (48, today's view).
2. **Outside the loaded chunks** the map draws a neutral dark hatch ("not loaded"); no
   terrain is worked out from the seed.
3. **Zoom input, separate zooms, both stored in settings** (`circleZoom`, `mapZoom`).
   Map: "−" / "+" buttons in the legend column, the mouse wheel over the map, D-pad
   up / down while the Map tab is open. Circle: `KeyZ` and D-pad `UP` in play cycle it; on
   touch the slider "Radar circle zoom" in the settings (a tap on the circle opens the map).
4. **Iron:** revealed with the radar, as today.
5. **Hostile camps:** revealed with the radar, as today (a warning, not a spoiler).
6. **Ring borders:** every border at or inside the player's ring, plus the next one
   outward, from radar unlock. The circle shows a warning edge within
   `MAP_BORDER_WARN` (16) blocks of the next border outward.
7. **The notice** "New on the map: …" fires only for a layer revealed because of a progress
   outcome in this session (task done, chapter, level-up, feature unlocked). It never
   fires on load, for a position or for a change of the tracked task. It is one more line
   of the existing progress notice.
8. **Animal camps:** one layer per species ("Tufthop camp", "Bramblebuck camp"), from
   chapter 6. On the circle only the species of a tracked `hunt` task (the focus).
9. **Task target markers** for task 27 (nearest hostile camp in ring 1) and task 30
   (nearest guard camp's shaft).
10. **Self** always; **other players** always in a room; **coal, shafts, caves, chests**
    with the radar (generator conditions unchanged); **spawn point** always (map only);
    **task marker** forced while its task is tracked.

## 4. Changes to the original scope

Agreed with the owner in the planning session:

1. **Per-layer range instead of one radius for everything** (decision 1). The scope asked
   for three zoom levels with the widest reaching ring 1. Ores stay within 96. Reason: the
   vein index covers about a 150-block radius, and a wider ore scan would rebuild the index
   all the time and break the scan cost limits for little use.
2. **Hostile camps keep their reveal "radar unlocked"** (decision 5). The scope proposed
   "from chapter 7, or the player in ring ≥ 1". Reason: they are shown today, and hiding
   them would make the game more dangerous for a player who wanders out early.
3. **Ring borders: the next border outward is shown too** (decision 6). The scope's rule
   ("while the player is in that ring or further out") could never show the border the
   warning edge warns about.
4. **The notice for progress reveals only** (decision 7). Nothing is saved, so a
   position-based reveal would notify again at every crossing and every load.
5. **Map background outside loaded chunks: a neutral hatch** (decision 2). It needs no
   terrain from the seed, so it costs nothing and gives nothing away.
6. **Circle zoom on touch is a setting** (decision 3), because a tap on the circle opens
   the map.
7. **Animal camps are one layer per species** (decision 8).
8. **Task markers on tasks 27 and 30** (decision 9; the scope asked for at least one).
9. **Additions proposed by the planning session:** distance labels on the map's rings,
   which follow the zoom (thirds of the radius); a north tick "N" on the circle's rim; the
   zoom levels and layer count in the F3 row; the bench scenario `radarWide` with a
   ceiling on scan and draw time.

Agreed with the owner on 2026-12-05 (before Map 1b's implementation):

10. **Ring display: scale circles and ring borders told apart.** Map 1a's three distance
    circles around the player (thirds of the zoom) stay unchanged as the scale: thin,
    faint grey lines centred on the player, labelled with plain distance numbers ("64") in
    grey on the vertical centre line, with no legend row and no toggle. The ring borders
    of 6.11 are circles centred on the spawn: bold dashed lines (at least 2 CSS px), amber
    for the safe zone's edge (`SAFE_RADIUS`), red further out, labelled "Ring 1", "Ring 2"
    in the line's colour on a dark backing where the border crosses the top half, never on
    the vertical centre line, so they cannot collide with the scale labels; a border label
    that would overlap a scale label moves along its circle. The borders get a legend row
    "Ring borders" (key `borders`) that can be switched off like the other layers, revealed
    as decision 6 says. The radar circle uses the same styling (faint scale, bold dashed
    borders); 6.11's warning edge is unchanged. Reason: two kinds of circles on one map
    must never be mistaken for each other.

## 5. Out of scope (do not build)

- Any save format change; remembering visited places or seen camps; fog of war or a
  discovered map; world flags as working state (only the rule model's room for them,
  section 6.3); panning the map; story chapters.
- Creature positions on the map (only camps); room traffic changes (other players use the
  poses that rooms already send).
- Terrain worked out from the seed outside the loaded chunks; a "return to spawn" button.
- New ore or place kinds; new task types; changes to tasks, XP or the bot's routes.
- A separate guard-camp layer: a guarded shaft stays a chest with a red frame (section
  6.10), and task 30's marker points to it.

## 6. Specification

### 6.1 Where things live

- A new pure subdirectory `src/radar/layers/` (inside the ESLint purity glob `src/radar/**`
  and the coverage scope) with its own `CLAUDE.md`:
  - `rules.ts`: `MapRule`, `MapContext`, `evalRule`
  - `catalogue.ts`: `MAP_LAYERS`
  - `states.ts`: `layerStates`, `newlyRevealed`, the focus
  - `declutter.ts`: the overlap rule over symbol boxes
  - 1b: `targets.ts`: task target markers; `borders.ts`: rings and the warning edge
- `src/radar/kinds.ts` and `focus.ts` are folded into the catalogue. `RADAR_KINDS`,
  `circleKinds`, `mapKinds` and `radarFocus` are removed once the equivalence test (AC1.4)
  passes. Shapes and colours move into the layer rows.
- Shell: `src/game/Radar.ts` builds the `MapContext` each step from what `Game` passes in.
  `src/ui/MapTab.ts`, `RadarCircle.ts` and `radarDraw.ts` draw. `src/ui/settings.ts` holds
  the new settings.

### 6.2 The layer catalogue (`MAP_LAYERS`)

One row per layer, plain data (no closures), in priority order:

| Field      | Meaning                                                                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`      | stable string (`coal`, `iron`, `shaft`, `cave`, `chest`, `camp`; 1b: `self`, `players`, `animal1`, `animal2`, `borders`, `spawn`, `target`) |
| `category` | `resource`, `place`, `creature`, `player`, `marker`, `overlay`                                                                              |
| `source`   | `veins` (ore block), `places` (place kind), 1b: `camps` (species), `players`, `rings`, `spawn`, `target`                                    |
| `label`    | legend text ("Coal", "Tufthop camp")                                                                                                        |
| `symbol`   | shape, fill, rim (as `RadarKind` today); `zone` and `line` for 1b                                                                           |
| `priority` | for the overlap rule (6.6): marker 0 > player 1 > place / camp 2 > resource 3; overlays are not decluttered                                 |
| `limits`   | per view: `{ circle, map }` entries per layer (ores 4 / 8, places 2 / 6, camps 2 / 8)                                                       |
| `range`    | `zoom` (the view's radius) or a number (ores: `MAP_ORE_RANGE` 96)                                                                           |
| `default`  | on or off in the toggles (all on in Map 1)                                                                                                  |
| `reveal`   | a `MapRule` (6.3)                                                                                                                           |
| `forced`   | optional `MapRule`: forced while true (the task marker)                                                                                     |
| `focus`    | optional: how the focus narrows this layer on the circle (`mineTarget`, `huntSpecies`)                                                      |
| `views`    | `circle`, `map` or both (spawn: map only)                                                                                                   |

Shipped reveal rules (decisions 4–10):

| Layer                      | Reveal                                  | Part |
| -------------------------- | --------------------------------------- | ---- |
| coal, iron                 | feature `radar`                         | 1a   |
| shaft, cave                | feature `radar` AND generator ≥ 3       | 1a   |
| chest, camp (hostile)      | feature `radar` AND generator ≥ 4       | 1a   |
| self                       | always (forced, not in the toggle list) | 1b   |
| players                    | always (only has data in a room)        | 1b   |
| animal camps (per species) | feature `radar` AND chapter reached 6   | 1b   |
| borders                    | feature `radar` (which borders: 6.11)   | 1b   |
| spawn                      | feature `radar`                         | 1b   |
| target                     | forced: task tracked with a `mapTarget` | 1b   |

"Feature `radar`" is today's `featureUnlocked`. **Creative** worlds (no book) reveal every
layer whose generator condition holds: `layerStates` treats mode `creative` as having
every feature, chapter and task. This is one rule in `states.ts`, not one per row.
`radar=1` in test mode keeps working as today.

### 6.3 Reveal rules (`rules.ts`)

`MapRule` is a JSON-safe union, evaluated by one pure `evalRule(rule, ctx)`:

- combinators: `{ all: MapRule[] }`, `{ any: MapRule[] }`, `{ not: MapRule }`
- `{ always: true }`, `{ feature: Feature }`, `{ taskDone: id }`,
  `{ chapterReached: id }` (the open chapter ≥ id, or the book complete),
  `{ tracked: { type: TaskType, target?: number } }`, `{ playerRing: n }` (ring ≥ n),
  `{ generator: v }` (≥ v), `{ mode: 'gathering' | 'creative' }`, `{ level: n }` (≥ n),
  `{ hasItem: id }` (in the player's slots), `{ inRoom: true }`
- an element filter (not a layer rule): `{ elementRing: n }` (an element's ring ≤ n), used
  by a layer's optional `filter` (shipped: the target of task 27, 6.13).

`MapContext`: `{ progress: WorldProgress | null, tables, record: PlayerRecord | null,
tracked: Task | null, mode, gen, feet: {x,y,z}, playerRing, spawn: {x,z}, inRoom,
inventory: readonly Slot[], flags?: ReadonlySet<string> }`.

**Room for world flags:** `flags` is optional and absent in Map 1. A later story mode adds
one union member `{ flag: string }` and one case in `evalRule`; nothing else changes. A
unit test pins that a context with `flags` evaluates every shipped rule the same (the
field is ignored). `checkLayers(MAP_LAYERS)` (pure, like `checkTables`) rejects unknown
keys, duplicate keys, unknown tasks, chapters, items and features in rules. It runs in
`catalogue.test.ts`.

### 6.4 Layer states (`states.ts`)

`layerStates(ctx, toggles, dev)` gives each layer one of `hidden` (not in the legend, not
drawn), `revealed` (in the legend with a toggle; drawn if toggled on) or `forced` (drawn
whatever the toggle says; in the legend without a toggle, marked "always shown"). Forced
wins over hidden and revealed. `dev` (6.14) can reveal all, force or hide a layer and
override the ring.

**The focus** generalizes `radarFocus`: the tracked task's `mine` target narrows the
circle's resource layers to the matching ore (as today). 1b: a `hunt` target narrows the
circle's animal camp layers to that species. The focus narrows the **circle only**, on top
of the toggles: a toggled-off layer stays off; a forced layer is never narrowed away. The
map ignores the focus.

**The notice:** `newlyRevealed(before, after)` lists the layers that went from `hidden` to
`revealed` or `forced`. `Game` computes the states before and after it applies a progress
outcome (`taskDone`, `chapterDone`, `levelUp`, `unlocked`) and adds the line
`New on the map: Tufthop camp, Bramblebuck camp` to that outcome's notice (`noticeTexts`).
It is never called on load or on a position or tracking change. In a room a guest does the
same when it rebuilds outcomes from the host's messages (`outcomesOfBook`). The radar
unlock itself says "Unlocked: Radar" as today and adds no map line.

### 6.5 Zoom and range

Config (`src/game/config.ts`, "Map"): `MAP_ZOOM_RADII` `[48, 96, 192]`, `CIRCLE_ZOOM_RADII`
`[32, 48, 96]`, `MAP_ZOOM_DEFAULT` 0, `CIRCLE_ZOOM_DEFAULT` 1, `MAP_ORE_RANGE` 96.
Settings: `mapZoom`, `circleZoom` (0–2, decoded tolerantly like `radarSize`).

**One scan serves both views,** as today. Its radii are the larger need of the two views
that show: ore radius `min(max(circle, map), MAP_ORE_RANGE)`, place and camp radius
`max(circle, map)`. A view not shown contributes nothing. `beyond` (rim arrows, "none
within") keeps its far radii (`RADAR_FAR_RADIUS` 96 for ores, `RADAR_PLACE_FAR_RADIUS` 192
for places), each at least the scan radius. A zoom change makes a scan due. The circle
keeps its cube-root scale with the rim at its zoom radius. The map stays linear with the
edge at its zoom radius. A legend row of an ore beyond 96 at zoom 192 reads
`Iron · none within 96` as today. Scan cost: AC3.2.

**Rings and scale labels (map):** three distance rings at thirds of the radius (16 / 32 /
48, 32 / 64 / 96, 64 / 128 / 192), each labelled with its distance at the top. **North
tick:** a small "N" on the circle's rim where north lies (heading-up), drawn by code.

**Background:** loaded chunks as today. Elsewhere a dark diagonal hatch (lines every 6 CSS
px) made once per canvas size.

### 6.6 Symbol size and overlap

**The setting "Map symbol size"** (`settings.mapSymbolSize`, 0 Small, 1 Medium, 2 Large;
default 1), shared by the circle and the map, in the settings after "Radar circle size".
Symbol radius in CSS px: `MAP_SYMBOL_PX` `[4, 5, 6]` (today's circle at Medium draws
about 6). Labels scale with it (font `MAP_LABEL_PX` `[9, 10, 12]`).

- **The circle:** the symbol size no longer depends on the circle size. A larger circle
  only spreads symbols further apart.
- **The map:** symbols grow with the canvas at most `MAP_SYMBOL_GROWTH` 1.3 × (today
  2.2 ×), from the base square (284 px).

**The overlap rule** (`declutter.ts`, pure, used by both views): symbols are placed in
order of priority, then distance (nearer first), then key. A symbol whose disc overlaps an
already placed one by more than `MAP_OVERLAP_SHARE` (0.25 of the smaller radius) is drawn
at `MAP_SHRINK` (0.6 ×) if that clears the overlap, else left out. Labels keep today's rule
(nearer first, one that would cover another is left out). Overlays (zones, borders) are
drawn below the symbols and take part in nothing. No allocation per symbol in the loop
(scratch typed arrays sized by the layers' limits).

### 6.7 Opening the Map tab

- **PC:** `KeyM` opens the inventory on the Map tab. `KeyM` or `Escape` on the Map tab
  closes it (as `KeyE` closes the inventory).
- **Pad:** `SELECT` in play opens it; `SELECT` or `B` closes it (`PAD_PLAY_MAPPING` gains
  `{ button: SELECT, press: { type: 'map' } }`; the menu mapping gets the close).
- **Touch:** a tap on the circle (a `pointerup` within `MAP_TAP_MAX_MS` 300 of its
  `pointerdown`, moved less than `MAP_TAP_SLOP_PX` 10) opens it. A drag that starts on the circle is a look drag as today.
  The circle gets `pointer-events: auto` on touch only.
- **Circle zoom:** `KeyZ` and D-pad `UP` in play cycle 32 → 48 → 96 → 32.
- The **controls list** (pause screen) and the **pad hints** (`PadHints.ts`) gain
  "M: Map", "Z: Radar zoom", "Select: Map", "Up: Radar zoom". The Map tab's pad hints
  read "Up / Down: Zoom", "A: Show / hide".
- Opening needs nothing to be unlocked: a locked radar opens the Map tab's lock text, as
  the tab does today.

### 6.8 The Map tab's legend as toggle list

The legend lists the layers that are not `hidden`, in catalogue order. Each row is a
`button` (`aria-pressed`, `data-layer`) with the symbol, the label and today's distance
text ("Coal · 7 blocks · 2 below"). Click, tap, `Enter` / `Space` and pad `A` toggle it. A
toggled-off row is dimmed with a struck symbol. A forced row is not a button and reads
"… · always shown". Above the rows: "−" and "+" zoom buttons and the radius ("96 blocks").
The rows take part in the focus (`FocusManager`): the Map tab now takes the focus, unlike
8B1 (record in `src/ui/CLAUDE.md`'s pointer). On 640 × 360 the legend column scrolls;
rows are at least 32 px high on touch.

**Toggles** are stored in settings as `mapLayers: Record<string, boolean>` (only the keys
that differ from the layer's default; unknown keys kept and ignored; decoding never
throws). One set for both views (decision of the scope).

### 6.9 Test API and F3

- `getState().radar` gains `zoom: { circle, map }` (radii), `layers: { key, state, on }[]`
  and the circle's entries gain `size` (drawn radius in CSS px). `getState().map` gains
  `symbols: { layer, x, y, r }[]` (drawn, map pixels), `zoom` and `toggles`.
- Test tools: `__mc.setMapZoom(i)`, `__mc.setCircleZoom(i)`, `__mc.setLayer(key, on)`.
- **F3 row "Radar":** `Radar · zoom 48 / 96 · 6 layers · 3 hidden · scan 0.4 ms · draw 0.2 ms`.

### 6.10 Map 1a's layers

coal, iron, shaft, cave, chest (with the guarded variant: red frame, legend "Guarded
chest" when the nearest is one), camp (hostile, still a point in 1a). Behaviour at zoom 48
with every toggle on equals today's (AC1.4) apart from symbol size and decluttering.

### 6.11 Map 1b: ring borders and the spawn point (`borders.ts`)

- **Borders** are the circles of radius `SAFE_RADIUS` + k · `RING_WIDTH` (176, 304, 432,
  …) around the spawn (`CampPlanner.spawn`). Shown: those with k ≤ the player's ring, plus
  k = ring (the next one outward). Map: a dashed line, amber for the safe zone's edge, red
  further out, labelled "Ring 1" / "Ring 2" where it crosses the top half. Circle: the
  border is drawn through the cube-root scale where it lies within the zoom radius.
- **The warning edge:** within `MAP_BORDER_WARN` (16) of the next border outward, the
  circle's rim gets a red arc of 60° centred on the direction away from the spawn. Its
  alpha rises as the distance falls. Pure: `borderWarning(feet, spawn)` → `{ dist, angle }`
  or null.
- **Spawn:** a small flag-on-pole symbol on the map, priority 2; beyond the zoom radius an
  edge arrow; legend "Spawn · 120 blocks".

### 6.12 Map 1b: camps and players

- **Animal camps** (`source: 'camps'`, one layer per animal species in `SPECIES`,
  generated from the table so a future species is one row): `CampPlanner.campsIn` over the
  scan's square, plus the spawn camp; a camp's cell one above its centre's surface (like
  the hostile camp's). Symbols drawn by code: Tufthop a rounded ear shape, Bramblebuck a
  forked antler; distinct shapes, not only colours. Permanent, no world probe. Limits 2 / 8. Cache: the planner's cell cache (no new cache).
- **Hostile camps as danger zones:** the `camp` layer draws a translucent red disc of
  radius `dangerRadius(tier)` = the tier's aggro radius (`SNARL_AGGRO_RADIUS_1` / `_2`, 10 / 12) + `SNARL_LEASH` (8) with the claw symbol at its centre. On the circle the disc's rim is
  mapped through the cube-root scale (24 points). The zone is an overlay, the claw a
  symbol.
- **Other players** (`source: 'players'`): in a room, each other member's last drawn pose
  (what the overlay already holds), as a small arrow in that player's look colour, its
  name's first letter beside it on the map. Shown at any distance within the zoom; beyond
  it a rim arrow. No traffic change.
- **Self:** the player arrow as today, now a forced catalogue row (always drawn on top).

### 6.13 Map 1b: task target markers (`targets.ts`)

- `Task` gains an optional `mapTarget` (table data only, not saved): task 27
  `{ kind: 'hostileCamp', filter: { elementRing: 1 } }` (the nearest hostile camp in ring
  1; the rule of `nearestHostileCamp` in `src/scenarios/devTools.ts`, which the bot's
  `src/bot/fight.ts` also uses); task 30 `{ kind: 'guardCamp' }` (the nearest guard camp's
  shaft centre; `nearestGuardCamp`, `src/guards/guardCamps.ts`). Move the shared search
  into a pure module if `src/radar/` may not import `src/scenarios/`. `checkTables` checks the field.
- `taskTarget(task, ctx, planner)` → `{ x, y, z } | null`, pure, cached per (task, feet
  cell / 16). Search radius `MAP_TARGET_RADIUS` 512; none found shows nothing.
- The `target` layer is forced while the tracked task has a `mapTarget` and a target was
  found. Symbol: a flag in the tracker's colour with a pulsing ring (pulse driven by the
  draw step, not wall time in the core). Within the zoom it is drawn, else a rim arrow
  with the distance ("Target · 240 blocks"), on the circle and the map. Priority 0.

### 6.14 Lab and dev tools

- **Dev tools (F4), section "Map"** (only while the dev tools are on; state in memory,
  never saved): "Reveal all" (toggle), "Layer" (a chooser of all catalogue keys) with
  "Auto / Force / Hide", "Ring" (Auto, 0, 1, 2, 3: overrides `playerRing` and, 1b, the
  borders), "Focus" (None, coal, iron; 1b: the animal species, target). The panel's button
  count in `e2e/devPanel.spec.ts` rises accordingly.
- **Lab scenario `map`** ("Map and radar", "Zoom out, switch layers on and off"): seed
  1337, generator 4, Adventure, book open at chapter 8, task 27 tracked (1b: its marker).
  A new anchor `mapView` (`src/scenarios/types.ts`, `resolve.ts`), found by
  `scripts/mapAnchor.ts`: a surface cell 130–165 from the spawn with coal and iron within
  48, a shaft, a cave and a full chest within 96, and a hostile camp, the ring-1 border
  and the spawn within 192. 1b adds both animal species within 192. If no such cell
  exists, take the one that misses the fewest and record it.

### 6.15 Bench

The bench scenario `radarWide` (suite version 9, before `caves`, which stays last): the walk
of `radar` with the circle at zoom 96 and the Map tab surface drawn at zoom 192 off screen
(the same `MapTab.draw` into a detached canvas, every `RADAR_DRAW_STEPS`), all layers
revealed through the dev override. It records the radar's scan and draw times (median and
p95) beside the frame times. Ceiling (judged on real devices in a `perf-run`, light
`yellow` above, `red` above twice): scan p95 ≤ `BENCH_RADAR_SCAN_MS` 4 ms, draw p95
(circle + map) ≤ `BENCH_RADAR_DRAW_MS` 6 ms. Software WebGL numbers are not evidence.

## 7. Acceptance criteria

### Map 1a

- **AC1.1** Every rule kind of 6.3 evaluates as specified, with true and false cases, in
  `rules.test.ts`; `all`, `any` and `not` nest; a context with `flags` changes no shipped
  result.
- **AC1.2** `checkLayers(MAP_LAYERS)` returns no errors. Variants with a duplicate key, an
  unknown task, chapter, item or feature each give a named error.
- **AC1.3** `layerStates`: hidden, revealed and forced as 6.4 (forced wins; Creative
  reveals all that the generator allows; dev overrides). `newlyRevealed` lists exactly the
  hidden → revealed/forced layers.
- **AC1.4 (equivalence)** For generators 1–4, Adventure before and after task 8 and
  Creative, with and without a tracked task 16, the catalogue gives the same layer keys,
  in the same order, as the old `mapKinds`, `circleKinds` and `radarFocus` (written before
  they are removed, kept as a frozen expectation table).
- **AC1.5** The notice line appears for a progress outcome that reveals a layer (a test
  table variant in Node), and not on load, on a ring change or on a change of the tracked
  task.
- **AC2.1** Settings `mapZoom`, `circleZoom`, `mapSymbolSize`, `mapLayers` decode
  tolerantly (wrong types, out of range, unknown keys) and round-trip.
- **AC2.2** `KeyM` opens the Map tab and closes it; pad `SELECT` opens it; a tap on the
  touch circle opens it, and a drag starting on the circle still turns the view
  (`e2e/radarMap.spec.ts`, `radarTouch.spec.ts`, `gamepad.spec.ts`).
- **AC2.3** `KeyZ` and D-pad `UP` cycle the circle's zoom; the map's "−" / "+", the wheel
  and D-pad up / down change the map's zoom; both survive a reload (settings).
- **AC2.4** The controls list and the pad hints name the new inputs (in play and on the
  Map tab).
- **AC2.5** A legend row toggles its layer by click, tap and pad `A`. The layer disappears
  from the circle and the map within one draw and comes back. The toggle survives a
  reload. A hidden layer has no row. The focus still narrows the circle with toggles set.
- **AC3.1** The scan at zoom 48 / 48 equals today's scan for the agreement tests' worlds;
  the agreement tests (`agreement*.slow.test.ts`, `placesAgreement.slow.test.ts`) pass
  unchanged.
- **AC3.2** `scanCost.solo.test.ts` gains the wide case (ores 96, places 192, seed 1337,
  generator 4): warm ≤ 3 × today's warm scan, cold ≤ 60 ms. Today's cases keep their
  limits.
- **AC3.3** Ores are never listed beyond 96 horizontally; places are listed up to the
  zoom radius; at map zoom 192 the hatch covers the area without loaded chunks (pixel
  sample in `radarMap.spec.ts`).
- **AC4.1 (readability)** At every map zoom, every circle zoom and every symbol size, on
  640 × 360 (touch) and 1280 × 720 (PC), in the lab scenario `map`: every drawn symbol's
  radius is between 3.5 and 9 CSS px, and no two drawn symbols overlap by more than 25 % of
  the smaller radius (`getState().map.symbols`, circle `size` and `screen`).
- **AC4.2** `declutter.test.ts`: priority, then distance, decides; a loser shrinks or is
  left out as 6.6; the result does not depend on input order; no allocation per symbol
  (code review, as 9A1).
- **AC4.3** The circle's symbol radius is the same at circle sizes Small, Medium and
  Large; the map's is at most 1.3 × the base.
- **AC5.1** The F3 row reads as 6.9; the ring labels follow the zoom; the "N" tick turns
  with the view.
- **AC6.1** Dev tools "Map": reveal all, force / hide one layer, ring override and focus
  act on the next draw (`e2e/devPanel.spec.ts`, `devTools.test.ts`).
- **AC6.2** The lab scenario `map` starts at its anchor with the layers of 6.14 in reach
  (`registry.test.ts`, `e2e/lab.spec.ts`).
- **AC6.3** The bench scenario `radarWide` runs in the quick bench run and reports radar
  scan and draw times (`e2e/bench.spec.ts`, `scenarios.test.ts`).
- **AC7.1** References updated and looked at: `radar-circle`, `radar-circle-touch`,
  `radar-places`, `radar-camp`, `map-tab`, `map-tab-loot`. New: `map-tab-wide` (PC, zoom
  192), `map-tab-phone` (640 × 360, zoom 96, symbol size Small), `radar-circle-zoom` (PC,
  zoom 96), `map-legend-toggles` (two rows off).
- **AC7.2** `npm run check`, `npm run build` pass; every existing radar spec
  (`radar`, `radarMap`, `radarPlaces`, `radarTouch`, `mpRadar`, `touchLayout`) passes with
  only the reference changes of AC7.1.

### Map 1b

- **AC8.1** Ring borders: `borders.test.ts` gives the shown borders for rings 0–3 (6.11);
  `borderWarning` is null beyond 16 and points away from the spawn within it. On screen,
  in the lab scenario `map` at zoom 192 the ring-1 border is drawn; the dev ring override
  moves the warning edge (spec).
- **AC8.2** The spawn symbol is on the map within the zoom and as an edge arrow beyond.
- **AC8.3** In the lab scenario `map` at zoom 192, scale circles and ring borders are both
  drawn and tell apart: grey thin against dashed amber or red; no border label lies on the
  centre line or overlaps a scale label (pixel or state test).
- **AC9.1** Animal camp layers: the listed camps equal `CampPlanner`'s natural camps
  within the radius (seed 1337, generators 1–4), revealed from chapter 6, hidden before. A
  progress step that opens chapter 6 gives "New on the map: Tufthop camp, Bramblebuck
  camp". A tracked task 22 narrows the circle to Tufthop camps.
- **AC9.2** Hostile camps are drawn as zones of the radius of 6.12 on the map and the
  circle (pixel sample at the zone's centre and outside it).
- **AC10.1** In a room the other members appear on the host's and the guest's map and
  circle within one draw of their overlay pose (`e2e/mpRadar.spec.ts`), and outside a room
  no `players` row is in the legend.
- **AC11.1** `taskTarget` for tasks 27 and 30 on the bot's 12 worlds returns the camp the
  bot's `nearestHostileCamp` / `nearestGuardCamp` choose; `checkTables` accepts the field
  and rejects an unknown kind.
- **AC11.2** Tracking task 27 forces the target layer (no toggle, "always shown"),
  untracking hides it; beyond the zoom a rim arrow with its distance shows on circle and
  map (spec in the lab scenario `map`).
- **AC12.1** The scan cost limits of AC3.2 hold with all 1b layers; the bench `radarWide`
  covers them.
- **AC12.2** AC4.1 holds with all 1b layers revealed; references `map-tab-wide`,
  `map-tab-phone` regenerated and new `map-tab-rings` (zoom 192, borders, spawn, zones,
  target) looked at.
- **AC12.3** `npm run check`, `npm run build` and the affected specs (radar specs,
  `mpRadar`, `lab`, `devPanel`, `bench`) pass.

## 8. Test strategy

- **Pure (Vitest, Node):** `src/radar/layers/*.test.ts` for every rule (AC1.1), the
  catalogue check, states, notice diff, declutter, borders, targets; the equivalence table
  (AC1.4); settings decoding; `scanCost.solo.test.ts` (wide case, best of many rounds, warm
  both sides, as the solo rule says). The agreement slow tests stay untouched.
- **Browser (Playwright):** extend `radarMap`, `radarTouch`, `radar`, `radarPlaces`,
  `gamepad`, `devPanel`, `lab`, `bench`, `mpRadar` (1b). New `e2e/mapLayers.spec.ts` for
  toggles, zoom and the readability sweep (AC4.1), driven by the lab scenario `map`, waiting
  on `__mc.whenIdle()` and draw counts, never on sleeps. Run them alone with
  `MC_CONTAINER_GPU_STALL=1`.
- **References:** regenerate only the listed ones, open each with the Read tool and judge
  by eye (sizes, overlap, legend fit on 640 × 360).
- **Bench:** quick run in `e2e/bench.spec.ts`; real-device numbers come from the next
  `perf-run`.

## 9. Device tests

None planned. The feel values are constants (section 6): zoom radii, `MAP_ORE_RANGE`,
symbol and label sizes, `MAP_SYMBOL_GROWTH`, `MAP_OVERLAP_SHARE`, `MAP_SHRINK`,
`MAP_BORDER_WARN`, `MAP_TAP_MAX_MS`, `MAP_TAP_SLOP_PX`. Readability is secured by AC4.1 on both screen sizes,
and performance by the bench ceiling. The reports name the values chosen.

## 10. Implementation steps

### Map 1a

1. **Rules and catalogue (pure).** `src/radar/layers/` with `rules.ts`, `catalogue.ts`
   (today's six layers), `states.ts`, `checkLayers`; write the AC1.4 expectation table from
   the old functions first, then switch `Radar.ts`, `MapTab`, `RadarCircle` to the
   catalogue and remove `kinds.ts` / `focus.ts` exports that nothing uses. Tests AC1.1–1.4.
2. **Settings.** `mapZoom`, `circleZoom`, `mapSymbolSize`, `mapLayers`; settings page rows
   ("Radar circle zoom", "Map symbol size"). AC2.1.
3. **Zoom in the scan.** Radii per view and layer (6.5), scan invalidation on zoom change;
   `scanCost` wide case. AC3.1–3.3.
4. **Drawing.** Symbol size decoupled, `declutter.ts`, map growth cap, zoomed rings with
   labels, hatch, north tick. AC4.1–4.3, AC5.1.
5. **Legend as toggle list and map zoom controls.** Buttons, focus, wheel, D-pad. AC2.3,
   AC2.5.
6. **Opening and circle zoom inputs.** `KeyM`, `KeyZ`, `SELECT`, D-pad `UP`, touch tap;
   controls list and pad hints. AC2.2–2.4.
7. **Notice and F3.** `newlyRevealed` in `Game`'s outcome path, `noticeTexts` line;
   F3 row. AC1.5, AC5.1.
8. **Dev tools, lab scenario `map`, bench `radarWide`.** `scripts/mapAnchor.ts`, anchor,
   scenario, Map section, bench suite 9. AC6.1–6.3.
9. **References and specs, docs, report.** AC7.1–7.2, section 12, `docs/map-1a-report.md`,
   open the pull request.

### Map 1b

1. **Ring borders, warning edge, spawn.** `borders.ts`, drawing, legend rows. AC8.1–8.2.
2. **Animal camp layers and hunt focus.** AC9.1.
3. **Hostile danger zones.** AC9.2.
4. **Other players.** Layer from the overlay's poses; `mpRadar.spec.ts`. AC10.1.
5. **Task target markers.** `mapTarget` on tasks 27 and 30, `targets.ts`, forced layer,
   rim arrows. AC11.1–11.2.
6. **Lab, dev tools and bench extended; references; docs; report.** AC12.1–12.3,
   `docs/map-1b-report.md`, open the pull request.

## 11. For the owner and for the Pi side

No save format change, no protocol change, no new build variables, packages or lazy
chunks. Settings gain four keys; an older build ignores them. In 1b other players on the
map use the poses rooms already carry. A rollback loses only the new settings.

## 12. Documentation

- New `src/radar/layers/CLAUDE.md`: the catalogue, rules, states, the focus, the notice
  rule, declutter, extension points ("a new layer is one catalogue row plus, for a new
  source, one source adapter"; "a world flag rule is one union member").
- `src/radar/CLAUDE.md`: replace "Selection and hints" focus text by a pointer to the
  layers file; zoom radii and per-layer range. Stay under 8 000 bytes (move text to
  `docs/architecture.md` if needed).
- `docs/architecture.md`, "Radar on screen": zoom, symbol size, overlap, hatch, legend
  toggles, opening inputs; 1b: borders, zones, players, markers.
- `src/input/CLAUDE.md`: `KeyM`, `KeyZ`, `SELECT`, D-pad `UP`, the touch tap.
  `src/ui/CLAUDE.md` and `src/scenarios/CLAUDE.md` are full: one-line pointers only, after
  moving an equal amount of older detail to `docs/architecture.md` / `docs/testing.md`.
- `docs/testing.md`: the test API additions, the new references, `mapLayers.spec.ts`.
- Root `CLAUDE.md`: one status row per part; `src/radar/layers/CLAUDE.md` in "Where the
  rules are"; nothing else grows.

## 13. Risks and fallbacks

- **Wide scan too slow** (AC3.2): first restrict the place scan to the regions inside the
  zoom circle and cache the sorted list per region; then drop the map's camp limit to 6.
  Never widen the ore range.
- **The legend does not fit on 640 × 360** with all 1b rows: scroll the legend (planned).
  If the zoom row then hides, move "−" / "+" onto the map's corner.
- **Touch tap on the circle conflicts with look drags:** a tap only counts with less
  movement than `MAP_TAP_SLOP_PX`; else fall back to a small map button beside the
  circle and record it.
- **Danger zones hide the symbols under them:** zones are drawn at alpha ≤ 0.25 below all
  symbols; if a reference shows clutter, draw only the rim at zoom 48.
- **AC4.1 fails at zoom 192 on the phone:** lower the map's per-layer limits for that zoom
  before shrinking symbols below 3.5 px.
