# src/ui/ — HUD, menus, inventory, recipe list, settings

Shell (DOM). Screens change the world and items only through actions
(`src/actions/CLAUDE.md`). In-game text is English.

## Files

- `Hud.ts` (bar with counts, break progress, notices, the chest hint: "Right click: Open",
  "Place: Open" or the LT glyph and "Open" under the crosshair on a chest, never while
  breaking; Phase 8 part B3b), `TaskTracker.ts` (the tracked
  task, part of the HUD), `blockIcon.ts`, `itemIcon.ts`,
  `DebugOverlay.ts`, `settings.ts`, `ui.css`, `activate.ts` (button helpers)
- `HealthBar.ts`, `HurtEffects.ts`: hearts, breath, flash, overlay (`src/health/CLAUDE.md`)
- `InventoryScreen.ts` (27 slots or the Creative palette, bar, bin, tabs), `ChestScreen.ts`
  (a chest's slots, the inventory and the bar), `RecipeList.ts`
  (the "Crafting" tab: one row per recipe), `TasksTab.ts` (the "Tasks" tab), `MapTab.ts`,
  `RadarCircle.ts`, `radarDraw.ts` (the radar: `src/radar/CLAUDE.md`),
  `ProgressNotice.ts` (the progress notice)
- `WorldMenu.ts` (start screen: list of worlds, new world, delete), `PauseScreen.ts` (pause
  menu of a world; also the settings page), `TouchHud.ts` (stick, buttons, rotate hint),
  `BenchScreen.ts` (performance test: start page, progress line, result, "Interrupted"),
  `NetTestScreen.ts` (the network test; own chunk, loaded on first use), `LabScreen.ts`,
  `DevPanel.ts` (test lab, dev tools)
- `FocusManager.ts` (the controller's focus on a screen, the focus frame), `PadHints.ts`
  (the hint bar), `padGlyphs.ts` (button glyphs drawn on canvases)
- `JoinSection.ts` ("Join a world" on the world menu), `RoomPanel.ts` ("Playing together"
  in the pause menu, with head icons), `PlayerSection.ts` ("Your player": name, preview,
  look picker), `figureIcons.ts` (head icons and the figure sheet on canvases)

**The focus system and the controller on the inventory** are described in
`src/input/CLAUDE.md` (`FocusManager.ts` lives here, the rules there). **Screens**, the order between them and the "New world" form:
`src/game/CLAUDE.md`.

## The inventory screen

The inventory screen (`E`, `Esc`, touch button `bag`, the pad's Y) lies over the running
game and does not pause it; `Game` listens for its keys itself and `Input` ignores keys
while it is open. The HUD is hidden and the touch controls are made invisible
(`covered`), not removed. Closing requests the pointer lock again; if the browser refuses,
the pause menu shows. The screen has four tabs, "Items" ("Blocks" in Creative), "Crafting"
(the recipe list), "Tasks" (in Creative both a line saying why not) and "Map" (in Adventure
locked until the radar is); it always opens on the tab it was closed with,
and on "Items" after a world was loaded.

## The task book on screen (Phase 8 part A)

The "Tasks" tab (`bookView` of `src/progress/view.ts`): "Level N" with an XP bar and
"120 / 150 XP" ("Max level"), "Next level: …", one folded line per finished chapter, the
open chapter's title and one fixed-height row per task ("3 / 8", "–" for a reach task, "✓"),
"N more chapters" or "All tasks done.". The open rows are buttons (Polish 2): a click, tap
or A chooses the tracked task; the row the tracker shows is marked (class `tracked`, a
highlighted border, "Tracked" next to the count); done rows stay plain. Rows keep their
element, height and order while counts and the mark change. The controller's default
focus is its tab; the right stick and a finger scroll it; it is as large as the recipe
list. **Locked recipe rows** keep their place, are dimmed (class
`locked`, dashed) and show "Level 3" or "Task: Make 16 coal" instead of "Craft"; the tab
count counts unlocked craftable rows only; a refused craft shows "Locked: Level 3" in the
HUD. **The progress notice** (top centre, above the HUD and the open inventory, after the
inventory in the document, never over the pause or world menu, no pointer, no focus): one
line at a time from a queue, each `PROGRESS_NOTICE_MS` (3 000) of simulation time; texts
from `noticeTexts`. On screens up to 480 px high it moves to the bottom edge while the
inventory is open (the panel fills the height). The F3 overlay has a row "Progress" in
Adventure worlds. In a room a finished task names its player ("Task done: Mine 32 logs
(Anna) · +10 XP", for everyone); level-ups and first finds show only for their player.

## The task tracker (Polish 2)

One line in the HUD's top-left corner, "Mine 32 logs 12 / 32" ("–" for a reach task),
from `trackedTask` and `trackerCount` (`src/progress/CLAUDE.md`): shown in Adventure worlds
while playing, hidden with the HUD (inventory, pause, world menu), in Creative and when
nothing is tracked or the book is complete. No pointer, no focus; only the label is cut
with an ellipsis (at most 45 % of the view's width). It lives in `.hud-corner` with the
room notices: while it shows they lie below it in one column; on touch the column then
starts below the menu button. The F3 overlay lies above it. `Game.refreshTracker` runs on
every `onProgress`, `onPlayer` and world load. A row press: `Game` sends `track` with `-1`
if the row is the shown task, else its id (`src/actions/CLAUDE.md`).

## The recipe list keeps table order

(`listRecipes`, polishing session 1): rows never move, all rows have one fixed height (48
px, touch 52 px) and the action column a fixed width, so crafting never changes what lies
under the pointer; there is no rule that ignores presses after a craft. Craftable rows are
found by their highlight and by the count on the "Crafting" tab (`.tab-count`, hidden at
0; the tab's `aria-label` stays "Crafting"). The list keeps its scroll position while a
world is open (`RecipeList.restoreScroll`); `setGameMode` (a loaded world) puts it back to
the top. Holding "Craft" makes its first item after `CRAFT_HOLD_DELAY_MS` (500) of
simulation time, then one every `CRAFT_REPEAT_MS` (250); a quick press crafts once on
release. While a furnace row smelts its "Craft" button stays in place, visible and
focusable, with the bar filling it behind the label (Fix Adventure 1); a press then starts
nothing, a held one starts the next smelt after the delivery. The recipe table itself:
`src/items/CLAUDE.md`. The label column of the settings
rows is 136 px wide, so the controller labels fit on one line.

## The chest screen (Phase 8 part B3a2)

`ChestScreen.ts`: header ("Chest", the "Also open: Anna, Ben" line in a room, "Take all",
"Close"), the chest's 27 slots (`data-side="chest"`), the 27 inventory slots (Adventure
only) and the bar (`data-side="player"`; class `chest-slot`, never `inv-slot`). Pick then
place across both sides is one `chestMove` with the shown item; a second activation of the
picked slot within `QUICK_MOVE_MS` (350, simulation time) is a `quickMove`, later it puts
the slot down; "Take all" is `takeAll`. A picked slot whose stack changes (another player)
is put down. `Game` opens it on an accepted `openChest` (the place input on a chest submits
one; so may the test API) and closes it with E, Esc, "Close", a pause, a new session, a cell
that is no chest or an eye beyond `REACH + REACH_TOLERANCE` (each step); every close
submits `closeChest`. Like the inventory it does not pause, hides the HUD and covers the
touch controls (so `bag` cannot close it: "Close" does). The room's `viewers` news is kept,
as it reaches a guest before the answer to its `openChest`. Slots are 48 px, on screens up
to 480 px high 38 px (icons 28, the hint line hidden): 640 × 360 needs no scrolling.

## "Your player" (Phase 6 part D)

A section of the pause screen after "Settings": name, figure preview and nine look buttons;
details and where it is stored: `src/game/CLAUDE.md`, "Player identity".

Before changing the inventory screen or the recipe list read the "Decisions and
deviations" of `docs/phase-3b-report.md`, `docs/polish-1-report.md` and
`docs/phase-5b-report.md`; for the menus `docs/phase-3a-report.md` and
`docs/phase-6b-report.md`; for "Your player" `docs/phase-6d-report.md`.
