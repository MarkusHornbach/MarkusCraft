# Story 3, second half, B5a report: The Quiet Hall

Plan: `docs/story-3-half-2b-plan.md`, section "B5a". Branch `claude/story-3-half-2b-b5a`. Package 7 of the chain of part B.

## In short

- In `story-3-full` one can walk from the fire room through both dark halves of the Quiet Hall to its last cup, by the middle row or by the aisle, alone and as two.
- Between the halves lies a lit room with Merrin's stone and a lever. The lever opens a lit stair back to the fire, so a death in the second half costs that half only.
- In the second half one cup burns at a time.
- **Nobody careful or hasty dies in it,** from 32 health with 6, 3 or no food, nor from 16 health with 6 food (40 runs a line). A half costs about 11 of 32 health by either row. Who never strikes back and brings no food dies in the second half.
- With the task "Cross the Quiet Hall" one stands at 520 points. Behind the last cup the way ends at a wall until B5b. `story-3` itself is unchanged.

## What was built

How it works: `docs/story-3-details-2.md`, "The Quiet Hall (B5a)".

1. **Drawing:** `src/story/story3/half2/hall.ts`, from `HALF2.hall` and `HALF2.packs`; the fire room's mouth stands open (`half2/fireRoom.ts`).
2. **Dark areas:** two packs of six in the half where somebody is, four before the door; `hall.in-1`, `hall.in-2`.
3. **Rest room, lever, side stair.** 4. **The one flame.**
4. **Words:** `half2/voicesHall.ts`, the task in `half2/book.ts`, both languages.
5. **Players:** `scripts/hallRun.ts --real hall`; the bot in `src/testing/quietHallRun.ts`.
6. **Lab and browser:** scenarios `story-3-hall`, `story-3-rest`, `e2e/story3Hall.spec.ts`, the stone in the German walk, pictures by `scripts/trialViews.mjs`.

## Acceptance criteria

| AC     | Result | Where                                                                                                                                                                                                                                      |
| ------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AC5a.0 | met    | `npm run check` and `npm run build` without warnings; pin untouched; `SAVE_FORMAT_VERSION` 10; `checkStory` clean; every text in both languages; `src/bot/fullStory.slow.test.ts`; a pair in a room; two lab scenarios; `tests/areas.json` |
| AC5a.1 | met    | `half2/hall.test.ts`, for the values and five other sets                                                                                                                                                                                   |
| AC5a.2 | met    | `half2/hallPacks.test.ts`; a guest alone: `src/net/hallNet.test.ts`                                                                                                                                                                        |
| AC5a.3 | met    | the tables below; five beginnings held by `src/testing/hallRun.slow.test.ts`                                                                                                                                                               |
| AC5a.4 | met    | `src/net/hallNet.test.ts`                                                                                                                                                                                                                  |
| AC5a.5 | met    | `half2/hallWays.test.ts` (both rows, a reload), `src/net/hallNet.test.ts` (both worlds)                                                                                                                                                    |
| AC5a.6 | met    | `half2/hallWays.test.ts`: a death behind the first cup, the waking at the bowl, the way to the rest room over lit cells alone                                                                                                              |
| AC5a.7 | met    | `half2/hallWalk.slow.test.ts`: both rows from 5 beginnings, 3 pairs, 520 points                                                                                                                                                            |
| AC5a.8 | met    | the same file (crossed) and `half2/hall.test.ts` (drawn, checked)                                                                                                                                                                          |
| AC5a.9 | met    | `e2e/story3Hall.spec.ts`; pictures below                                                                                                                                                                                                   |

### What the Hall costs (AC5a.3)

`npx vite-node scripts/hallRun.ts -- --real hall`, seed 1346, 40 runs a line from five beginnings beside the bowl, iron sword, no heartwood. The rows of one line stand for the first and the second half.

| Player, start               | Rows              |  Died | Lost, half 1 | Lost, half 2 | At the last cup: health / food |  Seconds |
| --------------------------- | ----------------- | ----: | -----------: | -----------: | ------------------------------ | -------: |
| careful, 32 health, 6 food  | aisle / aisle     |   0 % |         10.8 |         10.5 | 30.5 / 2.7                     |       48 |
|                             | aisle / middle    |   0 % |         10.8 |         12.0 | 30.9 / 2.4                     |       42 |
|                             | middle / aisle    |   0 % |         11.8 |         11.3 | 31.3 / 2.3                     |       42 |
|                             | middle / middle   |   0 % |         11.8 |         12.0 | 31.8 / 2.1                     |       37 |
| hasty, 32 health, 6 food    | aisle / aisle     |   0 % |         10.7 |         10.0 | 15.3 / 5.3                     |       31 |
|                             | aisle / middle    |   0 % |         10.7 |         11.9 | 15.1 / 5.0                     |       28 |
|                             | middle / aisle    |   0 % |         12.0 |         10.8 | 14.9 / 5.0                     |       28 |
|                             | middle / middle   |   0 % |         12.0 |         12.0 | 14.0 / 5.0                     |       24 |
| careful, 32 health, no food | all four pairings |   0 % | 10.8 to 11.8 | 10.7 to 12.0 | 8.2 to 10.5 / 0                | 32 to 44 |
| never strikes, 32, 6 food   | all four pairings |   0 % |           17 |     15 to 18 | about 30 / under 1             | 39 to 50 |
| never strikes, 32, no food  | aisle / aisle     |  73 % |           17 |              | most give up or crawl          |          |
|                             | middle / middle   | 100 % |           18 |              |                                |          |

- The two rows' losses for the careful lie within 1.5 of each other. The aisle takes ten seconds and two torches more, the middle row a little more health.
- The careful and the hasty die in no line from 32 health with 6, 3 or no food (B4b's recommendation), nor from 16 with 6.
- A pair, careful with hasty, 10 runs a line: both through in all, from 32 with 6 or no food and from 16 with 6. The careful loses 4 to 8 over the whole Hall, the hasty 9 to 11.
- Bites in safe light: 0.

### The pictures

Software WebGL at a desktop's render distance, looked at by the session; no reference pictures were added.

| Place                             | Verdict                                                                                                                                  |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| First mouth, from the fire room   | Good. The pale frame, a lamp in the floor, then black with pairs of eyes in it. The aisle's corner opens on the right at once            |
| First half, its cups lit          | Good. The next cup is known from afar by the pale ring in walls and roof                                                                 |
| Second mouths, from the rest room | Good. Two equal pale frames in one wall; each shows a lamp and then the dark                                                             |
| Rest room                         | Good. Calm and even; the lever stands dark on a pale wall at the south end. Merrin's stone was hard to see: two lamps over it were added |
| Last cup and last stretch         | Good. Three pale arches meet at the cup; behind it a black room with eyes that ends at a plain wall                                      |
| Fire room with the bowl moved     | Good. The bowl in the corner beside the stair, two lamps in the floor where its light was missing                                        |

## Decisions and deviations

- **The plan's sketch moved** as it allows: B4's fire room lies at other heights and its mouth opens into the middle of the aisle's first leg. The middle row leads on from the mouth in a straight line. All else is where the sketch has it; the side stair runs above the aisle.
- **The bowl under the Tor stands two blocks farther from the mouth.** With the Hall open the fire refused to let anybody sleep ("too dark near the fire"): a Murkling's place lay within its 12 steps. B4's criterion "by night one sleeps there" holds again.
- **B4's "nothing hostile awake within 12 steps of the bowl"** cannot hold together with AC5a.2, because six and six wait right behind the mouth. Now held instead: none of them is after somebody at the bowl, none comes into the room, sleep and the road work.
- **No natural camp wakes over the Hall** (`hall-calm`): camps on the Tor's slope and the guards of two shafts took places under the cap of 16, and a guest alone found one row empty. In the full story four places have nobody any more: two camps at (257, 25) and (402, 15), and the shafts at (293, 20) and (358, 21).
- **"Not sealed"** in the packs' condition waits for B6b: its flag does not exist, and the check refuses an unknown one.
- **"Two of chapter 10's tasks":** only "Cross the Quiet Hall" is here. "Pass the Dusk Door" would be open with no door; B5b brings it.
- **The Hall's rock is kept by the first half's area** (`kept-under-tor`), with the cups open for a torch; a second area over the same ground would only say it twice.
- **The lever says nothing.** Both doors open in sight of who pulls it or on the next way; hint 3 names it.
- **If all cups stay lit** (`oneFlame` false) the stone has other words, because the rule would be a lie.
- **The measuring players** take the side stair as a time (45 blocks); the bot and a unit test walk it.
- **The bot does not strike** in the Hall and eats its six pieces. The measuring players strike.
- **A fault of B2's tests cured:** a story made with other values got the rooms of the first one, because the ground is kept by the story's id. Such stories have an id of their own in tests now (`storyOf`), and the gallery's other rows are really played.

### The German readers

An editor, a player who saw only the German, and a comparer. The player answered every question right (where one flame burns, what the lever is for, which way is shorter in the dark), but was not sure whether the first half's cups stay, and did not understand "es ist kürzer". Rewritten: the stone's first and last sentence, hints 1 and 2. Kept: "ihnen" in the task, a riddle in
the English too. The comparer found no fact that differs.

## Constants and feel values

| Value                                        | Setting       | Why                          |
| -------------------------------------------- | ------------- | ---------------------------- |
| `HALF2.hall.half1`, `.half2`: middle / aisle | 2 × 9 / 3 × 6 | A6, B4b; measured as built   |
| `HALF2.hall.half1.lit`                       | false         | the plan's                   |
| `HALF2.hall.oneFlame`                        | true          | the storybook's              |
| `HALF2.packs.hallRow`, `.hallDoor`           | 6, 4          | A6; 16 at most at any moment |

None in `src/game/config.ts`.

## If the owner finds otherwise

| Finding                      | Turn                                                                    | Then run                                                                                                                 |
| ---------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| too long or too short a dark | `hall.half1`, `hall.half2`: middle up to 40 steps, aisle 5 to 14 longer | `half2/values.test.ts`, `half2/hall*.test.ts`, `scripts/hallRun.ts --real hall`, pictures `story-3-hall`, `story-3-rest` |
| one dark half is enough      | `hall.half1.lit` true                                                   | the same                                                                                                                 |
| too many or too few          | `packs.hallRow` (hallRow × 2 + hallDoor at most 16)                     | the same, and `src/net/hallNet.test.ts`                                                                                  |
| the one flame is a nuisance  | `hall.oneFlame` false; the stone's words follow by themselves           | the same                                                                                                                 |
| the words                    | `half2/voicesHall.ts`                                                   | German readers                                                                                                           |

## Review

An independent reviewer (a sub-agent that saw only the plan's section and the diff) found no blocker. The fixes are in the commit "story: the Quiet Hall after its review".

| No. | Severity   | Finding                                                                                                             | Settled                                                                                                                                                    |
| --- | ---------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | should fix | AC5a.6 was tested as a lit way only, without a death and a waking                                                   | Fixed: a test dies in the dark behind the second half's first cup, wakes at the bowl and walks                                                             |
| 2   | note       | two cells of the side stair lay just under safe light                                                               | Fixed: two more lamps, and every standing cell of the stair is tested                                                                                      |
| 3   | note       | `hall-calm` is not in the plan, empties two camps and two shafts' guards, and is a square where the radius is round | Answered: named above; without it a row stays empty. The corner beyond the radius holds one camp of two; a round shape would be more code than it is worth |
| 4   | note       | "not sealed" is missing                                                                                             | Answered: a decision above; B6b                                                                                                                            |
| 5   | note       | the measured Hall kept the other row's torches from the run before                                                  | Fixed: every run begins with all cups cold; measured again, the tables are from after it                                                                   |
| 6   | note       | with shorter rows the piece before the rest room was partly dark                                                    | Fixed: its lamps are counted from the doorway; tested with all other rows                                                                                  |

## The tests of this session

All on the state after the review's fixes:

- `npm run check` and `npm run build`: green, no warnings (3159 tests).
- `npm run affected`, once: 34 slow and solo unit files and 35 browser tests green.
- Of the slow unit files it leaves to the nightly, the 14 that play this land, dark places or the first half in the full story (`fullStory`, `tor`, `roadWalk`, `courtWalk`, `hallWalk`, `ironAbove`, `hallRun` and others): green.

## The nightly at the start

Dispatched on `main`'s head `9e98a04`: run 52254638183. All tiers green: 889 browser tests without a retry, coverage, brakes, 46 performance tests. The run counts as failed only because one of the three quarantined tests was below 10 of 10; the issue "Nightly status" names it.

## Known issues

1. At a render distance of 4 chunks or less the far end of a row shows as a small blue square: the fog takes the sky's colour under the ground too. At 5 (touch) it is faint, at 8 (desktop) gone. It is the engine's, older than the Hall, and shows here first because no way under the ground was that long and straight.
2. In the lab scenarios notices of earlier parts can come once more, as B4's report says.

## For the Pi side

Nothing to do.

## Handover

- **For B5b:** the last stretch ends at a wall at z −58, x 288 to 290 (marker `hall-2.before-door` ends before it); the cup is `hall-2.cup-last`. The pack `hall-door` is there already. `scripts/hallRun.ts --real hall` stops at the cup while `end` of `realHall` is empty; with a door it can go on as in the plain hall. The task "Pass the Dusk Door" (40 points) is yours.
- **For B6b:** `end.sealed` in `hallDark`.
- **For B7:** the test players of `src/bot/torPlayer.ts` still stop in the fire room. `HalfGoal` has `hall` and `SKIM_FACTS` its fact; the way through is `QuietHallWalker`.
- **For any place with many Murklings:** look what else wakes above it (`hall-calm`), and whether a fire near it still lets one sleep.
- **Next free ids:** actions 37, blocks 42 (none used here).
