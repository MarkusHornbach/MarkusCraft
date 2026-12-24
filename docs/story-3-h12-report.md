# Story 3, first half, H12 report: test players and balance by numbers

Plan: `docs/story-3-half-1-plan.md`, section 6, "H12". Branch `claude/story-3-half-1-h12`. Package 12 of 14 of the chain.

## Missed after the allowed changes: input for H13

- **AC12.2, the minutes.** Wanted: a median of 110 to 220 minutes. Measured: 62 (hasty) to 88 (pair); only the skimmer is inside with 213. The open share (at least 45 %) is met by all: 50 to 67 %.
  The test players know every way, never get lost, never explore and build only what the story asks for, so their minutes are a **lower bound**. Nothing was made longer to reach the number: longer ways or
  more digging are not among the allowed changes and would only hide the question. What we know for calibration: the owner played the trial in about 30 minutes, the bot in about 7. H13's agents and a real player answer
  how long the half is; these numbers cannot.
- **AC12.3 holds for all players together** (largest cause 37 %), **not for each alone:** 87 % of the night player's deaths are the Undercroft by night, and 52 % of the unprepared player's are the oak. The night player goes
  there at night by its habit, whatever the lesson after a death says ("Sleep first, cross by day."). No constant was changed for it: the dark belongs to the trial.

## In short

- Five test players and a pair play the whole first half, die, wake and play on. **All 220 runs reach the end.** `npx vite-node scripts/storyRun.ts` prints the tables in about nine minutes. The numbers below are those after the review's fixes.
- Two things in the story changed because of them: the fact for the eighth stone has a second source, and the last task's first sentence asks for a log.
- **The owner's point (a guest pays less for a short dark stretch, H2):** it does not matter. See "The pair".

## Acceptance criteria

| AC     | Result          | Where                                                                                                                                                           |
| ------ | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC12.1 | met             | 40 of 40 for each player, 20 of 20 for the pair                                                                                                                 |
| AC12.2 | **half missed** | open share met, minutes missed (above)                                                                                                                          |
| AC12.3 | met, see above  | median deaths 0 to 2; largest cause 37 %; 16 of 164 deaths (10 %) after home stage 1 are followed by a hunt. Careful alone: 2 of 3, too few to judge            |
| AC12.4 | met             | yard with a pickaxe and carried meat: unprepared 20 % of 20, skimmer 7 % of 15                                                                                  |
| AC12.5 | met             | 2 of 220 die at midnight (0.9 %), at most 3 % for one player, median loss 0; with the pair's guests 4 of 240 (1.7 %)                                            |
| AC12.6 | met             | skimmer 40 of 40. One place stopped it, the eighth stone; it has a second source now                                                                            |
| AC12.7 | met             | `scripts/trialRun.ts`, 40 runs: the table is the same as before this package, byte for byte: all reach the end, the pickaxe wins no first try, the dark costs 3 |

## The changes, before and after

| Change                                                                                                                                  | Before                                                                                                                     | After                                               |
| --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| **The vault's hole:** who stands at it with the vault open is told "Somebody cut this hole to look through it. Count what you see."     | That there is something to count stood on Merrin's stone alone: no skimmer could finish                                    | 40 of 40                                            |
| **The last task** begins "Take a log home and sleep at your fire until morning." (was "Sleep at the fire by your house until morning.") | If 3 in 10 (careful and night: 9 in 10) keep logs: midnight kills 7 of 220 (3.2 %), skimmer 4 of 40, unprepared 2, hasty 1 | If 8 in 10 (hasty: 6) do as they are told: 2 of 220 |

- **Why the log:** measured is that a log saves. In both tables together 9 of 153 players who had to fetch one after midnight died, and none of the 287 who carried one.
- **What the sentence does is an assumption, not a measurement:** the second row compares two shares of players who carry logs (0.3 and 0.8 in `LAND_HABITS`). Whether players heed the sentence is for H13's agents. AC12.5 is met
  with both shares over all players; the skimmer alone misses it with the old one (10 %).
- Not changed: chests, torches, coal, food, camps. The tables gave no reason: every player has torches, food and heartwood left at the end.

## The pair

The owner asked for this. Host careful, guest hasty and 0.7 s behind, 20 runs in a real room.

- **Below, by day,** the host loses a median of 3 (at most 3), as the careful player does alone; the guest loses **6** (at most 9). The spared short stretch of H2 does not make the guest's way cheaper: it comes second, when the pack
  is awake. It dies 3 times in 20 runs, twice at home at midnight and once at the oak, never below. **So it does not matter,** and nothing was changed for it.
- **Simplified:** the guest starts with a stone sword, never eats, and rests whenever the host does. Its number covers the whole goal "cleft", the careful player's only the crossing.
- The pair is the safest player of all: the host never dies, both yards are won at the first try. The tables' row "pair" is the host; the guest has its own table.

## Weak spots for the relay (H13)

1. **The way back through the Undercroft** (goal "small door"): who gets to the bunkhouse late and does not wait for the day there walks back in the dark: 17 deaths (night player 7, skimmer 7, hasty 3); on the way in 66, all at night. In an earlier table, in which nobody waited, it was 29. The small door needs a torch, so arriving without one means the dark twice more. Does a new player understand that waiting in the bunkhouse is right?
2. **The oak** kills 29 times in 40 unprepared runs, also without a sword. It is nobody's duty, but nothing near it says so.
3. **The Thorn Heart** is behind 14 deaths of the hasty player (none of its seven fights there was won), always as it leaves with the chest's prize. Careful and unprepared players win there.
4. **Midnight without a log** is behind two of the three deaths at home; the pair's guests, who are not in that table, died there twice more. Watch whether "Take a log home" is heeded, or spoils the surprise.
5. **The skimmer opens many hints:** 63 minutes in play section 6 and about half an hour each in 7 and 8, against 15 to 20 and 2 to 8 for readers alone. What it finds only in hint 2 or 3 is the candidate for a clearer notice.
6. **Minutes** (above): ask H13's players for time, not only for the way.

## The tables

Seed 1346, 40 runs a player, the pair 20, the whole way, about nine minutes with four processes. "Open" is the share of player time in the open play sections; "lost" is health.

### Players

| Player     | Finished | Player minutes, median (10 % to 90 %) | Open | Deaths, median / most | Largest cause | Hunts after a death at home stage 1 | Yard with a tool and meat, won | Midnight: came, died, lost | Nights slept | Animals hunted | Stuck, tried again |
| ---------- | -------- | ------------------------------------- | ---- | --------------------- | ------------- | ----------------------------------- | ------------------------------ | -------------------------- | ------------ | -------------- | ------------------ |
| careful    | 40 of 40 | 79 (58 to 98)                         | 59 % | 0 / 2                 | 100 %         | 67 %                                | –                              | 40, 0 %, 0                 | 4.4          | 0.3            | 0.0                |
| hasty      | 40 of 40 | 62 (48 to 75)                         | 66 % | 1 / 4                 | 47 %          | 0 %                                 | –                              | 40, 0 %, 0                 | 2.6          | 0.0            | 0.0                |
| unprepared | 40 of 40 | 81 (63 to 107)                        | 58 % | 1 / 4                 | 52 %          | 24 %                                | 20 % of 20                     | 40, 3 %, 0                 | 4.0          | 0.8            | 0.1                |
| night      | 40 of 40 | 80 (60 to 113)                        | 58 % | 1 / 3                 | 87 %          | 10 %                                | –                              | 40, 0 %, 0                 | 1.0          | 0.8            | 0.0                |
| skimmer    | 40 of 40 | 213 (201 to 228)                      | 50 % | 2 / 6                 | 40 %          | 6 %                                 | 7 % of 15                      | 40, 3 %, 0                 | 3.5          | 0.3            | 0.0                |
| pair       | 20 of 20 | 88 (81 to 117)                        | 64 % | 0 / 0                 | –             | –                                   | –                              | 20, 0 %, 0                 | 3.2          | 0.1            | 0.0                |

### Player minutes by play section, median

| Play section       | careful | hasty | unprepared | night | skimmer | pair |
| ------------------ | ------- | ----- | ---------- | ----- | ------- | ---- |
| 1 A cold fire      | 5       | 1     | 5          | 5     | 11      | 6    |
| 2 The Brow         | 7       | 5     | 7          | 8     | 6       | 9    |
| 3 The Old Oak      | 2       | 0     | 5          | 5     | 2       | 1    |
| 4 The Count Yard   | 11      | 8     | 10         | 12    | 29      | 13   |
| 5 The Undercroft   | 3       | 3     | 4          | 6     | 13      | 3    |
| 6 A keeper's house | 19      | 15    | 19         | 20    | 63      | 31   |
| 7 The Lever House  | 7       | 6     | 8          | 8     | 35      | 7    |
| 8 Eyes only        | 4       | 2     | 3          | 3     | 32      | 4    |
| 9 Small feet       | 10      | 15    | 12         | 11    | 16      | 16   |

### Deaths

| What killed             | All | careful | hasty | unprepared | night | skimmer | pair |
| ----------------------- | --- | ------- | ----- | ---------- | ----- | ------- | ---- |
| the Undercroft by night | 79  | 0       | 7     | 0          | 40    | 32      | 0    |
| the yard's stumps       | 58  | 0       | 0     | 26         | 0     | 32      | 0    |
| the oak's stumps        | 56  | 4       | 9     | 29         | 3     | 11      | 0    |
| the Thorn Heart         | 16  | 0       | 14    | 0          | 0     | 2       | 0    |
| the Undercroft by day   | 4   | 0       | 0     | 0          | 3     | 1       | 0    |
| Murklings at home       | 3   | 0       | 0     | 1          | 0     | 2       | 0    |

### Tries

| Player     | Place | With  | Tries | Won   | Health   | Food | Lost when won, median / most |
| ---------- | ----- | ----- | ----- | ----- | -------- | ---- | ---------------------------- |
| careful    | yard  | sword | 40    | 100 % | 22 of 22 | 4    | 6 / 14                       |
| careful    | oak   | sword | 29    | 86 %  | 22 of 22 | 2    | 12 / 24                      |
| careful    | dark  | day   | 40    | 100 % | 24 of 24 | 3    | 3 / 3                        |
| careful    | open  | sword | 10    | 100 % | 26 of 26 | 4    | 10 / 28                      |
| hasty      | yard  | sword | 40    | 100 % | 22 of 22 | 0    | 6 / 12                       |
| hasty      | oak   | sword | 24    | 63 %  | 22 of 22 | 0    | 18 / 22                      |
| hasty      | dark  | day   | 38    | 95 %  | 24 of 24 | 1    | 3 / 6                        |
| hasty      | dark  | night | 6     | 67 %  | 24 of 24 | 0    | 18 / 21                      |
| hasty      | open  | sword | 7     | 0 %   | 26 of 26 | 4    | – / –                        |
| unprepared | yard  | tool  | 29    | 14 %  | 22 of 22 | 2    | 26 / 32                      |
| unprepared | yard  | sword | 37    | 97 %  | 17 of 22 | 1    | 6 / 12                       |
| unprepared | oak   | tool  | 14    | 0 %   | 22 of 22 | 2    | – / –                        |
| unprepared | oak   | sword | 35    | 57 %  | 15 of 22 | 0    | 10 / 18                      |
| unprepared | dark  | day   | 40    | 100 % | 24 of 24 | 0    | 3 / 3                        |
| unprepared | open  | sword | 17    | 100 % | 26 of 26 | 4    | 14 / 24                      |
| night      | yard  | sword | 40    | 100 % | 22 of 22 | 4    | 8 / 12                       |
| night      | oak   | sword | 33    | 91 %  | 24 of 24 | 2    | 14 / 26                      |
| night      | dark  | day   | 7     | 100 % | 24 of 24 | 0    | 6 / 6                        |
| night      | dark  | night | 58    | 48 %  | 24 of 24 | 3    | 18 / 21                      |
| night      | open  | sword | 9     | 100 % | 26 of 26 | 4    | 12 / 18                      |
| skimmer    | yard  | tool  | 33    | 3 %   | 22 of 22 | 0    | 30 / 30                      |
| skimmer    | yard  | sword | 39    | 100 % | 18 of 22 | 1    | 6 / 12                       |
| skimmer    | oak   | tool  | 8     | 0 %   | 22 of 22 | 2    | – / –                        |
| skimmer    | oak   | sword | 24    | 88 %  | 21 of 22 | 0    | 12 / 22                      |
| skimmer    | dark  | day   | 27    | 78 %  | 24 of 24 | 0    | 3 / 21                       |
| skimmer    | dark  | night | 23    | 43 %  | 24 of 24 | 0    | 18 / 21                      |
| skimmer    | open  | sword | 1     | 100 % | 26 of 26 | 4    | 20 / 20                      |
| pair       | yard  | sword | 18    | 100 % | 22 of 22 | 4    | 0 / 8                        |
| pair       | oak   | sword | 11    | 100 % | 22 of 24 | 4    | 14 / 28                      |
| pair       | dark  | day   | 20    | 100 % | 24 of 24 | 4    | 3 / 3                        |
| pair       | open  | sword | 6     | 100 % | 26 of 26 | 1    | 4 / 10                       |

### Health where a guided part begins (part of full, median)

| Guided part     | careful             | hasty               | unprepared           | night               | skimmer             | pair                 |
| --------------- | ------------------- | ------------------- | -------------------- | ------------------- | ------------------- | -------------------- |
| The Count Yard  | 100 % (lowest 64 %) | 100 % (lowest 50 %) | 100 % (lowest 50 %)  | 100 % (lowest 68 %) | 100 % (lowest 77 %) | 100 % (lowest 86 %)  |
| The Undercroft  | 100 % (lowest 83 %) | 100 % (lowest 79 %) | 100 % (lowest 95 %)  | 100 % (lowest 86 %) | 100 % (lowest 88 %) | 100 % (lowest 100 %) |
| The Lever House | 100 % (lowest 85 %) | 100 % (lowest 85 %) | 100 % (lowest 100 %) | 100 % (lowest 85 %) | 100 % (lowest 77 %) | 100 % (lowest 85 %)  |

### The home

| Player     | Stage 1 (min) | Stage roof (min) | Stage 2 (min) | Stage 3 (min) | Orders            | Left: torches, food, heartwood |
| ---------- | ------------- | ---------------- | ------------- | ------------- | ----------------- | ------------------------------ |
| careful    | 12            | 42               | 48            | 79            | 1, roof, 2, 3: 40 | 3, 4, 5                        |
| hasty      | 8             | 33               | 34            | 62            | 1, roof, 2, 3: 40 | 3, 4, 4                        |
| unprepared | 16            | 43               | 45            | 81            | 1, roof, 2, 3: 40 | 3, 4, 4                        |
| night      | 14            | 51               | 56            | 80            | 1, roof, 2, 3: 40 | 3, 4, 3                        |
| skimmer    | 37            | 126              | 154           | 213           | 1, roof, 2, 3: 40 | 3, 4, 4                        |
| pair       | 13            | 55               | 60            | 88            | 1, roof, 2, 3: 20 | 6, 4, 5                        |

### The pair's guest

| The guest's deaths, median / most | Where                                  | Lost below: host | Lost below: guest |
| --------------------------------- | -------------------------------------- | ---------------- | ----------------- |
| 0 / 1                             | night: creature (2); oak: creature (1) | 3, at most 3     | 6, at most 9      |

## What was built

How it works: `docs/story-3-details.md`, "The test players of the first half (H12)".

1. `HabitPlayer`, the part the trial's players and the new ones share. 2. `HalfPlayer` with the careful, hasty, unprepared and night player. 3. The pair (`src/testing/halfPair.ts`). 4. The tables and `scripts/storyRun.ts`. 5. The two
   changes above. 6. `half.slow.test.ts`: two runs a player and one pair. 7. The skimmer (`skimmer.ts`) with the list of facts it needs and where each stands.

## Decisions and deviations

- **No legs with fixed handover states** (plan, step 1). The search for far ways became many times faster, so 220 whole runs fit into the ten minutes the plan allows; the states a leg would start from come from real runs, which is
  more than the "five seeds in one piece" asked for. `--until <goal>` plays only up to the part a change concerns.
- **A stuck player tries again** (at most three times a goal, 20 s each) after getting out of its hole; the last column counts it: at most 0.1 a run. Before that 14, then 11 runs of 220 stopped, every one a fault of the test player (a
  tree top, its own pit under the house, a wrong tool in the hand), none of the story.
- **In a room the bot books no strikes,** so the pair counts the host's losses from its health.
- **`pipeline.test.ts`** lists `halfPlayer.ts` among the files that name a health: a readout for the tables, no record.
- **The bot's far walks** look towards the goal first (`towards`, `src/bot/walk.ts`); only the new players use it. All 52 slow unit files, with the bots of Story 1, Story 2 and the trial, are green and untouched.
- **The storybook** has the task's new sentence.
- **No lab scenario:** the package adds no game element.

- **`e2e/story3Levers.spec.ts`** (H10): its scenario starts at the hole, where the eighth stone is free at once now. That it holds before anybody was in the vault is a test of its own, in the scenario with the vault shut.

## Review

By an independent agent, on the plan's section and the diff. No blocker.

| #   | Finding                                                                                                         | Settled                                                                                                                                                                          |
| --- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Careful players walk back into the Undercroft at night, hurt, without a care                                    | Fixed (`tillMorning`): who minds eats and waits in the bunkhouse for the day. Deaths there: careful 4 to 0, night 15 to 7. Named as weak spot 1; ways back are no "tries"        |
| 2   | More players without a log than `keepsLog` says: torches use it up                                              | Fixed: three logs, not one (`LOGS_KEPT`)                                                                                                                                         |
| 3   | The text's effect is an assumption                                                                              | Said so, in the code and above; "before" and "after" measured again                                                                                                              |
| 4   | No legs with handover states                                                                                    | Kept, see "Decisions"                                                                                                                                                            |
| 5   | `vault-eye` changes how a riddle unlocks; its notice also comes to who has read the stone; not in the storybook | Kept: AC12.6 asks for the second source, and the riddle itself (count, compare, find) is as it was. The notice comes once and is true for a reader too. The storybook has it now |
| 6   | The skimmer pays for its hints again after getting stuck                                                        | Fixed                                                                                                                                                                            |
| 7   | `skimmer.test.ts` cannot find a fact nobody listed                                                              | Kept: whether a sign holds a needed fact is a judgement; `docs/story-3-details.md` says that a new task needs its lines                                                          |
| 8   | The slow test's limits are wide                                                                                 | Tightened: at most 8 deaths, open share over 40 %. The criteria are medians of 40 runs; one run may miss them                                                                    |
| 9   | The pair's numbers need a caveat                                                                                | Added in "The pair"                                                                                                                                                              |
| 10  | A comment said "first tries"                                                                                    | Fixed                                                                                                                                                                            |
| 11  | Two misplaced comments                                                                                          | Fixed                                                                                                                                                                            |

Found while fixing: a player that chose the same unreachable dark spot at home again and again took minutes for one run. It remembers such spots now.

## Feel values and assumptions

`LAND_HABITS` (who does what how often), 15 characters a second, 2 s a sign, 20 to 60 s a riddle (hasty 40 to 120), a hint after 600 s without progress, factor 1.4 to 2.5 from bot to player time, the guest 0.7 s behind with a stone
sword. All are assumptions about people. No constant of the game changed.

## The nightly at the start

`main` (`058e12c`), run 51576812763, dispatched by this session: green.

## For the Pi side

Nothing.

## Handover

- **H13** gets `scripts/storyRun.ts` (after a change of the first half: `--players <one>` in about two minutes, `--until <goal>` for a part) and the weak spots above. The bars it has to hold: 36 of 40 reach the end, median deaths at most 8.
- A new task needs a line in `SKIM_FACTS`, else `skimmer.test.ts` is red.
