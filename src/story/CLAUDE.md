# src/story/ — the story kit: conditions, flags, areas, triggers, stories (Kit 1)

Pure core (root `CLAUDE.md`, "Architecture invariants"); tested in Node. Plan:
`docs/kit-1-plan.md`; decisions: `docs/kit-1a-report.md`, `docs/kit-1b-report.md`,
`docs/kit-1c-report.md`. How to write a story: `docs/story-kit.md`. Templates, layouts,
protection, story camps, marks (1b) and signs (1c): `src/story/templates/CLAUDE.md`.

## Files

- `conditions.ts` (`Condition`, `ConditionContext`, `evalCondition`, `eachCondition`,
  `flagsRead`, `inTimeRange`, `STORY_GENERATOR`), `flags.ts` (`isFlagName`, `onceFlag`,
  `decodeFlags`, `sortedFlags`), `areas.ts` (`Area`, `CellBox`, `AreaIndex`),
  `triggers.ts` (`Trigger`, `StoryState`, `loadedState`, `stepStory`, `applyFlags`)
- `story.ts` (`Story`, `STORIES`, `storyById`, `storyTables`, `tablesOf`,
  `settableFlags`, `adventureLevelUnlocks`), `testStories.ts` (`kit-flags`,
  `kit-versions`, `kit-zones`, `kit-templates`, `kit-signs`, `kit-all`), `check.ts`
  (`checkStory`), `devView.ts` (the dev tools' "Story" rows); 1b: `templates/`,
  `layout.ts`, `baseLayout.ts`, `overlay.ts`, `camps.ts`, `mapItems.ts`; 1c: `signs.ts`
- Elsewhere: `src/world/generation/terrainV5.ts`, `src/bot/story.ts`, the session's story
  step in `src/actions/Session.ts`, `e2e/story.spec.ts`.

## The condition language

One JSON-safe union for map rules and story triggers (`MapRule` in
`src/radar/layers/rules.ts` is an alias): `all`, `any`, `not`, `always`, `feature`,
`taskDone`, `chapterReached`, `tracked`, `playerRing`, `generator`, `mode`, `level`,
`hasItem`, `inRoom`, `hasTarget`, plus `flag` (set in the world), `time: [from, to]`
(time of day in `[from, to)`, wrapping past 1), `inArea` (the floored feet in an area) and
`storyWorld` (generator 5). The context carries `flags`, `time` and `areas` besides the map
context's fields; outside story worlds flags and areas are empty. `checkLayers` checks flag
names, time ranges and area ids in map rules as well.

## Flags

Names match `^[a-z0-9]+([.-][a-z0-9]+)*$`, at most `FLAG_NAME_MAX` (40); a world holds at
most `FLAGS_MAX` (512), stored sorted and distinct in `WorldMeta.flags` (save format 8,
`src/save/CLAUDE.md`). `once.<trigger id>` is the implicit flag of a `once` trigger.

## Areas

An area is an id and inclusive cell boxes; `AreaIndex` lists the boxes per 16 × 16
column, so `contains(id, x, y, z)` looks at one column. At most `STORY_AREAS_MAX` (64).
1b: boxes may name markers, `protect` (the `protected` refusal); `layoutOf(story).areas`
are the resolved areas every user takes.

## Triggers (`stepStory`)

`{ id, when, set?, clear?, once? }`. A trigger fires when its condition goes from false
to true (edge, never while it stays true). Triggers run in table order and see the flags
earlier ones in the same pass changed; a pass that changed flags runs again, at most
`STORY_TRIGGER_PASSES` (8; `overflow` reports a ninth). A `once` trigger sets
`once.<id>` and never fires again in that world. The previous values live in memory only:
after a load every value is false, so a condition that holds at load fires once
(`loadedState`); `once` covers one-shot effects. `stepStory` never mutates its inputs and
returns the same state object when nothing changed. At most `STORY_TRIGGERS_MAX` (256).
Cost: 64 triggers, 32 areas under 0.05 ms a step (`storyStep.perf.test.ts`).

## The story step (sessions)

Only `LocalSession` runs a story (`SessionStory`: triggers, areas, tables, saved flags,
generator, spawn, start time). `Game` calls `noteStory({ feet, time })` every simulation
step next to `notePose` (the net sessions stay untouched); after every accepted action the
session settles the story with the host's pose. Each change is reported through
`onFlags(flags, changes, fired)` and becomes a flag event of the book; a task the book
finishes may fire more triggers (`taskDone`), bounded by the same 8 rounds. The lab's
**flag door** `changeFlags(set, clear)` sets flags past the triggers, called only by
`labSetFlag` in `src/game/lab.ts`. `pipeline.test.ts` guards both: `stepStory` and
`applyFlags` only in `Session.ts`, `.changeFlags(` only in `lab.ts`.

## Stories

A `Story` is plain data: `id` (kebab-case, ≤ 24, never reused), `name` (≤ 32), `version`,
`resetBelow?`, `seed`, `base` (`{ version: 2 | 3 | 4, options }`), `naturalCamps`, `time`,
`start` (`{ at, yaw }`: spawn and respawn; `at` a cell or marker), `areas`, `triggers`,
`placements?`, `camps?`, `marks?` (1b), `signs?` (1c), `book` (`chapters`,
`tasks`, ids ≥ `STORY_TASK_MIN` 1000) and `recipes` (`'all'`, or `'adventureLevels'`: the
adventure's task unlocks moved to the level its check guarantees after that chapter).
`STORIES` holds only the neutral test stories. Story worlds are Adventure worlds.

**The book:** `tablesOf(meta)` gives the story's tables for a story world (cached per
story; the adventure's levels and XP, `settableFlags`, `partialUnlocks`), else
`PROGRESS_TABLES`. Task type `flag` (`flag`, count 1) is done in the first progress step in
which its chapter is open and its flag set; the Tasks tab and the tracker show "–".
`upgradeBook` never runs for story worlds (their `book` is 1).

**`checkStory`** (`check.test.ts` on every entry): ids and limits, areas inside the
world, tasks ≥ 1000, every flag a condition reads can be set, every flag task's flag can
be set, the book passes `checkTables` ("book: …"), no trigger without effect, no
self-cancelling trigger, no set/clear cycle through a clear; warnings (pinned empty) for
flags set and never read.

## Story worlds

Generator 5 (`TerrainV5`, `{ version: 5, story, base }`): the base generator's (2–4,
frozen) chunk, then the stamped templates; spawn = the story's start; natural camps (and the radar's hostile camps) only with `naturalCamps`;
`caveSites` and `lootSites` give null. `TERRAIN_CHECKSUMS_KIT`
(`src/testing/terrainChecksum.ts`) pins the test stories, changed only with them. The meta records `story: { id, version, base }`; the world list says
"Story · <name>". **Versions:** a world of an older version opens with the notice "This
story was updated" and is written back with the current one; below `resetBelow` the list
shows "Story updated – restart needed" and "Restart" (a confirmation, then a fresh world
of the same story and name replaces it). **No rooms:** a story world's pause menu has no
room panel and no seed link. **Menu:** "New story world" next to "Test lab" while
Developer tools are on, one button per story. URL `story=<id>` with `test=1` makes the
test world (memory, or `save=1`) a story world; `getState().story`, `.flags`.

## Dev tools and the lab

Story scenarios: `src/scenarios/CLAUDE.md`. 1b adds the switch "Zone outlines". The dev tools' "Story" section (story lab worlds): one
switch per flag the story names (the flag door), one line per trigger ("enter-a: holds ·
fired at step 120"), refreshed every step while open; in memory only.

## The bot

`runStoryBot(id)` (`src/bot/story.ts`): a `Bot` with the story (bot time moves the time
of day; the story step follows every move and wait) plays the book in table order;
adventure task types use the bot's skills, `flag` tasks the solver: the first trigger
setting the flag whose condition it can fulfil (`flag` recursively, depth ≤ 8, no flag
twice; `taskDone`; `all`; `any` (first solvable); `not { flag }` while unset; `hasItem` →
`obtain`; `time` → wait; `inArea` → on foot (`walkOn`), else the nearest standing cell, digging;
1c: a flag no solvable trigger sets → a sign that sets it, read from within reach on foot). Anything else
fails naming the rule (`unsolvable: "x" (id: {...})`). 1b: never an edit in a protected
cell; it walks out of a zone before digging and skips targets whose straight way crosses
one. `story.slow.test.ts`: every test story with a book completes, light 0; `kit-all` is the
integration test (AC3.6).
