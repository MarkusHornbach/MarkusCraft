# Story 3, second half, B6a report: The right lever, the open valley

Plan: `docs/story-3-half-2b-plan.md`, section "B6a". Branch `claude/story-3-half-2b-b6a`. Package 9 of the chain of part B.

## In short

- In `story-3-full` the first of two endings can be played to its last word. The right lever lifts the bars, the book closes with its ending, and the player can walk into Merrin's chamber and up a stair inside the Tor to a cairn in the sun.
- The valley has nights now: Murklings come to the Brow, the Works' gate, the Eight Stones and the Tor's foot, beside Lowfire. By day, and where light burns, there are none.
- The first lever pulled counts for everybody and for good, also when two players pull in the same tick. The left lever is there and does not move before B6b.
- The step in which the ending happens takes about 6 ms alone and 4 ms as a host (allowed: 50).
- `story-3` itself is unchanged.

## What was built

How it works: `docs/story-3-details-2.md`, "The right lever, the open valley (B6a)".

1. **The choice:** `half2/choice.ts`; chapter 11 "Two levers" and its task "Decide" in `half2/book.ts`.
2. **The crown's stair:** `half2/crown.ts`, four templates, lit, one stone at each end.
3. **The open chamber and the cairn:** `half2/open.ts`.
4. **The four dark places:** `HALF2.darkAfterOpen`, `half2/open.ts`; new moments in `src/testing/storyStages.ts`.
5. **Words:** `half2/voicesEnd.ts`, both languages; the newest word; the book's ending.
6. **Players:** `src/testing/openRun.ts`, `src/testing/endingSite.ts`; the choice saved and loaded in `half2/savedWorlds.test.ts`.
7. **Lab and browser:** `story-3-levers-end`, `story-3-open`, `e2e/story3Open.spec.ts`, two stops more in the German walk, pictures by `scripts/trialViews.mjs`.

## Acceptance criteria

| AC     | Result | Where                                                                                                                                                                                                                                      |
| ------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ACx.0  | met    | `npm run check` and `npm run build` without warnings; pin untouched; `SAVE_FORMAT_VERSION` 10; `checkStory` clean; every text in both languages; a pair in a room; two lab scenarios; `tests/areas.json`; `src/bot/fullStory.slow.test.ts` |
| AC6a.1 | met    | `half2/openWalk.slow.test.ts`: 5 beginnings, 3 pairs; the last chapter closes once and its page is the ending                                                                                                                              |
| AC6a.2 | met    | `half2/open.test.ts`: the table, one sentence a line                                                                                                                                                                                       |
| AC6a.3 | met    | `half2/choice.test.ts`: both levers in one tick (host with guest, two guests), one after the other, for who joins later and after a reload; `half2/savedWorlds.test.ts`                                                                    |
| AC6a.4 | met    | `half2/open.test.ts`: each place by night, by day and lit; `half2/awake.test.ts` counts the open valley too                                                                                                                                |
| AC6a.5 | met    | `half2/open.perf.test.ts`: worst of three, 6.5 ms alone, 4.3 ms as a host                                                                                                                                                                  |
| AC6a.6 | met    | `half2/crown.test.ts`, and the digging flood of `half2/barRoom.test.ts`, which now holds the stair too                                                                                                                                     |
| AC6a.7 | met    | `e2e/story3Open.spec.ts`, English and German; the pictures and verdicts below                                                                                                                                                              |

### The pictures (AC6a.7)

Software WebGL at a desktop's render distance; no reference pictures were added.

| Place                          | Verdict                                                                                                                   |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| Levers before the choice       | Good. Window, stone, both signs and both levers in one look                                                               |
| The stone before the stair     | Quiet, as it should be: a pale slab in a frame of its own; nothing says what it is                                        |
| The Bar Room after the choice  | Good. The other lever is plain stone; the one pulled stands up                                                            |
| Lane and foot of the stair     | Good. A lamp straight ahead shows that it goes on                                                                         |
| The stair                      | Clear steps and lamps in the core. Long and plain, about 45 blocks up                                                     |
| The head, from inside          | Very good. Out of the dark into blue sky, the slate on the left, the valley ahead                                         |
| Cairn and slate                | Good. Three layers of the Works' stone, one cell deep, the slate right before it; looked at again in its last shape       |
| The view                       | Very good. The court, the shore and the whole wood under fog                                                              |
| The chamber                    | Dim, the pack is found at once, the arm behind it black                                                                   |
| The last door                  | Dark at its corner, but the way is seen                                                                                   |
| The Tor from the court, by day | The crown is hidden by trees from close by                                                                                |
| The four places by night       | As dark as a night at Lowfire; two eyes or a shape are seen when one is near. At the Works' gate the fire makes an island |

## Decisions and deviations

- **A second stone at the stair's head.** The plan names one, at the foot. The Tor can be climbed from outside, so the head needs one of its own, or people would come down into the shaft. Both go with the same flag.
- **The notice "The bars lift. The last door is open, and so is a way up."** is not in the storybook. From the lever one sees neither the last door nor the stair's stone.
- **A new flag, `end.chosen`,** set with either ending: the task's and the stair's, so B6b adds only its own flag.
- **The right trigger does not ask for `not end.sealed` yet,** because no trigger of this package sets it and the story's check refuses such a rule. It comes by itself with the left lever; the tests play the story with both.
- **Two small changes of the engine:** a solid block may appear in place of a lever that stays (and a lever is left as it is while the entry is off), and a slate whose own text is the newest word has one page. Both in `docs/story-kit.md`. No new field, no change for other stories.
- **A task without points names none in its notice;** it said "+0 XP". Every other task has points.
- **`darkAfterOpen` has four places, not Lowfire as a fifth.** The plan's table of values lists it, its criterion AC6a.4 says that an empty list leaves Lowfire. Lowfire's nights belong to the first half.
- **The smaller number won** at the Brow (3) and the Works' gate (4). The Eight Stones (6) and the Tor's foot (4) are empty while somebody is in the Hall. The Tor's foot is the strip before the court and the court itself.
- **The slate on the crown is in the template and hidden,** because a sign has to be a sign in the drawing. An old world gets one changed cell for it.
- **The cairn is one cell deep** (three stones, three, one). The plan says "never on a player", and each stone waits for that. But the crown can be reached from outside, and a guest who left the room there comes back to the same spot: a foot of three by three would shut them in for good. Out of this one everybody can walk (review, 1 and 6).
- **The heading of a book's ending is in the language of signs and help** (`Game.storyName`). With an English interface and German help it was English over a German page, in every story. The walk's new stop at the ending found it, in the deferred tests.
- **The stair does not show on the map.** An outline would give it away before the choice.
- **The scenario `story-3-bar` starts in chapter 11,** or its first task would be done at once and a page would lie over the room.

### Clue table and the German readers

| Question                                 | English                                            | German                                                           |
| ---------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------- |
| Does anybody say which lever is right?   | "Nobody will tell you which."                      | "Die Wahl nimmt dir niemand ab."                                 |
| What did the lever do, where can one go? | "The last door is open, and so is a way up."       | "Die letzte Tür ist offen, und ein Weg nach oben ist frei."      |
| Did the Writer keep its word?            | "I carried her up, stone by stone, as I promised." | "Ich habe sie hinaufgetragen, Stein für Stein, wie versprochen." |
| Will it write again?                     | "I will not write again."                          | "Schreiben werde ich nicht mehr."                                |
| What now?                                | "Walk it, and read what is written."               | "Geh hindurch, sieh es dir an und lies, was dort steht."         |

An editor, a player who saw only the German, and a comparer. The player answered every question right and found that the ending gives nothing away. Rewritten after them: the ending and the task said that nobody had told the player what to do, though both voices had (now the choice "takes nobody from you"); chapter text, task name and notice; the Writer's "hier draußen", which was odd on slates down in the valley. "Stein für Stein" made two of them stop. It is the storybook's own picture and stays.
No new names; "die Riegelkammer" is still proposed, no text says it.

## Constants and feel values

| Value                                                | Setting                                  | Why                                      |
| ---------------------------------------------------- | ---------------------------------------- | ---------------------------------------- |
| `HALF2.darkAfterOpen`                                | all four                                 | the storybook's five places with Lowfire |
| awake at Brow, Works' gate, Eight Stones, Tor's foot | 3, 4, 6, 4 (`PLACES` in `half2/open.ts`) | as many as fit under the cap             |

None in `src/game/config.ts`.

## If the owner finds otherwise

| Finding                          | Turn                                                       | Then run                                     |
| -------------------------------- | ---------------------------------------------------------- | -------------------------------------------- |
| too many nights after the end    | `darkAfterOpen`, any place out                             | `half2/values.test.ts`, `half2/open.test.ts` |
| too many or too few at one place | `PLACES` in `half2/open.ts`                                | `half2/awake.test.ts`, `half2/open.test.ts`  |
| the stair is too long            | nothing cheap: the Bar Room lies 48 blocks under the crown |                                              |
| the words of the end             | `half2/voicesEnd.ts`                                       | German readers                               |

## Review

An independent reviewer (a sub-agent that saw only the plan's section and the diff) found no blocker. A second one looked at the fixes (6 and 7), a third at the last ones (8 and 9). The shape of the cairn is in the commit "story: a cairn nobody can be shut in by", the rest in "story: the cairn waits as a whole, after the review".

| No. | Severity   | Finding                                                                                                                                                                                     | Settled                                                                                                                                                                                                    |
| --- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | should fix | somebody on the crown, in the middle of the cairn's place, is walled in for good when another player pulls the lever: each cell waits by itself                                             | Fixed: the cairn is one cell deep now. `half2/choice.test.ts` puts a player at 115 spots in and around it, whole and half built, and walks out                                                             |
| 2   | should fix | the test for "the fire road stays open" would also pass if the road had ended                                                                                                               | Fixed: it asks for `open`                                                                                                                                                                                  |
| 3   | note       | "in one tick" is not literally two pulls in one tick in a room, and which of two guests is heard first is not controlled                                                                    | Answered: every message is handled by itself, so two pulls never meet; the test of one player pulls both before any step. The title says now what is tested. The reload with the left lever comes with B6b |
| 4   | note       | two sentences of section 8 were missing in the table                                                                                                                                        | Fixed: a line for the player's house; the lamps and the emberglass are named where they are tested                                                                                                         |
| 5   | note       | two stones, a new notice, three small engine changes                                                                                                                                        | Answered: "Decisions and deviations"                                                                                                                                                                       |
| 6   | should fix | (second look at the first fix, a cairn that waited as a whole) a guest who left the room on that spot comes back inside the stones and is shut in; the same for one whom the host sees late | Fixed by the shape, see 1; the first fix was taken out again                                                                                                                                               |
| 7   | note       | (second look) a line in the story bot for the first fix had no quick test                                                                                                                   | Gone with the first fix                                                                                                                                                                                    |
| 8   | note       | (third look, at the cairn's shape and the heading) no test pins the heading's language                                                                                                      | Answered: `e2e/helpLanguage.spec.ts` (road) does; it is the test that found it                                                                                                                             |
| 9   | note       | (third look) the walk-out test leaves out the slate's own cell; the reviewer's own run of 122,880 cases found nobody shut in                                                                | Fixed: the slate's cell is in the test                                                                                                                                                                     |

## The nightly at the start

Dispatched on `main`'s head `34ad795`: run 52301984976. Green in every tier that counts (browser suite 903 tests, coverage, brakes, performance, references). Two of the three tests in quarantine failed again (`padSoak`, `german`); they are known and block nothing.

## Known issues

1. The open valley's nights are measured only for who is awake, not for what they cost a player. B7 does that.
2. In the lab scenarios notices of earlier parts can come once more, as in B4 to B5b.

## For the Pi side

Nothing to do.

## Handover

- **For B6b:** add `'left'` to `SIDES` in `half2/choice.ts`, and a `say` for it in `ENDS` there. That brings the lever, its trigger, the question for the other flag and the stone in place of the right lever; `half2/choice.test.ts` already plays both. Its last test of "one who chooses" and the end of `e2e/story3DuskDoor.spec.ts` say that the left lever does not move: they change with it. Stair, task and ending hang on `end.chosen` and need nothing.
- **For B6b, the counts:** the sealed valley has no Murklings, so every dark area needs `not end.sealed`, Lowfire's `home-night` too. A stage for it goes into `src/testing/storyStages.ts`.
- **For B6b, room left:** 61 of 64 areas are used, 15 of 16 dark areas.
- **For B7:** `HalfGoal` has `decide`; the way through is `OpenWalker` (`src/testing/openRun.ts`).
- **For B8:** the way from the lever to the crown is the last thing a player walks; look at whether they find the stair, which only the notice names.
- **Next free ids:** actions 37, blocks 42 (none used here).

## The tests of this session

- `npm run check` and `npm run build`: green, no warnings, on the final state.
- `npm run affected`, once, before the review's fixes: 186 unit tests of the slow and solo files green; of 37 browser tests one failed, only for the container's "GPU stall" warnings, because the run lacked `MC_CONTAINER_GPU_STALL=1`. With it the whole German spec is green.
- After the fixes: `npm run check` (3260), the long runs `openWalk`, `duskDoors` and `fullStory`, `e2e/story3Open.spec.ts`; `e2e/german.spec.ts` before the cairn's last shape.
- What the gate defers runs once on the branch before the merge; the run is linked in the pull request.
