# Story 3, first half, H9 report: places 3, the small door, the Old Cut, a keeper's house

Plan: `docs/story-3-half-1-plan.md`, section 6, "H9". Branch `claude/loving-wozniak-ryrsxt`. Package 9 of 14 of the chain.

## In short

- Chapter 4 can be played, alone and for two: a torch opens the bunkhouse's small door, a lamp comes out of the pit, and a roof, a furnace, a chest and that lamp at the shore open the inner door.
- The Thorn Heart stands in the wood for who looks for danger; no task leads there.
- Try it: `?lab=story-3-pit` (the pit's edge), `?lab=story-3-house` (one roof cell is missing), `?lab=story-3` for the whole way. The trial's world is unchanged. No save format change.

## What was built

How it works: `docs/story-3-details.md`, "Places 3".

1. Small door and inner door. 2. The pit. 3. The lamp store, three lamps as keepsakes. 4. Home stage 2: slate, notices, newest words. 5. The Thorn Heart. 6. The bot plays chapter 4 alone, for two and with
   the house first. 7. Lab scenarios, browser test, pictures.

## Acceptance criteria

| AC    | Result | Where                                                                                                                                                      |
| ----- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC9.1 | met    | `keeperHouse.test.ts`: the hash of the trial's placements, taken before the change; the trial's terrain checksum as before (`terrainV5.test.ts`)           |
| AC9.2 | met    | `oldCut.test.ts`: free lines from both columns of the threshold, 63 blocks                                                                                 |
| AC9.3 | met    | `oldCut.test.ts`: a search over every standing cell of the pit; ten blocks lead out from the floor                                                         |
| AC9.4 | met    | `keeperHouse.test.ts`: all 24 orders, both words, a hole in the roof, a real night before and after it                                                     |
| AC9.5 | met    | `src/net/lampsNet.test.ts`: 2 seeds, 1 000 actions each, one player leaves and comes back; three lamps after every action                                  |
| AC9.6 | met    | `scripts/duelRun.ts --thorn`, 200 duels, three seeds: careful 9 to 14 % deaths (band 2 to 15), careless 100 % (at least 80); `yard.slow.test.ts` guards it |
| AC9.7 | met    | `src/bot/house.slow.test.ts`: 10 seeds alone, 3 for two; three of the ten and one pair build the house first                                               |
| AC9.8 | met    | `e2e/story3Home.spec.ts`, three tests                                                                                                                      |
| AC9.9 | met    | below                                                                                                                                                      |

## The pictures

`node scripts/trialViews.mjs <dir> day|night <views>`; software WebGL.

| Place, views                                                  | Day                                                                                               | Night                                                   |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Crane from the small door (`far-door-to-crane`)               | good: mast and jib stand clear over the trees, straight ahead                                     | not looked at                                           |
| Small door inside and outside (`bunk-small-door`, `-outside`) | good: planks, the cup and the stone over it in one look; from outside a door in a grey wall       | dark: the door and the cup can just be made out         |
| Inner door (`bunk-inner-door`)                                | good: planks and a stone beside it                                                                | not looked at                                           |
| Pit (`cut-edge`, `-crane`, `-ledge`, `-floor`, `-floor-up`)   | good: ledges, coal and the fallen wall are clear; the glow between the stones is weak in daylight | good: the glow is the only light and shows where to dig |
| Lamp store (`cut-store`)                                      | good: lamp, chest and stone                                                                       | good                                                    |
| Thorn Heart (`thorn-way`, `-entry`, `-chest`)                 | good: six trunks far bigger than the wood's, a level clearing, the chest behind the stumps        | dark: trunks and three shapes against the sky           |

## Decisions and deviations

- **The pit's place:** [249, 52, 94]. The storybook's older place lies on the other side of the Works, where no line leads from the small door. The storybook is corrected.
- **The word about the wood goes by "nobody was there yet"** (`thorn.seen`), not by "its camp still lives": the camp stands on open ground and comes again, so it has no flag that it was beaten.
- **A closed roof and a full sleep** each have a flag (`home.roof`, `home.slept-whole`), for the newest words.
- **House first:** when the roof was closed before anybody saw the bunkhouse, the bunkhouse is the later event and its word wins.
- **The pit's step down is 4 at most,** so a fall from ledge to ledge never costs health; the straight fall from the rim still does.
- **Duels at the real Thorn Heart** let the player step 12 beyond the clearing: inside it alone a careful player always died, which no real player has to accept.
- **The crowns of two wild trees at the rim** are cut away; they would hang in the air.
- **Behind the inner door** is the trial's far yard, with no word about it, until H10.
- **The bot** gets out of the pit by pillars and walks on from the rim before anything else: its way out of a pit of its own led down into this one again.

- **`src/hunting/history.ts` was changed, outside the package:** `history.solo.test.ts` ("allocates nothing per tick") failed in 12 of 14 runs on this branch and in none on `main`. Every round after the
  first allocated 800 KB on both: `within`, asked once per guest's hit, called the distance check in two places, the compiler inlined one only, and each query boxed a number. On `main` a garbage
  collection fell into the first round and hid it; more story data moved it. With one call the function allocates nothing and does the same; the test and its bound are untouched.
- **The plan's lines for H11 and H12** ("Read as well, binding") were on this branch before the package began: an earlier session of the chain wrote them after the owner's answers.

## The nightly at the start

`main` (`15d8876`): dispatched, run 51538552601, **green**.

## Feel values

The shapes are constants of `oldCut.ts` and `thornHeart.ts` (ledge height, crane, store). 10 points for the lamp and 15 for the house are the storybook's.

## The tests of this session

`npm run affected`: 34 slow and solo unit files (182 tests) and 172 browser tests, green; the 13 files the gate defers (107 tests) once more on their own, green. The first run stopped at
`history.solo.test.ts` (above). After the last cosmetic fixes `npm run check`, `npm run build`, the bot's chapter 4 and the new browser spec ran again.

## Measured performance

Nothing in a hot path changed.

## Known issues

- By day the glow in the pit is weak; hint 3 names it.
- The bot digs down to the store from above; no run comes in through the fallen wall. The way from the floor is tested by search (AC9.3).

## For the Pi side

Nothing to do. (`sync/status.md` was not read: that repository is not among this session's.)

## Handover

- **Names:** flags, markers, areas: `docs/story-3-details.md`, "Places 3". The inner door's flag is `home.stage-2` (`HOME_STAGE_2` in `keeperHouse.ts`).
- **H10:** the far yard lies behind `works.inner-door`; the pit's rim starts at x 236, so there is room behind the wall. The next chapter is 1005. New words of play section 7 go to the front of `EVENTS`
  (`voicesHalf1.ts`), before `HOUSE_EVENTS`.
- **Bot:** `src/testing/wanderer.ts` reaches the bunkhouse in every order, `Keeper` in `house.slow.test.ts` the open inner door. Do not call `leavePit` near the Old Cut.
- **Views:** `LAND['story-3']` and `FAR['story-3']` in `scripts/trialViews.mjs`.

## Review

One independent review of the whole diff before the pull request: no blocker, one "should fix", four notes.

1. **Should fix: the word about the wood never came in the book's own order** (door first, then the night). Fixed: a night slept after the inner door opened has its own flag (`home.slept-keeper`) and is
   then the newest event; `keeperHouse.test.ts` has the rows.
2. **Note: the slate's roof text comes only after the list of what is missing, and then stays.** Kept. The storybook wants the list while the task is open, and the newest word shows the roof text at once.
   The page's other text says the house "had a roof then", which would be wrong under a closed one. What a death costs, the notice of the first lost food says too.
3. **Note: stumps of cut trees at the pit's rim and round the clearing.** Fixed: eleven of them are gone, and `oldCut.test.ts` looks for them.
4. **Note: the lamps' random test plays only in the store.** Fixed by a second test: one lamp set down at home, one in a chest of the guest's own, one with the guest who leaves.
5. **Note: the pair of AC9.7 is one player and one who stands by.** Kept, as in H7 and H8: it shows that book, flags, points and world stay the same for both. Two who act are H12's test players.

The reviewer read the fixes too: `within` behaves as before, no blocker. Its four notes: a third tree's crown hung in the air beside the pit (fixed, with a test), a print left in a test (removed), the second
lamp test did not look into the bags (it does now), a comment (reworded). At the Thorn Heart a low layer of leaves round the felled trees stays: it looks like undergrowth.
