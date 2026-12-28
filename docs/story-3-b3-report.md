# Story 3, second half, B3 report: Before the Tor

Plan: `docs/story-3-half-2b-plan.md`, section "B3". Branch `claude/story-3-half-2b-b3`. Package 4 of the chain of part B.

## In short

- In `story-3-full` chapter 9 can be played. Six pieces of food in one chest at home join the fire bowls of Lowfire, the Waygate and the wheel tower; whoever uses one chooses another.
- At that moment, at home, chapter 10's page opens and says that the gate can wait until one has slept.
- Test players go every way between the three bowls, alone and as two in a room. From the wheel tower, the Waygate and the foot of the shaft one is home in at most 18.4 seconds; from the ore hall it takes 41.8.
- Who skips everything optional stands at 395 points and level 6.
- `story-3` itself is unchanged.

## What was built

How it works: `docs/story-3-details-2.md`, "Before the Tor (B3)".

1. **Stores and task:** `src/story/story3/half2/road.ts` (triggers, stops), `half2/book.ts` (chapters 9 and 10, tasks 1901 and 2001), `HALF2.stores` and `HALF2.road`.
2. **The road:** three stops; what a world of the first half already knows.
3. **Words:** `half2/voicesRoad.ts`: the task, the notice, the newest words of the iron and of the road, two chapters, in both languages.
4. **Players:** `src/testing/roadRun.ts`, alone and as a pair.
5. **Lab and browser:** scenario `story-3-stores`, `e2e/story3Road.spec.ts`, a stop of the German walk.

## Acceptance criteria

| AC    | Result | Where                                                                                                                                                                                                                         |
| ----- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC3.0 | met    | `npm run check` and `npm run build` without warnings; pin untouched; `SAVE_FORMAT_VERSION` 10; `checkStory` clean; texts in both languages; `src/bot/fullStory.slow.test.ts` green; the pair in `half2/roadWalk.slow.test.ts` |
| AC3.1 | met    | `half2/road.test.ts`; `half2/values.test.ts` with `stores` 4 and another road                                                                                                                                                 |
| AC3.2 | met    | `half2/roadWalk.slow.test.ts`: six journeys alone, six each as two; ways home below                                                                                                                                           |
| AC3.3 | met    | `half2/savedWorlds.test.ts`: two saved worlds of the first half                                                                                                                                                               |
| AC3.4 | met    | `half2/roadWalk.slow.test.ts`: 390 points with the sword, 395 with the stores                                                                                                                                                 |
| AC3.5 | met    | `half2/savedWorlds.test.ts` (saved and loaded), `half2/roadWalk.slow.test.ts` (a minute at the bowl by day), `half2/road.test.ts` (the night)                                                                                 |
| AC3.6 | met    | `e2e/story3Road.spec.ts`                                                                                                                                                                                                      |

### The ways home (AC3.2)

Player time from there to the bowl at home, by the road, with the journey itself:

| From                                 | Beginnings | Longest |
| ------------------------------------ | ---------: | ------: |
| 8 to 24 blocks round the wheel tower |          8 |  10.3 s |
| 4 to 24 blocks round the Waygate     |          8 |  11.3 s |
| the foot of the shaft                |          1 |  18.4 s |

The plan's "Delve" is read as the stop of that name with its shaft. Deeper down the way on foot to the bowl is longer, and the criterion's 20 seconds do not hold there: 25.6 s from the gallery's mouth, 41.8 s from the ore hall's door past lit cups (measured once each, not held by a test).

### The pictures

Software WebGL, looked at by the session; no reference pictures were added. Chapter 10's page and the list of bowls in German, by mouse and by touch: both good, every line fits.

## Decisions and deviations

- **The road opens at home only, and only after the sword.** Food laid by earlier counts, but the moment comes when chapter 9 is open and somebody is at home: there chapter 10's page is a place to stop.
- **The Waygate is known by the flag "told of" too.** The saved worlds of the first half carry only that one. `settableFlags` and `checkStory` learned it.
- **Chapter 10 has one task without hints.** A page needs an open task, and its hints speak of the fight before the gate, which B4 builds. Until then the task cannot be finished.
- **The third stop is called "The wheel tower",** as a player calls the place; Merrin's stone there is B1's.
- **Emberglass and the iron block** came with level 6 already; only a test was added.
- **The test players begin in the morning.** They hunt for the missing food; after sunset the pack round their unlit home hunts them, and the road refuses while something does.
- **The task book's flag door** (`changeFlags`) is now also opened by `src/testing/roadRun.ts`, a test player (`src/actions/pipeline.test.ts`).
- **No new stage in `STORY3_STAGES`:** the new flags place nothing.

### The German readers

An editor and a player, who saw only the German, and a comparer. The comparer found no fact that differs. Rewritten after the editor: the stores' text (food is no "volle Tasche für den Tag"), the road's and the iron's newest words (less of a list), chapter 10's last sentences, the gate's task, a hint. Kept: "Bitte es darum": the Writer speaks of the fire, not of itself. "Kiste" is the Writer's word for a chest.

## Constants and feel values

| Value              | Setting                       | Why        |
| ------------------ | ----------------------------- | ---------- |
| `HALF2.stores`     | 6 (`STORY3_FOOD_MAX`)         | the plan's |
| `HALF2.road.opens` | `home.stage-4`                | the plan's |
| `HALF2.road.stops` | Lowfire, Waygate, wheel tower | the plan's |

None in `src/game/config.ts`.

## Review

An independent reviewer (a sub-agent that saw only the plan's section and the diff) found no blocker. The fixes are in the commit "story: the fire road after its review".

| No. | Severity   | Finding                                                                                                | Settled                                                                                                                             |
| --- | ---------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| 1   | should fix | the ways home were measured from the shaft's foot at the deepest; from the ore hall 20 s probably fail | Answered: "the Delve" is the stop (the plan's result line names the three bowls so). Measured now, and the longer times stand above |
| 2   | note       | players and tests repeated the stops                                                                   | Fixed: `ROUND`, the guest's way, `roadWalk` and `savedWorlds` read `HALF2.road.stops`                                               |
| 3   | note       | `stores` allows 2 to 12, but 7, 9 and 11 had no word                                                   | Fixed: the three words                                                                                                              |
| 4   | note       | the pair's landings were checked by name only                                                          | Fixed: how far from the bowl, for both; the host's health                                                                           |
| 5   | note       | 395 starts from a typed 390                                                                            | Fixed: `POINTS_WITH_SWORD`, the number `iron.test.ts` holds against the played chapter 8                                            |
| 6   | note       | the opening asks for the sword's task and somebody at home too                                         | Answered: a decision above                                                                                                          |

## The tests of this session

- `npm run check` and `npm run build`: green, no warnings, on the final state.
- `npm run affected`, once, on the state before the review's fixes: 34 slow and solo unit files and 35 browser tests, all green.
- `src/bot/fullStory.slow.test.ts` before the review; `half2/roadWalk.slow.test.ts`, `savedWorlds.test.ts` and `iron.test.ts` after its fixes: green.
- The gate was green. What it deferred, 309 browser tests, ran once on the branch (run 52222203220): two were red, both the new lab scenario in `e2e/lab.spec.ts`. The game was right; the helper that reckons a scenario's health (`e2e/labHelpers.ts`) left out done tasks that end without a flag, and the sword's is the first. Fixed there; the lab's story scenarios are green, and the failed tests run again on the branch.

## The nightly at the start

The issue "Nightly status" named `bb010b2`, red only in `e2e/padSoak.spec.ts`, which B2 put into the quarantine with its cause. A run was dispatched on `main`'s head `35f6347`: 52215082942. It is green in all tiers.

## Known issues

1. In the lab scenario the first half's notices about the house come once more before the road's: a lab cannot set `once.` flags. A played world does not.

## For the Pi side

Nothing to do.

## Handover

- **For B4:** the lock takes the place of the trigger `gate-open` and the area `tor-gate-leaf` (`half2/road.ts`); task 2001 needs its three hints (`GATE_WORDS`, `half2/voicesRoad.ts`). The fire room: a member of `RoadStop`, a name, a row in `BOWLS`, its id in `HALF2.road.stops`. Its newest words go in front of `roadEvents` in `half2/full.ts`.
- **For B6b:** the road's end is a second condition for `StoryFireRoad` (`docs/story-3-details.md`, A3); `HALF2.road.opens` only opens it.
- **For later players:** `playRoad` ends at home with the stores laid by.
- **Next free ids:** actions 37, blocks 42.

## If the owner finds otherwise

| Finding                               | Value                    | What must run again                                                                                                              |
| ------------------------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Six pieces are too many or too few    | `HALF2.stores` (2 to 12) | `half2/road.test.ts`, `values.test.ts`, `roadWalk.slow.test.ts`, `e2e/story3Road.spec.ts`; the bag of the lab's `story-3-stores` |
| The road should open earlier or later | `HALF2.road.opens`       | the same, `half2/savedWorlds.test.ts`                                                                                            |
| Another choice of bowls               | `HALF2.road.stops`       | the same                                                                                                                         |
| A name or a sentence                  | `half2/voicesRoad.ts`    | `half2/`, `src/text/`, `e2e/german.spec.ts`                                                                                      |
