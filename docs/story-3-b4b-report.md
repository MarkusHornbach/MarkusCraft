# Story 3, second half, B4b report: A first look at the balance

Plan: `docs/story-3-half-2b-plan.md`, section "B4b". Branch `claude/story-3-half-2b-b4b`. Package 6 of the chain of part B.

## In short

- **Yes: build the Hall with the planned rows** (packs of six; 3 × 6 along the aisle, 2 × 9 through the middle). A careful player gets through from every start found without a death.
- The first half's test players go on from their own first morning to the fire room: 100 of 100 alone, 10 of 10 as two. Median deaths on the way 0 or 1.
- **Everybody stands at the Hall's door with full health, 32 of 32,** whatever the court cost: the gate's task brings level 7, and a new level fills the health.
- **Food is what differs, and it is little:** three pieces for who takes care, none for the hasty, the unprepared and the skimmer. The six pieces the stores ask for lie at home in the chest. Heartwood is there: four or five, at least two.
- No value of `HALF2` was changed. No band was missed, so `docs/story-3/playtest.md` gets nothing.
- What kills on this stretch is not a new place but the night round one's own home: 49 of 56 deaths.

## The verdict, before the builders' reasons were read

Written after the first tables and before the "Decisions" of the reports B2 and B3 were opened. B4's report was read whole before, because the chain asks for the last report.

> The way holds. Nobody is stopped by a rule. The Delve costs nearly everything a lone player has, 27 of 28, and always the same; it kills nobody who comes fed. The court is easy with iron. The stores send everybody home once, and that is where the danger is: they walk by night. The Hall may have its rows, because the door gives full health; but who built it for six pieces of food built it for somebody who does not come.

The builders' reasons, read afterwards, change nothing in it. The gallery's cost is the one B2 measured and wanted.

## What was built

How it works: `docs/story-3-details-2.md`, "A first look at the balance (B4b)".

1. **Players:** `src/bot/torPlayer.ts`: five goals after the first morning (wheel, sword, stores, gate, fire room), each kind with its habits; `src/bot/oreHall.ts`, taken out of B2's walker, for the ore hall by the gallery and from above.
2. **Tables:** `scripts/storyRun.ts --from morning`, `src/bot/torReport.ts`; `--starts` writes what they bring.
3. **The Hall from these starts:** `scripts/hallRun.ts --starts`, `PLANNED_ROWS`.
4. **Tests:** `src/bot/tor.slow.test.ts`, `src/bot/torReport.test.ts`, `src/bot/skimmer.test.ts`.

No content, no text, no rule of the game was touched.

## Acceptance criteria

| AC     | Result | Where                                                                                                                                                                                                                                            |
| ------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AC4b.0 | met    | `npm run check` and `npm run build` without warnings; pin untouched; `SAVE_FORMAT_VERSION` 10; no content and no text changed; a pair plays the part in a room (10 of 10). No new place or fight, so no new lab scenario and no new browser test |
| AC4b.1 | met    | 20 of 20 of each kind, 10 of 10 pairs; median deaths 0, 0, 0, 1, 1, 0 (first table)                                                                                                                                                              |
| AC4b.2 | met    | "At the fire room's door", "Minutes", "Deaths"                                                                                                                                                                                                   |
| AC4b.3 | met    | "The Hall from these starts": careful 0 deaths from every start; the rows stay                                                                                                                                                                   |
| AC4b.4 | met    | 8.7 and 0.3 minutes with four processes; two runs with one seed printed the same, byte for byte (done before the fixes below, which bring in nothing random)                                                                                     |

## The numbers

Seed 1346, 20 runs a kind, 10 pairs. A bot walks straight and reads nothing twice: its minutes are a lower bound.

### From the first morning to the fire room

| Player     | Arrived  | Deaths from the morning on, median / most | Minutes from the morning on, median (10 % to 90 %) | Dug down | Stuck, tried again |
| ---------- | -------- | ----------------------------------------- | -------------------------------------------------- | -------- | ------------------ |
| careful    | 20 of 20 | 0 / 2                                     | 30 (13 to 51)                                      | 5        | 0                  |
| hasty      | 20 of 20 | 0 / 1                                     | 15 (12 to 23)                                      | 4        | 0                  |
| unprepared | 20 of 20 | 0 / 1                                     | 16 (11 to 22)                                      | 5        | 3                  |
| night      | 20 of 20 | 1 / 2                                     | 33 (18 to 58)                                      | 4        | 1                  |
| skimmer    | 20 of 20 | 1 / 1                                     | 46 (41 to 52)                                      | 4        | 0                  |
| pair       | 10 of 10 | 0 / 1                                     | 19 (12 to 51)                                      | 2        | 0                  |

### At the fire room's door, median (least to most)

| Player                      | Health              | Food, pieces | As cooked meat | Heartwood   | Torches       | Food left at home |
| --------------------------- | ------------------- | ------------ | -------------- | ----------- | ------------- | ----------------- |
| careful                     | 32 (32 to 32) of 32 | 3 (0 to 5)   | 3 (0 to 5)     | 5 (2 to 15) | 16 (10 to 22) | 6 (6 to 10)       |
| careful, poorest quarter    | 32 (32 to 32) of 32 | 1 (0 to 2)   | 1 (0 to 2)     | 4 (2 to 11) | 17 (10 to 19) | 6 (6 to 6)        |
| hasty                       | 32 (32 to 32) of 32 | 0 (0 to 2)   | 0 (0 to 0)     | 4 (2 to 11) | 11 (6 to 14)  | 6 (6 to 7)        |
| hasty, poorest quarter      | 32 (32 to 32) of 32 | 0 (0 to 0)   | 0 (0 to 0)     | 4 (2 to 8)  | 11 (7 to 13)  | 6 (6 to 6)        |
| unprepared                  | 32 (32 to 32) of 32 | 0 (0 to 0)   | 0 (0 to 0)     | 4 (2 to 13) | 7 (5 to 10)   | 6 (6 to 7)        |
| unprepared, poorest quarter | 32 (32 to 32) of 32 | 0 (0 to 0)   | 0 (0 to 0)     | 2 (2 to 13) | 5 (5 to 10)   | 6 (6 to 6)        |
| night                       | 32 (32 to 32) of 32 | 3 (0 to 6)   | 3 (0 to 6)     | 4 (2 to 15) | 16 (10 to 22) | 6 (6 to 9)        |
| night, poorest quarter      | 32 (32 to 32) of 32 | 0 (0 to 1)   | 0 (0 to 1)     | 5 (4 to 15) | 19 (16 to 22) | 6 (6 to 9)        |
| skimmer                     | 32 (32 to 32) of 32 | 1 (0 to 3)   | 0 (0 to 1)     | 4 (2 to 5)  | 10 (6 to 14)  | 6 (6 to 8)        |
| skimmer, poorest quarter    | 32 (32 to 32) of 32 | 0 (0 to 0)   | 0 (0 to 0)     | 2 (2 to 5)  | 11 (6 to 11)  | 6 (6 to 7)        |
| pair                        | 32 (32 to 32) of 32 | 4 (4 to 6)   | 4 (4 to 6)     | 4 (2 to 13) | 17 (11 to 20) | 6 (6 to 10)       |
| pair, poorest quarter       | 32 (32 to 32) of 32 | 4 (4 to 4)   | 4 (4 to 4)     | 2 (2 to 13) | 14 (14 to 18) | 6 (6 to 9)        |

### On the first morning

| Player     | Health              | Food, pieces | As cooked meat | Heartwood   | Torches     | Food left at home |
| ---------- | ------------------- | ------------ | -------------- | ----------- | ----------- | ----------------- |
| careful    | 28 (28 to 28) of 28 | 5 (3 to 6)   | 5 (4 to 10)    | 5 (2 to 15) | 2 (0 to 10) | 0 (0 to 7)        |
| hasty      | 28 (28 to 28) of 28 | 4 (0 to 5)   | 4 (0 to 7)     | 5 (2 to 11) | 3 (1 to 10) | 0 (0 to 4)        |
| unprepared | 28 (28 to 28) of 28 | 4 (0 to 5)   | 6 (0 to 10)    | 4 (1 to 13) | 3 (1 to 12) | 0 (0 to 4)        |
| night      | 28 (28 to 28) of 28 | 4 (3 to 5)   | 6 (4 to 9)     | 4 (2 to 15) | 2 (0 to 10) | 0 (0 to 4)        |
| skimmer    | 28 (28 to 28) of 28 | 4 (0 to 5)   | 6 (0 to 8)     | 4 (2 to 6)  | 3 (0 to 10) | 0 (0 to 4)        |
| pair       | 28 (28 to 28) of 28 | 4 (3 to 6)   | 4 (4 to 10)    | 5 (2 to 14) | 3 (0 to 8)  | 0 (0 to 5)        |

### With the sword just made

| Player     | Health              | Food, pieces | As cooked meat | Heartwood   | Torches       | Food left at home |
| ---------- | ------------------- | ------------ | -------------- | ----------- | ------------- | ----------------- |
| careful    | 30 (30 to 30) of 30 | 2 (0 to 5)   | 2 (0 to 10)    | 3 (0 to 13) | 18 (12 to 25) | 0 (0 to 7)        |
| hasty      | 30 (30 to 30) of 30 | 1 (0 to 4)   | 1 (0 to 4)     | 3 (0 to 9)  | 11 (6 to 14)  | 0 (0 to 4)        |
| unprepared | 30 (30 to 30) of 30 | 2 (0 to 5)   | 2 (0 to 9)     | 2 (0 to 11) | 10 (7 to 12)  | 0 (0 to 4)        |
| night      | 30 (30 to 30) of 30 | 2 (0 to 6)   | 4 (0 to 8)     | 2 (0 to 13) | 18 (12 to 24) | 0 (0 to 4)        |
| skimmer    | 30 (30 to 30) of 30 | 2 (0 to 4)   | 2 (0 to 6)     | 2 (0 to 4)  | 10 (6 to 14)  | 0 (0 to 4)        |
| pair       | 30 (30 to 30) of 30 | 4 (3 to 6)   | 4 (3 to 10)    | 3 (0 to 12) | 19 (13 to 22) | 0 (0 to 5)        |

### What the Delve (to the sword) and the Gate Court cost

| Player     | Delve: tries, won | lost there, median / most | Court: tries, won | lost there |
| ---------- | ----------------- | ------------------------- | ----------------- | ---------- |
| careful    | 21, 20            | 27 / 27                   | 20, 20            | 10 / 18    |
| hasty      | 20, 20            | 27 / 27                   | 20, 20            | 8 / 10     |
| unprepared | 20, 20            | 27 / 27                   | 20, 20            | 6 / 20     |
| night      | 21, 20            | 27 / 27                   | 20, 20            | 10 / 16    |
| skimmer    | 20, 20            | 27 / 27                   | 20, 20            | 6 / 12     |
| pair       | 10, 10            | 9 / 12                    | 10, 10            | 0 / 0      |

### Deaths from the morning on

| What killed                     | All | careful | hasty | unprepared | night | skimmer | pair |
| ------------------------------- | --- | ------- | ----- | ---------- | ----- | ------- | ---- |
| Murklings round the home, night | 49  | 7       | 5     | 7          | 17    | 10      | 3    |
| a creature elsewhere, night     | 5   | 0       | 3     | 0          | 0     | 2       | 0    |
| the ore hall                    | 2   | 1       | 0     | 0          | 1     | 0       | 0    |

### Minutes by play section, median

| Play section      | careful | hasty | unprepared | night | skimmer | pair |
| ----------------- | ------- | ----- | ---------- | ----- | ------- | ---- |
| 10 The Delve      | 9       | 6     | 7          | 9     | 26      | 9    |
| 11 Before the Tor | 10      | 5     | 4          | 8     | 7       | 3    |
| 12 The Gate Court | 10      | 4     | 4          | 11    | 14      | 8    |

The guest stands in the fire room beside the host in 10 of 10 pairs, with 30 health (least 30) and 0 food. The pair's guest dies 0 times from the morning on (median), at most 1: stores: creature (3).

### The Hall from these starts

40 runs a line, 10 a line for pairs. Each start is played by a careful and by a hasty player. Kinds that bring the same share a line; two or five pieces of heartwood give the same result.

| Start: health, food | Who brings it                                                         | Careful player: deaths, health at the end   | Hasty player: deaths, runs without a death          |
| ------------------- | --------------------------------------------------------------------- | ------------------------------------------- | --------------------------------------------------- |
| 32, 3 food          | careful, night                                                        | 0.0, 18.7                                   | 0.0, 100 %                                          |
| 32, 1 food          | careful, poorest quarter                                              | 0.0, 7.2                                    | 0.0, 98 %                                           |
| 32, no food         | hasty, unprepared, skimmer; the poorest quarter of these and of night | 0.0, 12.0 (burns 1 heartwood)               | 0.5, 53 %                                           |
| pair: 32, 4 food    | pair, and its poorest quarter                                         | both through 10 of 10, 0 deaths; loses 12.6 | with the stone sword it keeps: 0 deaths, loses 27.0 |

The hasty player's deaths are all in the second half, 2 × 9. Torches are no question: at most 4 are used, at least 5 are brought (medians and poorest quarters).

## Decisions and deviations

- **A fault of the test player cured** (`passDoors`, `src/bot/story.ts`): it took every trigger with `anyIn` for a door to stand at, the stores' too. Since B3, 4 of 40 first halves in `story-3-full` stopped there. Now only a trigger whose flag makes a block come or go counts. All 110 first halves finish.
- **The player fights with eyes** in the court, as B4's duel does: what is behind a wall is not struck.
- **The pair's guest** keeps its stone sword and does not eat: the pair makes one sword of iron. So the pair's result is on the hard side.
- **A dead host is told to the room** (`woke` in `src/testing/halfPair.ts`). Without it the host stayed nobody for `anyIn` and 2 of 10 pairs stopped. A fault of the test rig; in the game the shell reports it.
- **"Poorest quarter"** is the quarter with the least health and food together, each piece counted by what it heals. Food is given to the Hall's player as cooked pieces of the same worth.
- **Who dies by night** goes on by day, whatever its habit.
- **Players strike back at a creature near home.** Tried without (14 runs each of careful, unprepared, night, skimmer): all arrive as well, 47 deaths round the home. So this is not what kills them there.
- **In the gallery the player does not strike** while it runs. It is on the hard side too.
- **Merrin's stone in the ore hall** is read by the light of a torch set down beside the reader. The first runs had a player who gave up lighting when it already stood in the dark, with twenty torches in the bag; cured, and measured again.
- **A try that gets stuck** ends there and is not in the table of costs (4 times in 3 of 110 runs).
- **Three files beyond the plan's list:** `src/bot/oreHall.ts` (moved out of `src/testing/ironRun.ts`, which now uses it), the walls in `src/bot/liveFight.ts`, `passDoors` in `src/bot/story.ts`.
- `src/actions/pipeline.test.ts` lists `torReport.ts` as one more reader of records.

## Constants and feel values

None of the game. `TOR_HABITS` in `src/bot/torPlayer.ts` says who goes from above, who takes the fire road, who hunts first and who waits for day. These are assumptions, not observations; B7 sets them right if the owner's playtest says so.

## Review

An independent reviewer (a sub-agent that saw only the plan's section and the diff) found no blocker. The fixes are in the commit "bot: the look at the balance after its review"; everything was measured again after them.

| No. | Severity   | Finding                                                                                  | Settled                                                                                                                                        |
| --- | ---------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | should fix | a try in the Delve stayed open after "stuck": later wounds and deaths would count to it  | Fixed: `stuckAt` in `torPlayer.ts`; the sword is noted the moment it is made. The tables did not change                                        |
| 2   | should fix | the Hall was played with 64 torches, whatever the players bring                          | Fixed: the table prints brought and most used: at most 4 used, at least 5 brought                                                              |
| 3   | should fix | no test of the Hall from the starts                                                      | Fixed: `src/testing/hallRun.slow.test.ts`                                                                                                      |
| 4   | should fix | of a pair only the host was looked at; in the Hall the guest had iron                    | Fixed: the guest is asked for in the fire room (10 of 10, alive, 30 health); in the Hall it has its stone sword; deaths of the two are printed |
| 5   | note       | the guest did not know the court's walls when the host fights there for heartwood        | Fixed                                                                                                                                          |
| 6   | note       | "At the fire room" was printed for shorter ways too; `--starts` then wrote an empty list | Fixed: "Arrived", and `--starts` needs the whole way                                                                                           |
| 7   | note       | no test plays a whole run twice; the order of runs hung on the number of processes       | The order is fixed. Twice the same: two whole measurings compared; a test would cost another minute in each gate                               |
| 8   | note       | `fire-room` has no fact a skimmer must know                                              | Answered: behind the gate one lit stair leads down and ends there                                                                              |
| 9   | note       | the whole-run test did not look at food at home, torches, heartwood                      | Fixed                                                                                                                                          |
| 10  | note       | the limit of 24 deaths counts both halves                                                | Answered: no run gave up                                                                                                                       |

## The tests of this session

- `npm run check` and `npm run build`: green, no warnings. One commit, "bot: the look at the balance after its review", was pushed with one red test: the list of files that read a record's health lacked `src/testing/halfPair.ts`. The next commit adds the line.
- `npm run affected`, once: green: 10 slow and solo unit files (97 tests) and the 7 browser tests it runs here; the core runs in the gate.
- The 7 slow unit files that it leaves to the nightly: green (60 tests).

## The nightly at the start

The issue named `34430fa`, red in the two browser tests that B4 had already put into the quarantine. A run was dispatched on `main`'s head `69ab854`: 52236815070. It is green in the suite, coverage, brakes and perf. In the quarantine 2 of 3 tests are still below 10 of 10; none is this chain's rule or place.

## Known issues

1. **The home by night kills most** (49 of 56). It is the first half's rule and no fault, but the stores send everybody there. Nothing here says the player that waiting for day is wiser.
2. A stump can come to rest at the edge of a gap in the court's wall, near (274.5, −36), where the bot strikes at it for nothing from two blocks away. Seen with a pair; it cost no health.
3. The full health at the door holds only while level 7 comes with the gate. Who earns 65 more optional points before it has the level earlier and comes in with what the court left.

## For the Pi side

Nothing to do.

## Handover

- **For B5a, one recommendation: build the Hall with the planned rows and packs of six as they are, and measure it also from 32 health and no food.** That is what three of five kinds bring.
- **For B7:** `scripts/storyRun.ts --from morning --until <goal>`; a new place is a new goal behind `fire-room` (`docs/story-3-details-2.md` says where). Look at the home by night and at the edge of the gap.
- **Next free ids:** actions 37, blocks 42.

## If the owner finds otherwise

| Finding                                  | Value                          | What must run again                                                                                               |
| ---------------------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| The gallery costs too much or too little | `HALF2.gallery`                | `scripts/hallRun.ts`, `scripts/storyRun.ts --from morning`, `src/bot/tor.slow.test.ts` and what B2's report names |
| One comes to the Hall too hungry         | the stores' numbers in `HALF2` | `scripts/storyRun.ts --from morning --starts`, `scripts/hallRun.ts --starts`, `half2/values.test.ts`              |
| The court is too hard or too easy        | `HALF2.court`                  | the same, and what B4's report names                                                                              |
| The players do not play like people      | `TOR_HABITS`                   | `scripts/storyRun.ts --from morning`, `src/bot/tor.slow.test.ts`                                                  |
