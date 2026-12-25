# Setup 1, package D1: the root

Plan: `docs/setup-1-plan.md`, section 8. Branch `claude/setup-1-d1`. Built 2026-12-25 in a project thread (opus), started by the
coordinator with the owner's start message: the first package of the pilot chain. Model as in the plan's table.

## What was built

`CLAUDE.md` went from 24 987 to 19 940 bytes. Only Markdown changed.

| Step | What moved                                                                                                      | Where to                                                               | Root after it |
| ---- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------- |
| 1    | the status table; the paragraph "Open" (one line per topic stays)                                               | `docs/architecture.md`, "Status of the latest parts" and "Open topics" | 22 955        |
| 2    | the shell files that follow the pure rule; what the nested files say about actions, generators, saves and light | `docs/architecture.md`, "Pure files in the shell"; pointers            | 21 859        |
| 3    | the owner's decisions on multiplayer and the Pi; the index and the Definition of Done are shorter               | `docs/architecture.md`, "Multiplayer and the Pi"                       | 20 305        |
| 4    | the ids of items and blocks; "Docs hygiene" with the working targets                                            | `src/items/CLAUDE.md`                                                  | 19 940        |

**Said twice before, now in one place** (the other points there):

| Rule                                                 | Keeps it                       | Points there                     |
| ---------------------------------------------------- | ------------------------------ | -------------------------------- |
| the list of the pure directories                     | "Project structure"            | "Architecture invariants"        |
| what runs locally, and when                          | hard rule 4                    | "CI"                             |
| what `pipeline.test.ts` guards, the way of an action | `src/actions/CLAUDE.md`        | "Architecture invariants"        |
| the light invariant in full                          | `src/world/CLAUDE.md`, "Light" | "Architecture invariants"        |
| no device test outside the principle                 | "Tests on real devices"        | the Definition of Done, point 8  |
| what docs hygiene asks                               | "Docs hygiene"                 | the Definition of Done, point 11 |

The hard rules 1 to 8 and the 11 points of the Definition of Done are in the root, by number.

## Ten questions (AC8.3)

Written before the review; the reviewer got the questions only and started from `CLAUDE.md` alone.

| No  | Question                                                                                                          | Answer (the old line)                                                                                                 | Where it is now                                      | Found                         |
| --- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ----------------------------- |
| 1   | May I use `Date.now()` in `src/game/autosave.ts`?                                                                 | No: the file follows the rule of the pure directories although it lives in the shell                                  | `docs/architecture.md`, "Pure files in the shell"    | yes                           |
| 2   | I add a chest-like block with a new kind of block state. What else must change?                                   | "Block state kinds (the chest's) belong to the save format: a new kind needs a new format version."                   | the root, "Stable ids"; `src/save/CLAUDE.md`         | yes                           |
| 3   | What number does the first item have that is no block, and why does a placeable block need no item id of its own? | "Every placeable block is an item with the block's id; items that are no blocks start at 256 (`Item.COAL`)."          | `src/items/CLAUDE.md`, "Files"                       | yes                           |
| 4   | Fast light code and the slow reference disagree in a test. Which one do I correct?                                | "If fast code and reference disagree, the reference decides."                                                         | `src/world/CLAUDE.md`, "Light"                       | yes                           |
| 5   | A saved world holds an item id this build does not know. What happens?                                            | "An unknown stored item id still loads and shows as "Unknown item"; a newer build must never make a world "damaged"." | `src/save/CLAUDE.md`                                 | yes                           |
| 6   | I plan a package that changes rooms. What do I read outside this repository first, and may I write there?         | `sync/status.md` in `pi-infra`, "if it is reachable (read only, never write there)"                                   | `docs/architecture.md`, "Multiplayer and the Pi"     | yes                           |
| 7   | Where do shared worlds live, and what does a PR preview start with?                                               | "The Pi's main build is the home of shared worlds; … each PR preview starts with an empty world list"                 | `docs/architecture.md`, "Multiplayer and the Pi"     | yes                           |
| 8   | Which build variables carry the signaling and STUN addresses?                                                     | `VITE_SIGNAL_URL` and `VITE_STUN_URLS`                                                                                | `docs/architecture.md`, "Multiplayer and the Pi"     | yes                           |
| 9   | I am to change how levers work in Story 3. Which report do I read?                                                | "H5: levers, map" (`docs/story-3-h5-report.md`; H10 for the later levers)                                             | `docs/architecture.md`, "Status of the latest parts" | yes, in two hops (H5 and H10) |
| 10  | Which seed is Story 3's world, and where does its first half end?                                                 | "shore to key (sections 1 to 9, for two from the start) … World: seed 1346."                                          | `docs/architecture.md`, "Open topics"                | yes                           |

## Every line of `docsMoved.mjs` (AC8.2)

`node scripts/docsMoved.mjs origin/main CLAUDE.md`: 237 units, 61 not found word for word.

### Shortened, the same rule still in the root (what is left out stands in the named place)

- After each plan step also run `npm run build`; before a push to a branch with an open PR run `npm run affected` once (section "CI", the local rule).
  → the pointer to "CI" went, because "CI" now points here.
- Unit tests live next to the code as `*.test.ts` (in `src/` and `scripts/ci/`); the passes (ordinary, `*.solo.test.ts`, `*.slow.test.ts`; `*.perf.test.ts` only in `test:perf`), counters, brakes and what may enter the gate: `docs/test-tiers.md`.
  → the file name patterns are in `docs/test-tiers.md`, "Unit test passes, counters, brakes and the perf tier".
- `world/`, `player/`, `util/`, `actions/`, `save/`, `items/`, `bench/`, `net/`, `progress/`, `bot/`, `radar/`, `creatures/`, `health/`, `hunting/`, `enemies/`, `guards/`, `scenarios/`, `story/`, `combat/` and `text/` must not import `three` or `peerjs`, touch the DOM or use `Math.random` / `Date.now` (enforced by ESLint rules).
  → the list of directories was there twice; "Project structure" keeps it.
- They are tested in Node.
  → joined with the sentence before it.
- The core may import `game/config.ts`.
  → joined with the sentence before it.
- The tables are append-only: never renumber or reuse an id.
  → "(tests pin them)" added.
- `blocks.test.ts`, `items.test.ts` and `recipes.test.ts` pin them.
  → now "(tests pin them)"; two of the three are named in `src/items/CLAUDE.md`, the third stands beside `blocks.ts`.
- Block state kinds (the chest's) belong to the save format: a new kind needs a new format version.
  → now "a block state kind needs a new save format version"; also `src/world/CLAUDE.md`, "Block state".
- Every world stores its generator (`GENERATOR_VERSION`, now 4: caves and loot chests, with world options; 5 is a story world: a frozen base plus the story's overlay, `src/story/CLAUDE.md`); old versions, their checksums and generator 4's loot tables never change: `src/world/generation/CLAUDE.md`.
  → what each version contains: `src/world/generation/CLAUDE.md`.
- One `WorldMeta` record plus one record per edited chunk (`SAVE_FORMAT_VERSION`, now 10, with the task book, the tracked task, block states (chests), the book version, health, the world's story and flags); decoding never throws, a format change needs a migration: `src/save/CLAUDE.md`.
  → what each format added: `src/save/CLAUDE.md`, "Saving".
- **Light.**
  → now the first word of the sentence.
- Sky and block light per cell (0–15) are a pure function of the blocks, never saved.
  → the levels: `src/world/CLAUDE.md`, "Light".
- Details: `src/world/CLAUDE.md`.
  → now "Before changing it: …".
- Randomness comes from the seeded RNG; time comes in as a parameter.
  → "in texture generation too" added.
- An open feel value gets a conservative constant in `src/game/config.ts`, recorded in the report.
  → "named" for "recorded", so that the hygiene rule below fits in.
- The open lists: `docs/device-tests.md` and `docs/device-tests-2.md` (read both at a session's start); done ones in `docs/device-tests-done.md`.
  → one word.
- History stays only where a later session needs it to read older docs correctly or a decision might be revisited; the reports and git keep the rest.
  → the half sentence on reports and git went.
- Paths are written in backticks (the link check sees them), as plain paths, never `@`-imports (those would load the file into every session again).
  → two half sentences went.
- `npm run docs:budget` (in `npm run check` and `checks`) must pass: root at most 25 000 bytes, each nested file at most 8 000, no missing path.
  → now "Hard limits", beside the working targets.
- A phase, or a part of a phase that its plan defines, is done when all of the following hold:
  → four words.
- `npm run check` and `npm run build` pass locally with zero warnings, and `npm run affected` passes locally.
  → joined.
- New logic has unit tests; every user-visible feature has at least one Playwright test.
  → joined with the next one.
- From Lab 1a on, a part that adds a game element (block, item, recipe, creature, task, mechanic) delivers a lab scenario that starts at it (`src/scenarios/CLAUDE.md`).
  → joined with the one before; "From Lab 1a on" is long past.
- Tests for real devices were added only under the testing principle ("Tests on real devices"); tests that became pointless were moved out of the open lists.
  → shorter.
- The repository is public: never commit the owner's home domain or any address of the Raspberry Pi (code, tests, docs, commit messages, pull requests).
  → joined with what docs say instead; the build variables: `docs/architecture.md`, "Multiplayer and the Pi".

### Said twice: one place keeps it

- `src/actions/pipeline.test.ts` guards it; the actions and their refusal reasons: `src/actions/CLAUDE.md`.
  → `src/actions/CLAUDE.md` says what the test guards; the root points there.
- No `Math.random()` and no `Date.now()` in `world/`, `player/`, `util/` or texture generation.
  → the first invariant (pure core) and `docs/architecture.md`, "Pure files in the shell", keep it.
- **The local rule:** `npm run check` before every commit, plus `npm run build` after a plan step, and `npm run affected` once before a push to a branch with an open PR (`-- --list` shows the selection).
  → hard rule 4 keeps it; `-- --list` stands in "Commands".
- Target: about 10 minutes to `CI result`.
  → `docs/test-tiers.md`, "The gate", and `docs/architecture.md`, "CI jobs", keep it.
- **Rules, jobs, limits, the nightly, quarantine:** `docs/test-tiers.md`, `docs/architecture.md` ("CI jobs", "Waiting for CI in a cloud session", also the fix pushes: never end a turn without a live poller; project threads: see there).
  → the same pointers, shorter.
- A part never adds a device test or a manual check that the testing principle does not cover; it names in its report the feel values it chose as constants.
  → "Tests on real devices" keeps it.
- Docs hygiene holds: `CLAUDE.md` describes the current state, the finished part is one row in the status table, its details are in the nested file or docs of its area, and the docs budget check passes.
  → point 11 now points to "Docs hygiene", which says all of it.

### Index lines: shortened to what tells the files apart. The dropped words are headings or names inside the named file, and each nested file names its own detail files

- Before changing an area, read its file (it lists the area's files) and the "Decisions and deviations" of the reports whose status row names it:
  → now also says that the nested file names the detail files.
- `src/world/generation/CLAUDE.md`: generators 1–3, caves, mine shafts, checksums, spawn
  → shortened.
- `src/actions/CLAUDE.md`: actions, refusal reasons, game modes; chest actions: `docs/action-details.md`
  → shortened; `src/actions/CLAUDE.md` names `docs/action-details.md`.
- `src/progress/CLAUDE.md`: task book, XP, levels, recipe unlocks, the progress step
  → shortened.
- `src/bot/CLAUDE.md`: the goal bot, its time model, `scripts/progressRun.ts`; loot, radar, dark breaks: `docs/bot-details.md`
  → shortened; `src/bot/CLAUDE.md` names `docs/bot-details.md`.
- `src/radar/CLAUDE.md`: the radar, its scan and draw rules, the Map tab
  → shortened.
- `src/radar/layers/CLAUDE.md`: map layers, reveal rules, toggles, zoom, overlap, `mapView`
  → shortened.
- `src/creatures/CLAUDE.md`: species, camps, rings, creature physics and sim, the figure
  → shortened.
- `src/health/CLAUDE.md`: health, `hurt`, falls, breath, death, the hearts, `health=`
  → shortened.
- `src/hunting/CLAUDE.md`: the attack, `hit`, drops, food, `eat`, chapter 6, the bot's hunt
  → shortened.
- `src/enemies/CLAUDE.md`: tiers, hostile camps, aggro, the slam, strikes, chapter 7, fights
  → shortened.
- `src/guards/CLAUDE.md`: guard camps, the Cragkeeper, the lunge, chapter 8, the guard fight
  → shortened.
- `src/combat/CLAUDE.md`: melee per item, buffer and arc, camp aggro, fight policy, duels, arena, target frame, numbers
  → shortened.
- `docs/camp-details.md`: the respawn point, `rest`, the night skip (Camp 1)
  → now in the line of `src/health/CLAUDE.md`.
- `src/scenarios/CLAUDE.md`: the test lab, scenarios, anchors; lab worlds, `lab=`, dev tools: `docs/lab-details.md`
  → shortened; `src/scenarios/CLAUDE.md` names `docs/lab-details.md`.
- `src/story/CLAUDE.md`: conditions, flags, areas, triggers, stories; generator 5 and the story bot: `docs/story-internals.md`
  → shortened; `src/story/CLAUDE.md` names `docs/story-internals.md`.
- `docs/design/`: story design: `docs/design/guide.md` (read before any storybook), `docs/design/catalogue.md` (what exists; tables by `scripts/designTables.ts`), gaps, the review sheet, the calibration
  → `scripts/designTables.ts` is in `docs/architecture.md`, "Files of directories without a nested `CLAUDE.md`"; the rest are file names in the folder.
- `src/story/story3/CLAUDE.md`: Story 3 (Trial 1): its modules, orientation, texts; `docs/trial-details.md`: closed grounds, fight rules, body rules, yard duels, the Murkling
  → shortened; `src/story/story3/CLAUDE.md` names `docs/trial-details.md`.
- `src/story/templates/CLAUDE.md`: templates, layouts, protection, margin rule, story camps
  → shortened.
- `docs/language-details.md`: `src/text/`, the two groups, `Shown`, `lang=`, `help=`, German words, the German walk
  → shortened.
- `server/CLAUDE.md`, `docs/storage-details.md`: the Pi storage server, protocol, lock, Pi side
  → shortened.
- `e2e/CLAUDE.md`: writing browser specs
  → now one line with `docs/testing.md`.
- `docs/test-tiers.md`: test tiers (gate, nightly), the gate, the selection, quarantine, no second try, passes
  → shortened.
- `docs/testing.md`: test API, URL parameters, references, bench by hand
  → now in the line of `e2e/CLAUDE.md`.

### Wrong today, or replaced

- A finished part adds one row to the status table and its detail to the nested file of its area, `docs/architecture.md` or `docs/testing.md`, never a paragraph in the root.
  → the table is in `docs/architecture.md` now, and detail goes to `docs/` first (step 4).
- Rows of Parts 1 to 9E2, Lab 1, Map 1, Test 1, Kit 1, Balance 1, Story 1, Polish 3–5, Rooms a/b, Story 2, Guide 1, Camp 1, Storage 1, Menu 1, Test 2, Fix Join 1, Design 1, Trial 1, Language 1, Chain 1 and the fixes before them (Phases 1–9E, CI 1, Docs 1): `docs/architecture.md`, "Status of earlier parts"; read them the same way before changing those areas.
  → both tables are in `docs/architecture.md`; the list repeated their rows.
- What each built series contains: `docs/architecture.md`, "Built series".
  → it stands in that file itself now: "below".
- S1 built.
  → now "S1 and D1 built.".
- **Reading older docs** (old phase names, renumbered criteria): `docs/architecture.md`, "Reading older docs".
  → the pointer stands in the first paragraph of "Status".

## Review

By a sub-agent with fresh context (`chain.md`, section 5) on the diff of the first four steps. No blocker, no "should fix", six notes; it found all ten moved rules.
AC8.1 and AC8.4 hold; it checked the pointers' headings and that the 20 pure directories are the same as before. The fixes are in the commit that completes this report.

| No  | Severity | Finding                                                                      | Settled                                                     |
| --- | -------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------- |
| 1   | note     | The whole status table moved, not only "Open"                                | Named below as a deviation                                  |
| 2   | note     | The target rule let a package lift a file above its target                   | Fixed: "or would lift it above"                             |
| 3   | note     | From `src/combat/CLAUDE.md` nothing leads to the yard duels any more         | Fixed: `docs/trial-details.md` is in the root's index again |
| 4   | note     | "A new one is added here" leaves out `vite.config.ts` and `eslint.config.js` | Fixed: both named                                           |
| 5   | note     | "Open topics" pointed to its own file                                        | Fixed                                                       |
| 6   | note     | A lasting rule pointed to a finished plan's section                          | Fixed: `docs/architecture.md`, "Making a rule file smaller" |

## Decisions and deviations

- **The status table left the root too,** not only the paragraph "Open". It grew with every part and is read before a change to an area, not in every session.
  It is a table of its own because one long row would widen all rows of the old one.
- **A finished part's detail goes to the area's file in `docs/`,** the nested file gets only what is needed before a line is changed. Before, detail went to the nested file
  first; that is how 14 of them filled up.
- **A package that adds to a file above its target brings it below first.** The hard limits and `scripts/ci/docsBudget.mjs` are unchanged.
- "CI" and "Tests on real devices" are not in the plan's steps; one duplicate went from each.

## Nightly

At the start the issue "Nightly status" was green for `1fa5a6e`, and `main` stood at `eebd246`: dispatched at 19:53 UTC, run 51839343322. Green at 20:15 UTC (22 minutes): 836 browser tests, coverage, brakes, perf; nothing failing or unstable.

## Gate

Markdown only: the gate runs without `build` and `e2e`, and nothing is deferred. Pull request #150: `CI result` green on `a84655c` in about 4 minutes; after it only this report changed. `npm run check`, `npm run build` and `npm run affected` pass locally.

## Known issues, and what comes next

- `docs/architecture.md` is long now (about 48 KB). It is read by section, and no limit covers it.
- D2 to D4 bring the nested files below 6 500 bytes by the same method.

No feel values, no game code. For the Pi side: nothing.
