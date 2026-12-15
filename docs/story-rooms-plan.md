# Story rooms plan – story worlds in a multiplayer room

This plan makes story worlds playable in a room for **every** story, with no change to
any story's data. It holds no story content: it names tools, rules, tests and numbers,
never what a story says or where its places are (`docs/story-1-content.md` and
`docs/story-2-content.md` were not read for it).

Read `CLAUDE.md`, `docs/story-kit.md`, `src/story/CLAUDE.md`, `src/story/templates/CLAUDE.md`,
`docs/story-internals.md`, `src/net/CLAUDE.md`, `src/game/CLAUDE.md`, `src/actions/CLAUDE.md`,
`e2e/CLAUDE.md`, `docs/test-tiers.md`, `docs/test-1c-plan.md` (6.1–6.3, 6.6) and the
"Decisions and deviations" of `docs/phase-8a2-report.md`, `docs/phase-9a2-report.md` and
`docs/kit-1c-report.md` first.

The implementation sessions are autonomous: they do not ask the owner questions. Where this
plan leaves a detail open, choose the simplest option consistent with it and record it in
the part's report (`docs/story-rooms-a-report.md`, `docs/story-rooms-b-report.md`), section
"Decisions and deviations". Tests name their criterion in the title, as "Story rooms
AC1.4".

## 1. Goal

A story world can be opened to others and joined, by up to four players as any world.
Everything a story does works for every player: triggers, flags, flag tasks, protection,
signs, notices, story chests, story camps, map marks, zones and `blockAt`. The host runs
the story; guests show what the host sends. Story 1 and every test story work in a room as
they are. Story 2 (`docs/story-2-plan.md`) waits for this plan to be built.

## 2. Findings of the planning session (2026-12-15, checked in the code)

- **Nightly** (issue #70, last run 2026-12-14 21:16 UTC, status `incomplete`): the same
  state the Story 2 planning session found earlier today. Gate on `main` green (#841),
  e2e-nightly green, perf green (`story.step` flagged +84 % at 0.0088 ms, far below its
  0.05 ms limit; three samples, noise), quarantine empty. The red tier is the flake hunt,
  cancelled by its time limit with no report: no test failure. The quarantine candidates
  are the old ones from before Test 1c2's merge (#79); `mpHunting` Polish 3 AC4.6 (#838) is
  single. Classified: no regression, nothing quarantined, no fix PR. The issue is younger
  than two days after `main`'s last commit: the nightly is on. Latest `perf-run` issue:
  #37.
- **Pi side** (`sync/status.md` of the owner's `pi-infra`, read only): the Pi builds main
  and every PR preview with the build variables; signaling, STUN and per-site storage hold;
  every earlier protocol change needed nothing on the Pi. Nothing in this plan changes
  that (section 13).
- **What a room does with a story world today** (the gaps of the brief, each confirmed):
  1. `HostSession.decide` builds the `ActionContext` **without `tables` and without
     `protectedAt`**, and `runProgress` calls `stepProgress` without tables: in a room a
     story world would lock recipes by the adventure's book and protect nothing, for the
     host's own player too.
  2. **No story step in a room:** only `LocalSession` holds a `StoryState`; `HostSession`
     has no triggers, flags, flag events of the book or signs. `HostLocalSession` has no
     `noteStory`, `protectedAt` or `changeFlags`.
  3. **The protocol:** `welcome` has no story record and no flags (a generator 5 world
     would reach the guest with `options` from `optionsOf`, which has no story); there is
     no flags message; a `read` result carries no text; and **`protected` is missing from
     `REJECT_REASONS`** (`src/net/protocol.ts`), so a guest's decoder would refuse the
     host's answer to a protected break as a broken message (Kit 1b report, decision 3).
  4. **`blockAt`** reads through `blockLookup` with `hasChunk`: an unloaded chunk never
     holds. The host loads only its own chunks; a guest building far away would never fire
     its trigger. `FarReader` would see it, but its cache is 32 chunks shared with the
     host's creatures (`CREATURE_FAR_RESERVE`), so reading it on every story step could
     thrash it.
  5. **Story camps** are synced by `Game.syncStoryCamps` on the screen's flag changes; the
     host's creature sim is the room's (9A2), so a room would follow the host's screen
     only, and a guest's screen must not touch a sim it does not have.
  6. **Menus:** `PauseScreen.roomsShown()` hides "Playing together" in lab and story
     worlds; `Game.openRoomFromMenu` refuses a story world. The test API
     `__mc.net.host()` calls `Multiplayer.openRoom` past both.
  7. **Opening and closing a room** swaps sessions: a new `LocalSession` starts its story
     with `loadedState` (every trigger false), so a trigger that holds would fire again,
     with its notice, every time a room closes; the same would happen when a room opens.
  8. **Saving:** the host's `Game` keeps the flags from `onFlags` and saves them in the meta
     as now; guest entries carry records only. Nothing new needs saving (section 6.9).
  9. **Story chests** are derived from `TerrainV5.lootAt` by `World.stateFor`, which both
     the guest's world and `FarReader.getState` use: they already work like generator 4's
     loot chests (Phase 8 part B3b).
- **Which condition leaves read a player** (`src/story/conditions.ts`): `inArea` (feet),
  `hasItem` (inventory), `level` and `feature` (record), `playerRing` (feet). `tracked`,
  `inRoom` and `hasTarget` are refused in stories. Every other leaf reads the world: `flag`,
  `time`, `taskDone`, `chapterReached` (the shared book), `mode`, `generator`,
  `storyWorld`, `always`, `blockAt`.
- **What the stories use** (leaf kinds only): no story negates a player leaf (`not` over
  `inArea`, `hasItem`, `level`, `feature`, `playerRing`) in a trigger; every camp `while`,
  every mark `reveal` and every `protect` of the test stories and Story 1 reads flags or
  `always` only. The rules below therefore change no story's data.
- **Documentation room** (bytes of 8 000; root 25 000): root `CLAUDE.md` 23 615,
  `src/net/` 7 447, `src/game/` 7 307, `src/actions/` 7 116, `src/story/` 7 087,
  `src/story/templates/` 5 828, `e2e/` 7 986, `docs/story-internals.md` 3 676 (no limit).

## 3. Guiding principles (from the brief, binding)

1. **Generic, not per story:** every story works in a room with no data change, or with a
   documented rule that `checkStory` checks.
2. **One pipeline:** guests' actions go through the host's `applyAction`; the story step is
   pure and runs only on the host; guests show what the host sends.
3. **Test stability first:** room logic is proven in `netRig` unit tests; browser room
   specs are few and use the room clock and the delivery barrier of Test 1c.
4. **Owner decisions stay binding:** no Pi addresses anywhere; multiplayer is played from
   the Pi's builds; worlds are stored per site.
5. **Testing principle:** no device test; every point is startable from a lab scenario or
   a test URL.

## 4. Decisions taken by the planning session

Each decision names its reason.

1. **Two parts:** **Story rooms a** (the shared story runner, the host's story step,
   protection, the protocol, the guest session; pure, proven in `netRig`) and **Story
   rooms b** (the shell: `Game`, menus, the guest's screen, lab points in rooms, one
   browser room spec file, docs). Reason: the brief separates protocol and host logic from
   menus and specs; part a alone is about the size of 9D2 without its spec, part b about
   9B2's shell and spec work (sizing in section 10).
2. **One story runner for both sessions.** The settle loop, the sign read and the flag
   events move out of `LocalSession` into `src/actions/storyRunner.ts` (`StoryRunner`,
   pure), used by `LocalSession` and `HostSession` alike. Reason: two copies of the edge
   logic would drift; with one, a room with one player behaves as single-player by
   construction, and a test proves it (AC1.2).
3. **The room rule for triggers ("any player"):** a trigger's condition **holds when it
   holds for at least one player in the room**, each player evaluated whole with its own
   feet, inventory, record and ring; flags, time, book and blocks are the world's. The edge
   is taken on that combined value. With one player this is exactly today's rule.
   Reason: it needs no data change, `all: [inArea, hasItem]` keeps its meaning (one player
   in the area holding the item), and a flag a trigger sets is set once for everyone.
   **Rejected:** "each player" (an edge per player): a non-`once` trigger with a `say`
   would show its notice again for every player who arrives, which no story was written
   for.
4. **No negated player leaf in a trigger** (new `checkStory` refusal): under the any rule
   `not: { inArea: 'x' }` would mean "some player is outside", which surprises a story
   writer. No story uses it, so the refusal changes no data. Sign texts (`if`) and `protect`
   may negate player leaves: they are evaluated for one player (decisions 5 and 6).
5. **Protection follows the acting player:** `protect` is evaluated with the actor's own
   context (pose, record) and the world's flags, exactly as single-player evaluates it for
   its one player. Each screen shows "Protected area" and the map's zones with its own
   player's context.
6. **Sign texts follow the reader:** the host chooses the variant with the reader's
   context and the flags before the read; the reader's `result` carries the variant's index
   (`sign: n`, −1 for "Nothing is written here."), not the text. The guest has the same
   story (same build, `hello` checks it) and draws the lines itself. Only the reader sees
   the panel; the sign's `sets` reach everyone as flags. Reason: a few bytes instead of up
   to 280 characters, and no text decoder to harden.
7. **Notices go to everyone:** a `say` is the world's news: every screen in the room shows
   it once, whoever made the trigger fire. "Protected area" and pickups stay per screen.
8. **Flags travel as changes:** `welcome` carries the story record (`{ id, version, base }`)
   and the sorted flags; the new host message `flags { set, clear, said }` carries one
   settle's changes and the ids of the triggers whose `say` to show (the guest looks the
   text up). Exactly one `flags` per settle that changed flags, sent to every guest
   **before** the `progress` and `record` messages that settle causes.
9. **The cause of a settle:** the host settles the story (a) after every accepted action
   or read of any player, (b) after every pose it accepts from a guest, and (c) once per
   simulation step of its own screen (`HostLocalSession.noteStory`, as single-player). Each
   settle evaluates every player. A flag task finished by it names the player of its cause
   (`by`; the host for (c)). Reason: a guest's entry is seen at its own pose message, so the
   credit goes to the right player, and a host whose tab is hidden still settles on every
   guest message.
10. **Story camps are the room's:** while a room is open, `HostSession` (which holds the sim
    and the flags) calls `CreatureSim.setStoryCamps` on every flag change; `Game` syncs them
    only outside rooms and once when a room closes. A guest's screen never syncs (it has no
    sim). **New `checkStory` refusal:** a camp's `while` reads no player leaf (camps belong
    to the world and are only looked at on load and on flag changes). No story uses one.
11. **`blockAt` in a room reads the world, not the loaded chunks:** the host's reader is
    the loaded chunk if there is one, else the recorded edit of the cell
    (`World.edits`), else the cell's generated block, generated once and kept per cell
    (`StoryBlocks`, a memo of at most the story's `blockAt` cells; never `FarReader`'s
    shared cache). Reason: a guest's build anywhere fires its trigger, and no chunk is
    generated twice for it. **Single-player stays as it is** (an unloaded chunk never
    holds): changing it is out of scope; the difference only shows for a cell in a chunk
    the single player has unloaded, and is recorded in `docs/story-kit.md`.
12. **The story state crosses room boundaries:** opening a room hands the `LocalSession`'s
    whole `StoryState` (flags and each trigger's last value) to the room; closing it hands
    the room's state back to the new `LocalSession`. Nothing fires because a room opened or
    closed. A load stays the only "after a load" (`loadedState`).
13. **The book in a story room** uses the story's tables everywhere (`ActionContext.tables`
    for every player's `craft`, `stepProgress`'s tables), and a flag change is a flag event
    of the shared book, as alone. XP for a finished task goes to everyone present (Phase 8
    A2, unchanged), first finds and crafts to the actor.
14. **Joining:** `welcome` of a story world says `generatorVersion: 5`, `options: null` and
    `story`; the guest finds the story in its build (`storyById`), checks the version is its
    own and checks the terrain checksum with generator 5. An unknown story or another
    version is the join error `terrain` (it cannot happen between equal builds; the check
    keeps a forged welcome out). A guest never stores the world, so `resetBelow` and the
    "story was updated" notice concern only the host's world list: a world below
    `resetBelow` cannot be opened, so it cannot be hosted.
15. **Menus:** "Playing together" appears in a story world's pause menu as in any world;
    the room list shows the world's name as today (a story world is named after its
    story). Lab worlds keep no room panel. **In test mode `__mc.net.host()` may open a room
    on a lab world** (it already reaches `Multiplayer.openRoom`): part b makes that work for
    a story lab world, so every room spec starts at a lab point. While a room is open, the
    dev tools' flag switches and trigger lines are hidden (the flag door belongs to
    `LocalSession`).
16. **Proof stories: the existing ones, no new test story.** `kit-all` (areas, protection,
    the sign, the gate, the camp, the mark) and `kit-extras` (`blockAt`, the story chest,
    `say`, the hunt camp) together use every tool; playing them in a room proves principle 1
    directly. Story 1 gets one browser room test at one of its lab points. A new test story
    would add a checksum, a bot proof and scenarios for no extra coverage.
17. **Balance in groups:** no scaling by player count. The shared book makes a group
    faster and fights easier (Story 2 plan, 5a); story camps keep their count. Recorded,
    not measured.
18. **The story bot stays single-player**, and story pacing stays a single-player proof.

## 5. The room rules for story writers (go into `docs/story-kit.md`, part b)

| Element                                                 | In a room                                                                                      |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Trigger `when`                                          | holds when it holds for at least one player (each player whole); fires on that edge            |
| `inArea`, `hasItem`, `level`, `feature`, `playerRing`   | that player's own; never under `not` in a trigger (`checkStory`)                               |
| `flag`, `time`, `taskDone`, `chapterReached`, `blockAt` | the world's (the room's time of day, the shared book, any chunk)                               |
| `say`                                                   | shown once on every screen                                                                     |
| `protect`                                               | for the player who acts; each screen shows its own zones                                       |
| Sign text                                               | for the reader, with the flags before the read; only the reader sees the panel; `sets` for all |
| Story chest                                             | one chest for everyone: whoever takes first                                                    |
| Camp `while`                                            | world leaves only (`checkStory`); the host's sim holds the camp for everyone                   |
| Mark `reveal`                                           | each screen with its own player                                                                |
| Flag task                                               | the shared book; the finishing player's name in the notice                                     |

## 6. Specification

All pure core unless named; constants in `src/game/config.ts`.

### 6.1 The story runner (`src/actions/storyRunner.ts`)

`StoryRunner` holds the `StoryState`, the `SessionStory` config and a `StoryBlocks` reader;
the sessions call it, it never sends anything itself.

- `settle(players: StoryPlayer[]): StorySettle` runs `stepStory` and the book's flag events
  until they settle (at most `STORY_TRIGGER_PASSES` rounds, as now) and returns the
  changes, the fired triggers and the `say` ids in order. `StoryPlayer` is one player's
  condition context (feet, record, ring); the book step is a callback the session supplies,
  so `LocalSession` and `HostSession` keep their own `stepProgress` calls
  (`pipeline.test.ts`).
- `stepStory` takes a list of contexts (decision 3): `holds` is true when the condition
  holds in one of them. One context is today's call; `storyStep.perf.test.ts` keeps its
  limit for one player.
- `read(cell, reader)`: the variant index with the reader's context, then the sign's
  `sets` as flags (one settle).
- `protection(actor)`: the `protectedAt` of an action, one context for the whole action
  (as `protectionOf` now).
- `state` / `restore(state)` for decision 12; `loadedState` stays the constructor's.
- `pipeline.test.ts`: `stepStory`, `applyFlags`, `signText` and the read only in
  `storyRunner.ts`; `.changeFlags(` only in `src/game/lab.ts` (unchanged); `StoryRunner`
  constructed only in `Session.ts` and `HostSession.ts`.

### 6.2 The host

- `HostOptions.story?: { config: SessionStory; state: StoryState }` (null outside story
  worlds) and `HostOptions.tables`. Every `decide` passes `tables` and the actor's
  `protectedAt`; `runProgress` passes `tables`.
- The settles of decision 9; each evaluates every member (`StoryPlayer` from its last pose
  and record). `HostLocalSession` gets `noteStory`, `protectedAt` (the host's own player)
  and no `changeFlags`.
- A settle that changed flags: the host's listener `onFlags` (the host's screen), then one
  `flags` to every guest, then the book's events through `runProgress` (one `progress` at
  most per settle), then records. Story camps follow (decision 10).
- A guest's accepted `read`: its `result` gets `sign` (decision 6), sent after the flags
  and records of the read's own settle, as every result comes last today.
- `close()` returns the story state with the guest entries (decision 12).
- The time of a settle is the room's `timeOfDay(now)`.

### 6.3 `blockAt` far from the host (`StoryBlocks`)

`src/story/blockLookup.ts` gains a second reader: loaded chunk, else `World.edits` of the
cell, else the generated block of the cell, kept in a `Map` per cell after the first
generation (`generateChunk` of that chunk once; the chunk is dropped, the cell kept). A
counter `StoryBlocks.generated` counts chunk generations: at most one per distinct chunk
of the story's `blockAt` cells over a whole run, however many settles read them. The host
uses it; `LocalSession` keeps today's reader.

### 6.4 The protocol (`src/net/protocol.ts`)

- `REJECT_REASONS` gains `protected`.
- `welcome`: `story: { id, version, base } | null` (validated as the save's story record)
  and `flags: string[]` (sorted, distinct, valid names, at most `FLAGS_MAX`).
- Host message `flags { set: string[], clear: string[], said: string[] }`: valid flag names,
  each list at most `FLAGS_MAX`; `said` trigger ids, at most `STORY_SAID_MAX` (new, 16: the
  screen shows only the last anyway); a message with nothing set or cleared is refused.
- `result` (ok): optional `sign`, an integer from −1 to `SIGN_TEXTS_MAX` − 1 (the variant
  index; absent: no story entry for the sign). `SIGN_TEXTS_MAX` (new, 16) also becomes a
  `checkStory` limit on a sign's variants; every story has far fewer.
- Decoders refuse anything else (`protocol.test.ts`); a guest of an older build never meets
  this one (`hello` checks `build`).

### 6.5 The guest (`ClientSession`)

- From `welcome`: the story (`storyById`), its version check (decision 14), the flags;
  `onFlags(flags, changes, [], [])` once with the welcome's set (no notice). A reconnect's
  `welcome` reports only the difference to the flags it held, and no `say`.
- `flags`: applies them, reports `onFlags(flags, changes, [], said texts)` (unknown trigger
  ids give no text).
- `result.sign`: `onSign(cell, view)` before `onResult`, the view built from its own story
  (`signView(sign, index)`, pure, in `src/story/signs.ts`).
- `protectedAt(x, y, z)` for the screen only (the notice line and the crosshair): its own
  player's context and the host's flags; it decides nothing.

### 6.6 The shell (`Game`, `Multiplayer`, part b)

- `Multiplayer.openRoom` passes the story config, the runner's state and the tables;
  closing restores the state into the new `LocalSession` (`createSession` takes it).
- `openGuestWorld` puts `story` and the flags into the guest's meta, so `tablesOf`,
  `layoutOf`, the map's marks and zones and the sign panel work unchanged.
- `onFlagsChanged` on a guest: flags and the notice; no `markMetaDirty`, no camp sync.
- `syncStoryCamps` only while `mp.role` is `off`, and once when a room closes.
- `PauseScreen.roomsShown()` is true in story worlds; `openRoomFromMenu` drops its story
  refusal; lab worlds unchanged except the test API (decision 15).
- The dev tools hide the flag switches and trigger lines while a room is open.

### 6.7 Checks (`checkStory`)

Two refusals (decisions 4 and 10): "trigger "x": `not` over a player leaf (inArea)" and
"camp "x": while reads a player leaf (hasItem)"; and the limit of 6.4, a sign with more than
`SIGN_TEXTS_MAX` texts. `check.test.ts` passes on every entry of
`STORIES` with no change and no warning.

### 6.8 Traffic

`flags` messages are rare (a few per minute of play); a `read`'s `sign` adds about 10
bytes. Measured in `netRig` (30 s of room time, four moving players crossing two areas of
`kit-all` back and forth, reading the sign every 5 s): the story's bytes (welcome's story
fields excluded) at most **0.2 kB/s** from the host, and the host's total within the 20
kB/s limit of `docs/architecture.md`; the earlier traffic pins (poses, creatures,
progress, chests) unchanged.

### 6.9 Saving

Nothing new is saved: the host's meta keeps the flags (as alone), guest entries keep
records, the triggers' last values stay in memory (decision 12 hands them across room
boundaries within one opening of the world). No save format change, no generator change.

## 7. Acceptance criteria

### Story rooms a (pure, `netRig` and units)

- **AC1.1** Docs room first: `src/net/CLAUDE.md`, `src/actions/CLAUDE.md` and
  `src/story/CLAUDE.md` at ≤ 7 000 bytes before other changes (pure moves to
  `docs/architecture.md` or `docs/story-internals.md`, a pointer left); at the end each
  touched nested file ≤ 7 600, the root ≤ 24 200; `npm run docs:budget` passes.
- **AC1.2** One runner: `LocalSession` runs on `StoryRunner`; the existing story, sign,
  protection and pipeline tests pass unchanged. **Equivalence:** a scripted sequence of
  poses, actions and reads through every tool of `kit-all` and `kit-extras`, run once
  through `LocalSession` and once through a room with only the host, gives the same flag
  changes, fired triggers, `say` order, book, records and sign views.
- **AC1.3** The any rule (decision 3), each in a rig with a host and two guests: a guest
  alone in an area fires the trigger (host outside); a second player entering while the
  first stays does not fire again; `all: [inArea, hasItem]` with the item held by a player
  outside the area does not fire, by the player inside does; leaving and coming back fires
  as alone; `level` and `hasItem` read the matching player's record.
- **AC1.4** **A guest's protected break is refused:** `startBreak`, `break` and `place` of a
  guest in a protected cell answer `protected` (decoded by the guest, not an error); a cell
  outside is accepted; after the flag that lifts the protection the same break is
  accepted. Per actor: a test story fixture (in the test, not in `STORIES`) with `protect:
{ not: { hasItem } }` refuses the player without the item and accepts the one with it.
- **AC1.5** **A guest's sign read shows the right text:** in `kit-all` the guest's
  `onSign` view equals the `LocalSession` view for both variants (before and after the
  meadow), the read's `sets` reach the host and every guest as flags, and the next read
  shows the other variant; a sign block without an entry gives `null`.
- **AC1.6** **A guest's build far from the host fires its trigger:** the host stands with
  its chunks loaded at least 6 chunks from `kit-extras`'s socket; the guest places the
  block there; `socket.lit` is set in the same settle, the `say` reaches everyone; breaking
  it again turns the condition false (no new fire); `StoryBlocks.generated` ≤ the distinct
  `blockAt` chunks over the test.
- **AC1.7** **Flags and notices reach every guest exactly once:** three guests; for every
  settle that changed flags each guest gets exactly one `flags` message (the link counts),
  each `say` is reported exactly once per screen, the host's `onFlags` once; flags arrive
  before the `progress` they cause; a settle that changes nothing sends nothing.
- **AC1.8** **A reconnecting guest gets the current story state:** a guest drops, flags
  change meanwhile (by the host), the guest rejoins: its `welcome` flags equal the host's,
  it reports the difference once, shows no `say`, and its sign read uses the new flags.
- **AC1.9** Flag tasks and the book: a flag task finished by a guest's action is done for
  all, `by` names that guest; the story's tables lock a guest's `craft` as alone; XP to
  everyone present.
- **AC1.10** Story camps (decision 10): with a sim, `kit-all`'s camp exists for the guest
  (creature rows) while the gate is shut and leaves (`gone`) when a guest's action opens
  it; `checkStory` refuses a player leaf in `while` and a negated player leaf in a trigger;
  every entry of `STORIES` passes `check.test.ts` unchanged, no warning.
- **AC1.11** State across room boundaries (decision 12): with a trigger holding when the
  room opens and when it closes, no trigger fires and no `say` appears by the opening or the
  closing; the flags after closing equal the room's.
- **AC1.12** Every story joins: for each entry of `STORIES` a guest joins a world of it
  (generator 5, checksum, story, flags), and a forged `welcome` with an unknown story or
  another version ends in the join error `terrain`. Story chests: a guest's `quickMove`
  from an untouched `kit-extras` chest takes the derived contents; the host and a second
  guest see the chest's change.
- **AC1.13** Traffic (6.8) within its limits; the earlier pins unchanged. Perf tier:
  `story.room` (four players, 64 triggers, 32 areas) one settle below 0.2 ms
  (`storyRoom.perf.test.ts`).
- **AC1.14** `pipeline.test.ts` guards 6.1; `protocol.test.ts` covers 6.4; coverage of the
  new code in the 85 % scope.

### Story rooms b (the shell, one browser spec file)

- **AC2.1** Docs room first as AC1.1 for `src/game/CLAUDE.md`, `src/ui/CLAUDE.md` and
  every other nested file the part touches; at the end ≤ 7 600 each, root ≤ 24 400.
- **AC2.2** Menus: a story world's pause menu shows "Playing together" and opens a room; a
  lab world's does not (`e2e/story.spec.ts`, the Kit 1 AC1.11 check turned round;
  `e2e/lab*.spec.ts` unchanged).
- **AC2.3** `e2e/mpStory.spec.ts`, test 1 (`kit-all`, from its lab point, hosted through
  the test API, one guest, step clock and barrier): the guest's break in the yard is
  refused with "This place is protected" on its screen; the guest reads the sign (the panel
  shows the variant's lines, `ui.sign`); the host's screen shows the flag; the guest walks
  into the meadow, `clue.found` and `gate.open` follow on both screens with the book's
  tasks; the gate's mark appears on the guest's map items; the guest's break in the yard is
  now accepted; `verifyLight()` 0 on both.
- **AC2.4** `e2e/mpStory.spec.ts`, test 2 (Story 1, one of its lab points, chosen by the
  part so a guest finishes one flag task with real actions): the guest's step finishes the
  task for both screens and the task's notice names the guest; the notice of a `say`, if
  the step has one, shows on both.
- **AC2.5** Joining from the world menu: `e2e/mpMenus.spec.ts` unchanged; one check in
  `mpStory.spec.ts` that the guest's `getState().story` and `.flags` equal the host's after
  `joinRoom`, and that closing the room leaves the host in its story world with the same
  flags and no notice.
- **AC2.6** Stability: `mpStory.spec.ts` passes `--repeat-each 3` locally with
  `MC_CONTAINER_GPU_STALL=1`, and a `repeat.yml` run of it × 20 without retries passes 20
  of 20 before the pull request is opened (run id in the report). No `@nightly`.
- **AC2.7** `docs/story-kit.md` gets "Stories in rooms" (the table of section 5);
  `docs/story-internals.md` and `src/net/CLAUDE.md` the room rules; `CLAUDE.md` the status
  row; the report names the Pi side (section 13).
- **AC2.8** Every earlier room spec and story spec the part touches passes; the shards are
  rebalanced only if a shard passes 15 minutes.

## 8. Test strategy (`docs/test-tiers.md`)

- **Unit (gate, ordinary pass):** the runner (any rule, equivalence, read, protection,
  restore), `StoryBlocks` with its counter, `checkStory`'s two refusals, the protocol
  decoders, and `src/net/storyNet.test.ts` on `netRig` for AC1.3–AC1.12 (step clock,
  `timeouts: false`, link counts for "exactly once"). Counters, never times.
- **Slow pass:** none new; `story.slow.test.ts` and `story1.slow.test.ts` must pass
  unchanged (the runner extraction may not move a bot result).
- **Perf tier:** `storyRoom.perf.test.ts` (AC1.13); run once in part a.
- **Browser (gate):** one new file, `e2e/mpStory.spec.ts`, two tests (project
  `multiplayer`), on the step clock with `stepRoom` / `settleRoom`, waits on state only;
  plus the changed check in `e2e/story.spec.ts`. No reference screenshot (nothing new is
  drawn: the panel, the notice and the map items are the single-player ones).
- **Equivalence before specs:** a room behaviour a browser test would catch must first
  fail a `netRig` test; the spec checks the wiring of the screen, not the rules.

## 9. Implementation steps

Each step ends with `npm run check`, `npm run build`, the affected specs, a commit and a
push (hard rule 4).

### Story rooms a (branch: the session's, else `story-rooms-a`)

1. Docs room (AC1.1).
2. `StoryRunner` and the list form of `stepStory`; `LocalSession` on it; the pipeline
   guards; the equivalence test needs the host, so it lands in step 5 (AC1.2 partly).
3. `checkStory`'s two refusals (AC1.10 partly).
4. `StoryBlocks` (AC1.6 partly).
5. The host: options, tables, protection, settles, flag events, camps, `close` handing the
   state back; the equivalence test (AC1.2–AC1.4, AC1.9–AC1.11).
6. The protocol and the guest: `welcome`, `flags`, `result.sign`, `protected`, the guest's
   reports and `protectedAt` (AC1.5–AC1.8, AC1.12, AC1.14).
7. Traffic and perf (AC1.13); docs (story internals, net, actions), status row, report.

### Story rooms b (branch: the session's, else `story-rooms-b`; after a is merged)

1. Read `docs/story-rooms-a-report.md`. Docs room (AC2.1).
2. `Multiplayer` and `Game`: the story into the room and back, the guest's meta, flags,
   notices, sign panel, protection notice, camps only outside rooms, dev tools in rooms.
3. Menus (AC2.2); lab worlds hosted through the test API.
4. `e2e/mpStory.spec.ts` (AC2.3–AC2.5); `--repeat-each 3`; the `repeat.yml` run (AC2.6).
5. Docs (AC2.7), status row, report, the pull request.

## 10. Sizing (compared with Phase 9 part 2)

- **Part a** ≈ 9D2 without its browser spec: one new pure module and its extraction
  (`StoryRunner`), host and guest changes of about 9C2's size (two messages, two result
  fields, one reject reason), about 25 `netRig` tests in one new file, two refusals, one
  perf test. The risk is the extraction (every story test must stay green), so it comes
  first and alone.
- **Part b** ≈ 9B2's shell work and spec: `Game` and `Multiplayer` wiring of state that
  part a already proves, two menu lines, one spec file with two tests and a 20-run repeat
  measurement.
- If part a runs out, its pull request leaves AC1.13 (traffic and perf numbers) to part b,
  marked "not met"; the equivalence and the protection criteria come before it.

## 11. Risks and fallbacks

- **The extraction moves a single-player result.** Step 2 runs every story test and both
  story bot slow tests before anything else changes; a difference is a bug of the
  extraction, never a new pin.
- **The any rule surprises a story.** The table of section 5 goes into `docs/story-kit.md`;
  `checkStory` refuses the one surprising form (decision 4). Story 2's content follows it
  (its plan, 5a).
- **Settle cost on the host** with four players and guests' poses (up to about 80 settles a
  second beside 60 of the host's step): the perf test bounds one settle at 0.2 ms; above
  it, the host settles on guest poses at most once per host step per guest (the newest
  pose), recorded in the report.
- **A flag change between a guest's `result` and its screen.** The order is fixed (flags,
  progress, records, result) and tested; a sign's text is chosen by the host, so the
  guest's flags cannot change it.
- **A lab world cannot be hosted through the test API** (a name or session assumption of
  lab worlds). Fallback: a test-mode URL `flags=` for `story=` worlds, set through the lab's
  flag door code path before the room opens, recorded in the report; the specs then start
  from `?test=1&story=<id>&flags=…` and a teleport.
- **The browser spec flakes.** The fallback exit of `docs/test-1c-plan.md` 6.6: one cause
  analysis, then `@nightly` with a comment naming the `netRig` test (every criterion of
  AC2.3/AC2.4 has one in part a), never a quarantine without evidence.
- **Docs budget.** Every part moves before it adds (AC1.1, AC2.1); the root grows by one
  status row per part only.

## 12. Out of scope (do not build)

New story kit tools; scaling enemies, tasks or XP by player count; story content; Story 2
itself; room panels for lab worlds (only the test API, decision 15); a room-aware story bot
or pacing in rooms; changing single-player `blockAt` for unloaded chunks; per-player edges
or per-player flags; saving the triggers' last values; a story label in the room list;
spectators or more than four players.

## 13. For the owner and for the Pi side

- To play: open a story world, pause, "Playing together", "Open to others" (after part b
  is merged, from the Pi's main build or a PR preview, like every room). Guests join as
  today.
- **For the Pi side:** nothing to configure. No new build variable, package, lazy chunk or
  signaling request; the room protocol changes (`welcome`, `flags`, `result.sign`, the
  `protected` reason), which only builds of the same commit see (`hello` checks `build`).
  No save format or generator change. Keep the Pi resumed while each part's pull request is
  open, so its preview can be tried.

## 14. Changes to the original scope

| Change                                                                                                     | Reason                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **The existing test stories `kit-all` and `kit-extras` are the proof, not a new test story** (decision 16) | Together they use every tool; proving them unchanged in a room is principle 1 itself, and a new story would add a checksum, a bot proof and scenarios. |
| **Two new `checkStory` refusals** (negated player leaf in a trigger; a player leaf in a camp's `while`)    | The "documented, checked rule" of principle 1: no story uses either form, so no data changes, and the room rules stay simple (decisions 4 and 10).     |
| **A shared `StoryRunner` extracted from `LocalSession`** (decision 2)                                      | One implementation for alone and rooms; the equivalence test proves a one-player room is single-player.                                                |
| **Lab worlds can be hosted through the test API in test mode** (no panel; decision 15)                     | The brief wants every point startable from a lab scenario and Story 1 tested in a room at a lab point; the test API reaches `openRoom` already.        |
| **The story state crosses room boundaries** (decision 12)                                                  | Not in the brief's list; found in the code: without it every room opening and closing would fire holding triggers and their notices again.             |
| **`blockAt` on the host reads unloaded chunks; single-player unchanged** (decision 11)                     | The brief's gap 4; changing single-player is a behaviour change for stories and stays out of scope.                                                    |
| **The `protected` reason enters the protocol**                                                             | Found in the code: the guest's decoder would refuse the host's answer today.                                                                           |
| **Two parts, a pure and a shell part**                                                                     | The brief's split (protocol and host logic separate from menus and specs), sized against Phase 9 part 2 (section 10).                                  |
