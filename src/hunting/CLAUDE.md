# src/hunting/ — hunting: the attack, drops, food (Phase 9 part C)

Pure core (see "Architecture invariants" in the root `CLAUDE.md`): no `three`, `peerjs` or
DOM, no `Math.random` / `Date.now`; tested in Node, in the coverage scope. Plan:
`docs/phase-9c-plan.md`; decisions: `docs/phase-9c1-report.md`. The feel values
("Gentle") are the constants under "Hunting" in `src/game/config.ts`.

## Files

- `attack.ts`: `damageOf(item)` (hand and every non-tool 1, any tool 2, a weapon its
  `damage`), `HUNT_DROPS` (Tufthop 1 raw meat + 4 tufts, Bramblebuck 3 raw meat + 1
  antler), `checkHit` (reach to the box, cooldown minus slack)

## Items, the block and recipes

Items 268 raw meat, 269 cooked meat (`food { heal }`), 270 antler, 271 tuft, 272 antler
spear (`weapon { damage }`, stack 1, no place; no tool, so it breaks at hand speed). Block
21 tuft block (opaque, 0.6 s by hand, no tool class, yields itself, in the palette after the
chest; tile 25). Recipes 22 spear (workbench), 23 cooked meat (furnace), 24 tuft block (no
station), all level 1.
