# src/ui/ — HUD, menus, inventory, recipe list, settings

Shell (DOM). Screens change the world and items only through actions
(`src/actions/CLAUDE.md`). In-game text: English and German, through
`t` and the helpers of `activate.ts`; developer screens: `devElements.ts` (`docs/language-details.md`).

## Files

- `Hud.ts` (bar with counts, break progress, notices, the chest hint under the crosshair:
  "Right click: Open", "Place: Open" or LT "Open", never while breaking),
  `TaskTracker.ts` (the tracked task, part of the HUD), `blockIcon.ts`, `itemIcon.ts`,
  `DebugOverlay.ts`, `settings.ts`, `ui.css`, `activate.ts` (button helpers)
- `HealthBar.ts`, `HurtEffects.ts`: hearts, breath, flash, overlay (`src/health/CLAUDE.md`)
- `InventoryScreen.ts` (27 slots or the Creative palette, bar, bin, tabs), `ChestScreen.ts`
  (a chest's slots, the inventory and the bar), `SplitChoice.ts`, `SplitPicker.ts` (splitting a
  stack, Language 1a: `docs/ui-details.md`), `RecipeList.ts`
  (the "Crafting" tab: one row per recipe), `TasksTab.ts` (the "Tasks" tab), `MapTab.ts`,
  `RadarCircle.ts`, `radarDraw.ts` (the radar: `src/radar/CLAUDE.md`),
  `ProgressNotice.ts` (the progress notice)
- `WorldMenu.ts` (start screen: list of worlds, play row with Delete, button row, the developer
  block only with Developer tools; details `docs/ui-details.md`), `PauseScreen.ts` (pause
  menu of a world; also the settings page), `TouchHud.ts` (stick, buttons, rotate hint),
  `BenchScreen.ts` (performance test: start page, progress line, result, "Interrupted"),
  `NetTestScreen.ts` (the network test; own chunk, loaded on first use), `LabScreen.ts`,
  `DevPanel.ts` (test lab, dev tools)
- `FocusManager.ts` (the controller's focus on a screen, the focus frame), `PadHints.ts`
  (the hint bar), `padGlyphs.ts` (button glyphs drawn on canvases)
- `JoinSection.ts` ("Join a world" on the world menu), `RoomPanel.ts` ("Playing together"
  in the pause menu, with head icons), `PlayerSection.ts` ("Your player" in the pause
  screen: `src/game/CLAUDE.md`), `figureIcons.ts` (head icons and the figure sheet on canvases)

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

## Guidance screens (Guide 1a)

`GuidePanel.ts`: a chapter's intro with its task titles, or the book's ending, over the running game
(class `sign-screen guide-screen`, closes with Esc, E, B, Back, "Close" or a click outside; `Game`:
`guideOpen`, `requestGuide` waits for calm). `ui.screen` is `guide`, `ui.guide` the content. The
Tasks tab (`TasksTab.ts`) adds, for books with texts: a fixed-height detail area (title, `about`,
hint button and opened hints), done rows as buttons that only select, the chapter titles as page
buttons, an "Ending" line. `TrashConfirm.ts`: "Throw away 12 Stone?" with "Keep" (focused, B) and
"Throw away"; `Game.askTrash` opens it from the bin, a changed slot closes it (`ui.screen` `trash`).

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

**The quest line (Polish 4b):** `QuestLine` (`TaskTracker.ts`) shows the tracker's text on the inventory
(top of the panel, every tab but the full-panel Map tab) and in the chest screen's header row: a fixed
height (20 px, 14 px on screens up to 480 high, where the panel's padding and gaps shrink), reserved
in Adventure, absent in Creative, empty with nothing tracked; no pointer, no focus. `Game.refreshTracker`
feeds it. On the "Crafting" tab the row whose result is the tracked craft task's target carries
a `recipe-task-tag` "Task" (class `task-target`), out of the grid flow.

## The recipe list keeps table order

Moved to `docs/ui-details.md`, "The recipe list keeps table order".

## The chest screen (Phase 8 part B3a2)

Moved to `docs/ui-details.md`, "The chest screen (Phase 8 part B3a2)", with the item facts
line.

Reports to read before changing a screen: `docs/architecture.md`, "Reports per screen".
The cooldown arc and the dev tools' fight readout (Balance 1), the target frame and the hit
numbers (Polish 3): `src/combat/CLAUDE.md`.
