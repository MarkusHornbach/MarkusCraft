# Story 3, second half, B2 report: the Delve

Plan: `docs/story-3-half-2b-plan.md`, section "B2". Branch `claude/story-3-half-2b-b2`. Package 3 of the chain of part B.

## In short

- In `story-3-full` chapter 8 can be finished. Behind the Delve lies the Long Gallery: three runs of nine dark steps between lamps that a player lights, then the dark ore hall with iron, coal and Merrin's second camp. With the sword the chapter ends, and the player stands at level 6.
- Whoever wants to pass the gallery by digs down from above and lands in the same dark hall.
- Test players finish it both ways, and two in a room together. With 28 health and six pieces of food a careful player always comes out; without food 93 of 100 die on the way back.
- The built gallery costs what A6's plain one cost: 20.7 health in and 11.7 out, against 19.4 and 11.5.
- `story-3` itself is unchanged.

## What was built

How it works: `docs/story-3-details-2.md`, "The Delve (B2)".

1. **The row:** `src/story/story3/half2/row.ts` draws lanes, lights and niches from "so many runs of so many dark steps"; A6's plain hall now uses it too.
2. **The gallery:** `half2/gallery.ts`; `half2/delve.ts` opens the wall in the mouth into a chamber with two keepers' lamps.
3. **The ore hall:** `half2/oreHall.ts`.
4. **Chapter 8:** the task and its hints are B1's; new are Merrin's second camp with its stone in both languages (`half2/voicesDelve.ts`), the ground that opens, and the map narrowing to the gallery.
5. **The players:** `src/testing/ironRun.ts`, alone both ways and as a pair.
6. **Measuring, lab, browser:** `scripts/hallRun.ts --real gallery`, lab scenarios `story-3-gallery` and `story-3-ore`, `e2e/story3Gallery.spec.ts`, pictures by `scripts/trialViews.mjs`.

## Acceptance criteria

| AC    | Result | Where                                                                                                                                                                                                                |
| ----- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC2.0 | met    | `npm run check` and `npm run build` without warnings; pin untouched; `SAVE_FORMAT_VERSION` 10; `checkStory` clean; texts in both languages; `src/bot/fullStory.slow.test.ts` green; the pair in `half2/iron.test.ts` |
| AC2.1 | met    | `half2/row.test.ts` for 4, 6, 7 and 9 steps; `half2/gallery.test.ts` for six built rows, lit cup by cup, and every niche's walls                                                                                     |
| AC2.2 | met    | `half2/iron.test.ts` (gallery, five beginnings; pair, three), `half2/ironAbove.slow.test.ts` (from above, five)                                                                                                      |
| AC2.3 | met    | `half2/ironAbove.slow.test.ts` and the table below                                                                                                                                                                   |
| AC2.4 | met    | `half2/gallery.test.ts`; the guest alone with the host 200 blocks away in `src/net/delveNet.test.ts`                                                                                                                 |
| AC2.5 | met    | `half2/iron.test.ts`: 340 points before the first ingot, 350 with the first ingot and the first sword, 390 with the task: level 6                                                                                    |
| AC2.6 | met    | `half2/gallery.test.ts`: every floor cell of the gallery refuses a torch but the cups; every floor cell of the hall is free, and a torch was set on a seventh of them                                                |
| AC2.7 | met    | `e2e/story3Gallery.spec.ts`; the pictures' verdicts below                                                                                                                                                            |

### The numbers (AC2.3)

`npx vite-node scripts/hallRun.ts -- --real gallery`, seed 1346, 40 runs a line, in with a stone sword, out with the iron one:

| Player        | Start              | Health lost in |  Out | Died on the way out | Plain gallery, in / out |
| ------------- | ------------------ | -------------: | ---: | ------------------: | ----------------------: |
| careful       | 28 health, 6 food  |           20.7 | 11.7 |                 0 % |             19.4 / 11.5 |
| careful       | 28 health, 3 food  |           20.7 | 11.7 |                 0 % |                         |
| careful       | 28 health, no food |           20.8 |  9.0 |                93 % |             19.4 / 10.3 |
| hasty         | 28 health, 6 food  |           21.0 | 11.6 |                 0 % |                         |
| never strikes | 28 health, 6 food  |           26.5 | 25.8 |                 0 % |                         |
| never strikes | 28 health, 3 food  |           26.5 | 21.5 |               100 % |                         |

Of the careful nobody died on the way in.

### The pictures

Software WebGL, looked at by the session; no reference pictures were added.

| Place                      | Verdict                                                                 |
| -------------------------- | ----------------------------------------------------------------------- |
| Gallery, dark              | Good: only eyes, and light from the mouth behind                        |
| Gallery, torch in the hand | Good: bricks and the Murklings show                                     |
| A cup, cold and lit        | Good: a dark ring in the floor under a rib of wardstone; found at once  |
| Gallery, lit               | Good: a row of lit frames; the way back reads itself                    |
| A niche                    | Good: a dark opening beside the lane                                    |
| Ore hall, dark             | Good: eyes and a dead lamp, nothing else                                |
| Ore hall, lit              | Good: columns, orange iron and coal; the camp and its words can be read |
| The map inside             | Good: the lane with its corner and three niches, nothing else           |

## Decisions and deviations

- **The gallery turns once,** from the tunnel's end to x 148, because it must keep clear of the natural shaft beside the mouth.
- **The first light is two lamps, not one.** One keepers' lamp gives 12, less than a torch; the two light just as far as a cup.
- **The chamber behind the mouth is drawn by `shaft`,** because two placements may not overlap.
- **A row may be 64 steps long at most** (`GALLERY_LONGEST`): four runs of nine do not fit.
- **The gallery's protected area is not secret:** the plan wants its outline on the map.
- **Merrin's second stone is cut into the rock wall.** Free in the hall its top was a place of its own for a Murkling, and only three of six were awake.
- **The words in the ore hall are protected with the block below,** as every inscribed stone; the rest of the hall belongs to the player.
- **Merrin's camp is ashes in a ring of stones:** no fire burns there and nobody rests there before a player builds one.
- **`story-3-gallery` starts with the gap bridged** and a fire at the shaft's foot, so that who dies is back at once.
- **The measured gallery runs without the story's triggers** (`still`): none of them lies there, and they took most of the time.
- **No new stage in `STORY3_STAGES`:** the new dark areas depend on no flag, so every stage counts them.

## Constants and feel values

| Value                 | Setting                  | Why        |
| --------------------- | ------------------------ | ---------- |
| `HALF2.gallery.row`   | 3 runs of 9              | the plan's |
| `HALF2.packs.gallery` | 6 (`MURKLING_AWAKE_MAX`) | the plan's |
| `HALF2.packs.oreHall` | 6                        | the plan's |

None in `src/game/config.ts`.

## Review

An independent reviewer (a sub-agent that saw only the plan's section and the diff) found no blocker. The fixes are in the commit "story: the Delve after its review".

| No. | Severity   | Finding                                                                        | Settled                                                                                                     |
| --- | ---------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| 1   | should fix | the pair's guest stood in the host's place, so hardly anything bit it          | Fixed: it comes half a second behind, is bitten and eats; the test asks for at least three bites and a meal |
| 2   | should fix | rows of 65 and 66 steps were accepted but gave a broken story                  | Fixed: 64 at most; the longest row is tested as built, a longer one is refused                              |
| 3   | should fix | `gallery.test.ts` repeated the row's numbers                                   | Fixed: it reads `HALF2`                                                                                     |
| 4   | should fix | the test of AC2.3 did not count the share of runs with a death                 | Fixed: `GalleryLine.died`, and both limits use it                                                           |
| 5   | note       | the lab scenarios repeat values                                                | Fixed: the bridge reads `HALF2.delve.gapWide`; fire, torches and the start are held by tests                |
| 6   | note       | fire in the ore hall was tested at one cell                                    | Fixed: a seventh of the floor by hand, all of it by its protection                                          |
| 7   | note       | the 350 points were computed, not observed                                     | Fixed: the points before the first ingot are read (340); two first crafts bring 350                         |
| 8   | note       | the browser test only counted the map's boxes and left out the gallery's stone | Fixed: every box is compared in place and size; both stones are read in both languages                      |
| 9   | note       | a comment in `trialViews.mjs` stood over the wrong function                    | Fixed                                                                                                       |

## The tests of this session

- `npm run check` and `npm run build`: green, no warnings, on the final state.
- `npm run affected`, once, on the state before the review's fixes: 34 slow and solo unit files and 179 browser tests, all green.
- After the fixes: `e2e/story3Gallery.spec.ts`, `src/bot/fullStory.slow.test.ts`, `half2/ironAbove.slow.test.ts` and `src/testing/hallRun.slow.test.ts`, green.
- What the gate defers runs once on the branch; the run stands in the pull request.

## The nightly at the start

The issue "Nightly status" named `0e8d9e8` (green), older than `main`'s head `bb010b2`. A run was dispatched on the head: 52206282534. It was red in one browser test and green in all other tiers.

The red one is `e2e/padSoak.spec.ts`, Part B: the random controller never showed the tab "Map". It is a fault of the test, not of the game or of a part of the chain's game code: B0 had mended this test, but it still looks for the last tab only while the random walk happens to stand in the inventory. It is back in the quarantine with cause and cure (`tests/quarantine.json`); this package does not mend it.

## Known issues

1. With a render distance of 4 chunks or less the far end of the gallery shows a patch of sky until one is nearer: those chunks are not loaded yet. At 8 it does not.
2. Between the Works and the Delve, while the yard still stands, three or four packs may want to be awake at once if one runs from one to the next: 17 for 16 places. The last one waits until another sleeps.

## For the Pi side

Nothing to do.

## Handover

- **For B3:** the gallery and the hall hold no stop of the fire road. A fire at the shaft's foot is the player's own.
- **For B4b and B7:** `npx vite-node scripts/hallRun.ts -- --real gallery`; the next place gets a line in `REAL_UNITS` (`src/testing/hallTables.ts`).
- **For B5a:** `row.ts` draws the Hall's rows; `nicheBeside` throws where a niche has no room. Nothing in a dark area may stand free with a top that cannot be stepped on to.
- **For B6a and later:** `playIron` ends where it began, with the sword.
- **Next free ids:** actions 37, blocks 42.

## If the owner finds otherwise

| Finding                             | Value                                                                         | What must run again                                                                                                                                                                                   |
| ----------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The gallery is too long or too hard | `HALF2.gallery.row` (steps 6 or 7, runs 2), or fewer in `HALF2.packs.gallery` | `half2/gallery.test.ts`, `iron.test.ts`, `ironAbove.slow.test.ts`, `values.test.ts` (it names the stone's sentence about three cups), `e2e/story3Gallery.spec.ts`; the lab's torches of `story-3-ore` |
| The gallery is too easy             | `HALF2.gallery.row`, up to 64 steps in all                                    | the same                                                                                                                                                                                              |
| The ore hall is too hard from above | `HALF2.packs.oreHall`                                                         | `half2/gallery.test.ts`, `src/net/delveNet.test.ts`, `ironAbove.slow.test.ts`                                                                                                                         |
| Too little iron                     | the plan in `half2/oreHall.ts`                                                | `half2/gallery.test.ts`                                                                                                                                                                               |
