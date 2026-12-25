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

## Story rooms (Story rooms a)

Plan: `docs/story-rooms-plan.md`, decisions 2–14; report: `docs/story-rooms-a-report.md`.
`StoryRunner` (`src/actions/storyRunner.ts`) is the one story step: `LocalSession` and
`HostSession` construct it (`pipeline.test.ts`). **The any rule:** `stepStory` takes a list
of contexts, one per player (own feet, record, ring; the world's flags, time, book,
blocks); a trigger holds when it holds for one of them, the edge is taken on that. One
player is exactly single-player (`storyNet.test.ts`, AC1.2). `checkStory` refuses a
negated player leaf in a trigger and any player leaf in a camp's `while`.

**The host** (`HostOptions.story`: the config and the state handed over, decision 12)
settles after every accepted action or read, every guest pose and its own `noteStory`;
rounds as alone, reported once per settle: `onFlags` for its screen, one `flags { set,
clear, said }` to every guest (said: trigger ids, at most `STORY_SAID_MAX`), before the
`progress` that settle causes. Protection, sign variants and the story's tables use the
acting player's context. `blockAt` reads `StoryBlocks` (loaded chunk, edit, else the
generated cell, kept). Camps: the host's sim on every flag change and at opening.
`close()` returns the state.

**The guest:** `welcome` carries `story` (`{ id, version, base }`, unknown or another
version: join error `terrain`; `options: null`) and the sorted `flags`; the first join
reports `onFlags` once, a rejoin only the difference, never a `say`. A read's `result`
carries `sign` (the variant index, −1 none) and `newest` (a slate's second page); `ClientSession.protectedAt` judges its own
player with the host's flags. `protected` is a reject reason.

**The shell (Story rooms b,** report `docs/story-rooms-b-report.md`): `Multiplayer.openRoom`
passes `Game`'s story config (`sessionStory`) with the `LocalSession`'s `storyState` and the
world's tables; `leave()` hands `HostSession.close()`'s state to the new `LocalSession`
(`useSession`'s fourth argument, `SessionStory.state`), so nothing fires because a room
opened or closed. The host's screen gets `onFlags` and `onSign` through `Multiplayer.wrap`.
`openGuestWorld` puts the welcome's `story` and `flags` into the guest's meta, so
`tablesOf`, the map's marks and zones, the sign panel and "Protected area" work as alone; a
guest's flag change marks nothing unsaved. `syncStoryCamps` runs only while the role is
`off` (and once when a room closes, through `useSession`). "Playing together" shows in
story worlds, not in lab worlds; in test mode `__mc.net.host()` opens a room on a lab
world too (the room's world name is clipped to `WORLD_NAME_MAX`). While a room is open the
dev tools show no "Story" rows (the flag door is the local session's). A guest's book
outcomes use the story's tables (`ClientSession`). Browser proof: `e2e/mpStory.spec.ts`.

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
the adventure's `avoidHostile` rule is off in story worlds (Story 2a replaces it, below);
`holdWeapon` prefers a sword. `play()` starts with
`pass(0)`, so triggers that hold at the start fire before the first task.

**Story 1b.** `inArea` → before the old fallback, an **entry**: when `walkOn` cannot reach
the area, `entryOf` looks for a standing cell outside from which a straight line of at most
`ENTRY_DIG` (2) cells (breakable or air, no water, none protected) leads to a standable cell
of the area; the bot walks there and goes in, breaking only that line (a sealed doorway,
never a wall behind it). `StoryBotRun` reports `lowestHealth`, `died` and `taskMs` (bot
milliseconds per task). The first chapter (`src/story/story1/`) has its own proof in
`src/bot/story1.slow.test.ts` (reachability of every place, the bot's playthrough within
120–600 s of bot time, no death).

**Story 2a.** Guard camps: `guardBase` gives a `TerrainV5`'s `TerrainV4` base when the story
has `naturalCamps`, so `hasGuards` and `GuardGrid` find the base's chambers; `campOf` drops
a camp whose shaft footprint (± `SHAFT_HALF`) meets a placement's box. Avoidance: in a story
with natural camps `avoidZonesNear` lists the natural hostile camps minus the species of the
task being played (`beginTask`, `huntedSpecies`); `goTo` first plans a detour around their
zones (`HOSTILE_ZONE`, at most `DETOUR_DEPTH` 6 nested detours), `walkOn` refuses cells inside them,
the hunt's camp search and the guard fight skip camps whose footprint touches a zone.
`StoryBotRun.zoneVisits` lists the cells the bot stood in inside such a zone (the first
`ZONE_VISITS_KEPT` 64; the slow test asserts none). Pacing: `Bot.timeline` (`taskDone`, `chapterDone`, `levelUp`, `unlocked`,
`firstFind`, `storyChest`, `said`, `xp`) and `openTasks`; `story.ts` names each task's kind
from what solved it; `StoryBotRun` carries `timeline`, `openTasks`, `tasks` and `start` for
`pacingOf` (`docs/story-kit.md`, "The pacing report").

**Story 2b.** Templates with unbreakable cells (wardstones, signs) on a straight way:
`FixedCells` (`src/bot/fixedCells.ts`) lists them per column; `goTo` asks it after the zone
detour (`avoidFixed`): on foot to a cell whose straight way is clear (out through a door),
else straight to two columns before the structure, then on foot. Far targets: `inArea` and
`putBlock`/signs (`approach`) first walk with a larger search (`APPROACH_CELLS`), climbing
out of the pit a mine task dug first (`climbOut`: to open sky on foot, else in a column
without fixed cells); a cell the walk cannot reach is approached along a walk found from
the target back to the bot, followed in reverse (`walkBack`: a way out that dropped two
blocks cannot be walked back; it digs a step there, never stands on a fixed cell's top),
and only then by the straight digging way, stopping `APPROACH_NEAR` (12) away. The bot
reads recipe locks from the story's tables (`unlockTables`), not the adventure's. Proof:
`src/bot/story2.slow.test.ts` (reachability of every place and secret; the bot run),
`fixedCells.test.ts`.

**Story 2c.** The guard fight (`fightGuard`) climbs out of a pit and tries the land way to the
shaft with boxes of 32, 128 and 256 round the two ends (a story world is large); `walkBack`
and the way into a far area (`walkInto`, search budget `APPROACH_CELLS_FAR`, zones kept
away from within `ZONE_RADIUS_FAR`) also keep out of natural hostile zones (`walkOn` takes a
zone radius). Without that the run stops at the Cragkeeper task and walks through camps.

## Plates, open cells and appearing blocks (Trial 1a)

`StoryRunner` keeps every player's feet of the last settle and answers `pressed` from them and from
`StoryEnv.cell` (a solid block in the cell above; alone `storyCell`: the loaded block, else the
edit, else the template's block, so distance never matters and nothing is generated; in a room
`StoryBlocks`). After each settle `LocalSession` asks `StoryRunner.appear` and sets the changes
through `setBlocks` (the pipeline's one door, `onBlocks`). `AppearingBlocks` compares each entry's
condition with the last look: no change costs one condition and reads no block. The last look is not
saved, so the first one after a load compares every cell. The cells become ordinary edits.
`protectedAt(x, y, z, edit?)`: `edit` says what is to be placed or taken; an area that opens the cell for
that block does not count, and `take` needs `StoryEnv.placed` (the cell is an edit).
`Story.rules` (`src/story/rules.ts`): the sessions pass `regenIntervalMs` to `regenerate` and
`applyDamage`. The bot (`pressPlate`, `freePlate` in `src/bot/story.ts`) uses what it carries, else
fetches dirt outside the zone in one trip.

## Closed grounds (Trial 1b)

`docs/trial-details.md`, "The closed ground".

## Checks (moved from `src/story/CLAUDE.md`)

**`checkStory`** (`check.test.ts` on every entry): ids and limits, areas inside the
world, tasks ≥ 1000, every flag a condition reads can be set, every flag task's flag can
be set, the book passes `checkTables` ("book: …"), no trigger without effect, no self-cancelling trigger, no set/clear cycle through a clear; Story 1a: `say` text,
`blockAt` markers and blocks, chests (a chest block after stamping, stacks, one per cell),
a `hunt` task needs a story camp of its species without natural camps; Story rooms a: no
negated player leaf in a trigger, no player leaf in a camp's `while`, at most
`SIGN_TEXTS_MAX` texts a sign; warnings (pinned empty) for
flags set and never read. Trial 1a: open cells (protected area, inside it, placeable, once),
`pressed` (a plate after stamping, nothing solid above), appearing blocks (limits, template cells of
protected areas, no cell twice, none in or under an open cell or on a plate, world leaves), rules.
Trial 1b: a `ground` is a known area round the camp's cell, for a hostile species, its flag a valid name
that no trigger or sign writes; `campBeaten` names a camp with a ground, refused in map rules.
Story 3 H3: `covered` (known marker, `atLeast` up to its cells, `up` up to `STORY_ROOF_UP_MAX`) and `blockIn` (known area, placeable block)
only where `pressed` may stand and in sleep rules; a dark area's `when` has world leaves without `time`; `sleep`: `part` 0–1, `full` needs `home` and its words, marks set valid flags.

## Triggers (moved from `src/story/CLAUDE.md`)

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

## The story step (moved from `src/story/CLAUDE.md`)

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

## The story's book (moved from `src/story/CLAUDE.md`)

**The book:** `tablesOf(meta)` gives the story's tables for a story world (cached per
story; the adventure's levels and XP, `settableFlags`, `partialUnlocks`), else
`PROGRESS_TABLES`. Task type `flag` (`flag`, count 1) is done in the first progress step in
which its chapter is open and its flag set; the Tasks tab and the tracker show "–".
`upgradeBook` never runs for story worlds (their `book` is 1).
