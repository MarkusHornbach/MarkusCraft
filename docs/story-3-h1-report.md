# Story 3, first half, H1 report: rooms, part 1: doors, words and belongings

Plan: `docs/story-3-half-1-plan.md`, section 6, "H1". Branch `claude/happy-hamilton-h71lmz`. Package 1 of 14 of the chain.

## In short

- Two players can play the trial's yard and walk in a room, except the dark (H2): a door one of them opens is open for both.
- A guest reads and is told what a player alone is: the fire, waking, food left behind, the newest word on a slate.
- A story's own things stay in its world when a guest leaves, and everyone who fought gets the heartwood.
- The trial does not offer rooms yet; only test mode opens one.

## What was built

How it works: `docs/story-3-details.md`, "Rooms: doors, words and belongings (H1)".

1. The host sets a story's appearing blocks and sends them as `blocks`.
2. The message `tell` and the table `src/story/tells.ts`; the local session uses the same table.
3. `result.newest`, open cells on the guest's screen, the story's start for a new guest.
4. `Story.keepsakes`, on the test story `kit-room`.
5. `StoryRules.shareDrops`, on in `STORY3_RULES`.
6. `e2e/mpTrial.spec.ts` and the traffic.

## Acceptance criteria

| AC    | Result | Where                                                                                                                |
| ----- | ------ | -------------------------------------------------------------------------------------------------------------------- |
| AC1.1 | met    | `src/net/trialNet.test.ts`: last plate, both worlds, a later joiner, save and load                                   |
| AC1.2 | met    | the same file: the block waits for a guest, and for the host                                                         |
| AC1.3 | met    | `src/net/tellNet.test.ts`: every code, to one player, once; unknown codes                                            |
| AC1.4 | met    | `trialNet.test.ts`: ten states, every slate, twelve questions about open cells each                                  |
| AC1.5 | met    | `src/net/keepsakeNet.test.ts`: leaves, cut off, room closed, rejoin, saved and opened again (alone, as a room), full |
| AC1.6 | met    | `src/net/shareNet.test.ts`: closed and open ground, bystander, a dead striker, without the rule, animals             |
| AC1.7 | met    | `e2e/mpTrial.spec.ts`                                                                                                |
| AC1.8 | met    | `tellNet.test.ts` and `storyNet.test.ts` (below)                                                                     |

**Traffic.** Four players around a fire that three of them use every two seconds: the host sends 9.3 kB/s in all (limit 20). The older
story room test: 10.4 kB/s, of it 0.02 kB/s story. A `tell` has 33 to 45 bytes, about 70 with four codes; `newest` adds 11 bytes to a `result`.

## Decisions and deviations

- **`blocks.by` is 0** for a door that opens by itself: no player's arm swings for it.
- **The order at a death:** the `result` or `died` first, then the words. Whether the player wakes at its fire is decided at the death; the
  words "at your fire" are dropped if the fire is gone at waking.
- **A refusal is no code.** Food that is refused as a whole answers `food`, as before, and the guest's screen shows the same line; only a
  take that was partly accepted sends `food.left`.
- **The fire's hint** no longer travels as the `say` of a flag, which every screen showed; only the player who used the fire sees it.
- **A new guest's place** is the story's start only if that start gives points, items or crafts. Story 1 and Story 2 give none: there
  a new guest still stands beside the host.
- **One keepsake entry is one thing.** Three lamps are three entries. More than the list names never lies in the chest; a surplus vanishes.
- **A keepsake chest that is gone** (only possible where the story leaves it unprotected): the host's bag takes the thing, and only if that is full
  the guest keeps it.
- **Strikers are counted in the simulation,** by player id. A single player's hits count for the host when the room opens, and back.
  Who leaves the room is off the list.
- **Two codes more than the plan lists:** `drops.shared` ("You fought too: you get the same drops") and `drops.lost` ("Inventory full") tell
  the other strikers what the killer learns from its result (review, finding 1).
- **`e2e/bodyRules.spec.ts`:** its check that a story played alone opens no room moved out of test mode, where the plan now allows it.
- **`works.test.ts`** pins `shareDrops: true` in the trial's rules; **`pipeline.test.ts`** is unchanged.
- **Not told to guests, as before:** "Respawn point set" after binding a campfire. No code of the plan covers it.

## The nightly at the start

`main` (`8c25cf7`), run 51391929130: one red test, `e2e/helpLanguage.spec.ts` "AC7.4: English with German help, mouse 960 × 540 (world)", again
in the repeat of run 51394375472; the rest green. No regression of the game: the hint "Braucht eine Spitzhacke" comes and goes, and the test's
list of such texts lacked it. This branch had it in quarantine for a while; pull request #132 repaired the test on `main` meanwhile, so the entry is
gone again.

The nightly for that commit (`3a2491a`, run 51403977867): one other red test, `e2e/german.spec.ts` "AC3.2: every German text fits, mouse 960 × 540
(trial)". Cause: after a slate closes, the browser may refuse to capture the mouse again; the game then shows its pause menu and the clock
stands still, so the death that follows never ends. Forcing one refusal gives exactly that failure. The walk now waits as the other specs do
(`untilPlaying`); repaired here, in `e2e/germanWalk.ts`.

## The tests of this session

`npm run affected`: 47 browser tests, 33 slow unit files and the solo file, green. The eight slow unit files the gate leaves to the nightly (the bot's
runs of Story 1, Story 2 and the trial, the yard's and the dark's fights) ran here: green. The browser tests the gate deferred (398, run 51407673572): one red, and
rightly so: `e2e/story.spec.ts` "AC1.9 …" pins the developers' list of stories, which has "Test story: room" now. Its line is added.

## Feel values chosen as constants

None. New limits: `TELL_CODES_MAX` 4, `STORY_NEWEST_MAX` 256.

## Performance

The host asks for appearing blocks once per settle, over the story's list (the trial has 12). No per-frame path changed.

## Known issues

- Light in a guest's hand and Murklings in rooms are H2's; the trial keeps `rooms: false` until then.

## For the Pi side

Nothing to do. (`sync/status.md` was not read: that repository is not among this session's.)

## Handover

- **Words:** `TELLS` in `src/story/tells.ts`; add an entry, tell its code (`docs/story-3-details.md`). H3 and H6 only add codes.
- **`Story.keepsakes`:** `[{ item, chest }]`, `chest` a story chest's id; `sweepKeepsakes`, `keepsakePlaces` in `src/actions/keepsakes.ts`. H5 adds "cannot be thrown away".
- **`StoryRules.shareDrops`,** `CreatureSim.strikersOf(id)`, `takeDrops` in `src/actions/apply.ts`.
- **Test story `kit-room`:** areas `room-zone`; markers `room.store`, `room.spare`, `room.plate`, `room.on`, `room.door`, `room.gate`; chests `store`, `spare`; flag `door.open`.
- **Lab scenario:** `?lab=keepsake`.
- **Rooms of the trial in tests:** `new Rig({ story, storyState, hostCenter, saved })`, `room()` in `trialNet.test.ts`; in the browser `test=1` and `hostRoom`.
- **H2:** take `rooms: false` out of `src/story/story3/trial.ts`; `works.test.ts` and `bodyRules.spec.ts` (on `kit-body`) assert the present state.

## Review

One independent review of the whole diff before the pull request: no blocker, one "should fix", five notes.

1. **Should fix: shared heartwood came, or was lost, without a word.** Fixed: the codes `drops.shared` and `drops.lost`, told by
   `HostSession.shareDrops`; two tests in `shareNet.test.ts`.
2. **Note: a short loss of the connection costs the share of a fight still going on.** Kept: a member who left is off the list until its next hit, and
   one more hit before the camp falls puts it back. Remembering it would need the striker lists to outlive the room's player ids.
3. **Note: the load check of AC1.1 read chunks that were not there.** Fixed: the door's chunks are generated first, and the test shows
   that without the saved edits the door is shut.
4. **Note: no caller in the game passes the kind of edit to `protectedAt`.** Kept: the plan asks for the method; the screen uses it only for "Protected area",
   and the host decides every action.
5. **Note: a leftover comment in `Game.ts`.** Removed.
6. **Note: the quarantine of `helpLanguage` is not H1's work.** Gone: #132 repaired the test.
