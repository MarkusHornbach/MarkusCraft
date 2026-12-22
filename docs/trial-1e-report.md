# Trial 1e report: the Old Works, built

Plan: `docs/trial-1-plan.md`, part 1e. Branch `claude/focused-euler-zkluwc`.

## What was built

- **The Waygate:** two lamp towers 12 high that glow, the fire bowl, the morning's lamps in the floor, a shed with a bench.
- **The yard,** as in 1a, now inside the Works' wall, with an opening to the keepers' stair.
- **The Lamp Walk:** a cleft 12 deep; a torch in each of two cups wakes a span for good; the window with its own cup over the
  dark ledge; the keepers' stair from the cleft back to the yard.
- **The Undercroft:** cup, sun shaft, cup, with 4 dark cells between them by day, two niches for Murklings, the stair up.
- **The bunkhouse:** six beds, a table, a dead lamp. The far yard lies bare behind its shut door.
- **Outside:** a rock with coal, a meadow with five Tufthops.
- **At dusk** the player is told once to rest and wait for the day.
- **The book:** a second task, "Cross the cleft", done in the bunkhouse.
- **The bot** lights every cup on its way before it runs, and waits for the day.
- **Lab:** `trial-walk`, `trial-undercroft`, `trial-under-night`.
- How it lies and what to check before moving a block: `src/story/story3/CLAUDE.md`, "The Old Works".

## Acceptance criteria

| AC    | Result | Where                                                                                                                 |
| ----- | ------ | --------------------------------------------------------------------------------------------------------------------- |
| AC5.1 | met    | `src/bot/story.slow.test.ts`: all places in order, on the first day, torches crafted by the bot                       |
| AC5.2 | met    | `src/story/story3/worksBuilt.slow.test.ts`: 4 and 4 dark cells by day, one run by night; `e2e/oldWorks.spec.ts`       |
| AC5.3 | met    | `worksBuilt.slow.test.ts`                                                                                             |
| AC5.4 | met    | the same file, all door and span states                                                                               |
| AC5.5 | met    | the same file, by the measured reach of a running jump, from trees and pillars too                                    |
| AC5.6 | met    | the same file                                                                                                         |
| AC5.7 | met    | every place looked at by day, the Undercroft by night (dark but for the torches); reference `old-works-walk.png` kept |

## What the Undercroft costs

`npx vite-node scripts/darkRun.ts --undercroft --runs 60` (both cups lit, at a sprint), health lost per half:

| Time  | Half | Weapon         | Dark cells | Median | Lowest | Highest |
| ----- | ---- | -------------- | ---------- | ------ | ------ | ------- |
| day   | both | none, or stone | 4          | 3      | 0      | 3       |
| day   | both | iron           | 4          | 0      | 0      | 0       |
| night | 1    | none, or stone | 13         | 18     | 15     | 21      |
| night | 1    | iron           | 13         | 9      | 9      | 21      |
| night | 2    | none, or stone | 13         | 18     | 15     | 24      |
| night | 2    | iron           | 13         | 15     | 9      | 24      |

By day it costs what the storybook plans. By night both halves together cost about 36 without iron and 24 with it, a
full bar or more: a player who ignores the notice at dusk most likely dies there. On the first way down the second cup is still dark, so the last run is longer: the bot had 6 dark steps.

## Decisions and deviations

- **A span stays** once its torch has woken it, also if the torch is taken: nobody is cut off, and the torch can be used again.
- **The window's cup is optional.** The bot passes it; its light is checked by AC5.3 only.
- **The trial has its own recipe levels** (`TRIAL_UNLOCKS`, storybook section 7), partly 1f's item: with the Adventure's levels
  nobody could make a torch in time.
- **"Cross the cleft" is in the book now,** with a plain text, because the bot plays by the book. 1f writes the final texts.
- **No slates and no new inscribed stones:** their texts are 1f's.
- **The walls are 10 high,** not 9: a tree beside the wall gave a jump onto it.
- **The margin is 12** (`WORKS_MARGIN`): the longest jump from a pillar that a player with full health survives is 11.4.
- **The dusk notice comes once per world,** not each evening: a flag that a morning clears is refused by the story check.
- **The first way down is outside the dark area:** the tower's foot and the far stair have no Murklings.
- **The natural Tufthops at the start still hop about in the yard,** as decided in 1b.
- **Coal is on two sides of the rock,** so that it shows from the gate as well.

## Changed expectations of existing tests

- **Lists:** `story.spec.ts` (1d's story, see below), `story.test.ts` (the trial's version 4), `terrainChecksum.ts` (its start chunk), `tests/areas.json` (the new spec).
- **The lab's own check** (`e2e/labHelpers.ts`): a scenario of a story whose level-ups fill the health opens with the health of the level
  its flags bring (22 here); every older scenario is checked as before.
- **Set-up only, numbers unchanged:** `closedGround.test.ts` and `storyNet.test.ts` count the yard's camp without the meadow's Tufthops.

## The nightly at the start

The issue was green for an older commit (`9c934d3`). `nightly.yml` was dispatched on `main` (`6bfa48f`, run 51106880000): red on
one test, `story.spec.ts` AC1.9. Its list of all stories lacked 1d's test story "dark hall"; the game was right. It fails every
time, so it is no case for the quarantine. Fixed here by one line, not in a pull request of its own: this session may push to one
branch only, and this part's gate runs the same test.

## Feel values chosen as constants

`WORKS_MARGIN` 12, `UNDERCROFT_MURKLINGS` 6 (the storybook's), `WINDOW_MURKLINGS` 3, `STORY3_DUSK` 0.46.

## What a room will need

- Cups and spans go by the world's flags, so they work for everybody already; the pack does not yet (1d's report).
- The dusk notice goes to all; who has crossed is one flag for the world, not one per player.

## Known issues

- By night a run through the whole Undercroft is deadly without iron and food, as meant; 1g should judge whether one notice is enough.
- `oldWorks.spec.ts` has no entry in `e2e/timings.json` yet (8 s here for the longest test).

## Suggestions for 1f

- The yard's template has 31 of 32 markers, the walk's nearly as many: give new texts a template of their own.
- Say at the first cup below that the shaft is a light by day only.

## For the Pi side

Nothing: no change to the save format, the storage protocol or the build variables.
