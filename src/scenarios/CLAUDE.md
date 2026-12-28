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
  (`loadScenario`, `startScenario`, the pause menu), `e2e/lab.spec.ts`
  (one generated test per scenario and mode opens it; helpers in `e2e/labHelpers.ts`),
  `e2e/labTouch.spec.ts`.

## A scenario

Plain data: `id` (kebab-case, ≤ 24, stable: URLs and device tests name it, never
reused), `name` (≤ 24), `line` ("what to try", ≤ 70), `seed`, `gen` (2–4) and `options`
(default Balanced, Few), `anchor`, `stand` (the feet cell relative to the anchor),
`onSurface` (stand on the surface at the anchor + stand's x, z; stand's y is added),
`look` (a cell relative to the anchor, or `'chest'`), `blocks` (`{ at, block }` or boxes
`{ from, to, block }`, in order, later over earlier), `book` (`{ openChapter }`),
`inventory` (bar first), `health` (1 to full), `camps` (`{ species, at, count }`, `at`
relative to the stand cell), `time` (0 sunrise, 0.25 noon, default noon). Every lab world
is Adventure. **`story`** (Kit 1a): a generator 5 world of that story (its seed, base and
start time; `seed`, `gen`, `options`, `book` absent; anchor `spawn` or `{ marker }`):
`flags`, 1b `zones`, `templates`, `story-camps`, 1c `signs`, `kit-all`; Story 1a: `socket`, `story-chest`, `story-fight` (`kit-extras`); Story 1b: `story1-a` … `story1-d`
(points of the first chapter, names and lines spoiler-free); Story 2b/2c: `story2-a` … `story2-f`
(points of the second story, with its book; spoiler-free), Guide 1c `story2-windows` and `story2-end` (`book.leaveLast`: every task but the last done); **`flags`**:
set through the flag door (`labSetFlags`) after the camps, so a scenario starts at a point of
the story (each must be settable: `scenarioFlagErrors`); dev tools "Story" (`src/story/CLAUDE.md`). Trial 1: `plates` (`kit-plates`), `trial-yard`, `closed-ground` (`story-3-trial`), `fed-fire`, `story-death`, `food-limit` (`kit-body`), `murklings`, `murkling-window` (`kit-dark`), `trial-walk`, `trial-undercroft`, `trial-under-night`, `trial`, `slate-pages` (`story-3-trial`). Story 3 H1: `keepsake` (`kit-room`), H7: `story-3` (the full story from the start), H8: `story-3-oak`, H9: `story-3-pit`, `story-3-house`, H10: `story-3-levers`, `story-3-stones`, `story-3-key`, H11: `story-3-night`; second half: `story-3-full`, B1: `story-3-delve`, B2: `story-3-gallery`, `story-3-ore`, B3: `story-3-stores`, B4: `story-3-court`, `story-3-fire-room`, B5a: `story-3-hall`, `story-3-rest`, B5b: `story-3-dusk`, `story-3-bar`, B6a: `story-3-levers-end`, `story-3-open`, B6b: `story-3-sealed`. **`asNew`** (Trial 1f): the story as its menu entry starts it (record, look, first page); `look`, `book`, `inventory`, `health` absent.

Camp 1a: `leaf-decay` (a tree three blocks ahead, a touching canopy behind it and a placed
hedge; sites from `scripts/campSites.ts`) and `campfire` (night 0.7 on the arena floor).

Language 1a: `split`, and **`chests`** (`{ at, stacks }`: what a chest placed by `blocks` holds;
`ResolvedScenario.states`).

**Anchors** (computed by the world code, frozen like the generators):
`spawn` (the spawn's feet cell), `lootChest` (`lootSites().spawn.stand`, generator 4),
`caveMouth` (`caveSites().entrance.mouth`: a cell above the carved floor, so scenarios
there use `onSurface`), `ravine` (`.ravine.floor`), `shaftChamber` (`.shaft.chamber`);
3 and later; `guardedChamber` (generator 4: the stair 6 above the floor of the guard camp
nearest the spawn, `src/guards/CLAUDE.md`); `mapView` (4: `src/radar/layers/CLAUDE.md`).
An anchor its generator lacks makes `resolveScenario` throw (the test runs every entry). **The book:** `openChapter: n` marks the tasks of chapters 1 to n − 1 done
(table order, no counts) and gives their XP sum; finds and crafts stay empty. A story
scenario's book (Story 2a) is the story's: its chapters in index order, its tables
(`storyTables`); the chapter must be in that book (`story-midbook`).

`resolveScenario` gives the world load: seed, generator, time, pose (feet cell centre,
yaw and pitch from the eye at 1.62 to the look cell's centre), the record (slots, XP,
health), the book, the placed blocks as an edit map (the path of a loaded save, so light
is the normal code's) and the camps in world columns. Deterministic; never mutates the
registry. `pipeline.test.ts` lists `book.ts`, `resolve.ts` and `registry.ts` for the
starting record's XP and health.

## Lab worlds (in the shell)

Moved to `docs/lab-details.md`, "Lab worlds (in the shell)".

## The rule for later parts (from Lab 1a on)

A part that adds a game element (a block, item, recipe, creature, task or mechanic)
delivers at least one lab scenario that starts at it, as an acceptance criterion. A
device test names the scenario that starts it. The part's own specs may start from
`?test=1&lab=<id>`.

**How to add a scenario:** one entry in `SCENARIOS` (a new id, never a reused one). No UI
code: the lab screen and `labScenarios()` come from the registry. `registry.test.ts`
checks it at once (limits, anchor, standing cell, camps on land within 32, blocks within
16 of the anchor), `e2e/lab.spec.ts` (generated, one test per scenario) opens it
with and without `test=1`.
Choose offsets with a `vite-node` script (`ScenarioBlocks`), never by hand. Add a
behaviour spec of its own where the scenario promises something ("a 12-block drop costs 8"). With about 40
more scenarios, split the opening test once more (`everyScenarioOpens(part, parts)`).

Camp 1b: `campfire-rest`, `campfire-respawn`, Story 3 H3, H4: `home-roof`, `home-night`, `home-midnight`; the `respawn` offset: `docs/camp-details.md`.

## Dev tools (Lab 1b)

Moved to `docs/lab-details.md`, "Dev tools (Lab 1b)".
