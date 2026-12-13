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
