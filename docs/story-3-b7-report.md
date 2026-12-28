# Story 3, second half, B7 report: Test players and balance

Plan: `docs/story-3-half-2b-plan.md`, section "B7". Branch `claude/story-3-half-2b-b7`. Package 11 of the chain of part B.

## In short

- Every kind of test player goes from the cold bowl to an ending of `story-3-full`: 39 or 40 of 40 runs, the pair in 20 of 20, half of them by each lever.
- After the first morning a lone player dies once or not at all (median). The ways through the Hall kill nearly nobody; its last stretch kills who runs at the door before they know what it wants.
- **One band is missed:** 62 % of the deaths are Murklings round the home by night (allowed: half). Three other settings were tried and none cures it. Nothing of `HALF2` changed; it is finding C1 in `docs/story-3/playtest.md`.
- The two rows of the Hall cost a lone player the same. Three to six pieces of heartwood are left over.
- The game itself is unchanged. The whole output takes 13 minutes.

## The verdict, before the builders' reasons were read

Written after the first full run (40 runs a kind, 20 pairs) and before the "Decisions" of B5a, B5b and B6a were opened; B6b's report was read whole at the start, as the chain asks.

> Everybody gets to an ending, and the second half is kinder than it says it is. A lone player dies once or not at all after the first morning. The Hall frightens and does not kill: a way through a half takes four bites, whichever row, and in more than 400 ways one player died. What kills down there is the door, and only those who run at it before they know what it wants: the hasty one and the one who reads nothing.
>
> The two rows cost the same to half a point. To choose between them is a feeling and no sum. That is allowed, but nobody will ever say "the aisle was right".
>
> The danger of this half lies at home. Two of three deaths are Murklings round Lowfire by night, on the way with the stores or right after them. It is a rule of the first half, but this half sends everybody there with an errand of twenty minutes, and most of them arrive in the dark. The night belongs to the Hall and is spent on the doorstep.
>
> Heartwood is plenty: two pieces go into the sword, one is burned, four to six are left before the last lever. As fuel it has no task any more.

**After reading them:** the reasons of B5a and B5b explain what I saw and change nothing in it. B5b knew that the stretch is safe by day until the slide is shut; the players who die there have shut it, or come by night. B5a's report says that the bot does not strike in the Hall; the first tables here had that too, and lost twice as much as people do.

## What was built

How it works: `docs/story-3-details-2.md`, "The players reach an ending (B7)".

1. **The players:** `src/bot/endPlayer.ts` (goals `hall`, `dusk-door`, `decide`, `after`), `src/bot/skimmer.ts`, the pair in `src/testing/halfPair.ts`.
2. **The tables:** `src/bot/endReport.ts`, `scripts/storyRun.ts -- --from morning`.
3. **Faster searches:** `src/bot/Bot.ts` (`blockAt`), a quarter less time for the same runs, bit for bit.
4. **Tests:** `src/bot/end.slow.test.ts` (two runs a kind and a pair), `src/bot/endReport.test.ts`.

## Acceptance criteria

| AC    | Result                | Where                                                                                                                                                                                                                  |
| ----- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ACx.0 | met                   | `npm run check` and `npm run build` without warnings; pin untouched; `SAVE_FORMAT_VERSION` 10; no content and no text changed; a pair in a room. No new place or fight, so no new lab scenario and no new browser test |
| AC7.1 | met                   | first table: 39 of 40 at least; pair 20 of 20, the same ending on both screens                                                                                                                                         |
| AC7.2 | half met              | median 0 to 1 (allowed: 6). One cause has 62 % of all deaths (allowed: 50 %): Murklings round the home. No value cures it; see "Corrections"                                                                           |
| AC7.3 | met, but for the pair | each lone player's losses lie within 1.3 (allowed: 2); the pair's within 2.6, a band missed by a little                                                                                                                |
| AC7.4 | met                   | tables "Heartwood" and "Sleep, journeys and food"                                                                                                                                                                      |
| AC7.5 | met                   | the last two tables                                                                                                                                                                                                    |
| AC7.6 | met                   | 12.8 minutes with four processes; the same twice, byte for byte                                                                                                                                                        |

The plan's rule for a band that no value cures (B4b, "it goes into `docs/story-3/playtest.md` as a finding of the chain, and B7 meets it again. Only a player who cannot get through at all is a stop") is used for AC7.2.

## The numbers

`npx vite-node scripts/storyRun.ts -- --from morning`, seed 1346, 40 runs a kind and 20 pairs. "Player minutes" are bot time times each player's own factor.

### From the first morning to an ending

| Player     | Reached an ending | By the right lever / the left | Deaths, median / most | Most deaths by                  | Minutes since the first morning (10 % to 90 %) | Stuck |
| ---------- | ----------------- | ----------------------------- | --------------------- | ------------------------------- | ---------------------------------------------- | ----- |
| careful    | 40 of 40          | 20 / 20                       | 0 / 4                 | Murklings round the home (80 %) | 38 (24 to 70)                                  | 1     |
| hasty      | 40 of 40          | 20 / 20                       | 1 / 2                 | the Hall's last stretch (61 %)  | 27 (20 to 34)                                  | 0     |
| unprepared | 39 of 40          | 19 / 20                       | 0 / 2                 | Murklings round the home (69 %) | 30 (21 to 38)                                  | 7     |
| night      | 40 of 40          | 20 / 20                       | 1 / 3                 | Murklings round the home (96 %) | 46 (30 to 85)                                  | 2     |
| skimmer    | 39 of 40          | 20 / 19                       | 1 / 2                 | the Hall's last stretch (50 %)  | 58 (50 to 67)                                  | 4     |
| pair       | 20 of 20          | 10 / 10                       | 0 / 2                 | Murklings round the home (78 %) | 37 (23 to 65)                                  | 0     |

No ending: skimmer 7: the run takes too long (at -6,51,10, 11398 s)

No ending: unprepared 20: no way to 141,21,-36 (at 144,54,-23, 3327 s)

The guest stands beside the host at the levers in 20 of 20 pairs, with 32 health (median); it dies 0.1 times a run between the fire room and the end, at most 1.

### What killed in the second half

| What killed                     | All | careful | hasty | unprepared | night | skimmer | pair |
| ------------------------------- | --- | ------- | ----- | ---------- | ----- | ------- | ---- |
| Murklings round the home, night | 105 | 16      | 15    | 11         | 43    | 13      | 7    |
| the Hall's last stretch         | 36  | 0       | 20    | 1          | 0     | 15      | 0    |
| the Hall's last stretch, night  | 15  | 0       | 8     | 3          | 2     | 2       | 0    |
| a creature elsewhere, night     | 8   | 0       | 3     | 1          | 0     | 4       | 0    |
| the ore hall                    | 6   | 4       | 0     | 0          | 0     | 0       | 2    |

Most by Murklings round the home: 62 % of all.

### The rows of the Quiet Hall, mean points lost on a way

| Player     | Half 1, middle: tries, deaths | lost | Half 1, aisle: tries, deaths | lost | Half 2, middle: tries, deaths | lost | Half 2, aisle: tries, deaths | lost | Middle, both halves | Aisle, both halves |
| ---------- | ----------------------------- | ---- | ---------------------------- | ---- | ----------------------------- | ---- | ---------------------------- | ---- | ------------------- | ------------------ |
| careful    | 18, 0                         | 12.5 | 22, 0                        | 14.7 | 22, 0                         | 12.0 | 18, 0                        | 12.0 | 12.2                | 13.5               |
| hasty      | 21, 0                         | 12.1 | 23, 0                        | 13.7 | 24, 0                         | 12.0 | 44, 0                        | 12.0 | 12.1                | 12.6               |
| unprepared | 23, 0                         | 13.4 | 17, 0                        | 14.5 | 15, 0                         | 12.0 | 28, 0                        | 11.9 | 12.9                | 12.9               |
| night      | 21, 0                         | 12.1 | 19, 0                        | 14.5 | 21, 0                         | 12.0 | 21, 0                        | 12.0 | 12.1                | 13.2               |
| skimmer    | 20, 0                         | 12.8 | 24, 0                        | 13.0 | 24, 0                         | 12.0 | 33, 0                        | 12.0 | 12.3                | 12.4               |
| pair       | 10, 0                         | 6.6  | 10, 0                        | 10.8 | 11, 0                         | 6.8  | 9, 0                         | 7.7  | 6.7                 | 9.3                |

No row is the better one for all.

### Heartwood of the whole run, pieces (mean)

| Player     | Won | Burned | Forged | Kept at the end | Runs without one before the levers |
| ---------- | --- | ------ | ------ | --------------- | ---------------------------------- |
| careful    | 8.5 | 0.6    | 2.0    | 5.9 (1 to 18)   | 0 of 40                            |
| hasty      | 7.0 | 1.4    | 2.0    | 3.6 (1 to 10)   | 0 of 40                            |
| unprepared | 9.6 | 1.8    | 2.0    | 5.7 (1 to 14)   | 0 of 39                            |
| night      | 8.3 | 0.8    | 2.0    | 5.4 (1 to 15)   | 0 of 40                            |
| skimmer    | 6.0 | 0.8    | 2.0    | 3.2 (0 to 14)   | 1 of 40                            |
| pair       | 8.4 | 0.3    | 2.0    | 6.1 (2 to 14)   | 0 of 20                            |

| Player     | Won at                                            | Burned at                                                                  | Forged at |
| ---------- | ------------------------------------------------- | -------------------------------------------------------------------------- | --------- |
| careful    | vault 2.6, yard 2.0, gate 2.0, oak 1.9            | stores 0.2, oak 0.1, hall 0.1, yard 0.1, vault 0.1                         | sword 2.0 |
| hasty      | yard 2.0, gate 2.0, vault 1.8, oak 1.1            | dusk-door 0.7, stores 0.3, gate 0.2, oak 0.1, yard 0.0                     | sword 2.0 |
| unprepared | vault 3.8, yard 2.0, gate 2.0, oak 1.6, sword 0.2 | hall 0.7, oak 0.5, yard 0.4, stores 0.1, gate 0.1, dusk-door 0.0           | sword 2.0 |
| night      | oak 2.3, yard 2.0, gate 2.0, vault 2.0            | oak 0.4, hall 0.2, stores 0.1, yard 0.1, dusk-door 0.1, door 0.1, gate 0.0 | sword 2.0 |
| skimmer    | yard 2.0, gate 2.0, oak 1.6, vault 0.5            | dusk-door 0.4, hall 0.3, oak 0.1, stores 0.1, gate 0.0                     | sword 2.0 |
| pair       | gate 2.0, yard 1.8, thorn 1.8, oak 1.6, vault 1.2 | stores 0.3, oak 0.1                                                        | sword 2.0 |

### Sleep, journeys and food since the first morning (mean, least to most)

| Player     | Slept        | Journeys by the fire road | Food in the bag at the end | Food at home  |
| ---------- | ------------ | ------------------------- | -------------------------- | ------------- |
| careful    | 2.3 (1 to 5) | 0.9 (0 to 3)              | 1.6 (0 to 4)               | 5.3 (1 to 10) |
| hasty      | 1.0 (0 to 3) | 1.0 (0 to 3)              | 1.2 (0 to 4)               | 5.6 (0 to 7)  |
| unprepared | 1.6 (0 to 3) | 1.5 (0 to 3)              | 1.5 (0 to 4)               | 4.3 (0 to 8)  |
| night      | 1.1 (0 to 3) | 0.8 (0 to 3)              | 1.4 (0 to 4)               | 4.8 (0 to 9)  |
| skimmer    | 1.7 (0 to 3) | 1.1 (0 to 3)              | 1.1 (0 to 3)               | 5.9 (0 to 8)  |
| pair       | 1.3 (0 to 2) | 0.2 (0 to 1)              | 3.4 (1 to 5)               | 6.3 (6 to 8)  |

### Player minutes by play section, median

| Play section                  | careful | hasty | unprepared | night | skimmer | pair |
| ----------------------------- | ------- | ----- | ---------- | ----- | ------- | ---- |
| 10 The Delve                  | 8       | 7     | 7          | 9     | 26      | 9    |
| 11 Before the Tor             | 7       | 5     | 4          | 8     | 4       | 4    |
| 12 The Gate Court             | 8       | 4     | 4          | 10    | 13      | 8    |
| 13 The Quiet Hall             | 4       | 7     | 6          | 4     | 7       | 4    |
| 14 Two levers, and after them | 5       | 3     | 6          | 4     | 3       | 5    |

### The two places to stop, player minutes, median (10 % to 90 %)

| Player     | Morning to the first stop (stores laid by) | to the second (gate open) | to the end    | Longest without anything new, median / 90 % / most | in the longest |
| ---------- | ------------------------------------------ | ------------------------- | ------------- | -------------------------------------------------- | -------------- |
| careful    | 17 (10 to 45)                              | 8 (5 to 14)               | 11 (7 to 15)  | 8 / 17 / 164                                       | stores, gather |
| hasty      | 12 (10 to 16)                              | 3 (2 to 4)                | 12 (6 to 15)  | 4 / 6 / 6                                          | after, walk    |
| unprepared | 12 (9 to 19)                               | 4 (3 to 5)                | 12 (10 to 18) | 4 / 6 / 7                                          | stores, walk   |
| night      | 18 (10 to 46)                              | 9 (5 to 18)               | 11 (8 to 14)  | 8 / 24 / 158                                       | gate, gather   |
| skimmer    | 39 (30 to 48)                              | 3 (2 to 14)               | 12 (8 to 19)  | 10 / 10 / 10                                       | gate, solve    |
| pair       | 15 (8 to 39)                               | 8 (4 to 12)               | 10 (8 to 14)  | 8 / 20 / 27                                        | sword, gather  |

**What the tables say:**

- **The rows:** 12 to 14 points a half, as the walkers of `scripts/hallRun.ts` measured (10 to 12), nobody dies on them. For a lone player the rows lie within 1.3 points. For two the middle row is cheaper by 2.6: the pack divides, and the aisle is longer. The script's line "No row is the better one for all" hangs on a hair here (the unprepared one).
- **The door:** 51 deaths, nearly all of the hasty one (28) and the one who reads no signs (17). They run at the shut door once more with their torch burning behind them.
- **The two places to stop** lie well: 12 to 18 minutes after the morning (39 for who reads nothing), then 3 to 9 more to the open gate, then about 11 to the end. The end is the longest piece without a place to stop, and short enough for one evening.
- **The longest stretch without anything new** is 4 to 10 minutes. An opened hint counts as new, so the player who reads no signs never shows more than ten, although it may wait twice. The two of 160 minutes are one careful player and one who plays by night, who hunt for food until they are 600 blocks away: the fields near the home are empty, and the bot does not turn round. A person would.
- **Before the Tor (section 11)** takes 4 to 8 minutes. The storybook calls it a long open stretch; for these players it is an errand, because they only do what the task asks.
- **Against the storybook's "Expected state":** health 32 and iron as written; 1 to 2 pieces of food in the Hall instead of six, 2 to 6 of heartwood instead of 2 to 4.

**The two runs without an ending** are the bot's faults: one had raised a pillar of dirt in the Delve's shaft in an earlier try and then found no way past it; one came to the limit of three hours after opening every hint.

### Corrections

One at a time, the same seeds. "Up to the gate": 20 runs of each kind of lone player. "Whole output": 40 runs a kind and 20 pairs, made with the players as they were before the review.

| Tried                                             | Up to the gate: round the home, night | Other deaths | Whole output: all deaths | Round the home |
| ------------------------------------------------- | ------------------------------------- | ------------ | ------------------------ | -------------- |
| as it is (`stores` 6)                             | 62                                    | 4            | 156                      | 105 (67 %)     |
| `HALF2.stores` 4                                  | 38                                    | 4            | –                        | –              |
| `HALF2.stores` 3                                  | 29                                    | 4            | 87                       | 58 (67 %)      |
| `HALF2.road.opens` with the Delve's bowl          | 41                                    | 3            | –                        | –              |
| no value: everybody waits for day with the stores | 30                                    | 4            | –                        | –              |

- **No value brings the share down.** Fewer pieces save lives, but everywhere, and the median was far inside its band before. The storybook's reason for six would be lost ("a full bag, for the day when you wake without food"). An earlier road saves a third. So both stay as they are.
- **The rest of `HALF2` does not reach the home by night.** `sleepPart` gives health, but those who die there arrive with 27 to 30 points.
- **The last line is no change of the game.** It shows the most that words could do: a hint "come home by day" that all heed halves these deaths, and the share would come to about the half. I did not write that hint: nothing in the tables would show whether people heed it, and it wants readers in both languages. It is the proposal of finding C1, for B8, which has fresh players.

### Heartwood: the recommendation

**Let the Gate Court give two pieces of salve moss instead of two of heartwood.** After the sword a player burns about one piece and keeps three to six; what the players lack in the Hall is food. It changes nothing here (the owner's decision of the plan).

## Decisions and deviations

- **The players strike on the run in the Hall.** B4b's rule for the Delve is "the next light is the answer". With it they lost 18 to 21 a half instead of 12 to 14. In the Delve it stays, so B4b's tables hold up to the fire room.
- **A hurt player looks for a fire it knows.** The Bar Room's bowl is the nearest one to the rest room and lies behind the Dusk Door; the bot searched the whole land for a way and then went on without healing.
- **Even runs pull the right lever, odd ones the left,** instead of a draw: exactly half of each kind.
- **Two faults of the bot found on the way:** it could not get the last stretch dark when a torch hid what the lever does (`darken`), and a player who died while it looked round after being stuck ended the whole run.
- **Who stands in the black at the shut door by night does not read the slate there.**
- **The nightly's coverage job may take 120 minutes** (75 before): see "The nightly at the start".
- **40 runs and 20 pairs are the default now;** `--until fire-room` still prints B4b's tables.
- **The builders' "Decisions"** of B5a, B5b and B6a were read after the verdict was committed. B6b's report was read whole at the start, as the chain asks of the last report.

## Constants and feel values

None of the game. `HALL_HABITS` in `src/bot/endPlayer.ts` says who goes home for its stores before the Hall, who pulls the rest room's lever, who runs at the door again and how long each thinks. All of it is assumed.

## Review

An independent reviewer (a sub-agent that saw only the plan's section and the diff) found no blocker. The fixes are in the commit "bot: what the review of the players' tables found"; the whole output was made again after them, twice.

| No. | Severity   | Finding                                                                                           | Settled                                                                                                    |
| --- | ---------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 1   | should fix | who dies on a way through the Hall counts as a cheap way                                          | Fixed: only ways that were come through count, with a test; the deaths stand beside them                   |
| 2   | should fix | "no value cures" was said after trying the stores only; the players' late start may be part of it | Tried: the road and waiting for day ("Corrections"); C1 says so now                                        |
| 3   | should fix | where the heartwood goes was not told by kind                                                     | Fixed: a table by kind                                                                                     |
| 4   | should fix | `--from morning --starts <file>`, as the docs give it, ended with an error                        | Fixed: `--starts` goes up to the fire room by itself                                                       |
| 5   | note       | the longest stretch of who reads no signs is cut at ten minutes by the opened hint                | Answered: told in `docs/story-3-details-2.md` and below the tables                                         |
| 6   | note       | the sword was in the hand at once after a torch                                                   | Fixed: 250 ms, as the measuring walkers; the first half of the Hall costs up to three points more          |
| 7   | note       | the slow test plays one pair                                                                      | Fixed: two, one by each lever                                                                              |
| 8   | note       | no fact is asked for `fire-room` and `after`                                                      | Answered: a lit stair down, an open one up; a comment in the test                                          |
| 9   | note       | the coverage job's limit is not in the plan                                                       | Answered: "The nightly at the start"; without it the next nightly may be cut off by this chain's own tests |

## The tests of this session

- `npm run check` and `npm run build`: green, no warnings.
- `npm run affected`, once: 84 of 85 slow tests green; it picks no browser test beyond the core, which runs in the gate. The one failure was this package's: the pair is the longer player now and asked for the Bar Room's bowl in `story-3` too, which has none. Fixed; that test ran again and is green.
- The 15 slow unit files that it leaves to the nightly: green (132 tests).
- **The whole output twice** with the final players (12.8 and 12.0 minutes): the same, byte for byte. The fix after them touches only a story without the Bar Room.

## The nightly at the start

The issue named `e3d0692`, all green. A run was dispatched on `main`'s head `42a12ad`: 52346136610. Suite, brakes and perf are green, no test failed, none is unstable. **Coverage was cut off** after 75 minutes with every test that had run green; the run before it took 55. A slow runner takes up to 1.7 times as long, and each package of this chain adds slow walks (this one two runs a kind and a pair). So the
job's limit in `.github/workflows/nightly.yml` is 120 minutes now. In the quarantine `e2e/helpLanguage.spec.ts` (AC7.4) has 9 of 10; it is none of this chain's places.

## Known issues

1. **C1, the home by night** (above); and for two the aisle costs 2.6 points more than the middle row.
2. The bot hunts too far when the fields are empty (3 of 220 runs), and can block the Delve's shaft with its own dirt (1 of 220).
3. The limit of three hours ends a run of the player who reads no signs now and then (1 of 40).

## For the Pi side

Nothing to do.

## Handover

- **For B8, a mend to try:** a hint of the stores' task that says to come home by day (finding C1).
- **For B8:** after a mend run `scripts/storyRun.ts -- --from morning` again (13 minutes) and compare with the tables above; AC7.2's second half is missed today, by the home by night. Look at the last stretch with fresh players: it is where those die who did not understand the door.
- **For B10:** nothing. No number and no text changed.
- **Next free ids:** actions 37, blocks 42.

## If the owner finds otherwise

| Finding                              | Value                                                              | What must run again                                                                                       |
| ------------------------------------ | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| The nights at home are too dangerous | `HOME_MURKLINGS`, `src/game/config.ts`: a first-half finding (pin) | the first half's tables (`scripts/storyRun.ts`), then these                                               |
| The stores are an errand             | `HALF2.stores` (4 was tried: 40 % fewer deaths round the home)     | `half2/road.test.ts`, `values.test.ts`, `e2e/story3Road.spec.ts`, `scripts/storyRun.ts -- --from morning` |
| The Hall is too easy, or too hard    | `HALF2.hall`, `HALF2.packs`                                        | `scripts/hallRun.ts -- --real hall`, `scripts/storyRun.ts -- --from morning`                              |
| The players do not play like people  | `HALL_HABITS`, `TOR_HABITS`, `LAND_HABITS`                         | `scripts/storyRun.ts -- --from morning`, `src/bot/end.slow.test.ts`                                       |
