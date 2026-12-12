# The story kit: how to write a story (first version, Kit 1a)

The tools of `src/story/` (rules: `src/story/CLAUDE.md`; plan: `docs/kit-1-plan.md`).
Kit 1a gives conditions, flags, areas, triggers, a story's own book and story worlds; zones
and templates follow in Kit 1b, signs in Kit 1c, each adding a section here. Kit 1 holds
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
  ground well into the air catches a player who jumps.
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
task id below 1000, boxes outside the world. A flag set but never read is a warning; the
test pins the warnings of every entry as empty.

## Versions

Raise `version` with every change. A world saved with an older version opens with the
notice "This story was updated" and carries on. Set `resetBelow: n` when worlds older than
version `n` cannot carry on (a moved area, a removed flag): their line in the world list
says "Story updated – restart needed", and "Restart" replaces the world by a fresh one of
the same story and name.

## Trying a story

- With Developer tools on: "New story world" in the world menu lists every story.
- `?test=1&story=<id>` opens a test world of the story (add `save=1&world=<name>` to keep
  it); `getState().flags` and `getState().story` show the state.
- A lab scenario with `story: '<id>'` (`src/scenarios/registry.ts`, e.g. `flags`) starts
  where the story is to be tried; the dev tools (F4) set and clear its flags and show every
  trigger's condition and the step it last fired.
- `runStoryBot('<id>')` (`src/bot/story.ts`) plays the book. A flag task must be solvable:
  the bot fulfils `flag`, `taskDone`, `all`, `any`, `not { flag }`, `hasItem`, `time` and
  `inArea`; any other leaf on the way to a flag task's flag fails the run naming the rule.
