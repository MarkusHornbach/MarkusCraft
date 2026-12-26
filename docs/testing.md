# Testing reference

Read on demand. The rules for writing browser specs are in `e2e/CLAUDE.md`; the short list
every session needs is in the root `CLAUDE.md`, "Headless testing".

The game exposes a test API on `window.__mc` (`src/game/testApi.ts`) and accepts URL
parameters so tests are deterministic. Details are specified in `docs/phase-1-plan.md`
(section "Test strategy"); this file is the current reference.

## Playwright in cloud sessions

Moved from the root `CLAUDE.md` (Phase 9 part A planning). The cloud container ships
Playwright **1.63.0** with a matching Chromium under `/opt/pw-browsers`. Pin
`@playwright/test` to exactly that version and **never run `playwright install`** in a
cloud session. CI installs its own browser with `npx playwright install --with-deps
chromium`. If the preinstalled version has changed in a later session, update the pin to
match and regenerate the reference screenshots.

## Unit tests

`npm test` is the ordinary pass (about 50 s). The slow files (for example the four
`lightEdits*.slow.test.ts`, which check the light against the slow reference after each of 2 000
random edits) run in `npm run test:all`, in the nightly's coverage run and, when the import graph
links them to a change, in the gate (`docs/test-tiers.md`, "Unit test passes").

## URL parameters

- `?roomclock=step|wall` (with `test=1`; `step` by default since Test 1c2): the room's
  clock (see "Multiplayer"). `getState().frames` counts drawn frames and
  `framesSuspended` says `suspendFrames` is on (`untilFrames`, `holdStill` in `e2e/game.ts`).
- `?seed=<int>` fixes the world, `?time=<0..1>` sets the time of day, `?freeze=1` stops
  the clock, `?test=1` runs without menus and pointer lock and with fixed settings,
  `?touch=1` forces touch mode (shows the touch controls without a touch on the play
  button).
- With `test=1` the world lives in memory (`MemoryStore`) and is never stored. `save=1`
  (with `test=1`) uses IndexedDB and opens the world named by `world=<name>` (default
  "Test"), creating it from `seed`. Each Playwright test has its own browser context and
  therefore an empty IndexedDB; persistence tests reload inside one context.
- `view=<2..16>` (with `test=1`, Story 3 H13): the page's render distance in chunks (default 4).
- `mode=gathering` or `mode=creative` (with `test=1`; default Creative) sets the game mode
  of the test world.
- `terrain=flat|balanced|hilly` and `trees=none|few|normal|many` (with `test=1`, Phase 7
  part A) make the test world generator 2 with these options; a missing one takes its
  default (Balanced, Few), an invalid value is ignored. Without both the test world is
  generator 1, so `?test=1&seed=1337` keeps the terrain of every older spec and reference.
- `gen=2|3|4` (with `test=1`, Phase 8 parts B2a, B3b) picks the test world's generator;
  with `terrain` and `trees` or their defaults. `gen=3` alone is generator 3, balanced, few
  trees (caves and mine shafts), `gen=4` the same with loot chests; without `gen` the rule
  above holds. In specs: `openGame(page, { gen: 3 })`.
- `animals=on|off|1–64` (Phase 9 part A1): creatures. Default `on` without `test=1`, `off`
  on every `test=1` page (the automatic world, menu worlds, so older references hold);
  `on` gives the normal cap (`CREATURE_CAP`, 32), a number is the page's cap (bench and
  load tests); junk gives the default. In specs: `openGame(page, { animals: 'on' })`.
- `health=on|off` (Phase 9 part B1): health in Adventure. Default `on` without `test=1`,
  `off` on every `test=1` page, so older specs and references hold; Creative has none. In
  specs: `openGame(page, { health: 'on' })`; menu pages without `test=1` have it on.
- `radar=1` (with `test=1`, Fix UI 1): Creative has the radar from the start, but test mode
  shows its circle only with this, so Creative pictures and specs stay without it (the Map
  tab is there either way). In specs: `openGame(page, { radar: true })`.
- `progress=all|fresh` (with `test=1`, Phase 8 part A): the task book of an Adventure test
  world (`mode=gathering`). Default `all`: every task done and the player at the maximum
  level, so older specs that craft keep working; `fresh` starts the book. Worlds made by
  the form are always fresh, in tests too (a spec that crafts beyond level 1 there calls
  `setProgress` first).
- `?bench=1`, `bench=quick`, `bench=sample`: see "Performance test" below.
- `look=<0–8>` and `previewgl=0` (the preview gets no WebGL), Phase 6 part D.
- `join=<code>` (in test mode: join at once; otherwise the world menu's "Join world CODE")
  and `name=<text>`; `signal` and `stun` (`src/game/CLAUDE.md`); `pistore=1|0` and `pisite=<name>` (worlds on the Pi, `docs/storage-details.md`; `npm run storage` serves them locally).
- `lang=de|en` (Language 1b): the page's language, with and without `test=1`, for this visit only. Without it a test
  page is English, any other page takes the stored choice, then the browser's language (`docs/language-details.md`).
- `help=de|en` (Language 1d): the language of signs and help, for this visit only; without it a test page has one
  language, any other page takes the stored choice, then the page's language. `openGame` takes `lang` and `help`.
- `rehearse=1` (Story 3 A5): only in a browser that a test drives, `story-3` is `src/testing/nextHalf.ts`, a
  build with one more chapter; `e2e/storyGoesOn.spec.ts`. Anywhere else it does nothing.
- `lab=<id>` (Lab 1a): opens a test lab scenario. Without `test=1` at once, in the pause
  menu (no gesture yet; an unknown id: the world menu with "No test scenario named
  '<id>'."); with `test=1` it replaces the test world, step-driven (`seed`, `gen`,
  `terrain`, `trees`, `mode`, `time`, `progress` ignored; `freeze` applies; `health` and
  `animals` default to `on`; an unknown id throws). Rules: `src/scenarios/CLAUDE.md`.
- Polish 4a: `lab=held-torch` (midnight, torch in slot 1, stone in slot 2: the held light at once),
  bench scenario `heldTorches` (suite 10); `getState().net.players[].held` is the held light level
  of each player (0 = none); the day is 12 min, the night 6 (`timeAfter`, `src/world/CLAUDE.md`):
  a spec that moves the time of day by seconds counts the half it is in.
- `story=<id>` (Kit 1a): with `test=1` the test world (in memory, or with `save=1` the
  stored one named by `world=`, created as) a new Adventure world of this story (`seed`,
  `gen`, `terrain`, `trees`, `mode`, `time`, `progress` ignored; an unknown id throws);
  without `test=1` nothing. Rules: `src/story/CLAUDE.md`.
- Without `test=1` the page starts in the world menu and `?seed=` only pre-fills the "New
  world" form.

## Test API

Camp 1b: `getState().respawn` (the bound campfire cell or null) and `holdRestFade(on)` (holds the
rest fade half dark for a steady reference picture).

- Base (Phase 1): see `docs/phase-1-plan.md`, "Test strategy" (`step(n)`, `isReady()`,
  `whenIdle()`, `getState()`, …). In test mode the simulation only advances through
  `__mc.step(n)`.
- Beyond Phase 2: `submit(action)` (returns the session's answer), `save()`,
  `openWorld(name, seed, mode?)` (switch worlds in place), `terrainChecksum()`,
  `give(item, count, player?)` (on a host with a guest's id: into that guest's inventory,
  Phase 6 part C), `clearInventory()`; `getState()` has `mode`, `world`,
  `save { dirty, lastError, lastSaveMs, lastLoadMs }`, `inventory`,
  `breaking { x, y, z, progress } | null`, `ui { screen, tab }`,
  `recipes [{ id, name, craftable, missing, stationMissing }]` in table order (ids 1–20),
  and `smelting { recipe, progress } | null`. `setBlock`, `give` and `clearInventory` are
  direct tools past the action layer.
- Light (Phase 4): `getLight(x, y, z)` → `{ sky, block }` or null in a chunk that is not
  lit; `verifyLight()` → number of wrong cells (0 is correct; slow); `lightChecksum()`;
  `getState()` has `chunks.lit`, `chunks.relight`, `settings.brightness` and
  `perf { chunkWorkAvgMs, chunkWorkMaxMs, longFrames, frames }` (last ten seconds).
- Phase 5: `getState().pad { connected, active, polls, unsupported }`, `ui.focus`
  (aria-label, text or id of the focused element; the key is left out while there is no
  focus, so older `toEqual` checks of `ui` hold), `settings.padSensitivity` and
  `settings.padInvertY`; `glyphSheet()` shows all controller glyphs (reference
  `pad-glyphs`).
- Phase 6 part D: `getState().player` also has `name`, `choice` (0–8) and `look`;
  `ui.preview { frames } | null`; `__mc.figureSheet()` (reference `figure-sheet`).
- Phase 7 part A: `getState().world.options` (`{ terrain, trees }`, `null` for generator 1);
  `terrainChecksum()` uses the open world's generator; `getState().settings.collideLeaves`;
  `setCollideLeaves(on)` switches "Collide with leaves" without storing it (test mode has no
  settings page). References `gen2-balanced-few`, `gen2-flat-many`, `gen2-hilly-normal`
  (`e2e/terrain.spec.ts`).
- Phase 8 part B2a: `getState().world.generatorVersion` is 3 in caves worlds;
  `caveSites()` gives generator 3's spawn shaft (`top`, `chamber` standing cells),
  nearest entrance (`mouth`, deep `end`) and ravine (`start`, lowest `floor`), or null for
  older generators (pure: `caveSites` in `terrainV3.ts`). Poses of the references
  `cave-tunnel`, `mine-shaft`, `ravine` come from `src/testing/caveViews.ts`
  (`e2e/caves.spec.ts`); `e2e/mpCaves.spec.ts` is the room of a generator 3 world.
- Phase 8 part A: `openWorld(name, seed, mode?, progress?)` (a new Adventure world's book,
  default `all`); `setProgress({ xp?, done?, counts? }, player?)` sets the XP (on a host with a
  guest's id: that guest's) through the single `replaceRecord` of the test tools, and
  `done` replaces the world's done list and clears the counts (8A2: `counts` sets them; on
  a host every guest learns the new book; a guest never gets `progress=all`); `getState().progress`
  `{ level, xp, nextLevelXp, chapter, done, tasks [{ id, count, goal, done }] (the open
chapter), notice }` or `null` in Creative; `recipes[]` has `locked` and `unlock`
  (`{ level } | { task }`); `ui.tab` may be `tasks`. References `tasks-tab`,
  `tasks-tab-touch`, `recipe-list-locked`, `progress-notice` (`e2e/progress.spec.ts`,
  `e2e/progressTouch.spec.ts`). Part A2: shared progress in a room, `e2e/mpProgress.spec.ts`
  (no references).
- Polish 2: `getState().progress` has `tracked` (`{ id, text } | null`, what the HUD's task
  tracker shows) and `track` (the record's choice: 0 automatic, -1 hidden, or a task id);
  `submit({ kind: 'track', task })` sets it. References `task-tracker` (PC, a clip of the
  top-left corner) and `task-tracker-touch` (640 × 360, the canvas hidden)
  (`e2e/taskTracker.spec.ts`, `e2e/progressTouch.spec.ts`).
- Phase 8 part B1 (the radar): `getState().radar` (Creative too since Fix UI 1) is `{ unlocked,
setting, shown, focus, entries, beyond, scans, draws }`; `entries` are what the circle
  drew last (`kind`, `dx`, `dy`, `dz`, `dist`, `hint`, `screen`: the spot relative to the
  circle's centre in CSS pixels, y down), `scans` and `draws` count since the world was
  loaded. `getState().map` exists only while the Map tab is open: `{ locked, entries (all
kinds, 8 each), legend (texts), draws }`; `ui.tab` may be `map`; `settings.radar`.
  `progress=all` unlocks the radar, `progress=fresh` does not; test mode ignores stored
  settings, so the switch is tested from the menu. The test tool `setBlock` also tells the
  radar. Mining a vein through actions: `e2e/radar.ts` (`mineCell`, `veinAt`); touch
  layouts need the menu flow (`openTouchAdventure`), since test mode keeps 960 × 540.
  References `radar-circle`, `radar-circle-touch` (both at the default size Medium),
  `map-tab` (`e2e/radar.spec.ts`, `e2e/radarTouch.spec.ts`, `e2e/radarMap.spec.ts`); rooms:
  `e2e/mpRadar.spec.ts`. Bench scenario `radar`: `src/bench/CLAUDE.md`.
- Phase 8 part B2b (places): in `gen=3` worlds `entries`, `beyond` and `map.legend` also
  hold the kinds `shaft` and `cave` (2 per kind on the circle, 4 on the map);
  `settings.radarSize` (0–2). `openTouchAdventure(page, settings)` stores settings first
  (its world is the menu's, generator 4 since B3b). Reference `radar-places` (PC circle,
  `gen=3`) in `e2e/radarPlaces.spec.ts`; the room check in `e2e/mpCaves.spec.ts`.

- Phase 8 part B3a1 (chests, no screen yet): `give(20, n)` gives chests; `submit` takes
  `chestMove`, `quickMove`, `takeAll`, `openChest`, `closeChest`; `getChest(x, y, z)` gives
  the 27 slots (`{ item, count } | null`) or null where no chest is (also in a chunk that is
  not loaded); `getState().world.chests` counts chests with at least one item;
  `getState().net.worldHash` covers block states. The F3 row "Chests" ("3 chests · 1.2 kB",
  "· 1 dropped") shows while the world has block states. `e2e/chest.spec.ts` (single
  player, `save=1`), `e2e/mpChest.spec.ts` (a room, a late guest).
- Kit 1c (signs): an accepted `read` of a story sign opens the sign panel, also one
  submitted through `submit`; `ui.screen` is then `sign` and `ui.sign` is `{ x, y, z, title,
lines, page? }` (left out while closed; `page` 1 or 2 only on a slate, Trial 1f: `e2e/trial.spec.ts`, reference `slate-newest.png`). Specs: `e2e/signs.spec.ts` (mouse, touch, controller,
  640 × 360, reference `sign-panel.png`), `e2e/kitAll.spec.ts` (scenario `kit-all`).
- Story 3 A4 (fire road): an accepted `rest` with `bind: true` at a bowl of the open road opens its list; `ui.screen` is then
  `road` and `ui.road` is `{ x, y, z, here, stops, sleep }`. After `travel` wait with `whenIdle`: it also waits for the dark of the
  journey; `getState().journey` is `{ ms, pending }` of the last one, else null. Specs: `e2e/fireRoad.spec.ts` (references
  `fire-road-night`, `-day`, `-pad`, `-touch`), `e2e/mpFireRoad.spec.ts` (scenario `story-travel`).
- Story 2a: `getState().recipes[].unlock` is the world's own (a story's unlock table);
  `e2e/storyProgress.spec.ts` (`kit-progress`' level-1 recipes, scenario `story-midbook`),
  `e2e/emberglass.spec.ts` (scenario `emberglass`: light 14 by `getLight`, recipe 28 at the
  furnace, reference `emberglass-night.png`).
- Guide 1b: `progress.ghosts` (the ghost cells drawn), the tracker's text carries the count and direction; lab `?lab=guide-sites`.
- Guide 1a: `ui.screen` may be `guide` (the chapter panel or the ending; `ui.guide` is `{ title,
text, tasks }`) and `trash` (the bin's question; `ui.trash` is `{ slot, item, count, amount?, text }`, `amount` only for a chosen part);
  `showGuidePanel(content)` shows the panel with any content (layout tests). Scenario
  `guide-quest` (`kit-guide`: one plank ends chapter one). Specs: `e2e/guidePanel.spec.ts`
  (panel, notices, calm, new world, 640 × 360 reference `guide-panel-touch.png`),
  `e2e/questBook.spec.ts` (details, hints, ending, the Adventure unchanged), `e2e/trash.spec.ts`,
  `e2e/mpStory.spec.ts` (a guest's hint, the panel on a guest).
- Phase 8 part B3a2 (the chest screen): an accepted `openChest` opens the screen, also one
  submitted through `submit`; `ui.screen` is then `chest` and `ui.chest` is `{ x, y, z,
viewers }` (the names of the "Also open" line; left out while closed, like `focus`).
  Specs: `e2e/chestScreen.spec.ts` (mouse, Creative, the play-through of task 21),
  `e2e/chestTouch.spec.ts` (touch, layouts at 640 × 360, 915 × 412, 1280 × 800),
  `e2e/chestPad.spec.ts` (controller), `e2e/mpChestScreen.spec.ts` (a room), with the set-up
  helpers in `e2e/chests.ts`. References `chest-screen`, `chest-screen-touch`,
  `pad-chest-screen` and `chest-block` (in `e2e/chest.spec.ts`).
- Language 1a (splitting stacks): `ui.screen` may be `split`; `ui.split` is `{ item, count,
amount }` while the picker is open. Scenario `split`; specs `e2e/split.spec.ts` (mouse,
  controller), `e2e/splitTouch.spec.ts` (touch, 640 × 360 with German words), `e2e/mpSplit.spec.ts`
  (a room), helpers `e2e/splitHelpers.ts`; references `split-picker-touch`, `split-chest-touch`,
  `split-inventory-touch`.
- Phase 8 part B3b (loot): `lootSites()` gives a generator 4 world's spawn shaft chest
  (`spawn: { chest, stand }`, `stand` a free chamber cell diagonal to it) and the nearest
  grid shaft's chest within 256 (`grid`), or null for older generators; `getChest` reads
  an untouched loot chest's derived contents. `getState().world.chests` and the F3 row
  "Chests" count stored states only: an untouched loot chest is not counted.
  `terrainChecksum(cx, cz)` hashes the 3 × 3 chunks around chunk (cx, cz) (the V4
  checksums around the spawn chest). The Map tab and circle of generator 4 hold the kind
  `chest`. `faceCell` and `spawnLoot` (`e2e/chests.ts`) stand at a cell aiming at another.
  Specs: `e2e/loot.spec.ts` (references `loot-chest`), `e2e/chestHint.spec.ts` (mouse,
  touch, pad; `chest-hint`), `e2e/mpLoot.spec.ts` (a room, a late guest, the guest's
  radar); `e2e/radarPlaces.spec.ts` shows the menu world, now generator 4 (`map-tab-loot`).

- Phase 9 part A1 (creatures, `animals=on`): `creatures()` → `{ id, species, camp, x, y, z,
state }[]` (state `idle`, `wander`, `flee`, `return`); `camps(radius?)` → `{ id, species,
x, z, ring, awake, count }[]` (the camps the sim knows, the spawn camp is id 0);
  `spawnCamp(species, x, z, count)` (a test camp, id ≥ 2³⁰, null without a sim);
  `removeCreature(id)` (despawn with its respawn timer: Tufthop 120 s, Bramblebuck 180 s of
  simulation time); `creatureChecksum()`; `creatureSheet()` (reference `creature-sheet`);
  `benchCreatures()` (the bench, `src/bench/CLAUDE.md`); `step(n)` advances creatures too
  (one tick per 3 steps). The F3 row `[data-debug="creatures"]` shows only while a sim
  exists. Specs: `e2e/animals.spec.ts` (references `creature-sheet`, `animals-meadow`, the
  draw calls). In a room (Phase 9 part A2) the host's room ticks its sim on the wall clock,
  so `step(n)` does not advance them there; a guest's `creatures()` are the host's as last
  received (`camp` is `id / 8`), its `camps()` empty, its F3 row "7 (host)". Specs:
  `e2e/mpAnimals.spec.ts`, the room check in `e2e/mpRooms.spec.ts`.

- Phase 9 part B1 (health, `health=on`): the switch `health=on|off` is on without `test=1`,
  off on every `test=1` page (older specs and references stay unchanged); off means no
  measurements, no `hurt` from the screen, no regeneration step, no hearts and the silent
  void; records still carry `health`. `getState().health` (1 to full, the true record also
  during the overlay; null in Creative), `breath` (0–1), `dead` (the death overlay shows);
  `setHealth(n)` (through `replaceRecord`), `setBreath(f)` (the screen's breath),
  `hurt(cause, blocks?)` (submits `hurt` like the screen; returns the answer); `step(n)`
  advances falls, breath, regeneration and the overlay. The hearts are `.health-hearts`
  (`data-health`, 0 during the overlay), the bar `.health-breath`, the flash `.hurt-flash`
  (wall-clock 300 ms), the overlay `.death-overlay`; the F3 row `[data-debug="health"]`.
  With frames suspended (`suspendFrames`) `setHealth` and `setBreath` still update the
  hearts. Specs: `e2e/health.spec.ts`, `e2e/healthHud.spec.ts` (references `hud-health`,
  `hud-health-phone`, `death-overlay`, the layout at three sizes), rooms (9B2, host and
  guest with `health: 'on'`) in `e2e/mpHealth.spec.ts`; there regeneration runs on the
  host's wall clock, not on `step`.

- Phase 9 part C1 (hunting, `animals=on`, `health=on`): `creatures()` rows carry `health`
  (on a guest the health its rows or its own hit told, else the maximum (Polish 3); dying creatures keep their row until removed, state `dying`);
  `aimAt(id)` turns the view to the creature's drawn centre (false if not drawn);
  `target()` → `{ kind: 'block' | 'creature' | null, id? }` (the crosshair, as
  `updateTarget` chose); `hit()` presses the break input once (a creature target gets
  `hit`; returns its answer, else null); `eat()` holds the place input for `EAT_MS` plus a
  step and returns the `eat` answer or null. The ring is `.crosshair.on-creature`, the eat
  bar `.eat-bar` / `.eat-fill`. Specs: `e2e/hunting.spec.ts` (references `hunt-target`,
  `hunt-hurt`, `eat-bar`, `item-icons-hunting`; a creature flees after a hit, so tests
  close in again before each hit), the room check in `e2e/mpRooms.spec.ts`.

- Phase 9 part C2 (hunting in rooms): `creatures()` rows carry `drawn` (`{ hurt, fall }` as
  the screen draws the creature now, null if not drawn); a guest's row says state `hurt`
  for the row of a hit. On a guest `hit()` returns null (the host answers later, read
  `getState().net.lastResult`). Specs: `e2e/mpHunting.spec.ts` (a guest's hits, kill and
  drops; the host's hit seen on the guest; tint and fall watched every frame).

- Balance 1a (melee, the arena): `attackCooldown()` → `{ readyInMs, buffered }` (the
  screen's cooldown left in simulation ms, 0 when ready, and whether a press is buffered);
  `hit()` on a weapon that is not ready buffers the press and returns null. `lastFight()`
  → the arena readout's last finished fight `{ ms, lost, of, hits, dodged, died }` or null
  (lab worlds; `src/combat/CLAUDE.md`). The arc is `.attack-arc` (`--fill` 0–100 %), the
  readout line `.dev-fight`. In a room `tickRoom` passes no simulated time, so a guest's
  screen cooldown runs only with `stepRoom`. Specs: `e2e/attackCooldown.spec.ts`
  (reference `attack-arc`), `e2e/arena.spec.ts`.
  Balance 1b (rooms): `e2e/mpEnemies.spec.ts` (a sword hit on a camp of 2, a refused far
  hit via `submit`), `e2e/mpHunting.spec.ts` (a guest's held attack, read per slice from
  `net.lastResult`).

- Polish 3 (combat readout, `docs/combat-readout.md`): `targetFrame()` → `{ id, name,
health, max, tone, defeated } | null` (what the frame shows), `floatNumbers()` → `{ text,
kind }[]` (the live hit numbers, oldest first), `healthChange()` → `{ text, kind } | null`
  (the label above the hearts), `queueNotice(text)` (a progress notice line, layout tests).
  The frame needs `health=on` and lab worlds have it; test mode draws a fixed 960 × 540
  view, so layout and references run the lab without `test=1`, frames suspended, then
  `step` (`e2e/combatReadout.spec.ts`: references `readout-fight`, `readout-phone`; the
  room in `e2e/mpHunting.spec.ts`).

- Lab 1a (the test lab): `getState().lab` is `{ id, name }` in a lab world, else null;
  `labScenarios()` gives `{ id, name, line }[]` in registry order; `ui.screen` may be
  `lab`. Specs: `e2e/lab.spec.ts` (every scenario with and without `test=1`, never stored,
  the pause menu, restart, the scenarios' promises; reference `lab-screen`),
  `e2e/labTouch.spec.ts` (640 × 360, a tapped card, the controller; `lab-screen-touch`).
  The specs import `resolveScenario` to compare with what the page shows.
- Kit 1a (story worlds): `getState().story` is `{ id, name, version }` (the story version the
  world records) in a story world, else null; `getState().flags` the world's flags, sorted
  (empty elsewhere). Specs: `e2e/story.spec.ts` ("New story world", the list line, flags
  kept by the store, versions and Restart, no room panel, the flag tasks on screen, the lab
  scenario `flags`, the dev tools' "Story" section: `.dev-flag[data-flag]` switches and
  `.dev-story-trigger[data-trigger]` lines).
- Lab 1b (the dev tools panel): `devTools(open)` opens or closes it in a lab world
  (elsewhere nothing); `getState().devTools` is `{ open, invulnerable, message }` in a lab
  world (`message`: the panel's line, "Inventory full", "No land ahead", "Jumped: Ravine"),
  else null; `ui.screen` is `devtools` while it is open. The sim lists camps (also a new
  one) only after its next tick: `step(3)` before reading `camps()` or opening the panel
  for a camp jump. Spec: `e2e/devPanel.spec.ts` (every tool, the void, every jump in `caves`
  and `hunting`, touch and controller; references `dev-panel`, `dev-panel-touch`).

- Phase 9 part D1 (enemies): `creatures()` rows carry `tier` (1 or 2) and `target` (the
  chased player's id, 0 alone, or null) and the states `chase`, `windup`, `recover`;
  `strikes()` → `{ creature, damage, tick }[]` (the last 64 slams on this screen's player,
  also those an invulnerable player shrugged off); `spawnCamp(species, x, z, count, tier?)`;
  `benchHostile()`, `benchCreatureDraws()` (the bench's scenario `enemies`). Specs:
  `e2e/enemies.spec.ts` (from `?test=1&lab=snarlstumps`; references `snarl-tiers`,
  `snarl-windup`, `heartwood-items`).

- Phase 9 part D2 (enemies in rooms): `drawn` also carries `windup` and `slam` (0–1, as
  drawn); a guest's rows carry the tier the host sent (`target` stays null there);
  `strikes()` lists only slams decided alone (in a room the host decides, read the hearts).
  Spec: `e2e/mpEnemies.spec.ts` (a hostile test camp next to the guest: the wind-up seen,
  the slam, the death and the host's notice).

- Phase 9 part E1 (guarded shafts): `creatures()` rows gain the states `telegraph`,
  `lunge`, `dazed`, `drawn.telegraph`, `drawn.dash`, `drawn.dazed` (0–1) and `aim` (a
  lunging creature's locked `{ x, z }` while it telegraphs or dashes, else null);
  `strikes()` lists dashes too. `spawnGuardCamp(x, y, z, tier?)` (a guard test camp whose
  chamber is the 7 × 7 × 3 box around column (x, z) from floor y; home (x − 2, z + 2); the
  box must be free and floored, as `chamberEdits` makes it); `benchGuards()` (most guards
  active per scenario of the last run). `hotbarLabel()` and `infoLine()`: the shown item
  texts (`itemLine`; '' while hidden or empty). Radar and map entries carry `guarded: true` for a
  guarded chest. Specs: `e2e/guards.spec.ts` (from `?test=1&lab=cragkeeper`, the player
  placed from the camp planner's `GuardSite`; references `crag-tiers`, `crag-telegraph`,
  `sword-items`, `radar-camp`), `e2e/itemInfo.spec.ts`.

- Phase 9 part E2 (guarded shafts in rooms): a guest's `creatures()` rows carry
  `drawn.telegraph`, `drawn.dash`, `drawn.dazed` as the guest draws them from the early
  rows (`aim` stays null there). Spec: `e2e/mpGuards.spec.ts` (a guard test camp in a pit
  dug by the host next to the guest: telegraph and dash seen, the hearts fall, salve moss
  heals).

- Map 1a (layers, zoom): `getState().radar` adds `zoom` (`{ circle, map }` in blocks),
  `layers` (`{ key, state, on }` per layer), `north` (the circle's "N", relative to its
  centre) and `size`; circle `entries` carry `size` (the drawn radius) and list only drawn
  symbols. `map` adds `symbols` (`{ layer, x, y, r }` in map pixels), `zoom`, `rings` (the
  ring labels) and `toggles`; `settings` adds `mapZoom`, `circleZoom`, `mapSymbolSize` (0–2)
  and `mapLayers`; `devTools.map` the dev overrides. Tools: `setMapZoom(i)`,
  `setCircleZoom(i)`, `setMapSymbolSize(i)`, `setLayer(key, on)` (stored, like the
  controls). Test mode keeps 960 × 540, so the readability sweep (AC4.1) runs `?lab=map`
  without `test=1` and waits on draw counts. Specs: `e2e/mapLayers.spec.ts` (references
  `map-tab-wide`, `map-tab-phone`, `radar-circle-zoom`, `map-legend-toggles`), the Map
  section in `e2e/devPanel.spec.ts`; the bench's radar times: `src/bench/CLAUDE.md`.
- Map 1b (borders, camps, players, targets): entry kinds `animal<id>`, `players`, `spawn`,
  `target` (players carry `colour`, `letter`, `yaw`). `getState().radar` adds `warning` (the
  warning edge's angle or null), `borders` (the k drawn) and `zones`; `map` adds
  `scaleBoxes`, `borders` (`{ k, label, colour, box }`), `arrows` (the rim arrows' layers)
  and `zones` (`{ x, y, r }`). A redraw after a move or zoom steps past a whole scan pause
  (`RADAR_SCAN_STEPS`). Specs: `e2e/mapLayers1b.spec.ts` (reference `map-tab-rings`, the
  map canvas at zoom 192), `e2e/mpRadar.spec.ts` (players).
- Kit 1b (story zones): entry kind `marks`; `getState().map` adds `protected` (the protected
  footprints drawn, `{ x, y, w, h }` in map pixels); `devTools.zoneOutlines` is the number of
  boxes "Zone outlines" draws (0 while off). Story camps carry ids from 2⁴⁵ in `camps()`;
  the sim drops a camp whose condition stopped at its next camp lookup, so step about 30
  before reading. The "Protected area" line is the HUD's notice (`.pickup-notice`), "This
  place is protected" its message (`.hud-message`). Specs: `e2e/zones.spec.ts` (references
  `zone-outlines`, `wardstones-day`, `wardstones-night`), `e2e/storyMap.spec.ts` (reference
  `map-story-layers`).

## Dev tools: the jumps

The dev tools' "Jump" buttons (Lab 1b; moved from `src/scenarios/CLAUDE.md`), each a
teleport, never a fall: "Back to start" (the resolved pose), the four
places (the anchor's cell, settled to the nearest standing cell within
`DEV_SETTLE_RANGE` down, then up; the view's direction kept), the nearest camp of each
species within `DEV_CAMP_NEAR` (256): land `DEV_CAMP_APPROACH` (4) from its centre on the
player's side (else a compass side), facing it; the Snarlstump's: natural camps from the
planner (`src/enemies/CLAUDE.md`). A target the world lacks from here is
disabled with "None nearby"; checked on opening and after each tool. Blocks are read
from the world, or generated terrain where a chunk is not loaded.

## Controller

Controller tests call `installFakePads(page)` (`e2e/gamepad.ts`) before `goto`; it
replaces `navigator.getGamepads` with pads in `window.__fakePads`. `new Pad(page)` has
`connect()` (with a wake-up tap of Select, as a real browser reports a pad only after a
press; `connect({ holding })` connects with buttons down, `wake: false` without the tap),
`disconnect()`, `press`, `release`, `tap`, `trigger(button, value)` and
`stick('left' | 'right', x, y)` (y down). A test that measures how far a stick moved
something uses `stickFor(which, x, y, count)`, which holds it for exactly `count` polls
inside one page call: between two separate calls it stays out as long as the round trips
take. `e2e/gamepadInventory.spec.ts` walks the inventory with `focusOn(page, pad,
selector)`, which taps the D-pad towards an element (rows first) without knowing the
layout. Each call applies the change and reads the poll count in one page call, then waits
until `getState().pad.polls` grew by two; `tap` holds the button for exactly one poll
(held longer, a slow frame could make the D-pad repeat after `PAD_NAV_DELAY_MS`, as it
should). `BUTTON` has the standard indices.

## Multiplayer

- The network test (Phase 6 part A): a screen of its own (`nettest`), opened by "Network
  test" on the settings page; "Back" returns there. Its test id is
  `mc-<build>-t-<4 characters>`; it lists the others from PeerJS discovery every 3 s,
  connects with "Connect", runs 20 pings and 1 MB in 16 kB messages (`NetTestRun`), reads
  the candidate pair from `getStats()` and gives one verdict line.
- Part A: `__mc.netNetwork()` gives a test the page's PeerJS network to drive directly;
  outside a room `getState().net` is `{ role, available, build, test }`, with `test` the
  network test's state while its screen is open.
- Part B: `__mc.net.host({ code?, build? })`, `net.join(code, { name?, checksum?, build?,
dropLinks? })` (`checksum` forces a terrain mismatch, `build` another build, `dropLinks` (test
  mode, Fix Join 1) closes the join's first n channels as they open), `net.rooms()`,
  `net.leave()`, `net.sendRaw(message)`, `net.dropConnection()`, `suspendFrames(on)`;
  `getState().net` has `role`, `status`, `roomCode`, `selfId`, `players` (with
  `renderX/Y/Z/Yaw`, where the figure is drawn), `rttMs`, `lastResult` (the host's last
  answer, also to raw messages), `worldHash`, `lastError`, `joinRetries` (joins the game tried
  again after a closed channel, Fix Join 1), `notices`, `figures`. `setBlock`
  on a host is sent to the guests; on a guest it throws.
- Part D: `net.players` has `look`, `fly`, `busy`, `anim { bodyYaw, headYaw, headPitch,
leftArm, rightArm, leftLeg, rightLeg }` (the angles drawn in the last frame, null if not
  drawn) and `tagDraws`. Tests whose pictures show a figure or a head icon fix the look
  with `look=`: one from the random player key would change the reference.
- A crash without goodbye: `Page.crash` through a CDP session.
- Test 1c: under `?roomclock=step` (test mode's default since 1c2; `roomclock=wall` asks for
  the wall clock) room time is a count of steps: timed breaks, regeneration,
  the time of day, pings and interpolation follow `step(n)` and `net.tick(n)` (time without
  simulating) only, and no heartbeat or join timeout runs. `net.links()` gives
  `[{ peer, sent, received, connections, open }]` (messages sent to and handled from each
  peer under the page's own peer id, wrapped and open connections; test mode only),
  `net.selfId()` the page's peer id, `net.roomTime()` the room clock in ms, `net.clock()`
  `step` or `wall`, `net.flush()` runs
  the room's frame work at the current room time. The spec helpers (`alignRoom`,
  `settleRoom`, `stepRoom`, `tickRoom`, `stepRoomUntil`, `stepPage`, `roomWith`):
  `e2e/CLAUDE.md`, "One room time". The creatures of a room are drawn on the room clock too.
  `joinRoom` joins exactly once (Test 2b); the game itself tries a channel again that closed
  before the welcome (Fix Join 1, about 1 in 1 500 joins on CI): `joinRoom` then adds the
  annotation `join retried by the game`; a join that still fails is a failure; `holdEat(on)` holds the eat button like `eat()` but steps
  nothing, so `eatInRoom` can step the whole room through the 73 steps.

## Performance test

The world menu's "Performance test" button is in the developer block (Settings → "Developer
tools"); `?bench=1` works without it.

`?bench=1` (never with `test=1`, where it is ignored) opens the start page of the
performance test instead of the world menu, `bench=quick` the same with the quick suite
(render distances 2 and 3, a twentieth of the steps; what the browser tests run),
`bench=sample` the result screen with the built-in `SAMPLE_RESULT`. `getState().bench` is
null outside the test, otherwise `{ phase, suite, index, total, scenario, reason,
figures }` (`figures`: most other players' figures drawn at once during the run);
`__mc.benchResult()` returns the record on the result screen or null. The run is driven by
its own buttons (`.bench-start-button`, `.bench-cancel-button`, …). Tests of a run wait on
`getState().bench`, give themselves four minutes and never assert on a measured time or a
light; the rules that throw a run away apply once the progress line shows "scenario 1 of
15" (`untilMeasuring` in `e2e/bench.spec.ts`). To play a suite by hand:
`node scripts/benchRun.mjs [1|quick] [folder]` against the preview server (the full suite
takes about three minutes in a cloud session).

## Regenerating references of the world

Anything that changes light, the mesher or the shader: first copy `e2e/screenshots/` out
of the repository, regenerate with `npx playwright test --update-snapshots=all`, then
`node scripts/compareShots.mjs <old copy> <sheet folder>` writes one sheet per reference
with the old picture left and the new one right, and prints how many pixels changed. Open
every sheet with the Read tool and judge it against the checklist of
`docs/phase-4-plan.md`, section 6.5; the report gets one line per reference. A change the
checklist does not explain is a defect, not a new reference.

For a quick look at any pose: `npm run build`, `npm run preview`, then
`node scripts/shot.mjs "?test=1&seed=1337" out.png`.

## Touch tests (moved from `e2e/CLAUDE.md`)

Touch tests run in contexts with `hasTouch` and `isMobile` (`test.use(TOUCH_DEVICE)` from
`e2e/touch.ts`). `Fingers` sends several fingers through the DevTools protocol
(`touchDown`, `touchMove`, `touchUp` with a finger id) and returns only once the page has
seen the event; Chromium delivers touch moves with its next frame. `Fingers` therefore
hangs on a gesture the browser takes over for scrolling; use `swipe` from `e2e/touch.ts`
for those (`swipe` takes a `rest` callback for a finger that rests before it moves).
Behaviour tests use `openTouchGame` (`test=1&touch=1`, fixed 960 × 540 view); layout tests
run without `test=1` at 640 × 360 and 1280 × 800. A look drag is applied by the next
rendered frame: wait with `whenIdle` before reading the angles. A vertical finger drag
that starts on the inventory overlay is a scroll gesture for the browser and cancels the
touch; tests drag sideways there.

## Recipe-list tests (moved from `e2e/CLAUDE.md`)

Rows are in table order, so a row further down (furnace rows, the torch) must be scrolled
to; `e2e/recipeRows.ts` walks the list through the states that must not move a row. A held
"Craft" crafts first after 30 steps, then every 15.

- Polish 4b: lab scenario `craft-ahead` (chapter one open, a bench, materials; make the wooden pickaxe,
  then finish chapter one) and `e2e/craftAhead.spec.ts`; the quest line and the "Task" tag
  (`e2e/taskTracker.spec.ts`, `.quest-line`, `.recipe-task-tag`); the start sign's hint chain (removed in Guide 1c; `e2e/guideStory2.spec.ts` replaces it). References changed: `inventory`, `item-icons`, `pad-inventory`,
  `pad-recipe-list`, `recipe-list-locked`, `recipe-list-touch`.

## Multiplayer specs and the one room time (Test 1c)

Moved from `e2e/CLAUDE.md`.

### Multiplayer tests

Every build's ids carry its build id, so tests running alongside see each other's
devices: a test that needs a list of only its own devices (the `net-test` reference)
starts a PeerJS server of its own on another port (`ownServer` in `e2e/netTest.spec.ts`)
and closes its pages before stopping it. A test whose page reaches a closed port or a
server without discovery allows exactly the message Chromium itself logs for it
(`allowConsole`). Tests whose pictures show a figure or a head icon fix the look with
`look=`. The `net` test API: `docs/testing.md`, "Multiplayer".

### One room time (Test 1c)

Test mode's room clock is `step` (`roomclock=wall` only where real time or the real
connection is the subject, `docs/test-1c-plan.md` 6.3). `joinRoom` aligns a test-mode guest
with its host's room; then only `stepRoom` / `tickRoom` / `stepRoomUntil` (or `stepPage` in
shared helpers) move room time, every page alike, in slices of 6 steps, each ended by the
barrier `settleRoom` (all sent messages handled; it fails at once on a doubled connection
or a page stepped alone). `untilNet` settles, then only observes. A set pose reaches the
others with a slice (`tickRoom(room, 6)`), a figure is drawn there 12 steps later. A pixel
check follows `untilFrames` or `holdStill`.

### Tests with several game pages

Moved from `e2e/CLAUDE.md`.

Files named `mp<Name>.spec.ts`. They run in the Playwright project `multiplayer` with one
worker, next to the `game` project: with more software-rendered pages at once, WebRTC
connections between them starve on a 4-core machine and take more than 15 s. They use
`test` from `e2e/multiplayer.ts`: `players.open()` makes a player in its own browser
context with the console checks. Playwright starts the local PeerJS server
(`npm run signal`, `127.0.0.1:9000`, discovery on) next to the preview server; pages pass
`netQuery()` (`signal=http://127.0.0.1:9000/&stun=none`). Room tests use `openTestPlayer`
(test mode, seed 1337, noon, frozen, the local server), `hostRoom`, `joinRoom` (waits until
the guest's world is ready), `joinError` and `untilNet`. Room codes in tests must use the
code alphabet (no I, O, 0, 1).
Open heavy pages (`openTestPlayer` generates a world) before a room opens: on a busy CI
runner a load seconds long can starve a guest past the heartbeat, which then rejoins with a
new id (`docs/fix-mp-list-report.md`).
In a test with three or more pages, open those whose picture is never looked at with `unseen: true`
or `skipDrawing` (`unseen.ts`): they rasterize nothing and load up to four times faster.

## One test font and derived counts

`e2e/fixtures.ts` sets DejaVu Sans on every page (`useTestFont`, also for `players.open`); the
`e2e-setup` action fails when `fc-list` lacks it, and `fontProbe.spec.ts` pins one label's width. A
spec never pins a count that a table defines (palette, recipes, controls, tasks, bench rows): it
reads it from `src/` (`src/ui/controlLines.ts` holds the controls tables). A count that protects
stored data stays in the unit tests.
