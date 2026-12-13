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
