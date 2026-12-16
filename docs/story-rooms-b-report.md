# Story rooms b report – story worlds in rooms: the shell

Plan: `docs/story-rooms-plan.md`, part "Story rooms b" (steps 1–5, AC2.1–AC2.8). Branch
`claude/amazing-lamport-j017i9` (the session's branch), started from `main` after part a
(#89). How it works now: `docs/story-internals.md`, "Story rooms"; the rules for writers:
`docs/story-kit.md`, "Stories in rooms".

## Nightly state found at the start

Issue "Nightly status" (#70, last run 2026-12-15 23:57 UTC): every tier green (gate, e2e-nightly,
flake hunt, perf with one flagged test far below its limit), no failing test. The flaky list
holds the old quarantine candidates from before Test 1c2; nothing new. No regression, no fix
PR, nothing quarantined; the nightly is on. Latest `perf-run` issue: #37.

## What was built

- **Docs room (step 1):** the "New world" form notes moved from `src/game/CLAUDE.md` to
  `docs/architecture.md`; `checkStory`'s rules from `src/story/CLAUDE.md` to
  `docs/story-internals.md`, "Checks"; the touch and recipe-list test notes from
  `e2e/CLAUDE.md` to `docs/testing.md`. Pointers left.
- **`Multiplayer` and `Game` (step 2):** `MultiplayerGame.story()` (the session config with
  the `LocalSession`'s whole story state) and `.tables()` go into `HostOptions.story` and
  `.tables`; `leave()` hands `HostSession.close()`'s state back through `useSession` to the
  new `LocalSession` (`SessionStory.state`). `Multiplayer.wrap` passes `onFlags` and
  `onSign` through, so the host's and the guest's screens show flags, the `say` line and
  the sign panel. `openGuestWorld` puts the welcome's `story` and `flags` into the guest's
  meta (book tables, map marks and zones, signs, "Protected area" work as alone). A
  guest's flag change marks nothing unsaved; `syncStoryCamps` runs only while the role is
  `off`; the dev tools' "Story" rows are hidden in a room.
- **Menus (step 3):** `PauseScreen.roomsShown()` is true in story worlds (lab worlds
  unchanged); `openRoomFromMenu` no longer refuses a story world. In test mode
  `__mc.net.host()` opens a room on a lab world.
- **Specs (step 4):** `e2e/mpStory.spec.ts` (two tests) and the turned-round check in
  `e2e/story.spec.ts`.
- **Docs (step 5):** "Stories in rooms" in `docs/story-kit.md` (the table of plan section 5
  and the `blockAt` difference), the shell in `docs/story-internals.md`, pointers in
  `src/net/CLAUDE.md` and `src/game/CLAUDE.md`, the status row.

## Acceptance criteria

- **AC2.1** met: before other changes `src/game/CLAUDE.md` 6153, `src/story/CLAUDE.md` 6592,
  `e2e/CLAUDE.md` 6936 bytes; `src/ui/CLAUDE.md` was not touched. At the end:
  `src/game/` 6207, `src/net/` 6747, root `CLAUDE.md` 24 012 (limits 7 600 and 24 400).
- **AC2.2** met: `e2e/story.spec.ts` "AC1.9, Story rooms AC2.2" opens a room from a story
  world's pause menu (`.room-code`, role `host`); `e2e/lab.spec.ts` unchanged (no room panel
  in a lab world).
- **AC2.3** met: `mpStory.spec.ts` test 1 (`kit-all` from its lab point, step clock, barrier).
- **AC2.4** met: test 2 (`story1-d`): the guest places a torch in the beacon's cup; both
  screens show "Task done: Light the Greyhorn beacon (Anna) · +10 XP" and the story's line.
- **AC2.5** met: test 1 compares `story` and `flags` after `joinRoom` and, after the host
  closes the room, its story, flags and book (no task, no notice); `mpMenus.spec.ts`
  unchanged.
- **AC2.6** met: `--repeat-each 3` locally 6 of 6; `repeat.yml` × 20 without retries: see
  "Measured numbers".
- **AC2.7** met (docs above; the Pi side below). **AC2.8:** the affected specs pass
  locally (list under "Measured numbers"). The pull request's first CI run took 20.5
  minutes in the third `multiplayer` shard (above the 15 of the budget): it held every
  spec `shards.json` did not name (`mpEnemies`, `mpGuards`, `mpHunting`, `mpRoomClock`)
  besides `mpStory`, about 19 minutes of tests. The shards were rebalanced from that run's
  timings: every `mp` spec is named. On the next run (a runner about 60 % slower: the
  game specs took 119 minutes against 73) the first shard took 20 minutes, `mpMenus` alone
  9.8; `mpHunting` and `mpGuards` moved to the second shard (9 minutes), leaving the first
  `mpMenus`, `mpPlayers`, `mpProgress`, `mpCaves` and `mpStory` (about 10 and 16 minutes of
  tests in the two runs).

## Decisions and deviations

- **A bug of part a found by the spec:** `ClientSession` worked out the book's outcomes with
  the adventure's tables, so a story task finished in a room showed no notice on a guest's
  screen. It now uses the story's tables; `storyNet.test.ts` AC1.9 checks every guest's
  outcomes (it failed before the fix).
- **A lab world's name is clipped** to `WORLD_NAME_MAX` (24) for the room in
  `Multiplayer.openRoom`: "Test lab: All story tools" is longer, and the guest's decoder
  refused the welcome (the guest then waited in "syncing"). Only the test API hosts lab
  worlds; stored worlds never have longer names.
- **Steps 2 to 4 are one commit:** the spec found both problems above, and the wiring was
  proven only with it.
- **Test 2's point:** `story1-d` (a later point, its flags set by the lab); the guest gets the
  torch through the host's `give` test tool and stands where the scenario stands. The host
  first lets the notices of the lab point's done tasks run out (`stepRoomUntil`), so the
  notice of the guest's task is the one shown.
- **AC2.5 "no notice"** is read as: no new task, no XP and no story line after the room
  closed (`kit-all` has no `say`; the book is unchanged).
- **The fallback of plan section 11** (a test-mode `flags=` URL) was not needed: lab worlds
  can be hosted through the test API.

## Known issues

- A guest whose decoder refuses the host's `welcome` waits in "syncing" with no error (seen
  with the long lab name above). Not new and out of scope; the protocol limits keep stored
  worlds valid.

## Measured numbers

- `e2e/mpStory.spec.ts`: about 2.2 minutes for both tests in this container; `--repeat-each
3` 6 of 6 (6.6 minutes).
- `repeat.yml` × 20 without retries (run 49732907858, commit `88ad0b6`, 16 shards): 2 tests, 40 runs,
  0 failures (each test 20 of 20).
- Affected specs run locally (all passed): `mpStory`, `story`, `lab`, and in one run
  of 48 tests (13 minutes) `mpMenus`, `mpProgress`, `mpRooms`, `kitAll`, `zones`, `signs`,
  `storyTools`, `story1` and `storyMap`.
- Unit tests: 1719 in the ordinary pass (one more check in AC1.9's test, no new file).
- No performance change: the room's settle cost is part a's (`story.room` 0.041 ms).

## Feel values chosen as constants

None.

## For the Pi side

Nothing to configure: no new build variable, package, lazy chunk or signaling request. The
room protocol is part a's; only builds of the same commit meet (`hello` checks `build`). No
save format or generator change. To play: open a story world, pause, "Playing together",
"Open to others", from the Pi's main build or a PR preview.

## Suggestions for the next part

- Story 2 can rely on rooms: its content follows the rules of `docs/story-kit.md`,
  "Stories in rooms" (no negated player leaf in a trigger, world leaves in a camp's
  `while`).
- A refused `welcome` could end the join with an error instead of waiting.
- Hard rule 1 checked: no third-party assets or names were added.
