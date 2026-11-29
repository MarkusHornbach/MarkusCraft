# Fix UI 1 report – no browser menu on right click; the radar in Creative

A small fix round after Phase 9 part A2, asked for directly by the owner (no plan file).
Two items: a bug (the browser's context menu next to an opened chest) and a feature (the
radar circle and the Map tab in Creative from the start). The owner answered three
questions before the work; their answers are under "Decisions and deviations".

## What was built

- **No browser menu in the game** (`src/game/Game.ts`): the cause was as suspected. In
  mouse mode only the canvas refused `contextmenu` (`src/input/Input.ts`); the root
  listener refused it in touch mode only. A right click on a chest opens the chest screen
  over the canvas, and on Windows the menu's event comes with the button's release, by
  then aimed at the chest screen, which nobody refused. The root listener now refuses the
  menu in both modes, everywhere in the game's UI (chest screen, inventory, menus, HUD),
  except on text fields (`isTextField`: `textarea` and `input` of a text-like type), which
  keep their menu for paste. The other right-click paths were checked: the slots of the
  chest screen and the inventory act on `click` only (left button), the "Craft" button
  already refused the menu itself; no other screen reacts to the right button.
- **The radar in Creative** (`Game.ts`): `radarUnlocked` is true in Creative without a
  task; Adventure still needs `featureUnlocked('radar', …)`, unchanged. `syncMapTab`,
  `mapState` and `radarState` no longer require Adventure (`getState().radar` is set in
  Creative too). Without a tracked task (Creative has none) the focus is null: the circle
  shows every ore kind, and the places and chests where the world's generator has them
  (`circleKinds`, `mapKinds`, unchanged).
- **The tabs in Creative** (`src/ui/InventoryScreen.ts`, `ui.css`): the tab bar shows in
  both modes. Creative's first tab is labelled "Blocks" (its palette); "Crafting" and
  "Tasks" show one line each (`.creative-note`, as large as the recipe list, nothing
  focusable): "No crafting in Creative: every block is in the palette." and "Tasks belong
  to Adventure worlds."; "Map" is the full map. No craft count in Creative. LB/RB change
  the tab in Creative too, and the pad hints show "Tabs" there.
- **Test mode** (`src/game/urlParams.ts`, `e2e/game.ts`): `radar=1` shows Creative's
  circle on a `test=1` page; without it test mode hides the circle in Creative (the setting
  is on by default and Creative is the test default), so world references and specs stay
  as they were. The Map tab is there either way.
- **Tests**: `src/game/urlParams.test.ts` (`radar=1`); `e2e/chestScreen.spec.ts` (a right
  click over the open chest screen, its slots, the inventory and its tabs is refused; the
  world menu refuses it except on its text field); `e2e/radar.spec.ts` (Creative: unlocked,
  hidden in test mode without scans, shown with `radar=1`, all ore kinds, F3 row);
  `e2e/radarMap.spec.ts` (Creative's Map tab, unlocked, the header fits);
  `e2e/radarTouch.spec.ts` (Creative on touch: the circle clear of every button, the fly
  button included); `e2e/crafting.spec.ts` (Creative's four tabs and the two notes; craft
  still refused with `mode`); `e2e/gamepadInventory.spec.ts` (RB in Creative).
- **References**: `palette.png` regenerated (the tab bar in Creative's header; the old one
  still matched within the 2 % tolerance) and looked at, as were the Creative notes, the
  Creative Map tab and the circle with `radar=1`. No other reference changed: the affected
  specs (chestScreen, crafting, gamepadInventory, radar, radarMap, radarTouch,
  inventoryScreen, touchLayout, chestPad, chestTouch, radarPlaces, bench) pass locally.

## Decisions and deviations

- **Test mode hides Creative's circle unless `radar=1`** (owner's choice of three: the
  others were regenerating every Creative reference, or the circle off by default in
  Creative for everyone). The real game shows the circle in Creative at once.
- **The full tab bar in Creative** (owner's choice over "Blocks + Map" and a Map button),
  with Crafting and Tasks showing a short notice (owner's choice over disabled tabs and
  read-only content).
- The touch-mode root rule used to spare every `input` (sliders and switches too); it now
  spares text fields only, in both modes. A long press on a slider opens no menu now.
- The bench is unchanged: its world is Creative, but the circle there still follows the
  scenario (`BenchRunner.showsRadar`) and nothing scans while neither circle nor map shows,
  so no scenario's work changed.

## Known issues

- Chromium on Linux asks for the menu on the press, so a spec cannot reproduce Windows'
  order (on the release) exactly; the spec right-clicks the open chest screen itself,
  which is the event Windows sends; both new menu tests failed with the old listener.

## Performance

Nothing measured: no hot path changed. In Creative the radar scans only while its circle or
the Map tab shows, by the existing rules (`src/radar/CLAUDE.md`).

## Suggestions

- None beyond the open list.
