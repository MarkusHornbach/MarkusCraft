# Story 1b report – the first chapter and the public "Story" entry

Plan: `docs/story-1-plan.md` (part Story 1b: AC2.1–AC2.11, steps 1–8); content:
`docs/story-1-content.md`. Branch `claude/loving-newton-2qjqqf` (the session's branch),
started from `main` after Story 1a. The part above the line "Spoilers below" says nothing
about the chapter's places, people or events.

## Nightly state found at the start

Issue "Nightly status" (#70): gate, nightly e2e and perf green, no failing test; the
quarantine candidates are the old ones the plan classified, nothing new. Latest `perf-run`
issue: #37 (all green).

## What was built

- **The site (step 1):** `scripts/story1Site.ts` searches seeds against the plan's site
  criteria (distances, rises, water edge, woods, the walking tour) and prints the first
  fits; one seed was chosen (`STORY1_SEED`), its numbers are below the spoiler line.
- **The chapter (steps 2–4):** `src/story/story1/` (`templates.ts`: five templates,
  `story1.ts`: the story `story-1`), built from the content file with the kit of Kit 1 and
  Story 1a only; `TERRAIN_CHECKSUMS_KIT` pins it; `checkStory` passes without warning.
- **Kit edges (step 2):** `Story.blurb` and `Story.listed` (`checkStory`: a blurb of 1–80
  printable characters, `STORY_BLURB_MAX`; a listed story needs one); a story's `name` is
  now at most the world name's limit (24). `listedStories()`.
- **The bot (step 5):** `walkInto` enters an area through a short straight dig (at most
  `ENTRY_DIG` 2 breakable cells, none protected) when no walk leads in, before the old
  fallback; `StoryBotRun` reports `lowestHealth`, `died` and the time per task.
  `src/bot/story1.slow.test.ts`: reachability of every place in the state the story has
  there, and the bot's whole playthrough.
- **The public entry (step 6):** the world menu's "Story" button (between "New world" and
  "Delete", or in the form row when no world is stored) opens a view with one card per
  listed story: name, blurb, "Start" (creates and plays the story world), "Back". Mouse,
  touch and controller; `e2e/storyMenu.spec.ts`, reference `story-menu.png`; the world-menu
  references regenerated.
- **Lab and playthrough (step 7):** scenarios `story1-a` … `story1-d` (points of the
  chapter; neutral names and lines); `e2e/story1.spec.ts` plays the chapter from the
  menu's "Start" through a reload to the last task with real actions; the lab's
  every-scenario test is split over `e2e/lab.spec.ts` and `e2e/labOpen.spec.ts`
  (`e2e/labHelpers.ts`, `everyScenarioOpens(part, parts)`), `labOpen.spec.ts` in game shard 0.
- **References and docs (step 8):** `e2e/story1Places.spec.ts` with `story1-a.png` …
  `story1-d.png`; `src/story/CLAUDE.md`, `docs/story-internals.md`, `docs/story-kit.md`
  ("Publishing a story"), `src/scenarios/CLAUDE.md`, the status row.

## Acceptance criteria

| AC     | Where                                                                                | Result |
| ------ | ------------------------------------------------------------------------------------ | ------ |
| AC2.1  | `src/story/story1/story1.test.ts` (check, tool coverage from the data, counts)       | passes |
| AC2.2  | `src/bot/story1.slow.test.ts` (on foot, `FALL_FREE_BLOCKS`, protection respected)    | passes |
| AC2.3  | `terrainChecksum.ts`, `storyGen.slow.test.ts` (light 0 over the box), template trips | passes |
| AC2.4  | `story1.test.ts` (limits, English, banned names built from parts)                    | passes |
| AC2.5  | `story1.slow.test.ts`: completes, no refusal, no death, lowest health 20, light 0    | passes |
| AC2.6  | 214 s of bot time (range 120–600), per task below                                    | passes |
| AC2.7  | `e2e/storyMenu.spec.ts` (mouse, controller, touch 640 × 360), `story-menu.png`       | passes |
| AC2.8  | `e2e/story1.spec.ts` (every notice and task, a reload in the middle, state kept)     | passes |
| AC2.9  | `e2e/lab.spec.ts` / `e2e/labOpen.spec.ts`; `registry.test.ts`                        | passes |
| AC2.10 | `e2e/story1Places.spec.ts`, four references looked at (below)                        | passes |
| AC2.11 | this report's top part, the commits and the pull request                             | holds  |

## Feel values chosen (constants in `src/game/config.ts`)

- `STORY_NOTICE_MS` = 4000: how long a story line stays on the notice line (it was the
  short notice's `NOTICE_MS` (1.5 s) before; a sentence needs longer to read).
- `STORY_BLURB_MAX` = 80: the card's line.

## Decisions and deviations

- **Story name at most 24:** the story's name becomes the world's name, which the world
  form cuts at `WORLD_NAME_MAX` (24); a longer name was stored cut. `STORY_NAME_MAX` is now
  that limit, and the chapter's name was shortened by one word (content file updated,
  marked "Story 1b").
- **One hunt task label shortened** to the adventure's longest label (25): at 960 px the
  tracker's long label ran into the centred notice (seen in the references). The text test
  uses the adventure's longest label as the limit. Content file updated.
- **The bot's entry dig:** the chapter's sealed doorway is entered by the player through a
  two-cell break; the bot's old fallback (the nearest standing cell, digging) chose a cell
  behind an unbreakable wall. The short straight dig keeps the bot on the player's way.
- **Template details:** one seal is 3 × 3 (the content file's sketch left the height open);
  a marker the content file named but no rule used was dropped.
- **The lab split:** at 4 more scenarios the lab spec's every-scenario test passed a
  shard's comfortable length; it now runs in two files, alternating entries.
- **Shards rebalanced** after the first green run of this pull request: game shard 4 (it
  took every new spec, being the last shard) ran 19 minutes, over the 15 of the budget. A
  first `--assign` also moved the multiplayer specs; its run put 26 minutes into one
  multiplayer shard, where a guest's world then missed its 120 s load (`mpMenus` AC7.14).
  The multiplayer lists are back as before (7, 9, 13 minutes); the game lists are
  `timings.mjs --assign` of the second run, whose timings name the split lab files
  (test minutes per game shard 24.8, 24.6, 24.8, 24.8). The nightly-only soak specs, which
  have no gate timings, stay in shard 1. The split lab test calls `test()` in its spec
  files (helpers only in `e2e/labHelpers.ts`): tests declared in a helper were filed under
  the helper's name, which no shard list can name.
- **The yaw check of the lab spec** compares modulo a full turn (a look due north resolves
  to 0 or 2π).
- **Browser playthrough with `health=on`:** test pages have no health by default, and a
  player without health is no creature's target, so a fight's hit was undone by the
  creature giving up (full health back). The spec opens the story world with `health=on`.
- **The `story1-d` scenario** sets the flags up to its point through the flag door; the
  hunt task before it stays open in that lab world (its camp is gone). It starts the place,
  not the book.

## Measured

- Bot time per task (s): 1000: 0.3, 1001: 71.6, 1002: 27.5, 1003: 2.0, 1004: 42.5,
  1005: 41.3, 1006: 28.8. Chapter 1000: 101.4 s, chapter 1001: 112.6 s, total 214.1 s
  (estimated player time 214 / 2.5 ≈ 86 s of pure walking and acting, before reading).
  **Correction (Story 2 planning):** the estimate multiplies, 214 × 2.5 ≈ 535 s (8.9 min);
  the owner's real play took about 300 s, a factor of about 1.4 (`docs/story-2-plan.md`,
  section 2).
- `npm run test:perf -- src/story`: `story.step` 0.0111 ms (limit 0.05);
  `gen.v5-vs-base` 0.310 ms (limit 0.357).

## Browser specs run in this container

`storyMenu` (`--repeat-each 3`), `story1` (`--repeat-each 3`), `story1Places`, `lab`,
`labOpen`, `labTouch`, `devPanel`, `worldMenu`, `gamepadMenus`, `story`, `bench`,
`leaves`, `playerSection`. References regenerated and looked at: `story-menu.png`,
`world-menu.png`, `pad-world-menu.png` (the new button between "New world" and "Delete"),
`story1-a.png` … `story1-d.png`.

## Known issues

- Two story lines that fire in one step show only the last (as in Story 1a); the chapter
  never fires two at once.

## Hard rule 1

All names, texts and templates are original; `story1.test.ts` checks the texts against a
list of protected names. No asset was added; the references are test screenshots.

## Suggestions for later parts

- A second chapter can copy `scripts/story1Site.ts` for its site and
  `src/bot/story1.slow.test.ts` for its proof.
- A lab scenario `book` option for stories (tasks done up to a point) would let a scenario
  like `story1-d` start the book too.

## For the Pi side

Nothing.

---

Spoilers below

---

## The site

`npx vite-node scripts/story1Site.ts --count 300` (balanced terrain, normal trees): first
fits 6, 11, 13, 18, 22 (tour lengths 382, 322, 401, 376, 315 blocks). Seed **22** has the
shortest tour and the highest hill:

```
start column [-2, 51, 1] (spawn feet y 52)
shore  [46, 48, -12] d 49.7 angle -15° water edge
wood   [-36, 53, 0] d 34.0 angle -178° 13 trunks
ridge  [15, 68, 30] d 33.6 angle 60° rise 17
barrow [-46, 63, 34] d 55.0 angle 143° rises 5 to the east
hill   [-10, 75, 69] d 68.5 angle 97° rise 24
```

Placements: the waystation at [-7, 0, -3], the three stones at the shore, wood and ridge,
the barrow rotated 270° (its door faces west), the beacon on the hill, the old oak in the
west wood; all on the surface.

## Content changes

- The chapter's name: "The Beacon of Hollin Vale" → "Beacon of Hollin Vale" (24 limit).
- Task 1004: "Drive the thornbacks off Greyhorn Hill" → "Drive off the thornbacks".
- The barrow's seal: three planks wide and high; the bot breaks two cells of its middle
  column to enter, as a player would.
- The beacon template's `around` marker was not used by any rule and was dropped.
