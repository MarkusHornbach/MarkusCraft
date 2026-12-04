# Lab 1 plan – Test lab: scenarios and dev tools

Read `CLAUDE.md`, `docs/testing.md`, `e2e/CLAUDE.md`, `src/game/CLAUDE.md`,
`src/ui/CLAUDE.md`, `src/input/CLAUDE.md`, `src/save/CLAUDE.md`, `src/health/CLAUDE.md`,
`src/creatures/CLAUDE.md`, `src/hunting/CLAUDE.md`, `src/progress/CLAUDE.md` and
`src/world/generation/CLAUDE.md` first. Then read the "Decisions and deviations" of
`docs/phase-3a-report.md` and `docs/phase-4p-report.md` (screens, world loading),
`docs/phase-9b1-report.md` (health) and `docs/phase-9c1-report.md` (hunting, test camps).

The adventure has grown so much that a new game element is hard to reach without playing
for an hour. Lab 1 makes the testing principle ("a test is startable at once") a feature of
the game: a **test lab** that starts ready-made **scenarios** on any device, with the full
controls. It has two parts, each with its own implementation session, branch and pull
request:

- **Lab 1a, scenarios:** the "Developer tools" setting, the "Test lab" screen, the scenario
  registry with anchors, the in-memory lab world (never saved), five scenarios, the URL
  parameter `lab=`, the spec that opens every scenario, and the rule for later parts.
  Branch: the one assigned to the cloud session, else `lab-1a-scenarios`.
- **Lab 1b, dev tools panel:** a panel in lab worlds to give items, heal, switch
  invulnerability, place a camp, set the time of day and jump to places. Branch: the
  assigned one, else `lab-1b-dev-tools`. It starts from `main` with 1a merged.

The sessions are autonomous: do not ask the owner questions. Where this plan leaves a
detail open, choose the simplest option consistent with it and record it in the part's
report (`docs/lab-1a-report.md`, `docs/lab-1b-report.md`), section "Decisions and
deviations". Tests name their criterion in the title, as "Lab 1a AC2.3".

## 1. Goal

With "Developer tools" switched on in the settings, the world menu offers **"Test lab"**.
It lists scenarios as cards (a name and one line saying what to try). Choosing a card opens
an **Adventure world in memory** set up as the scenario says: terrain, book progress,
inventory, health, the player's place and view, a few placed blocks, creature camps and the
time of day. It plays like any Adventure world: wall clock, menus, pointer lock, mouse,
touch and controller. Nothing of it is ever stored. The pause menu offers "Restart
scenario" and "Back to test lab".

`?lab=<id>` opens a scenario directly: playable without `test=1`, step-driven with it.
Device tests and later specs start from scenarios.

From Lab 1b on, a **dev tools panel** in lab worlds changes the situation while playing.

**Every later part that adds a game element delivers at least one scenario** (section 6.9).

## 2. Findings of the planning session

- **An in-memory world outside test mode already exists.** The performance test builds a
  `WorldMeta` with `newWorldMeta`, calls `loadWorld(meta, new Map())` and is skipped by
  `createAutosave` while `this.bench` is set. A lab world follows the same pattern: no new
  store, save format, world mode or generator.
- **A scenario can become a `WorldMeta` plus an edit map.** `WorldMeta` already carries the
  seed, generator and options, the time, the pose, the player record (slots, health, XP)
  and the world's progress. So most of a scenario is pure data turned into a meta record by
  a pure function. Only the camps (`CreatureShell.spawnCamp`) are applied after the load.
- **Few test tools depend on `step()`.** `give`, `setProgress`, `setHealth` and
  `clearInventory` edit the record directly; `spawnCamp` and `setTime` work on the wall
  clock. Falls and drowning come from physics, which runs on the wall clock outside test
  mode. Little needs reworking for the wall clock.
- **Hand-found coordinates are fragile.** The world code already computes reliable places:
  the spawn, the spawn shaft's chest and a free cell beside it (`lootSites`), the cave mouth
  and the ravine (`caveSites`), the surface height. Scenarios are placed relative to these
  **anchors**. Generators are frozen, so an anchor never moves.
- **Rooms must be blocked, not just left out.** The pause menu's "Open to others", the
  world link and "Save and back to worlds" are all wrong for a lab world.
- **Invulnerability fits the existing vitals.** `applyDamage` already returns the same
  objects while `now < vitals.protectedUntilMs`. Setting that to `Infinity` in the local
  session blocks every damage, including 9D's creature hits, which also go through
  `applyDamage`. No new field is needed in the action layer.
- **The game has no sword.** Its weapon is the antler spear (item 272).
- Root `CLAUDE.md` is about 22.2 KB of 25 KB, so the detail goes into a new nested file
  `src/scenarios/CLAUDE.md`.

## 3. Decisions made with the owner

| Question                            | Decision                                                                                  |
| ----------------------------------- | ----------------------------------------------------------------------------------------- |
| One part or two                     | Two: 1a scenarios, 1b dev tools panel                                                     |
| Where the player and things go      | Anchors plus offsets, no raw coordinates                                                  |
| May a scenario place blocks         | Yes, a short list of blocks and boxes relative to the anchor                              |
| Pause menu in a lab world           | Room parts and world link hidden; "Restart scenario"; "Back to test lab"                  |
| URL parameter                       | `?lab=<id>` opens a scenario playable, independent of the setting                         |
| `lab=` with `test=1`                | Yes: the scenario in test mode, step-driven, for later specs                              |
| Initial scenarios                   | Hunting (doubles as chapter 6 start), Fall, Drowning, Loot chest, Caves and radar         |
| "Invulnerable" (1b)                 | A session-side flag: no damage of any cause while on; the void puts you back at the start |
| Jump kinds (1b)                     | Start, loot chest, cave mouth, ravine floor, mine shaft chamber, nearest camp per species |
| Settings changed inside a lab world | Stored as usual; the lab itself never writes a setting                                    |

## 4. Changes to the original scope

Agreed with the owner on 2026-12-04:

1. **Split into Lab 1a and Lab 1b.** Reason: 1a already lets the owner start every
   scenario on a device. The panel is independent UI work (touch and controller focus for
   six tools), and smaller PRs keep reviews and CI runs short.
2. **Anchors instead of coordinates.** Reason: no hand-found coordinates, and a unit test
   can check that every resolved spot is standable.
3. **Scenarios may place blocks** (a pillar, a pool, a workbench and furnace). Reason:
   fall, drowning and cooking need a set-up that the terrain does not offer on its own.
4. **Pause menu: "Restart scenario" and "Back to test lab"**; "Open to others" and the
   world link are hidden in lab worlds. Reason: retrying at once is the point of a lab, and
   rooms are out of scope.
5. **URL parameter `lab=<id>`**, playable and independent of the setting. Reason: device
   tests can name a scenario as a link, and the spec opens each scenario without menus.
6. **`lab=` also with `test=1`.** Reason: later parts write their specs from the same
   set-up as their scenario.
7. **"Sword" in the hunting scenario is the antler spear.** Reason: the game has no sword.
8. **Invulnerable is session-side** (through `Vitals.protectedUntilMs`), not a screen
   switch. Reason: it also covers 9D's creature hits with no extra work.
9. **Jump targets are places and camps, no ores.** Reason: ores lie inside rock and have no
   spot to stand on; the radar already guides to them.
10. **Settings changed by the player inside a lab world are stored.** This makes the
    constraint "lab worlds never touch settings" precise: the lab code never writes a
    setting; the player's own slider changes are kept, as in any world.

## 5. Out of scope (do not build)

- Lab scenarios in rooms (hosting a scenario, guests joining a lab world): a later part.
- A third world mode, saving lab worlds, a new save format or generator version.
- Using the goal bot to fast-forward into a state.
- Any change to normal Adventure or Creative worlds beyond the setting and the menu entry.
  (1b's invulnerability hook lives in `LocalSession` and is only reachable from lab worlds.)
- Creative scenarios, scenario editing in the game, scenarios loaded from files or URLs.
- A freeze-time switch in the panel (`freeze=1` exists for URLs).

## 6. Specification

### 6.1 The setting and the menu entry (1a)

- `Settings.devTools: boolean`, default `false`, validated like `radar` (a non-boolean is
  `false`), stored under the existing settings key. A switch "Developer tools" is the
  **last** switch of the settings page, on its own line, in every input mode. Test mode
  ignores stored settings, as before.
- While `devTools` is on, the world menu's list view shows a button **"Test lab"** in its
  button row, after "Performance test" (same `menu-button` style, focusable, reachable by
  the controller). It is absent, not just hidden, while the setting is off. The form view
  does not get it.
- Switching the setting off while in a lab world changes nothing until the player leaves.

### 6.2 The "Test lab" screen (1a)

`src/ui/LabScreen.ts`, a screen next to the world menu (`Screen` gains `'lab'`;
`getState().ui.screen` may be `'lab'`):

- Title "Test lab", one line "Lab worlds are never saved.", then one **card per scenario**
  in registry order: a button with the name (bold) and the line "what to try" under it.
  Activating a card (click, tap, the pad's A) opens the scenario. As a play button it
  requests the pointer lock (mouse) or fullscreen (touch) synchronously inside the
  activation.
- "Back" returns to the world menu (also Esc, and the pad's B as on the other menus; the
  back guard of `src/input/CLAUDE.md` applies).
- The cards form a single column that scrolls; at 640 × 360 the title, the first card and
  "Back" are visible without scrolling. The controller's default focus is the first card.
- The screen is built from the registry alone: **adding a scenario needs no UI code.**

### 6.3 Scenarios: the registry (1a)

A new **pure** directory `src/scenarios/` (added to the pure-core ESLint rules and the
coverage scope, like `src/hunting/`):

- `types.ts`: `Scenario`, `Anchor`, `Placement`.
- `registry.ts`: `SCENARIOS: readonly Scenario[]`, in card order.
- `resolve.ts`: `resolveScenario(scenario)` → `ResolvedScenario` (below), pure and
  deterministic.
- `book.ts`: the book state of a scenario from the progress tables.

A `Scenario` is plain data:

```ts
interface Scenario {
  id: string; // stable, kebab-case, ≤ 24 chars; used in URLs and device tests, never reused
  name: string; // card title, ≤ 24 chars, English
  line: string; // "what to try", ≤ 70 chars, English
  seed: number; // default 1337
  gen: 4; // generator version (only versions that exist; default 4)
  options?: WorldOptions; // terrain and trees; default Balanced, Few
  anchor: Anchor; // where the set-up is built
  stand?: Offset; // the player's feet cell, relative to the anchor (default 0,0,0)
  onSurface?: boolean; // stand on the surface at the anchor + stand's x/z
  look?: Offset | 'chest'; // a cell to face (relative to the anchor), or the loot chest
  blocks?: BlockPlacement[]; // { at: Offset, block } or { from, to, block } boxes
  book?: { openChapter: number }; // default: a fresh book
  inventory?: { item: number; count: number }[]; // bar first, then the inventory
  health?: number; // 1–20, default 20
  camps?: { species: number; at: Offset; count: number }[]; // relative to the stand cell
  time?: number; // time of day 0..1 (0 sunrise, 0.25 noon, 0.5 sunset), default 0.25
}
```

**Anchors** (`Anchor`): `'spawn'` (the world's spawn column, surface), `'lootChest'`
(`lootSites().spawn`: the anchor is the `stand` cell, `look: 'chest'` faces the chest),
`'caveMouth'` (`caveSites().mouth`), `'ravine'` (`caveSites().ravine.floor`),
`'shaftChamber'` (`caveSites().shaft.chamber`). An anchor the scenario's generator does not
have (e.g. `lootChest` below generator 4) is a registry error caught by the unit test.

**The book:** `{ openChapter: n }` marks every task of chapters 1 to n − 1 done (in table
order) and gives the player the sum of their XP. First finds and crafts stay empty. A fresh
book is the default.

**Resolved:** `resolveScenario` returns the inputs of a world load:
`{ seed, gen, options, time, pose: { x, y, z, yaw, pitch }, record (slots, health, xp),
progress, edits (the placed blocks as the edit map `loadWorld` takes), camps (absolute x, z,
species, count) }`. Blocks go in through the edit map, the same path as a loaded save, so
light is worked out by the normal code (the light invariant holds).

### 6.4 The lab world (1a)

`Game` gets `this.lab: { scenario: Scenario } | null`. Opening a scenario:

1. Close the open world as "Back to worlds" does (none is open from the lab screen).
2. Build the meta with the world name `Test lab: <name>`, mode `gathering`, from
   `resolveScenario`, and call `loadWorld(meta, edits)`.
3. After the load, place the camps with `CreatureShell.spawnCamp` (they are test camps with
   ids ≥ 2³⁰, as in 9C1's specs).
4. Health and animals are on in lab worlds even where the page's parameters say `off` (test
   mode), because the scenarios are about them.

**Never stored:** `createAutosave` skips while `this.lab` is set (like `this.bench`); so do
the page-hide save, `saveNow` from the pause menu and the world lock. Neither IndexedDB nor
local storage is written by a lab world. The player identity is not touched (single-player
leaves no trace). The settings page inside a lab world stores the player's changes as usual
(decision 10).

**Pause menu in a lab world:** the title line reads "Test lab: <name>"; "Open to others",
the room panel, the seed line and the world link are hidden; "Save and back to worlds" reads
**"Back to test lab"** (closes the world and shows the lab screen; that screen's "Back"
leads to the world menu even if the setting is off); a new button **"Restart scenario"**
rebuilds the scenario from scratch (same as choosing its card again) and returns to play.
"Settings", "Your player" and the controls stay.

**Death** in a lab world respawns as in any Adventure world (the world's spawn), as health
already does. Lab 1b's "Back to start" jump covers returning to the scenario.

### 6.5 The URL parameter `lab=<id>` (1a)

- **Without `test=1`:** the page skips the world menu and opens the scenario. As no user
  gesture has happened, the game shows the pause menu with its play button, as after a
  refused pointer lock. Independent of the `devTools` setting; nothing is stored. An unknown
  id shows the world menu with the line "No test scenario named '<id>'." (the menu's
  message line).
- **With `test=1`:** the scenario replaces the automatic test world, in memory and
  step-driven like every test world. `seed`, `gen`, `terrain`, `trees`, `mode`, `time` and
  `progress` are ignored; `health` and `animals` default to `on` (an explicit value still
  wins); `freeze` still applies. An unknown id throws at start (the spec sees the console
  error).
- `urlParams.ts` parses it: `lab: string | null`; a value outside `[a-z0-9-]{1,24}` counts as
  unknown.
- Test API: `getState().lab` is `{ id, name } | null`; `__mc.labScenarios()` returns
  `{ id, name, line }[]` in registry order.

### 6.6 The five scenarios (1a)

All Adventure, seed 1337, generator 4, Balanced, Few trees. Feel values (counts, offsets)
are the session's choice within these lines; the report names them.

| id        | Name            | "What to try" (≤ 70 chars)                          | Set-up                                                                                                                                                                                                                                                                                                                                                                      |
| --------- | --------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hunting` | Hunting         | Hunt the animals ahead, then cook and eat the meat  | Anchor `spawn`, on the surface; book `openChapter: 6`; antler spear, raw meat ×4, coal ×8, stone pickaxe; health 12; a workbench and a furnace placed beside the player; a Tufthop camp (4) about 10 blocks ahead and a Bramblebuck camp (2) about 16 ahead, on land (towards +x on seed 1337, where 9C1 found land); facing the camps; noon. Doubles as "chapter 6 start". |
| `fall`    | Fall damage     | Step off the pillar: a 12-block drop costs 8        | Anchor `spawn`; a 1 × 1 stone pillar 12 high with the player on top; full health; book fresh; dirt ×16 to build up again; noon.                                                                                                                                                                                                                                             |
| `drown`   | Drowning        | Stay under water until your breath runs out         | Anchor `spawn`; a pool 3 × 3, 3 deep, dug into the ground and filled with water, the player at its bottom; full health; book fresh; noon.                                                                                                                                                                                                                                   |
| `loot`    | Loot chest      | Open the chest in the spawn shaft and take the loot | Anchor `lootChest`, `look: 'chest'`; book `openChapter: 3`; torches ×16, stone pickaxe; noon.                                                                                                                                                                                                                                                                               |
| `caves`   | Caves and radar | Follow the radar into the cave with your torches    | Anchor `caveMouth`; book `openChapter: 4` (task 8 done: the radar is unlocked); torches ×32, stone pickaxe, coal ×8; dusk (0.46).                                                                                                                                                                                                                                           |

### 6.7 Dev tools panel (1b)

`src/ui/DevPanel.ts`, only in lab worlds (also `test=1&lab=`). It opens with **F4** (mouse
mode), a button **"Dev tools"** in the pause menu of a lab world (every input mode; the
controller and touch reach it there), and closes with F4, Esc, "Close", or the pad's B. Like
the inventory it lies over the running game without pausing it, hides the HUD, covers the
touch controls and releases the pointer lock; closing requests it again. `ui.screen` is
`'devtools'`. Sections, top to bottom:

- **Give:** one button per item of the item table with its icon and name (blocks and items,
  in id order); activating gives one full stack (the item's stack size; tools 1). A full
  inventory shows the HUD's "Inventory full".
- **Health:** "Heal" (to 20) and the switch **"Invulnerable"**.
- **Camp:** one button per species ("Tufthop camp", "Bramblebuck camp"): a camp of the
  species' usual count on the surface 8 blocks ahead of the view (horizontally), shifted to
  the nearest land cell within 4; "No land ahead" if there is none.
- **Time:** "Sunrise" (0), "Noon" (0.25), "Sunset" (0.5), "Midnight" (0.75).
- **Jump:** "Back to start" (the scenario's resolved pose), "Loot chest", "Cave mouth",
  "Ravine", "Mine shaft", "Tufthop camp", "Bramblebuck camp". A target this world does not
  have (no camp of the species within 256, an older generator) is disabled with the reason
  in its line ("None nearby"). A jump is a teleport (`setPlayer`, never a fall) to the
  anchor's standing cell, or for a camp the surface 4 blocks from its centre facing it.

**How the tools change the game:** "Give" and "Heal" use the record door of the test tools
(`replaceRecord` on `LocalSession`), past the action layer. This is allowed only for lab
worlds; `src/actions/pipeline.test.ts` gets the lab's file in its list of known doors.
"Invulnerable" calls a new `LocalSession.setInvulnerable(on)`, which sets the vitals'
`protectedUntilMs` to `Infinity` (on) or `-Infinity` (off). While it is on no `hurt` costs
health and the breath bar still drains. A fall into the void then teleports the player back
to the scenario's start instead of killing. "Camp" uses `spawnCamp`; "Time" the test API's
`setTime` path.

Layout: one scrolling column of sections; at 640 × 360 a section's buttons wrap. All
buttons are in the controller's focus system; the default focus is the first "Give" button.
Test API: `__mc.devTools(open: boolean)` and `getState().devTools`
`{ open, invulnerable } | null` (null outside lab worlds).

### 6.8 Documentation (1a; 1b adds its part)

- New `src/scenarios/CLAUDE.md` (≤ 8 000 bytes): the files, the `Scenario` fields, the
  anchors, the book rule, the lab world's rules (never stored, pause menu, `lab=`), the
  scenario rule (6.9) and **how to add a scenario** (one entry, which tests then cover it).
  1b adds the panel.
- Root `CLAUDE.md`: `src/scenarios/` in the pure list of "Project structure" and
  "Architecture invariants"; one line in "Where the rules are"; the status row; the
  Definition of Done line of 6.9 points to `src/scenarios/CLAUDE.md` instead of this plan.
- `docs/testing.md`: `lab=` under "URL parameters"; `getState().lab`, `labScenarios()`
  (1b: `devTools`, `getState().devTools`) under "Test API".
- `docs/device-tests.md`, "How it is kept up to date": a new device test names the
  scenario that starts it (`?lab=<id>`, or Settings → Developer tools → Test lab).
- `src/game/CLAUDE.md`, "Screens": the lab screen and lab worlds in one sentence with a
  pointer.

### 6.9 The rule for later parts

Added in this planning session to the root `CLAUDE.md` (Definition of Done, item 4, and
"Tests on real devices"); 1a moves its detail into `src/scenarios/CLAUDE.md`:

> A part that adds a game element (a block, item, recipe, creature, task or mechanic)
> delivers at least one lab scenario that starts at it, as an acceptance criterion. A device
> test names the scenario that starts it.

`e2e/lab.spec.ts` opens every registry entry, so a new scenario is tested without a new
spec. The part's own specs may start from `?test=1&lab=<id>`.

## 7. Acceptance criteria

### Lab 1a

**Setting and menu**

- **AC1.1** `validateSettings` gives `devTools: false` by default and for non-booleans; a
  stored `true` loads as `true` (unit test).
- **AC1.2** With the setting off the world menu has no "Test lab" button; switching it on
  on the settings page shows the button, and after a reload it is still there (spec).
- **AC1.3** "Test lab" opens the lab screen with exactly one card per registry entry, in
  order, each showing name and line; "Back", Esc and the pad's B return to the world menu
  (spec, mouse and controller).
- **AC1.4** Reference screenshots `lab-screen` (960 × 540) and `lab-screen-touch`
  (640 × 360, first card and "Back" visible without scrolling); both looked at by the
  session.

**Registry and resolution (unit tests, `src/scenarios/registry.test.ts`)**

- **AC2.1** Ids are unique, match `[a-z0-9-]{1,24}`; names ≤ 24 and lines ≤ 70 chars; every
  item, block and species exists; health 1–20; time in [0, 1); counts ≥ 1; the generator
  exists; the anchor exists for that generator.
- **AC2.2** For every scenario the resolved feet and head cells are free (air, or water for
  `drown`) and the cell below is solid (or water for `drown`, a solid pool floor below it),
  after the scenario's blocks are applied.
- **AC2.3** Every camp centre lies on land (not water) within 32 blocks of the stand cell;
  every placed block lies within 16 blocks of the anchor and inside the world's height.
- **AC2.4** `openChapter: n` gives the done list of chapters 1 to n − 1 and their XP sum;
  `openChapter: 6` opens chapter 6 (`hunting`), `4` unlocks the radar (`caves`).
- **AC2.5** `resolveScenario` is deterministic (two calls deep-equal) and never mutates
  the registry.

**The lab world (specs, `e2e/lab.spec.ts`)**

- **AC3.1** For **every** registry entry, `?lab=<id>` (without `test=1`) gets ready
  (`isReady()`) within 30 s, and `getState()` shows: mode `gathering`, `lab.id`, the
  scenario's inventory, health and open chapter, the pose within 0.01 of the resolved one,
  the time within 0.01, each camp's species present within 32 blocks; then `verifyLight()`
  is 0. The test iterates `labScenarios()`, so new entries are covered automatically.
- **AC3.2** The same for every entry with `?test=1&lab=<id>`.
- **AC3.3** Never stored: opening a scenario from the menu, breaking a block, waiting past
  the autosave delay and pressing "Back to test lab" leaves IndexedDB without a world, the
  world list unchanged, and local storage unchanged except the settings record written by
  the switch.
- **AC3.4** The pause menu of a lab world shows "Test lab: <name>", "Restart scenario" and
  "Back to test lab", and no "Open to others", seed line or world link. A normal world's
  pause menu is unchanged (existing specs pass).
- **AC3.5** "Restart scenario" after breaking a block and moving puts back the block, the
  inventory and the pose of the scenario.
- **AC3.6** A card opened by touch (tap) and by the controller (A) starts the scenario in
  play (touch layout at 640 × 360; pad via `e2e/gamepad.ts`).
- **AC3.7** `?lab=nonsense` shows the world menu with "No test scenario named 'nonsense'."
  and opens no world.

**The scenarios do what they say (specs, `?test=1&lab=`)**

- **AC4.1** `fall`: walking off the pillar and stepping until on the ground leaves health
  20 − 8 = 12.
- **AC4.2** `drown`: stepping until the breath is empty and two drown ticks later, health
  is below 20.
- **AC4.3** `hunting`: aiming at a Tufthop (`aimAt`, closing in as in 9C1) and hitting
  until it dies is accepted and gives raw meat; the furnace's cooked-meat recipe is
  craftable (`recipes[]`).
- **AC4.4** `loot`: `target()` is the chest block; `openChest` on it is accepted.
- **AC4.5** `caves`: `getState().radar.unlocked` is true and a `cave` entry is on the
  circle or in `beyond`.

**General**

- **AC5.1** `npm run check` and `npm run build` pass; every older reference screenshot is
  unchanged (the settings page gets a new row, so any reference that shows the whole
  settings page is regenerated, looked at and named in the report).
- **AC5.2** No change to normal worlds: the existing specs of world menu, pause menu,
  saving, health and hunting pass unchanged except for counts that the new switch or
  button changes (named in the report).
- **AC5.3** Docs as 6.8; `npm run docs:budget` passes.

### Lab 1b

- **AC6.1** The panel opens with F4 and the pause menu's "Dev tools" in a lab world only; in
  a normal world F4 does nothing and the pause menu has no "Dev tools" (spec).
- **AC6.2** "Give" adds one stack of the chosen item (spec: a block, a tool, a food item).
- **AC6.3** "Heal" sets health to 20; with "Invulnerable" on, a 20-block fall and a full
  drowning leave health unchanged; switched off, damage works again (unit test of
  `LocalSession.setInvulnerable` with `hurt`; spec in the `fall` scenario).
- **AC6.4** With "Invulnerable" on, falling below the void line teleports the player to the
  scenario's start alive (spec).
- **AC6.5** Each camp button adds a camp of that species whose creatures appear within 16
  blocks; "No land ahead" when facing open water (spec, `drown`'s neighbourhood or a jump to
  the sea).
- **AC6.6** Each time button sets the time within 0.01 (spec).
- **AC6.7** Each jump target lands on a free, standable cell (feet and head free, solid
  below) or is disabled with "None nearby"; "Back to start" restores the resolved pose
  (spec over all targets in `caves` and `hunting`).
- **AC6.8** Touch (640 × 360) and controller: every button is reachable (focus walk) and
  works; references `dev-panel` (960 × 540) and `dev-panel-touch` (640 × 360), looked at.
- **AC6.9** `pipeline.test.ts` passes with the lab's record door listed; no other new door.
- **AC6.10** `npm run check`, `npm run build`, older references unchanged; docs updated.

## 8. Test strategy

- **Unit (Node):** `src/scenarios/*.test.ts` (registry, resolution, book); `settings.test.ts`
  (`devTools`); `urlParams.test.ts` (`lab`); 1b: `Session` invulnerability with `hurt` of
  every cause. `src/scenarios/` is in the coverage scope.
- **Browser:** `e2e/lab.spec.ts` (1a: AC1.2–AC1.4, AC3.x, AC4.x; it iterates
  `labScenarios()`); `e2e/labTouch.spec.ts` (touch and pad cards, the touch reference) if
  the main spec gets long; 1b: `e2e/devPanel.spec.ts`. The new specs are left out of
  `e2e/shards.json`; the last shard picks them up (`scripts/ci/timings.mjs`), as in 9C. A
  run of every scenario must stay within the shard budget (each about 5–10 s); if the spec
  takes longer than 3 minutes in CI, the report says so and the next part rebalances.
- **Local rule:** after each step `npm run check`, `npm run build`, and the affected specs
  with `MC_CONTAINER_GPU_STALL=1`: always `e2e/lab.spec.ts`; after the settings and menu
  step also `e2e/worldMenu.spec.ts`, `e2e/ui.spec.ts`, `e2e/touchLayout.spec.ts`,
  `e2e/gamepadMenus.spec.ts`; after the pause menu step `e2e/save.spec.ts`,
  `e2e/mpMenus.spec.ts`; 1b also `e2e/health.spec.ts`, `e2e/hunting.spec.ts`.
- Screenshots are judged by eye (Read tool).

## 9. Device tests

None are added: nothing here blocks a decision on a device. The lab is what later device
tests start from.

## 10. Implementation steps

### Lab 1a

1. **Pure scenarios:** `src/scenarios/` (types, anchors, book, `resolveScenario`), ESLint
   and coverage scope, the five registry entries, `registry.test.ts` (AC2.x). Tune offsets
   until AC2.2–AC2.3 pass.
2. **Setting and menu entry:** `Settings.devTools`, the switch, the world menu button
   (AC1.1–AC1.2), affected menu specs and references.
3. **Lab world in `Game`:** `this.lab`, loading from `resolveScenario`, camps, the
   autosave and lock skips, health and animals on (AC3.3 by unit-level checks where
   possible). Keep the lab code out of `Game.ts` where it can live in a small shell helper
   (`src/game/lab.ts`) so `Game.ts` grows little.
4. **Lab screen:** `LabScreen.ts`, focus, touch layout (AC1.3–AC1.4, AC3.6).
5. **Pause menu in lab worlds:** title, hidden parts, "Restart scenario", "Back to test lab"
   (AC3.4–AC3.5).
6. **URL parameter and test API:** `lab=` with and without `test=1`, `getState().lab`,
   `labScenarios()` (AC3.1–AC3.2, AC3.7).
7. **Scenario behaviour specs** (AC4.x); fix scenarios that do not do what they say.
8. **Docs** (6.8), report `docs/lab-1a-report.md`, PR.

### Lab 1b

1. `LocalSession.setInvulnerable` and its unit test; the void rule (AC6.3–AC6.4).
2. `DevPanel.ts` with Give, Health, Time (AC6.1–AC6.2, AC6.6).
3. Camp and Jump sections (AC6.5, AC6.7).
4. Touch and controller layout, references (AC6.8); pipeline guard (AC6.9).
5. Docs, report `docs/lab-1b-report.md`, PR.

## 11. For the owner and for the Pi side

- Owner: Settings → "Developer tools" on → world menu → "Test lab". Or open the build's
  address with `?lab=hunting` (or `fall`, `drown`, `loot`, `caves`). Nothing is saved.
- Pi side: nothing to configure. No build variables, packages, lazy chunks, save format or
  protocol change.

## 12. Risks and fallbacks

- **An anchor lands somewhere awkward** (the cave mouth under water, camps in a lake). The
  unit tests catch it; fallback: shift the offset, or use another seed for that scenario and
  record it.
- **Camps wander off or despawn** before the player looks: test camps stay (as in 9C1); if
  creatures flee out of view, place them closer.
- **Placed water flows or drains** (if water ever gets flow rules): the pool is enclosed by
  solid blocks on every side but the top.
- **`?lab=` without a gesture:** the browser refuses the pointer lock, so the pause menu
  shows; that is the expected start, not a defect.
- **The spec grows with every scenario:** each scenario costs one world load; at about 20
  scenarios, split the spec across shards.
