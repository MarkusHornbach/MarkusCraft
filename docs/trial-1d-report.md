# Trial 1d report: the Murkling

Plan: `docs/trial-1-plan.md`, part 1d. Branch `claude/dazzling-brown-c76abx`.

## What was built

- **Safe light:** one function, `safeLight`: block light, or by day sky light, of 8 or more.
- **Species 5, the Murkling:** a low lump of soot with two pale eyes that glow in the dark.
- **Its behaviour,** only in dark areas a story names (`Story.dark`): six awake, one bite of 3 every half second in the dark,
  two biting by turns, 4 blocks away while the player is safe, away from every new light, back 20 s after a kill, no drops.
- **The dark hall** (`kit-dark`): four lights with 4, 7 and 9 dark steps between them, side niches, a glass window.
- **`scripts/darkRun.ts`:** what a run costs by length, gait and weapon.
- **The bot** sprints from light to light and eats before a run it could not bear.
- **Lab:** `murklings`, `murkling-window`.
- How it works: `docs/trial-details.md`, "The Murkling"; how to write it: `docs/story-kit.md`, "Dark areas".

## Acceptance criteria

| AC    | Result | Where                                                                                                                         |
| ----- | ------ | ----------------------------------------------------------------------------------------------------------------------------- |
| AC4.1 | met    | `src/combat/darkRun.slow.test.ts`: 200 runs each; every single run cost exactly 3, 6, 9                                       |
| AC4.2 | met    | the same file, 10 minutes with 300 lights set or taken: stood at most 50 ms in light, was in it at most 750 ms on its way out |
| AC4.3 | met    | the same runs (no bite in safe light), `darkPack.test.ts`, `e2e/murkling.spec.ts`                                             |
| AC4.4 | met    | `darkPack.test.ts`: refused from the last lit cell, 0.5 blocks away; taken one step further                                   |
| AC4.5 | met    | `darkPack.test.ts`: the niche of the 4 steps walled up: nobody there, no bite                                                 |
| AC4.6 | met    | `simSpeed.perf.test.ts`: 0.02 ms a tick with six hunting; allocation: below; `darkPack.test.ts` for worlds without `dark`     |
| AC4.7 | met    | reference `murkling-eyes.png` (looked at)                                                                                     |

**Allocation** is no automatic test, as in 9A1: the tick code creates no object, list or closure (read), and it was
profiled once here. Six hunting Murklings: 956 bytes a tick; six fighting Snarlstumps: 1 110. Both are decimal
numbers the engine boxes when they are stored in a creature, most of them in the shared `stepCreature`. So the
Murkling allocates nothing of its own and not more than the creatures before it, but the measured number is not 0.

## What the dark costs

`npx vite-node scripts/darkRun.ts` (seed 1346, 200 runs a row), median health lost, highest in brackets:

| Dark steps | Sprint, no weapon | Sprint, stone | Sprint, iron | Walk, no weapon | Walk, stone | Walk, iron |
| ---------- | ----------------- | ------------- | ------------ | --------------- | ----------- | ---------- |
| 4          | 3 (3)             | 3 (3)         | 0 (3)        | 3 (3)           | 3 (3)       | 3 (3)      |
| 7          | 6 (6)             | 6 (6)         | 6 (6)        | 9 (9)           | 9 (9)       | 6 (6)      |
| 9          | 9 (9)             | 9 (9)         | 9 (9)        | 12 (12)         | 9 (12)      | 9 (12)     |

The storybook says "about 6" for nine steps with iron. Measured: 9 as the median, 3 at best. The measured fighter strikes on
the run whatever comes into reach and never stops for it. Four steps with iron mostly cost nothing.

## Decisions and deviations

- **"Stands in the light" (AC4.2) means: not on its way out.** The time on the way out is measured as well.
- **Bites follow a clock per player,** not each Murkling's own 0.3 s + 0.7 s: the clock gives the storybook's exact cost,
  whoever happens to be near. Two by turns then keep their own times too.
- **AC4.4 is a rule, not only distance:** a hit from safe light is refused `reach`. 4 blocks from the light alone would let a
  long weapon reach a Murkling from the edge.
- **A light it cannot run from:** 8 or more cells deep, or with no dark cell to run to, it vanishes at once. A dark corner too
  small to wait in takes it in, and there it vanishes.
- **Idle ones move unseen** to the pockets nearest to the player, or six could not serve a hall of several runs.
- **A hit neither pushes it nor calls others,** so fighting changes the cost only by kills.
- **The eyes glow** without light, as the plan's reference asks; they give no light.
- **`kit-dark` is not protected,** so that the lab can set and take lights.
- **`Chunk.changed`** is new in `World`: a stamp of the last change of blocks or stored light, never saved.
- **A rest near Murklings** and the night at Lowfire are not in 1d's list and are not built.
- **The bot's crossing** plans with the bites' clock, not with luck: it eats until it can bear the whole run and one bite more.

## Changed expectations of existing tests

- **Lists:** `species.test.ts` (one species, habitat and health more; the unknown id is 6 now), `story.test.ts`,
  `terrainChecksum.ts` (one test story more), `pipeline.test.ts` (counts per file).
- **The creature atlas** is 32 rows taller, so its whole checksum is new; the old one now pins rows 0 to 255, unchanged.

## The nightly at the start

The issue was for an older commit, red only on `mpHarden` AC14.3, which is in quarantine since 1c. `nightly.yml` was
dispatched on `main` (`9c934d3`, run 51094274717): green.

## Feel values chosen as constants

From the storybook: health, bite, reach, wind-up, rest, speed, six awake, two biters, 4 blocks, 20 s. Chosen here:
`MURKLING_PROWL_SPEED` 1.8, `MURKLING_WAIT_GAP` 2.5, `MURKLING_FOLLOW` 14, `MURKLING_APPEAR_MIN` 4, `MURKLING_FLEE_MAX` 8,
`MURKLING_STRIKE_DY` 2, the box 0.6 × 0.7.

## What a room will need

- The host's `HostCreatureWorld` answers neither `lightAt` nor `changedAt`, so no pack wakes there. It needs both, for a far
  chunk from stored light the host does not have today.
- `setDarkAreas` and `setTime` on the host's sim. The pack itself takes up to eight players, each with its own clock.
- Six awake for all players together: whether four players need more is open.
- A guest draws species 5 like any other.

## Known issues

- In a hall whose every light is out by night the pack is awake everywhere; the cost then has no upper end, as meant.
- `murkling.spec.ts` has no entry in `e2e/timings.json` yet (it runs in 8 s here).

## Suggestions for 1e

- Plan the cups by the table above and give every short stretch a niche from 5 deep, else it is safe.
- Run `scripts/darkRun.ts` against the real rooms too; today it knows only the dark hall.

## For the Pi side

Nothing: no change to the save format, the storage protocol or the build variables.
