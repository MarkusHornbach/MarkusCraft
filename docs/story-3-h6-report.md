# Story 3, first half, H6 report: tools 2, lessons and notices

Plan: `docs/story-3-half-1-plan.md`, section 6, "H6". Branch `claude/story-3-half-1-h6`. Package 6 of 14 of the chain.

## In short

- After a death a player hears what it cost and then one lesson; each line at most twice in a world.
- Notices follow each other on the notice line instead of covering each other, in every world.
- Heartwood, the first use of each kind of fire and the unused bowl at the Waygate say what to do; the crosshair says "Burn heartwood".
- The trial has all of it (version 10). No save format change.

## What was built

How it works: `docs/story-3-details.md`, "Lessons and notices".

1. `NoticeQueue` replaces `TimedNotice`.
2. What a death remembers, the lessons, the first loss of food.
3. and 4. Heartwood, fires and food, alone and in a room.
4. Browser tests; the trial measured again.

## Acceptance criteria

| AC    | Result | Where                                                                                                                                          |
| ----- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| AC6.1 | met    | `src/story/lessons.test.ts`                                                                                                                    |
| AC6.2 | met    | `src/game/noticeQueue.test.ts`                                                                                                                 |
| AC6.3 | met    | `src/actions/fireNotices.test.ts`, `src/actions/bodyRules.test.ts`                                                                             |
| AC6.4 | met    | `src/net/tellNet.test.ts`                                                                                                                      |
| AC6.5 | met    | `e2e/storyTools3.spec.ts`                                                                                                                      |
| AC6.6 | met    | `scripts/trialRun.ts`, 40 runs: all five players 40 of 40; unprepared with a pickaxe at the first try won 0 %; dark by day costs a median of 3 |

## Decisions and deviations

- **The hint "Protected area" is not queued.** It is a state, not news: it shows only while no notice does, as the pickup line does. Queued, it would hold back
  the answer to a lever or a sign by up to 2.5 s, also in Stories 1 and 2.
- **A later notice can be up to 2.5 s late.** That is the plan's rule. Three browser tests (the home's midnight, the second death of `bodyRules`) now step past it.
- **The order of a row with two lines** (a Snarlstump, weapon in hand): line 1, line 2, line 1, line 2, then silence.
- **Which row counts** if two fit: no weapon, then weapon not held, then closed ground with one fallen, then the weapon-in-hand row. Only one row is taken: a
  row said twice is silence, not the next row's turn.
- **A fixed bowl or a campfire:** a placed block is a campfire of one's own, every other fire a bowl.
- **"Where one wakes"** is said once per kind in a world (flags `fire.wake-bowl`, `fire.wake-camp`), and the first heartwood once in a world, to the player who has it.
  In a room the second player hears neither.
- **The unused bowl** is told within 6 blocks. In the trial that is at the start, which stands beside it.
- **German texts** are new and were not seen on a screen; the story's tests check their limits and writing rules.
- **Test stories** that look at other things (`kit-home`, `kit-dark`) use Story 3's fed fire without these notices.
- **The first heartwood** goes to everyone who has it at that moment.
- **A bot bug fixed** (not caused here; `main` fails the same way): making room for a station it dug a protected block, so night run 19 of the trial never finished.

## The nightly at the start

`main` (`8546432`): dispatched, run 51483522718, green.

## Feel values chosen as constants

`NOTICE_QUEUE_MIN_MS` 2500 and `NOTICE_QUEUE_MAX` 4 (the plan's), `LESSON_SAYS` 2, `FIRE_NEAR_BLOCKS` 6, `FIRE_NEAR_HEIGHT` 3.

## Measured performance

No hot path changed: the new step looks at each player's flags and, until the first heartwood is told, at its 36 slots.

## The tests of this session

`npm run affected` once: the related slow and solo unit files and 86 browser tests, green. It ran before the review's fixes; after them `npm run check`, `npm run build`,
the night run 19 and the specs of what the fixes touch ran again, and the gate runs the final state.

The gate deferred 283 tests. Their first run on the branch (run 51496285454) had two failures, both from this part, fixed here: the German `foodFirst` notice did not fit a
640 × 360 phone (shortened), and `story1.spec.ts` did not wait for a queued notice. The run of the final head is linked in the pull request.

## Known issues

- None known.

## For the Pi side

Nothing to do. (`sync/status.md` was not read: that repository is not among this session's.)

## Suggestions for the next package

H7 places the shore: its bowl needs no new code for "where one wakes"; `FireRules.near` names one bowl (`gate.fire`).

## Handover

- **Words after a death:** `StoryRules.lessons` (`STORY3_LESSONS`); a new line needs a `LessonId`, a `lesson.<id>` entry in `TELLS` and its German text.
- **Notices:** `NoticeQueue`; `TellPlace` `'lesson'`. **Flags:** `lesson.<id>.1/.2`, `food.lost-said`, `fire.piece-said`, `fire.wake-bowl`, `fire.wake-camp`,
  `fire.near-used`, `fire.near-said`.
- **From here on places need no engine work** (the plan's words). A story that wants another bowl to be told of changes `FireRules.near`.

## Review

One independent review of the whole diff before the pull request: no blocker, two "should fix", two notes. The reviewer ran the 40 trial runs itself: AC6.6 met.

1. **Should fix: in a room only the first of two players heard of the heartwood,** and the other also lost the old hint. Fixed: everyone who has it at that moment hears it (a
   shared kill gives it to all strikers at once); `tellNet.test.ts`, `shareNet.test.ts`. Somebody who gets its first piece later hears nothing: once in a world, as the old
   hint was. The same holds for "where one wakes": once per kind in a world, the counter the plan's flags can hold. Both stay as decided.
2. **Should fix: the "Protected area" hint could be lost** while a notice held the line. Fixed: it waits and shows once the line is free, while the player is still inside.
3. **Note: the English of `foodFirst` and of the lessons had no length check.** Fixed in `checkStory`.
4. **Note: the bot change is outside the plan and had no test.** Kept: AC6.6 needs it and the nightly was not red from it. A test for night run 19 is in `trial.slow.test.ts`.
