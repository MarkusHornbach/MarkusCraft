# src/actions/ — the action layer

Pure core (see "Architecture invariants" in the root `CLAUDE.md`). Every change to the
world or a player's items goes through here, so the host of a room can apply the actions
of every player (`src/net/CLAUDE.md`).

## Files

- `actions.ts` (types, `decodeAction`), `apply.ts` (`applyAction`), `Session.ts`
  (`Session`, `LocalSession`), `playerRecord.ts`, `storyRunner.ts` (`StoryRunner`: the
  story step of `LocalSession` and a room's host, Story rooms a)
- `pipeline.test.ts` guards the rules below.

## One pipeline for changes (action layer)

`Game` and the UI never change blocks, the selected slot or the inventory themselves.
They build a plain action (`{ kind, ... }`, JSON-safe) and call `session.submit(action)`;
the world and the screen change when the session's listener reports back (`onBlocks`,
`onPlayer`, `onResult`). Never read a result from `submit`'s return: a later session may
answer asynchronously. `applyAction` is pure and never mutates its inputs;
`PlayerRecord`s are immutable.

`src/actions/pipeline.test.ts` fails if `.setBlock(` is called anywhere but in
`actions/Session.ts`, `net/HostSession.ts` (the host applies an action),
`net/ClientSession.ts` (a guest applies the host's blocks) and once in `Game.ts` (the
test API tool), if `.setState(` is called outside the three sessions (Phase 8 part B3a) or a
chest state is built from slots outside `src/actions/`, `blockState.ts`, `world/loot.ts`
and the guest that applies the host's slots, if a slot-changing inventory function is called outside `src/actions/`
(one call in `Game.ts` for `give`), or if `replaceRecord` is called outside the test
tools and the lab's dev tools (`src/game/lab.ts`, Lab 1b). Phase 8: it also fails if `stepProgress` is called outside `actions/Session.ts` and
`net/HostSession.ts`, `replaceProgress` outside the test tool `setProgress`, or a record's
`xp`, `found` or `crafted` is given a value outside `src/progress/`, `src/actions/`, the
save format and the test world of `progress=all`. Polish 2: a record's `track` is given a
value only in `src/actions/`, the save format and once in `Game.ts` (`getState`). Slots in actions and records count from 0; keys, HUD and
`getState().selectedSlot` count from 1.

## Actions and reasons

`break`, `place`, `selectSlot`, `startBreak`, `moveStack`, `discard`, `setBarSlot`
(Creative only), `craft { recipe }` (Gathering only), `track { task }` (Adventure only,
Polish 2), `hurt` (Adventure, Phase 9 part B: `src/health/CLAUDE.md`), `hit` and `eat` (Phase 9 part C,
reasons `gone`, `healthy`: `src/hunting/CLAUDE.md`), `read` (Kit 1c, a sign:
`src/story/templates/CLAUDE.md`), `hint { task }` (Guide 1a: opens the next hint level of a story task; refused `invalid`, `locked`, `done`; the story runner writes the `guide.` flag, locally and in a room's host), and the chest actions (below). A refusal carries a short reason
(`reach`, `unbreakable`, `occupied`, `full`, `early`, `missing`, `mode`, `station`,
`support`, `rate`, `locked`, `notEmpty`, `invalid`, `gone`, `healthy`, `protected`: Kit 1b, `done`: Guide 1a, `food`: Trial 1c,
`src/story/templates/CLAUDE.md`) that the UI maps to a text (`rate`, a
room's limit for guests, has none); `ActionResult.notices` is a list of `{ item, count }`, not of strings.
A `break` may return two block changes: the broken cell, then the cell above it if a
block that needs support stands there (the support rule: `src/world/CLAUDE.md`). **Leaf
decay (Camp 1a):** an accepted `break` of a log (both modes) appends the generated leaves it
held after those cells (`addDecay`, `src/world/CLAUDE.md`): no drops, no notice, no progress
event (`eventsOf` reads the broken block only), one `blocks` message in a room.
`ActionContext.keepLeaf` (placed leaves, story placements) is built only by the sessions,
like `protectedAt`. Break
time 0: `Game` submits `break` in the step in which the `startBreak` was accepted.

## Chests (Phase 8 part B3a)

`ActionContext.states` reads block states (the world, or the host's `FarReader`); an
accepted result may carry `states: StateChange[]`, which the sessions set after the blocks
and report through `onStates`. Actions (both modes; the cell's rules, then the block must be
a chest, else `invalid`): `chestMove { x, y, z, from, fromChest, to, toChest, item }`
(move, merge, swap as `moveStack`, inside a side or across; Creative swaps equal items),
`quickMove { x, y, z, slot, fromChest, item }` (onto stacks of the item first, then free
slots: chest in slot order, player 9–35 then the bar, Creative the bar; `full` if nothing
moved), `takeAll { x, y, z }` (`missing` if empty, `full` if nothing moved), `openChest`
and `closeChest {}` (change nothing; a room tracks viewers). `item` is the item the screen
showed: another item or an empty slot answers `missing`. Creative player slots are 0–8
(9–35 `invalid`). Every accepted move stores the chest explicitly; placing a chest stores an
empty one. **Breaking a chest:** Adventure needs room for the chest and all its contents
together (`startBreak` and `break`, `full`, HUD "No room for the chest's items"), then adds
them with one notice per item kind and removes the state; Creative answers `notEmpty`
("Empty the chest first") while it holds items. The support rule is unchanged.

## Progress (Phase 8 part A)

`ActionContext.progress` is the world's task book: `craft` answers `mode`, `invalid`,
`locked` (the recipe's level or task not reached and never crafted, `recipeUnlocked`), `station`, `missing`,
`full`. `LocalSession` holds the book next to the record: after an accepted action in an
Adventure world it runs `eventsOf` and `stepProgress` (`src/progress/CLAUDE.md`);
`notePose(y)` (once per simulation step from `Game`) runs the pose step; records changed by
XP go through `onPlayer`, the book through the new `onProgress(progress, outcomes)`. In a
room the host's session does the same for every player (`src/net/CLAUDE.md`, "Shared
progress"). Story worlds (Kit 1a): `ActionContext.tables` is the story's book (locks
follow it); `LocalSession` and a room's host run the story through `StoryRunner` after
accepted actions and in `noteStory`, report `onFlags`; the lab's flag door:
`src/story/CLAUDE.md`.

The tracked task (Polish 2, `track`): `docs/architecture.md`, "The tracked task".

## Game modes

A world is Creative or Gathering for ever (`WorldMeta.mode`). The id `gathering` stays in
code, saves, actions and URLs; every text shows it as "Adventure" (Phase 8). Creative: flying,
unlimited blocks, instant breaking, the palette. Gathering: no flying (key, touch button,
`setPlayer` and controls list), placing takes the item from the selected slot, breaking is
timed: `startBreak` records `record.breaking`, `break` is accepted once `breakTimeMs` of
simulation time has passed (otherwise `early`) and puts `dropOf(block)` into the
inventory (`full` if it has no room; then the block stays). `selectSlot`, `moveStack`,
`discard`, `craft` and a Gathering `place` clear `record.breaking`.

The action clock is the simulation time (`simSteps × 1000 / 60`), so notices and break
times are deterministic in test mode. In a room it is the host's clock instead
(`src/net/CLAUDE.md`, "Gathering together"). Tools, gating and recipes:
`src/items/CLAUDE.md`. `rest` (Camp 1b; `reach`, `invalid`, `locked`): `docs/camp-details.md`.

Before changing actions read the "Decisions and deviations" of `docs/phase-3a-report.md`;
for the break rules `docs/phase-3b-report.md` and `docs/phase-3c-report.md`.
