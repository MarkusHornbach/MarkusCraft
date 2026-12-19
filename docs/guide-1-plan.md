# Guide 1 – guidance for every story, and the Story 2 touch-up (plan)

Planned with the owner on 2026-12-19. **This file is spoiler-free.** Every Story 2 detail
part B needs (task ids, places, cells, texts) is in `docs/guide-1-content.md`, below its own
spoiler-free head. Reports, commits, PR texts, lab card names and test names stay
spoiler-free as well.

The owner's labels **A1–A7** (part A: engine, UI, story kit, for every story) and **B2–B8**
(part B: Story 2 only) are used below. Numbers missing from these lists are items the owner
dropped. Do not bring them back.

**Three implementation parts.** Each part has its own session, branch, pull request and
report, and each report ends with "For the Pi side":

| Part         | Owner's part | Items                                         | Report                    | Starts from                     |
| ------------ | ------------ | --------------------------------------------- | ------------------------- | ------------------------------- |
| **Guide 1a** | A, first     | A1, A2, A3 (tracking and notices), A5, ending | `docs/guide-1a-report.md` | the plan branch                 |
| **Guide 1b** | A, second    | A3 (direction), A4, A6, A7                    | `docs/guide-1b-report.md` | `main` after Guide 1a is merged |
| **Guide 1c** | B            | B2, B3, B4, B5, B6, B8                        | `docs/guide-1c-report.md` | `main` after Guide 1b is merged |

Read before starting a part: `CLAUDE.md`, `docs/story-kit.md`, `src/story/CLAUDE.md`,
`src/story/templates/CLAUDE.md`, `src/radar/layers/CLAUDE.md`, `src/progress/CLAUDE.md`,
`src/ui/CLAUDE.md`, `src/input/CLAUDE.md`, `e2e/CLAUDE.md`, `docs/test-tiers.md`, and the
"Decisions and deviations" of `docs/polish-4b-report.md` and `docs/polish-5-report.md`.
Guide 1b also reads `docs/map-1b-report.md` and `src/render/CLAUDE.md`. Guide 1c reads
`docs/story-2-content.md`, `docs/guide-1-content.md` and `src/story/story2/`, and the
reports of 1a and 1b.

The sessions are autonomous (hard rule 3). Where this plan leaves a detail open, choose the
simplest option that fits it, and record it in the part's report under "Decisions and
deviations". Test titles name their criterion ("Guide 1a AC2.3").

## 1. Goal

The owner played Story 2 to the end and did not feel guided. A new task or chapter said
nothing, hints were hidden in a sign, several tasks did not say where, what or how, map
flags showed up long before they were needed, a rare animal could not be found, one window
of a building task could not be reached, and the end of the story was not marked.

**The owner's principles for guidance:** the player is guided but never forced, may do other
things at any time, and must **always** feel that they improve and move forward (can do
more, sees more, gets stronger). Map elements show up only when the player needs them.

After Guide 1, for **every** story book (a future Story 3 included):

- A new chapter opens a panel with its introduction. The newly tracked task shows a notice:
  its title and one sentence on what to do.
- The quest book (the Tasks tab) has a page per chapter with its introduction. Each task
  has a description and a hint button with three levels. Opened hints are remembered.
- One recommended task is tracked automatically. The player may track another one, or do
  something else, at any time. The tracker shows the direction and distance of the tracked
  task's place.
- The map shows story flags only while their task is tracked. It shows a target for every
  tracked hunt (even when the animals are far away) and for every tracked building task.
- Building sites are visible in the world as see-through "ghost" blocks until they are
  filled, and a build task counts its filled cells ("Stone bricks 5 / 12").
- An automatic check proves that every build cell of every story is free and reachable.
- A finished book shows its ending in the same panel.
- Throwing an item into the trash always asks first (every game mode, keyboard, touch, pad).

Then Story 2 uses all of this: the blocked window is fixed, its building tasks name place,
block and amount, the missing help is written, the rare animal's hunt points to a camp, the
far chapter flag waits until its task is tracked, and the story has an ending.

## 2. Hard constraints (all parts)

- **Data-driven, no Story 2 special case in parts A** (Guide 1a, 1b). Every new behaviour is
  a general rule or optional book or story data. A test story (`kit-guide`, 1a step 1) proves it.
- **Adventure, Creative and Story 1 worlds keep working.** No save format change
  (`SAVE_FORMAT_VERSION` stays 8), no generator change, no change of the Adventure book's
  tables or of Story 1's data. Where the Adventure's or Story 1's behaviour changes on
  purpose (the trash confirmation, the tracker's direction, a hunt target in Story 1), the
  report names it.
- **Story 2 may change freely in Guide 1c** (the owner finished it): templates, placements,
  chapters, flags. Raise its `version` and set `resetBelow` so stored worlds ask for a
  restart. No other story's version changes.
- **Rooms:** story worlds still play in rooms. New actions pass the host like every action.
  Guests see notices, panels and the quest book. The guest map stays out of scope (Lab 2).
  Host and guests run the same build (`hello` enforces it).
- **Action layer:** the hint press is an action (`session.submit`), its flag is written by the
  story runner, never by the UI (`pipeline.test.ts` extended). The trash confirmation is UI
  only: the `discard` action is unchanged.
- **Writing rule for all new texts** (notices, descriptions, hints, intros, the ending, sign
  lines): simple English (about A2–B1 level), short sentences, common words. Section 6.6
  makes it testable. Old texts that are not rewritten stay as they are.
- **Gate deterministic, the story bot solves every story.** Root `CLAUDE.md` ≤ 25 000 bytes,
  nested files ≤ 8 000. Each part first moves text out of the nested files it will touch
  until each is ≤ 7 400 bytes. Only the current state stays in the docs.
- Hard rule 1: no third-party names or assets. All visuals are drawn by code.

## 3. Findings of the planning session

- **Nightly** (#70, run 2026-12-19 10:24 UTC, `60f381d`): no failing tests. The gate row says
  "failure (#907)": a timeout in `mpMenus` AC7.5, which Polish 5 fixed (300 s). Run 914 on
  `main` (`12e3bdd`) is green. Two red `main` runs (#893 `mpFigure` AC12.4, #907) were
  timeouts on a slow runner day, not regressions. **One quarantine candidate:**
  `e2e/radarPlaces.spec.ts` › Phase 8B2b "Radar circle size" (flaky 3 times in 7 days).
  Guide 1a's first commit quarantines it (`docs/test-tiers.md`, "Session rule").
  `tests/quarantine.json` is empty. The nightly is on (the issue is from today).
- **Notices today:** a trigger's `say` (≤ 80 characters) and the progress notice queue
  (`PROGRESS_NOTICE_MS` 3 000, `noticeTexts`). The progress outcomes already report
  `taskDone` and `chapterDone`; nothing announces what opens.
- **Tasks have a label only.** Chapters have a title. Text a player can read lives in signs
  (8 lines of 48, 280 characters). Polish 4b's tiered hints are a chain of triggers and
  flags on Story 2's start sign (`src/story/story2/hints.ts`, `e2e/storyHints.spec.ts`).
  They hold three hint texts for every Story 2 task but one.
- **Tracking:** `trackedTask` already falls back to the first open task in table order and
  moves on when the chosen task is done (Polish 2). Each player tracks its own task (`track`
  in the `PlayerRecord`).
- **Marks:** `StoryMark` has `reveal` (a condition) only. Story 2's marks use "chapter
  reached and not yet done", so a far flag shows for a whole chapter.
- **Task targets:** `MapTargetKind` is `hostileCamp` (natural camps, ring ≤ 1) or
  `guardCamp`. Hunts of other species have no target, and story camps are never a target.
  The `target` layer is forced while the tracked task has one (`hasTarget`).
- **Building tasks** are flag tasks whose flag a trigger sets on an `all` of `blockAt` leaves.
  The cells and block ids are in the data, so sites, counts and checks can be derived
  without new story data.
- **The blocked window (a class of bug):** a build cell whose every face is covered (an
  inner wall of the same template on one side, leaves of a base-terrain tree outside the
  template's footprint on the other) cannot take a block: no ray reaches it. Neither
  `checkStory` nor any test looks at the world around a build cell.
- **The trash:** the inventory's bin calls `Game`'s `onDiscard`, which submits `discard`
  at once (`src/game/Game.ts`). The bot submits `discard` directly.
- **Docs room:** root `CLAUDE.md` 24 468 bytes before this plan. This session moves the status
  rows Test 1a–Kit 1b to `docs/architecture.md`. Nested files near the limit that the parts
  touch: `src/progress/` 7 900, `src/radar/layers/` 7 723, `src/story/` 7 283, `src/ui/` 7 207,
  `src/input/` 7 982.

## 4. Decisions taken with the owner

1. **Adventure: engine only.** The new fields are optional. The Adventure gets no new texts;
   its notices show the title only and its quest book has no hint button.
2. **Chapter intro: a closable panel** over the running game (not paused, also in rooms),
   like the sign panel, readable again in the quest book.
3. **New-task notice: only the tracked task.** The chapter panel lists all new tasks by title.
   The notice line shows the newly tracked task (title and one sentence) each time the
   tracked task changes.
4. **Hints: on demand, remembered.** Each press opens the next level at once. Opened levels are
   stored as world flags (no save format change), shared in a room. Only story books have hints.
5. **Start-sign hints are removed** in Guide 1c. Their texts move into the task hints;
   `docs/story-kit.md` drops the recipe. The sign points to the quest book.
6. **Map layers that follow tasks in story worlds:** story marks, building-site targets, task
   targets (hunts, guard camps) and animal camps. Tool layers stay as they are: ores, caves,
   shafts, chests, danger zones, borders, spawn.
7. **Animal camp layers keep Polish 5's rule** (they appear with the chapter of the first hunt
   of the species and stay). Guide 1 adds the forced target while a hunt is tracked.
8. **Marks belong to tasks and show while their task is tracked** (default), or optionally
   while it is open. Story 2 uses "tracked" for all its marks.
9. **Building sites are ghost blocks** (drawn only, derived from `blockAt` data).
10. **Build tasks count their cells** ("Stone bricks 5 / 12", derived, nothing saved).
11. **Direction: the tracker line adds direction and distance** of the tracked task's place
    ("· NE 240"). The radar circle's rim arrow stays.
12. **The ending is general:** an optional `ending` text per story book, shown in the chapter
    panel once the book is complete, kept as the quest book's last page.
13. **Part A is split into two sessions** (Guide 1a texts and screens, Guide 1b map and sites);
    part B is one session after them.

Already decided in the brief (not asked again): A1 announcements, A2 quest book, A3 guidance
without force, A5 trash confirmation.

## 5. Changes to the original scope

| Change                                                                                                                        | Reason                                                                                                                                |
| ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Part A split into Guide 1a and 1b**, part B is Guide 1c                                                                     | Part A is too large for one session (new data, a panel, a quest book, an action, map rules, a renderer, a world check). Owner agreed. |
| **The ending (B8) becomes a general book field in part A**; part B only writes Story 2's text                                 | A future story gets it for free; the panel already exists (owner).                                                                    |
| **Build tasks show a derived cell count** ("Stone bricks 5 / 12") in the tracker, quest line and quest book                   | Planning session's idea for "always feel progress"; it also names block and amount for every story without new data (owner).          |
| **Direction and distance in the tracker line** as the direction hint                                                          | Works on phone, pad and PC, even with a small radar circle (owner).                                                                   |
| **Only the tracked task gets a notice**; the chapter panel lists the others                                                   | Avoids a queue of up to six notices on every chapter (owner).                                                                         |
| **Hint levels are remembered as world flags**                                                                                 | No save format change; a room shares them (owner).                                                                                    |
| **The Adventure gets no new texts**                                                                                           | Keeps part A in scope; the fields are optional (owner).                                                                               |
| **Animal layers keep Polish 5's rule**; "map only when needed" applies to marks, sites, targets                               | The owner's Polish 5 choice (animals findable for food later) stands; tool layers are "sees more" and keep the player safe (owner).   |
| **Marks become task-bound, shown while tracked** (default), not only the far chapter flag                                     | One general rule, one goal on the map at a time (owner).                                                                              |
| **The start-sign hint chain is removed** in Guide 1c                                                                          | The quest book replaces it; one place for hints (owner).                                                                              |
| **Implicit targets for hunt and build tasks exist in story worlds only**                                                      | The Adventure's map stays as it is; Story 1 gains a hunt target (named in the report). Planning session, within decision 6.           |
| **The chapter panel waits while the player is in a fight** (hurt in the last few seconds, or a hostile creature hunting them) | "Never forced": a panel must not cover the screen in a fight. Planning session's detail.                                              |

## 6. Guide 1a – texts and screens (A1, A2, A3 tracking, A5, ending)

Branch: the session's assigned branch. The PR carries this plan.

### 6.1 Step 0: nightly and docs room

- Quarantine `e2e/radarPlaces.spec.ts` › "Radar circle size" (one commit
  `tests: quarantine <test>`, issue table and report as `docs/test-tiers.md` says), unless the
  nightly has meanwhile cleared it.
- Move text out of `src/progress/CLAUDE.md`, `src/story/CLAUDE.md`, `src/ui/CLAUDE.md` and
  `src/input/CLAUDE.md` (pure moves to `docs/`, a pointer left) until each is ≤ 7 400 bytes.

### 6.2 Step 1: book texts (data, checks, test story)

- **`Chapter`** gains `intro?: string`. **`Task`** gains `about?: string` (the description) and
  `hints?: readonly [string, string, string]` (rough, more exact, exact). **A story book**
  gains `ending?: string`. All are table data in `src/progress/tables.ts` and the story's
  `book`. They are never saved.
- **Limits** (constants in `src/game/config.ts`): `intro` and `ending` ≤ `GUIDE_LONG_MAX` 400
  characters; `about` ≤ `GUIDE_ABOUT_MAX` 200; its first sentence (up to the first `.`, `!` or
  `?`) ≤ `GUIDE_NOTICE_MAX` 90, because the notice shows it; each hint ≤ `GUIDE_HINT_MAX` 200.
  Printable characters, no line breaks: the screens wrap the text.
- **Checks:** `checkTables` refuses a text over its limit, a blank text or control characters,
  for any book. `checkStory` refuses hints in a book that has no `about` for the same task,
  and any story flag that starts with `guide.` (reserved, 6.5).
- **Test story `kit-guide`** (neutral, `src/story/testStories.ts`): base generator 4 with
  natural camps, two chapters with intros, every task with `about` and hints, an `ending`, a
  build task of at least six cells (`blockAt` under `all`), a hunt task of an animal species,
  a task-bound mark (1b uses it) and a flag task reached on foot. Terrain checksum pinned,
  `runStoryBot('kit-guide')` completes. Its texts follow the writing rule (6.6).

### 6.3 Step 2: the chapter panel and the ending

- **`GuidePanel`** (`src/ui/`; it may share code with `SignPanel`): a title, the wrapped text,
  for a chapter the list of its task titles, and "Close". It lies over the running game and
  never pauses it. It frees the mouse, hides the HUD and covers the touch controls like the
  sign panel. It closes with Esc, E, B, the browser's Back, "Close" or a click outside. On
  640 × 360, `GUIDE_LONG_MAX` text and six task titles fit without scrolling.
- **When it opens:** when a progress step opens a chapter that has an `intro` (the
  `chapterDone` outcome of the chapter before), and for the first chapter when a story world
  is newly created. Never on a load. When the book completes and has an `ending`, it opens
  with the ending (title: the story's name). In a room, each screen opens it from the
  outcomes it rebuilds (`outcomesOfBook`).
- **Not in a fight:** while the player took damage in the last `GUIDE_PANEL_CALM_MS` (4 000) of
  simulation time, or a hostile creature is aggroed on them, the panel waits. It opens as soon
  as that ends, as long as the world is still open. Meanwhile the notice line shows
  "New chapter: <title>".
- A world with no `intro` and no `ending` (the Adventure, Story 1) shows no panel. The existing
  notices ("Chapter done: …") stay unchanged.

### 6.4 Step 3: the tracked task's notice (A1, A3)

- The recommended task is the first open task of the open chapter in table order (today's
  `trackedTask` fallback). A player's own choice stays until that task is done, then the
  tracker falls back as today. No new record field.
- **Whenever the task the tracker shows changes** (a task done, a chapter opened, the player
  picked another, a world created), the notice line shows "<title> – <first sentence of
  about>", or the title alone when there is no `about`. Not on a load, and not when only the
  count changes. In a room each player sees its own.
- Order with other notices: after the progress notices of the same step, in the same queue.

### 6.5 Step 4: the quest book (A2)

- **The Tasks tab** (`TasksTab.ts`) keeps its rows, row heights and the tracking press. It adds:
  - **A detail area** under the rows, of fixed height, showing the selected task: its title,
    its `about`, and for story books a button "Hint (1 of 3)", then "(2 of 3)", "(3 of 3)".
    The opened hints are listed under it, levels in order. After level 3 the button is gone.
    Pressing an open row tracks it as today and selects it. Pressing a done row of the open
    chapter selects it without tracking. Pressing the detail area's button never tracks.
  - **Chapter pages:** the open chapter's title and every folded line of a finished chapter
    become buttons. Each opens the `GuidePanel` with that chapter's intro and task titles, and
    for finished chapters each task's `about`. With a complete book, a last line "Ending" opens
    the ending. They are buttons only where an `intro` or `ending` exists.
- **The hint action** `{ kind: 'hint', task }` (`src/actions/`, both modes, story worlds only):
  accepted when the task's chapter is reached, the task has hints, and a level is still closed.
  It opens the next level: the story runner sets the flag `guide.hint.<task>.<level>` and
  reports it through `onFlags`, like a sign's `sets`. Refusals: `invalid` (no story world, no
  hints, a task outside the book), `locked` (chapter not reached), `done` (all three open).
  These are new reasons only if the existing set has no fitting one (`src/actions/CLAUDE.md`).
  The action's decoder is strict (`protocol.test.ts`). In a room the host applies it, so
  everyone sees the opened level.
- **Flags:** `guide.*` flags are written only by the hint path (`pipeline.test.ts`). No trigger,
  sign or condition may read them (`checkStory`). They count against `FLAGS_MAX` (Story 2 needs
  at most 108).
- Pad and touch: the button and chapter lines take part in the focus system. Rows on touch are
  at least 32 px high. The right stick and a finger scroll the tab as today.

### 6.6 Step 5: the writing rule as a test

`src/story/plainText.ts` (pure): `plainTextIssues(text)` lists sentences of more than
`PLAIN_SENTENCE_WORDS` (15) words and lower-case words longer than `PLAIN_WORD_LETTERS` (12)
letters. Capitalized words are names and pass. `kit-guide`'s texts have no issues. Guide 1c
applies it to every text it writes or changes.

### 6.7 Step 6: the trash asks first (A5)

- Every path that ends in `discard` from the UI (the inventory's bin by click, tap, drag or pad,
  in Adventure and Creative, in every tab or screen that has a bin) first opens a small
  confirmation: "Throw away 12 Stone?" with "Throw away" and "Keep". "Keep" has the focus. Enter
  or the pad's A confirms the focused button; Esc, the pad's B or a click outside keeps the item.
  A single item asks too. The slot shown is the one that will be discarded: if the slot changes
  while the dialog is open (an item picked up, a room message), the dialog closes and nothing is
  thrown away.
- The `discard` action and the bot are unchanged.

### 6.8 Step 7: lab, docs and report

- Lab scenario `guide-quest` (`kit-guide`, mid-book, the last task of chapter 1 one action from
  done): finishing it opens the panel, the quest book shows intro, description and hints.
- Docs: `docs/story-kit.md` ("Guiding the player": the fields, limits, the writing rule, the
  panel, the notice; the tiered sign recipe marked as replaced), `src/progress/CLAUDE.md`
  (fields, tracking notice), `src/ui/CLAUDE.md` (panel, quest book, trash dialog),
  `src/actions/CLAUDE.md` (the hint action), `src/story/CLAUDE.md` (`guide.` flags),
  `docs/testing.md` (lab), the status row, `docs/guide-1a-report.md` with "For the Pi side".

### 6.9 Acceptance criteria Guide 1a

- **AC1.1** `checkTables` and `checkStory` refuse every text limit and rule of 6.2 (unit tests);
  every story in `STORIES` and the Adventure tables pass with no warning.
- **AC1.2** `kit-guide`: `checkStory` clean, terrain checksum pinned, the story bot completes it
  with `verifyLight()` 0.
- **AC2.1** The panel opens when a chapter with an intro opens (browser spec on `guide-quest`),
  shows title, intro and task titles, and closes with Esc, "Close", a click outside and the pad's
  B. The game runs while it is open (simulation steps advance).
- **AC2.2** The panel opens for the first chapter of a newly created story world, and never on a
  reload of that world (spec with `save=1`).
- **AC2.3** While hurt or aggroed the panel waits and "New chapter: …" shows; it opens once calm
  (unit test of the pure decision, plus one spec step with the test API).
- **AC2.4** Completing `kit-guide` opens the ending; the Tasks tab's "Ending" line opens it again.
- **AC2.5** At 640 × 360 a 400-character intro with six task titles shows without scrolling
  (spec, reference `guide-panel-touch.png`, looked at).
- **AC3.1** A change of the shown task (done, chapter opened, picked, world created) shows
  "<title> – <sentence>" once; a reload or a count change shows nothing (unit test on the pure
  rule, spec step).
- **AC3.2** Adventure: the notice shows the title alone; every other Adventure notice is unchanged
  (unit test over `noticeTexts`).
- **AC4.1** The Tasks tab: selecting an open row tracks and shows its detail; a done row shows its
  detail without tracking; row heights and order do not change (existing tests plus new ones).
- **AC4.2** The hint button opens levels 1, 2, 3 in order, then disappears; after a reload the
  opened levels are still shown (spec with `save=1`).
- **AC4.3** `hint` action: accepted and refused cases (unit tests); `applyAction` stays pure; the
  flag is written only through the story runner (`pipeline.test.ts`); the decoder refuses bad
  fields (`protocol.test.ts`).
- **AC4.4** Rooms: a guest's hint press opens the level for host and guest; the chapter panel opens
  on the guest when the host finishes a chapter (`mpStory.spec.ts` or a new room spec, the delivery
  barrier, no sleeps).
- **AC4.5** Adventure and Story 1: no hint button, no panel, no chapter page buttons (spec).
- **AC5.1** `plainTextIssues` (unit tests: long sentence, long word, capitalized name passes);
  `kit-guide`'s texts have none.
- **AC6.1** The bin asks for a single item and for a stack, with keyboard, touch and pad, in
  Adventure and Creative; "Keep" leaves the slot unchanged, "Throw away" empties it (spec, with
  the existing inventory specs passing).
- **AC6.2** A slot that changes while the dialog is open closes it and keeps the items (spec).
- **AC7.1** Lab scenario `guide-quest` opens (`labOpen` spec).
- **AC7.2** References of the Tasks tab and the inventory are regenerated where they changed and
  looked at; `npm run check`, `npm run build`, the docs budget and the specs of section 9 pass;
  new or changed specs pass `--repeat-each 3`.

## 7. Guide 1b – map and building sites (A3 direction, A4, A6, A7)

Branch: the session's assigned branch, from `main` after Guide 1a is merged.

### 7.1 Step 0: docs room

Move text out of `src/radar/layers/CLAUDE.md`, `src/story/templates/CLAUDE.md`,
`src/render/CLAUDE.md` and any other nested file this part touches until each is ≤ 7 400 bytes.

### 7.2 Step 1: building sites as data (pure)

- `buildSitesOf(story)` (`src/story/`): for every flag task, the triggers that set its flag, and in
  their `when` every `blockAt` leaf (at any depth under `all`): the cells and the wanted block
  id, in the order listed. Cached per story. A flag task whose flag no `blockAt` trigger sets has
  no site.
- `siteCount(site, blocks)` → `{ filled, total, block } | null`: null while any of the site's
  chunks is not loaded.
- The tracker, the quest line and the quest book's detail area show a build task as
  "<label> · <block name> <filled> / <total>" while the count is known, else "–" as today. In
  rooms each screen counts from its own loaded chunks.

### 7.3 Step 2: ghost blocks (A6, render only)

- For every open build task of the open chapter, each empty socket within `GHOST_RANGE` (32)
  blocks of the camera is drawn as a see-through cube of the wanted block's texture
  (`GHOST_ALPHA` 0.35) with a thin outline, at a fixed brightness (visible at night). A filled
  socket (any block, or the wanted one: the wanted one ends it) is not drawn. At most
  `GHOST_MAX` (64) cubes, nearest first.
- Never stored and never a world block: no raycast hits it, no light changes, `verifyLight()`
  unchanged. Rebuilt only when the open tasks, the loaded chunks or a socket's block change.
- Feel values are constants in `src/game/config.ts`, named in the report, no device test.

### 7.4 Step 3: marks bound to tasks (A4)

- `StoryMark` gains `tasks?: readonly number[]` and `show?: 'tracked' | 'open'` (default
  `'tracked'`); `reveal` becomes optional. A mark with `tasks` shows while one of them is the
  tracked task (or, with `'open'`, an open task of the open chapter), and, if it also has a
  `reveal`, while that holds too. A mark with neither `tasks` nor `reveal` is refused.
- `checkStory`: unknown task ids, `show` without `tasks`. Marks without `tasks` keep their old
  meaning (Story 1 and the test stories unchanged).
- The map context gains the tracked task's id where it is not there yet.

### 7.5 Step 4: targets for hunts and building sites (A4, story worlds)

- New `MapTargetKind` **`huntCamp`**: the nearest camp of the hunt task's species within
  `MAP_TARGET_RADIUS` (512): the planner's natural camps of that species and the story's camps
  that hold now. **`buildSite`**: the nearest empty socket of the task's site.
- **Implicit in story worlds** (generator 5): a tracked `hunt` task without `mapTarget` gets
  `huntCamp`; a tracked build task without a task-bound mark gets `buildSite`. Explicit
  `mapTarget`s keep their kind. The Adventure is unchanged (no implicit targets).
- The `target` layer shows it as today (forced, priority 0, a rim arrow with the distance
  beyond the zoom). `TargetCache` caches per 16-block square as today. With no camp in range,
  nothing shows (as today), and the report measures, for each story's hunts, the distance from
  the task's expected place to the nearest camp.
- `checkTables` accepts the two kinds; `checkStory` refuses `buildSite` on a task without a site.

### 7.6 Step 5: direction in the tracker (A3)

When the tracked task has a place (its shown mark, else its target), the tracker and the quest
line add " · <dir> <distance>": eight directions from the player's feet (N is −z, as on the map),
distance in blocks, rounded to 10 above 50. Nothing within `GUIDE_NEAR` (6) blocks. The label is
cut first, so the direction stays visible. This applies in every world with a place (the
Adventure's two target tasks included; named in the report).

### 7.7 Step 6: the socket check (A7)

- `checkSockets(story, blocks)` (pure, `src/story/sockets.ts`) on the generated world of a story
  (generator 5: base terrain, trees, overlay), for every `blockAt` cell of every trigger and sign:
  1. the cell is not solid at the start (air, or a block that the place action replaces);
  2. it has at least one solid neighbour to place against;
  3. **it can be reached:** from some standable cell (feet on a solid block, two cells of air)
     whose eye lies within `REACH`, a ray through air enters the socket through one of its faces
     (the game's own raycast). The number of such faces is reported per cell.
     Problems name the story, marker and the blocking cell (for example a leaf block or a wall).
- `src/story/sockets.slow.test.ts` runs it for every entry of `STORIES`; each must have no
  problem. A fixture story with a walled-in socket and one covered by base-terrain leaves outside
  the template's footprint is refused, naming the blocking cells.
- Protection is ignored by the check (a protected socket opens by the story's flags).
- `docs/story-kit.md` states the rule for template authors: keep the cell in front of and behind
  every socket free, and clear base trees near sockets (the check finds them).

### 7.8 Step 7: lab, docs and report

- Lab scenario `guide-sites` (`kit-guide`, its build chapter open, the site within view, the hunt
  task tracked with its camp beyond the zoom): ghost blocks, the count, the target and the
  tracker's direction at once.
- Docs: `docs/story-kit.md` (task-bound marks, implicit targets, sites and ghost blocks, the
  socket rule), `src/radar/layers/CLAUDE.md`, `src/story/templates/CLAUDE.md`,
  `src/render/CLAUDE.md`, the status row, `docs/guide-1b-report.md` with "For the Pi side".

### 7.9 Acceptance criteria Guide 1b

- **AC1.1** `buildSitesOf` finds every site of `kit-guide` and Story 2 with its cells, order and
  block; `siteCount` counts filled cells and is null for an unloaded chunk (unit tests).
- **AC1.2** The tracker shows "<label> · <block> 3 / 6" after three cells are placed in
  `guide-sites`, and the task finishes on the sixth (spec).
- **AC2.1** Ghost blocks: in `guide-sites` the empty sockets are drawn and placing a block into
  one removes its ghost (spec reading `getState()` ghost list, plus reference `guide-sites.png`
  by day and `guide-sites-night.png`, looked at); `verifyLight()` is 0 and a raycast through a
  ghost hits what lies behind it (unit and spec).
- **AC3.1** Marks: a `'tracked'` mark shows only while its task is tracked, a `'open'` mark while
  its task is open; marks without `tasks` behave as before (`mapItems.test.ts`); `checkStory`
  refusals (unit).
- **AC3.2** Switching the tracked task in the quest book switches the shown mark (spec).
- **AC4.1** `huntCamp` finds the nearest natural or holding story camp of the species, also beyond
  the map zoom (a rim arrow with the distance), and `buildSite` the nearest empty socket
  (`targets.test.ts`); Adventure: `layerStates` and targets for every chapter equal those before
  this part (unit test as Polish 5's AC1.2).
- **AC4.2** `guide-sites` with the hunt tracked: the target layer is forced and shows a rim arrow;
  after tracking the build task it points at the site (spec).
- **AC5.1** The direction text: eight directions, rounding, the near rule, the cut label (unit);
  the tracker shows it in `guide-sites` (spec).
- **AC6.1** `checkSockets`: every story in `STORIES` passes; the fixture's walled-in and leaf-covered
  sockets are refused with the blocking cell named (slow unit test).
- **AC7.1** Lab scenario `guide-sites` opens (`labOpen` spec); references regenerated where they
  changed and looked at; `npm run check`, `npm run build`, the docs budget and the specs of
  section 9 pass; new or changed specs pass `--repeat-each 3`.

## 8. Guide 1c – Story 2 (B2, B3, B4, B5, B6, B8)

Branch: the session's assigned branch, from `main` after Guide 1b is merged. All content
(which cells, which texts) is in `docs/guide-1-content.md`.

### 8.1 Steps

1. **Version and restart.** Story 2's `version` goes up by one and `resetBelow` is set to it.
   Stored Story 2 worlds show "Story updated – restart needed".
2. **B2, the blocked window:** fix the template and its surroundings as the content file says, so
   that the socket check (A7) passes and every window cell can be filled **from inside and from
   outside** (at least two reachable faces each). The terrain checksum of `story-2` is re-pinned
   with the reason.
3. **B3, the building tasks:** every build task of the hold gets an `about` that names the place,
   the block and the amount, and hints. Their sites, ghost blocks and counts come from Guide 1b.
4. **B4, the missing help:** `about` and three hint levels for the tasks the content file names
   (the hostile camp on the ridge, the south wall, the rare animal hunt), with exact places.
5. **Texts for the whole book:** an `intro` for every chapter, an `about` for every task, hints for
   every task (moved from the start sign where unchanged, written new where the content file
   says), and the `ending` (B8, a few short lines). Every new or changed text passes
   `plainTextIssues`; moved texts that are not changed stay as they are.
6. **Remove the start-sign hint chain:** `hints.ts`'s triggers and flags go; the start sign keeps
   its story text with one line pointing to the quest book; `e2e/storyHints.spec.ts` is replaced
   by quest book checks. The old final notice is replaced by the ending (B8).
7. **B5, B6, marks:** every Story 2 mark gets `tasks` with the default `'tracked'`; the far chapter
   flag shows only while its task is tracked; the rare animal hunt has its implicit `huntCamp`
   target (no camp change, no generator change).
8. **Bot, lab and docs:** the story bot completes the book; lab points that start at a changed task
   are updated, and one new point starts at the window task; docs and
   `docs/guide-1c-report.md` with "For the Pi side".

### 8.2 Acceptance criteria Guide 1c

- **AC1.1** `story-2`'s version is raised with `resetBelow`; a world of the old version is listed as
  "restart needed" and "Restart" makes a new one (unit test on the meta).
- **AC2.1** `checkSockets` passes for `story-2`; each window cell has at least two reachable faces,
  one from inside the hold and one from outside (slow unit test).
- **AC2.2** In the window lab point, a player places glass into every window cell, from outside for
  at least one and from inside for at least one, and the task finishes (spec with real actions).
- **AC3.1** Every build task's `about` names its place, block and amount (unit test: the block's name
  and the site's total occur in the text); its ghost blocks show at its lab point (spec).
- **AC4.1** The tasks named in the content file have `about` and three hints; every chapter has an
  `intro`, every task an `about` and hints, the book an `ending` (unit test); `checkStory` clean.
- **AC4.2** Every new or changed text has no `plainTextIssues` (unit test over a list in the test).
- **AC5.1** At the rare animal hunt's lab point with the hunt tracked, the target layer points at a
  camp of that species, also when it lies beyond the zoom (spec); no camp count or generator change
  (camp checksums unchanged).
- **AC6.1** The far chapter flag is hidden while another task of its chapter is tracked and shown
  while its own task is tracked (unit over the story data, plus one spec step).
- **AC7.1** After the last task the ending opens; the old final notice is gone (spec at the last lab
  point).
- **AC8.1** The start sign has no hint chain (no `hint.*` flags or triggers); `checkStory` passes
  with no warning; flag and trigger counts are reported.
- **AC8.2** The story bot completes `story-2` (no death, light 0); pins that move are updated with the
  reason; Story 2's lab points open; references that changed are regenerated and looked at;
  `npm run check`, `npm run build`, the docs budget and the specs of section 9 pass; new or changed
  specs pass `--repeat-each 3`.
- **AC8.3** The report, commits and the PR are spoiler-free.

## 9. Test strategy (`docs/test-tiers.md`)

- **Node (gate):** `tables.test.ts` / `check.test.ts` (text limits, the `guide.` prefix, marks,
  target kinds), `plainText.test.ts`, the hint action in `apply.test.ts` and `pipeline.test.ts`,
  `protocol.test.ts`, `progress` tests for the tracking notice rule, `mapItems.test.ts`,
  `targets.test.ts`, `states.test.ts` (Adventure unchanged), `buildSites.test.ts`,
  `story2.test.ts`. Slow pass: `sockets.slow.test.ts`, the story bot tests (`kit-guide`,
  `story-2`). No wall-clock assertions.
- **Browser (gate, wait on game state, `MC_CONTAINER_GPU_STALL=1`, alone):**
  1a `guidePanel` and `questBook` (new), `trash` (new), `taskTracker`, `inventory`,
  `inventoryScreen`, `gamepadInventory`, `progressTouch`, `signs`, `story`, `storyProgress`,
  `mpStory`, `labOpen`; 1b `guideSites` (new), `storyMap`, `mapLayers`, `mapLayers1b`,
  `radarMap`, `taskTracker`, `labOpen`; 1c `story2`-related specs, `storyMap`, `storyMenu`,
  the replacement for `storyHints`, `labOpen`. New or changed specs pass `--repeat-each 3`.
- **References:** only those that change; each is regenerated and looked at by the session.
- **Performance:** ghost blocks and the site count are checked by the render brake and a bench
  look only if the report finds a cost; `npm run test:perf` once in 1b (`story.step`, radar).
  Software WebGL numbers are no evidence.

## 10. Out of scope (do not build)

The length and pacing of Story 2; more animal camps or any camp or generator change;
rewriting old texts into simple English (only new or changed texts follow the rule); texts
for the Adventure book; new story kit tools beyond what this plan lists (a session that
believes one is unavoidable records it and stops short of it); multiplayer rooms changes for
story worlds beyond the hint action, and the guest map (Lab 2); the protection of sockets in
the socket check; a separate key or button to open the quest book.

## 11. Risks and fallbacks

- **The panel annoys in play.** It never pauses and waits for calm; if a spec shows it opening
  at a bad moment, tighten the calm rule, never remove the panel.
- **Socket check cost.** The ray test runs over a few hundred cells per story in the slow pass. If
  it is too slow, limit candidate standable cells to the socket's neighbourhood within `REACH`.
- **The check finds problems in other stories** (Story 1, test stories): fix the story data or
  template in the same part if it is a test story; for Story 1 record it, and fix only if the fix
  changes no player-visible place (else a note in the report for the owner).
- **Ghost blocks and transparency sorting** with water and glass: draw them after the translucent
  pass with depth test on and depth write off; accept small sorting errors, record them.
- **A hunt camp is out of range** (more than 512 blocks): nothing shows, as today; the report
  measures the distances (7.5).
- **Docs budget:** nested files are near the limit; step 0 of each part makes room first.

## 12. Implementation steps and commits

Guide 1a: step 0 (`tests: quarantine …`, `docs: …`), steps 1–6 (`progress: …`, `story: …`,
`ui: …`, `actions: …`), step 7 (docs, report, PR). Guide 1b: step 0, steps 1–6 (`story: …`,
`render: …`, `radar: …`), step 7. Guide 1c: steps 1–8 (`story-2: …`, spoiler-free messages).
After each step: `npm run check`, `npm run build`, the affected specs; push; commit bodies name
the specs run.

## 13. For the owner and for the Pi side

- **For the owner:** after Guide 1a, `?lab=guide-quest` shows the panel, the quest book and the
  hints at once, and the trash asks first everywhere. After Guide 1b, `?lab=guide-sites` shows
  ghost blocks, the build count, the hunt target and the direction. After Guide 1c, a new Story 2
  world uses all of it; old Story 2 worlds ask for a restart.
- **For the Pi side:** Guide 1a adds the `hint` action to the room protocol (same build on host and
  guests, which `hello` enforces). No build variable or save format change in any part; only the
  usual deploy.

## 14. Execution prompts

- **Guide 1a:** "Base branch: `<plan branch>`. Run `git fetch origin`, check it out, pull it, and
  tell me the branch and commit before you read anything. Create your own working branch and never
  commit to the base branch. If the base branch is missing or its latest commit is not the plan
  commit I expect, stop and ask me. Execute `docs/guide-1-plan.md`, part Guide 1a only. Follow
  `CLAUDE.md`. Open one PR into `main` when all acceptance criteria pass; it carries the plan and
  the code. Keep the PR text, commits and the report spoiler-free and end the report with 'For the
  Pi side'."
- **Guide 1b**, then **Guide 1c**: the same, from `main` after the previous part is merged,
  "Execute `docs/guide-1-plan.md`, part Guide 1b only." (then "part Guide 1c only").
