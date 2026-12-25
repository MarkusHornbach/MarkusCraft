# Bot details (moved from `src/bot/CLAUDE.md`)

Sections of the goal bot's rules that did not fit its nested file (Story 1a, docs room).

## Loot (Phase 8 part B3b)

A generated loot chest in the bot's way is opened, emptied with `takeAll` (junk thrown away
first) and broken; `BotRun.accidentalLoots` counts them. **`--loot`** adds two runs per
world: the loot run (`{ loot: true }`) fetches the spawn shaft's chest before task 1 and,
at the start of chapter 4, the nearest other loot chest within 192 (`LOOT_TRIP_RADIUS`),
walking back to where it started; each trip is its own row (`BotRun.trips`), never part of
a task or the total. The control run (`take: false`) makes the same trips and takes
nothing. `compareLoot` checks the limits (medians, trips left out): total at most 1.5
minutes shorter, no chapter more than 1.0, tasks 11, 12, 16, 17 within 0.3, every run
complete with light errors 0, totals 30–45. The limits hold against the control (the
items' effect); against the plain run the trips' own tunnels shorten later walks as well
(both tables are printed; `docs/phase-8b3b-report.md`).

## The radar (Phase 8 part B1)

The bot ignores the radar. At the start of tasks 12 and 16 (`RADAR_CHECK_TASKS`) it
generates every chunk within `RADAR_RADIUS` and records the radar's nearest vein of the
task's kind and the nearest ore block of a brute-force scan (`BotRun.radar`); the slow test
wants them equal, and `radarUnlocked` true at the end. `scripts/progressRun.ts` prints a
"Radar" section (`formatRadar`): when the radar unlocks, the median distance and `dy` at
those tasks, and whether every run agreed.

## Dark breaks (Fix Adventure 1)

A report, never a failure: a break counts as dark while no light-source recipe is
unlocked for the bot and the brightest of the block's six faces has `max(sky, block)` ≤
`DARK_LIGHT` (4); the bot lights the 3 × 3 chunks around the block first.
`BotRun.darkBreaks` lists them per task and block; `scripts/progressRun.ts` prints the
median and maximum per task, all blocks and `DARK_BLOCKS` only. What it cannot judge: a
player digs open pits where the bot tunnels sideways, the bot ignores the night, and how
dark is too dark on a real screen (device test PROG-11).

## The walk check (Phase 8 part B2a)

`walkTo` (pure) is a breadth-first search over standing cells (air or torch, a solid cube
below, a free cell above) of the blocks as they are: a 4-neighbour at the same height, one
up (with a free cell above the head first) or any drop; never water, a solid block or a
leaf; options: a block-light floor, limits, an `allowed` cell test, the path found. It
proves generator 3's promises without digging: every entrance within 96 of the spawn
reaches y ≤ 30 from its mouth and back (standing in its own cells or on the surface
beside it, never in another cave or a shaft), every ravine's floor from the surface, the
spawn shaft's top to its chamber and back in torch light. The bot does not use caves; on
generator 3 it may fall into one and climbs out with its pillar (it takes a torch out of
its feet cell first). Dark breaks of tasks 1–11 equal generator 2's (`docs/phase-8b2a-report.md`).

## Health (Phase 9 part B1)

The bot plays with real health (`src/health/CLAUDE.md`): after a move `noteFall` measures the
drop from the cell it left to its floor (water on the way resets the top, as on screen) and
submits `hurt fall` when it takes points; after every move and action its `BreathTracker`
steps by the bot time that passed (the head is the cell above the feet) and drowning ticks
become `hurt drown`; `noteTime` regenerates on `clockMs`. A death fails the run.
`BotRun.health`: lowest health, falls that hurt, largest drop, fall damage, drowning ticks,
per task. `scripts/progressRun.ts` prints a "Health" section (`formatHealth`). The three
bot slow tests assert no death and lowest ≥ `BOT_MIN_HEALTH` (8). Measured over the 12
worlds: no death, lowest 17, so no careful-descent rule (`docs/phase-9b1-report.md`).
`walkTo`'s `maxDrop` (default unlimited) limits a step down; with `FALL_FREE_BLOCKS` every
spawn shaft of the 12 worlds holds (`caveWalks.slow.test.ts`).
