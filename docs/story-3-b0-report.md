# Story 3, second half, B0 report: the full story beside the first half

Plan: `docs/story-3-half-2b-plan.md`, section "B0". Branch `claude/project-thread-u3guzo`. Package 1 of the chain of part B; it brings the plan to `main` too.

## In short

- `story-3-full` exists beside `story-3` and plays exactly like it: only id, name and `listed` differ. It is built from the first half's own data, so a change there arrives by itself. The players do not see it: it is on no menu.
- There is one table for the numbers a finding of the owner may turn (`HALF2`), so far with one value, and a test that every value can be turned and names the sentences that say it.
- A count says for every place, stage and time of day how many hostile creatures want to be awake. **No place of the first half exceeds the cap; the most is 11 of 16.**
- The three quarantined tests are cured and out of the quarantine.
- The players see no change: no new place, text, rule, constant or save format.

## What was built

How it works: `docs/story-3-details-2.md`, "The full story beside the first half (B0)".

1. **The three tests.** Causes and cures: below.
2. `src/story/story3/half2/full.ts` (`fullStory`, `swapById`, `REPLACED`), `values.ts` (`HALF2`); the story last in `STORIES`, unlisted.
3. `src/testing/storyDiff.ts` and `half2/full.test.ts`: the comparison with `story-3`.
4. `src/testing/awakeCount.ts`, `storyStages.ts` and `half2/awake.test.ts`: the count.
5. `HalfPlayer`, `runHalf`, `runPair` and `playedAsPair` take the story; `src/bot/fullStory.slow.test.ts`; lab scenario `story-3-full`; `scripts/storyRun.ts --story story-3-full`.
6. `docs/story-3/playtest.md`, `docs/story-3-details-2.md`, the storybook.

### The three tests

| Test                                      | Cause                                                                                                                                                                                 | Cure                                                                                                                                   | Repeats  |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| `e2e/helpLanguage.spec.ts`, AC7.4 (world) | after a screen was closed the walk went on before the pointer was locked again, so the game paused under it                                                                           | `playsOn` (`e2e/germanWalk.ts`) waits for the lock or the pause and plays on; all three walks use it                                   | 20 of 20 |
| `e2e/piStorage.spec.ts`, AC-B7            | the block that marks the world lay in the neighbour chunk when the player stood in a chunk's last column; the test then waited for a store of the wrong chunk                         | `mark` (`e2e/piSite.ts`) stays in the player's own chunk; `e2e/worldMenu.spec.ts` had a copy with the same fault and uses this one now | 20 of 20 |
| `e2e/padSoak.spec.ts`, Part B             | two causes: the random pad changed the language on the start screen, which loads the page again and ends the run; and whether it reached all four tabs hung on the pace of the frames | the language rows are hidden from it; between the random frames LB or RB is pressed until each of the four tabs has shown              | 20 of 20 |

Repeat runs: 52190474097 (all three; the first two 20 of 20, `padSoak` 19 of 20 with only the first cure), 52191957789 (`padSoak`, 20 of 20, before the review changed its cure) and 52194128971 (`padSoak` with both).

## Acceptance criteria

| AC    | Result | Where                                                                                                                                                                                                                                                                                                       |
| ----- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC0.0 | met    | `npm run check`, `npm run build` without warnings; `pin.test.ts`: only a comment changed, its values are untouched and green; `SAVE_FORMAT_VERSION` 10; `checkStory` clean (`check.test.ts` on every entry); no new spec; no new text for a player except the name of the unlisted story, in both languages |
| AC0.1 | met    | `src/story/story3/half2/full.test.ts`: `storyPin` differs in `id`, `name`, `listed` only                                                                                                                                                                                                                    |
| AC0.2 | met    | the same file: a sign, a rule, a camp and a template changed on a copy of `story-3` arrive in `fullStory`                                                                                                                                                                                                   |
| AC0.3 | met    | `src/story/story3/half2/values.test.ts`                                                                                                                                                                                                                                                                     |
| AC0.4 | met    | `src/story/story3/half2/awake.test.ts`: nothing above 16 at any of seven stages, by day and by night; a made-up camp of six beside the yard turns it red and is named; the same crowd in the real simulation leaves the third camp asleep. **No place of the first half to name**                           |
| AC0.5 | met    | `src/bot/fullStory.slow.test.ts`: seeds 1 to 3 alone and as a pair reach the morning; `scripts/storyRun.ts --story story-3-full` with one run a player: all through                                                                                                                                         |
| AC0.6 | met    | the table above; `tests/quarantine.json` is empty                                                                                                                                                                                                                                                           |

## Decisions and deviations

- **`story-3-full` is called "The Second Hand (test)"** / "Die zweite Handschrift (Test)", so that nobody who finds it by the developer switch takes it for the real one.
- **`HALF2` begins with `sleepPart` alone.** A value enters with the package that uses it (plan, section 5, "Built in"): a number nobody reads could not be tested by turning it.
- **`sleepPart` is by default the first half's constant.** Turned there, both stories follow; turned in `HALF2`, only the full one.
- **`REPLACED` names what differs or is gone,** not what is new: else every new sign would need a line in two places.
- **The players' end is the first half's last task,** not "no chapter open": when chapter 8 comes, the first half's bots still end at the morning.
- **The count looks at points of the map, one a block, for one player.** It does not play. It counts by `CAMP_WAKE_RADIUS`; with the larger radius up to which packs stay awake the most is 11 too.
- **Two places nobody must win** (the oak's yard, the Thorn Heart) count as standing at all stages: the worst case.
- **The storybook's hint about the rows** reads "One has fewer cups and longer dark, one more cups and shorter dark": with one cup against two, "few" and "many" were no longer true, and these words hold for any setting of the rows. It is not built yet; B5a takes it over.
- **The storybook's table of fights** has A6's measured numbers for the Hall instead of the assumed ones.
- **The section "The Count Yard (1a)" moved** from `src/story/story3/CLAUDE.md` to `docs/trial-details.md` word for word, so that the pointer to the second half fits below the file's target.
- **No browser test of its own:** the story has nothing new to show; the lab scenario and the developer list are covered by `e2e/lab.spec.ts` and `e2e/story.spec.ts`.

## Constants and feel values

None in `src/game/config.ts`. `HALF2.sleepPart` = `STORY3_SLEEP_PART` (1/2).

## Review

An independent reviewer (a sub-agent that saw only the plan's section and the diff) found no blocker. The fixes are in the commit "story: the full story after its review".

| No. | Severity   | Finding                                                                                                                                                                     | Settled                                                                                                                                                     |
| --- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | should fix | `padSoak` Part B opened the tabs by clicks of its own, so "all four tabs were driven" no longer showed that the controller reaches them                                     | Fixed: from each eighth of the run on, LB or RB is pressed until the next tab shows. Every tab in the report is reached by the controller; 20 repeats again |
| 2   | should fix | The comparison took lists without ids (`levers`, `newest`, `campsKeepOut`, …) as one block: a new entry was red, and a line in `REPLACED` would then have hidden a lost one | Fixed: levers go by their marker, the others entry by entry (`newest #3`); a test for both ways                                                             |
| 3   | note       | `version: 1` was fixed: a finding that raises `story-3`'s version with `news` or `resettle` would have failed the check of the full story                                   | Fixed: the version is the first half's (1 today, as planned); a test with version 2                                                                         |
| 4   | note       | `sleepPart` covers a part written into the first half's rules instead of the constant                                                                                       | Stays: the plan makes the constant its default, and the constant is the only place where the first half says it. Written into `docs/story-3-details-2.md`   |
| 5   | note       | The storybook lacked "Merrin's third camp stands inside the crown's box"                                                                                                    | Fixed, section 2                                                                                                                                            |
| 6   | note       | The count takes conditions other than flags, beaten camps and time for false without a word                                                                                 | Fixed: `unanswered` names them, and a test keeps the list empty                                                                                             |

## The tests of this session

- `npm run check` and `npm run build`: green, no warnings, on the final state.
- `npm run affected`, once, on the state before the review's fixes: unit files green, 54 of 55 browser tests. The one red (`german.spec.ts`, AC2.3) logged only the container's "GPU stall due to ReadPixels", because `MC_CONTAINER_GPU_STALL=1` was not set; with it 3 of 3 green.
- After the fixes: the unit files of `half2/`, and `padSoak` Part B three times here; its 20 repeats: above.
- What the gate defers runs once on the branch; the run stands in the pull request.

## The nightly at the start

The issue "Nightly status" named `311298b`, the head of `main`, green in all tiers (run 51989328438). GitHub calls that run failed only because of the quarantined `padSoak`. No dispatch was needed.

## Known issues

- The count sees one player. Two players far apart wake two neighbourhoods under one cap; today both together stay below it only because the first half has few packs.
- `scripts/storyRun.ts` was tried in the full story with one run a player, not with the 220 of a measurement: the story is the same as `story-3`, whose tables stand in `docs/story-3-h12-report.md`.

## For the Pi side

Nothing to do.

## Handover

- **For every package:** new entries through `swapById` in `fullStory`; what replaces or drops one of the first half needs a line in `REPLACED`; new flags that place camps or dark areas need a stage in `STORY3_STAGES`; a new number a finding may turn goes into `HALF2` with a turned
  setting and its number words. `docs/story-3-details-2.md` says how.
- **For B1:** the first new entry ends "only id, name and `listed` differ" in `full.test.ts`: replace that expectation by the fields that may differ then, and keep the comparison through `REPLACED`.
- **For B4 and B5a:** packs go to sleep only beyond 64 blocks (`CAMP_SLEEP_RADIUS`) but wake at 48, so who comes from one pack to the next may still hold the first one's places. Ask `crowds` with both radii.
- **Next free ids** as after A6: actions 37, blocks 42.

## If the owner finds otherwise

| Finding                                                  | Value                                                                                         | What must run again                                                                                                        |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Sleep carries too far (or too little) in the whole story | `STORY3_SLEEP_PART` in `src/game/config.ts`, a first-half finding: the pin changes in `rules` | the sentence `rules sleep part` in both languages (`values.test.ts` names it); `scripts/storyRun.ts`, `scripts/homeRun.ts` |
| … only in the second half's story                        | `HALF2.sleepPart`                                                                             | the same sentence; `scripts/storyRun.ts --story story-3-full`                                                              |
