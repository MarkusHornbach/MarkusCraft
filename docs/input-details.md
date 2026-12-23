# Input details

Text moved out of the nested `CLAUDE.md` files (budget). Current state only.

## The controller on the chest screen (Phase 8 part B3a2)

Marks only: `data-pad-default` on the chest's first slot, `data-pad-back` on "Close"; the
D-pad walks both grids, the bar and "Take all" with `nextFocus` unchanged.
`Game.onChestPadFrame`: Start closes and pauses, Y closes, B puts a picked slot down or
else closes (also the browser's Back), X quick moves the focused slot
(`FocusManager.focusedElement`); the rest goes to `FocusManager` without B, Start and X.
Hints: "A Move · X Quick move · Y Close"; the screen's text line hides while the pad is
active. The place trigger opens a chest under the crosshair, like right click.

**The amount picker** (Language 1a, both screens): the D-pad reaches "Split" and every button
of the picker, whose default focus is "Choose slot"; A presses, a held A on − or + repeats, B
(and the browser's Back) is "Back", Start closes all and pauses. Afterwards the focus is on the
source slot (`FocusManager.returnTo`), so the target is a short way. B puts a waiting amount
down before it closes the screen; X stays the quick move.

## The controller on the inventory (Phase 5 part B)

Marks only: `data-pad-default` on the selected bar slot (Gathering), the first palette
block (Creative) or, on the Crafting, Tasks and Map tabs, the tab itself (a "Craft" button comes and goes;
a default that changed would count as a new view); `data-pad-back` on "Close".
`Game.onInventoryPadFrame`: Y closes, Start closes and pauses, B (and the browser's Back)
puts a picked slot down or else closes (`InventoryScreen.cancelPick`), LB/RB change the
tab (`cycleTab`, no wrap-around; it ends a held "Craft"); the rest goes to `FocusManager`
without B and Start. `padpress` arms the click guard (a capture listener sees the
non-bubbling event). `RecipeList` treats `padpress` / `padrelease` on "Craft" like
`pointerdown` / release, so the hold, the 500 ms delay and the suppressed click after a
hold are the mouse's. Slots have an `aria-label` ("Slot 3: Planks"), which `ui.focus`
reports; recipe buttons "Craft <item>" (e.g. "Craft Stick"). On the Tasks tab (Polish 2)
D-pad down from the tab reaches the open task rows (buttons with the task's label as
`aria-label`, hint "A Track"); done rows are no buttons and never take the focus. A row
keeps its element when the mark or count changes, so the focus stays on it after A. The
fourth tab, Map, follows Tasks; its zoom buttons and legend rows take the focus (a forced
row is `data-pad-skip`). On it the D-pad up zooms in, down out (`PadFrame.navDpad` keeps
them from `FocusManager`), Select closes. **Map 1a:** `KeyM` and Select open the Map tab
(again: close), the key labelled Z and the D-pad up in play cycle the circle's zoom, a tap on the
touch circle (≤ `MAP_TAP_MAX_MS`, < `MAP_TAP_SLOP_PX`) opens it; a drag still turns.
