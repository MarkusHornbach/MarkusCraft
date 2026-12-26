# Story 3, second half, A6 report: a plain hall that measures the rows

Plan: `docs/story-3-half-2-plan.md`, section "A6". Branch `claude/story-3-half-2-a6`. Package 6 of 6 of the chain, the last one.

## In short

- `npx vite-node scripts/hallRun.ts` plays a bare hall with the Dusk Door in one piece and prints what each pair of rows costs a careful, a hasty and a never striking player, from ten starts: about 33,000 runs in 7.5 minutes.
- **Recommendation for R14: leave the rows as in the storybook** (aisle 4 runs of 4, middle 2 runs of 9). Played, the aisle costs who fights only about 4 health less in the whole hall than the middle, and it takes 14 seconds and four torches more: that is a choice already. The plan's favourite, two cups in the aisle (3 × 6), makes the aisle
  dearer than the middle, slower too: nobody with a sword would take it.
- **Nobody who strikes dies** in any of the 25 row pairs from full health, or from half health with six pieces of food. The estimate of the plan's section 2 (26 to 40 % deaths) is too dark.
- Two rules about dark areas were found that part B has to know before it builds the hall ("Handover").
- Nothing of the game changed: no rule, constant, story, save format or text.

## What was built

How it works: `docs/story-3-details.md`, "A plain hall that measures the rows (A6)".

1. `src/testing/plainHall.ts`: the hall and the gallery as templates made from numbers, with a story round them.
2. `src/testing/hallBody.ts`, `src/testing/hallRun.ts`: a run in one piece through the real session, creatures and physics; `meanLost` in `src/combat/darkRun.ts`.
3. Three players, ten starts, a night that gives a third; `src/testing/hallPair.ts`: two in a real room.
4. `src/testing/hallTables.ts`, `scripts/hallRun.ts`.
5. `src/testing/plainHall.test.ts`, `src/testing/hallRun.slow.test.ts`, this report.

## Acceptance criteria

| AC    | Result | Where                                                                                                                                                                                                                                                                                            |
| ----- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AC6.0 | met    | `npm run check`, `npm run build` without warnings; `src/story/story3/pin.test.ts` untouched; no constant of the game new                                                                                                                                                                         |
| AC6.1 | met    | `src/testing/hallRun.slow.test.ts`: the hall's player in the dark hall of `scripts/darkRun.ts`: the same means to the hundredth for 4, 7 and 9 steps, unarmed, with stone and with iron. In the plain hall itself: the same unarmed; armed it differs by where the niches lie, see "Single runs" |
| AC6.2 | met    | `scripts/hallRun.ts`: 25 row pairs × 3 players × 10 starts × 40 seeds, the gallery, the third, the pair; 7.5 minutes with four processes in this container                                                                                                                                       |
| AC6.3 | met    | two whole outputs with seed 1346 are the same letter for letter; `src/testing/hallRun.slow.test.ts` for a line of the table, whatever ran before it                                                                                                                                              |
| AC6.4 | met    | "What the numbers say to section 9"                                                                                                                                                                                                                                                              |
| AC6.5 | met    | careful host with hasty guest in a room: both through in 10 of 10 seeds, in the aisle and in the middle, from three starts                                                                                                                                                                       |

## The numbers

Seed 1346, 40 runs a line, iron sword, full health 32. "Lost" is by bites. All 25 pairs with every start, and health, food, heartwood, torches and seconds of each: the script. **Costs of the two halves add up:** a mixed pair costs one half of each row, within 1 health.

### The same row in both halves, from full health with 6 pieces of food

| Row                 | Player  | Deaths | Lost, half 1 | half 2 | door | Eaten | End: health / food | Torches | Seconds |
| ------------------- | ------- | -----: | -----------: | -----: | ---: | ----: | -----------------: | ------: | ------: |
| aisle 4 × 4         | careful |    0.0 |          7.8 |    6.0 |  3.0 |   2.0 |         27.2 / 4.0 |     6.0 |      55 |
|                     | hasty   |    0.0 |          7.8 |    6.0 |  3.0 |   0.0 |         15.2 / 6.0 |     6.0 |      36 |
|                     | runs    |    0.0 |         10.2 |   10.2 |  9.0 |   3.2 |         21.8 / 2.8 |     6.0 |      56 |
| middle 2 × 9        | careful |    0.0 |          9.1 |   12.0 |  0.0 |   3.4 |         31.5 / 2.6 |     2.0 |      41 |
|                     | hasty   |    0.0 |          9.1 |   12.0 |  0.0 |   0.6 |         14.5 / 5.4 |     2.0 |      29 |
|                     | runs    |    0.0 |         17.8 |   18.0 |  9.0 |   5.9 |         22.8 / 0.1 |     2.0 |      44 |
| aisle 3 × 6         | careful |    0.0 |         11.0 |   12.0 |  3.0 |   3.7 |         28.0 / 2.3 |     4.0 |      49 |
|                     | hasty   |    0.0 |         11.8 |   11.7 |  3.0 |   1.1 |         12.1 / 4.9 |     4.0 |      33 |
|                     | runs    |    0.0 |         14.4 |   18.0 |  9.0 |   5.0 |         20.6 / 1.0 |     4.0 |      51 |
| middle 2 × 7        | careful |    0.0 |          7.8 |    8.4 |  0.0 |   2.6 |         31.4 / 3.4 |     2.0 |      39 |
|                     | hasty   |    0.0 |          8.0 |    9.2 |  0.0 |   0.2 |         15.8 / 5.8 |     2.0 |      27 |
|                     | runs    |    0.0 |         12.0 |   12.0 |  9.0 |   4.0 |         23.0 / 2.0 |     2.0 |      40 |
| middle 2 × 9 + moss | careful |    0.0 |          9.1 |   12.0 |  0.0 |   3.2 |         31.5 / 4.3 |     2.0 |      43 |
|                     | hasty   |    0.0 |          9.1 |   12.0 |  0.0 |   0.6 |         14.5 / 5.8 |     2.0 |      31 |
|                     | runs    |    0.0 |         17.8 |   18.0 |  9.0 |   4.0 |         22.8 / 4.0 |     2.0 |      44 |

### Deaths until through, by the start

"5.0 (0 %)": gave up after five deaths; the share in brackets got through.

| Row                 |  Player | 32 health, 6 food | 32 health, 3 food | 32 health, 0 food | 16 health, 6 food | 16 health, 0 food |
| ------------------- | ------: | ----------------: | ----------------: | ----------------: | ----------------: | ----------------: |
| aisle 4 × 4         | careful |               0.0 |               0.0 |               0.0 |               0.0 |               0.6 |
|                     |   hasty |               0.0 |               0.0 |               0.0 |               0.0 |               0.6 |
|                     |    runs |               0.0 |               0.0 |        2.5 (57 %) |               0.0 |        3.8 (38 %) |
| middle 2 × 9        | careful |               0.0 |               0.0 |               0.0 |               0.0 |               1.0 |
|                     |   hasty |               0.0 |               0.0 |               0.0 |               0.0 |               1.0 |
|                     |    runs |               0.0 |               0.0 |         5.0 (0 %) |               0.0 |         5.0 (0 %) |
| aisle 3 × 6         | careful |               0.0 |               0.0 |               0.0 |               0.0 |               1.0 |
|                     |   hasty |               0.0 |               0.0 |               0.0 |               0.0 |               1.0 |
|                     |    runs |               0.0 |               0.0 |         5.0 (0 %) |               0.0 |         5.0 (0 %) |
| middle 2 × 7        | careful |               0.0 |               0.0 |               0.0 |               0.0 |               0.6 |
|                     |   hasty |               0.0 |               0.0 |               0.0 |               0.0 |               0.7 |
|                     |    runs |               0.0 |               0.0 |               1.4 |               0.0 |        3.0 (78 %) |
| middle 2 × 9 + moss | careful |               0.0 |               0.0 |               0.0 |               0.0 |               0.0 |
|                     |   hasty |               0.0 |               0.0 |               0.0 |               0.0 |               0.0 |
|                     |    runs |               0.0 |               0.0 |               0.0 |               0.0 |         5.0 (0 %) |

Heartwood in the fire room (two pieces) brings the careful player to 0 deaths from every start. The hasty one burns it only after a death, and the side stair starts them in the rest room then: it still dies up to once from half health without food.

### A night that gives a third instead of half

After a death (16 health) a night at the fire brings 32 today, 26 with a third. Deaths until through from 26, same row in both halves:

| Row                 |  Player | half, 6 food | third, 6 food | half, 3 food | third, 3 food | half, 0 food | third, 0 food |
| ------------------- | ------: | -----------: | ------------: | -----------: | ------------: | -----------: | ------------: |
| aisle 4 × 4         | careful |          0.0 |           0.0 |          0.0 |           0.0 |          0.0 |           0.0 |
|                     |   hasty |          0.0 |           0.0 |          0.0 |           0.0 |          0.0 |           0.0 |
|                     |    runs |          0.0 |           0.0 |          0.0 |           0.0 |   2.5 (57 %) |    3.2 (40 %) |
| middle 2 × 9        | careful |          0.0 |           0.0 |          0.0 |           0.0 |          0.0 |           0.0 |
|                     |   hasty |          0.0 |           0.0 |          0.0 |           0.0 |          0.0 |           0.0 |
|                     |    runs |          0.0 |           0.0 |          0.0 |     4.6 (8 %) |    5.0 (0 %) |     5.0 (0 %) |
| aisle 3 × 6         | careful |          0.0 |           0.0 |          0.0 |           0.0 |          0.0 |           0.6 |
|                     |   hasty |          0.0 |           0.0 |          0.0 |           0.0 |          0.0 |           0.7 |
|                     |    runs |          0.0 |           0.0 |          0.0 |           0.0 |    5.0 (0 %) |     5.0 (0 %) |
| middle 2 × 7        | careful |          0.0 |           0.0 |          0.0 |           0.0 |          0.0 |           0.0 |
|                     |   hasty |          0.0 |           0.0 |          0.0 |           0.0 |          0.0 |           0.0 |
|                     |    runs |          0.0 |           0.0 |          0.0 |           0.0 |          1.4 |           1.4 |
| middle 2 × 9 + moss | careful |          0.0 |           0.0 |          0.0 |           0.0 |          0.0 |           0.0 |
|                     |   hasty |          0.0 |           0.0 |          0.0 |           0.0 |          0.0 |           0.0 |
|                     |    runs |          0.0 |           0.0 |          0.0 |           0.0 |          0.0 |           0.0 |

### Single runs

Mean health lost on one run, first time (the cup still dark), 40 runs. "By the niche": the five halls whose niches lie 0, 1, −1, 2 and −2 cells from the middle of the run.

| Dark steps | Weapon | darkRun | Same place |  Hall, by the niche | Hall, mean |
| ---------- | -----: | ------: | ---------: | ------------------: | ---------: |
| 4          |   none |    3.00 |       3.00 | 3.0 3.0 3.0 3.0 3.0 |       3.00 |
| 4          |  stone |    3.00 |       3.00 | 3.0 3.0 3.0 3.0 3.0 |       3.00 |
| 4          |   iron |    1.57 |       1.57 | 3.0 3.0 3.0 3.0 3.0 |       3.00 |
| 6          |   none |       – |          – | 6.0 6.0 6.0 6.0 6.0 |       6.00 |
| 6          |  stone |       – |          – | 6.0 6.0 6.0 6.0 6.0 |       6.00 |
| 6          |   iron |       – |          – | 6.0 6.0 6.0 6.0 6.0 |       6.00 |
| 7          |   none |    6.00 |       6.00 | 6.0 6.0 6.0 6.0 6.0 |       6.00 |
| 7          |  stone |    6.00 |       6.00 | 6.0 6.0 6.0 6.0 6.0 |       6.00 |
| 7          |   iron |    4.35 |       4.35 | 3.0 6.0 6.0 6.0 6.0 |       5.40 |
| 9          |   none |    9.00 |       9.00 | 9.0 9.0 9.0 9.0 9.0 |       9.00 |
| 9          |  stone |    7.50 |       7.50 | 6.0 9.0 6.0 9.0 9.0 |       7.80 |
| 9          |   iron |    5.92 |       5.92 | 3.0 9.0 3.0 9.0 9.0 |       6.60 |

Unarmed, every run costs the same. **With a sword the cost hangs on a cell:** who waits where decides whether iron strikes the first biter down in time. The tables above therefore mix five halls.

### The gallery: three runs of 9, in with stone, a minute in the ore hall, out with iron

Full health 28. The way out has all cups lit.

| Player  |             Start | Deaths on the way in | Got in | Died on the way out | Lost in |  out | Inside: health / food | End: health / food | Eaten |
| ------- | ----------------: | -------------------: | -----: | ------------------: | ------: | ---: | --------------------: | -----------------: | ----: |
| careful | 28 health, 6 food |                  0.0 |  100 % |                 0 % |    19.2 | 11.7 |            27.6 / 2.9 |         27.3 / 1.0 |   5.0 |
| careful | 28 health, 3 food |                  0.0 |  100 % |                 0 % |    19.2 | 11.7 |            26.8 / 0.0 |         15.1 / 0.0 |   3.0 |
| careful | 28 health, 0 food |                  0.0 |  100 % |                93 % |    19.2 | 10.6 |             8.8 / 0.0 |          1.0 / 0.0 |   0.0 |
| careful | 23 health, 6 food |                  0.0 |  100 % |                 0 % |    19.0 | 11.6 |            23.7 / 2.7 |         23.8 / 0.8 |   5.2 |
| careful | 23 health, 3 food |                  0.0 |  100 % |                 0 % |    19.0 | 11.6 |            22.0 / 0.0 |         10.5 / 0.0 |   3.0 |
| careful | 23 health, 0 food |                  0.1 |  100 % |               100 % |    20.6 |  5.3 |             4.3 / 0.0 |              – / – |   0.0 |
| careful | 14 health, 6 food |                  0.0 |  100 % |                 0 % |    19.5 | 11.8 |            25.3 / 0.9 |         18.6 / 0.0 |   6.0 |
| careful | 14 health, 0 food |                  2.2 |   90 % |               100 % |    44.6 |  3.8 |             2.8 / 0.0 |              – / – |   0.0 |
| hasty   | 28 health, 6 food |                  0.0 |  100 % |                 0 % |    19.4 | 11.8 |            15.2 / 4.9 |         15.2 / 2.9 |   3.1 |
| hasty   | 28 health, 3 food |                  0.0 |  100 % |                 0 % |    19.4 | 11.8 |            15.2 / 1.9 |         14.6 / 0.0 |   3.0 |
| hasty   | 28 health, 0 food |                  0.0 |  100 % |                98 % |    19.4 | 10.5 |             8.6 / 0.0 |          1.0 / 0.0 |   0.0 |
| hasty   | 23 health, 6 food |                  0.0 |  100 % |                 0 % |    19.4 | 11.8 |            16.2 / 3.9 |         16.2 / 1.9 |   4.1 |
| hasty   | 23 health, 3 food |                  0.0 |  100 % |                 0 % |    19.4 | 11.8 |            16.2 / 0.9 |          9.7 / 0.0 |   3.0 |
| hasty   | 23 health, 0 food |                  0.1 |  100 % |               100 % |    20.0 |  5.5 |             4.5 / 0.0 |              – / – |   0.0 |
| hasty   | 14 health, 6 food |                  0.0 |  100 % |                 0 % |    19.4 | 11.8 |            14.9 / 2.6 |         15.0 / 0.7 |   5.3 |
| hasty   | 14 health, 0 food |                  1.1 |  100 % |                93 % |    25.6 |  6.9 |             6.1 / 0.0 |          2.0 / 0.0 |   0.0 |
| runs    | 28 health, 6 food |                  0.0 |  100 % |                 0 % |    27.0 | 27.0 |            25.0 / 2.0 |         10.0 / 0.0 |   6.0 |
| runs    | 28 health, 3 food |                  0.0 |  100 % |               100 % |    27.0 | 21.0 |            19.0 / 0.0 |              – / – |   3.0 |
| runs    | 28 health, 0 food |                  0.0 |  100 % |               100 % |    27.0 |  3.0 |             1.0 / 0.0 |              – / – |   0.0 |
| runs    | 23 health, 6 food |                  0.0 |  100 % |                 0 % |    27.0 | 27.0 |            26.0 / 1.0 |          5.0 / 0.0 |   6.0 |
| runs    | 23 health, 3 food |                  0.0 |  100 % |               100 % |    27.0 | 15.0 |            14.0 / 0.0 |              – / – |   3.0 |
| runs    | 23 health, 0 food |                  5.0 |    0 % |                 0 % |    85.6 |    – |                 – / – |              – / – |   0.0 |
| runs    | 14 health, 6 food |                  0.0 |  100 % |               100 % |    27.0 | 24.0 |            23.0 / 0.0 |              – / – |   6.0 |
| runs    | 14 health, 0 food |                  5.0 |    0 % |                 0 % |    77.3 |    – |                 – / – |              – / – |   0.0 |

### A pair

| Row in both halves |             Start | Runs | Both through | One | Lost: careful | hasty |   s |
| ------------------ | ----------------: | ---: | -----------: | --: | ------------: | ----: | --: |
| aisle 4 × 4        | 32 health, 6 food |   10 |        100 % | 0 % |           5.1 |   6.3 |  53 |
| aisle 4 × 4        | 32 health, 0 food |   10 |        100 % | 0 % |           5.1 |   6.3 |  52 |
| aisle 4 × 4        | 16 health, 6 food |   10 |        100 % | 0 % |           4.2 |   6.3 |  55 |
| middle 2 × 9       | 32 health, 6 food |   10 |        100 % | 0 % |           6.9 |  11.4 |  38 |
| middle 2 × 9       | 32 health, 0 food |   10 |        100 % | 0 % |           7.2 |  11.1 |  37 |
| middle 2 × 9       | 16 health, 6 food |   10 |        100 % | 0 % |           6.6 |  12.9 |  41 |

## What the numbers say to section 9

### R14, the rows

- **They answer:** which row is cheaper, for whom, and whether anybody dies. For who strikes the whole hall costs 16.8 health in the aisle of the storybook, 21.1 in its middle, 26.0 in an aisle with two cups, 16.2 in a middle with nearer cups. For who only runs: 29.4, 44.8, 41.4, 33.0. The middle is always quicker (41 against 55 seconds) and leaves 2 torches behind, not 6.
- **Two cups in the aisle (the plan's recommendation):** dearer than the middle for all who fight, slower and more torches. It wins only for who never strikes, by 3 health.
- **a) Nearer cups in the middle (2 × 7):** as cheap as the aisle for who fights, and quicker: then the aisle has no reason.
- **b) Moss at the middle's cup:** the same bites, but the player leaves with more food than otherwise (4.3 pieces against 2.6). The chest makes the middle the better way for everybody.
- **c) The storybook's rows:** the aisle is cheaper, the middle quicker, both by a little for who fights and by a lot (15 health) for who runs. No row is better in everything.
- **They cannot answer:** whether a player sees this choice, whether the dark is fun or a nuisance, what a wrong turn costs. The bot knows the way and never hesitates.

**The one recommendation: c), leave the rows as in the storybook, and put the niches on the side away from the lamps.** If the owner's playtest finds the hall too easy, the dial is the number of dark steps of the middle in the second half, not the aisle.

### R15, who digs past the gallery

- **They answer:** what the iron sword is worth on 9 dark steps: 6.6 health a run against 7.8 with stone and 9 without, on the first way. In the gallery the way out with iron and burning cups costs 11.7 against 19.2 on the way in. Who goes in without food comes back only by luck: 93 to 100 % die on the way out.
- **They cannot answer:** what a dark ore hall costs who comes from above; it was not built here (its size and ways are B's). Nothing speaks against the plan's recommendation (digging stays free, the ore hall is dark ground).

### R16, the court with stone

Not a matter of rows; nothing was measured. The plan's numbers (section 2, duels) stand, and its recommendation with them.

### Heartwood

- **They answer:** in a hall at the storybook's rows a careful player eats 2.0 to 3.4 of six pieces and has 2.6 to 4 left at the door. Heartwood is burned at half health (one piece) or without food; it never decides whether somebody with food gets through. A night that gives a third changes nothing for who strikes and has food: one piece more is eaten.
  Without food it makes the aisle with two cups deadly (0.6 deaths) and leaves the storybook's rows passable for who strikes. Four pieces instead of six would be enough from full health and too few from half (4.6 to 5.6 eaten).
- **They cannot answer:** what is left when a player arrives, after the gallery, the court and the way home.
- So: **change nothing alone**, as the plan says; the hall does not need it.

## Decisions and deviations

- **The rows lie as an aisle and a middle of the same hall** (58 × 5 × 63 blocks, both halves); the row not taken is there and dark.
- **The rest room's side stair is 45 blocks of time**, not a place; a lever is one second. The way home by the fire road is not played.
- **By night,** so that no daylight reaches the door: nobody needs the slide in the shaft.
- **Five halls instead of one** (`NICHE_SHIFTS`), because in one hall alone a run of 9 with iron costs always 3 or always 9.
- **The niches lie away from the lamps** where there is room. On the lamp's side a run of 4 steps with both lamps lit costs nothing.
- **A death goes by today's rules:** the food is lost, half of full health at the bowl (or what one had a minute before). In the second half one goes up the stair again; the half before stays done.
- **"Takes its last torch out" stands in the plan's run; the one flame puts the others out,** so only the last cup is emptied.
- **A pair:** the host takes the torch out; who dies stays at the fire. Nobody died, so this path was only read, not seen.
- **`rooms: false` on the measuring story:** `checkStory` rightly refuses a door that reads light in an area with `when` in a story with rooms (see "Handover"). The pair stays together, so the host sees the light itself.
- **The story step runs at the creatures' 20 ticks a second,** not at 60: a door opens at most 50 ms later, and the tables fit into the ten minutes.
- **A player who fights strikes only what is in reach while running;** nobody turns to fight. That is what a sprint through the dark allows.
- **No lab scenario, no browser test:** no new game element.

## Constants

None in `src/game/config.ts`. Assumptions about people (`HALL_HABITS`, `src/testing/hallBody.ts`): waits of 1 to 3 seconds on an island (hasty 0 to 0.3), a piece eaten when its whole worth is missing (hasty at 12 health or less), 0.25 seconds from sword to torch.

## Review

Pending.

## The tests of this session

Pending.

## The nightly at the start

The issue "Nightly status" named an older commit, red only in `e2e/padSoak.spec.ts`, Part B, which A5 put into quarantine with its cause. The nightly was dispatched on `main` (`a2a2321`, run 51976750223): green.

## Known issues

- The numbers are those of a bot that knows the way: a lower bound for time and wrong turns.
- With a sword the hall as it will be built may cost up to 3 health a run more or less than the table, by the place of its niches. `scripts/hallRun.ts` can be pointed at it once it stands (a `HallSite` with its tracks).

## For the Pi side

Nothing to do.

## Handover

- **For B5 (the hall):** 1. **Each row needs a dark area of its own.** With one area for a half the dark hangs together, the whole pack waits in one row, and the other costs nothing. 2. **At most 16 hostile creatures are awake** (`HOSTILE_CAP`), packs wake within 48 blocks: four packs of six leave a row empty without a word. Here the half behind sleeps
  (`when` on a flag of the rest room). 3. **But the Dusk Door's `lightAt` needs a dark area without `when`** round its cells in a story with rooms. So either packs of four in all four areas, or the last area without `when` and the others with. 4. Niches from 5 deep, away from the lamps.
- **To measure another row:** a line in `ROWS` and one in `BESIDE`; `--only hall` for the rows alone.
- **Actions, flags, blocks, items, save format:** none new; the next free ids are still 37 and 42.
- **The second planning session** starts from this report and the owner's playtest. Part B is a draft and was not begun.
