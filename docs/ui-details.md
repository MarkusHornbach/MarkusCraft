# UI details (moved from `src/ui/CLAUDE.md`)

Sections of the screens' rules that did not fit their nested file (Story 2a, docs room).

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

**Item facts** (Phase 9 part E1): the hotbar label and a fixed-height info line under the
slots of both screens show `itemLine` (`src/items/CLAUDE.md`) of the slot under the
pointer, else the focus, else the last touched; up to 480 px high the line is 14 px.

## Splitting a stack (Language 1a)

Adventure only. "Split" stands before "Take all" in the chest's header (`.chest-split`) and
above the bin in the inventory (`.inv-split`, in a column that was empty); it can be pressed
while a stack of two or more is picked. `SplitChoice.ts` (one per screen) holds the button,
the badge `.slot-amount` and what is chosen. `SplitPicker.ts` (`ui.screen` `split`, one in
`Game`, over the screen): the item's name, "50 of 99", −, +, "1", "Half", "All", "Back" and
"Choose slot". It starts at half, rounded up, and stops at 1 and at the whole stack; a held −
or + repeats like "Craft" (`CRAFT_HOLD_DELAY_MS`, `CRAFT_REPEAT_MS`, simulation time). After
"Choose slot" the source stays picked with the amount as badge, and the next slot or the bin
is the target: one split, one target. The source again, B or Esc puts it down. A target that
cannot take it is refused on the screen ("Another item is in that slot", "That stack is full")
and the amount stays; nothing is sent. If the source's stack changes while the picker is open
or an amount waits, both are dropped with "The stack has changed" (a whole picked stack is
treated as before). These lines stand in the info line for `SPLIT_NOTICE_MS` (`InfoLine.say`)
or until the next press. The bin asks with the amount ("Throw away 5 Stone?").

The chest panel is wider than its slots (588 px, 560 px on screens up to 480 px high) so that
three buttons, in German too, and the quest line fit the header.

## The recipe list keeps table order

(`listRecipes`, polishing session 1): rows never move, all rows have one fixed height (48
px, touch 52 px) and the action column a fixed width, so crafting never changes what lies
under the pointer (three ingredients: compact boxes, `.many`); no rule ignores presses
after a craft. Craftable rows are
found by their highlight and by the count on the "Crafting" tab (`.tab-count`, hidden at
0; the tab's `aria-label` stays "Crafting"). The list keeps its scroll position while a
world is open (`RecipeList.restoreScroll`); `setGameMode` (a loaded world) puts it back to
the top. Holding "Craft" makes its first item after `CRAFT_HOLD_DELAY_MS` (500) of
simulation time, then one every `CRAFT_REPEAT_MS` (250); a quick press crafts once on
release. While a furnace row smelts its "Craft" button stays in place, visible and
focusable, with the bar filling it behind the label (Fix Adventure 1); a press then starts
nothing, a held one starts the next smelt after the delivery. The recipe table itself:
`src/items/CLAUDE.md`. Settings labels are 136 px wide (controller
labels fit one line).

## The start screen (Menu 1)

`WorldMenu` list view, top to bottom: the world list (two-line rows), `.world-play-row` (the play
button and a small red "Delete"), `.world-buttons` ("New world", "Story" when a story is listed,
"Settings"), the join section, the message line, the developer block, the note. The form view's
row is "Create and play", "Back" (with worlds), "Settings" and "Story" (no world stored).

- **Developer block** (`.world-dev`, label "Developer tools"): "Performance test", "New story
  world", "Test lab". In the DOM only while "Developer tools" is on (`setDevTools`); hidden in every
  view but list and form.
- **Join section** (`JoinSection`): built by `Game` only with a signaling address. The join link
  button and `.join-status` stay outside the collapsible `.join-body`. Collapsed at start
  (`aria-expanded`); a click, tap or A on `.join-toggle` flips it and counts as the user's choice;
  a room list with a room opens it once unless the user toggled it. It never closes by itself and
  nothing is stored. Specs call `openJoin` (`e2e/game.ts`).
- **Note** `.world-note` (`STORAGE_NOTE`): only in builds without the Pi option.
