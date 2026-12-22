# src/story/story3/ — Story 3 (Trial 1)

Pure data (root `CLAUDE.md`, "Architecture invariants"). Design: `docs/story-3/storybook.md`;
plan: `docs/trial-1-plan.md` (parts 1a to 1h; its section 3 binds every part). Spoilers are allowed.

## Files

- `site.ts` (seed 1346, base generator 4, `STORY3_ROTATION`, the Works' columns), `rules.ts`
  (`STORY3_RULES`, the body rules), `works.ts` (the Works: templates, placements, areas,
  appearing blocks, camps, triggers), `trial.ts` (`story-3-trial`: start, book; unlisted)
- `works.test.ts` (the check, the 512 patterns, how lamps, plates and stones lie)
- The full story imports `site.ts`, `works.ts` and `rules.ts`; `trial.ts` holds only what the
  trial has alone.

## Orientation

The author's north is +x. Templates are drawn with the gate in the south (high z, layer rows
north to south) and placed with rotation 90: template north → world +x, template east → world
+z, template (x, z) → world (max x − z, min z + x). Walking in, +x is ahead and +z is right.
The Works' floor blocks are at y 51, feet at 52. One orientation for every template.

## The closed ground, the rules, the duels (1b)

`docs/trial-details.md`: how a camp's `ground` works (the sim, the hits, the flag), `toolDamage` and
`stuckMs`, the yard duels (`scripts/duelRun.ts --yard`), the bot's fight. The yard's camp keeps to the
area `count-yard`; plates, stones and door wait for `{ campBeaten: 'count-yard' }`.

## The body rules (1c)

`STORY3_RULES` (`rules.ts`): full health 20 + 2 a level, filled at a level-up; heartwood in the hand feeds
a campfire block (full in 15 s, a hit ends it); a death takes the food and half the health, or more; six
pieces of food; the story is played alone (`rooms: false`). How each works, and the neutral test story
`kit-body`: `docs/trial-details.md`, "The body rules". A fixed bowl is a `CAMPFIRE` block in a template
inside a protected area; the bot finds them by `campfireCells(layout)`.

## The Count Yard (1a, rough)

`MORNING_COUNT` (rows far to near) is the one source of the pattern: the gate's lamps
(`waygate()`), the plates to press (`MORNING_COUNT_PRESSED`) and the tests read it. Places 1–9
count the far row first, left to right: markers `yard.plate-n`, `yard.on-n` (the open cell above),
`yard.stone-n` (the panel over the door; the far row is its top row). The iron posts mark the
near left corner of lamps and plates, the iron stone the panel's lower left. The flag `yard.open`
opens the door for good (`WORKS_APPEARING`). A template takes at most 32 markers: the yard has
31, so new places get a template of their own.

Every number is a constant under "Story 3" in `src/game/config.ts` or a field of `rules.ts`.
