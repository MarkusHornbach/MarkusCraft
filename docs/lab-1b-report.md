# Lab 1b report – Test lab: dev tools panel

Plan: `docs/lab-1-plan.md` (part Lab 1b, sections 6.7 and 7). Branch
`claude/wizardly-galileo-vx2o76` (the session's branch), started from `main` with Lab 1a
merged.

## What was built

- **`LocalSession.setInvulnerable(on)`** and `invulnerable`: the vitals'
  `protectedUntilMs` becomes `Infinity` (on) or `-Infinity` (off), so `applyDamage` takes
  nothing of any cause (falls, drowning, the void, and later 9D's creature hits). Breath
  still drains. Invulnerable in a lab world, a fall below `VOID_Y` puts the player back at
  the scenario's start pose instead of the spawn.
- **`src/scenarios/devTools.ts`** (pure): the button tables (times, jumps, camps), the
  stack a "Give" gives, a species' usual camp count, standing cells (`isStandable`,
  `settle`), the camp site ahead (`campSite`) and the jump poses (`placeJump`,
  `campJump`).
- **The panel** `src/ui/DevPanel.ts`, driven by `src/game/LabTools.ts` (what each button
  does to the game, so `Game.ts` grows only by the overlay wiring): sections Give (36
  items with icon and name), Health (Heal, Invulnerable), Camp (Tufthop, Bramblebuck), Time
  (Sunrise, Noon, Sunset, Midnight), Jump (Back to start, Loot chest, Cave mouth, Ravine,
  Mine shaft, Tufthop camp, Bramblebuck camp). Opens with F4 or the pause menu's new "Dev
  tools" button in lab worlds only; closes with F4, Esc, "Close", the pad's B (Start closes
  and pauses) or the browser's Back. It lies over the running game like the inventory.
- **The record door** of the lab: `labGive` and `labHeal` in `src/game/lab.ts`, listed in
  `src/actions/pipeline.test.ts` (inventory, `replaceRecord` and `health` lists).
- **Test API:** `devTools(open)`, `getState().devTools` (`{ open, invulnerable, message }`
  or null), `ui.screen` `devtools`.
- **Spec** `e2e/devPanel.spec.ts` with the references `dev-panel` (960 × 540) and
  `dev-panel-touch` (640 × 360), both looked at.

## Acceptance criteria

| AC     | Where                                                                            | Result                       |
| ------ | -------------------------------------------------------------------------------- | ---------------------------- |
| AC6.1  | `e2e/devPanel.spec.ts` (F4, pause menu; a normal world has neither)              | passes                       |
| AC6.2  | `e2e/devPanel.spec.ts` (dirt, stone pickaxe, raw meat; full inventory)           | passes                       |
| AC6.3  | `src/actions/invulnerable.test.ts`; spec (`fall`: 20-block fall; `drown`)        | passes                       |
| AC6.4  | `e2e/devPanel.spec.ts` (below the void: back at the start, alive)                | passes                       |
| AC6.5  | spec (both camp buttons, creatures within 16; "No land ahead" at sea)            | passes                       |
| AC6.6  | spec (the four times within 0.01)                                                | passes                       |
| AC6.7  | spec over all targets in `caves` and `hunting`; `src/scenarios/devTools.test.ts` | passes                       |
| AC6.8  | spec (phone: every button tapped; controller: every button reached by D-pad)     | passes, references looked at |
| AC6.9  | `src/actions/pipeline.test.ts`                                                   | passes                       |
| AC6.10 | `npm run check`, `npm run build`, older references unchanged, docs updated       | passes                       |

## Feel values chosen (constants in `src/game/config.ts`)

- `DEV_CAMP_AHEAD` 8 and `DEV_CAMP_SEARCH` 4 (the plan's numbers), `DEV_CAMP_NEAR` 256 and
  `DEV_CAMP_APPROACH` 4 (the plan's), `DEV_SETTLE_RANGE` 8 (how far up or down a place's
  standing cell is searched; the cave mouth's anchor lies one above its standing cell).
- A camp's "usual count" is the middle of the species' group range, rounded up: Tufthop 4,
  Bramblebuck 3.

## Decisions and deviations

- **The panel's own line instead of the HUD's message.** The HUD is hidden while the panel
  is open (as with the inventory), so "Inventory full", "No land ahead" and a short answer
  to every other tool ("Given: 99 Dirt", "Healed", "Jumped: Ravine") show in a line under
  the title. `getState().devTools` carries it as `message` (the plan listed only `open` and
  `invulnerable`).
- **"Give" when only part fits** gives what fits and says "Inventory full".
- **"Invulnerable" is a button** with `role="switch"` and `aria-checked`, reading
  "Invulnerable: on" / "off" (a checkbox row like the settings page's would not wrap with
  the other buttons). It belongs to the session's vitals, so "Restart scenario" (a new
  session) switches it off.
- **Jumps keep the panel open** and keep the view's direction (camp jumps face the camp).
  "Loot chest" lands on the shaft's standing cell beside the chest (`lootSites().spawn.stand`).
- **Availability of jumps** is checked when the panel opens and after each tool. The
  creature sim lists camps only after its first tick, so in the first frames of a lab world
  the camp jumps can read "None nearby" until the panel is opened again.
- **Blocks for the jump and camp searches** come from the open world where its chunk is
  loaded and from the generated terrain elsewhere (`labReader`): a place's chunks are
  usually not loaded before the jump. Unloaded chunks are solid to physics, so the player
  waits there until they arrive.
- **The panel is built on first use** and inserted before the progress notice, which
  stays above the screens over the game.
- **The panel's buttons lie in a grid** (columns of at least 138 px, from the panel's
  width), not in wrapping rows: CI's browser draws the text wider than this container, and
  wrapping rows then moved buttons to other rows (the first CI run's `dev-panel-touch`
  differed in 7 % of its pixels). A long name ("Wooden pickaxe") is cut with an ellipsis;
  its `title` and `aria-label` carry the whole name.
- **The pause menu's controls list** names "F4 · Dev tools" in a lab world in mouse mode.
- **The touch reference** is taken from the real page at 640 × 360 (`?lab=hunting`), as the
  other layout references: test mode keeps the game root at 960 × 540.
- **The pause menu of a lab world** has four buttons; on a phone "Back to test lab" wraps to
  a second row (looked at; no older reference shows a lab pause menu).

## Measured

- Unit tests: `devTools.test.ts` (7 tests) and `invulnerable.test.ts` (3) add under 1 s.
- `e2e/devPanel.spec.ts` (12 tests) took about 55 s locally (3 workers, software WebGL).
  It is not in `e2e/shards.json`; the last shard picks it up (`scripts/ci/timings.mjs`).

## Browser specs run in this container

With `MC_CONTAINER_GPU_STALL=1`: `e2e/devPanel.spec.ts`, `e2e/lab.spec.ts`,
`e2e/labTouch.spec.ts`, `e2e/health.spec.ts`, `e2e/hunting.spec.ts`, `e2e/save.spec.ts`,
`e2e/gamepadMenus.spec.ts`, `e2e/touchLayout.spec.ts`, `e2e/ui.spec.ts`. One test
(`gamepadMenus.spec.ts` "pad-world-menu") timed out once while seven specs ran in
parallel and passed alone.

## Known issues

- None found.

## Hard rule 1

No assets were added; the two new references are screenshots of the game's own panel with
its code-drawn icons. All texts are original.

## Suggestions for the next part

- 9D can add a "Creature hits" check to the `invulnerable` unit test once `'creature'`
  exists; nothing else is needed for it.
- A later part may add jump targets for new places (one entry in `DEV_JUMPS` plus an
  anchor).

## For the Pi side

Nothing to do: no build variables, packages, lazy chunks, save format or protocol change.
