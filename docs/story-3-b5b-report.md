# Story 3, second half, B5b report: The Dusk Door and the Bar Room

Plan: `docs/story-3-half-2b-plan.md`, section "B5b". Branch `claude/story-3-half-2b-b5b`. Package 8 of the chain of part B.

## In short

- In `story-3-full` the Quiet Hall now has its end: a door that opens only when no light at all falls on it. The player shuts the shaft over it with a lever, takes the own torch out of the last cup and runs twelve steps in the dark.
- Behind it a stair climbs to the Bar Room: a fire bowl, a window into Merrin's chamber, a stone, a slate and two levers. The levers do not move yet (B6a).
- The last stretch costs the careful player 8 to 9 of 32 health. Without any food most players die once or more on the way through the Hall and its door.
- **The riddle was solved, the way was not.** Three fresh players saw only the screen. Two of them made the door open without a hint about it. Both died in the dark before they were through, and the third died in the Hall before it reached the door.
- With the task "Pass the Dusk Door" one stands at 560 points. `story-3` itself is unchanged.

## What was built

How it works: `docs/story-3-details-2.md`, "The Dusk Door and the Bar Room (B5b)".

1. **Shaft, slide, lever; 2. door, answers, notices:** `src/story/story3/half2/duskDoor.ts`, `HALF2.door.lastCup`. The Hall's drawing tools moved to `half2/hallPlan.ts`, so that both files use them.
2. **Stair and Bar Room; 4. window and chamber:** `half2/barRoom.ts`.
3. **Words:** `half2/voicesDoor.ts`, `half2/voicesBar.ts`, the task in `half2/book.ts`, both languages.
4. **Players, lab, browser:** `QuietHallWalker.toBarRoom`, the measuring players go through the real door, scenarios `story-3-dusk` and `story-3-bar`, `e2e/story3DuskDoor.spec.ts`, the longest slate in the German walk, pictures by `scripts/trialViews.mjs`; `scripts/playerEyes.mjs` got `lang=`.

## Acceptance criteria

| AC     | Result | Where                                                                                                                                                                                                                                      |
| ------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ACx.0  | met    | `npm run check` and `npm run build` without warnings; pin untouched; `SAVE_FORMAT_VERSION` 10; `checkStory` clean; every text in both languages; `src/bot/fullStory.slow.test.ts`; a pair in a room; two lab scenarios; `tests/areas.json` |
| AC5b.1 | met    | alone `half2/duskDoor.test.ts` (with every hour of the day), in a room `src/net/duskDoorNet.test.ts` (host at Lowfire, and near)                                                                                                           |
| AC5b.2 | met    | `half2/duskDoor.test.ts` (light 0), `src/net/duskDoorNet.test.ts` (ten seconds, also before anybody has passed)                                                                                                                            |
| AC5b.3 | met    | `half2/barRoom.test.ts`                                                                                                                                                                                                                    |
| AC5b.4 | met    | two of three opened it, no hint about the door used; read "The solvers" below, because none of them walked through                                                                                                                         |
| AC5b.5 | met    | `half2/duskWalk.slow.test.ts`: 5 beginnings by day, 5 by night, 3 pairs, 560 points. The bot crosses the Hall in the morning, as in B5a, and waits at the last cup for the night: only the shaft knows the time of day                     |
| AC5b.6 | met    | 7.9 to 9.0 with food, below; held by `src/testing/hallRun.slow.test.ts`                                                                                                                                                                    |
| AC5b.7 | met    | `e2e/story3DuskDoor.spec.ts`, English and German; the pictures and verdicts below                                                                                                                                                          |

### What the stretch costs (AC5b.6)

`npx vite-node scripts/hallRun.ts -- --real hall`, seed 1346, 40 runs a line, iron sword, by day (the lever has to be pulled). Mean health lost; the four pairs of rows as a range.

| Player, start               | Half 1       | Half 2       | To the door | Behind the door: health / food | Runs with a death |
| --------------------------- | ------------ | ------------ | ----------- | ------------------------------ | ----------------: |
| careful, 32 health, 6 food  | 10.8 to 11.8 | 10.5 to 12.0 | 8.3 to 9.0  | about 22 / 2.4                 |               0 % |
| careful, 32 health, 3 food  | 10.8 to 11.8 | 10.5 to 12.0 | 8.7 to 9.0  | about 18 / 0                   |               0 % |
| careful, 16 health, 6 food  | 10.7 to 11.8 | 10.7 to 12.0 | 7.9 to 9.0  | about 20 / 0                   |               0 % |
| hasty, 32 health, 3 or 6    | 10.7 to 12.0 | 10.0 to 12.0 | 9.0         | about 6 / 2 or 5               |               0 % |
| careful, 32 health, no food | 10.8 to 11.8 | several goes | several     | about 2 / 0                    |        35 to 93 % |

- A6 said 7.7 to 8.7 for the plain door.
- **Without food the Hall and its door together cost more than a full bar of 32.** Of the careful, 18 % (both middle rows) to 93 % (aisle in the second half) get through within five deaths. B5a's "nobody careful dies without food" held only up to the last cup.
- A pair, careful with hasty, 10 runs a line: both through in all, also without food.

### The solvers (AC5b.4)

Three fresh agents, the third in German, from the fire room (`story-3-hall`), 220 calls each, through `scripts/playerEyes.mjs`: a picture, the texts, keys. That the door opened shows the game's log for the second player (the flag `dusk.open`). The first one died within the same call, so the log has nothing; it quoted the notice "Stone moves, ahead of you.", which only the open door gives.

| Player    | What it believed                                                                                                                        | Hints used                     | The door                                                                    |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | --------------------------------------------------------------------------- |
| 1         | Light keeps it shut: Merrin's stone, the one flame, the plate "Shut at dusk". Lever, then the torch out of the cup. About 85 % sure     | one, about the Hall (its rows) | **opened,** 13 calls after the last cup was lit; died at once with 3 health |
| 2         | The same, from the first stone on. Pulled the lever, saw the blue light go and the door stay, so the own torch had to go too. 85 % sure | none                           | **opened;** died with 2 health                                              |
| 3, German | The same, from "Die Dämmertür geht nur für die Dunkelheit auf" and "Kein Weg aus Licht …": put the last cup out and wait in the dark    | none                           | never reached; six deaths, most of them in the Hall                         |

- **The words carry the riddle,** so nothing of them was changed after the solvers.
- **The dark did not let them through.** They steer by single pictures, slower than a person, and the scenario has not used the bowl yet: a first death wakes at Lowfire, without food. Their many deaths say little about a person with a mouse, and nothing in favour of the balance either.
- Player 1 never knew that it saw the door: with the slide shut the stretch is black. Player 2 saw it in the blue light first. By day everybody comes to it lit.

### The pictures (AC5b.7)

Software WebGL at a desktop's render distance; no reference pictures were added.

| Place                              | Verdict                                                                                                                                                                       |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Last cup, lever and plate          | Good. The lever is the only thing on the wall, its plate right under it, both in the torch's light                                                                            |
| The door by day                    | Very good. A pale door in cold daylight at the end of a grey way, the slate beside it                                                                                         |
| The shaft from below, from outside | Good. One looks up through two panes into the sky; outside a pane in the grass with a stone rim                                                                               |
| Passage and stair                  | Dark at the corner, as it must be; the stair was too dark and got lamps in pairs on both walls                                                                                |
| The Bar Room                       | Good after a change: at first the two signs could hardly be seen, now keepers' lamps burn over window and levers. The three things to read and the two levers lie in one look |
| The window                         | Good. Pack and bed are known, the chamber bends away into black. The pack was moved nearer, it could not be made out before. The bars show only from the side                 |

## Decisions and deviations

- **The chamber is dim, not black.** The lamps over the window let in light 10 at the glass and none round the corner. In a really dark chamber the pack was not to be seen, and the plan asks for a chest seen through the glass. A test holds both ends.
- **By day the last stretch is safe until the slide is shut.** The shaft's light reaches the whole of it, so the pack of four is not there by day. It comes within three seconds of the slide. That follows from the plan and is told nowhere; B5a's tests that wanted this pack by day run by night now.
- **`door.lastCup` can be 9 to 12.** At 13 no light of the cup reaches the door, and the last light would not have to be given up.
- **The door answers "The door does not move." only where its light is not known yet;** in the storybook it has one answer.
- **Pulling a lever in the Bar Room does nothing and says nothing.** The plan leaves them unbuilt, and any words would have to go again in B6a.
- **The bot** (`StoryBot.darken`) tries only levers near the place it wants dark, and sets no torch on a way it has just darkened. It tries a door that opens for somebody near only when it can walk up to it. All three were faults that only a story with many levers, cups and doors shows; the last one stopped the test player who reads no signs on the way to the fire room, found by `src/bot/tor.slow.test.ts` after the pull request was open.
- **The solvers were sub-agents,** not processes of their own as `docs/design/review-sheet.md` asks: the command-line client is not signed in inside this container. They got a wrapper that only sends keys, and were told to open nothing else. All three said that the repository's general rules were in their context, with nothing about the door.

### Clue table and the German readers

| Question                      | English                                                                  | German                                                                             |
| ----------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| When does the door open?      | "opens for the dark only"                                                | "geht nur für die Dunkelheit auf"                                                  |
| What keeps it shut now?       | "There is still light on this door."                                     | "Auf diese Tür fällt noch Licht."                                                  |
| What is the lever for?        | "The eye of the Hall. Shut at dusk." / "Above you, something slides."    | "Das Auge der Halle. Bei Dämmerung schließen." / "Über dir verschiebt sich etwas." |
| Whose light is the other one? | "Two lights fall on the door: yours and the sun's."                      | "Auf die Tür fällt dein Licht, und dazu das Licht der Sonne."                      |
| What does each lever do?      | "lifts the bars" / "drops the roof of the chamber: its side of the bars" | "hebt die Riegel" / "lässt die Decke der Kammer einstürzen: drinnen bei ihm"       |

An editor, a player who saw only the German, and a comparer. The player answered every question right and called the choice a real one. Rewritten: the left lever's stone ("auf seiner Seite der Riegel" pointed to the lever, "wo ich hineingehe" read as a place), Merrin's flat stone, the three notices, hints 1 to 3, two words more. The comparer found no fact that differs.
The names "Riegel" and "Kammer" are in `docs/german-style.md`; no text says "Bar Room" yet.

## Constants and feel values

| Value                                      | Setting | Why                                     |
| ------------------------------------------ | ------- | --------------------------------------- |
| `HALF2.door.lastCup`                       | 12      | the storybook's; measured as built      |
| `HALF2.packs.hallDoor`                     | 4       | A6, unchanged                           |
| the first lamp behind the door, from there | 18      | at least 14; no light of it at the door |

None in `src/game/config.ts`.

## If the owner finds otherwise

| Finding                   | Turn                                                         | Then run                                                                                                          |
| ------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| the riddle is a search    | the plate, the answer, notices, hints: `half2/voicesDoor.ts` | German readers, one new solver                                                                                    |
| the last run is too long  | `door.lastCup` down to 9                                     | `half2/values.test.ts`, `half2/duskDoor.test.ts`, `src/net/duskDoorNet.test.ts`, `scripts/hallRun.ts --real hall` |
| too many at the door      | `packs.hallDoor`                                             | the same, `half2/hallPacks.test.ts`                                                                               |
| the words in the Bar Room | `half2/voicesBar.ts`                                         | German readers                                                                                                    |

## Review

An independent reviewer (a sub-agent that saw only the plan's section and the diff) found no blocker. The fixes are in the commit "test: the chamber's light and one more light behind the Dusk Door, after the review".

| No. | Severity   | Finding                                                                                                            | Settled                                                                                                                       |
| --- | ---------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| 1   | should fix | the chamber is not dark, and the test that said so did not look                                                    | Fixed: a test holds at most 10 at the glass, the pack in at least 3, at most 1 round the corner; the deviation is named above |
| 2   | should fix | the room's table of lights lacked "another torch in the room behind"                                               | Fixed: added, with the host far and near                                                                                      |
| 3   | note       | a comment said more than the flicker test does; hopping over the stretch's edge opens and shuts the door each time | Fixed the comment. The rest is the kit's recipe: the door is open for somebody near, and who passed it once keeps it open     |
| 4   | note       | "by night" begins at the last cup                                                                                  | Answered at AC5b.5                                                                                                            |
| 5   | note       | the browser test does not look at the window                                                                       | Answered: `half2/barRoom.test.ts` checks what is seen through it, the verdict on the picture stands above                     |
| 6   | note       | solvers, readers and verdicts are not in the diff                                                                  | This report                                                                                                                   |

The bot's door fix, made after the pull request was open, got a second independent review: no blocker.

| No. | Severity   | Finding                                                                                                                                         | Settled                                                                                                                         |
| --- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| 7   | should fix | the pair test did not look at where the guest stands                                                                                            | Fixed: the room's own list must show the guest inside the Bar Room                                                              |
| 8   | should fix | the bot still opened the Dusk Door on the way to a place that is not behind it                                                                  | Fixed: only for an area within 32 blocks of the stretch (`DOOR_NEAR`)                                                           |
| 9   | should fix | from far away the bot skipped the door without saying so                                                                                        | Fixed after a third look: it searches the whole way to the door; tested from the story's beginning, with the gate open and shut |
| 10  | note       | the bot's new rules had no test of their own                                                                                                    | Fixed for the door: `src/bot/duskDoors.slow.test.ts`, with the case that leaves it alone                                        |
| 11  | note       | the wish for the dark could outlast its door, and ends with its task                                                                            | Fixed: every task begins without it. No story has the door and the way in as two tasks                                          |
| 12  | note       | the pair's guest is moved along the host's trail, so it proves the room's view, not a guest's own steps                                         | Answered: `src/net/duskDoorNet.test.ts` plays the door with a guest of its own                                                  |
| 13  | note       | the bot's rule says how near the door is, not on which side of it the place lies                                                                | Answered: no story has a place in front of the door that is reached only by the long search                                     |
| 14  | note       | no test for the wish that ends with its task; `duskDoors.slow.test.ts` asks for the whole room, not for its entrance 17 blocks from the stretch | Answered: `duskWalk.slow.test.ts` plays the entrance                                                                            |

## The nightly at the start

Dispatched on `main`'s head `2c60a27`: run 52273674817, green.

## Known issues

1. Without food one player alone will hardly get through (table above). B8 looks at the balance; `packs.hallDoor` and the food of chapter 9 are the screws.
2. In the lab scenarios notices of earlier parts can come once more, as in B4 and B5a.

## For the Pi side

Nothing to do.

## Handover

- **For B6a:** the levers are `bar-room.left-lever` and `bar-room.right-lever`, plain blocks without an entry in `levers`. The Bar Room's south wall (z −51) is free from x 315 to 318 for the crown's stair. `bar-room.last-door`, `.bars` and `.pack` are markers; the short passage behind the last door (`bar-room.outside`) is lit and open to the room. The chest is an empty block today.
- **For B6b:** `bar-room.chamber` is one box of 231 cells, small enough for one `appearing` entry that fills it. `end.sealed` in `hallDark`, as B5a says.
- **For B7:** `HalfGoal` has `dusk-door` with its two facts, both from notices; the way through is `QuietHallWalker.toBarRoom`.
- **For B8:** let a player who sees only the screen begin with the bowl used, food and full health; see "The solvers".
- **Next free ids:** actions 37, blocks 42 (none used here).

## The tests of this session

- `npm run check` and `npm run build`: green, no warnings (3215 tests), on the final state.
- `npm run affected`, once, before the bot's door fix: the slow and solo unit files it selects and 39 browser tests green.
- The 16 slow files that play Story 3, the other stories and rooms, which the gate leaves to the nightly: one of 161 tests failed (the bot's door, above); green after the fix.
- What the gate defers runs once on the branch before the merge; the run is linked in the pull request.
