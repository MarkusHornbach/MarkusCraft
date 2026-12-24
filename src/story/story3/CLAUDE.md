# src/story/story3/ — Story 3 (Trial 1)

Pure data (root `CLAUDE.md`, "Architecture invariants"). Design: `docs/story-3/storybook.md`;
plan: `docs/trial-1-plan.md` (parts 1a to 1h; its section 3 binds every part).
The full story's first half (`docs/story-3-half-1-plan.md`): `docs/story-3-details.md`. Spoilers are allowed.

## Files

- `site.ts` (seed 1346, base generator 4, `STORY3_ROTATION`, the Works' columns), `rules.ts`
  (`STORY3_RULES`, the body rules), `lessons.ts` (after a death, H6), `works.ts` (the Works put together: placements, areas,
  dark areas, appearing blocks, camps, triggers, the sketch's marks), `trial.ts` (`story-3-trial`, off the list since H13: start,
  book, recipes' levels `TRIAL_UNLOCKS`), `voices.ts` (every text on slates and stones), `signCells.ts` (where they stand)
- The places, one file each, one template or two: `waygate.ts` (`gate`), `countYard.ts` (`yard`; its
  pattern in `count.ts`), `lampWalk.ts` (`works`: wall, cleft, walk, Undercroft, bunkhouse; `stair`),
  `outside.ts` (`rock`, the meadow). `plan.ts` (`WorksPlan`, the drawing board), `palette.ts`
- `works.test.ts` (the check, the 512 patterns, how lamps, plates and stones lie, dusk),
  `worksBuilt.slow.test.ts` (light, falls, no trap, no way round), helper `src/testing/worksSite.ts`
- The full story imports `site.ts`, `works.ts` and `rules.ts`; `trial.ts` holds only what the
  trial has alone.
- **The full story** (`story-3`; H7: `docs/story-3-details.md`, "Places 1"): `story3.ts`, `book.ts` (chapters,
  tasks, unlocks), `worksTasks.ts` (shared with the trial), `voicesHalf1.ts` (texts, flags, newest words), `shore.ts`,
  `brow.ts` (Brow, Stone Seat, way stones), `reserved.ts` (ground for the second half), `calm.ts` (no natural enemies);
  `story3.test.ts`, helper `src/testing/landSite.ts`. H8: `oak.ts` (the Old Oak) and `later.ts` (wheel tower, court, broken road, road posts). H9 (chapter 4): `keeperHouse.ts` (small and inner door, home stage 2), `voicesHouse.ts`, `oldCut.ts` (the pit, the lamps), `thornHeart.ts`. H10 (chapters 5, 6): `farYard.ts`, `leverHouse.ts`, `eightStones.ts` (path, ring, cellar; one line of sight), `voicesLevers.ts`; the Works of the full story: `drawWorks(true)`. Places outside are drawn in world cells (`WorksPlan`, origin `[0, 0]`).

## By eye (1h)

- **Keepers' lamps** (blocks 32 dark, 33 burning) are the gate's nine, the nine over the yard door, the lanterns and the
  cups: each has a rim, so nine side by side are nine. Wardstone's band runs on and shows stripes.
- **Dead plates speak:** the trigger `plate-silent`, the yard's slate and hint 3 say that no plate answers while a stump lives.
- **`campsKeepOut: ['yard-zone']`** (`Story`): no natural animal camp has its centre in the Works.
- **Look at it again** after a change: `node scripts/trialViews.mjs <dir> day|night [views]`; let an agent play:
  `scripts/playerEyes.mjs` (both need `npm run preview`; `docs/trial-details.md`).

## Orientation

The author's north is +x. Templates are drawn with the gate in the south (high z, layer rows
north to south) and placed with rotation 90: template north → world +x, template east → world
+z, template (x, z) → world (max x − z, min z + x). Walking in, +x is ahead and +z is right.
The Works' floor blocks are at y 51, feet at 52. One orientation for every template.

**Work cells** (`plan.ts`): `[ahead, y, right]` = world (123 + ahead, y, 59 + right). Draw and read
every place in them; `WorksPlan` turns them into template cells.

## The Old Works (1e)

- **Way:** gate and fire (ahead −7 to 2), yard (3 to 19), Lamp Walk over the cleft (27 to 50), down the tower at
  39 to 43, Undercroft, up into the bunkhouse (52 to 59). The keepers' stair leads from the cleft to the yard.
- **The shed's chest** (`gate.larder`, 1g) holds the start's meat: carried into the first fight it is lost, and a
  third of the pickaxe fights is won with it. Numbers: `docs/trial-1g-report.md`; measure again with
  `npx vite-node scripts/trialRun.ts` after any change of the yard, the food or the dark.
- **Spans** are five long because a running jump on the level clears less than four; the last gap is 7. They
  appear by the flags `walk.span-1`, `walk.span-2`, which a torch in the cup sets for good.
- **Undercroft:** cup, 4 dark cells, sun, 4 dark cells, cup. A torch keeps 4 cells a side safe, the glazed
  shaft 7. Move nothing there without `worksBuilt.slow.test.ts` and
  `npx vite-node scripts/darkRun.ts --undercroft`.
- **No way round:** the walls are 10 high because trees stand beside them; `WORKS_MARGIN` 12 is the longest
  jump from a pillar a player survives.

## The two voices (1f)

The Writer speaks on slates (block 31), Merrin on cut stones (26, signed "M."). Texts are the storybook's, word
for word: `voices.ts`, cut into lines by `linesOf`. `WORKS_SIGNS` serve the full story too; `TRIAL_SLATE` and
`TRIAL_NEWEST` are the trial's. Rules, tested in `voices.test.ts`: `plainTextIssues`, 280 characters, no
direction, no distance, nothing that is not built (Oak, hill: their words wait for those places). A place
draws its sign at `SIGN_CELLS`; the bunkhouse's stand on stone feet, so they cannot be read from outside.
Flags: `yard.plate-felt` (the yard's slate answers the first press), `sketch.read` (three marks).
Level 3 comes with the yard door only if a stone sword was made (70 + 5 + 50 = 125 points).

## The closed ground, the rules, the duels (1b)

`docs/trial-details.md`: how a camp's `ground` works (the sim, the hits, the flag), `toolDamage` and
`stuckMs`, the yard duels (`scripts/duelRun.ts --yard`), the bot's fight. The yard's camp keeps to the
area `count-yard`; plates, stones and door wait for `{ campBeaten: 'count-yard' }`.

## The body rules (1c)

`STORY3_RULES` (`rules.ts`): full health 20 + 2 a level, filled at a level-up; heartwood in the hand feeds
a campfire block (full in 15 s, a hit ends it); a death takes the food and half the health, or more; six
pieces of food. Rooms are open (Story 3 H2). How each works, and the neutral test story
`kit-body`: `docs/trial-details.md`, "The body rules". A fixed bowl is a `CAMPFIRE` block in a template
inside a protected area; the bot finds them by `campfireCells(layout)`.

## The Count Yard (1a)

`MORNING_COUNT` (rows far to near) is the one source of the pattern: the gate's lamps
(`waygate()`), the plates to press (`MORNING_COUNT_PRESSED`) and the tests read it. Places 1–9
count the far row first, left to right: markers `yard.plate-n`, `yard.on-n` (the open cell above),
`yard.stone-n` (the panel over the door; the far row is its top row). The iron posts mark the
near left corner of lamps and plates, the iron stone the panel's lower left. The flag `yard.open`
opens the door for good (`WORKS_APPEARING`). A template takes at most 32 markers: the yard has
31, so new places get a template of their own.

Every number is a constant under "Story 3" in `src/game/config.ts` or a field of `rules.ts`.
