# Story 3, first half, H7 report: places 1, the shore, the Brow, the Stone Seat

Plan: `docs/story-3-half-1-plan.md`, section 6, "H7". Branch `claude/story-3-half-1-h7`. Package 7 of 14 of the chain.

## In short

- The full Story 3 exists as `story-3`, not listed: a player wakes at a cold bowl, feeds it, makes a place for their things, climbs the Brow and sees the Works and a thin tower.
- The Stone Seat holds Merrin's cold camp and the first sketch. The Works stand as in the trial; the book goes as far as the yard door.
- The land of the second half is closed and without caves. Two Snarlstumps walk at the wood's edge by night.
- Try it: `?lab=story-3`. The trial's world is unchanged. No save format change.

## What was built

How it works: `docs/story-3-details.md`, "Places 1".

1. Frame, book, checksum, lab scenario. 2. Reserved ground (`Story.filled`). 3. Lowfire. 4. Brow, Stone Seat, sketch, two way stones.
2. Night walkers, dusk only at the Works, natural enemies kept out. 6. All texts of play sections 1 and 2 and of the Stone Seat in both languages, newest words.
3. The story bot feeds a bowl and sets blocks down in an area; pictures; browser.

## Acceptance criteria

| AC    | Result | Where                                                                                                                                  |
| ----- | ------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| AC7.1 | met    | `src/story/story3/story3.test.ts`; the trial's checksum 669607250 as before (`terrainV5.test.ts`)                                      |
| AC7.2 | met    | `story3.test.ts`, "what is seen from where"                                                                                            |
| AC7.3 | met    | `story3.test.ts`, "ground kept for the second half"                                                                                    |
| AC7.4 | met    | `story3.test.ts`, "the shore"                                                                                                          |
| AC7.5 | met    | `story3.test.ts`, "the newest word", 10 states                                                                                         |
| AC7.6 | met    | `story3.test.ts`, "the night"; in a room `src/net/shoreNet.test.ts`                                                                    |
| AC7.7 | met    | `src/bot/shore.slow.test.ts`: 10 seeds alone, 3 for two (and one where the guest sets the chest); also the whole book to the yard door |
| AC7.8 | met    | `e2e/story3Shore.spec.ts`                                                                                                              |
| AC7.9 | met    | below                                                                                                                                  |

## The pictures

`node scripts/trialViews.mjs <dir> day|night <views>`; software WebGL. The `far-` views use a render distance of 8.

| Place, views                                 | Day                                                                                                    | Night                                                                               |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Waking (`shore-start`)                       | good: house, slate and cold bowl in one look. The first house front was too whole: a corner broken off | dark, slate and bowl still to be made out                                           |
| Bowl (`shore-bowl-cold`, `-fed`, `-fed-far`) | good: cold and burning are two things at a glance                                                      | good: the only light, it reaches house, slate and posts                             |
| House (`house-inside`, roof views)           | good: a third of the roof, sky above the rest                                                          | dark as it should be                                                                |
| Boat (`boat-*`)                              | good: a wreck with its name on the stern; the chest under the sand is not seen, only dug up            | dark                                                                                |
| Way stones (`way-stone`)                     | good: the first stone points at the cairn behind it                                                    | dark; the cairn is a shape against the sky                                          |
| Brow (`brow-from-below`, `brow-slate`)       | good: paving and slate, the hill behind                                                                | the slate can be found                                                              |
| From the Brow (`far-brow-*`)                 | good: the two gate towers and the tower of the Seat, both alone on the horizon                         | very good: the two gate lamps are the only lights of the land; the tower is a shape |
| From the shore (`far-shore-to-brow`)         | fair: the first way stone and the small cairn behind it, over the lower post                           | not seen, as wished: nobody is to walk by night                                     |
| Stone Seat (`seat-*`)                        | good: steps, seat, cold camp, the stones with words and sketch                                         | dark; no light, as the storybook has it                                             |
| Wood's edge (`wood-edge`)                    | dense wood, hardly any sight                                                                           | black: nobody goes in by chance                                                     |
| The gate (`gate-full-story`)                 | as in the trial, without its slate                                                                     | as in the trial                                                                     |

## Decisions and deviations

- **`Story.filled` is new** (a list of areas): the plan asks for filled caves by the overlay, and no field did that.
- **The gallery's box is cut** round a natural shaft (139, −55) and its chest (136, 10, −52): the shaft's open cells and one block round them, so that its walls can be dug.
- **The reserved areas also keep natural camps out,** animals and enemies: an animal on closed ground cannot be dug to.
- **Two trees are gone** and two way stones stand there: without that only a slit between trunk and leaves shows the cairn from the shore. The storybook has no way stones.
- **The post towards the Brow is one lower** than the other: its lamp hid the cairn from where the player wakes.
- **The night walkers** stand at (−27, −43): one step beside, one of them spent every night in a treetop.
- **`home-haunted` is a trigger that never fires:** the checks refuse a flag that nothing sets. H11 replaces its condition.
- **The Thorn Heart is not in the calm land:** it is an enemy's grove, not a place of this half.
- **Newest word before the first morning:** "Warm? …"; before that no event has happened.
- **Glass, bricks and stone bricks say "Later in the story"** until H8 has the task that opens them.
- **The terrace at Lowfire** is one lower than the ground: the plan's 51 is the feet's height, the natural ground is 51.
- **The seat is 12 high,** so that it is seen over the trees from the Brow. From the Seat a hill hides the shore; the plan does not ask for that line.
- **The bot test's seeds** vary where the player goes first, when it begins and the order of the tasks: the story's world is one fixed seed.
- **The warning limit of the build** for one chunk went from 1200 to 1400 kB: the bundle is just above it, as after Language 1.
- **The chapter page of "The valley"** opens the moment the bowl burns. That is how chapters work in every story.

## The nightly at the start

`main` (`787b7b7`): dispatched, run 51504822257, **red**: `e2e/gamepad.spec.ts`, "Phase 5 AC2.8 … the notices show". It fails every time, and H6 caused it: "Controller connected" held back
"Controller disconnected". Fixed by its own pull request #139 (a controller notice takes back the one before). The nightly after it, run 51510203163 on `714c10b`, is
green.

## Feel values chosen as constants

`STORY3_HOME_RADIUS` 12, `STORY3_ROOF_CELLS` 27, `STORY3_ROOF_UP` 8, `HOME_MURKLINGS` 6, `STORY3_NIGHT` 0.5, `STORY3_CALM_RADIUS` 30, `STORY3_CALM_WAY` 20.

## Measured performance

Only chunks of `story-3` that touch a reserved box do more work (one pass over the box's cells at generation). Nothing else changed in a hot path.

## The tests of this session

`npm run affected` once: 34 slow and solo unit files and 104 browser tests, green. It ran beside the review; after the review's fixes `npm run check`, `npm run build`, the slow bot runs of the shore and
`e2e/story3Shore.spec.ts` ran again, and the gate runs the final state.

The gate deferred 227 browser tests; they ran on the branch: run 51512929583. It found one test that
this package broke: `e2e/story.spec.ts` names every story of the developer list, and "The Second Hand" was missing there. Fixed in the test: the list shows every story by design.

## Known issues

- None known.

## For the Pi side

Nothing to do. (`sync/status.md` was not read: that repository is not among this session's.)

## Handover

- **Names:** markers, areas, flags and ids: `docs/story-3-details.md`, "Places 1".
- **H8:** the next tasks are 1204 on or chapter 1003; `CLEFT_TASK` waits in `worksTasks.ts`; glass, bricks and stone bricks move from `later` to that task (`OPENS` in `book.ts`). `STORY3_OAK`
  is in `site.ts`, and the calm land already covers it. AC7.2's line to the oak is H8's.
- **Newest words:** a section's entries go to the front of `EVENTS`.
- **Bot:** `covered` (the roof) is not solved yet; whoever needs a finished home adds it.
- **Views:** add a place to `LAND['story-3']`, a line of sight to `FAR['story-3']` in `scripts/trialViews.mjs`.

## Review

One independent review of the whole diff before the pull request: no blocker, two "should fix", five notes.

1. **Should fix: one of the two night walkers stood in a treetop every night.** Fixed: the camp stands one step aside; a test watches both for a whole night.
2. **Should fix: from the very cell where one wakes the post's lamp hid the Brow.** Fixed: that post is one lower; the start cell is in the test.
3. **Note: a walker killed in the first minute of a night stands again before dawn** (300 s, the rule of every open camp), so a night can give 4 heartwood instead of 2. Kept: another
   respawn time for one camp is an engine rule the plan does not ask for.
4. **Note: AC7.3's protection was only sampled at three corners.** Fixed: every fourth cell of each box, and a real break and place in each.
5. **Note: the gallery's cut is one block wider than the shaft.** Kept, it is the shaft's wall; the docs name the right cells now.
6. **Note: the build's warning limit was raised.** See "Decisions and deviations".
7. **Note: in the pair runs the guest does little.** A fourth run lets the guest set the chest too.
