# Polish 4 – playability fixes from the Story 2 playthrough (plan)

Planned with the owner on 2026-12-18. Two parts: **4a "the night"** (items 6, 1, 5) and
**4b "the quests"** (items 2, 4, 3). Each part has its own branch, pull request and report
(`docs/polish-4a-report.md`, `docs/polish-4b-report.md`, each with "For the Pi side").
4b starts from `main` after 4a is merged; nothing in 4b depends on 4a's code.

## 1. Goal

The owner keeps playing the same stored Story 2 world while this is built. After Polish 4:
a held torch lights the dark, nights are shorter, a craft quest finishes even if the item
was crafted before the quest opened, the tracked quest stays visible while crafting, a
stuck player gets tiered hints at the start sign, and a story notice disappears on time.

## 2. Hard constraints (binding for both parts)

- **Existing story worlds** of `story-2` and `story-1` open and continue: no change to seed,
  templates, placements, markers, story `version`, terrain or layout checksums, generator
  versions or `SAVE_FORMAT_VERSION` (8). Old saves of every kind load unchanged.
- **Spoiler rule** of `docs/story-2-plan.md` section 12. 4a reads no story content. 4b
  reads `docs/story-2-content.md` and `src/story/story2/`, because the hint texts are
  content and have to match the chapter. Nothing else in 4b needs it. This plan, the
  reports above "Spoilers below", commits, PR texts, lab card names and test names stay
  spoiler-free.
- **Light invariant:** stored light is written only by `World.light` and `World.setBlock`;
  `World.verifyLight()` stays 0 in every test that touches blocks. The held light is never
  stored (section 4.2).
- **Room traffic** stays within the pinned limits of `src/net/CLAUDE.md` and the
  measurements of `docs/polish-3-report.md`, "Measured".
- **Docs budget:** root `CLAUDE.md` ≤ 25 000 bytes, nested files ≤ 8 000; details go to
  `docs/`.
- Hard rule 1: no third-party names or assets; all visuals by code.

## 3. Findings of the planning session

- **Item 6 (notice stays):** `Game.nowMs()` is `simSteps / SIM_HZ` and `simSteps` is reset to
  0 when a world loads (`Game.ts`, the load path). `pickup` and `progressShown` are reset
  there, but `padNotice` is not, and it holds the story `say` (`onFlagsChanged`), the
  "Protected area" line and pad hints. A `say` stamped with the old step count, for example
  during a session's set-up before the reset, or one carried over from the previous world,
  then shows for about as long as the earlier session had run. **Hypothesis, not proof:**
  4a must reproduce it first. Other candidates to rule out: a trigger that changes a flag
  every step (a flag set by one trigger and cleared by another, or a room `flags` message
  repeated), and a guest whose `simSteps` stand still.
- **Item 5:** `DAY_LENGTH_SECONDS` = 1 200, symmetric: 10 min from sunrise to sunset, 10
  min of night. Time of day is a saved fraction (`WorldMeta.time`; 0 sunrise, 0.25 noon, 0.5
  sunset, 0.75 midnight). Advancing it is spread over `advanceTime` (`src/world/dayNight.ts`),
  `HostSession.timeOfDay`, `ClientSession.timeOfDay`, `Bot.timeOfDay` and the story bot's
  wait bound (`src/bot/story.ts`).
- **Item 2:** `stepProgress` counts only for tasks of the open chapter. The record's
  `crafted` lists recipe ids made at least once, not how many: an earlier craft can be
  credited without its count, unless the save format changes (refused, section 2).
  `WorldProgress.counts` already stores `{ task, count }` for any task id, and
  `decodeProgress` accepts any id. Counting ahead needs no format change.
- **Item 4:** the tracker lives in the HUD, which the inventory and chest screens hide.
- **Item 1:** placed torches light through the stored block light (`TORCH_LIGHT` 14). The
  room's `pose` message carries no held item.
- **Item 3:** signs show the first text whose `if` holds and set their `sets` after the
  read; triggers can raise and clear flags. Per-task tiered hints are therefore data only.
- **Nightly** (#70, run 2026-12-17): all tiers green, no failing tests, quarantine empty.

## 4. Part 4a – the night

### 4.1 Step 1: the story notice vanishes on time (item 6)

1. Reproduce it in a normal world and in a story world. Write the failing test first: a
   world opened after an earlier world ran N steps, a `say` (story world) or a "Protected
   area" line set around the load, then step past `STORY_NOTICE_MS` / `NOTICE_MS`. Also check
   a long single session (no reload) and a room guest.
2. Find the root cause. Fix it at the cause. At the least, every timed HUD notice
   (`padNotice` included) is reset on world load, and no notice is stamped with a clock that
   is reset after the stamp. If the cause is a trigger that fires every step, fix that
   (engine) and say so.
3. Record the cause in the report ("Decisions and deviations").

### 4.2 Step 2: held light (item 1)

- **Which items:** an item held in the selected bar slot whose block emits light
  (`emission > 0`; today the torch, and any other light block) gives a held light of level
  `emission − HELD_LIGHT_DROP`. A new constant `HELD_LIGHT_DROP` = 2 makes the torch 12
  (placed 14). This is a conservative feel value, a constant in `src/game/config.ts`, and
  gets no device test.
- **How (render only):** the chunk materials (opaque, cutout, translucent), the creatures'
  material and the remote figures' material get a uniform array of up to
  `HELD_LIGHTS_MAX` = 4 lights (position, level). Per fragment, `held = max(0, level −
distance) / 15`, counted only for faces turned towards the light (a 1-block wall is not lit
  from behind). The fragment's block light becomes `max(blockLight, held)` before the
  existing light curve (`LIGHT_GAMMA`, daylight, `TORCH_TINT`, the Brightness floor), so a
  held torch looks like a placed one. In daylight the `max` makes it invisible.
- **Never stored:** no `World` call, no chunk remesh, no change to light tests, and no
  effect on any game rule: spawning, camps, the static check's light rule and the bot's
  dark breaks keep using stored light. A guard test asserts that no file under
  `src/world/` or the pure core reads the held light.
- **Position:** the own light at the eye, interpolated like the camera; other players' at
  their interpolated figure's hand height.
- **Rooms:** the `pose` message gets one field, the held light level (0 = none), sent only
  when it changes, on the existing message. Guests and host draw every player's held light.
  The protocol is versioned by `build` as always.
- **Lab scenario** `held-torch`: midnight, a cave mouth and open ground, a torch in slot 1,
  a second slot with stone.
- **Bench:** a new scenario `heldTorches`, appended at the end of its suite so earlier
  results stay comparable: the `players` route at midnight with every player holding a torch.
  On the device this means one `perf-run` on the phone. No software-WebGL frame times as
  evidence.

### 4.3 Step 3: the asymmetric day (item 5)

- `DAY_SECONDS` = 720 (sunrise to sunset, t in [0, 0.5)) and `NIGHT_SECONDS` = 360 (t in
  [0.5, 1)); one cycle = 1 080 s (18 min). They replace `DAY_LENGTH_SECONDS`.
- The time-of-day fraction keeps its meaning. Only its speed depends on the half it is in
  (piecewise linear, exact across a half boundary within one advance). So story `time`
  conditions, sky colours, sun and moon, stars, creature behaviour by time of day, the URL
  and lab time parameters, and every saved `WorldMeta.time` stay valid.
- One pure function `timeAfter(t0, seconds)` in `src/world/dayNight.ts` (plus its inverse
  `secondsUntil(t0, t1)` for waits). `advanceTime`, `HostSession.timeOfDay`,
  `ClientSession.timeOfDay`, `Bot.timeOfDay` and the story bot's wait bound use it, so host
  and guests agree (same build). The room clock (Test 1c) is unchanged.
- Stored worlds: a world saved at t = 0.6 continues at 0.6, only faster until sunrise.

### 4.4 Step 4: docs and report

`src/render/CLAUDE.md` (held light), `src/world/CLAUDE.md` or `docs/architecture.md` (the
day model), `src/net/CLAUDE.md` (the pose field), `docs/testing.md` (lab, bench), the status
row, `docs/polish-4a-report.md` with feel values, measured traffic and "For the Pi side".

### 4.5 Acceptance criteria 4a

- **AC1.1** The reproduction is described in the report with its root cause. A regression test
  (unit or browser, whichever reproduces it) fails before the fix and passes after it.
- **AC1.2** In a normal world and in a story world, a notice set (say, "Protected area", pad
  hint) is gone after its duration in simulation time, also after reopening a world in the
  same page and on a room guest (`e2e/story.spec.ts` or a new spec; `mpStory.spec.ts` for
  the guest).
- **AC2.1** With a torch selected at midnight, a floor cell 3 blocks away whose stored light is
  0 is drawn clearly brighter than with stone selected (canvas pixels, `e2e/heldTorch.spec.ts`).
  At 13 blocks it is drawn as without the torch. At noon there is no visible difference
  (pixel difference below the spec's threshold).
- **AC2.2** `World.verifyLight()` is 0 and the stored light of every chunk is byte-equal before
  and after holding, switching and walking with a torch (unit test on the render-free part:
  the held light never reaches `World`).
- **AC2.3** A wall of 1 block between the player and a floor: the floor behind it is not lit by
  the held light (pixels).
- **AC2.4** Rooms: a guest holding a torch lights the host's view and another guest's view
  (`e2e/mpHeldTorch.spec.ts` or an existing mp spec; delivery barrier, no sleeps). The pose
  field is decoded strictly (`protocol.test.ts`): an out-of-range level is refused like any
  bad field.
- **AC2.5** Traffic: in the Node measurement of 9C2 AC9.5 (four players, 30 s) with every
  player switching between torch and stone once a second, the held-light bytes stay below 1 %
  of the host's traffic. Every pinned traffic limit holds.
- **AC2.6** Creatures and remote figures in the held light are lit like the chunks around
  them (pixels in the lab scenario).
- **AC2.7** Lab scenario `held-torch` opens (`labOpen` spec) and bench scenario
  `heldTorches` runs to its result in `e2e` (`bench` spec, sample mode). The bench suites'
  other scenarios are unchanged.
- **AC3.1** `timeAfter`: 720 s from t = 0 reach 0.5; 360 s from 0.5 reach 1 ≡ 0; 1 080 s
  is a full cycle from any t; an advance across a boundary is exact (to 1e-9); `secondsUntil`
  is its inverse (`dayNight.test.ts`).
- **AC3.2** Host and guest show the same time of day within 1e-6 after any room time
  (`net` unit tests).
- **AC3.3** A saved world opens at its stored time of day (unit test on load).
- **AC3.4** Every story's `time` conditions keep their meaning; `check.test.ts` and the story
  bot tests pass. Pinned pacing times that change because nights are shorter are updated
  with the reason in the report; no story data changes.
- **AC4.1** References: every reference whose page holds a light item in the selected slot at
  night, or advances time by seconds, is regenerated and looked at by the session. The others
  compare unchanged. New reference `held-torch-night.png` looked at.
- **AC4.2** `npm run check`, `npm run build`, the docs budget, and the specs named in the
  test strategy pass; new or changed specs pass `--repeat-each 3`.

## 5. Part 4b – the quests

### 5.1 Step 1: counting ahead and earlier crafts (item 2)

The rule applies in **every Adventure world** (the adventure book and every story book).

- **Counting ahead:** a `mine`, `craft`, `place` or `store` event counts for the matching tasks
  of the open chapter **and of every later chapter** that are not done. Each task is capped at
  its goal and keeps no surplus; one event may count for several tasks. Counts of later
  chapters are stored in the existing `WorldProgress.counts`. `hunt`, `reachBelow`,
  `reachAbove` and `flag` tasks are unchanged (a flag task already counts a flag set
  earlier).
- **Earlier crafts:** a `craft` task with count 1, open or reached, whose target item is the
  result of a recipe in the `crafted` of any player present, counts as done.
- **When it settles:** whenever a chapter opens (also in a chain, several chapters at once,
  bounded by the number of chapters) and once when a world opens. On open, the session runs one
  progress settle, so a stored world with such a task open finishes it at once. Finished tasks
  give their XP and notices as usual, in table order, with task unlocks.
- **Rooms:** only the host steps; the guest shows the book from the host's messages as now.
  The `book` message carries counts of later chapters, or the guest ignores them; the tracker
  never shows a later chapter's count.
- **Unchanged:** save format, `BOOK_VERSION`, task ids, tables, `checkTables` (it plays
  chapter by chapter and stays a lower bound), recipe unlocks.
- **Bot and pacing:** the goal bot and the story bot are re-measured. Pins of measured times
  or counts that change are updated with the reason. Tables are not retuned (Story 2's rework
  comes later).
- **Lab scenario** `craft-ahead`: an adventure book whose next chapter has a craft task of count
  1 and a count task. The item is crafted before the chapter opens, then the last task of the
  open chapter is finished.

### 5.2 Step 2: the quest line on the inventory and chest screens (item 4)

- A fixed-height line at the top of the inventory panel, on every tab, and on the chest
  screen: `trackerText` with `trackerCount` ("Make 8 planks 3 / 8", "–" for a reach task),
  updated on every `onProgress`, `onPlayer` and world load, like the HUD tracker. It is hidden
  in Creative, with nothing tracked or the book complete. Its height is reserved in Adventure
  worlds, so tabs do not move when it appears or goes. No pointer, no focus; the label is cut
  with an ellipsis.
- On the "Crafting" tab, the rows whose result is the tracked craft task's target carry a small
  tag "Task" (class `task-target`) inside the existing row: row height, order and the action
  column do not change.
- The chest screen still fits 640 × 360 without scrolling (slots 38 px). If the line does not fit,
  it goes into the header row, not above it.

### 5.3 Step 3: tiered hints at the start sign (item 3, data only)

The existing sign at Story 2's start (the one the owner calls "the story book at the start")
gives hints for **the first open task of the open chapter in table order**. Story 2 only.

- **Reads:** the 1st read per task shows today's text plus one line "Read again for a hint."
  The 2nd read shows a rough hint, the 3rd a more precise one, the 4th and later the precise
  hint (where and what: direction and landmark). Finishing the task starts the next task at the
  1st read again.
- **Mechanics (existing kit only):** the sign's `sets` gains `hint.ask`. Per task T, triggers
  raise `hint.<T>.1` → `.2` → `.3` while T is the first open task and clear `hint.ask`
  (`when` is an `all` of `flag hint.ask`, T's position and the current level). The sign's texts
  are ordered precise → more precise → rough → today's variants, each guarded by
  `chapterReached`, `taskDone` and the level flags. In a room, a read by anyone raises the level
  for everyone (a sign's `sets` count for all).
- **Unchanged:** templates, placements, markers, seed, checksums and the story `version`
  (owner's constraint). The added triggers, flags and texts are data. A stored world gets them
  on open, without the "This story was updated" notice. `checkStory` passes with no warning;
  flag and trigger counts stay within `FLAGS_MAX` and `STORY_TRIGGERS_MAX`.
- If `checkStory` refuses the chain (for example as a set/clear cycle), the part chooses the
  nearest data-only form and records it. It never adds a kit tool.
- Hint texts are content: written in `docs/story-2-content.md` and `src/story/story2/`, held
  to the sign limits (8 lines of 48, 280 characters).

### 5.4 Step 4: docs and report

`src/progress/CLAUDE.md` (counting ahead, earlier crafts, the settle), `src/ui/CLAUDE.md` (the
line, the tag), `docs/story-kit.md` (the tiered-hint pattern as a recipe of existing tools, with
a neutral example), the status row, `docs/polish-4b-report.md` with re-measured pins and "For the
Pi side".

### 5.5 Acceptance criteria 4b

- **AC5.1** Unit tests (`progress.test.ts`): an event counts for an open task and a later
  chapter's task, each capped; a later chapter's task at its goal finishes when its chapter
  opens, with XP and a `taskDone` outcome, in table order, also across two chapters at once;
  `hunt`, reach and flag tasks do not count ahead; a count-1 craft task whose recipe is in any
  present player's `crafted` is done at the settle; a count-8 craft task is not.
- **AC5.2** A stored world (format 8) with an open count-1 craft task and that recipe in
  `crafted` has the task done after opening, with its notice; the meta round-trips with counts of
  later chapters (`saveFormat.test.ts`); a book saved before this build loads unchanged.
- **AC5.3** Rooms: a guest's craft counts ahead on the host; both screens show the same book
  after the chapter opens (`net` unit test plus one mp spec step).
- **AC5.4** `checkTables` results are unchanged for the adventure and every story; the
  goal bot and story bot tests pass, with re-measured pins named in the report.
- **AC5.5** Lab scenario `craft-ahead` opens and shows the effect (browser spec).
- **AC6.1** With the inventory open on any tab, and with a chest open, the tracked quest's line
  shows and updates while crafting ("3 / 8" → "4 / 8") (`e2e/taskTracker.spec.ts`); hidden in
  Creative and with nothing tracked; tabs do not move.
- **AC6.2** The recipe row of the tracked craft target carries the tag; row height and order are
  unchanged (existing recipe list tests).
- **AC6.3** The chest screen fits 640 × 360 without scrolling; the inventory layout tests pass on
  phone sizes (`chestTouch`, `inventoryScreen`, touch specs).
- **AC7.1** For every task of Story 2's book, reading the start sign in a lab world shows today's
  text with "Read again for a hint." first, then the three levels in order, then the precise one
  again; after the task is done, the next task starts at the 1st read (unit test over the story
  data, plus one browser spec at a Story 2 lab point).
- **AC7.2** `checkStory` passes for `story-2` with no warning; the layout and terrain checksums
  and the story version are unchanged (existing pins untouched).
- **AC7.3** A Story 2 world saved before 4b opens without the update notice and shows hints.
- **AC8.1** References of the inventory and chest screens are regenerated and looked at;
  `npm run check`, `npm run build`, the docs budget and the named specs pass; new or changed specs
  pass `--repeat-each 3`.

## 6. Test strategy (`docs/test-tiers.md`)

- Pure logic in Node: `dayNight.test.ts` (`timeAfter`, `secondsUntil`), `progress.test.ts`,
  `saveFormat.test.ts`, `protocol.test.ts`, the net session tests (time, pose field, counts in a
  room), Story 2's data tests for the hints. No wall-clock assertions; counters and state only.
- Browser specs (gate tier, wait on game state): 4a `heldTorch` (new), `night`, `sky`, `torch`,
  `story`, `mpStory`, a room spec for the pose field, `labOpen`, `bench` (sample),
  `devPanel` (if a lab button is added), `progressTouch`; 4b `taskTracker`, `inventoryScreen`,
  `chestScreen`, `chestTouch`, `progress`, `storyProgress`, the Story 2 spec, `labOpen`,
  `mpProgress`. Run with `MC_CONTAINER_GPU_STALL=1`, alone, `--repeat-each 3` for new or
  changed specs.
- References: regenerate only the affected ones (`docs/testing.md`, "Regenerating references of
  the world"); the session opens each changed picture and judges it.
- Performance: the shader change is checked by the brakes in `npm test` and the new bench
  scenario on the phone (`perf-run`); `npm run test:perf` once locally in 4a (no hot path of the
  pure core changes; recorded).

## 7. Out of scope (do not build)

Story 2's length, level pacing, exploring and rework; building-site markers and sign hints placed
in the world (template or placement changes); map banners for hints; new story kit tools; new
blocks or items; listing Story 2; hints for Story 1; held light in game rules (spawns, camps, the
static check, the bot); dynamic shadows; retuning the adventure book.

## 8. Risks and fallbacks

- **Item 6 has another cause** (a trigger toggling, a guest clock): fix the cause found; the
  reset on load stays as a second guard.
- **Shader cost on the phone:** four lights per fragment are a few instructions. If the phone's
  `perf-run` shows a drop, fall back to the own light only in the chunk shader (remote lights
  per vertex) and record it.
- **Light through floors and ceilings:** the facing test does not stop a light reaching a floor
  one storey down through a 1-block slab facing up. A modest radius keeps it small; accepted
  and recorded.
- **Counting ahead finishes adventure tasks early** (two `mine` tasks of the same item in
  different chapters): accepted by the owner. The bot pins are re-measured, the tables stay.
- **A burst of notices** when a chapter opens with tasks already at goal: the progress notice
  queue shows them in turn; no change needed.
- **The hint chain is refused by `checkStory`:** a data-only alternative (section 5.3); no
  kit change.

## 9. Changes to the original scope

| Change                                                                                                                                                   | Reason                                                                                                                                |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Two parts** (4a night: items 6, 1, 5; 4b quests: items 2, 4, 3)                                                                                        | Six items with protocol, shader, bot re-measuring and content writing are too much for one session; grouped by area (owner).          |
| **Item 2 as option (a): count-1 craft tasks done after an earlier craft, plus counting ahead for later chapters** (not option (b), no recipe re-locking) | Saves only know whether a recipe was made, not how often; (b) would not repair the owner's world and needs a new unlock kind (owner). |
| **The craft rule applies in every Adventure world**, the adventure book included                                                                         | One engine rule; the same annoyance exists in the adventure (owner).                                                                  |
| **Counting ahead also for `mine`, `place` and `store` tasks**                                                                                            | Same annoyance for placing or mining before a quest (owner's addition); only from this build on.                                      |
| **The quest line also on the chest screen**, plus a "Task" tag on the tracked recipe row                                                                 | Store quests need it while a chest is open (owner's addition); the tag finds the row while crafting.                                  |
| **Every player's held torch lights the world in a room** (one field on the pose message)                                                                 | Guests should see each other's light (owner).                                                                                         |
| **Day 12 min, night 6 min, cycle 18 min** (the brief said a cycle of about 20 min)                                                                       | "Day about as now" and "20 min cycle" contradict each other; the owner chose the shorter cycle.                                       |
| **Hints:** today's sign text stays on the 1st read with "Read again for a hint.", then three levels; per first open task; Story 2 only                   | The story text is never lost (owner); a hint per task, not per chapter, is more useful.                                               |
| **Story 2 data gains hint triggers, flags and texts without a version raise**                                                                            | The owner's constraint keeps the version; text-only data needs no reset and shows no update notice.                                   |
| **The held light comes from every item whose block emits light**, not the torch alone                                                                    | The simplest general rule; today it adds only blocks that already glow when placed (planning session, for the owner's review).        |

## 10. Implementation steps and commits

4a: step 1 (test, fix, `game: …`), step 2 (`render: …`, `net: …`), step 3 (`world: …`, `bot: …`),
step 4 (docs, report, PR). 4b: step 1 (`progress: …`), step 2 (`ui: …`), step 3 (`story-2: start sign
hints`, spoiler-free messages), step 4 (docs, report, PR). After each step: `npm run check`, `npm
run build`, the affected specs; push; commit messages name the specs run.

## 11. For the owner and for the Pi side

- **For the owner:** after 4a, `?lab=held-torch` shows the held light at once; nights are 6
  minutes. After 4b, your stored Story 2 world finishes the open craft quest when it opens; the
  start sign gives hints on repeated reads.
- **For the Pi side:** 4a changes the room protocol (the pose field) and the day model; host and
  guests must run the same build, which `hello` already enforces. Only the usual deploy is
  needed. 4b changes no protocol, build variable or save format.
