# Setup 1, package D4: story and screens

Plan: `docs/setup-1-plan.md`, section 11 (method: section 8). Branch `claude/setup-1-d4`. Built 2026-12-25 in one project thread
(sonnet, as in the plan's table).

## What was built

Four nested files are at most 6 500 bytes, so no `CLAUDE.md` is above its target and `docs:budget` prints no warning. Text was
moved word for word, with a pointer and a short rule in its place. Only Markdown changed. One commit per file, then the review's fixes.

| File                     | Before | After | What moved                                 | Where to                   | Commit    |
| ------------------------ | ------ | ----- | ------------------------------------------ | -------------------------- | --------- |
| `e2e/CLAUDE.md`          | 7 980  | 6 311 | tests with several game pages; gate rules  | `docs/testing.md`          | `c63ec6f` |
| `src/story/CLAUDE.md`    | 7 927  | 6 479 | triggers, the story step, the story's book | `docs/story-internals.md`  | `3460437` |
| `src/progress/CLAUDE.md` | 7 618  | 6 305 | guidance texts, the static check           | `docs/progress-details.md` | `ad19bf8` |
| `src/ui/CLAUDE.md`       | 7 220  | 5 946 | the task book on screen                    | `docs/ui-details.md`       | `61242a5` |

## Every line of `docsMoved.mjs` (AC11.1)

`node scripts/docsMoved.mjs origin/main` on the four files: all units of the story, progress and UI files are found. Five units of
`e2e/CLAUDE.md` are not found:

| Line (start)                                            | Reason                                                                                                  |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| "Headless runs (moved from the root `CLAUDE.md`) …"     | said twice in the same file: the first rule (game state, fixtures) and the visual-feature rule keep it  |
| "**Before a push** to a branch with an open …"          | said twice: root hard rule 4 and `docs/test-tiers.md`, "The gate"; the file points there                |
| "A new or changed test needs no local repeat …"         | said twice: `docs/test-tiers.md`, "The gate", "What may enter the gate", point 4                        |
| "**A new test file's timing** counts 60 s …"            | said twice: `docs/test-tiers.md`, "The gate" ("Timings" and the area map)                               |
| "**A test sets its own timeout only with a comment** …" | said twice: `docs/test-tiers.md`, "Time limits: a net for hangs"; the nested file keeps a half sentence |

The other gate rules that `e2e/CLAUDE.md` and `docs/test-tiers.md` both say (no wall-clock assertion, the 10 s floor,
`--grep-invert`, the `tests/areas.json` line) stay in both on purpose: a session must know them before it writes a spec.

## Two questions per file (AC11.1)

Written before the review. The reviewer got the questions only, started from the nested file and answered before it opened the diff.

| File     | Question                                                         | Answer (the old line)                                     | Found |
| -------- | ---------------------------------------------------------------- | --------------------------------------------------------- | ----- |
| e2e      | Which characters must room codes in tests avoid?                 | I, O, 0 and 1                                             | yes   |
| e2e      | What must a test do about pages before a room opens?             | open the heavy pages first                                | yes   |
| story    | When does a trigger fire, and how many can a story have?         | on the edge false to true; `STORY_TRIGGERS_MAX` (256)     | yes   |
| story    | Which files may call `stepStory`, `applyFlags`, `.changeFlags(`? | the first two `storyRunner.ts`, the third `lab.ts`        | yes   |
| progress | Are the guidance texts saved?                                    | never                                                     | yes   |
| progress | What must no unlock need, because of where coal and iron are?    | the thing it unlocks                                      | yes   |
| ui       | What may change on a task row, and does the notice take focus?   | counts and mark; element, height and order stay; no focus | yes   |
| ui       | How long does one progress notice line show?                     | `PROGRESS_NOTICE_MS` (3 000) of simulation time           | yes   |

## Review

By a sub-agent with fresh context (`chain.md`, section 5). No blocker. All eight answers were right.

| No  | Severity   | Finding                                                                      | Settled                                                                                |
| --- | ---------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 1   | should fix | The UI summary put the locked recipe rows on the Tasks tab                   | Fixed: the "Crafting" tab and `RecipeList.ts` are named                                |
| 2   | should fix | The timeout comment rule left `e2e/CLAUDE.md` without a half sentence        | Fixed                                                                                  |
| 3   | note       | Some constants' places left the nested files                                 | Fixed: `GUIDE_*`, `DARK_BLOCKS`, `STORY_TRIGGER_PASSES`, `PROGRESS_NOTICE_MS` are back |
| 4   | note       | This report was missing                                                      | Written (it came after the review)                                                     |
| 5   | note       | Some gate rules still stand in both `e2e/CLAUDE.md` and `docs/test-tiers.md` | Kept, and named above                                                                  |

## Decisions and deviations

- The "Headless runs" bullet was dropped, not moved: the same file said it twice.
- `docs/architecture.md`: the Setup 1 row and line now name D4.
- The nightly was dispatched on `main` at the start (head `aac6c95`, run 51866668675). Its result is checked before the merge.

## Gate

Markdown only: the gate runs without `build` and `e2e`, and nothing is deferred. `npm run affected -- --list` selects nothing.
`npm run check` and `npm run build` passed.

No feel values, no game code. For the Pi side: nothing.
