# src/items/ — items, inventory, break times, recipes

Pure core (see "Architecture invariants" in the root `CLAUDE.md`).

## Files

- `items.ts` (item table, tools, `PALETTE_ITEMS`: the Creative palette, in id order: the campfire last), `inventory.ts` (functions on the 36 slots; `transferStack`,
  `addItemsInOrder` and `fitsAll` for a chest's 27),
  `hardness.ts` (break times, tool speed, gating, drop table), `recipes.ts` (recipe table,
  stations near a player, recipe status)

Item ids and recipe ids are stable (append-only, pinned by `items.test.ts` and
`recipes.test.ts`; see "Stable ids" in the root). Every placeable block is an item with the block's id; items that are no blocks
start at 256 (`Item.COAL`). Slot-changing inventory functions are
called only inside `src/actions/` (`src/actions/CLAUDE.md`).

## Tools and gating

The item in the selected slot decides: a tool of the block's class (`pickaxe`, `axe`,
`shovel`) divides the hand time by 2, 4 or 8 (wood, stone, iron); everything else counts
as the hand. Stone and coal ore yield their item only with a pickaxe, iron ore only with a
stone or iron one; without it the block breaks at hand speed, yields nothing and is not
refused by a full inventory. The HUD then shows "Needs a pickaxe" / "Needs a stone
pickaxe". Tools have stack size 1 and cannot be placed. Food (`food { heal }`) and the
weapons (`weapon { damage, cooldownMs, reach }`, the values in `src/game/config.ts`;
swords break at hand speed): `src/hunting/CLAUDE.md`, `src/combat/CLAUDE.md`.

## Item facts (Phase 9 part E1)

`itemFacts(item)` derives an item's short facts from the tables only, never from per-item
text: a tool its speed ("4× faster"), a pickaxe what its gating opens ("Mines iron ore",
from `gatedBlocks()`), then "Damage 2"; a weapon "Damage N", "Reach N"; a food "Heals N".
`itemLine(item)` joins label and facts with " · " ("Cooked meat · Heals 6"; "Unknown
item"). It is the hotbar label and the info line under the slots of the inventory and the
chest screen (`docs/ui-details.md`); a new item with an attribute needs no screen change.

## Crafting

`items/recipes.ts` is the one recipe table (ids 1–29, append-only like item ids, pinned by
`recipes.test.ts`). A recipe has ingredients, one result and optionally a station
(`workbench`, `furnace`): a placed block whose centre lies within `STATION_REACH` (5) of
the eye. `craft` answers `invalid` (unknown recipe), then `station`, `missing`, `full`;
ingredients are taken from the last slots first. Recipe 29, the campfire (Camp 1a): 3 logs + 3 stone + 1 coal, no station, unlocked with task 11
(with the torch) and at level 3 in Story 2; it is a light source for the progress check's
light rule, so the check's tests move it with the torch. The furnace has no state in the world:
its two seconds (`SMELT_MS`) are a progress bar in `Game`, which submits `craft` when the
bar is full and forgets it when the screen closes.

The recipe list on screen (table order, fixed rows, hold to craft, scroll position) is in
`src/ui/CLAUDE.md`.

Before changing recipes, tools or the break rules read the "Decisions and deviations" of
`docs/phase-3b-report.md` and `docs/phase-3c-report.md`.
