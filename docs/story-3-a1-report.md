# Story 3, second half, A1 report: the first half is pinned; the key's door

Plan: `docs/story-3-half-2-plan.md`, section "A1". Branch `claude/project-thread-20923k` (it brings the plan along). Package 1 of 6 of the chain.

## In short

- `story-3` and the trial are pinned field by field: a changed letter, number, function, template block or place turns `src/story/story3/pin.test.ts` red and names the field.
- In the neutral test story `kit-lock` a grille covers the keyhole until the camp is beaten, the Tor key in the hand or the bag opens the door for good and is used up, and a shut door says why it is shut.
  It works alone and for two, in English and German.
- No save format change (10). No existing story, test expectation or text of a story changed.

## What was built

How it works: `docs/story-3-details.md`, "Locks"; how to use it: `docs/story-kit.md`, "Locks and doors that answer".

1. The pin: `src/testing/storyPin.ts`, `src/story/story3/pin.test.ts`.
2. Block 36 `KEYHOLE` with tile 41, `Story.locks` (`src/story/locks.ts`), its rules in `checkStory`, its texts in the German check, template `test-lock`, story `kit-lock`.
3. The action `use`, the used-up key, the answers as `tell` codes.
4. The same through a room's host.
5. The hint "Unlock" / "Aufschließen", the lab scenario `story-lock`.
6. The story bot opens locks; `e2e/storyLock.spec.ts`.

## Acceptance criteria

| AC    | Result | Where                                                                                                                                                    |
| ----- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1.0 | met    | `npm run check`, `npm run build` without warnings; `src/story/locks.test.ts` (one test per rule of `checkStory`); `src/bot/firstHalf.slow.test.ts` green |
| AC1.1 | met    | `src/story/story3/pin.test.ts` (copies with a changed sign letter, rules number, word of a function, template block, moved placement, new field)         |
| AC1.2 | met    | `src/actions/lock.test.ts` (hand and bag, save and load, no key, before its time)                                                                        |
| AC1.3 | met    | `src/actions/handLamps.test.ts` with the row `use`                                                                                                       |
| AC1.4 | met    | `src/net/lockNet.test.ts` (guest unlocks, late joiner, same moment, the guest leaves, the room closes, saved with the guest inside)                      |
| AC1.5 | met    | `src/actions/lock.test.ts`, "The grille" (every cell of the yard, on the floor and in a jump)                                                            |
| AC1.6 | met    | `src/bot/lock.test.ts` (five seeds)                                                                                                                      |
| AC1.7 | met    | `e2e/storyLock.spec.ts` (English and German)                                                                                                             |

## Decisions and deviations

- **A cell can be used only while it shows the template's block.** One rule gives the grille (another block covers the lock), the opened door (air) and the used lock their "no". The plan asked for the
  first two separately.
- **Opened means: all of its `sets` are set.** Nothing else is stored, so there is no new save field. Hence `checkStory` refuses a flag that anything else sets or clears.
- **Why a lock is covered is not said.** Behind the grille the use input does what it does at any wall ("Protected area" for a block in the hand).
- **An answer is told by a code** (`lock.<id>.<number>`) like every word of a session, on the notice line where the story speaks. The host sends no text; `Tell.text` got the locks as a second, optional
  argument.
- **The answers' conditions may read the player** (its bag, its place): the answer goes to the one who asked.
- **The hint is judged by the screen** without `blockAt`, `covered` and `pressed`, as the log at a cold bowl is. A lock with such a `when` works but shows no hint.
- **In Creative** the key opens and is not used up, as a log at a bowl.
- **"5 seeds" for the bot** means five beginnings (the moment of the day and the place round the start), as in the first half's tests: a story's land has one seed.
- **The pin holds functions by what they say** over sample dark places, and placements by their resolved blocks and markers, so moving code without changing the story keeps it green.
- **Steps 5 and 6 are one commit.**
- **Pins extended because tables grew** (rows added, none changed): block list, flags, light, tile checksum (tiles 0 to 40 are unchanged: 1922359655), story list, menu list, terrain checksum of `kit-lock`.
- **Moved to make room:** leaf decay from `src/actions/CLAUDE.md` to `docs/action-details.md`.

## The nightly at the start

`main` (`bd11644`), run 51926837983: green, nothing unstable. The run before it (`27ef798`) had one red test, `e2e/helpLanguage.spec.ts` AC7.4, unstable and quarantined by #155.

## Feel values chosen as constants

`STORY_LOCKS_MAX` 16, `STORY_LOCK_ANSWERS_MAX` 8 (limits, no feel values). No new device test. The open device lists are empty; the latest `perf-run` issue is still #37.

## Known issues

- None known.

## For the Pi side

Nothing to do.

## Handover

- **Fields:** `Story.locks: [{ id, at, item?, sets?, when?, answers: [{ if?, say }] }]`; `SessionStory.locks` (a new list of the session has to be named in three places: `sessionStoryOf`,
  `Game.sessionStory`, `Bot`).
- **Action:** `use { x, y, z }`, refused `reach`, `gone`; result field `lock`. `Game.placeAtTarget` and `useVerb` ask `Game.lockUse`. A new use of a cell (a bowl's list, a flame to put out) goes beside it.
- **Codes:** `lockCode`, `lockOfCode`; `tellOf(code).text(rules, locks)`.
- **Conditions:** none new. **Flags:** none new of the engine; in `kit-lock` `camp.warden.beaten`, `door.open`, `room.seen`.
- **Block:** `Block.KEYHOLE` (36), `Tile.KEYHOLE` (41). The next free ids are 37 and 42.
- **Constants:** `STORY_LOCKS_MAX`, `STORY_LOCK_ANSWERS_MAX`.
- **Scenario:** `story-lock`. **Story:** `kit-lock`, the test story with a closed ground and a camp.
- **Test helpers:** `toolCell(name, story)`, `toolsRig({ story, flags, items, record })` with `told`; `toolsCell(name, story)` in `e2e/toolsYard.ts`.
- **Pin:** `npx vitest run src/story/story3/pin.test.ts`. Red means the package changed the first half; never update it in part A.
- **A new test story** needs rows in `src/story/story.test.ts`, `src/story/german.test.ts` (with German texts), `src/testing/terrainChecksum.ts` and `e2e/story.spec.ts`.
- **For the Tor Gate (part B):** the keyhole's own cell can belong to one appearing entry only (the grille), so the gate's `appearing` marker leaves it out.
