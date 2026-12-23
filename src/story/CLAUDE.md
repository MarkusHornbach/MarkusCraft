# src/story/ — the story kit: conditions, flags, areas, triggers, stories (Kit 1)

Pure core (root `CLAUDE.md`, "Architecture invariants"); tested in Node. Plan:
`docs/kit-1-plan.md`; decisions: `docs/kit-1a-report.md`, `docs/kit-1b-report.md`,
`docs/kit-1c-report.md`, `docs/story-1a-report.md`. How to write a story: `docs/story-kit.md`. Templates, layouts,
protection, story camps, marks (1b) and signs (1c): `src/story/templates/CLAUDE.md`.

## Files

- `conditions.ts` (`Condition`, `ConditionContext`, `evalCondition`, `eachCondition`,
  `flagsRead`, `inTimeRange`, `STORY_GENERATOR`), `flags.ts` (`isFlagName`, `onceFlag`,
  `decodeFlags`, `sortedFlags`), `areas.ts` (`Area`, `CellBox`, `AreaIndex`),
  `triggers.ts` (`Trigger`, `StoryState`, `loadedState`, `stepStory`, `applyFlags`)
- `story.ts` (`Story`, `STORIES`, `storyById`, `storyTables`, `tablesOf`,
  `settableFlags`, `adventureLevelUnlocks`), `testStories.ts` (`kit-flags`,
  `kit-versions`, `kit-zones`, `kit-templates`, `kit-signs`, `kit-all`, `kit-guide`: Guide 1a, texts for the guidance screens; `plainText.ts`: the writing rules; `texts.ts`: every text), `check.ts`
  (`checkStory`), `devView.ts` (the dev tools' "Story" rows); 1b: `templates/`,
  `layout.ts`, `baseLayout.ts`, `overlay.ts`, `camps.ts`, `mapItems.ts`; 1c: `signs.ts`; Story 1a: `chests.ts` (`StoryChestIndex`, `chestContents`),
  `blockLookup.ts` (the `blockAt` reader over a world); Story 1b: `story1/` (the first chapter;
  its content is in `docs/story-1-content.md`, spoilers); Story 2b/2c: `story2/` (the second
  story, the whole book, listed since Polish 5; content `docs/story-2-content.md`, spoilers;
  `guide.ts`: its chapter intros, task texts, hints and ending, Guide 1c); Trial 1a: `story3/`
  (its own `CLAUDE.md`)
- Elsewhere: `src/world/generation/terrainV5.ts`, `src/bot/story.ts`, the sessions' story
  step in `src/actions/storyRunner.ts`, `e2e/story.spec.ts`; Story rooms a: `StoryBlocks`
  in `blockLookup.ts`, rooms in `docs/story-internals.md`, "Story rooms".

## The condition language

One JSON-safe union for map rules and story triggers (`MapRule` in
`src/radar/layers/rules.ts` is an alias): `all`, `any`, `not`, `always`, `feature`,
`taskDone`, `chapterReached`, `tracked`, `playerRing`, `generator`, `mode`, `level`,
`hasItem`, `inRoom`, `hasTarget`, `huntReached` (Polish 5: the book has a `hunt` task of that
species whose chapter is reached; with `complete`, such a task exists), plus `flag` (set in the world), `time: [from, to]`
(time of day in `[from, to)`, wrapping past 1), `inArea` (the floored feet in an area) and
`storyWorld` (generator 5) and (Story 1a) `blockAt` (a cell or marker holds a block id; the
context's optional `blocks` reader; none, or an unloaded chunk, never holds; refused in map
rules, camps, marks and `protect`). The context carries `flags`, `time` and `areas` besides the map
context's fields; outside story worlds flags and areas are empty. `checkLayers` checks flag
names, time ranges and area ids in map rules as well.

`pressed` (Trial 1a, a plate; refused where `blockAt` is), `StoryArea.open`, `Story.appearing`
(`appearing.ts`), `Story.rules` (`rules.ts`): `docs/story-internals.md`, "Plates, open cells …".
`campBeaten`, `StoryCamp.ground` (Trial 1b): `docs/trial-details.md`.

## Flags

`guide.*` flags (Guide 1a) are the opened hints, written only by `StoryRunner.openHint`; `checkStory` refuses any story use of them. They count against `FLAGS_MAX` (Story 2 needs at most 108).

Names match `^[a-z0-9]+([.-][a-z0-9]+)*$`, at most `FLAG_NAME_MAX` (40); a world holds at
most `FLAGS_MAX` (512), stored sorted and distinct in `WorldMeta.flags` (save format 8,
`src/save/CLAUDE.md`). `once.<trigger id>` is the implicit flag of a `once` trigger.

## Areas

An area is an id and inclusive cell boxes; `AreaIndex` lists the boxes per 16 × 16
column, so `contains(id, x, y, z)` looks at one column. At most `STORY_AREAS_MAX` (64).
1b: boxes may name markers, `protect` (the `protected` refusal); `layoutOf(story).areas`
are the resolved areas every user takes.

## Triggers (`stepStory`)

`{ id, when, set?, clear?, once?, say? }`. A trigger fires when its condition goes from false
to true (edge, never while it stays true). Triggers run in table order and see the flags
earlier ones in the same pass changed; a pass that changed flags runs again, at most
`STORY_TRIGGER_PASSES` (8; `overflow` reports a ninth). A `once` trigger sets
`once.<id>` and never fires again in that world. Previous values live in memory only:
after a load all are false, so a condition that holds then fires once
(`loadedState`). `StoryStep.said` lists the `say` of each
trigger that fired and changed a flag (Story 1a; `Game` shows the last on the notice line for `STORY_NOTICE_MS`). `stepStory` never mutates its inputs and
returns the same state object when nothing changed. At most `STORY_TRIGGERS_MAX` (256).
Cost: 64 triggers, 32 areas under 0.05 ms a step (`storyStep.perf.test.ts`).

## The story step (sessions)

`StoryRunner` runs a world's story (`SessionStory`: triggers, areas, tables, saved flags,
generator, spawn, start time); `LocalSession` and a room's host build it (rooms:
`docs/story-internals.md`, "Story rooms"). `Game` calls `noteStory({ feet, time })` every
simulation step next to `notePose`; after every accepted action the session settles the
story with every player's pose (the any rule). Each change is reported through
`onFlags(flags, changes, fired, said)` and becomes a flag event of the book; a task the book
finishes may fire more triggers (`taskDone`), bounded by the same 8 rounds. The lab's
**flag door** `changeFlags(set, clear)` sets flags past the triggers, called only by
`labSetFlag` and `labSetFlags` in `src/game/lab.ts`. `pipeline.test.ts` guards both: `stepStory` and
`applyFlags` only in `storyRunner.ts`, `.changeFlags(` only in `lab.ts`.

## Stories

A `Story` is plain data: `id` (kebab-case, ≤ 24, never reused), `name` (≤ 24, the world's name), `version`,
`resetBelow?`, `seed`, `base` (`{ version: 2 | 3 | 4, options }`), `naturalCamps`, `time`,
`start` (`{ at, yaw }`: spawn and respawn; `at` a cell or marker), `areas`, `triggers`,
`placements?`, `camps?`, `marks?` (1b), `signs?` (1c), `chests?` (Story 1a: contents
derived by `TerrainV5.lootAt` before the base's loot, never saved until changed), `book` (`chapters`,
`tasks`, ids ≥ `STORY_TASK_MIN` 1000) and `recipes` (`'all'`, or `'adventureLevels'`: the
adventure's task unlocks moved to the level its check guarantees after that chapter; Story
2a: `{ unlocks, features? }`, the story's own table, `ownUnlocks`: unnamed recipes at the top
level, unnamed features at level 1). Story 2a's guard camps, avoidance and pacing timeline:
`docs/story-internals.md`; `kit-progress` is their test story.
`STORIES`: the neutral test stories, `story-1` (unlisted since Polish 5, "New story world"
under Developer tools) and `story-2` (listed since Polish 5). Story 1b: `blurb` (≤ `STORY_BLURB_MAX`) and
`listed` (needs a blurb): `listedStories()` fills the world menu's public "Story" view. Story worlds are Adventure worlds.

**The book:** `tablesOf(meta)` gives the story's tables for a story world (cached per
story; the adventure's levels and XP, `settableFlags`, `partialUnlocks`), else
`PROGRESS_TABLES`. Task type `flag` (`flag`, count 1) is done in the first progress step in
which its chapter is open and its flag set; the Tasks tab and the tracker show "–".
`upgradeBook` never runs for story worlds (their `book` is 1).

**`checkStory`** (`check.test.ts` on every entry): its rules are in `docs/story-internals.md`, "Checks".

## Story worlds, dev tools, the lab, the bot

Moved to `docs/story-internals.md`.

`Story.campfires` (false: no rest, recipe 29 locked): `docs/camp-details.md`. `Story.rooms`, `Story.dark`, body rules (Trial 1): `docs/trial-details.md`; `tells.ts`, `keepsakes`: `docs/story-3-details.md`.
