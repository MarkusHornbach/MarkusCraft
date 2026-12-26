# Story 3, second half, A2 report: the Dusk Door and the one flame

Plan: `docs/story-3-half-2-plan.md`, section "A2". Branch `claude/story-3-half-2-a2`. Package 2 of 6 of the chain.

## In short

- In the neutral test story `kit-dusk` a door opens while no light falls on it and somebody is near. Light shuts it again, until somebody has passed; then it is open for good.
- Of three cups one burns at a time: a torch set in one puts the others out in the same step.
- It works alone and in a room, also with the host 200 blocks away. No save format change (10). `story-3` uses none of it; its pin is green and untouched.

## What was built

How it works: `docs/story-3-details.md`, "Light, somebody, one flame, and a door in the dark"; how to use it: `docs/story-kit.md`, "Light, one flame and a door that opens in the dark".

1. The conditions `lightAt` (`atMost`, `atLeast`) and `anyIn` (`src/story/lights.ts`, `src/story/conditions.ts`), their rules in `checkStory` and for the map.
2. `Story.oneFlame` (`src/story/flames.ts`), template `test-dusk`, story `kit-dusk`.
3. The door alone, its tests, the lab scenarios `story-dusk` and `story-flame`.
4. The door in a room: the light of the side world, the dead, a closing door that gives way to a guest seen late.
5. The door's answer (a lock without a key) and the notices of door and slide.
6. The story bot plays it; `e2e/storyDusk.spec.ts`.

## Acceptance criteria

| AC    | Result | Where                                                                                                                                                                                     |
| ----- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC2.0 | met    | `npm run check`, `npm run build` without warnings; `src/story/story3/pin.test.ts` untouched; a test per rule of `checkStory` in `src/story/lights.test.ts` and `src/story/flames.test.ts` |
| AC2.1 | met    | `src/actions/duskDoor.test.ts`, "what lights the door"                                                                                                                                    |
| AC2.2 | met    | there, "who opens it, and when it shuts" (doorway at three places, passed, a load in the light)                                                                                           |
| AC2.3 | met    | there, "what it does not know" (chunks not loaded, not lit, an empty hall, a load in the light)                                                                                           |
| AC2.4 | met    | `src/net/duskNet.test.ts` (the table with the host far and near; ten seconds without a change; the doorway with 10, 80 and 200 ms delay)                                                  |
| AC2.5 | met    | `src/actions/duskFlame.test.ts` (alone, load), `src/net/duskNet.test.ts` (both worlds)                                                                                                    |
| AC2.6 | met    | `src/story/storyStep.perf.test.ts`: 0.045 ms here with eight such doors and four players (limit 0.1)                                                                                      |
| AC2.7 | met    | `src/bot/dusk.test.ts` (five seeds by day, five by night)                                                                                                                                 |
| AC2.8 | met    | `e2e/storyDusk.spec.ts` (English and German)                                                                                                                                              |

## Decisions and deviations

- **A closing door gives way to a guest seen late.** Today's rule keeps a solid block out of a player, but the host sees a guest's place after a delay. For one second after a cell turned solid it goes
  back to what it held if a player turns out to stand in it. This is a small addition to the appearing blocks; it runs only in a story with a trigger that reads `lightAt`, so no existing story changes.
- **No `not` over `lightAt`, none in `appearing.when`:** unknown light would count as an answer. Flags stand between, as the plan's door does it.
- **`lightAt` and `anyIn` are refused in feeds, `sleep`, protection, camps, dark areas, marks, map layers and a lock's `when`:** the screen or the map judges those without light or crowd.
- **One world answers for a whole marker**, never two mixed. A chunk that waits to be lit again counts as unknown.
- **A dead player is nobody for `anyIn`** until it wakes: alone while the death overlay stands, in a room until its waking teleport.
- **A room's host looks at the light five times a second** without anybody's action, so evening opens the door for somebody who stands still, also when the host's page draws nothing.
- **The door shuts without words when everybody left,** and with words when light shut it.
- **The light behind the door** must end 14 steps of way before it. `checkStory` cannot see a break of that rule; the story kit's recipe names it.
- **The slide's lever stays,** so the slide can be opened again.
- **"5 seeds" for the bot** means five beginnings (time of day, place), as in A1.
- **`src/combat/darkRun.ts` was not touched:** the hall is not shared.
- **Pins extended because tables grew** (rows added, none changed): story list, German list, terrain checksum of `kit-dusk`, the developer list in `e2e/story.spec.ts`.
- **`docs/story-3-details.md`** holds the rules; `src/story/CLAUDE.md` got a pointer and lost two report links for it.

## Review

An independent reviewer (a sub-agent that saw only the plan's section and the diff) found no blocker.

| No. | Severity   | Finding                                                                                             | Settled                                                                                                                                                     |
| --- | ---------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | should fix | The door that gives way ran in every story.                                                         | Only where a trigger reads `lightAt`; recorded above.                                                                                                       |
| 2   | should fix | `checkStory` took `lightAt` and `anyIn` in feeds and `sleep`, which the screen judges without them. | Refused, with tests.                                                                                                                                        |
| 3   | should fix | The room's table had no torch in the room behind.                                                   | Row added, host far and near.                                                                                                                               |
| 4   | note       | No test with chunks that are not loaded.                                                            | Test added.                                                                                                                                                 |
| 5   | note       | The side world's cups were not read.                                                                | Asserted.                                                                                                                                                   |
| 6   | note       | A guest whose pose is more than a second late can end in the shut door.                             | Known issue below.                                                                                                                                          |
| 7   | note       | Two comments sat on the wrong declaration.                                                          | Moved.                                                                                                                                                      |
| 8   | note       | The bot's seeds changed the time of day only.                                                       | They change the place too. That showed a fault of the hall: its floor lay two blocks above the land, so nobody who left it came back in. It lies lower now. |
| 9   | note       | The quarantine entry is no part of A2.                                                              | It follows the nightly rule, see below.                                                                                                                     |

## The nightly at the start

`main` (`773a852`), run 51937487254: red with one test, `e2e/piStorage.spec.ts` AC-B7 ("a Pi world and a device world side by side"). Not caused by the chain: the test marks a block one cell east of the
player in a world with a random seed, and reads it before that neighbour chunk has to be there. Measured here: in 3 of 9 worlds a neighbour chunk was missing at that moment and there two seconds later, with
the saved block. It is in quarantine with this cause.

## Feel values chosen as constants

`STORY_LIGHT_CELLS_MAX` 16 (a limit), `STORY_LIGHT_LOOK_MS` 200, `APPEARING_RECALL_MS` 1000. No new device test; the open device lists are unchanged.

## The tests of this session

`npm run affected`: 34 slow and solo unit files and 53 browser tests, green, before the review's fixes; after them `npm run check`, `npm run build`, `e2e/storyDusk.spec.ts` and
`src/bot/firstHalf.slow.test.ts` ran, green. The gate runs the final state.

On GitHub the gate was green (run 51943959240). The deferred tests (449, run 51944781764) found one failure: `e2e/story.spec.ts` lists the developer stories and did not know the new one. One row was
added (fix round 1; nothing in `src/` changed).

## Known issues

- A guest whose connection stalls for more than a second just as it runs into a closing door can stand in the shut door. It is not stuck: it can walk back out.

## For the Pi side

Nothing to do.

## Handover

- **Conditions:** `{ lightAt, atMost }`, `{ lightAt, atLeast }`, `{ anyIn }`; context fields `light`, `crowd`. `StoryEnv.lights` lists the worlds that know light; `StoryPlayer.dead`, `StoryPose.dead`.
- **Fields:** `Story.oneFlame: [{ cups, block }]`, `SessionStory.oneFlame` (named in `sessionStoryOf`, `Game.sessionStory`, `Bot`). **Action context:** `goesOut`; a `place` may return more than one block change.
- **Side world:** `SideWorld.getLight` (null while out of date). `StoryRunner.readsLight` turns on the regular look and the giving way.
- **Flags:** none of the engine; in `kit-dusk` `slide.shut`, `door.open`, `door.passed`. **Blocks, tiles:** none new; the next free ids are still 37 and 42.
- **Scenarios:** `story-dusk`, `story-flame`. **Test helpers:** `src/testing/duskSite.ts` (`duskRig`, `duskWorld`, `duskCell`).
- **For the Quiet Hall (part B):** the recipe in `docs/story-kit.md`; its `light` marker must lie in a dark area without `when`, and any lamp behind the door 14 steps of way from it.
- **A new test story** also needs its row in the list of `e2e/story.spec.ts`; the gate may defer that test, so run it locally.
