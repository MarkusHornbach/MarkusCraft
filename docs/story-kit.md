# The story kit: how to write a story (Kit 1a, 1b)

The tools of `src/story/` (rules: `src/story/CLAUDE.md`; plan: `docs/kit-1-plan.md`).
Kit 1a gives conditions, flags, areas, triggers, a story's own book and story worlds; Kit
1b templates, protected areas, story camps and map marks; signs follow in Kit 1c, adding a
section here. Kit 1 holds
no story content: the stories in `src/story/testStories.ts` are neutral test data.

## A story in one entry

A story is one plain object in `STORIES` (`src/story/story.ts`). Start from
`KIT_FLAGS` in `src/story/testStories.ts`:

- **Identity:** `id` (kebab-case, at most 24, never reused: saves name it), `name` (at most
  32, shown in the world list as "Story · <name>"), `version` (an integer, raised with every
  change players should see).
- **The world:** `seed`, `base` (the frozen generator under the story, 2–4 with its
  options), `naturalCamps` (false keeps the generator's camps away), `time` (the start time
  of day: 0 sunrise, 0.25 noon, 0.5 sunset), `start` (`{ at: [x, y, z], yaw }`: the feet cell
  where a new world starts and where the player respawns; choose it with a `vite-node`
  script on `ScenarioBlocks`, never by hand).
- **Areas:** `{ id, boxes: [{ from, to }] }`, inclusive cell boxes; a box reaching from the
  ground well into the air catches a player who jumps. Kit 1b: a box may name a template
  marker (`{ marker: 'yard.inner' }`, below), and `protect: <condition>` protects the area
  while the condition holds.
- **Kit 1b:** `placements` (templates laid over the base), `camps`, `marks` (below); `start.at`
  may be a marker's name (`'hill.inner'`: its lowest cell is the feet cell).
- **Triggers:** `{ id, when, set?, clear?, once? }` (below).
- **The book:** `{ chapters, tasks }` with ids from 1000, in the shape of
  `src/progress/tables.ts`. Ids are append-only within a story (saves record them). Any task
  type works; the story's own is `{ type: 'flag', flag: 'a.entered', count: 1 }`.
- **Recipes:** `'all'` (everything open from the start), or `'adventureLevels'` (what the
  adventure unlocks by a task opens at the level its book guarantees after that chapter).

## Conditions

One language for triggers and map rules. The leaves:

| Leaf                                                                                        | Holds when                                                           |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `{ flag: 'a.entered' }`                                                                     | the flag is set in this world                                        |
| `{ inArea: 'area-a' }`                                                                      | the player's feet cell lies in one of the area's boxes               |
| `{ time: [0.45, 0.6] }`                                                                     | the time of day is in `[from, to)`; `[0.9, 0.1]` wraps past midnight |
| `{ hasItem: 6 }`                                                                            | an item with this id is in the bar or the inventory                  |
| `{ taskDone: 1002 }`                                                                        | the book has this task done                                          |
| `{ chapterReached: 1001 }`, `{ level: 3 }`, `{ mode: 'gathering' }`, `{ storyWorld: true }` | as named                                                             |

Combine with `{ all: [...] }`, `{ any: [...] }` and `{ not: ... }`. The map's leaves
(`feature`, `tracked`, `playerRing`, `generator`, `inRoom`, `hasTarget`, `always`) exist
too; `checkStory` refuses those a trigger cannot use.

## Triggers fire on an edge

A trigger fires when its condition **turns** true, not while it stays true: standing in an
area sets its flag once; leaving and coming back fires again (setting a set flag changes
nothing). Within one step the triggers run in table order, and a later one sees what an
earlier one set; a step re-runs them while flags change, at most 8 passes.

**After a load** every trigger counts as false: a condition that holds when the world
opens fires once. Give a trigger whose effect must happen only once in a world
`once: true`: its implicit flag `once.<id>` remembers it across saves.

Order matters only inside one step: put the trigger that sets a flag before the one that
reads it if both may change in the same step (otherwise the second fires one pass later,
which is the same step anyway).

## What `checkStory` refuses

Run `npx vitest run src/story/check.test.ts` after every change. It refuses: an unknown
flag read ("never set"), a flag task whose flag no trigger sets, an unknown area, task,
chapter or item, a trigger that changes nothing or sets and clears the same flag, a set and
clear cycle between triggers, a book that fails the progress check (prefixed "book:"), a
task id below 1000, boxes outside the world; Kit 1b: a bad template or placement,
overlapping placements, an unknown marker, a closed marker without the margin, a bad camp
or mark. A flag set but never read is a warning; the
test pins the warnings of every entry as empty.

## Versions

Raise `version` with every change. A world saved with an older version opens with the
notice "This story was updated" and carries on. Set `resetBelow: n` when worlds older than
version `n` cannot carry on (a moved area, a removed flag): their line in the world list
says "Story updated – restart needed", and "Restart" replaces the world by a fresh one of
the same story and name.

## Templates and placements (Kit 1b)

A template (`src/story/templates/`, rules: `src/story/templates/CLAUDE.md`) is text layers,
bottom first, rows north to south, one character per cell: `palette` maps a character to a
block id, `'air'` or `'keep'` (the generated block stays). `foundation` fills under the
lowest layer down to the ground (through air, water and leaves); `clearAbove` empties the
columns above it. `markers` name cells (`gate: { at: [4, 1, 0] }`) or boxes
(`walls: { from, to, closed: true }`). Start from `TEST_YARD` in `testTemplates.ts`.

A story places it: `placements: [{ id: 'yard', template, at, rotation, mirror?, onSurface? }]`
(rotation 0, 90, 180 or 270, clockwise seen from above, after the mirror; with `onSurface`
the y of `at` is added to the base terrain's height at the footprint's centre). Markers are
then `'<placement>.<marker>'` in world cells. Generator 5 stamps it; nothing else changes
the base. To build one by hand, capture a box of a world with `capture` and check it with
`compare`.

## Protected areas and the margin rule (Kit 1b)

`protect` on an area makes its cells refuse `break`, `startBreak` and `place` ("This place
is protected"; "Protected area" once per entry) while the condition holds, for example
`{ not: { flag: 'gate.open' } }`. Chests inside still open. **The margin rule:** a marker
with `closed: true` (a walled yard) must lie inside protected boxes grown by
`STORY_MARGIN` (5) cells on every side and up to the world top (`{ marker: 'yard.walls',
margin: 5, top: true }`), or a player could build over the wall; `checkStory` refuses it.
Leave a gate the player can walk through: the story bot enters areas on foot first.

## Story camps and map marks (Kit 1b)

`camps: [{ id, species, count, at, tier?, while? }]`: a creature camp at a cell or marker
that exists while `while` holds (looked at on load and when flags change, so no `time` or
`inArea` there); it leaves with its creatures when the condition stops. `naturalCamps:
false` leaves only these. `marks: [{ id, at, symbol: 'flag', reveal }]`: a banner on the map
and the circle while `reveal` holds. The map's "Protected areas" layer outlines the boxes
protected now.

## Trying a story

- With Developer tools on: "New story world" in the world menu lists every story.
- `?test=1&story=<id>` opens a test world of the story (add `save=1&world=<name>` to keep
  it); `getState().flags` and `getState().story` show the state.
- A lab scenario with `story: '<id>'` (`src/scenarios/registry.ts`, e.g. `flags`, `zones`)
  starts where the story is to be tried, its anchor may be a marker (`{ marker: 'yard.gate' }`);
  the dev tools (F4) set and clear its flags, show every trigger's condition and the step
  it last fired, and "Zone outlines" draws every area (protected red).
- `runStoryBot('<id>')` (`src/bot/story.ts`) plays the book. A flag task must be solvable:
  the bot fulfils `flag`, `taskDone`, `all`, `any`, `not { flag }`, `hasItem`, `time` and
  `inArea`; any other leaf on the way to a flag task's flag fails the run naming the rule.
  It never edits a protected cell: it walks out of a zone before it digs.
