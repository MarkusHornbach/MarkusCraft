# Lab details (moved from `src/scenarios/CLAUDE.md`)

The shell side of the test lab: lab worlds, the menu, URLs and the dev tools panel (Story 1a, docs room).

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

## Dev tools (Lab 1b)

Files: `devTools.ts` (pure: the button tables `DEV_TIMES`, `DEV_JUMPS`, `DEV_CAMPS`,
`giveCount`, `usualCampCount`, `isStandable`, `settle`, `campSite`, `placeJump`,
`campJump`; tested in `devTools.test.ts`), `src/game/LabTools.ts` (the tools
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
- **Camp:** a test camp (Snarlstump: one per tier) of the species' usual count (`usualCampCount`) on the nearest land column within `DEV_CAMP_SEARCH` (4) of the spot
  `DEV_CAMP_AHEAD` (8) ahead; else "No land ahead". Arena tools: `src/combat/CLAUDE.md`.
- **Time:** Sunrise 0, Noon 0.25, Sunset 0.5, Midnight 0.75.
- **Map** (Map 1a): `src/radar/layers/CLAUDE.md`.
- **Story** (Kit 1a, story lab worlds): flag switches, trigger lines (`src/story/CLAUDE.md`).
- **Jump** (a teleport, never a fall): "Back to start", the four places, the nearest
  camp of each species; the rules: `docs/testing.md`, "Dev tools: the jumps".

"Give" and "Heal" pass the action layer through the record door (`replaceRecord`) in
`src/game/lab.ts`, listed in `pipeline.test.ts`; "Story" sets flags through the flag door
(`labSetFlag`, the same file); nothing else of the panel changes the game's state.
