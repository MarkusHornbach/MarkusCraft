# Story kit internals (moved from `src/story/CLAUDE.md`)

Rules of `src/story/` that did not fit its nested file (Story 1a, docs room). Read them before changing story worlds or the story bot.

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

**Story 1a.** `hasItem` and `blockAt` take an item from a story chest first (`takeFromChest`:
walk, `openChest`, a `quickMove` per stack, `closeChest`), else `obtain`. `blockAt`
(`putBlock`): the marker, protection and a solid neighbour face are checked first, then the
item, a walk within reach, a break of what is in the cell, `placeAt`. `solved.blockAt` and
`solved.chest` count them; `StoryBotRun.said` lists the notices. The bot's creature sim
holds the story camps (`syncStoryCamps` at start and on every flag change); `hostileCampsNear`
and the hunt's camp search list them, natural hostile camps only with `naturalCamps`;
`avoidHostile` is off in story worlds; `holdWeapon` prefers a sword. `play()` starts with
`pass(0)`, so triggers that hold at the start fire before the first task.

**Story 1b.** `inArea` → before the old fallback, an **entry**: when `walkOn` cannot reach
the area, `entryOf` looks for a standing cell outside from which a straight line of at most
`ENTRY_DIG` (2) cells (breakable or air, no water, none protected) leads to a standable cell
of the area; the bot walks there and goes in, breaking only that line (a sealed doorway,
never a wall behind it). `StoryBotRun` reports `lowestHealth`, `died` and `taskMs` (bot
milliseconds per task). The first chapter (`src/story/story1/`) has its own proof in
`src/bot/story1.slow.test.ts` (reachability of every place, the bot's playthrough within
120–600 s of bot time, no death).
