# Story 3, second half, A6 report: a plain hall that measures the rows

Plan: `docs/story-3-half-2-plan.md`, section "A6". Branch `claude/story-3-half-2-a6`. Package 6 of 6 of the chain, the last one.

## In short

- `npx vite-node scripts/hallRun.ts` plays a bare hall with the Dusk Door in one piece and prints what each pair of rows costs a careful, a hasty and a never striking player, from ten starts: about 33,000 runs in 7.4 minutes.
- **Recommendation for R14: the plan's own, two cups in the aisle** (three runs of 6) against the storybook's middle (two runs of 9). Played in one piece, both rows then cost about the same: 22.6 and 20.8 health for the careful player, 3.5 and 3.4 of six pieces of food. With the storybook's aisle (four runs of 4) the aisle is cheaper
  for everybody: 14.6 against 20.8.
- **Nobody who strikes and has food dies** in any of the 25 row pairs. Without food some die, from full health 0 to 1.1 times: the plan's estimate (section 2) was about right for its order of rows.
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

| AC    | Result         | Where                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC6.0 | met            | `npm run check`, `npm run build` without warnings; `src/story/story3/pin.test.ts` untouched; no constant of the game new                                                                                                                                                                                                                                                                                                                                                                  |
| AC6.1 | met, one limit | `src/testing/hallRun.slow.test.ts`: the hall's player in the dark hall of `scripts/darkRun.ts`: the same means to the hundredth for 4, 7 and 9 steps, unarmed, with stone and with iron. In the plain hall the first way unarmed: the same. **Armed the plain hall is not within 0.5 of the old one everywhere** (iron, 7 steps 5.4 against 4.4, 9 steps 6.6 against 5.9, 4 steps 3.0 against 1.6): the first way has two dark steps more and the niches lie elsewhere; see "Single runs" |
| AC6.2 | met            | `scripts/hallRun.ts`: 25 row pairs × 3 players × 10 starts × 40 seeds, the gallery, the third, the pair; 7.4 minutes with four processes in this container                                                                                                                                                                                                                                                                                                                                |
| AC6.3 | met            | two whole outputs with seed 1346 are the same letter for letter; `src/testing/hallRun.slow.test.ts` for a line of the table whatever ran before it, and for gallery, single runs and pair in any order                                                                                                                                                                                                                                                                                    |
| AC6.4 | met            | "What the numbers say to section 9"                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| AC6.5 | met            | careful host with hasty guest in a room: both through in 10 of 10 seeds, in the aisle and in the middle, from three starts                                                                                                                                                                                                                                                                                                                                                                |

## The numbers

Seed 1346, 40 runs a line, iron sword, full health 32. "Lost" is by bites. All 25 pairs with every start, and health, food, heartwood, torches and seconds of each: the script. **Costs of the two halves add up:** a mixed pair costs one half of each row, within 1 health. **A line is 40 runs in five halls** (eight in each), which differ in the place of the niches and in how each player strays from the middle line; in the middle row most runs of one hall are alike. So a difference of less than about 1 health or 0.3 deaths says nothing.

### The same row in both halves, from full health with 6 pieces of food

| Row                 |  Player | Deaths | Lost, half 1 | half 2 | door | Eaten | End: health / food | Torches | Seconds |
| ------------------- | ------: | -----: | -----------: | -----: | ---: | ----: | -----------------: | ------: | ------: |
| aisle 4 × 4         | careful |    0.0 |          8.0 |    6.6 |  7.7 |   2.2 |         23.1 / 3.8 |     6.0 |      55 |
|                     |   hasty |    0.0 |          9.6 |    7.0 |  7.7 |   0.3 |          9.3 / 5.7 |     6.0 |      36 |
|                     |    runs |    0.0 |         10.9 |   10.9 |  9.0 |   3.4 |         21.5 / 2.6 |     6.0 |      57 |
| middle 2 × 9        | careful |    0.0 |          9.1 |   11.7 |  8.3 |   3.4 |         23.1 / 2.6 |     2.0 |      41 |
|                     |   hasty |    0.0 |          9.1 |   12.1 |  8.8 |   0.6 |          5.5 / 5.4 |     2.0 |      29 |
|                     |    runs |    0.0 |         17.6 |   18.1 |  9.0 |   5.8 |         22.4 / 0.1 |     2.0 |      44 |
| aisle 3 × 6         | careful |    0.0 |         10.8 |   11.8 |  8.2 |   3.5 |         22.3 / 2.5 |     4.0 |      50 |
|                     |   hasty |    0.0 |         11.0 |   11.2 |  8.1 |   1.0 |          7.8 / 5.0 |     4.0 |      33 |
|                     |    runs |    0.0 |         14.7 |   17.9 |  9.0 |   5.1 |         21.0 / 0.9 |     4.0 |      52 |
| middle 2 × 7        | careful |    0.0 |          8.0 |    9.1 |  8.6 |   2.6 |         21.9 / 3.4 |     2.0 |      39 |
|                     |   hasty |    0.0 |          8.5 |    9.4 |  8.7 |   0.2 |          6.9 / 5.8 |     2.0 |      27 |
|                     |    runs |    0.0 |         12.7 |   13.7 |  9.0 |   4.1 |         21.4 / 1.9 |     2.0 |      41 |
| middle 2 × 9 + moss | careful |    0.0 |          9.1 |   11.8 |  8.4 |   3.2 |         23.0 / 4.4 |     2.0 |      43 |
|                     |   hasty |    0.0 |          9.1 |   12.1 |  8.8 |   0.6 |          5.7 / 5.9 |     2.0 |      31 |
|                     |    runs |    0.0 |         17.6 |   18.2 |  9.0 |   4.0 |         22.5 / 4.0 |     2.0 |      44 |

### Deaths until through, by the start

"5.0 (0 %)": gave up after five deaths; the share in brackets got through.

| Row                 |  Player | 32 health, 6 food | 32 health, 3 food | 32 health, 0 food | 16 health, 6 food | 16 health, 0 food |
| ------------------- | ------: | ----------------: | ----------------: | ----------------: | ----------------: | ----------------: |
| aisle 4 × 4         | careful |               0.0 |               0.0 |               0.0 |               0.0 |               1.2 |
|                     |   hasty |               0.0 |               0.0 |               0.0 |               0.0 |               1.2 |
|                     |    runs |               0.0 |               0.0 |        2.2 (62 %) |               0.0 |        3.5 (52 %) |
| middle 2 × 9        | careful |               0.0 |               0.0 |               0.4 |               0.0 |        2.5 (95 %) |
|                     |   hasty |               0.0 |               0.0 |        1.1 (90 %) |               0.0 |        3.4 (57 %) |
|                     |    runs |               0.0 |               0.0 |         5.0 (0 %) |               0.0 |         5.0 (0 %) |
| aisle 3 × 6         | careful |               0.0 |               0.0 |               0.5 |               0.0 |               1.8 |
|                     |   hasty |               0.0 |               0.0 |               0.5 |               0.0 |        2.3 (92 %) |
|                     |    runs |               0.0 |               0.0 |         4.8 (8 %) |               0.0 |         4.9 (5 %) |
| middle 2 × 7        | careful |               0.0 |               0.0 |               0.0 |               0.0 |               1.2 |
|                     |   hasty |               0.0 |               0.0 |        0.1 (98 %) |               0.0 |        2.5 (78 %) |
|                     |    runs |               0.0 |               0.0 |         4.8 (5 %) |               0.0 |         5.0 (0 %) |
| middle 2 × 9 + moss | careful |               0.0 |               0.0 |               0.0 |               0.0 |               0.0 |
|                     |   hasty |               0.0 |               0.0 |               0.0 |               0.0 |               0.0 |
|                     |    runs |               0.0 |               0.0 |               0.0 |               0.0 |         4.9 (2 %) |

Heartwood in the fire room (two pieces) brings the careful player to 0 deaths from every start. The hasty one burns it only after a death, so it still dies about once from half health without food.

### A night that gives a third instead of half

After a death (16 health) a night at the fire brings 32 today, 26 with a third. Deaths until through from 26, same row in both halves:

| Row                 |  Player | half, 6 food | third, 6 food | half, 3 food | third, 3 food | half, 0 food | third, 0 food |
| ------------------- | ------: | -----------: | ------------: | -----------: | ------------: | -----------: | ------------: |
| aisle 4 × 4         | careful |          0.0 |           0.0 |          0.0 |           0.0 |          0.0 |           0.3 |
|                     |   hasty |          0.0 |           0.0 |          0.0 |           0.0 |          0.0 |    0.7 (98 %) |
|                     |    runs |          0.0 |           0.0 |          0.0 |           0.0 |   2.2 (62 %) |    3.1 (50 %) |
| middle 2 × 9        | careful |          0.0 |           0.0 |          0.0 |           0.0 |          0.4 |           1.5 |
|                     |   hasty |          0.0 |           0.0 |          0.0 |           0.0 |   1.1 (90 %) |    3.1 (68 %) |
|                     |    runs |          0.0 |           0.0 |          0.0 |    4.2 (15 %) |    5.0 (0 %) |     5.0 (0 %) |
| aisle 3 × 6         | careful |          0.0 |           0.0 |          0.0 |           0.0 |          0.5 |           1.0 |
|                     |   hasty |          0.0 |           0.0 |          0.0 |           0.0 |          0.5 |    1.6 (98 %) |
|                     |    runs |          0.0 |           0.0 |          0.0 |    0.9 (82 %) |    4.8 (8 %) |     4.9 (2 %) |
| middle 2 × 7        | careful |          0.0 |           0.0 |          0.0 |           0.0 |          0.0 |    1.1 (98 %) |
|                     |   hasty |          0.0 |           0.0 |          0.0 |           0.0 |   0.1 (98 %) |    1.9 (75 %) |
|                     |    runs |          0.0 |           0.0 |          0.0 |           0.0 |    4.8 (5 %) |     5.0 (0 %) |
| middle 2 × 9 + moss | careful |          0.0 |           0.0 |          0.0 |           0.0 |          0.0 |           0.0 |
|                     |   hasty |          0.0 |           0.0 |          0.0 |           0.0 |          0.0 |           0.0 |
|                     |    runs |          0.0 |           0.0 |          0.0 |           0.0 |          0.0 |           0.0 |

### Single runs

Mean health lost on one run on the middle line, 40 runs. "Lit": both ends burn, there and back, as `scripts/darkRun.ts` measures. "First way": the cup is still dark until one arrives, so two steps more are dark; one number for each of the five halls (niches 0, 1, −1, 2 and −2 cells from the middle of the run).

| Dark steps | Weapon | darkRun | Its hall, this player | Plain hall, lit | First way, by the niche | First way, mean |
| ---------- | -----: | ------: | --------------------: | --------------: | ----------------------: | --------------: |
| 4          |   none |    3.00 |                  3.00 |            1.20 |     3.0 3.0 3.0 3.0 3.0 |            3.00 |
| 4          |  stone |    3.00 |                  3.00 |            1.20 |     3.0 3.0 3.0 3.0 3.0 |            3.00 |
| 4          |   iron |    1.57 |                  1.57 |            0.60 |     3.0 3.0 3.0 3.0 3.0 |            3.00 |
| 6          |   none |       – |                     – |            4.35 |     6.0 6.0 6.0 6.0 6.0 |            6.00 |
| 6          |  stone |       – |                     – |            4.35 |     6.0 6.0 6.0 6.0 6.0 |            6.00 |
| 6          |   iron |       – |                     – |            3.38 |     6.0 6.0 6.0 6.0 6.0 |            6.00 |
| 7          |   none |    6.00 |                  6.00 |            6.00 |     6.0 6.0 6.0 6.0 6.0 |            6.00 |
| 7          |  stone |    6.00 |                  6.00 |            6.00 |     6.0 6.0 6.0 6.0 6.0 |            6.00 |
| 7          |   iron |    4.35 |                  4.35 |            4.20 |     3.0 6.0 6.0 6.0 6.0 |            5.40 |
| 9          |   none |    9.00 |                  9.00 |            9.00 |     9.0 9.0 9.0 9.0 9.0 |            9.00 |
| 9          |  stone |    7.50 |                  7.50 |            7.35 |     6.0 9.0 6.0 9.0 9.0 |            7.80 |
| 9          |   iron |    5.92 |                  5.92 |            5.03 |     3.0 9.0 3.0 9.0 9.0 |            6.60 |

**The first way unarmed costs what the old simulator says; with a sword the cost hangs on a cell:** who waits where decides whether iron strikes the first biter down in time. A run of 4 or 6 steps with both ends lit is even free in some halls: the niche's mouth lies in the light.

### The gallery: three runs of 9, in with stone, a minute in the ore hall, out with iron

Full health 28. The way out has all cups lit.

| Player  |             Start | Deaths on the way in | Got in | Died on the way out | Lost in |  out | Inside: health / food | End: health / food | Eaten |
| ------- | ----------------: | -------------------: | -----: | ------------------: | ------: | ---: | --------------------: | -----------------: | ----: |
| careful | 28 health, 6 food |                  0.0 |  100 % |                 0 % |    19.4 | 11.5 |            27.0 / 2.9 |         26.9 / 1.0 |   5.0 |
| careful | 28 health, 3 food |                  0.0 |  100 % |                 0 % |    19.4 | 11.4 |            26.4 / 0.0 |         15.2 / 0.0 |   3.0 |
| careful | 28 health, 0 food |                  0.0 |  100 % |                90 % |    19.4 | 10.3 |             8.6 / 0.0 |          1.0 / 0.0 |   0.0 |
| careful | 23 health, 6 food |                  0.0 |  100 % |                 0 % |    19.6 | 11.5 |            23.8 / 2.6 |         24.1 / 0.7 |   5.3 |
| careful | 23 health, 3 food |                  0.0 |  100 % |                 0 % |    19.6 | 11.5 |            21.4 / 0.0 |          9.9 / 0.0 |   3.0 |
| careful | 23 health, 0 food |                  0.1 |  100 % |               100 % |    20.8 |  5.1 |             4.1 / 0.0 |              – / – |   0.0 |
| careful | 14 health, 6 food |                  0.0 |  100 % |                 0 % |    19.5 | 11.6 |            24.5 / 1.0 |         18.9 / 0.0 |   6.0 |
| careful | 14 health, 0 food |                  2.1 |   90 % |               100 % |    43.4 |  3.7 |             2.7 / 0.0 |              – / – |   0.0 |
| hasty   | 28 health, 6 food |                  0.0 |  100 % |                 0 % |    19.4 | 11.6 |            15.0 / 4.9 |         14.7 / 3.0 |   3.0 |
| hasty   | 28 health, 3 food |                  0.0 |  100 % |                 0 % |    19.4 | 11.6 |            15.0 / 1.9 |         14.3 / 0.1 |   2.9 |
| hasty   | 28 health, 0 food |                  0.0 |  100 % |                90 % |    19.4 | 10.3 |             8.6 / 0.0 |          1.0 / 0.0 |   0.0 |
| hasty   | 23 health, 6 food |                  0.0 |  100 % |                 0 % |    19.6 | 11.5 |            16.0 / 3.9 |         15.8 / 2.0 |   4.0 |
| hasty   | 23 health, 3 food |                  0.0 |  100 % |                 0 % |    19.6 | 11.5 |            16.0 / 0.9 |          9.9 / 0.0 |   3.0 |
| hasty   | 23 health, 0 food |                  0.1 |  100 % |               100 % |    20.1 |  5.4 |             4.4 / 0.0 |              – / – |   0.0 |
| hasty   | 14 health, 6 food |                  0.0 |  100 % |                 0 % |    19.8 | 11.5 |            15.1 / 2.5 |         15.3 / 0.6 |   5.4 |
| hasty   | 14 health, 0 food |                  1.1 |  100 % |                95 % |    25.4 |  6.3 |             5.5 / 0.0 |          2.0 / 0.0 |   0.0 |
| runs    | 28 health, 6 food |                  0.0 |  100 % |                 0 % |    26.6 | 25.6 |            25.5 / 2.0 |         11.8 / 0.0 |   6.0 |
| runs    | 28 health, 3 food |                  0.0 |  100 % |                98 % |    26.6 | 21.2 |            19.4 / 0.0 |          4.0 / 0.0 |   3.0 |
| runs    | 28 health, 0 food |                  0.1 |   98 % |               100 % |    28.1 |  3.5 |             1.5 / 0.0 |              – / – |   0.0 |
| runs    | 23 health, 6 food |                  0.0 |  100 % |                 0 % |    26.6 | 25.6 |            25.5 / 1.1 |          6.8 / 0.0 |   6.0 |
| runs    | 23 health, 3 food |                  0.0 |  100 % |               100 % |    26.6 | 15.4 |            14.4 / 0.0 |              – / – |   3.0 |
| runs    | 23 health, 0 food |                  4.9 |    3 % |               100 % |    83.8 |  3.0 |             2.0 / 0.0 |              – / – |   0.0 |
| runs    | 14 health, 6 food |                  0.0 |  100 % |                88 % |    26.7 | 23.8 |            23.3 / 0.0 |          3.2 / 0.0 |   6.0 |
| runs    | 14 health, 0 food |                  5.0 |    0 % |                 0 % |    76.5 |    – |                 – / – |              – / – |   0.0 |

### A pair

| Row in both halves |             Start | Runs | Both through | One | Lost: careful | hasty |   s |
| ------------------ | ----------------: | ---: | -----------: | --: | ------------: | ----: | --: |
| aisle 4 × 4        | 32 health, 6 food |   10 |        100 % | 0 % |           7.8 |   8.7 |  53 |
| aisle 4 × 4        | 32 health, 0 food |   10 |        100 % | 0 % |           8.1 |   8.4 |  52 |
| aisle 4 × 4        | 16 health, 6 food |   10 |        100 % | 0 % |           7.8 |   8.1 |  56 |
| middle 2 × 9       | 32 health, 6 food |   10 |        100 % | 0 % |           8.7 |  12.6 |  39 |
| middle 2 × 9       | 32 health, 0 food |   10 |        100 % | 0 % |           8.7 |  12.6 |  37 |
| middle 2 × 9       | 16 health, 6 food |   10 |        100 % | 0 % |           7.5 |  15.6 |  41 |

## What the numbers say to section 9

### R14, the rows

Health lost in both rows together, without the door (which costs 8 to 9 after every row), from full health with six pieces:

| Row                 | Careful | Hasty | Runs | Dies without food: careful / hasty | Seconds, careful | Torches |
| ------------------- | ------: | ----: | ---: | ---------------------------------: | ---------------: | ------: |
| aisle 4 × 4         |    14.6 |  16.6 | 21.8 |                          0.0 / 0.0 |               55 |     6.0 |
| middle 2 × 9        |    20.8 |  21.1 | 35.7 |                          0.4 / 1.1 |               41 |     2.0 |
| aisle 3 × 6         |    22.6 |  22.2 | 32.6 |                          0.5 / 0.5 |               50 |     4.0 |
| middle 2 × 7        |    17.1 |  17.9 | 26.4 |                          0.0 / 0.1 |               39 |     2.0 |
| middle 2 × 9 + moss |    20.9 |  21.1 | 35.8 |                          0.0 / 0.0 |               43 |     2.0 |

- **They answer:** which row is cheaper, for whom, and whether anybody dies. R14's complaint is right: the storybook's aisle is cheaper than its middle for all three players, by 5 to 14 health, and the middle wins only 14 seconds and four torches.
- **Two cups in the aisle (the plan's recommendation):** the two rows cost the same within 2 health for who strikes and within about 3 for who runs. The aisle takes it in bites of 3 to 6 with two islands to eat on, the middle in 6 to 9; the hasty player without food dies half as often in the aisle; the middle is 9 seconds and two torches quicker.
- **a) Nearer cups in the middle (2 × 7):** the gap shrinks to 2.5 health, and the whole hall gets as cheap as its aisle.
- **b) Moss at the middle's cup:** the same bites, but the player leaves with more food (4.4 pieces against 2.6) and nobody who strikes dies even without any: the chest feeds, it does not tempt.
- **c) Leave it:** the aisle is the way for everybody who counts health.
- **They cannot answer:** whether a player sees this choice, whether the dark is fun or a nuisance, what a wrong turn costs. The bot knows the way and never hesitates.

**The one recommendation: two cups in the aisle (3 × 6) against 2 × 9 in the middle, in both halves, niches on the side away from the lamps.** If the owner's playtest calls the dark in the Undercroft a nuisance: c), as the plan says.

### R15, who digs past the gallery

- **They answer:** what the iron sword is worth on 9 dark steps: 6.6 health a run against 7.8 with stone and 9 without, on the first way. In the gallery the way out with iron and burning cups costs 11.5 against 19.4 on the way in. Who goes in without food comes back only by luck: 90 to 100 % die on the way out.
- **They cannot answer:** what a dark ore hall costs who comes from above; it was not built here (its size and ways are B's). Nothing speaks against the plan's recommendation (digging stays free, the ore hall is dark ground).

### R16, the court with stone

Not a matter of rows; nothing was measured. The plan's numbers (section 2, duels) stand, and its recommendation with them.

### Heartwood

- **They answer:** with the recommended rows a careful player eats 3.5 of six pieces from full health and all six from half. Heartwood never decides whether somebody with food gets through. It counts when the food is gone: two pieces bring the careful player from 0.5 deaths to none. A night that gives a third costs who has food one piece more, and who has none dies about twice
  as often (0.5 to 1.0 in the aisle, 0.4 to 1.5 in the middle). Four pieces instead of six are enough from full health and two too few from half.
- **They cannot answer:** what is left when a player arrives, after the gallery, the court and the way home.
- So: **change nothing alone**, as the plan says; the dearer aisle is the change.

## Decisions and deviations

- **The rows lie as an aisle and a middle of the same hall** (58 × 5 × 63 blocks, both halves); the row not taken is there and dark.
- **The rest room's side stair is 45 blocks of time**, not a place; a lever is one second. The way home by the fire road is not played.
- **By night,** so that no daylight reaches the door: nobody needs the slide in the shaft.
- **Five halls instead of one** (`NICHE_SHIFTS`), because in one hall alone a run of 9 with iron costs always 3 or always 9.
- **The niches lie away from the lamps** where there is room. On the lamp's side a run of 4 steps with both lamps lit costs nothing.
- **The stretch before the door is a dark area of its own** with four Murklings. As part of a row it was free after the middle and dear after the aisle (review, finding 2).
- **Players stray up to 0.7 blocks from the middle line,** drawn for each run (review, finding 3).
- **A death goes by today's rules:** the food is lost, half of full health at the bowl (or what one had a minute before). In the second half one goes up the stair again; the half before stays done.
- **"Takes its last torch out" stands in the plan's run; the one flame puts the others out,** so only the last cup is emptied.
- **A pair:** the host takes the torch out; who dies stays at the fire. Nobody died, so this path was only read, not seen.
- **`rooms: false` on the measuring story:** `checkStory` rightly refuses a door that reads light in an area with `when` in a story with rooms (see "Handover"). The pair stays together, so the host sees the light itself.
- **The story step runs at the creatures' 20 ticks a second,** not at 60: a door opens at most 50 ms later, and the tables fit into the ten minutes.
- **A player who fights strikes only what is in reach while running;** nobody turns to fight. That is what a sprint through the dark allows.
- **No lab scenario, no browser test:** no new game element.

## Constants

None in `src/game/config.ts`. Assumptions about people (`HALL_HABITS`, `src/testing/hallBody.ts`): waits of 1 to 3 seconds on an island (hasty 0 to 0.3), a piece eaten when its whole worth is missing (hasty at 12 health or less), 0.25 seconds from sword to torch, up to 0.7 blocks beside the middle line.

## Review

An independent reviewer (a sub-agent that saw only the plan's section and the diff) found no blocker. The fixes are in the commit "testing: the hall after its review". All numbers of this report were measured after it.

| No. | Severity   | Finding                                                                                                                          | Settled                                                                                                                                                                                                      |
| --- | ---------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | should fix | AC6.1 does not hold in the plain hall with iron, and no test says so.                                                            | Said openly: the criterion's row above, the comment and names of the tests, two new columns in "Single runs". Bringing the hall closer would mean one hall with one place of niches, whose numbers are luck. |
| 2   | should fix | The stretch before the door belonged to the middle row's pack, so the door was free after the middle and cost 3 after the aisle. | An area of its own. This changed the recommendation: before, two cups in the aisle seemed clearly dearer than the middle.                                                                                    |
| 3   | should fix | The 40 seeds were close to five samples.                                                                                         | Players stray from the middle line; the aisle's runs differ now within a hall, the middle's less. The report says how to read small differences.                                                             |
| 4   | note       | AC6.3 was tested for the hall alone.                                                                                             | A test repeats gallery, single runs and pair in another order.                                                                                                                                               |
| 5   | note       | The order of the single runs' table hung on `--jobs`.                                                                            | Sorted by weapon too; the same test.                                                                                                                                                                         |
| 6   | note       | "Bites in safe light: 0" was printed when none were counted.                                                                     | Only with hall lines, and it says "in the hall".                                                                                                                                                             |
| 7   | note       | The slow test plays 2 seeds a row for the pair.                                                                                  | Wanted by the plan ("few runs"); the script plays 10.                                                                                                                                                        |

## The tests of this session

`npm run check`, `npm run build` (no warnings) and `npm run affected` (its slow unit files and browser tests) are green on the reviewed state. What the gate defers runs once on the branch; the run stands in the pull request.

## The nightly at the start

The issue "Nightly status" named an older commit, red only in `e2e/padSoak.spec.ts`, Part B, which A5 put into quarantine with its cause. The nightly was dispatched on `main` (`a2a2321`, run 51976750223): green.

## Known issues

- The numbers are those of a bot that knows the way: a lower bound for time and wrong turns.
- With a sword the hall as it will be built may cost up to 3 health a run more or less than the table, by the place of its niches. `scripts/hallRun.ts` can be pointed at it once it stands (a `HallSite` with its paths).

## For the Pi side

Nothing to do.

## Handover

- **For B5 (the hall):** 1. **Each row needs a dark area of its own.** With one area for a half the dark hangs together, the whole pack waits in one row, and the other costs nothing. 2. **At most 16 hostile creatures are awake** (`HOSTILE_CAP`), packs wake within 48 blocks: four packs of six leave a row empty without a word. Here the half behind sleeps
  (`when` on a flag of the rest room). 3. **But the Dusk Door's `lightAt` needs a dark area without `when`** round its cells in a story with rooms. So either packs of four in all four areas, or the door's stretch as an area without `when` and the rows with. 4. Niches from 5 deep, away from the lamps.
- **To measure another row:** a line in `ROWS` and one in `BESIDE`; `--only hall` for the rows alone.
- **Actions, flags, blocks, items, save format:** none new; the next free ids are still 37 and 42.
- **The second planning session** starts from this report and the owner's playtest. Part B is a draft and was not begun.
