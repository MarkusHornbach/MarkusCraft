# Story 3, second half, B1 report: the land opens

Plan: `docs/story-3-half-2b-plan.md`, section "B1". Branch `claude/story-3-half-2b-b1`. Package 2 of the chain of part B.

## In short

- In `story-3-full` the stones over the Delve and in the Gate Court are gone. A stair of 32 steps goes down the shaft, the tunnel's fallen floor is a gap of six blocks that a player bridges, and the tunnel ends at a wall with Merrin's stone: the gallery is B2's.
- The broken road may be bridged. A fire burns in a bowl before the wheel tower.
- Chapter 8 opens after the eight stones, with the iron recipes, the iron and the chests on the map, and the Delve's own mark.
- A world saved in the first half opens in it with everything it had. Who stood on the stones is set beside them.
- `story-3` itself is unchanged (`pin.test.ts` untouched and green); the players see none of this before B10.

## What was built

How it works: `docs/story-3-details-2.md`, "The land opens (B1)".

1. **Shaft and stair:** `src/story/story3/half2/delve.ts`; `wheelTower` and `gateCourt` in `src/story/story3/later.ts` can now be drawn open.
2. **Tunnel, gap, mouth:** the same file, the gap from `HALF2.delve`.
3. **Bowl, areas, map mark:** the same file; the fire bowl always burns.
4. **Court and broken road:** `half2/opening.ts`.
5. **Chapter 8, unlocks, texts:** `half2/book.ts`, `half2/voicesDelve.ts` (five signs, two languages), the lines in `REPLACED`.
6. **Saved worlds, scenario, browser:** `half2/savedWorlds.test.ts`, `src/testing/fullAsNext.ts`, lab scenario `story-3-delve`, `e2e/story3Delve.spec.ts`; pictures by day and night with `scripts/trialViews.mjs`, looked at by the session.

## Acceptance criteria

| AC    | Result | Where                                                                                                                                                                                                                                                                                     |
| ----- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1.0 | met    | `npm run check` and `npm run build` without warnings; pin untouched; `SAVE_FORMAT_VERSION` 10; `checkStory` clean; texts in both languages, their fit in `e2e/german.spec.ts`; a pair in `delve.test.ts`; `src/bot/fullStory.slow.test.ts` (the first half's players) in the deferred run |
| AC1.1 | met    | `half2/delve.test.ts`: five beginnings, tower to mouth and back by the stair; the only blocks set are the bridge; nobody loses a point                                                                                                                                                    |
| AC1.2 | met    | the same file: every cell of shaft, near tunnel, gap, court and road walks out; beyond the gap one drops into it at no cost and walks out from there                                                                                                                                      |
| AC1.3 | met    | `half2/savedWorlds.test.ts`                                                                                                                                                                                                                                                               |
| AC1.4 | met    | `half2/delve.test.ts`                                                                                                                                                                                                                                                                     |
| AC1.5 | met    | `half2/delve.test.ts`                                                                                                                                                                                                                                                                     |
| AC1.6 | met    | `e2e/story3Delve.spec.ts`                                                                                                                                                                                                                                                                 |

## Decisions and deviations

- **The steps are planks,** as in the keepers' other shafts, and can be dug like everything else in the shaft. The tower above them cannot.
- **The old lift hangs halfway** in the shaft. Without it a slip at the rim would be a fall of 33 blocks and always deadly; with it the longest is 18 and costs 14 of 20.
- **The rim has a gap** on the slate's side, so that the stair begins where one reads.
- **The gap is a value** (`HALF2.delve.gapWide`, `gapDeep`), which the plan's section 5 does not list: its depth decides whether a fall costs anything.
- **The areas `kept-delve` and `kept-broken-road` stay without protection.** They also keep caves filled and camps out; dropping them would change the ground.
- **Merrin's stone at the broken road and the block under it are protected,** as every other inscribed stone.
- **The court's slate already has its full words,** although nobody stands there before B4: "Six feet stand" is not yet true. B4 makes it so or changes it.
- **The sword task (1801) is here,** because a chapter needs a task. B2 brings the others. It counts whatever place the iron comes from.
- **No ending in the full book until B6a.** The first half's ending would now be false.
- **`resettle` and `news` are functions of a version:** a story at its first version may not have them (`checkStory`). The tests run them as version 2 of `story-3`.
- **No new stage in `STORY3_STAGES`:** the package brings no camp and no dark area.
- **`german.spec.ts`, walk `story3`, now measures the German texts of the full story too;** it closes the guide panel between the two stories, because an open panel hides the notices.

## Constants and feel values

| Value                    | Setting | Why                                                      |
| ------------------------ | ------- | -------------------------------------------------------- |
| `HALF2.delve.gapWide`    | 6       | the plan's; a jump does not reach, six stones do         |
| `HALF2.delve.gapDeep`    | 4       | the deepest fall that costs nothing (`FALL_FREE_BLOCKS`) |
| `DELVE_FLOOR` (no value) | y 20    | fixed: the gallery's level, on which B2 to B6 lie        |

None in `src/game/config.ts`.

## Review

An independent reviewer (a sub-agent that saw only the plan's section and the diff) found no blocker. The fixes are in the commit "story: the Delve after its review".

| No. | Severity   | Finding                                                                                        | Settled                                                                                                                       |
| --- | ---------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 1   | should fix | who was saved where the stone beside the fire bowl stands now would wake with the head in it   | Fixed: bowl and stone have a `resettle` area; two more cases in `savedWorlds.test.ts`                                         |
| 2   | note       | the longest fall is 18 blocks, not 16 as a comment said, and the test did not begin at the rim | Fixed: the test falls from the rim and compares the damage with full health. Who is hurt already can die of it: known issue 1 |
| 3   | note       | a test repeated the gap's numbers                                                              | Fixed: it reads `HALF2`                                                                                                       |
| 4   | note       | `HALF2.delve` was not frozen                                                                   | Fixed                                                                                                                         |
| 5   | note       | the gap as a value is not in the plan's list                                                   | Named above                                                                                                                   |
| 6   | note       | a comment in `pipeline.test.ts` stood over the wrong line                                      | Fixed                                                                                                                         |

## The tests of this session

- `npm run check` and `npm run build`: green, no warnings, on the final state.
- `npm run affected`, once, on the state before the review's fixes: 34 slow and solo unit files green, 70 of 72 browser tests. The two red ones (`german.spec.ts`, AC3.2, walk `story3`) were this package's own change to the test: the texts of the second story were measured behind the
  first one's open guide panel. Both stories go through in one pass now; the six walks with stories are green.
- `e2e/story3Delve.spec.ts`: the way down on foot three times in a row, green.
- `src/bot/fullStory.slow.test.ts` (the first half's players in the full story): green here.
- What the gate defers runs once on the branch; the run stands in the pull request.

## The nightly at the start

The issue "Nightly status" named `311298b` (green), older than `main`'s head `0e8d9e8`. A run was dispatched on the head: 52197987634, green in all tiers.

## Known issues

1. A fall from the rim onto the old lift costs 14 points: deadly for somebody who has 14 or fewer.
2. One saved exactly on the paving where the rim now has its gap drops one block on loading; that costs nothing.
3. The court is empty and its slate speaks of six who stand there (until B4).

## For the Pi side

Nothing to do.

## Handover

- **For B2:** the wall in the mouth is `shaft`'s, two thick (z −48 and −47, marker `shaft.mouth`, protected by `delve-fixed`). Open it by drawing it otherwise, and take its marker out of `DELVE_AREAS`. North of it the ground is still `kept-gallery`. Chapter 8 exists with task 1801; `fullBook` takes the others. The way there
  for players of tests: `walkDelve`.
- **For B3:** the bowl is marker `delve-bowl.fire`; it is no stop of the fire road yet.
- **For B4:** the court's floor is y 48, not y 56 as the plan's section says; the slate's words wait for the six.
- **For B6a:** the full book has no ending.
- **For B10:** `openingResettle(version)` and `openingNews(version)` go into `story-3`; `FULL_AS_NEXT` already plays that.
- **For every package with a new block on open land:** somebody may be saved there (finding 1): a `resettle` line.
- **Next free ids:** actions 37, blocks 42.

## If the owner finds otherwise

| Finding                                       | Value                                                     | What must run again                                                |
| --------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------ |
| The gap is too wide (or too narrow)           | `HALF2.delve.gapWide`, up to 7                            | `half2/delve.test.ts`, `values.test.ts`, `e2e/story3Delve.spec.ts` |
| Falling into the gap should hurt (or is deep) | `HALF2.delve.gapDeep`; above 4 it costs points            | the same                                                           |
| The way down is too long                      | none: 33 blocks in 32 steps is already the shortest stair | a decision: the gallery, the Hall and the court lie on this level  |
| A slip in the shaft is too hard               | a second lift, `shaft` in `half2/delve.ts`                | `half2/delve.test.ts`                                              |
