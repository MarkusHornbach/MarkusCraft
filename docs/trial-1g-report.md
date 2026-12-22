# Trial 1g report: the trial by numbers

Plan: `docs/trial-1-plan.md`, part 1g. Branch `claude/vigilant-fermi-mc5xzo`.

## In short

- **The trial holds.** 199 of 200 runs by five test players reach the ending; the one that does not is the bot's own fault.
- **One change to the game:** the two cooked meat of the start lie in a chest beside the bench in the gate's shed, no longer in the pocket.
- **Why:** with that meat in the pocket a careful player won a third of the fights with the pickaxe. And one in five who came back
  from a defeat with a sword, but hurt and hungry, lost again although the lesson was learned.
- **After it:** the pickaxe loses 98 of 100 fights of a careful player, the second try with a sword wins 40 of 40.
- **Bites, fire, death and the Undercroft are unchanged:** their numbers already fit the storybook.

## What was built

- **`scripts/trialRun.ts`:** careful, hasty, badly prepared, by night, skilled with a pickaxe; 40 seeded runs each. They die, wake at
  the gate and play on. How it works and what it assumes: `docs/trial-details.md`, "The five test players (1g)".
- **The yard's fight in real time** inside a bot's run, with the duels' own player.
- **Rows beside it:** ten yard duels as the test players have them (`TRIAL_ROWS`), the Undercroft with a cup lit in passing.
- **The shed's chest** (`gate.larder`); the story's version is 6.

## Acceptance criteria

| AC    | Result             | Number                                                                                                                     |
| ----- | ------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| AC7.1 | met                | 199 of 200 finish; skilled run 27 stops for a named reason (Known issues)                                                  |
| AC7.2 | met by the change  | badly prepared: first try 0 of 40; with a sword 40 of 40 (before: 80 %). Duels: 98 % deaths, then 0 %                      |
| AC7.3 | met                | the careful player loses 3 of 24 in every run and never dies; a player at a sprint in the simulator loses 3 + 3            |
| AC7.4 | met                | yard 8 s, dark 30 s. Five falls into the bot's own pits have no way back on foot; nothing is lost there, so none is needed |
| AC7.5 | **not met, stays** | careful: 7.6 min of bot time, 11 to 19 min for a person. Reason below                                                      |

**AC7.5.** The bot knows where stone and coal are, never gets lost, never tries the plates at random and does not look at the view.
In all of that the storybook puts part of its 20 to 30 minutes. Longer ways or more to count would fill the number and not the section
(`docs/design/guide.md`), so nothing was added. The fresh player of 1h and the owner show the real length.

## Fights and dark runs (after the change)

| Player     | Place | With             | Tries | Won   | Lost when won, median / most | Storybook, section 5       |
| ---------- | ----- | ---------------- | ----- | ----- | ---------------------------- | -------------------------- |
| careful    | yard  | sword            | 40    | 100 % | 8 / 26 (eats in the fight)   | 4 to 8 of 22               |
| hasty      | yard  | sword            | 40    | 100 % | 8 / 12                       | –                          |
| unprepared | yard  | pickaxe, first   | 40    | 0 %   | –                            | likely death               |
| unprepared | yard  | sword, after it  | 40    | 100 % | 10 / 20                      | "make a weapon"            |
| skilled    | yard  | pickaxe, first   | 40    | 50 %  | 4 / 20                       | "the pickaxe really loses" |
| skilled    | yard  | pickaxe, again   | 38    | 13 %  | 8 / 40                       | fails again                |
| careful    | dark  | by day           | 40    | 100 % | 3 / 3                        | 3 to 6 of 24               |
| hasty      | dark  | by day           | 41    | 98 %  | 3 / 9                        | –                          |
| hasty      | dark  | after dusk       | 1     | 0 %   | –                            | bitten out                 |
| night      | dark  | by night         | 40    | 0 %   | –                            | bitten out                 |
| night      | dark  | by day, after it | 40    | 100 % | 6 / 6                        | "come by day"              |

**The pickaxe, its own row** (300 duels each, 22 health, deaths in %):

| Cooked meat in the pocket | 0   | 1   | 2   | 3   | 4   | 5   | 6   |
| ------------------------- | --- | --- | --- | --- | --- | --- | --- |
| careful                   | 98  | 87  | 64  | 43  | 22  | 7   | 3   |
| skilled                   | 51  | 66  | 69  | 69  | 67  | 65  | 64  |

- For a careful player **food decides this fight**, not the blow. With damage 1 and an empty pocket the lesson stands.
- A skilled player wins about half: some 54 blows in 38 s without a mistake. Before 1b's rule it was nine of ten. That is kept: it is
  earned, and no worse for the story than a sword. Of those who try the pickaxe again, hurt, seven of eight lose.
- The skilled row gets no better with food because this test player backs off to eat and loses its rhythm. That is the policy, not the game.
- The first defeat takes 34 s, not minutes: the plan's worry about a long dull fight does not hold.

**The Undercroft alone** (stone sword, at a sprint, median / most):

| Time  | First run | Second run, cup lit in passing | Second run, cup never lit |
| ----- | --------- | ------------------------------ | ------------------------- |
| day   | 3 / 3     | 3 / 3                          | 12 / 18                   |
| night | 18 / 21   | 18 / 24                        | 27 / 33                   |

## Time and ways

| Player     | Bot time (min) | A person (min) | walk | gather | fight | read | solve | dark | Dusk before the end | Slept |
| ---------- | -------------- | -------------- | ---- | ------ | ----- | ---- | ----- | ---- | ------------------- | ----- |
| careful    | 7.6            | 11 to 19       | 11 % | 37 %   | 2 %   | 31 % | 11 %  | 8 %  | 90 %                | 78 %  |
| hasty      | 4.1            | 6 to 10        | 11 % | 38 %   | 3 %   | 0 %  | 35 %  | 13 % | 28 %                | 5 %   |
| unprepared | 7.2            | 10 to 18       | 15 % | 28 %   | 5 %   | 32 % | 11 %  | 8 %  | 83 %                | 70 %  |
| night      | 9.6            | 13 to 24       | 7 %  | 46 %   | 1 %   | 24 % | 9 %   | 12 % | 100 %               | 43 %  |
| skilled    | 7.2            | 10 to 18       | 10 % | 42 %   | 11 %  | 23 % | 9 %   | 5 %  | 83 %                | 35 %  |

Waiting is 1 % at most. A careful run, minute by minute of a person's time (R reads, G gathers, W walks, S solves, D dark):
`RRGGGGGGGWRSSWRWDRR`.

- **Over 90 s without anything new:** the careful player has it 0.8 times a run, 180 s at the longest. A third are the thought about the
  plates, the rest gathering before the dark and the torches' coal. The night player has 2.6, because it hunts again after the dark.
- **After a death** the next try starts 98 s later at the yard and 115 s at the dark (bot time): a trip for a weapon or a meal, as meant.
- **Reading is over-counted:** 15 characters a second is a person's speed already, and the strip above stretches it once more.

## Changes to the trial

| What                              | Before              | After                                   | Reason                                                                                                |
| --------------------------------- | ------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| The start's 2 cooked meat         | in the pocket       | in a chest beside the shed's bench      | carried into the first fight they win it for the pickaxe (deaths 98 → 64 %), or they are lost with it |
| Second try, sword, after a defeat | 80 % won, 11 health | 100 % won, 17 health and one piece left | who has learned the lesson must not fail for want of one meal; there is no more food than before      |

Looked at and **left as it is:** bites and dark steps (they fit), waking with half the health (the storybook's price; food answers it),
tool damage (cannot be less than 1), the meadow, coal, the start's hour.

## Open questions of 1e and 1f, decided

- **One notice at dusk is enough.** It comes before the stair for whoever is caught, the stone at the stair and the task's third hint
  say the same, and who goes anyway pays once: 40 of 40 night players died, slept or waited, and crossed by day.
- **Nine of ten careful runs see the dusk before the end,** three of four sleep. The trial's day is 10 minutes to the notice. Starting at
  sunrise gains one minute, so it stays; the night at the bowl is a rest the storybook plans. 1h should watch whether it feels like a wait.
- **No rim arrow for each far mark.** Nothing in the trial leads to Karn Tor, and all three marks show from the Lamp Walk. It is a
  question for the full story, where a task sends the player there.
- **Twelve signs stay.** Five stand at the gate (712 characters, about a minute); the other seven come one or two at a place that they
  speak of. Only two of the five are needed to go on. Whether five at once are too many is for the fresh player of 1h to show.

## Decisions and deviations

- **Players that look into the shed:** careful and by night before the fight; of the others nine of ten after a defeat, when they need the
  bench. An assumption. Who never looks and does not hunt wins 92 of 100 (row T7).
- **The sharp player's reaction is a range** (150 to 300 ms, drawn per fight). With one fixed value the two stumps fall into step with the
  player and the same pickaxe dies in 2 or in 100 of 100 fights; the first version of this table was wrong for that reason.
- **The plan calls the badly prepared player "without food".** It starts without any now, like everybody.
- **The storybook's section 11** names the new place of the meat and the new measurement of the pickaxe.
- **Small repairs in the bot,** only where a run failed before: it leaves pits, treetops and protected ground, and sets no bench there.
- **A session that built 1a to 1f should not do this part** (plan): this one had not.

## Existing tests

Adventure, Story 1 and Story 2: unchanged and green (the slow bot runs were run here). Changed expectations, all of the trial itself or of a list:

- `story.test.ts` (version 6), `terrainChecksum.ts` (the start chunk has a chest), `voices.test.ts` and `trial.spec.ts` (the start's bag).
- `pipeline.test.ts`: the duel rows name a starting health twice, not once.
- `devPanel.spec.ts` AC6.8: 102 buttons, see the next section.

## The nightly at the start

The issue was green for an older commit (`7ca1df9`). `nightly.yml` was dispatched on `main` (`25b09eb`, run 51151287416): red on one test,
`devPanel.spec.ts` AC6.8. It counts the dev panel's buttons; 1f's slate added a "Give" button and the count stayed at 101. The game is right
and the test fails every time, so it is no case for the quarantine. Fixed here by one number, because this session may push to one branch only.

## Performance

No change to a hot path. `scripts/trialRun.ts` takes about two and a half minutes for 200 runs on four cores (the runs alone 90 s);
`trial.slow.test.ts` one minute.

## Feel values chosen as constants

None in the game. The test players' assumptions are named at the top of `src/bot/trialPlayer.ts`.

## What a room will need

- The chest is one for all, as every story chest: four players share two pieces of meat. A piece a player would keep the second try fair.

## Known issues

- **Skilled run 27** stops with "no way out of the protected area": the bot stands on open ground outside the Works and finds no way to a
  far hunt across them. A person walks round. No place in the world was found that holds a player.
- The bot does not strike Murklings, and it puts torches in from the edge of its reach, so its dark runs are on the cheap side.
- `trial.spec.ts` and `oldWorks.spec.ts` have no entry in `e2e/timings.json` yet.

## Suggestions for 1h

- Let the fresh player show: does it look into the shed, is a minute of reading at the gate too much, how long does the section really take?
- Watch the dusk: does the walk back to the bowl feel like a rest or like a wait?
- Look at the shed's chest from the gate and from the fire (it was looked at by day here: seen through the door).

## For the Pi side

Nothing: no change to the save format, the storage protocol or the build variables.
