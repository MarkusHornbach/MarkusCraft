# Kit 1a report – story kit: rules, flags and the story frame

Plan: `docs/kit-1-plan.md` (part Kit 1a: sections 6.1–6.9 and 6.15–6.17, AC1.1–AC1.14,
steps 1–11). Branch `claude/focused-bohr-hgik4w` (the session's branch), started from
`main` after the Kit 1 plan; `main` with Test 1c1 (pull request #74) merged in on the way.
Ran beside Test 1c under the plan's rules: no file of `src/net/`, `e2e/mp*.spec.ts`,
`e2e/multiplayer.ts`, `src/game/roomClock.ts`, `src/testing/netRig.ts`, `scripts/ci/`,
`.github/workflows/`, the quarantine list or the nightly was changed.

## Nightly state found at the start

Issue "Nightly status" (#70), 2026-12-12: gate green (#598), e2e-nightly green, flake hunt
green, perf green (39 tests, 2 flagged: `camps.cold` +90 %, `sim.asleep` +28 %, both
outside this part's code). Quarantine × repeat red with 1 failure: gamepadMenus back guard
AC3.7, already quarantined, 19 of 20. Seven quarantine candidates (night.spec AC8.3,
mpProgress AC8.4, mpRooms AC5.11, mpGathering AC9.7, mpRoomClock 1c AC3.1, mpRooms 9C1
AC7.3, radarPlaces size) are left to the Test 1c sessions (plan, decision 14); Kit 1a did
not touch them.

## What was built

- **`src/story/`** (pure core, in the ESLint pure list and the coverage scope):
  `conditions.ts` (the one condition language; `MapRule` and `MapContext` are now aliases
  of `Condition` and `ConditionContext`; new leaves `flag`, `time`, `inArea`,
  `storyWorld`), `flags.ts`, `areas.ts` (`AreaIndex` per 16 × 16 column), `triggers.ts`
  (`stepStory`: edge-fired, chained up to 8 passes, `once` through `once.<id>`),
  `story.ts` (`Story`, `STORIES`, `tablesOf`, `settableFlags`), `testStories.ts`
  (`kit-flags` "Test story: flags", `kit-versions` version 3 with `resetBelow: 2`),
  `check.ts` (`checkStory`), `overlay.ts` (empty), `devView.ts`.
- **Save format 8:** `WorldMeta.story` (`{ id, version, base }` or null) and `flags`
  (sorted, distinct); formats 1–7 migrate to `story: null, flags: []`; invalid flags are
  damaged, an unknown story or a higher story version is `newer`.
- **Generator 5** (`src/world/generation/terrainV5.ts`): the frozen base generator's
  chunk plus the story's overlay (empty in 1a); spawn = the story's start; natural camps
  only with `naturalCamps`. Checksums of the test stories in `TERRAIN_CHECKSUMS_KIT`.
- **The story's book:** task type `flag`, task ids ≥ 1000, `tablesOf(meta)` used by the
  progress step, `ActionContext.tables`, the Tasks tab and tracker.
- **Sessions:** `LocalSession.noteStory({ feet, time })`, settling after every accepted
  action, `onFlags(flags, changes, fired)`, the lab's flag door `changeFlags`;
  `notePose` and the net sessions are unchanged. `pipeline.test.ts` guards it.
- **Shell:** "New story world" in the world menu (Developer tools on), the list line
  "Story · <name>", the version notice and the restart flow, no room panel and no seed link
  in story worlds, URL `story=<id>` (with `test=1`), `getState().story` and `.flags`.
- **Lab:** scenario `flags` ("Story flags": walk into the torch-marked area), the dev tools'
  "Story" section (flag switches, trigger lines).
- **Bot:** `runStoryBot(id)` in `src/bot/story.ts` with the flag solver.
- **Docs:** `src/story/CLAUDE.md`, `docs/story-kit.md`, pointers in the nested files, a
  status row.

## Acceptance criteria

| AC     | Where                                                                   | Result |
| ------ | ----------------------------------------------------------------------- | ------ |
| AC1.1  | `src/story/conditions.test.ts`; Map 1 tests and radar specs unchanged   | passes |
| AC1.2  | `src/story/check.test.ts` (every entry; each refusal in its own case)   | passes |
| AC1.3  | `src/story/triggers.test.ts`                                            | passes |
| AC1.4  | `src/story/storyStep.perf.test.ts` (`test:perf`)                        | passes |
| AC1.5  | `src/save/storySave.test.ts`, `src/save/saveFormat.test.ts`             | passes |
| AC1.6  | `src/world/generation/terrainV5.test.ts`                                | passes |
| AC1.7  | `src/story/book.test.ts`, `src/actions/storySession.test.ts`; spec      | passes |
| AC1.8  | `src/actions/pipeline.test.ts`                                          | passes |
| AC1.9  | `e2e/story.spec.ts` (menu; flag survives a reload with `save=1`)        | passes |
| AC1.10 | `e2e/story.spec.ts` (raw stored worlds of versions 2 and 1)             | passes |
| AC1.11 | `e2e/story.spec.ts`                                                     | passes |
| AC1.12 | `e2e/story.spec.ts`; `src/story/devView.test.ts`                        | passes |
| AC1.13 | `e2e/lab.spec.ts` (opens), `e2e/story.spec.ts` (walks in: flag, notice) | passes |
| AC1.14 | `src/bot/story.slow.test.ts`, `src/bot/story.test.ts` (unsolvable rule) | passes |

## Feel values chosen (constants in `src/game/config.ts`)

The plan's numbers: `FLAGS_MAX` 512, `FLAG_NAME_MAX` 40, `STORY_TRIGGER_PASSES` 8. Added by
this part as limits for `checkStory`: `STORY_AREAS_MAX` 64, `STORY_TRIGGERS_MAX` 256,
`STORY_TASK_MIN` 1000. `STORY_MARGIN`, `WARDSTONE_LIGHT` and the sign limits belong to 1b
and 1c and were not added.

## Decisions and deviations

- **Aliases, not moves:** `MapRule = Condition` and `MapContext = ConditionContext` keep
  every Map 1 export; the fallback of section 14 was not needed.
- **`storyWorld`** is true on generator 5. Trigger ids are at most 35 characters, so
  `once.<id>` stays within `FLAG_NAME_MAX`.
- **Triggers see earlier firings within a pass** (table order); a pass that changed flags
  runs again. After an action the story settles with the host's pose for at most 8 rounds
  of book and triggers together.
- **`partialUnlocks`** in the story tables: a story's recipes are `'all'` (both test
  stories) or the adventure's unlocks moved to the level the story's check guarantees.
- **The base lives in the story record** (`story.base`); the meta's `options` is null for
  story worlds. `WorldMeta.story` and `flags` are optional on the type (decoding always
  fills them) because `src/net/progressNet.test.ts` builds a meta and `src/net/` was
  off-limits.
- **Chapter ids** of story books start at 1000 like task ids. Flag tasks show "–" as
  their count.
- The pipeline's XP guard skips `src/story/` (the story tables carry the adventure's XP
  values, they award nothing themselves).
- `caveSites` and `lootSites` return null on generator 5 (the overlay may cover them; 1b
  decides whether places come back). The radar's hostile camps respect `naturalCamps`.
- Steps 4 and 5 were committed together (the save format names generator 5).
- `onFlags` gets a third parameter `fired` (trigger ids) for the dev tools' "fired at step"
  lines.
- **`story=`** works only with `test=1` (the test world, in memory or `save=1`).
- **The menu:** a story world is named after the story; "New story world" opens a list
  view of the stories. Restart deletes the old world and stores a fresh one with a new id
  and the same name, then plays it. The update notice uses the progress notice queue and
  the stored version is bumped when the world opens.
- Scenario `seed` and `gen` are optional (a story brings its own); only the `spawn` anchor
  works on generator 5 in 1a. The area of scenario `flags` is marked with four torches.
- **The bot's solver:** `hasItem` obtains one, `time` waits in 1 s steps of bot time,
  `inArea` walks (digging) to the nearest standing cell; the unsolvable message is
  `unsolvable: "<flag>" (<trigger id>: <rule JSON>)`. The unsolvable unit test reuses
  `kit-flags`' id with changed triggers because generator 5 looks the story up by id.
- **Merge of `main`:** root `CLAUDE.md` conflict resolved by keeping the plan's shorter
  status table, adding Test 1c1's row and saying that Kit 1 may run beside Test 1c (main's
  text said "Kit 1 waits for 1c2", which the Kit 1 plan's rules supersede).
- **Docs budget:** the "Jump" rules of the dev tools moved from `src/scenarios/CLAUDE.md` to
  `docs/testing.md`, "Dev tools: the jumps"; generator 5's details live in
  `src/story/CLAUDE.md`, with a pointer in `src/world/generation/CLAUDE.md`.
- `e2e/lab.spec.ts` expects a story scenario's first chapter of its own book;
  `e2e/guards.spec.ts` reads the generator through `scenarioGen`. The reference
  `lab-screen.png` was regenerated (one more card, a shorter scroll thumb), looked at.

## Measured

- Story step (64 triggers, 32 areas): 0.0045 ms per step (limit 0.05), Node in this
  container.
- `runStoryBot('kit-flags')`: completes in 251.4 s bot time with 34 actions; solved kinds
  flag 4, taskDone 1, hasItem 1, time 1, inArea 2, any 1, all 2; light errors 0.
- Software WebGL numbers are no evidence; no frame-time claim is made.

## Browser specs run in this container

With `MC_CONTAINER_GPU_STALL=1` after `npm run build`: `story.spec.ts` (also
`--repeat-each 3`), `worldMenu.spec.ts`, `lab.spec.ts`, `labTouch.spec.ts`,
`devPanel.spec.ts`, `taskTracker.spec.ts`, `playerSection.spec.ts`, `progress.spec.ts`,
`guards.spec.ts`, `save.spec.ts`: all passed.

## Known issues

- On generator 5 the map context still reports the base generator for `generator` leaves
  of map layers, so a `{ generator: 3 }` layer follows the base; the map in story worlds is
  Kit 1b's.
- `story=` without `test=1` is ignored (no notice).
- The story bot is not part of `scripts/progressRun.ts` (only the slow test runs it).

## Hard rule 1

No assets were added; the one regenerated reference is a screenshot of the game's own lab
screen. Test stories use neutral names and texts only. A search of the whole diff for
protected names found none.

## Suggestions for Kit 1b

- Give the map context the story's view of the generator (or `storyWorld` rules) before
  zone layers are added.
- Templates can reuse the `AreaIndex` column lookup for protection checks.
- Anchors for generator 5 (template places) will let lab scenarios start at story camps.
- A `--story <id>` switch in `scripts/progressRun.ts` once stories have real content.

## For the Pi side

Kit 1a raises the save format to 8. Nothing else is needed: no protocol, build variable or
package change. An older build lists a format 8 world as "Saved by a newer version".
