# Trial 1h report: by eye, and a fresh player

Plan: `docs/trial-1-plan.md`, part 1h. Branch `claude/kind-carson-9b2emw`. For the owner: `docs/trial-1-for-the-owner.md`.

## In short

- **The riddle was hard to see.** The gate's nine lamps and the nine stones over the door looked like striped slabs. They are lamps with
  a rim of their own now, and burning ones look lit at night.
- **The riddle could look broken.** A fresh player laid the right count under living stumps; the plates are dead then, and nothing said
  so. A notice, the yard's slate and the last hint now do.
- **Small things put right:** Tufthops lived in the fighting yard, a treetop hung over the shed, the yard door looked like wall.
- **The numbers of 1g hold.** The second half of the trial has not been seen by a fresh player.

## What was built

- **`scripts/trialViews.mjs`:** 51 pictures of every place from the player's eyes, by day or by night, in about 40 s.
- **`scripts/playerEyes.mjs`:** an agent plays by picture, texts and keys; time stands still between calls.
- **Keepers' lamps** (blocks 32 dark, 33 burning, light 12) in the gate's floor and lanterns, over the yard door, in the shed's roof, as lamp cups.
- **`Story.campsKeepOut`:** areas without natural animal camps. Absent in every other story.
- **The Works:** door and shut bunkhouse door of planks, a roof on the well, two skylights in the bunkhouse, the cut tree's crown
  cleared. Story version 7.

## Acceptance criteria

| AC    | Result | Where                                                     |
| ----- | ------ | --------------------------------------------------------- |
| AC8.1 | met    | the table below                                           |
| AC8.2 | met    | "The fresh player": 148 of 150 calls, stopped in the yard |
| AC8.3 | met    | `docs/trial-1-for-the-owner.md`                           |
| AC8.4 | met    | "The numbers"                                             |

## Every place, by day and by night (AC8.1)

Four subagents read the first pictures against the storybook. The verdict before is theirs, after the repairs mine, from new pictures of
the changed places; the unchanged ones keep their first verdict.

| Place                     | Day before | Day after | Night before | Night after | What was seen, what was done                                                                   |
| ------------------------- | ---------- | --------- | ------------ | ----------- | ---------------------------------------------------------------------------------------------- |
| Waygate from far          | good       | good      | weak         | good        | lanterns were pale tops; now lamps that shine                                                  |
| Slates and stones there   | good       | good      | weak         | good        | the floor lamps light them                                                                     |
| Nine floor lamps          | weak       | good      | wrong        | good        | three stripes; now nine lamps                                                                  |
| Iron post                 | weak       | weak      | weak         | weak        | a cube, not a "short post": there is no smaller block                                          |
| Fire bowl                 | good       | good      | good         | good        |                                                                                                |
| Shed, bench, chest        | wrong      | good      | wrong        | good        | the hanging crown is gone, a lamp burns inside                                                 |
| Rock face with coal       | weak       | weak      | wrong        | wrong       | half behind the shed from the fire; coal is not needed, logs give it                           |
| Meadow                    | weak       | weak      | weak         | weak        | trees stand before it                                                                          |
| Wall outside              | good       | good      | weak         | weak        | closed and without a hole                                                                      |
| Yard as a whole           | weak       | good      | wrong        | weak        | Tufthops gone; dark at night, the lit lamps over the door help once a plate is down            |
| Nine plates               | good       | good      | weak         | weak        |                                                                                                |
| Nine lamps over the door  | wrong      | good      | wrong        | good        | as the floor lamps, so the two squares look alike                                              |
| Yard door                 | weak       | good      | wrong        | weak        | wood                                                                                           |
| Yard's slate              | good       | good      | weak         | weak        |                                                                                                |
| Well and its stone        | wrong      | good      | wrong        | weak        | a roof on two posts; water cannot stand in a template                                          |
| Way to the keepers' stair | weak       | weak      | wrong        | wrong       | a plain opening; kept: it is the way back out of the cleft, and finding it was the best moment |
| Lamp Walk, its slate      | good       | good      | weak         | weak        |                                                                                                |
| Lamp cups                 | weak       | good      | wrong        | weak        | were ornament cubes; now a visible bowl                                                        |
| Window and ledge          | wrong      | weak      | wrong        | weak        | the first pictures looked past it. From its sill the ledge and pale eyes show, small           |
| Spans, asleep and awake   | good       | good      | weak         | weak        | the edge is hard to see at night                                                               |
| Cleft                     | good       | good      | wrong        | wrong       |                                                                                                |
| Stair head and stone      | weak       | weak      | weak         | weak        | from the pier it looks like a niche; the stone in it speaks of "down there"                    |
| Stair foot, first run     | good       | good      | good         | good        | eyes in the black, the sun as a goal                                                           |
| Sun shaft                 | good       | good      | good         | good        | no light at night, as meant                                                                    |
| Second run and cup        | weak       | weak      | weak         | weak        | the cup is not seen from the sun; hint 2 tells of it                                           |
| Far stair                 | weak       | weak      | weak         | weak        | day falls into its opening now, but not as far as its foot                                     |
| Bunkhouse, six beds       | wrong      | good      | wrong        | wrong       | five covers on the floor and one made bed do show: the ending's panel had covered them         |
| Bunkhouse stones, lamp    | weak       | good      | wrong        | wrong       | skylights over stair and stones                                                                |

**Left dark on purpose:** what is "wrong" only by night lies behind the notice that sends the player to the fire, and black is what the
Undercroft is about. More light there would be a decision about the mood of the story.

## The fresh player (AC8.2)

One new agent, given only the tool. 148 calls, five minutes of game time, never past the yard, three deaths.

- **Understood:** the gate's floor is the pattern (by itself, before any hint); "a tool is no weapon"; stone under the grass; who speaks.
  It trusted M. and suspected the Writer, "locked in for a reason".
- **Most costly:** the right count under living stumps (calls 98 to 148). The log shows the camp was never beaten. **Repaired.**
- **No weapon:** it saw seven recipes and could not scroll to the sword. That is the tool's fault; `scroll` was added afterwards.
- **No healing at the fire,** which only bound its place to wake. As designed; on the owner's page.
- **Overlooked** the keepers' stair for 60 calls, then called it the best moment.
- **Annoying:** "This place is protected" on near misses beside a plate; stones cannot be dug out while being hit.
- **Questions of 1g:** it looked into the shed (call 16); five signs at the gate were read without complaint; dusk was not reached.

**Not run again:** the plan allows one run. So nobody new has walked the Lamp Walk, the Undercroft or the bunkhouse.

## The numbers (AC8.4)

`scripts/trialRun.ts`, 40 runs a player, after the last change; 1g's value in brackets where it moved.

| Player     | Finished      | First fight won   | Next fight won                           | First dark run won | Lost there, median / most | Bot time (min) |
| ---------- | ------------- | ----------------- | ---------------------------------------- | ------------------ | ------------------------- | -------------- |
| careful    | 40 of 40      | 100 %             | –                                        | 100 %              | 3 / 3                     | 7.7 (7.6)      |
| hasty      | 40 of 40      | 100 %             | –                                        | 97 % (98)          | 3 / 9                     | 4.1            |
| unprepared | 40 of 40      | 0 % with pickaxe  | 100 % with sword                         | 100 %              | 3 / 3                     | 7.1 (7.2)      |
| night      | 39 of 40 (40) | 100 %             | –                                        | 0 % by night       | – (by day after it 3 / 6) | 9.6            |
| skilled    | 40 of 40 (39) | 50 % with pickaxe | 100 % with sword, 36 % with pickaxe (13) | 100 %              | 3 / 3                     | 7.2            |

- 199 of 200 finish, as in 1g. The badly prepared player still loses first and wins with a sword (AC7.2); 3 of 24 in the dark (AC7.3); the way
  back takes 8 s and 30 s (AC7.4).
- The skilled player's second try with a pickaxe moved most, on 33 tries. The Tufthops live elsewhere now, so its hunts, food and seeds
  run differently; the cause was not looked into further. The pickaxe is still the worse choice.
- The Undercroft's own table is the same as in 1g; the pickaxe's duels are within four percent.

## Decisions and deviations

- **Two new blocks,** though 1g's right speaks of numbers and small layout details. The riddle stands on seeing nine lamps, the wardstone's
  band runs on from block to block, and repainting it would have changed Story 2. They start at `?lab=trial`, so no scenario was added.
- **Repairs before the fresh player:** with one run only, it should not stumble over what the pictures had shown already.
- **New words for the Writer** (the yard's slate while a stump lives), the notice and half a sentence in hint 3; the storybook has them.
- **`campsKeepOut`** instead of moving the camp by hand: natural camps follow from the seed. The plan had looked at enemy camps only.
- **In a fight the tool aims** at the nearest creature: pictures a quarter of a second apart cannot be fought by.

## Existing tests

Adventure, Story 1 and Story 2: unchanged. Changed expectations, all of the trial itself or of a list:

- Lists and counts: `blocks.test.ts`, `items.test.ts`, `hardness.test.ts`, `lightRules.test.ts`, `textureChecksums.test.ts` (tiles 0 to 36
  unchanged), `story.test.ts` (version 7), `terrainChecksum.ts` (the trial's start chunk), the catalogue's tables, the Creative palette.
- Lamps and door by their new blocks: `works.test.ts`, `plates.test.ts`, `closedGround.test.ts`, `voices.test.ts`, `plates.spec.ts`, `closedGround.spec.ts`; `devPanel.spec.ts` AC6.8 counts 104 buttons (two more to "Give").

## The nightly at the start

The issue was red for `25b09eb` on `devPanel.spec.ts` AC6.8, which 1g had fixed before its merge. `nightly.yml` was dispatched on `main`
(`c82d9b8`, run 51165710864): green.

## Feel values chosen as constants

`KEEPERS_LAMP_LIGHT` 12.

## Performance

No change to a hot path; the camp planner asks one more box per candidate, only where a story names areas.

## What a room will need

Nothing new: lamps are blocks, the notice is a story trigger.

## Known issues

- A few leaves of a cut tree hang on the outside of the Works' right wall.
- One run in 200 of the test players stops on protected ground (night 19), the bot's own fault as in 1g.
- `trial.spec.ts` and `oldWorks.spec.ts` have no entry in `e2e/timings.json` yet.

## Suggestions

- After the owner has played: a second fresh player with the mended tool, from `?lab=trial-walk` on.
- For the full story: say at the fire what it does and does not do; let a near miss beside a plate say where blocks may go.

## For the Pi side

Nothing: no change to the save format, the storage protocol or the build variables.
