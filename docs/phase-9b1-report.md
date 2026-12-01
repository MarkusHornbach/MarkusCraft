# Phase 9 part B1 report – Health in single-player

Plan: `docs/phase-9b-plan.md` (part 9B1). Branch `claude/fervent-cray-y6xxvq` (the
session's branch), started from `main` with the plan merged.

## What was built

- **`src/health/`** (6.1), a new pure directory in the ESLint purity rule, the coverage
  scope and the root pure list, with its own `CLAUDE.md`: `health.ts` (`DamageCause`,
  `fallDamage`, `applyDamage`, `regenerate`, death and room texts), `vitals.ts`,
  `fallTracker.ts` (`FallTracker`, `feetInWater`, `headInWater`), `breath.ts`
  (`BreathTracker`).
- **Feel values** (6.2): the "Gentle" constants under "Health" in `src/game/config.ts`, as
  the plan's table, plus `BOT_MIN_HEALTH` (8).
- **The record field** `PlayerRecord.health` (6.3) and **save format 7** (6.11).
- **The action `hurt`** (6.4): decoding by cause, `applyAction` with `ActionContext.vitals`,
  `vitals` and `death` in the result; `LocalSession` keeps the vitals and has `noteTime`.
- **The screen** (6.5, 6.6): the trackers in `Game.simulate`, the void rule, the death
  state and the respawn, `health=` (6.9), the test API (`health`, `breath`, `dead`,
  `setHealth`, `setBreath`, `hurt`), no damage in rooms (6.10).
- **On screen** (6.7): `ui/HealthBar.ts` (five hearts in quarters on canvases, the breath
  bar), `ui/HurtEffects.ts` (flash, death overlay), CSS, the F3 row "Health".
- **The bot** (6.8): real health, `BotRun.health`, `formatHealth` and the "Health" section of
  `scripts/progressRun.ts`; the walk check's `maxDrop`.
- **Specs**: `e2e/health.spec.ts`, `e2e/healthHud.spec.ts`, one test in
  `e2e/mpRooms.spec.ts`; references `hud-health`, `hud-health-phone`, `death-overlay`.

## Acceptance criteria

| AC    | Where                                                                                                        |
| ----- | ------------------------------------------------------------------------------------------------------------ |
| AC1.1 | `src/health/health.test.ts`                                                                                  |
| AC1.2 | `src/actions/hurt.test.ts`, `src/actions/pipeline.test.ts` (the health field rule)                           |
| AC1.3 | `hurt.test.ts` (unknown causes, a hostile object), `health.test.ts` (`isDamageCause`)                        |
| AC2.1 | `src/health/trackers.test.ts` (scripted `stepPlayer`: steps 1–4, a hillside, 5, 30, water, teleport, flying) |
| AC2.2 | `trackers.test.ts`                                                                                           |
| AC2.3 | `trackers.test.ts` (dies at 40 s ± 1 step), `e2e/health.spec.ts` (not before 40 s)                           |
| AC3.1 | `e2e/health.spec.ts` (fall, drown, void: overlay text, spawn, 20, breath 1, protection)                      |
| AC3.2 | `e2e/health.spec.ts` (inventory and book equal; chest screen and break), `hurt.test.ts`                      |
| AC3.3 | `e2e/health.spec.ts`, `hurt.test.ts` (Creative `mode`, no regeneration)                                      |
| AC4.1 | references `hud-health`, `hud-health-phone`, `death-overlay` (`e2e/healthHud.spec.ts`), looked at            |
| AC4.2 | `e2e/healthHud.spec.ts` (640 × 360, 844 × 390, 1280 × 720; mouse and touch)                                  |
| AC4.3 | `e2e/health.spec.ts`                                                                                         |
| AC5.1 | `src/health/healthSpeed.solo.test.ts`; code review below                                                     |
| AC5.2 | `e2e/health.spec.ts` (`MutationObserver`)                                                                    |
| AC6.1 | `bot.slow.test.ts`, `botV3.slow.test.ts`, `botLoot.slow.test.ts`                                             |
| AC6.2 | `scripts/progressRun.ts` (below), `report.test.ts`                                                           |
| AC6.3 | not needed (below)                                                                                           |
| AC6.4 | `caveWalks.slow.test.ts`, `walk.test.ts`                                                                     |
| AC7.1 | `src/save/healthSave.test.ts`, `src/net/protocol.test.ts`                                                    |
| AC7.2 | `src/game/urlParams.test.ts`                                                                                 |
| AC7.3 | below                                                                                                        |
| AC7.4 | `e2e/mpRooms.spec.ts` ("Phase 9B1 AC7.4")                                                                    |
| AC8.1 | `src/health/CLAUDE.md`, root `CLAUDE.md`, `npm run docs:budget`                                              |

## Measured

**The bot (AC6.1, AC6.2)**, `npx vite-node scripts/progressRun.ts`, 12 worlds (seeds 1,
1337, 42, 2024 × flat, balanced, hilly, few trees, generator 4), every run complete:

| Per run                      | Median | Maximum |
| ---------------------------- | -----: | ------: |
| Falls that hurt              |      1 |       1 |
| Fall damage (points)         |      1 |       3 |
| Largest drop (blocks)        |    4.5 |     7.0 |
| Drowning ticks               |      0 |       0 |
| Lost from full (20 − lowest) |      1 |       3 |

No death; the lowest health over all runs is 17 of 20 (rule ≥ 8). The only task with damage
is 9 "Make a furnace" (6 runs, 13 points together): after task 8 ("Climb to height 64")
the bot walks off its pillar. The balance table is unchanged (total median 31.9, maximum
38.0 minutes; a `hurt` takes no bot time), and so are `maxSpawnDistance` (53.4 / 140.4)
and `SAFE_RADIUS` (176).

**The walk check with `maxDrop` 4 (AC6.4)**: every spawn shaft of the 12 worlds, top to
chamber and back, holds (asserted). Reported only: entrances within 96 of the spawn 43 of
43, ravines within 192 from the surface 9 of 9.

**Cost (AC5.1)**: `FallTracker.step` + `BreathTracker.step` + `regenerate` at full health,
best of 15 rounds of 100 000 steps: 0.000075 ms per step in this container (bound 0.002).
Code review: no allocation per step. The trackers write numbers only; `regenerate` returns
the same objects at full health; `Game.stepHealth` submits an action (one object) only on a
landing that hurts or a drowning tick; the HUD writes the DOM only on a change of health,
of a 5 % breath step or of visibility (AC5.2: 0 writes in 600 steps at full health, at most
2 records per 5 % step under water).

## Decisions and deviations

- **Order of the steps.** Step 1 ("measure first") needed `fallDamage`, `BreathTracker` and,
  for the lowest health, `applyDamage` and `regenerate`; the model, the record field, the
  save format and the action were therefore built before the measurement, and the bot
  measured with real health from the start (the plan's step 6 without the careful-descent
  rule). The numbers above decided that the rule is not needed (AC6.3 does not apply).
- **`BreathTracker.step` returns the number of ticks**, not a boolean: 0 or 1 for a
  simulation step, any number for the bot's long moves.
- **`FallTracker.reset(y)`** takes the feet height the player was put to, so a teleport is
  never a fall but a fall from there counts with its full height (AC4.3's 10 blocks take 6);
  without an argument the next step starts the measurement.
- **Regeneration** starts its first point at `REGEN_DELAY_MS + REGEN_INTERVAL_MS` after a
  hit (the plan's "1 to full in 5 + 19 × 2 s"); a loaded player below full starts the
  timer on the first `noteTime`. It changes only `health`, not `breaking`, so a timed break
  goes on while the hearts fill; a hit (`applyDamage`) does clear `breaking`.
- **The void in protection**: a `hurt void` answered without a death (only inside the
  protection) moves the player to the spawn silently, the old safety net.
- **Death state input**: every press but the menu and F3 is ignored; the look is not
  applied; physics does not run (the player stands still). Crafting stops.
- **The flash** runs on wall-clock time (decoration, like the label of the bar); the
  overlay and the respawn run on simulation time as the plan says.
- **`setBreath(f)`** is a test tool beyond the plan's list: the reference `hud-health` needs
  the breath bar at 40 % without a dive in the real loop. With frames suspended
  (`suspendFrames`) `setHealth` and `setBreath` update the hearts themselves.
- **References at the plan's sizes**: `hud-health` (1280 × 720, mouse) and
  `hud-health-phone` (844 × 390, touch) come from menu pages (no `test=1`, health on by
  default), whose loop is stopped with `suspendFrames`; the world canvas is hidden and the
  phone's radar circle masked, so only the HUD is compared. `death-overlay` is a test page
  (960 × 540) with the world behind.
- **Hearts on narrow mouse windows**: below 760 px width the row sits above the bar's left
  end, as on touch (the bar leaves no room beside it at 640 px).
- **The pipeline rule** counts `health:` values outside `src/health/` and `src/actions/`:
  the save's encoder (1), `Game.ts` (3: `setHealth`, `getState().health`, the F3 row's
  text), `urlParams.ts` (1) and `DebugOverlay.ts` (1, a label), `Bot.ts` (1, its report).
  Types (`number`, PascalCase names) do not count. `replaceRecord` in `Game.ts`: 3 (the new
  `setHealth`).
- **Spying on `hurt` (AC3.3, AC7.4)**: no submission counter was added to the test API; the
  specs show that health never changes, no flash shows and no overlay appears.

- **CI: the timed unit tests got a job of their own** (`unit-timed`, "unit tests with
  time limits", beside `checks`; `CI result` needs it). On this pull request the push run's
  `checks` ran out of its 15 minutes: coverage took 734 s on a slow runner, so `npm test`
  could not finish (the job normally takes 10–14.5 minutes; a run on 2026-11-29 stopped
  the same way). Split, the timed pass has its own job and the run is no longer. Coverage alone still took 731 s on a slow runner (`checks` 13.7 of 15 minutes), so `checks` got 20 minutes.
  Coverage also leaves out `*.md`: the folders' `CLAUDE.md` files filled its log with parse
  errors. Outside the 9B1 plan; asked for by the owner on this pull request.

## Unit tests changed (AC7.3)

Tests that pin the format version or count references: `src/save/saveFormat.test.ts`,
`chestSave.test.ts`, `guests.test.ts`, `torchUnlock.test.ts`, `trackSave.test.ts`,
`WorldStore.test.ts` (6 → 7, "newer" 7 → 8, migrated records with `health: 20`),
`src/net/gatheringNet.test.ts` (a literal record), `src/bot/report.test.ts` (a literal
run), `src/actions/pipeline.test.ts` (`replaceRecord` count), `src/util/repoHygiene.test.ts`
(64 → 67 references). Browser specs that pin the format: `e2e/save.spec.ts` and
`e2e/light.spec.ts` (written back as 7, migrated records with `health: 20`), as every
earlier format change did. `e2e/game.ts` gained the `health` option and
`e2e/mpRooms.spec.ts` one test; no reference was regenerated.

**Browser runs in this container.** `e2e/worldMenu.spec.ts`, `e2e/radarPlaces.spec.ts`,
`e2e/touch.spec.ts` and `e2e/touchLayout.spec.ts` lose tests to "Target crashed" and
timeouts in `untilPlaying` when run with three workers; the same run on the unchanged
`main` build fails 7 of the same tests, and every one of them passes alone
(`--workers=1`) with this part's build. CI runs them.

## Feel values (constants, `src/game/config.ts`)

`HEALTH_MAX` 20, `FALL_FREE_BLOCKS` 4, `FALL_DAMAGE_PER_BLOCK` 1, `BREATH_MS` 20 000,
`BREATH_REFILL_MS` 2 000, `DROWN_INTERVAL_MS` 2 000, `DROWN_DAMAGE` 2, `REGEN_DELAY_MS`
5 000, `REGEN_INTERVAL_MS` 2 000, `RESPAWN_PROTECTION_MS` 3 000, `DEATH_OVERLAY_MS` 2 000,
`HURT_FLASH_MS` 300 (the plan's "Gentle" table); in the shell: hearts 16 px, the low
warning at 4 points, breath steps of 5 %, the warning colour at 25 %. No device test was
added (section 9).

## Hard rule 1

The hearts are drawn by `drawHeart` (bezier outline, a pie wedge per quarter, the game's own
red, rim and spot); the breath bar, flash and overlay are CSS. No image, font, sound or
name of another game was added. The three references were looked at: five rounded hearts
emptying clockwise in quarters on a dark rounded panel, a slim light-blue bar under them,
and a dim red screen with "You fell too far"; none copies a known game's look.

## Known issues

- Rooms show hearts but deal no damage and do not regenerate until 9B2 (6.10).
- The bot's only damage comes from stepping off its own climbing pillar (task 9); harmless
  at these values.

## For the Pi side

A new save format (7). An older build lists a world saved by this build as "Saved by a
newer version" and never writes it, so a rollback of the Pi's main build after 9B1 makes
worlds saved in between unplayable until the build is current again (no data is lost).
Records in room messages carry `health`, so host and guests need the same build (the build
id already ensures it). No new build variables, packages or lazy chunks.

## Suggestions for the next phase

- 9B2: `HostSession` keeps a `Vitals` per member; `applyAction`'s `hurt` and
  `applyDamage` are ready to be called with them, and `roomDeathText` exists.
- The bot could step off a pillar by its staircase rule instead of falling; not needed now.
