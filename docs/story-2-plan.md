# Story 2 plan – the second story chapter

**This file is spoiler-free.** It names the tools, parts, tests, numbers, risks and size of
Story 2, never its plot, places, puzzles, enemies or texts. All chapter content is in
`docs/story-2-content.md` (read it only in the content parts, Story 2b and Story 2c). The
owner plays the chapter without knowing it in advance: reports, pull requests, commits, lab
cards and the menu card follow the same rule (section 12).

Read `CLAUDE.md`, `docs/story-kit.md`, `src/story/CLAUDE.md`, `src/story/templates/CLAUDE.md`,
`src/bot/CLAUDE.md`, `docs/story-internals.md`, `src/scenarios/CLAUDE.md`, `e2e/CLAUDE.md`,
`docs/test-tiers.md`, `src/progress/CLAUDE.md`, `src/guards/CLAUDE.md` and the "Decisions and
deviations" of `docs/story-1a-report.md` and `docs/story-1b-report.md` first.

The implementation sessions are autonomous: they do not ask the owner questions. Where this
plan leaves a detail open, choose the simplest option consistent with it and record it in
the part's report (`docs/story-2a-report.md`, `-2b-`, `-2c-`), section "Decisions and
deviations". Tests name their criterion in the title, as "Story 2a AC1.3".

## 1. Goal

One chapter of **about two hours for a first-time player**, played alone or in a room,
built from the
existing kit and game systems, that plays like the game at its best: exploring a large open
world, mining, crafting and building, with regular fights, framed by a short story. The
player starts with nothing; levels, unlocks, better tools and weapons carry the whole
chapter. Story 1 leaves the public list when Story 2 ships.

## 2. What went wrong in Story 1 (the owner's verdict, checked in the repo)

The owner finished Story 1 in about 5 minutes instead of the 30–60 its card promises. It
played like a scavenger hunt and used a fraction of the game. Root causes, each confirmed:

1. **The time criterion could not fail a short chapter.** AC2.6 accepted 120–600 s of bot
   time, i.e. 5–25 minutes of player time at the factor 2.5, while the plan's goal was
   25–45 minutes.
2. **The report divided instead of multiplying.** `docs/story-1b-report.md` wrote
   214 / 2.5 ≈ 86 s; correct is 214 × 2.5 ≈ 535 s (8.9 min). This planning session added a
   correction note there.
3. **The factor 2.5 is uncalibrated.** The one real data point: bot 214 s, owner about
   300 s, a factor of about **1.4** (reading included).
4. **The site search took the seed with the shortest walking tour** (382 blocks).
5. **`recipes: 'all'`** opened every recipe at the start: XP and levels meant nothing.
6. **A strictly linear chain of 7 tasks**, every step marked on the map.

## 3. Findings of the planning session (2026-12-15)

- **Nightly** (issue #70, last run 2026-12-14 21:16 UTC, status `incomplete`): gate on `main`
  green (#841), e2e-nightly green, perf green (41 tests; `story.step` flagged +84 % at
  0.0088 ms, far below its 0.05 ms limit; three samples only, noise), quarantine empty
  (`tests/quarantine.json` `[]`). The red tier is the **flake hunt, cancelled by its time
  limit with no report**, as in the Story 1 plan: no test failure. The quarantine candidates
  are the old ones: every candidate run is before Test 1c2's merge (#79); #763 and #766 are
  1c2's own `workflow_dispatch` gate series on its branch. One new flaky entry
  (`mpHunting` Polish 3 AC4.6, run #838) is single, not a candidate. Classified: no
  regression, nothing quarantined, no fix PR. The issue is younger than two days after
  `main`'s last commit (2026-12-14): the nightly is on. Latest `perf-run` issue: #37.
- **The adventure as a yardstick.** `npx vite-node scripts/progressRun.ts --quick` (seed
  1337, generator 4): the whole adventure book (8 chapters, 30 tasks, hunting, fights, the
  Cragkeeper) takes **28.0 bot minutes**. Two hours at the factor 1.4 are about 86 bot
  minutes, so **Story 2 is about 2.3–2.7 × the whole adventure book in bot time**. That is
  the size this plan is built for, and the reason the chapter needs a large world, several
  hubs and its own progression rather than more tasks in a row.
- **What the kit already gives a long chapter** (checked in the code):
  - A chapter of the book opens all its tasks at once (`stepProgress` counts every task of
    the open chapter): a chapter of 4–6 tasks **is a hub**. `checkTables` allows 1–6 tasks
    per chapter, so a chapter of 30+ tasks needs 6–7 chapters.
  - Every adventure task type works in a story book (the story bot plays them with the
    goal bot's skills); flag tasks add reading, reaching, building (`blockAt`) and chests.
  - `blockAt` over several cells under one `all` lets a story ask the player to **build** a
    given shape at a given place (a base that grows, a bridge, a stair); the bot's
    `putBlock` fills the cells in order.
  - Story chests without a map mark are secrets; the base generator 4's caves, shafts and
    loot chests are more.
  - A story on base 4 with `naturalCamps: true` keeps the generator's animal and hostile
    camps (tiers by ring): the world gets more dangerous outward by itself.
- **Gaps for this chapter** (each checked in the code):
  1. **Progression.** `recipes` is `'all'` or `'adventureLevels'`. The latter moves the
     adventure's task unlocks to levels, which puts the torch late, the iron sword at the top
     level and **the radar (the map) at level 3**, so a story's map marks stay invisible at
     the start. A chapter needs its own unlock table (data only).
  2. **No guard camps in story worlds.** `hasGuards` is true only for a `TerrainV4`, so a
     base-4 story world has the shafts and their chests but no Cragkeeper. A story camp of
     species 4 has no chamber (no confinement, no guard site): unsafe.
  3. **The bot walks into natural hostile camps.** Story 1a turned `avoidHostile` off in
     story worlds (the story's own camps are where the story wants the player); with
     natural camps on, the bot would walk through tier-2 camps on its straight lines.
  4. **Nothing measures pacing.** `StoryBotRun` has the total and the time per task; there is
     no timeline of level-ups, unlocks and other successes, no count of open tasks, and the
     player-time formula exists only as prose (where Story 1b got it backwards).
  5. **Lab scenarios cannot start mid-book in a story.** A story scenario may not name a
     `book` (`registry.test.ts`), so a scenario at hub 4 starts at level 1 with an empty
     book (Story 1b's suggestion).
- **Documentation room** (bytes of 8 000; root 25 000): root `CLAUDE.md` 23 776 before this
  plan (this session moved four status rows to `docs/architecture.md`); nested files near
  the limit: `src/creatures/` 7 984, `src/input/` 7 982, `e2e/` 7 986, `src/ui/` 7 924,
  `src/enemies/` 7 870, `src/world/generation/` 7 858, `src/guards/` 7 821; the files Story
  2 touches most: `src/story/` 7 087, `src/bot/` 6 185, `src/scenarios/` 4 665,
  `src/progress/` 7 026, `src/story/templates/` 5 828.

## 4. Guiding principles (binding, agreed with the owner)

1. **Core:** exploring a large open world, plus mining, crafting and building. Combat is a
   regular part, not the main thing. The story is a frame: a clear goal, short texts.
2. **Progression is the heart.** The player starts small; XP, levels and unlocks build up
   over the whole chapter (recipes unlocked by level). The player grows stronger through
   better tools and weapons that are unlocked and crafted. What is too hard early becomes
   doable later. No new level-bonus system.
3. **Frequent success** (level-up, new recipe, chest, new place) at short intervals,
   through variety: several tasks open at once (hubs), mixed task types, tasks tied to
   places.
4. **Building** solves problems, appears as building tasks and as a base that grows over
   the chapter, with the existing kit only.
5. **Exploring:** the main path is marked on the map; secrets and side goals are not and
   are rewarded (chests, XP, materials).
6. **Combat:** camps guard places and materials; a few highlights.
7. **Length** about two hours for a first-time player, strictly checked (section 8).
8. **Alone and in a room** (owner, 2026-12-15; it replaces "single player"): Story 2 is
   playable in a room once story worlds can be shared (section 5a). Its pacing is proven
   for one player. Story 1 leaves the public list when Story 2 ships.

## 5. Decisions taken by the planning session

The owner asked for an autonomous plan. Each decision names its reason.

1. **Three parts:** **Story 2a** (engine and measurement, no content), **Story 2b**
   (content I: the site, every template, the first three chapters, unlisted), **Story 2c**
   (content II: the last chapters, secrets complete, pacing proof, the public listing).
   Reason: 2a's five additions need their own tests and cannot leak content; a two-hour
   chapter is 3–5 × Story 1b's authoring and must not share one session; the pacing
   criteria can only be proven on the whole book, so they close in 2c.
2. **Base generator 4 with natural camps on**, Balanced or Hilly terrain (site search).
   Reason: caves, shafts, loot chests, animal camps to hunt and tier-1/tier-2 hostile camps
   by ring are the open world the principles ask for, already balanced and proven by the
   adventure bot; Story 1's generator 2 without camps was an empty stage.
3. **Story 1 stays in the code, unlisted** (`listed: false` in 2c). Reason: saved story
   worlds name `story-1` and regenerate from it (generator 5); removing the entry would
   break them. It stays under Developer tools ("New story world") with its tests.
4. **Story id `story-2`**, neutral, so tests, scenario ids and branch names never name the
   chapter.
5. **The structure is a sequence of hubs:** 6–7 chapters of 4–6 tasks, each chapter tied to
   one region plus the base, with tasks of at least three kinds open together. One home
   base the player returns to and extends in at least four chapters.
6. **The chapter's own unlock table** (2a, 6.1): data-only extension of `Story.recipes`.
   Recorded as a deviation from "use the adventure's mechanism" (section 4 of the brief):
   `'adventureLevels'` hides the map until level 3 and moves the torch and the iron sword
   where this chapter cannot use them.
7. **The adventure's levels and XP sources stay** (7 levels, 0–460 XP; first finds; first
   crafts). The story's task XP is tuned against them (section 8, P2). No new level system.
8. **One new block** (Emberglass, a lit glass block, 6.5) and its recipe, unlocked late:
   a building reward for the top levels, where the adventure's unlocks run out (level 7
   gives only the iron block). No new tool tier, weapon or species: the ladder wood → stone →
   iron, spear and two swords is the progression, and a new tier would need a balance
   round.
9. **No device test** (testing principle). The owner's own play of Story 2 is the second
   calibration point of the factor; the next planning session records it.

## 5a. Rooms first (owner, 2026-12-15)

The owner asked for Story 2 to be playable in multiplayer and chose the order
**"story rooms first, then Story 2"**. Today no story world can be opened as a room: the
pause menu has no room panel (Kit 1), only `LocalSession` runs a story, and the room code
(`HostSession`, `ClientSession`, the protocol) knows no flags, triggers, signs, protected
areas or story chests.

- **A separate plan, "Story rooms"** (`docs/story-rooms-plan.md`, its own planning session,
  which first reads `sync/status.md` of the owner's `pi-infra` repository as the owner
  decisions require), makes story worlds shareable for every story, Story 1 included: the
  host runs the story step for every player, protection and story chests for guests'
  actions, flags, sign texts and notices to guests, `blockAt` far from the host, the room
  panel and joining, room specs, and what the Pi side needs. It is not part of Story 2.
- **Story 2a starts only after Story rooms is merged** (all three parts wait). Story 2a then
  reads the Story rooms report's "Decisions and deviations" first.
- **What Story 2 adds for rooms:** nothing in the engine. Its content follows the room
  rules of Story rooms and the content file's section 16; 2c adds one room spec (AC3.9).
- **The room rules Story 2's content must follow** (`docs/story-rooms-plan.md`, sections 4
  and 5, decided 2026-12-15):
  - A trigger holds when its whole condition holds for **at least one player** (each player
    evaluated with its own feet, inventory and level); `inArea`, `hasItem`, `level`,
    `feature` and `playerRing` are that player's. `all: [inArea, hasItem]` needs one player
    in the area holding the item.
  - **No `not` over a player leaf in a trigger** (`checkStory` refuses it); a camp's `while`
    reads world leaves only (flags, the book, `always`; `checkStory` refuses player leaves).
  - `protect` applies to the player who acts; a sign's text to the reader (only the reader
    sees the panel; its `sets` are the world's); a `say` shows once on every screen; a mark's
    `reveal` is shown per screen.
  - `blockAt` reads the cell wherever it is (also far from the host); a story chest is one
    chest for everyone; a flag task's notice names the finishing player.
  - A sign has at most `SIGN_TEXTS_MAX` (16) texts.
- **Pacing stays a single-player proof.** The bot plays alone; in a room the shared book
  counts everyone's work, so a group finishes sooner (roughly 45–75 minutes for 2–4
  players, an estimate) and fights are easier. Accepted: no scaling by player count (new
  balance work, out of scope). XP for finished tasks goes to everyone present, first finds
  and crafts to the actor; a secret chest belongs to whoever opens it first.

## 6. Story 2a – engine and measurement (no content)

All pure core unless named; every limit is a constant in `src/game/config.ts`.

### 6.1 A story's own unlock table

`Story.recipes` gains a third form beside `'all'` and `'adventureLevels'`:
`{ unlocks: RecipeUnlock[], features?: FeatureUnlock[] }` (the shapes of
`src/progress/tables.ts`; `{ level }` or `{ task: id ≥ 1000 }` of the story's book). A recipe
the table does not name is locked to the top level (stated, so a new recipe never opens in
an old story by accident); a feature not named opens at level 1. `storyTables` builds the
tables from it; `checkStory` refuses an unknown recipe or feature, a recipe named twice, a
level outside the adventure's levels, a task unlock naming no task of the book, and passes
the book through `checkTables` (the static progression and the light rule) as today.
`partialUnlocks` stays (a story may end before the top level). Unit tests; the test story
of 6.6 uses it.

### 6.2 The natural world in story worlds

- **Guard camps** on a story world whose base is generator 4 and whose `naturalCamps` is
  true: `hasGuards` and `GuardGrid` accept a `TerrainV5` over a `TerrainV4` (the base's
  shafts); a guard camp whose shaft lies inside a placement's box is dropped, like the
  base's places. Nothing changes for other worlds (`GUARD_CHECKSUMS_1337` unchanged).
- **`checkStory`** refuses a story camp of species 4 (it would have no chamber) and a
  `hunt` task of species 4 in a story without guard camps.
- **Map target:** a story task may carry `mapTarget` (as the adventure's tasks 27 and 30
  do); `checkStory` accepts `guardCamp` only where guard camps exist.
- **The bot** keeps away from natural hostile camps in story worlds (the adventure's
  `avoidHostile` rule for camps that are not the story's, outside a task that hunts their
  species), and plays a story `hunt` task of species 4 with the adventure's guard fight
  (`guardFight.ts`, the nearest guard camp).
- Test: a neutral base-4 test story (6.6): the guard camp exists, sleeps outside, the bot
  defeats it; the adventure bot slow tests pass unchanged.

### 6.3 The pacing measurement

- `StoryBotRun` gains a **timeline**: `{ ms, kind, detail }` in bot milliseconds for
  `taskDone`, `chapterDone`, `levelUp`, `unlocked` (recipes and features), `firstFind`,
  `storyChest` (the first take from each story chest), `said` (a notice) and `xp`; and
  `openTasks`: `{ ms, count }` at every change of the open chapter's open task count.
- `src/bot/pacing.ts` (pure): `pacingOf(run, tables)` gives total bot time, the level-up
  times, the success gaps (largest and median, start and end included), the share of bot
  time with at least 2 and at least 3 open tasks, the task kinds per chapter (6.3.1),
  building cells and building tasks per chapter, the tour length (straight distances
  between the places the bot reached for its tasks, in book order) and the largest distance
  from the start.
- **The player-time formula, stated once:** estimated player minutes =
  bot milliseconds × factor / 60 000, with `STORY_HUMAN_FACTOR_LOW` = 1.4 (Story 1's real
  data point) and `STORY_HUMAN_FACTOR_HIGH` = 2.5 (the adventure's planning value).
  `estimatedPlayerMinutes(botMs, factor)` is the only implementation; a unit test pins it
  with Story 1's numbers (214 000 ms → 5.0 min at 1.4, 8.9 min at 2.5) so a division can
  never pass again.
- `formatPacing` (Markdown) and `scripts/storyPacing.ts <story id>` print the report with
  the criteria of section 8 checked ([x] / [ ]); `src/bot/CLAUDE.md` names it.
- **6.3.1 Task kinds:** an adventure task's kind is its type (`mine`, `craft`, `place`,
  `store`, `hunt`, `reach` for both reach types); a flag task's kind is what the bot did for
  its flag: `read` (a sign), `reach` (`inArea`), `build` (`blockAt`), `chest` (`hasItem`
  from a story chest), else `story`.

### 6.4 Story scenarios mid-book

A story scenario may name `book: { openChapter }`: the story book's tasks of the chapters
before it are done, the player has their XP sum (hence the level), and the scenario's
`inventory` gives the tools of that point. `registry.test.ts` drops the refusal for story
scenarios with a book and checks the chapter exists in the story's book. Story 1b's
`story1-d` stays as it is.

### 6.5 Emberglass (a new block and recipe)

Block 28 `emberglass`, label "Emberglass": a full glass-like cube that emits block light
(level 14), breaks like glass (no tool class), yields itself; textures generated in
`src/render/textures/` (deterministic, pinned like the others; no copy of any existing
game's look). Item 28 (every placeable block is an item). Recipe 28 at the furnace:
4 glass + 1 iron ingot + 2 coal → 4 emberglass. The adventure's tables give recipe 28
`{ level: 7 }` (every recipe needs one unlock; nothing else in the adventure moves); the
Creative palette lists it. Ids appended (`blocks.test.ts`, `items.test.ts`,
`recipes.test.ts`). Light invariant tests with it; lab scenario `emberglass` (a few placed
at night, the recipe at a furnace). No save format change (a block id), no generator change.

### 6.6 Test story and scenarios

One neutral test story `kit-progress` ("Test story: progress"): base 4, natural camps on,
its own unlock table (6.1), a `hunt` of species 4 with `mapTarget: { kind: 'guardCamp' }`,
a `blockAt` build of at least six cells, a story chest, and three chapters. Its terrain
checksum is pinned (`TERRAIN_CHECKSUMS_KIT`); `runStoryBot('kit-progress')` completes; its
pacing report is computed in a unit test (shape and invariants, no tuning numbers).
Scenarios: `story-midbook` (a `kit-progress` point with `book` and `inventory`),
`emberglass`.

## 7. Story 2b and 2c – the chapter (spoiler-free)

- **Size (planning values; the content file is the source):** 6–7 chapters, 32–40 tasks,
  about 6 hubs, 10–14 templates, about 12 signs, 8–10 secret story chests and 1–2 main-path
  chests, 2 story camps plus the natural world, 8–10 map marks, 2 notices or more per
  chapter. Base generator 4, natural camps on, the chapter's own unlock table, start at
  level 1 with an empty inventory.
- **The site** (2b step 1): a `vite-node` script (`scripts/story2Site.ts`, from
  `scripts/story1Site.ts`) searches seeds against the content file's site criteria and
  takes **the first fit whose tour lies in the content file's range** — never the shortest
  (Story 1's mistake 4).
- **2b** places every template (so the terrain checksum is fixed once), builds chapters 1–3
  with their signs, chests and marks, proves them with the bot and keeps the story
  **unlisted**.
- **2c** builds the remaining chapters and every secret, tunes against section 8, lists
  `story-2`, unlists `story-1`, and delivers the playthrough spec, lab points and
  references.
- **Lab:** one scenario per hub (`story2-a` …), named and described neutrally, with `book`
  and `inventory` (6.4).

## 8. The numbers a chapter must meet (the pacing criteria)

All from the bot run on the story's fixed seed (`runStoryBot('story-2')`, Node, slow pass),
read by `pacingOf` (6.3); B is the bot's total time for the book. Each criterion says why
the number was chosen; together they fail a 5-minute and a 30-minute chapter, a single
chain and a chapter without progression.

| #   | Criterion                                                                                                                                                                                                                                                  | Why this number                                                                                                                                                          |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| P1  | **Length:** 1.4 · B ≥ 90 min and 2.5 · B ≤ 190 min, i.e. **B ∈ [3 860 s, 4 560 s]** (64.3–76 bot minutes)                                                                                                                                                  | A fast player (factor 1.4, measured) needs at least 1.5 hours; a slow one (2.5) at most about 3 hours; the middle factor (1.95) gives 125–148 minutes, "about two hours" |
| P2  | **Levels:** the top level (7) is reached, after 70 % and before 95 % of B; the first level-up before 8 % of B; no gap between level-ups (start included) above 22 % of B                                                                                   | Six level-ups evenly spread are 14 % apart; 22 % allows unevenness but no clumping; the top level late keeps progression alive to the end                                |
| P3  | **Unlocks:** at most 8 recipes open at the start; every level-up unlocks at least one recipe; every recipe the book needs opens by a level or a task of the book                                                                                           | Start small (Story 1's mistake 5); every level-up must be felt                                                                                                           |
| P4  | **Success gaps:** no stretch of bot time without a success event (6.3) above **240 s**; the median gap at most **90 s**                                                                                                                                    | 240 s is 5.6 minutes for a fast and 10 for a slow player; a success every ~2–4 player minutes on average                                                                 |
| P5  | **Hubs:** at least 2 open tasks during ≥ 75 % of B and at least 3 during ≥ 50 %; every chapter but the last has 4–6 tasks                                                                                                                                  | A strict chain has 1 open task 100 % of the time (Story 1's mistake 6); the last tasks of a chapter are short by design                                                  |
| P6  | **Variety:** at least 7 of the kinds of 6.3.1 in the book (the adventure has 7 task types); every chapter at least 3 kinds; never more than 2 tasks of the same kind in a row                                                                              | Mixed work instead of stacked tasks (principle 3)                                                                                                                        |
| P7  | **Building:** at least 5 building tasks (`build` or `place`, at least 40 cells together) in at least 4 chapters; the home base is built on in at least 4 chapters                                                                                          | Principle 4: building solves problems and the base grows                                                                                                                 |
| P8  | **Exploring:** the tour (6.3) at least **4 000 blocks**; the farthest place at least 350 from the start; places in at least 4 directions (quadrants) from the start                                                                                        | Two hours of a large world; Story 1's tour was 382; the outer places reach tier-2 country (ring 2 starts at 304)                                                         |
| P9  | **Secrets:** at least **8** story chests that no mark ever shows, each with a reward, each within 48 blocks of a main-path place, at least 3 that a level-1 player cannot sensibly take (in the dark, above a climb that needs building, or under a guard) | Principle 5; "too hard early, doable later" made testable                                                                                                                |
| P10 | **Combat:** at least 4 fight tasks (hunting hostiles), among them at least 2 highlights (a tier-2 group, a Cragkeeper); bot lowest health ≥ `BOT_MIN_HEALTH` (8), no death                                                                                 | Principle 6 with the adventure's safety rule                                                                                                                             |
| P11 | **The map:** every main-path place has a mark (or `mapTarget`) shown while its task is open; no secret ever has one                                                                                                                                        | Principle 5                                                                                                                                                              |
| P12 | **The bot completes** the book: no refusal, no death, light errors 0, the final flag set                                                                                                                                                                   | As Story 1 (AC2.5)                                                                                                                                                       |

A value outside its range is a finding: the session changes the content (distances,
counts, tasks, places; the content file's tuning order), **never the range**, and records
why. The criteria live in `src/story/story2/pacing.slow.test.ts` (2c) as assertions on
`pacingOf`, so the numbers cannot drift unnoticed.

## 9. Acceptance criteria

### Story 2a

- **AC1.1** Docs room first: every nested `CLAUDE.md` the part will touch is at ≤ 7 400
  bytes before other changes (pure moves to `docs/`, a pointer left); at the end every
  touched nested file ≤ 7 400, the root ≤ 24 000; `npm run docs:budget` passes.
- **AC1.2** Own unlock tables (6.1): `checkStory` refusals (unknown, twice, bad level, bad
  task) and the default rules (unnamed recipe at the top level, unnamed feature at level 1)
  in units; `kit-progress` starts with only its level-1 recipes and the map.
- **AC1.3** Guard camps in story worlds (6.2): present on a base-4 story world with natural
  camps, absent with them off or on other bases, absent under a placement; the refusals;
  `GUARD_CHECKSUMS_1337` and the adventure's camp checksums unchanged.
- **AC1.4** The bot (6.2): defeats the guard of `kit-progress`, never comes within a
  natural hostile camp's aggro radius outside a task that hunts its species (asserted over
  the run), no death, lowest health ≥ 8; `bot`, `botV3`, `botLoot` and `story` slow tests
  pass unchanged.
- **AC1.5** Pacing (6.3): `pacing.test.ts` on hand-made runs (gaps with start and end, open
  shares, kinds, tour, level-ups); the formula test with Story 1's numbers; the script
  prints the report for `kit-progress` and `story-1`.
- **AC1.6** Mid-book scenarios (6.4): `story-midbook` opens at its chapter with its level,
  recipes and inventory (spec); `registry.test.ts` checks the chapter.
- **AC1.7** Emberglass (6.5): ids pinned, recipe at the furnace, light level and the light
  invariant (unit), texture checksum, the `emberglass` scenario (spec, a reference
  screenshot at night, looked at).
- **AC1.8** `runStoryBot('kit-progress')` completes; every earlier story still completes
  (`story.slow.test.ts`); `checkStory` passes on every entry with no warning.
- **AC1.9** `docs/story-kit.md` documents 6.1–6.4 and the pacing report; the new specs pass
  `--repeat-each 3` locally.

### Story 2b

- **AC2.1** The site script and the seed (first fit in the tour range, numbers in the
  report's spoiler section); every template placed and round-tripped; `TERRAIN_CHECKSUMS_KIT`
  pins `story-2`; light 0 over the story's box; generator 5 cost ≤ 1.2 × the base.
- **AC2.2** Chapters 1–3 built from the content file; `checkStory` with no warning; texts
  within the limits, English, original names (the protected-names test of Story 1b).
- **AC2.3** Reachability: every main-path place of chapters 1–3 on foot (or by the building
  the task asks for) in the state the story has there; every secret of the content file
  placed and reachable (walk, or a dig or build the content file names), none marked.
- **AC2.4** The bot completes chapters 1–3: no refusal, no death, lowest health ≥ 8,
  light 0; their bot time within the content file's interim range and P4–P6 holding on
  that prefix (report).
- **AC2.5** Lab scenarios of hubs 1–3 open at their points (lab spec); names spoiler-free.
- **AC2.6** `story-2` is **not listed**; nothing in the menu changes.

### Story 2c

- **AC3.1** The whole book from the content file; `checkStory` with no warning; every
  secret placed; texts as AC2.2.
- **AC3.2** Pacing: `pacing.slow.test.ts` asserts P1–P12 on the bot run; the report gives
  the table of `formatPacing` (spoiler-free numbers above the line, task names below).
- **AC3.3** Reachability of every place and secret as AC2.3, for the whole chapter.
- **AC3.4** Listing: `story-2` `listed: true` with a blurb that promises "about two hours";
  `story-1` `listed: false`, still startable under Developer tools, its tests green;
  `e2e/storyMenu.spec.ts` lists exactly `story-2`; the reference `story-menu.png` updated and
  looked at.
- **AC3.5** A playthrough spec (`e2e/story2.spec.ts`): from the menu's "Start" through a
  reload (`save=1`) into chapter 2, then lab points into later hubs; every hub's build,
  read and chest step done with real actions at least once (teleports between places
  allowed where the content file says); **`@nightly` is not used** — the spec stays within a
  gate shard's budget by starting later hubs from their lab scenarios.
- **AC3.6** Lab scenarios of every hub open (lab spec); names and lines spoiler-free.
- **AC3.7** References of four chapter places by day and one at night (neutral names
  `story2-a.png` …), looked at and judged by eye.
- **AC3.8** Spoiler rule (section 12) held in the report, commits, PR, lab cards and blurb.
- **AC3.9** Rooms: a room spec (`e2e/mpStory2.spec.ts`, the delivery barrier of Test 1c)
  opens a lab point of Story 2 as a room with one guest; the guest's build fills a socket,
  the flag task finishes for both, the notice and the sign text reach the guest; the spec
  passes `--repeat-each 3` locally.

## 10. Test strategy (`docs/test-tiers.md`)

- **Unit (gate, ordinary pass):** unlock tables, guard camps in story worlds, the refusals,
  `pacing.ts` on hand-made runs and the formula, Emberglass ids, light and texture,
  `registry.test.ts`, `story-2`'s check and texts. Counters, never times.
- **Slow pass:** `story.slow.test.ts` (every test story incl. `kit-progress`),
  `src/bot/story2.slow.test.ts` (reachability, the bot's playthrough),
  `src/story/story2/pacing.slow.test.ts` (P1–P12), terrain and light of `story-2`
  (`storyGen.slow.test.ts`). The full bot run of a two-hour chapter is about 2.5 × the
  adventure's run (about 17 s for seed 1337 here): it must stay under 60 s; else the
  reachability and pacing tests share one run (a module-level cache).
- **Perf tier:** `gen.v5-vs-base` for `story-2` within 1.2 × the base (a base with caves
  and more templates); `story.step` with the chapter's triggers below 0.05 ms. Run once in
  2b and once in 2c.
- **Browser (gate):** `e2e/storyTools.spec.ts` or a new `e2e/storyProgress.spec.ts` (2a),
  `e2e/emberglass.spec.ts` (2a), `e2e/lab.spec.ts` / `e2e/labOpen.spec.ts`, `e2e/story2.spec.ts`
  and `e2e/story2Places.spec.ts` (2c), `e2e/storyMenu.spec.ts`. Waits on game state only,
  `--repeat-each 3` locally with `MC_CONTAINER_GPU_STALL=1`, shards rebalanced if a shard
  passes 15 minutes. No room spec.
- **References:** Emberglass at night (2a), the Story view (2c), chapter places (2c).

## 11. Implementation steps

Each step ends with `npm run check`, `npm run build`, the affected specs, a commit and a
push (hard rule 4).

### Story 2a (branch: the session's, else `story-2a-engine`; after Story rooms is merged)

1. Docs room (AC1.1) for `src/story/`, `src/bot/`, `src/scenarios/`, `src/progress/`,
   `src/guards/`, `src/world/` and any other nested file the part touches.
2. Own unlock tables (6.1, AC1.2).
3. Guard camps in story worlds and the bot's rules (6.2, AC1.3, AC1.4).
4. The timeline, `pacing.ts`, the formula, the script (6.3, AC1.5).
5. Story scenarios mid-book (6.4, AC1.6).
6. Emberglass (6.5, AC1.7).
7. `kit-progress`, its checksum, scenarios and bot proof (6.6, AC1.8).
8. `docs/story-kit.md`, nested files, the status row, the report (AC1.9).

### Story 2b (branch: the session's, else `story-2b-chapter`; after 2a is merged)

1. Read `docs/story-2-content.md`. Docs room. The site script; choose the seed (AC2.1).
2. Every template and its round trip; place them all; checksum, light, cost (AC2.1).
3. Chapters 1–3: areas, triggers, signs, chests, camps, marks, book, unlock table (AC2.2).
4. Reachability, secrets placed (AC2.3); the bot through chapter 3 and the interim pacing
   (AC2.4); tune.
5. Lab scenarios of hubs 1–3 (AC2.5); docs, status row, report.

### Story 2c (branch: the session's, else `story-2c-chapter`; after 2b is merged)

1. Read `docs/story-2-content.md` and `docs/story-2b-report.md` (both parts). Docs room.
2. The remaining chapters (AC3.1); the whole book's bot run.
3. Pacing: `pacing.slow.test.ts`; tune with the content file's order until P1–P12 hold
   (AC3.2); reachability (AC3.3).
4. Listing and the menu (AC3.4).
5. Lab scenarios, the playthrough spec (AC3.5, AC3.6).
6. References (AC3.7); docs, status row, report (AC3.8).

## 12. Spoiler rule

- **Spoiler-free:** this plan; the parts of the reports above the line "Spoilers below";
  pull request titles and descriptions above the same line; commit messages
  (`story-2: chapter 3 signs`, not what they say); lab card names and lines; the blurb;
  `CLAUDE.md` and the nested files (they say where content lives, never what it is); the
  status rows.
- **May hold content:** `docs/story-2-content.md`, `src/story/story2/`, its tests and
  specs, `scripts/story2Site.ts`, the reports' spoiler sections, reference screenshots
  (neutral names).
- A session that finds the content file wrong or unplayable fixes the content file and the
  data together and records the change in its report's spoiler section.

## 13. Risks and fallbacks

- **The chapter is too short** (P1 fails low). The content file's tuning order: distances
  within the site ranges first, then counts (never above 1.5 × the adventure's count for a
  task of the same type), then one more task in a chapter below 6, then a seventh chapter
  (a side hub). Never waiting, never a task that alone breaks P4.
- **Too long** (P1 high): the reverse order.
- **The bot cannot solve a building step** (a bridge or stair over a gap). The part may
  extend the bot's solver for an existing condition leaf (as Story 1b's entry dig), with a
  unit test; otherwise the content file redesigns the step.
- **Natural camps on the main path** (a hostile camp beside a place). The site criteria
  require a distance; the site script checks it with `CampPlanner`. Placements do not
  remove natural camps: a place too close to one moves, the camp stays.
- **Caves under templates.** Foundations fill down through air; a place must not open into
  a cave by accident: the site script rejects places with a cave cell within 6 below.
- **Fights too hard** (death, lowest health < 8): fewer enemies, more food in a main-path
  chest, the weapon unlock one level earlier; never a lower tier for a highlight.
- **The progression cannot be tuned** with the adventure's levels and task XP alone (P2).
  Fallback: first-craft XP overrides in the story's tables (data, `firstCraftOverrides`
  exists); a story level table stays out of scope.
- **Bot run time in Node** above 60 s: share one run across the slow tests (section 10).
- **Generator 5 cost over 1.2 ×** the base with a cave base: fewer or smaller templates
  (`keep` cells), measured in 2b.
- **Part size:** a part that runs out opens its pull request with unfinished criteria
  marked "not met". In 2b the bot through chapter 3 comes before scenarios; in 2c the
  pacing proof comes before the menu and references.
- **Fun is unproven.** Only the owner's play decides; the next planning session takes the
  impressions and the measured minutes.
- **Spoilers leak:** section 12; each session re-reads its PR description before opening it.

## 14. Out of scope (do not build)

New story kit tools (flag-driven block changes, giving items by trigger, a defeated-camp
condition, story-own species or keys, time conditions for camps, sign journals, more mark
symbols, water in templates, notice queues), a story level table or a level-bonus system,
new tool tiers, weapons or species, story camps of species 4, changes to generators 1–4 or
the adventure book (except recipe 28's unlock, 6.5), the room code for story worlds (the
Story rooms plan builds it), scaling enemies or tasks by player count, NPCs, branching
plots, sound, achievements.

## 15. Changes to the original scope

| Change                                                                                                                                           | Reason                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Three parts instead of "content separate from engine"** (2a engine, 2b/2c content)                                                             | A two-hour chapter is too much authoring for one session; pacing is provable only on the whole book (decision 1).                                         |
| **Small engine work beside the kit:** guard camps in base-4 story worlds, the bot's camp rules, the pacing measurement, mid-book story scenarios | None is a new story tool (no new condition, trigger or block change); each exposes an existing game system to stories or measures what the brief demands. |
| **Own unlock table** (data-only form of `recipes`)                                                                                               | Allowed by the brief as a deviation; `'adventureLevels'` hides the map and misplaces the torch and the iron sword (decision 6).                           |
| **One new block, Emberglass**                                                                                                                    | A late building reward where the adventure's unlocks end (decision 8).                                                                                    |
| **The length criterion is a band in bot time from two factors** (P1)                                                                             | The brief asks for a lower bound with 1.4 and an upper bound; one formula, pinned in a test.                                                              |
| **Base generator 4 with natural camps**                                                                                                          | The open world of principle 1 and the ring tiers of principle 2 already exist there (decision 2).                                                         |
| **Playable in a room; story rooms come first as their own plan** (owner, 2026-12-15)                                                             | The owner's request after this plan's first draft; the room work is generic for every story, so it is a plan of its own that Story 2 waits for (5a).      |

## 16. For the owner and for the Pi side

- To play: after Story 2c is merged, World menu → "Story" → the one card → "Start".
- **For the Pi side:** nothing from Story 2 itself. No save format, protocol, build variable
  or package change (a new block id is no format change). What rooms for story worlds need
  on the Pi side is the Story rooms plan's matter.

---

**⚠ Spoilers below / in `docs/story-2-content.md`.** This file holds none: everything about
the chapter (its world, places, people, puzzles, enemies, texts, the site criteria, the
book and the tuning order) is in `docs/story-2-content.md`, read only by Story 2b and 2c.
