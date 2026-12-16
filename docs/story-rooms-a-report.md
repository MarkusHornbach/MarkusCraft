# Story rooms a report – the story runner, the host and the protocol

Plan: `docs/story-rooms-plan.md`, part "Story rooms a" (steps 1–7, AC1.1–AC1.14). Branch
`claude/dreamy-mayer-yecr5d` (the session's branch), started from `main` after the plan.
How it works now: `docs/story-internals.md`, "Story rooms".

## Nightly state found at the start

Issue "Nightly status" (#70, last run 2026-12-14): `incomplete` with no failing test, the
gate green; the flake hunt was cancelled; `story.step` +84 % is noise (0.01 ms against a
0.05 ms limit, measured again here: 0.012 ms). No regression, no new quarantine candidate;
the nightly is on. Latest `perf-run` issue: #37 (all green).

## What was built

- **Docs room (step 1):** "Chests in rooms" (from `src/net/CLAUDE.md`) and "The tracked
  task" (from `src/actions/CLAUDE.md`) moved to `docs/architecture.md`; "Dev tools and the
  lab" (from `src/story/CLAUDE.md`) to `docs/story-internals.md`; pointers left.
- **The story runner (step 2):** `src/actions/storyRunner.ts` (`StoryRunner`,
  `SessionStory`, `storyConditionContext`, `protectedFor`, `sessionStoryOf`); `stepStory`
  takes one context or a list (the any rule) and reports `saidIds`; `signVariant` and
  `signView`; `LocalSession` runs on the runner (single-player unchanged: every story test
  and both story bot slow tests passed untouched).
- **Checks (step 3):** `checkStory` refuses a negated player leaf in a trigger, a player
  leaf in a camp's `while`, more than `SIGN_TEXTS_MAX` (16) texts on a sign;
  `STORY_SAID_MAX` (16). Every entry of `STORIES` passes unchanged, no warning.
- **`StoryBlocks` (step 4):** `blockAt` anywhere for the host (loaded chunk, edit, else the
  generated cell, kept per cell; the named cells of a chunk filled at one generation).
- **The host (step 5):** `HostOptions.story` (config and state), the story's tables for
  every player, protection and sign variants per acting player, settles after actions,
  reads, guest poses and the host's own steps, one `flags` message per settle before
  `progress`, flag events of the shared book, camps in the host's sim (on every flag change
  and at opening), `close()` returning the state.
- **The protocol and the guest (step 6):** `welcome.story` and `welcome.flags`,
  `options: null` for generator 5, `flags { set, clear, said }`, `result.sign`, the reject
  reason `protected`; `ClientSession` adopts the flags (`onFlags`, the say texts looked up
  in its own build), reports `onSign` for its reads and judges `protectedAt`.
- **Traffic and perf (step 7):** the traffic test and `storyRoom.perf.test.ts`; docs.

## Acceptance criteria

All met. AC1.1 step 1 (sizes below); AC1.2 `storyNet.test.ts` (kit-all and kit-extras,
alone against a room with only its host); AC1.3–AC1.12 `storyNet.test.ts` (one `describe`
per criterion, step clock, `timeouts: false`); AC1.10's checks `check.test.ts`; AC1.13 the
traffic test in `storyNet.test.ts` and `story.room` in `storyRoom.perf.test.ts`; AC1.14
`pipeline.test.ts` (the guards of 6.1), `protocol.test.ts` (6.4), coverage in CI.

## Decisions and deviations

- **The pipeline guards changed** as plan 6.1 asks (`stepStory`/`applyFlags`,
  `loadedState`, `signText`/`signVariant`, `zones.protectedAt(` only in
  `storyRunner.ts`; `new StoryRunner(` only in the two sessions; `protectedAt:` in both
  sessions). AC1.2's "pipeline tests unchanged" is read as "single-player behaviour
  unchanged".
- **Steps 5 and 6 are one commit:** the host's `welcome` needs the protocol's new fields,
  and the guest tests need the host.
- **Reports:** the host reports a settle once (all rounds together) to its own screen and
  the guests; `LocalSession` still reports per round. The equivalence test compares the
  flattened fired triggers and says, the flags after each step, signs, book, XP and slots.
  `flags` carries the net change of the settle.
- **`onSign` everywhere:** the host's screen gets `onSign(null)` for a read in a room
  without a story, and a guest gets `onSign` for every accepted read, as single-player.
- **Story ref:** derived from the world's generator and `storyById` (`HostSession`);
  `welcome.story` and `welcome.flags` decode as null and `[]` when absent.
  `HostOptions.story.state` is optional (`loadedState` of the flags without it).
- **"Exactly once"** is counted with the guest's received `flags` messages
  (`ClientSession.flagsReceived`) rather than link counts.
- **Camps at opening:** the host syncs the camps once when constructed, so the room's sim
  holds the state it opens with whatever the shell did.
- **AC1.9's lock test:** every story uses `recipes: 'all'`, so no story recipe is locked;
  the test shows a recipe locked by the adventure's book at the start is answered as the
  story's tables answer alone (not `locked`).
- **AC1.6** uses a fixture with a breakable socket block (the build's socket takes an
  unbreakable wardstone, once) to show the trigger fires once per edge.
- Small API additions: `SessionStory.camps` and `.state`, `SignIndex.list`,
  `blockAtCells`, the rig's `story`, `storyState`, `hostCenter` and guest `order`.

## Known issues

- None in part a. A story world still cannot be hosted from the menus: that is part b's
  shell work (`Game`, `Multiplayer`).

## Measured numbers

- Traffic (30 s, four players walking between the meadow and the yard, a read every 5 s
  per guest): host sends 10.4 kB/s in all (limit 20), the story's bytes 0.021 kB/s (limit
  0.2). The earlier traffic pins are unchanged (their tests pass).
- Perf (`npm run test:perf` in this container, Node): `story.room` 0.041 ms per settle
  with four players, 64 triggers, 32 areas (limit 0.2); `story.step` 0.012 ms (limit 0.05).
- Docs sizes: `src/net/CLAUDE.md` 6623, `src/actions/CLAUDE.md` 6863,
  `src/story/CLAUDE.md` 7171 bytes; root `CLAUDE.md` 23 899.
- Unit tests: 1718 before step 7, plus the traffic test and one perf test.

## Feel values chosen as constants

None (`SIGN_TEXTS_MAX` and `STORY_SAID_MAX` are protocol limits, not feel values).

## For the Pi side

Nothing to configure: no new build variable, no new host. Protocol changes travel with the
build (`hello` checks it).

## Suggestions for part b

- `Game` must hand `LocalSession.storyState` to `HostOptions.story.state` when opening a
  room and give `HostSession.close()`'s state to the new `LocalSession`; the guest's
  screen can build its sign panel from `onSign` as single-player does.
- Hard rule 1 checked: no third-party assets or names were added.
