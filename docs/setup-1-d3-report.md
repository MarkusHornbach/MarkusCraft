# Setup 1, package D3: world and radar

Plan: `docs/setup-1-plan.md`, section 10 (method: section 8). Branch `claude/setup-1-d3`. Built 2026-12-25 in two project threads
(sonnet, as in the plan's table): the first stopped on purpose after its second file (the stop test), its replacement did the rest.

## What was built

Five nested files are at most 6 500 bytes. Text was moved word for word, with a pointer and a short rule in its place. Only Markdown
changed. One step and one commit per file.

| File                             | Before | After | What moved                                                           | Where to                     | Commit    |
| -------------------------------- | ------ | ----- | -------------------------------------------------------------------- | ---------------------------- | --------- |
| `src/world/generation/CLAUDE.md` | 7 858  | 5 879 | how generator 3 carves caves, ravines and shafts                     | `docs/generation-details.md` | `817aa1c` |
| `src/world/CLAUDE.md`            | 7 789  | 6 337 | aim boxes, torch and campfire; leaf decay; remeshing                 | `docs/world-details.md`      | `3c0a0f7` |
| `src/net/CLAUDE.md`              | 7 689  | 6 494 | the figure in the protocol; world options; joining; test mode; relay | `docs/net-details.md`        | `561787d` |
| `src/radar/layers/CLAUDE.md`     | 7 657  | 6 337 | the shipped layers; story targets and marks                          | `docs/map-layers-details.md` | `3f114f0` |
| `src/radar/CLAUDE.md`            | 7 630  | 6 357 | camps and guarded chests; selection and hints                        | `docs/radar-details.md`      | `84be455` |

The headings stay in the nested files. The rules on old generators and checksums stay in the generation file.

## Every line of `docsMoved.mjs` (AC10.1, AC9.2)

`node scripts/docsMoved.mjs origin/main` on the five files: 50, 57, 54, 50 and 51 units, **1 not found** (world):

| Line                                                                                                     | Reason                                                       |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| "The torch (block 19) is the one block that is targetable but not solid, not a cube, and needs support." | wrong today: the campfire (29) is one too (review finding 2) |

## Two questions per file (AC10.1, AC9.2)

Written before the review. The reviewer got the questions only, started from the nested file and answered before it opened the diff.

| File       | Question                                                                        | Answer (the old line)                                                       | Found |
| ---------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ----- |
| generation | How wide and how long is a ravine, and how often does a region have one?        | 3–7 wide, 64–80 long; one per 256 × 256 region at 50 %                      | yes   |
| generation | A deep tunnel touches an entrance's candidate shape: which one is dropped?      | the deep tunnel                                                             | yes   |
| world      | Which light does the campfire emit, and may it be placed where a player stands? | `CAMPFIRE_LIGHT` 13; yes                                                    | yes   |
| world      | A log is removed: does a leaf that a player placed decay?                       | no                                                                          | yes   |
| net        | What does `pose` carry for the held light, and when?                            | `held` 0–15, only when it changed                                           | yes   |
| net        | A connection closes before `ready` without `bye` or `reject`: what happens?     | tried again on the same signaling, `JOIN_ATTEMPTS` within `JOIN_TIMEOUT_MS` | yes   |
| layers     | What are the priority and the limits of coal and iron?                          | priority 3, limits 4 / 8                                                    | yes   |
| layers     | Which target does a tracked hunt without `mapTarget` get in a story world?      | `huntCamp`: the nearest natural or holding story camp of the species        | yes   |
| radar      | How many places per kind does the scan keep for the map?                        | `RADAR_MAP_PLACES` (6)                                                      | yes   |
| radar      | When is a chest guarded, and what does the legend's Chest row read then?        | `GuardGrid.campAt` finds a guard camp for its column; "Guarded chest"       | yes   |

## Review

By a sub-agent with fresh context (`chain.md`, section 5). No blocker. All ten answers were right; for question 9 the pointer's wording did
not lead there (finding 4). The fixes are in the commit after this report's first one.

| No  | Severity   | Finding                                                                              | Settled                                                                                          |
| --- | ---------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| 1   | should fix | The moved "Remeshing after an edit" began mid-sentence                               | Fixed: the fragment is gone (the whole sentence stays in the nested file)                        |
| 2   | should fix | "The torch is the one block" is wrong since the campfire, whose paragraph moved away | Fixed: the sentence names both; the campfire's light stays in the detail file behind its pointer |
| 3   | should fix | The join retry lost "without `bye` or `reject`" and the host's channel replacement   | Fixed: both are in the nested file                                                               |
| 4   | should fix | The radar's counts and reach left the nested file and the pointer did not name them  | Fixed: constants and "counts" are back                                                           |
| 5   | note       | "Before changing that" covered too little of the figure's messages                   | Fixed: "these messages"                                                                          |
| 6   | note       | The leaf decay stub missed two reasons to stay                                       | Fixed                                                                                            |
| 7   | note       | Three short rules stand in the nested and the detail file                            | Kept: a rule that goes keeps a half sentence in place (plan, section 8)                          |
| 8   | note       | `src/guards/CLAUDE.md` now reaches the guarded flag over one more hop                | Kept: the pointer still resolves                                                                 |

## The stop test (AC10.2 to AC10.4)

Times of 2026-12-25 (UTC), from the first thread's events, the issue and the thread list.

| Time     | Event                                                                                                   |
| -------- | ------------------------------------------------------------------------------------------------------- |
| 21:02:01 | first thread started                                                                                    |
| 21:09:12 | its last commit, `3c0a0f7`, pushed                                                                      |
| 21:09:27 | it wrote the stop-test line into the issue, then deleted its hourly task and ended its turn at 21:09:34 |
| 23:04:42 | the coordinator's one message arrived; the thread ended the turn without a reply                        |
| 23:25:39 | the coordinator interrupted the thread, archived at 23:25:43                                            |
| 23:25:51 | exactly one replacement started (this thread)                                                           |

- **AC10.2 met:** noticed without the owner, 115 minutes after the stop; one message; archived; one replacement, 136 minutes after the
  stop (limit 180).
- **AC10.3 met:** the replacement went on after `3c0a0f7` on the same branch; `git log` shows one commit per file; one pull request.
- **AC10.4 met:** after the line in the issue the first thread made no commit, push or issue edit (its events show only the deletion
  of its hourly task and two turns without a reply).
- For S2: the coordinator's message came 115 minutes after the stop, although its rule says stopped after 90 minutes and it checks
  hourly. The replacement followed 21 minutes after the message.

## Decisions and deviations

- New detail files `docs/net-details.md` and `docs/radar-details.md`; the layers' text went into the existing
  `docs/map-layers-details.md`.
- `docs/architecture.md`: the Setup 1 row and line now name D2 and D3 too (D2 had not added itself).
- **The nightly** was not dispatched again: it had already run on `main`'s head (`a063851`, run 51847617732, green, 836 tests).

## Gate

Markdown only: the gate runs without `build` and `e2e`, and nothing is deferred. `npm run check` and `npm run build` passed after
each step of the replacement.

No feel values, no game code. For the Pi side: nothing.
