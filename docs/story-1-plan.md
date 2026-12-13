# Story 1 plan – the first test chapter of the story mode

**This file is spoiler-free.** It names the tools, parts, tests, risks and size of Story 1,
never its plot, places, puzzles, enemies or texts. All chapter content is in
`docs/story-1-content.md` (read it only in the implementation session of Story 1b). The owner
plays the chapter without knowing it in advance: the reports and the pull requests of both
parts follow the same rule (section 11).

Read `CLAUDE.md`, `docs/story-kit.md`, `src/story/CLAUDE.md`, `src/story/templates/CLAUDE.md`,
`src/bot/CLAUDE.md`, `src/scenarios/CLAUDE.md`, `e2e/CLAUDE.md`, `docs/test-tiers.md` and the
"Decisions and deviations" of `docs/kit-1a-report.md`, `docs/kit-1b-report.md`,
`docs/kit-1c-report.md` first. Part Story 1b reads `docs/story-1-content.md` as well.

The sessions are autonomous: do not ask the owner questions. Where this plan leaves a detail
open, choose the simplest option consistent with it and record it in the part's report
(`docs/story-1a-report.md`, `docs/story-1b-report.md`), section "Decisions and deviations".
Tests name their criterion in the title, as "Story 1a AC1.3".

## 1. Goal

Story 1 is one short, self-contained single-player chapter built with the story kit (Kit 1)
and the existing game (creatures, enemies, chests, tasks, map, signs). It validates the kit:
can an autonomously planned chapter be built, checked and solved by the bot, and is it fun to
play? It is a standalone test: it may be thrown away later and need not fit a later story.
The world menu gets the public "Story" entry foreseen in `docs/kit-1-plan.md` (decision 9).

## 2. Findings of the planning session (2026-12-13)

- **Nightly** (issue #70, last run 2026-12-12 18:50 UTC on `88ae881`): no failing test; gate,
  e2e-nightly, quarantine × repeat (80 runs) and perf (41 tests, none flagged) green. The one
  red tier is the flake hunt, **cancelled by its time limit** while re-running the room specs
  Test 1c2 changed, not a test failure: classified as no regression, no fix PR. The nine
  quarantine candidates all come from CI runs before Test 1c2's fixes (the latest at #749;
  1c2's two gate series of ten runs each had no retried pass after its fixes) and the quarantine is
  empty (`tests/quarantine.json` `[]`): no entry added, as Balance 1 decided (its decision 1).
  The issue is younger than two days after `main`'s last commit (2026-12-13), the workflow is
  `active`: the nightly is on. Latest `perf-run` issue: #37 (all green).
- **The kit covers a chapter's skeleton**: areas, edge-fired triggers, flags, a story book,
  protected areas, templates (with `keep`, `air`, foundation), story camps, map marks, signs,
  the bot's flag solver and `checkStory`. `KIT_ALL` is a worked example.
- **Gaps that a playable chapter runs into** (each checked in the code):
  1. **No world feedback from a trigger.** A trigger only sets flags; the player learns of a
     change only from a task notice or by trying (protection lifts silently).
  2. **No condition on a block.** A story cannot notice that the player built or placed
     something at a place ("put X here"), the most natural puzzle of a block game.
  3. **Story chests are empty.** A template can stamp `Block.CHEST`, but its contents are
     only the generator-4 loot path (`initialState` → `source.lootAt`); a story cannot give
     the player a reward or the means for the next step (story worlds start empty-handed).
  4. **The bot cannot fight a story camp.** `Bot` never calls `CreatureSim.setStoryCamps`
     (only `Game` does), and the fight skills find camps through the planner
     (`hostileCampsNear`); with `naturalCamps: false` a `hunt` task in a story book is
     therefore unsolvable for the bot, although the game counts the kill.
  5. **Lab scenarios cannot start mid-story.** A scenario has a story and an anchor, but no
     flags; a point after three triggers can only be reached by clicking dev-tool switches.
- **Documentation room** (bytes of 8 000): `src/bot/CLAUDE.md` 7 993, `e2e/CLAUDE.md`
  7 986, `src/creatures/CLAUDE.md` 7 984, `src/input/CLAUDE.md` 7 982,
  `src/scenarios/CLAUDE.md` 7 975, `src/health/CLAUDE.md` 7 932, `src/story/CLAUDE.md` 7 909,
  `src/ui/CLAUDE.md` 7 875, `src/enemies/CLAUDE.md` 7 870; root `CLAUDE.md` 23 522 of 25 000
  before this plan. The planning session moved six status rows to `docs/architecture.md`.
- **Lab scenarios:** 15 today; Story 1 adds about 7, past the "about 20" at which
  `e2e/lab.spec.ts` is split across shards (`src/scenarios/CLAUDE.md`).

## 3. Decisions taken by the planning session

The owner asked for a fully autonomous plan (no questions, no knowledge of the content).
Every decision below was taken by the session; the reason is given.

1. **Two parts**, Story 1a (kit additions, no content) and Story 1b (the chapter and the
   public entry). Reason: the kit additions are each the size of a Kit 1c step and need their
   own tests, scenarios and bot skills; content authoring (templates, terrain, texts, bot
   proof) is iterative and must not share a session budget with engine work. 1a carries no
   chapter content, so its session, report and PR cannot leak anything.
2. **Five small additions fill gaps 1–5** (section 5). Each is data plus at most one case in
   an existing mechanism, with unit tests, a lab scenario (or a scenario field) and a bot
   skill where the bot must act. Gaps not filled are listed in section 13.
3. **Length:** a first-time player needs about **25–45 minutes** (planning estimate; the upper
   bound of 60 leaves room for getting lost). The book has **7 tasks in 2 chapters**.
   Reason: long enough to use every tool more than once, short enough to finish in one
   evening session and to throw away without regret.
4. **Structure:** linear with one optional side find (outside the book, not needed to
   finish). No branching (out of scope).
5. **Combat: yes, one fight** at the lowest tier, which the chapter prepares the player
   for (how: content file). Reason: it validates story camps, `hunt` tasks in story books
   and the bot's fight in a story; tier 1 is the conservative choice for a first chapter.
6. **Difficulty:** conservative. No time limit, no time-of-day requirement, no trap, no place
   the player can fall to death on the main path, every goal reachable on foot from the start
   (proven by a test), and every step announced by a notice, a map mark or a sign.
7. **Recipes `'all'`**, natural camps off, base generator 2 (no caves: nobody falls into a
   tunnel off the path; generator 3/4 caves are not proven by the walk check for a story).
8. **The public "Story" entry** lists only stories marked `listed: true`; the test stories
   stay behind Developer tools ("New story world", unchanged). Reason: test stories are not
   for players; the flag keeps a half-built story out of the menu.
9. **The bot's measured play time is an acceptance criterion with a range** (AC2.6). The bot
   does not read, search or hesitate, so its time is a lower bound; the estimate for a
   player stays the planning estimate of decision 3, confirmed only by the owner's own play.
10. **Story id `story-1`.** Neutral, so tests, scenario ids and branch text never name the
    chapter; the player-visible name is in the content file.

## 4. Changes to the original scope

| Change                                                                                                                                                                   | Reason                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Split into Story 1a (kit additions) and Story 1b (chapter, public entry)**                                                                                             | Session size; 1a is content-free, so the spoiler rule cannot fail there (decision 1).                                                        |
| **Added five small kit tools** (5.1–5.5): trigger notices, the `blockAt` condition, story chests, story camps in the bot, scenario flags                                 | Gaps found in the code (section 2); each is needed by the chapter or by its tests, each is small and gets tests, a scenario and a bot skill. |
| **A fight is reused from the adventure** (`hunt` task + `taskDone`) instead of a new "camp defeated" condition                                                           | No new state, no save change; the game already counts kills per species, and with natural camps off only the story's camp has that species.  |
| **The public "Story" entry lists only `listed` stories**                                                                                                                 | Test stories stay developer-only (decision 8).                                                                                               |
| **The spoiler rule also covers** lab card names and descriptions, the menu's story card, commit messages and pull request titles                                         | The owner sees these without looking for them (dev tools lab screen, PR notifications).                                                      |
| **Docs room is made before anything is added**: each part moves text out of every nested file it touches until that file ends at ≤ 7 400 bytes, and the root at ≤ 24 000 | The brief's documentation requirement, with a concrete margin (600 bytes) so the next part has room too.                                     |

## 5. The new tools (Story 1a)

All in the pure core unless named; every limit is a constant in `src/game/config.ts`.

### 5.1 Trigger notices (`say`)

A trigger may carry `say: string` (at most `STORY_SAY_MAX` 80 characters, one line). When
the trigger **fires and changes at least one flag**, the shell shows the text on the notice
line (the line that shows "Protected area"). Because firing again after a load changes no
flag, a load never repeats a notice. `onFlags`' `fired` list gains which triggers changed
something (or a new parameter `said: string[]`, the session's choice, recorded).
`checkStory`: length, printable characters, a `say` on a trigger that only clears is allowed.
Bot: `StoryBotRun.said` lists the texts in order (for tests); no skill needed (the bot does
not read the screen). Test API: the notice line is already readable (`getState().ui`).

### 5.2 The `blockAt` condition

A new leaf `{ blockAt: <cell or marker>, block: <block id> }`: holds while the block in that
cell (a marker's lowest cell) has this id. `ConditionContext` gains an optional block reader;
a context without one (the map) never holds it, and `checkLayers` refuses the leaf in map
rules; `checkStory` refuses it in a camp's `while` (camps are looked at only on flag
changes) and checks the marker and the block id (a placeable block). Signs may use it (the
reader is there at read time). The story step reads one block per leaf, so the `story.step`
perf test gets 16 `blockAt` leaves among its 64 triggers and keeps its 0.05 ms limit.
**Bot skill** (solver): `blockAt` → obtain one of the block (5.3 first), walk on foot within
reach, break what is in the cell if it is not air and not protected, place the block there
(a `place` against a solid neighbour face); a protected cell or no way on foot is
unsolvable, naming the rule.

### 5.3 Story chests

A story's `chests: [{ id, at: <cell or marker>, items: [{ item, count }] }]` (at most
`STORY_CHESTS_MAX` 16 chests; at most `CHEST_SLOTS` stacks, each within its item's stack
size). The contents are derived, never generated into the save: generator 5's `lootAt`
answers a story chest's cell with its items in slot order (before the base's loot), exactly
as generator 4's loot chests (`initialState`); once the player changes the chest, the chunk's
saved state takes over as for any chest. `checkStory`: a chest block in the cell after
stamping (as for signs), ids, item ids, counts, one chest per cell. **Bot skill:** `hasItem`
looks first for a story chest that still holds the item and is reachable on foot (walk within
reach, `openChest`, take the item's stacks, `closeChest`), then falls back to `obtain`.

### 5.4 Story camps in the bot, `hunt` tasks in story books

`Bot` places the story's camps in its creature sim like `Game` does (on start and after every
flag change, through the same `storyCampsHolding`), and the camp lookups of the fight and
hunt skills (`hostileCampsNear`, the animal hunt's camp search) list the sim's story camps as
well. A story book's `hunt` task then works for the bot with the existing skills. `checkStory`
refuses a `hunt` task whose species no story camp has while `naturalCamps` is false.
Existing bot numbers of the test stories may change (their camps now live in the bot's sim):
re-measured and recorded.

### 5.5 Scenario flags (lab)

A story scenario may name `flags: string[]` set through the flag door when the scenario
loads (`src/game/lab.ts`, `labSetFlag`, like the dev tools' switches), so a scenario starts
at any point of a story. `registry.test.ts` checks that every named flag is settable in the
scenario's story. No bot skill (lab only).

### 5.6 Test story and scenarios

One neutral test story `kit-extras` ("Test story: extras", `testStories.ts`) uses all five:
a socket cell with a `blockAt` trigger that `say`s a test text, a story chest holding the
socket's block, a hostile story camp of tier 1 behind a `hunt` task, and a book whose flag
tasks need all of them. Its terrain checksum is pinned (`TERRAIN_CHECKSUMS_KIT`). Scenarios
`socket` (at the socket, chest open nearby), `story-chest` (at the chest) and `story-fight`
(at the camp, with `flags` so the camp is present). `docs/story-kit.md` gains a section per
tool.

## 6. The chapter (Story 1b), spoiler-free

- **Size:** one story `story-1` with 7 tasks (flag tasks and one `hunt` task) in 2
  chapters, 5 templates in 7 placements (each within 16 × 12 × 16 cells), 4 areas, 7
  triggers, 6 signs, 2 story chests, 1 story camp, 6 map marks. Every Story 1a tool and
  every Kit 1 tool is used at least once, except two by choice: no `time` condition (no
  waiting, decision 6) and no closed marker (no walled yard, so the margin rule is idle).
- **Base:** a frozen generator 2 world (seed chosen in step 1 of 1b with a script against
  the site criteria in the content file); natural camps off; recipes `'all'`.
- **Menu:** "Story" in the world list view (beside "New world") opens a view
  with one card per `listed` story: its name, a spoiler-free one-line description
  (`Story.blurb`, at most 80 characters) and "Start". "Start" creates the world (named after
  the story, as "New story world" does) and plays it. Mouse, touch and controller (the menu's
  focus rules); Back returns to the list. The button shows while a story is listed.
- **Lab:** about four scenarios at points of the chapter (with scenario flags), named and
  described neutrally ("Story 1 · point A" …).

## 7. Out of scope (do not build)

Multiplayer rooms for story worlds (later, with Lab 2), changes to generators 1–4 or to the
adventure book, NPCs, dialogue trees, branching plots, sound, doors and levers that move
blocks, flag-driven block changes, new blocks, items or species, new textures beyond what a
template's palette of existing blocks gives, a second chapter, a story editor, achievements.

## 8. Acceptance criteria

### Story 1a

- **AC1.1** Docs room first: before any other change, every nested `CLAUDE.md` the part
  will touch is at ≤ 7 400 bytes (details moved to `docs/` or a deeper `CLAUDE.md`, each
  move a pure move with a pointer left); at the end of the part every touched nested file is
  ≤ 7 400 and the root ≤ 24 000; `npm run docs:budget` passes.
- **AC1.2** Notices: `say` is shown once when its trigger fires and changes a flag, never
  again after a reload of the same world (spec, `socket` scenario, `save=1`); `checkStory`
  refuses a text over `STORY_SAY_MAX` (unit).
- **AC1.3** `blockAt`: true and false cases (cell, marker, unloaded chunk) in
  `conditions.test.ts`; refused in map rules and in camps' `while`; a trigger fires when the
  player places the block and not before (unit on the session); `story.step` perf with 16
  `blockAt` leaves ≤ 0.05 ms (`test:perf`).
- **AC1.4** Story chests: a fresh world shows the contents in slot order; taking an item and
  reloading keeps the change; a chest without a chest block, a bad item id or an
  over-sized stack is refused by `checkStory` (units, spec `story-chest`).
- **AC1.5** Story camps in the bot: `runStoryBot('kit-extras')` finishes a `hunt` task
  against the story camp (unit-level check that the sim holds the camp before and not after
  its `while` turns false); `checkStory` refuses a `hunt` task without a camp of its species.
- **AC1.6** Scenario flags: `registry.test.ts` refuses an unsettable flag; the `story-fight`
  scenario opens with its flags set (spec).
- **AC1.7** `runStoryBot('kit-extras')` completes in Node with no refusal, light errors 0,
  every new sub-goal kind (`blockAt`, `chest`) solved at least once and the expected `said`
  list; all earlier test stories still complete (`story.slow.test.ts`).
- **AC1.8** `e2e/lab.spec.ts` opens every scenario (split across shards if the scenarios
  pass 20); the new specs pass with `--repeat-each 3` locally.
- **AC1.9** `docs/story-kit.md` documents the five tools; `checkStory` passes on every entry
  of `STORIES` with no warning.

### Story 1b

- **AC2.1** `checkStory('story-1')` passes with no warning; the story uses every tool of
  `docs/story-kit.md` and of 5.1–5.4 at least once, except `time` and closed markers
  (section 6), a unit test listing them from the data.
- **AC2.2** Reachability: from the start, every sign, chest, area box that a task needs and
  the optional find are reachable on foot (`walkTo`, no digging) in the state the story has
  at that point (protected cells refuse edits; a place behind protection counts from the flag that lifts it);
  no main-path standing cell has a drop that hurts (`FALL_FREE_BLOCKS`).
- **AC2.3** Terrain and templates: `TERRAIN_CHECKSUMS_KIT` pins `story-1`; light invariant 0
  after generation of every chunk within the story's box; every template passes the round
  trip of Kit 1b.
- **AC2.4** Texts: every sign, notice, task and chapter label within the kit's limits;
  English; original names only (hard rule 1 checked against the text list).
- **AC2.5** The bot proof: `runStoryBot('story-1')` completes the book in Node with no
  refusal, no death, lowest health ≥ `BOT_MIN_HEALTH` (8), light errors 0 and the final flag
  set (`src/bot/story1.slow.test.ts`).
- **AC2.6** Measured play time: the bot's time for the whole book lies within **120–600 s of
  bot time** (estimated player time × `humanFactor` 2.5: 5–25 minutes before reading and
  searching); the report records the value per task and the chapter totals. A value outside
  the range is a finding: the session changes distances (not the range) and records why.
- **AC2.7** The public entry: "Story" in the world list, its view lists exactly the listed
  stories (only `story-1`), "Start" creates and plays a story world, Back returns; mouse,
  touch and controller; fits 640 × 360 (spec, reference screenshot of the view, looked at).
- **AC2.8** A playthrough spec (`e2e/story1.spec.ts`) plays the book through the test API
  from the menu's "Start" to the last task (teleports where the content file allows them),
  checks each notice and task, reloads once mid-chapter (`save=1`) and finds the state kept.
- **AC2.9** Lab scenarios of the chapter open (lab spec) and start at their points with their
  flags; their names and descriptions are spoiler-free.
- **AC2.10** Reference screenshots of three chapter places at noon and one at night, looked
  at and judged by eye (readable, lit, no z-fighting, nothing floating); file names neutral
  (`story1-a.png` …).
- **AC2.11** Spoiler rule: the report's top part and the pull request are spoiler-free; the
  report's chapter details go into a section after a line "Spoilers below".

## 9. Test strategy (`docs/test-tiers.md`)

- **Unit (gate, ordinary pass):** conditions (`blockAt`), `checkStory` refusals of every new
  field, chest contents (`lootAt` on generator 5), notices (session reports), the bot's
  sub-goal skills on small hand-made stories, `registry.test.ts`, `story-1`'s check, text
  limits and tool coverage. Counters, not times.
- **Slow pass (`*.slow.test.ts`):** `story.slow.test.ts` (every test story incl.
  `kit-extras`), `story1.slow.test.ts` (the bot proof, the play time, AC2.2's walk check),
  terrain checksums and the light invariant of `story-1` (in `storyGen.slow.test.ts`).
- **Perf tier:** `story.step` with `blockAt` leaves (`storyStep.perf.test.ts`); generator 5
  cost stays within 1.2 × the base for `story-1` (`storyGen.perf.test.ts`). Run locally
  once each part (it touches the story step's hot path).
- **Browser (gate):** `e2e/storyTools.spec.ts` (1a), `e2e/storyMenu.spec.ts` and
  `e2e/story1.spec.ts` (1b), `e2e/lab.spec.ts`. Each waits on game state only, passes
  `--repeat-each 3` locally with `MC_CONTAINER_GPU_STALL=1`, and goes to the shard with the
  shortest time (`docs/architecture.md`, "CI jobs"). No `@nightly` test; no room spec.
- **References:** the Story view of the menu, three chapter places by day, one at night (1b);
  none in 1a unless a notice changes the HUD's look (it does not).
- **Pipeline guards:** `say` is shown only from the session's reports; `blockAt` reads blocks
  through the context, never the world directly (`pipeline.test.ts` keeps `stepStory` in
  `Session.ts`).

## 10. Implementation steps

Each step ends with `npm run check`, `npm run build`, the affected specs, a commit and a push
(hard rule 4).

### Story 1a (branch: the session's, else `story-1a-kit-extras`)

1. Docs room (AC1.1): move details out of `src/story/CLAUDE.md`, `src/bot/CLAUDE.md`,
   `src/scenarios/CLAUDE.md` and any other nested file the part will touch, to ≤ 7 400.
2. Trigger notices (5.1, AC1.2).
3. `blockAt` and its perf test (5.2, AC1.3).
4. Story chests (5.3, AC1.4).
5. Story camps in the bot (5.4, AC1.5).
6. Scenario flags (5.5, AC1.6).
7. `kit-extras`, its checksum and scenarios; the bot's new skills (AC1.7, AC1.8).
8. `docs/story-kit.md`, the nested files, the status row, the report (AC1.9).

### Story 1b (branch: the session's, else `story-1b-chapter`; after 1a is merged)

1. Read `docs/story-1-content.md`. Docs room (as AC1.1) for the files this part touches.
   Choose the seed with a `vite-node` script against the content file's site criteria
   (record the script's output in the report's spoiler section).
2. Templates of the chapter, their round trips (AC2.3).
3. The story entry: areas, triggers, signs, chests, camp, marks, book (AC2.1, AC2.4).
4. Terrain checksum, light, reachability (AC2.2, AC2.3).
5. The bot proof and the play time (AC2.5, AC2.6); tune distances if needed.
6. The public "Story" entry (AC2.7).
7. Lab scenarios and the playthrough spec (AC2.8, AC2.9).
8. References (AC2.10), docs, status row, report (AC2.11).

## 11. Spoiler rule for the implementation sessions

- **Spoiler-free:** this plan, both reports' parts above the line "Spoilers below", both
  pull request titles and descriptions, commit messages (`story-1: templates`, not what
  they show), lab card names and descriptions, `Story.blurb`, `CLAUDE.md` and the nested
  files (they say where content lives, never what it is), the status row.
- **May hold content:** `docs/story-1-content.md`, the story's data files
  (`src/story/story1/` or similar), its tests and specs, the report's spoiler section,
  reference screenshots (neutral names).
- A session that finds the content file wrong or unplayable fixes the content file and the
  data together and records the change in the report's spoiler section.

## 12. Risks and fallbacks

- **The terrain does not fit** (no seed meets the site criteria within the search). Fallback:
  templates bring their own ground (foundation, `clearAbove`) and the criteria relax in the
  order the content file gives; recorded.
- **The fight is too hard for the bot or the player** (death, lowest health below 8).
  Fallback in this order: one enemy fewer, more food in the preparing chest, a better
  weapon; never a higher tier. Recorded with the measured lowest health.
- **The bot cannot solve a step a player can** (a solver limit). The part extends the solver
  only within the tools of section 5; otherwise the step is redesigned in the content file.
- **The play time leaves its range** (AC2.6): distances change, the range does not.
- **`blockAt` costs in the story step:** measured by the perf test; fallback: blocks read
  only after an accepted `place`/`break` and on load (a cached value per leaf).
- **Spoilers leak** through a PR, commit or lab text: the rule of section 11; the session
  re-reads its PR description before opening it.
- **Fun is unproven**: only the owner's play decides. The chapter is throwaway by design;
  the next planning session takes the owner's impressions.
- **Part size:** if a part runs long, it opens its pull request when its budget is spent,
  with the unfinished criteria marked "not met" in the report. In 1b the order of steps puts
  the bot proof before menu, scenarios and references.

## 13. Kit gaps found (not filled by Story 1)

| Gap                                                    | Why not now / workaround in Story 1                                                                   |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Flag-driven block changes (doors that open, bridges)   | Needs edits by the session outside the action layer and a save rule; protection that lifts stands in. |
| Giving items by trigger, a start inventory             | Story chests cover it without a new pipeline path.                                                    |
| A "this camp is defeated" condition                    | `hunt` task + `taskDone` + a camp `while` cover it.                                                   |
| Story-own items (keys, named items), story-own species | New ids in append-only tables for a throwaway chapter; existing items stand in.                       |
| Time-of-day conditions for camps (night camps)         | Camps are looked at on flag changes only (Kit 1b decision 10); not needed now.                        |
| A journal of read sign texts, sign pages               | Texts must fit 8 lines; the player re-reads signs in place.                                           |
| More map mark symbols                                  | One symbol (`'flag'`) is enough for one chapter.                                                      |
| Water in templates                                     | Kit 1b decision 8; the base terrain's water is used instead.                                          |
| Optional content proven by the bot                     | The bot plays the book only; optional finds are covered by the reachability test.                     |
| A play-time model with reading and searching           | The bot's time is a lower bound; only real play measures the rest.                                    |
| Story worlds in rooms                                  | Lab 2.                                                                                                |

## 14. Device tests and feel values

No device test (testing principle): every value is a constant, every point startable from a
lab scenario. Constants added: `STORY_SAY_MAX` 80, `STORY_CHESTS_MAX` 16, the blurb's limit
`STORY_BLURB_MAX` 80; the fight's size and the chests' contents are story data (content
file), named in 1b's report spoiler section.

## 15. For the owner and for the Pi side

- To play: after Story 1b is merged, World menu → "Story" → the one card → "Start".
- **For the Pi side:** nothing. No save format, protocol, build variable or package change
  (story chests are derived like loot, scenario flags are lab-only).

---

**⚠ Spoilers below / in `docs/story-1-content.md`.** This file holds none: everything about
the chapter (places, puzzles, enemies, texts, the seed's site criteria, the expected flags
and the book) is in `docs/story-1-content.md`, read only by the Story 1b session.
