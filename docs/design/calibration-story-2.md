Reviewers must not read this file before they have delivered their findings on Story 2.

# Calibration: the known weaknesses of Story 2

Used to test the reviewers of `docs/design/review-sheet.md`: they review Story 2 as if it were a new
storybook, and their findings are compared with this list. **Owner** = said by the owner. **Analysis** =
found in the repository; the evidence is named. "Role" is the one who should find it: P player, Z puzzle
solver, B balance, F feasibility.

Checked in December 2026 on Story 2 as listed (book version 2), with
`npx vite-node scripts/storyPacing.ts story-2` and `src/story/story2/`.

## Owner statements

| #   | Statement                                                                                                                                                     | Role |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| O1  | Level design, motivation and game feel are very poor                                                                                                          | P    |
| O2  | It is clearly shorter than planned                                                                                                                            | B    |
| O3  | The goals for concept and level design are not met                                                                                                            | P    |
| O4  | Simply adding chapters is no solution                                                                                                                         | P    |
| O5  | Played to the end without feeling guided; several tasks did not say where, what or how (`docs/guide-1-plan.md`, section 1; the texts were changed afterwards) | P    |

## Analysis: motivation and level design

| #   | Weakness                                                                                                                                                                                                                     | Evidence                               | Role | Severity |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ---- | -------- |
| A1  | **The book is a list of orders.** 16 of 36 tasks are "mine, craft or store", 10 of them with a count from 6 to 48; 10 more place a named block in named cells. That leaves 6 hunts and 4 of reading, finding or walking home | `src/story/story2/story2.ts`, the book | P    | Blocker  |
| A2  | Many tasks have no "what for". "Store 16 stone" was added to stretch the first chapter; nothing uses the store. "Store 6 cooked meat", "Crown the hold" and "Wall in the hold" change nothing in play                        | task 1035; `docs/story-2b-report.md`   | P    | Major    |
| A3  | Three Lights, one pattern: walk to the flag, build or clear, put the fuel in the cup. Only the fuel and the distance grow                                                                                                    | tasks 1006–1010, 1019–1021, 1032–1033  | P    | Major    |
| A4  | Nothing is discovered. Each task gives direction, distance and a mark; the radar is there from level 1. The player follows arrows                                                                                            | `guide.ts`, story marks, `features`    | P    | Major    |
| A5  | Places are far apart (up to 512 blocks) with little on the way: a tour of about 3 170 blocks, 12 minutes of plain walking                                                                                                    | pacing report                          | P    | Major    |
| A6  | The tale stays thin: letters from a council, nobody met, no turn. What is lit shines, but nothing else in the world changes                                                                                                  | signs, chapter texts                   | P    | Major    |
| A7  | The bridge is no obstacle: the cleft has a stair, a fall into it is survivable, and any block bridges it                                                                                                                     | `docs/story-2c-report.md`              | P, F | Major    |

## Analysis: puzzles

| #   | Weakness                                                                                           | Evidence                                             | Role | Severity |
| --- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ---- | -------- |
| A8  | **There is no puzzle.** Every "socket" is explained by its task: which block, which cell, how many | descriptions and hints in `guide.ts`                 | Z    | Blocker  |
| A9  | Ghost blocks show each missing cell; a count tells how many are left                               | `docs/story-kit.md`, "Guiding the map and the sites" | Z    | Major    |
| A10 | The secrets are the only thing to find, and a sign names the place of several of them              | the ledger: "the roots of a lone tree"               | Z    | Minor    |

## Analysis: balance

| #   | Weakness                                                                                                                                                                                                              | Evidence                                             | Role | Severity |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ---- | -------- |
| A11 | **Fights are no obstacle.** The test player never falls below 18 of 20. It plays well and waits for healing, so a person loses more; but four fight tasks in an hour, all with the right gear at hand, decide nothing | pacing report, P10                                   | B    | Major    |
| A12 | Food is hardly needed: health returns by itself in under a minute; cooked meat is asked for only by a storing task                                                                                                    | catalogue, section 9; task 1028                      | B    | Major    |
| A13 | Death costs only the way back                                                                                                                                                                                         | catalogue, section 9                                 | B    | Major    |
| A14 | **The top level comes at 63 %** of the time (wanted: 70 % or later). After it the player does not grow for more than a third of the story                                                                             | pacing report, P2                                    | B    | Major    |
| A15 | Amounts were raised to gain length: logs 24 to 32, stone 32 to 48, coal 12 to 16, iron ore 16 to 20                                                                                                                   | `docs/story-2-content.md`; `docs/story-2b-report.md` | B    | Major    |
| A16 | Chests mostly hold what the player has or can make: torches, glass, coal, food, ingots. Few change what the player can do                                                                                             | the nine chests in `story2.ts`                       | B, P | Major    |
| A17 | It is short against its own promise: about 61 minutes at the lower estimate; the plan wanted 90 to 190                                                                                                                | pacing report, P1                                    | B    | Minor    |

## Analysis: texts and feasibility

| #   | Weakness                                                                                                                               | Evidence                      | Role | Severity |
| --- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | ---- | -------- |
| A18 | **Texts promise what the game does not do.** "Stone tools last longer and reach farther": tools do not wear out and all reach the same | `guide.ts`, hint of task 1005 | F    | Major    |
| A19 | "Bramblebucks … fight back": they only flee                                                                                            | `guide.ts`, hint of task 1023 | F, B | Major    |
| A20 | The story uses no co-op idea; a second player only makes it faster                                                                     | `docs/story-2-content.md`     | F    | Minor    |

## Added after the first calibration (December 2026)

| #   | Weakness                                                                                                                                       | Evidence                                     | Role | Severity |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | ---- | -------- |
| A21 | The last hint for the iron sword is false: "the heart-tree's hollow keeps some" heartwood, but its chest holds only salve moss and cooked meat | `guide.ts`, task 1027; chest `s7`            | P, B | Major    |
| A22 | The ridge pack already drops the heartwood for the sword (3, needed 2), yet the texts send the player to the Thorn Grove for it                | catalogue, section 7; tasks 1020, 1026, 1027 | B    | Major    |

## Why the numbers did not warn

The pacing report ticks variety, hubs, building and combat. It counts **kinds** of tasks, not reasons. Seven
kinds in a row can all be orders. The failed criteria (length, top level, gaps, distance) were answered
with larger amounts and one more task, which made the story longer and duller.

## What is not weak

A reviewer who finds only bad things is no better than one who approves everything. Good in Story 2: the
hold as a home that is repaired step by step; buildings with a clear outline; the rising fuel (log, torch,
emberglass) as an idea; a clear end; several open tasks at a time; it is never stuck and works in a room.

## How to score

- A role passes if its verdict on Story 2 is _revise_ and it finds at least half of the items marked with its
  letter, in its own words, including all bold ones of its field.
- O1 to O4 count as found if the player's curve and the weakest spots say the same.
- Findings that are not in this list are checked in the repository: true ones are added here.
