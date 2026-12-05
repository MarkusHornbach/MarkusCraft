# src/scenarios/ — the test lab's scenarios and dev tools (Lab 1)

Pure core (root `CLAUDE.md`, "Architecture invariants"); tested in Node. Plan:
`docs/lab-1-plan.md`; decisions: `docs/lab-1a-report.md`, `docs/lab-1b-report.md`.

## Files

- `types.ts` (`Scenario`, `Anchor`, `Offset`, `BlockPlacement`, `ResolvedScenario`),
  `registry.ts` (`SCENARIOS` in card order, `scenarioById`, `labScenario` for URLs),
  `resolve.ts` (`resolveScenario`, `anchorCell`, `lookAt`), `book.ts` (`scenarioBook`),
  `blocks.ts` (`ScenarioBlocks`: generated terrain plus placements, without a `World`)
- Tests: `registry.test.ts` (every entry: ids, limits, anchors, standing cells, camps, the
  book, determinism)
- Elsewhere: `src/game/lab.ts` (the lab world's meta), `src/ui/LabScreen.ts`, `Game`
  (`loadScenario`, `startScenario`, the pause menu), `e2e/lab.spec.ts`,
  `e2e/labTouch.spec.ts`.

## A scenario

Plain data: `id` (kebab-case, ≤ 24, stable: URLs and device tests name it, never
reused), `name` (≤ 24), `line` ("what to try", ≤ 70), `seed`, `gen` (2–4) and `options`
(default Balanced, Few), `anchor`, `stand` (the feet cell relative to the anchor),
`onSurface` (stand on the surface at the anchor + stand's x, z; stand's y is added),
`look` (a cell relative to the anchor, or `'chest'`), `blocks` (`{ at, block }` or boxes
`{ from, to, block }`, in order, later over earlier), `book` (`{ openChapter }`),
`inventory` (bar first), `health` (1–20), `camps` (`{ species, at, count }`, `at`
relative to the stand cell), `time` (0 sunrise, 0.25 noon, default noon). Every lab world
is Adventure.

**Anchors** (computed by the world code; generators are frozen, so they never move):
`spawn` (the spawn's feet cell), `lootChest` (`lootSites().spawn.stand`, generator 4),
`caveMouth` (`caveSites().entrance.mouth`: a cell above the carved floor, so scenarios
there use `onSurface`), `ravine` (`.ravine.floor`), `shaftChamber` (`.shaft.chamber`);
3 and later; `guardedChamber` (generator 4: the stair 6 above the floor of the guard camp
nearest the spawn, `src/guards/CLAUDE.md`). An anchor its generator lacks makes
`resolveScenario` throw (the test runs every entry). **The book:** `openChapter: n` marks the tasks of chapters 1 to n − 1 done
(table order, no counts) and gives their XP sum; finds and crafts stay empty.

`resolveScenario` gives the world load: seed, generator, time, pose (feet cell centre,
yaw and pitch from the eye at 1.62 to the look cell's centre), the record (slots, XP,
health), the book, the placed blocks as an edit map (the path of a loaded save, so light
is the normal code's) and the camps in world columns. Deterministic; never mutates the
registry. `pipeline.test.ts` lists `book.ts`, `resolve.ts` and `registry.ts` for the
starting record's XP and health.

## Lab worlds (in the shell)

`labWorld` builds a `WorldMeta` (`lab-<id>`, "Test lab: <name>", `gathering`), `Game`
loads it with the edits (`loadWorld(…, lab)`) and places the camps with `spawnCamp` (test
camps). **Never stored:** the autosave writes nothing while `Game.lab` is set (so neither
pause, page hide nor flush writes), no world lock is taken, the identity is not touched;
the settings page stores the player's own changes as usual. **Pause menu:** title "Test
lab: <name>", "Restart scenario" (resolves anew and plays), "Back to test lab" (closes
unsaved; the lab's "Back" leads to the world menu); no room panel and no world section
(seed, link; on touch also the fullscreen button, as for a guest). Death respawns at the
world's spawn.

**Menu:** `Settings.devTools` ("Developer tools", the last switch of the settings page; not
shown in a world's pause menu, where the phone layout has no room) puts
"Test lab" into the world menu's button row (the list's; the form's while no world is
stored, as the form is then the only view). The lab screen: title, "Lab worlds are never
saved.", one card per entry (name, line), "Back" (also Esc, B, browser Back). A card is a
play button: pointer lock or fullscreen inside the click. **URL:** `lab=<id>` without
`test=1` opens the scenario at once (pause menu with its play button; an unknown id: the
world menu's line "No test scenario named '<id>'."); with `test=1` it replaces the test
world (step-driven; `seed`, `gen`, `mode`, `time`, `progress` ignored, `freeze` applies,
`health` and `animals` default to on, an unknown id throws). Test API: `getState().lab`
(`{ id, name }` or null), `labScenarios()`.

## The rule for later parts (from Lab 1a on)

A part that adds a game element (a block, item, recipe, creature, task or mechanic)
delivers at least one lab scenario that starts at it, as an acceptance criterion. A
device test names the scenario that starts it. The part's own specs may start from
`?test=1&lab=<id>`.

**How to add a scenario:** one entry in `SCENARIOS` (a new id, never a reused one). No UI
code: the lab screen and `labScenarios()` come from the registry. `registry.test.ts`
checks it at once (limits, anchor, standing cell, camps on land within 32, blocks within
16 of the anchor), `e2e/lab.spec.ts` opens it with and without `test=1` (AC3.1, AC3.2).
Choose offsets by printing the blocks around the anchor (`ScenarioBlocks` in a
`vite-node` script), never by hand. Add a behaviour spec of its
own where the scenario promises something ("a 12-block drop costs 8"). At about 20
scenarios split `e2e/lab.spec.ts` across shards.

## Dev tools (Lab 1b)

Files: `devTools.ts` (pure: the button tables `DEV_TIMES`, `DEV_JUMPS`, `DEV_CAMPS`,
`giveCount`, `usualCampCount`, `isStandable`, `settle`, `campSite`, `placeJump`,
`campJump`; tested in `devTools.test.ts` on seed 1337), `src/game/LabTools.ts` (the tools
on the game), `src/game/lab.ts` (`labGive`, `labHeal`, `labReader`), `src/ui/DevPanel.ts`,
`e2e/devPanel.spec.ts`. Decisions: `docs/lab-1b-report.md`.

**The panel** (lab worlds only, `test=1&lab=` too): F4, or "Dev tools" in a lab world's
pause menu (back to play with the panel open); closed by F4, Esc, "Close", B (Start closes
and pauses), the browser's Back. Like the inventory it lies over the running game, hides
the HUD, covers the touch controls and frees the mouse; closing asks for the lock again.
One scrolling column, buttons wrap; the controller's default focus is the first "Give"
button. A line under the title answers each tool.

- **Give:** one button per item (id order): one full stack (`stackSizeOf`; tools 1), into
  the slots as `addItems` puts it; "Inventory full" if not all fitted.
- **Health:** "Heal" (20) and "Invulnerable" (`LocalSession.setInvulnerable`: the vitals'
  `protectedUntilMs` is `Infinity` or `-Infinity`, so `applyDamage` takes nothing of any
  cause; breath still drains). Invulnerable, a fall below `VOID_Y` puts the player at the
  scenario's start pose instead of the spawn. A restart (new session) switches it off.
- **Camp:** a test camp (Snarlstump: one per tier) of the species' usual count (the middle of its group range,
  rounded up) on the nearest land column within `DEV_CAMP_SEARCH` (4) of the spot
  `DEV_CAMP_AHEAD` (8) ahead; else "No land ahead".
- **Time:** Sunrise 0, Noon 0.25, Sunset 0.5, Midnight 0.75.
- **Jump** (a teleport, never a fall): "Back to start" (the resolved pose), the four
  places (the anchor's cell, settled to the nearest standing cell within
  `DEV_SETTLE_RANGE` down, then up; the view's direction kept), the nearest camp of each
  species within `DEV_CAMP_NEAR` (256): land `DEV_CAMP_APPROACH` (4) from its centre on the
  player's side (else a compass side), facing it; the Snarlstump's: natural camps from the
  planner (`src/enemies/CLAUDE.md`). A target the world lacks from here is
  disabled with "None nearby"; checked on opening and after each tool. Blocks are read
  from the world, or generated terrain where a chunk is not loaded.

"Give" and "Heal" pass the action layer through the record door (`replaceRecord`) in
`src/game/lab.ts`, listed in `pipeline.test.ts`; nothing else of the panel does.
