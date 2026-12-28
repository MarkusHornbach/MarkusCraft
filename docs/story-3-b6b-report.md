# Story 3, second half, B6b report: The left lever, the sealed valley

Plan: `docs/story-3-half-2b-plan.md`, section "B6b". Branch `claude/story-3-half-2b-b6b`. Package 10 of the chain of part B.

## In short

- `story-3-full` has both of its endings. The left lever fills Merrin's chamber with stone; the window goes black, and the player walks home along burning lamps from the Tor to Lowfire.
- No Murkling is left anywhere, by day or by night, also not for a guest alone. The dark places can be walked.
- The fire road ends: a bowl binds, heals and gives sleep as before, but no longer sends anybody on.
- The test players go the whole way from the first log to each ending, alone and as two.
- The step in which the ending happens takes 6 to 9 ms (allowed: 50).
- `story-3` itself is unchanged.

## What was built

How it works: `docs/story-3-details-2.md`, "The left lever, the sealed valley (B6b)".

1. **The chamber:** `half2/barRoom.ts` (`chamberFill`, `WINDOW_LAMPS`), `half2/choice.ts` (both levers move).
2. **The lamps, the empty dark, the end of the road:** `half2/sealed.ts`, laid over the first half by `half2/full.ts`; the two old lamps of the last stretch in `half2/hall.ts`.
3. **Words:** `half2/voicesEnd.ts`, both languages.
4. **Players:** `src/testing/sealedRun.ts` (home on foot), `src/testing/wholeRun.ts` (the whole story).
5. **Lab and browser:** `story-3-sealed`, `e2e/story3Sealed.spec.ts`, pictures by `scripts/trialViews.mjs`.

## Acceptance criteria

| AC     | Result | Where                                                                                                                                                                                                                                                                                |
| ------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ACx.0  | met    | `npm run check` and `npm run build` without warnings; pin untouched; `SAVE_FORMAT_VERSION` 10; `checkStory` clean; every text in both languages; a pair in a room; a lab scenario; `tests/areas.json`; `src/bot/fullStory.slow.test.ts`                                              |
| AC6b.1 | met    | `half2/sealedWalk.slow.test.ts`: 5 beginnings, 3 pairs, every second one by night; each post must burn when one comes by                                                                                                                                                             |
| AC6b.2 | met    | `half2/sealed.test.ts`: the table, one line for each sentence                                                                                                                                                                                                                        |
| AC6b.3 | met    | `half2/sealedDark.test.ts`: all 15 dark areas, a minute by night and one by day, and each awake without the lever; an area without the condition is found. `src/net/sealedNet.test.ts`: a guest alone in seven places, all that are awake before the lever and lie far from the host |
| AC6b.4 | met    | `half2/sealed.test.ts`, "the bowls after the left lever": every bowl beside the same bowl before the lever                                                                                                                                                                           |
| AC6b.5 | met    | `half2/savedWorlds.test.ts`: one saved world, both levers, two reloads, a guest who comes after them                                                                                                                                                                                 |
| AC6b.6 | met    | `half2/open.perf.test.ts`, worst of three: left 6 to 9 ms alone, 6 to 8 ms as a host; right 6 and 7 ms                                                                                                                                                                               |
| AC6b.7 | met    | `half2/whole.slow.test.ts`: one careful player and one pair (a careful host, a hasty guest) from the cold bowl, each to both endings                                                                                                                                                 |
| AC6b.8 | met    | `e2e/story3Sealed.spec.ts`, English and German; the pictures and verdicts below                                                                                                                                                                                                      |

### The pictures (AC6b.8)

Software WebGL; no reference pictures were added.

| Place, by night                 | Verdict                                                                                       |
| ------------------------------- | --------------------------------------------------------------------------------------------- |
| The window                      | Good after a change: black panes in a dim wall. At first the lit stone behind them was brown  |
| The last stretch                | Good. Two rows of glowing plates in the floor, the way to the open door is seen               |
| The three posts of the Tor road | Good. Each stands in a pool of light; from the second one sees the third                      |
| From the first to the second    | Trees hide the next lamp. The shore leads on, but this is the one gap in the row              |
| The Works' gate and its floor   | Very good. All nine lamps burn                                                                |
| The yard's panel                | Very good. Nine lamps high on the wall, seen from far                                         |
| The bunkhouse                   | Good. The lamp lights the empty room                                                          |
| Lowfire                         | Very good. Both posts beside the bowl and the house: one sees from the hill that this is home |

## Decisions and deviations

- **The chamber is five boxes, not one entry.** No block may appear in place of a chest, and the pack stands in the middle. It stays where it is, enclosed in stone.
- **Three lamps over the window go out.** The plan says "black", and no block of the game is. Stone right behind a lit pane was brown.
- **"Two old lamps" in the last stretch are two rows of three in the floor.** One lamp each leaves cells below safe light. Nothing shows them before the choice: a dead lamp in the floor there looks like a cup.
- **Lamps that stay dark:** those under the open cups, which take the player's torch (the story's check refuses a block that appears there), and three in the ore hall, far under the Works. Every post, the gate, the yard, the bunkhouse and Lowfire burn.
- **A notice for the lever,** "Stone falls and fills the chamber. A way up is open.", is not in the storybook. Without it nothing names the stair, as with the right lever.
- **The whole play (AC6b.7) is two players in a row.** The test player of the first half ends in the fire room; a walker goes on in a world with all its blocks, chests, items and flags. Before the Hall the food in the valley's chests is put into the bags directly: that somebody can fetch it by the fire road from the fire room is tested in `half2/courtWalk.slow.test.ts`.
- **No new stop in the German walk.** Its test is close to its time limit (150 of 180 s). `e2e/story3Sealed.spec.ts` opens all new texts in German.
- **The timing test lights the chunks round the levers.** It did not before. Alone, edits beside an unlit chunk made the left lever look like 180 ms, which happens in no game; as a host the world was dark, so B6a's 4 ms had no light in it.

### Clue table and the German readers

| Question                     | English                                        | German                                                                                     |
| ---------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------ |
| What did the lever do?       | "Stone falls and fills the chamber."           | "Hinter dem Fenster stürzt Gestein herab und füllt die Kammer."                            |
| Where can one go?            | "A way up is open."                            | "Ein Weg nach oben ist frei."                                                              |
| What can the bowls still do? | "The fire only warms you now. You walk."       | "Die Feuer bringen dich nirgends mehr hin, sie wärmen nur noch. Ab jetzt gehst du zu Fuß." |
| How does the Writer take it? | "You chose her. I do not hate you."            | "Du hast dich für sie entschieden, und ich hasse dich nicht dafür."                        |
| What does it wish for?       | "It is dark here. Sit by the slate sometimes." | "Es ist dunkel hier. Setz dich manchmal zu einer meiner Tafeln."                           |

An editor, a player who saw only the German, and a comparer. The player understood the lever, the Writer and its wish, but had to guess that travelling was over and whether that held for one bowl or for all: the notice says both now. "Zu der Tafel" was stiff, and nobody knew which. The comparer wanted the bowl's notice as short as the English; clear won. No new names.

## Constants and feel values

| Value                     | Setting                                             | Why                                           |
| ------------------------- | --------------------------------------------------- | --------------------------------------------- |
| lamps that go out         | the one over the window and its two neighbours      | black panes, and the levers can still be seen |
| lamps in the last stretch | two rows of three (`stretchLamps`, `half2/hall.ts`) | the fewest rows that leave no dark cell       |

None in `src/game/config.ts`.

## If the owner finds otherwise

| Finding                             | Turn                                 | Then run                                          |
| ----------------------------------- | ------------------------------------ | ------------------------------------------------- |
| the Bar Room is too dark afterwards | `WINDOW_LAMPS` in `half2/barRoom.ts` | `half2/sealed.test.ts`, a look at `sealed-window` |
| the road home should end otherwise  | `ROAD_ENDS` in `half2/sealed.ts`     | `half2/sealed.test.ts`                            |
| a lamp should burn or stay dark     | `DEAD_LAMPS` in `half2/sealed.ts`    | `half2/sealed.test.ts`                            |
| the words of the end                | `half2/voicesEnd.ts`                 | German readers                                    |

## Review

An independent reviewer (a sub-agent that saw only the plan's section and the diff) found no blocker. The fixes are in the commit "story: no word of a fire road that has ended, after the review".

| No. | Severity   | Finding                                                                                                                                           | Settled                                                                                                                                                                                           |
| --- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | should fix | who skips "Fill your stores", pulls the left lever and fills the stores afterwards is told "The fire bowls are joined", though the road has ended | Fixed: `road-opens` asks for `not end.sealed`; a case in `half2/road.test.ts`. As long as the stores are not filled there was never a road, so the first use of a bowl says nothing about its end |
| 2   | note       | the whole play is joined in the fire room, and the food comes into the bags by hand                                                               | Answered: "Decisions and deviations". The code named the wrong test for the way home; it names the right one now                                                                                  |
| 3   | note       | six lamps of the Works stay dead, the feet of the torch cups; the storybook does not say so                                                       | Fixed: the storybook does                                                                                                                                                                         |
| 4   | note       | five entries for the chamber instead of one; an old line still said one is enough                                                                 | Answered above; the line is corrected                                                                                                                                                             |
| 5   | note       | the guest alone stands in five places only                                                                                                        | Fixed: the window over the cleft and the ore hall too. Lowfire is where the host is, and the four `night-*` areas exist only after the other lever; one player alone visits every area            |
| 6   | note       | no test looks at the picture of the black window                                                                                                  | Answered: the light behind the panes is tested, the picture was looked at                                                                                                                         |

## The nightly at the start

Dispatched on `main`'s head `e3d0692`: run 52331346053. Browser suite, brakes, performance and references green; the coverage job was still running when this was written. Its result is in the pull request; it has to be there before the merge.

## Known issues

1. Between the first two posts of the Tor road trees hide the next lamp.
2. In the lab scenarios notices of earlier parts can come once more, as in B4 to B6a.

## For the Pi side

Nothing to do.

## Handover

- **For B7:** both ways to the end can be played by `SealedWalker` (`src/testing/sealedRun.ts`; `decide` and `toCrown`, or `seal` and `home`); `src/testing/wholeRun.ts` joins it to the test player of the first half. The careful player comes to the fire room with two pieces of food, which is too few for the Hall: it must go home for its stores first.
- **For B8:** the sealed valley's way home begins at the crown; whether players find the first post from there is worth a look.
- **For B10:** nothing new; `half2/savedWorlds.test.ts` holds both endings in the full story as the next version of `story-3`.
- **Room left:** 60 areas of 64 and 15 of 16 dark areas are used; none is new.
- **Next free ids:** actions 37, blocks 42 (none used here).

## The tests of this session

- `npm run check` (3305 tests) and `npm run build`: green, no warnings, on the final code.
- `npm run affected`, once, after the review's fixes: 186 unit tests of the slow and solo files and 69 browser tests, all green.
- The long runs that this command leaves out and that this package touches: `sealedWalk`, `whole`, `openWalk`, `fullStory`, `tor` (33 tests), all green on the final code.
- What the gate defers runs once on the branch before the merge; the run is linked in the pull request.
