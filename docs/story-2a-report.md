# Story 2a report – the engine for a two-hour chapter, and its pacing measurement

Part 2a of `docs/story-2-plan.md`. It adds what a long chapter needs: a story's own unlock
table, the base's guard camps in story worlds, a pacing report over the story bot's run,
scenarios that open in the middle of a story's book, and one new block, Emberglass. There is
no chapter content in this part. This report is spoiler-free: `docs/story-2-content.md` was
not read.

## Nightly state found at the start

The "Nightly status" issue (#70) was green: no failing tests. Its quarantine candidates
predate Test 1c2, and none failed again, so nothing was quarantined. The latest `perf-run`
issue is #37 (all green).

## What was built

- **Step 1, docs room (AC1.1):** the guards' rooms section moved to `docs/guards-details.md`.
  Step 8 moved the chest screen section of `src/ui/CLAUDE.md` to `docs/ui-details.md`. A
  pointer is left in each nested file.
- **Step 2, own unlock tables (6.1, AC1.2):**
  - `Story.recipes` takes `{ unlocks, features? }`.
  - `ownUnlocks` puts an unnamed recipe at the top level (7) and an unnamed feature at
    level 1.
  - `checkStory` refuses an unknown recipe or feature, one named twice, a level outside
    1–7, and a task unlock that names no task of the book (`src/story/unlocks.test.ts`).
- **Step 3, the natural world in story worlds (6.2, AC1.3, AC1.4):**
  - Guard camps on a generator-5 world over a generator-4 base with `naturalCamps`
    (`guardBase`). A camp whose shaft footprint meets a placement's box is dropped
    (`src/guards/storyGuards.test.ts`).
  - New `checkStory` refusals: a species-4 story camp, and a species-4 `hunt` or a
    `guardCamp` map target in a story without guard camps.
  - The bot avoids natural hostile camps in story worlds. Outside a task that hunts their
    species, it plans detours around their zones, refuses cells inside them while walking,
    and its hunt and guard fight skip camps whose footprint touches a zone.
    `StoryBotRun.zoneVisits` records any cell it stands in inside a zone.
  - The test story `kit-progress` (seed 1337) has a six-cell `blockAt` build on the new
    `TEST_PAD` template, a story chest, a Cragkeeper hunt with `mapTarget: guardCamp`,
    three chapters and its own unlock table. Its terrain checksum is pinned.
- **Step 4, pacing (6.3, AC1.5):**
  - `Bot.timeline` and `openTasks` record the run, and `story.ts` names each task's kind.
  - New `src/bot/pacing.ts`: `pacingOf`, `pacingChecks` (P1–P8, P10, P12),
    `formatPacing`, and `estimatedPlayerMinutes` (the only implementation of the formula).
  - New script `scripts/storyPacing.ts <id>`.
  - The `PACING_*` and `STORY_HUMAN_FACTOR_*` constants live in `src/game/config.ts`.
- **Step 5, mid-book scenarios (6.4, AC1.6):** a story scenario's `book: { openChapter }`
  uses the story's book (chapters in index order) and the story's tables. The new scenario
  `story-midbook` opens `kit-progress` at chapter 1001 (level 2). `getState().recipes[].unlock`
  now reports the world's own table.
- **Step 6, Emberglass (6.5, AC1.7):**
  - Block 28: a cutout cube of opacity 0 that emits 14 (`EMBERGLASS_LIGHT`), breaks like
    glass (0.4 s, no tool class) and yields itself.
  - Generated tile 32 (a bronze frame with amber panes), and item 28.
  - Recipe 28 at the furnace (4 glass + 1 iron ingot + 2 coal → 4), unlocked at level 7
    in the adventure.
  - A light invariant unit test, the lab scenario `emberglass`, and
    `e2e/emberglass.spec.ts` with the reference `emberglass-night.png`.
- **Step 8:** `docs/story-kit.md` covers 6.1–6.4 and the pacing report;
  `docs/story-internals.md` covers guard camps, avoidance and the timeline. The nested
  files, `docs/testing.md` and the root status row are updated.

## Acceptance criteria

- **AC1.1:**
  - Root `CLAUDE.md` is at 23 310 bytes.
  - Touched nested files: story 6 846, bot 6 587, scenarios 4 825, progress 7 073,
    guards 6 975, world 6 284, items 2 829, ui 6 623.
  - `docs:budget` passes.
- **AC1.2:** unit tests cover the refusals and the defaults. `e2e/storyProgress.spec.ts`
  checks that `kit-progress` starts with recipes 1–4 and the map only.
- **AC1.3:** `storyGuards.test.ts` checks that guard camps are present with natural camps,
  absent with them off or on another base, and absent under a placement. The refusals are
  in `unlocks.test.ts` and `check.test.ts`. `GUARD_CHECKSUMS_1337` and the adventure's camp
  checksums are unchanged.
- **AC1.4:** `story.slow.test.ts` runs `kit-progress`. The bot defeats the Cragkeeper,
  with zero zone visits, no death and lowest health 13. `bot`, `botV3`, `botLoot` and
  every earlier story pass unchanged.
- **AC1.5:** `pacing.test.ts` covers hand-made runs and the formula with Story 1's
  numbers. The script prints the report for `kit-progress` and `story-1`.
- **AC1.6:** `e2e/storyProgress.spec.ts` checks `story-midbook`. `registry.test.ts`
  checks the chapter against the story's book.
- **AC1.7:**
  - Ids are pinned in the blocks, items, recipes and tables tests, and the tile checksum
    is re-pinned. The icon checksum is unchanged: block icons are drawn from tiles.
  - Light 14 and the invariant are covered in `torchLight.test.ts`.
  - The `emberglass` spec covers light 14 through `getLight`, recipe 28 at the furnace, and
    the night reference, which was looked at.
- **AC1.8:** `runStoryBot('kit-progress')` completes, and every earlier story still
  completes. `checkStory` gives no warning for any entry (`check.test.ts`).
- **AC1.9:** `docs/story-kit.md` is updated. `e2e/emberglass.spec.ts` and
  `e2e/storyProgress.spec.ts` passed together with `--repeat-each 3` (9 of 9).

## Decisions and deviations

- **Success events** for the gap measure (P4) are `taskDone`, `chapterDone`, `levelUp`,
  `unlocked`, `firstFind`, `storyChest`, `said` and `xp`. Events of the same bot
  millisecond count as one mark: otherwise a task's XP, its completion and a level-up would
  make many zero gaps and pull the median to 0.
- **Avoidance only in story worlds.** The adventure's own `avoidHostile` rule and its runs
  are unchanged; the new zone avoidance applies only to story worlds with natural camps.
- **The guard fight in a story** skips a guard camp whose footprint touches a natural
  hostile zone and takes the next one. So the bot may fight a different camp than the one
  the map's `guardCamp` target names. On seed 1337 the nearest guard shaft lies by a
  hostile camp, and the first run walked through its zone. The player still sees the
  nearest camp on the map.
- **`TEST_PAD`**, a new neutral test template (a 6 × 3 brick pad with a chest marker and
  markers `w1`–`w6`), gives `kit-progress` its build sockets and its chest without touching
  the templates of earlier test stories.
- **An unnamed recipe locks at level `levels.length`** (7, the top level), as the plan
  states. An unnamed feature opens at level 1.
- **The `Game` state fix:** `getState().recipes[].unlock` used the adventure's table
  (`unlockOf`). It now reads the world's tables, so a story world reports its own unlocks.
- **A compact recipe row:** Emberglass is the first recipe with three ingredients. Its
  boxes overflowed the fixed ingredient column by 14 px, and the rows-never-move specs
  caught it. Rows with three or more ingredients now get the class `many`: 4 px gaps,
  20 px icons, 12 px text, and thin spaces around the slash. Two-ingredient rows are
  pixel-identical, and row height and columns are unchanged.
- **The `emberglass` scenario** stands on the arena's seed 99 (flat), so the night picture
  is the block, not terrain. Chapter 8 is opened for level 7.
- **Scenario book order:** `scenarioBook` walks chapters in their index order (a story's
  ids start at 1000), which is the same as before for the adventure.

## Known issues

- `kit-progress` is a small test story. Its pacing report fails most of P1–P10 by design:
  it is about 6.5–11.5 minutes long, with three chapters. The criteria are for Story 2's
  chapter (2b/2c).
- P9 and P11 need the chapter's data (hubs and secrets) and are not computed in 2a.

## Measured numbers

- `kit-progress` bot run:
  - 277 s of bot time, which gives 6.5 min (× 1.4) to 11.5 min (× 2.5).
  - Level-ups at 46, 48 and 256 s.
  - Largest success gap 207 s.
  - Tour 367 blocks, farthest 336 from the start.
  - Lowest health 13, zone visits 0, light errors 0, about 2 s wall time.
- `story-1` through the formula: 214 s of bot time, which gives 5.0 min (× 1.4) and
  8.9 min (× 2.5). This matches the plan; the division bug cannot pass again.
- Unit tests: 1 740 ordinary, 12 solo and 115 slow. `npm run check` takes about 6 minutes
  here.

## Feel values chosen as constants

- `EMBERGLASS_LIGHT` 14: like the torch.
- Break time 0.4 s: like glass.
- The recipe's yield of 4.
- The compact row's sizes (above).
- The pacing thresholds are the plan's (`PACING_*`); they are not feel values of this part.

## For the Pi side

Nothing.

## Suggestions for the next part

- Run `scripts/storyPacing.ts story-2` after every hub in 2b. The report shows which of
  P4–P8 an interim prefix already meets.
- A chapter that needs a guard fight should place its hubs away from natural hostile camps,
  or check with the bot that some guard camp is reachable without crossing a zone.
- If a later recipe has four ingredients, check the compact row first. Three fit at 196 px
  with counts up to three digits.
