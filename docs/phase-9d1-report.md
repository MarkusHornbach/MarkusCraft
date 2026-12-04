# Phase 9 part D1 report – First enemies in single-player

Plan: `docs/phase-9d-plan.md` (part 9D1). Branch `claude/keen-pascal-g1u87o` (the session's
branch), started from `main` with the plan merged.

## Step 1: nearest hostile camps on the bot's 12 worlds (AC1.3)

`npx vite-node scripts/campStats.ts --hostile` (generator 4, trees "Few"):

```text
world | nearest tier 1 | nearest tier 2 | hostile camps within 320
1 flat | 194 | 304 | 7
1 balanced | 194 | 304 | 7
1 hilly | 194 | 322 | 5
1337 flat | 191 | 329 | 5
1337 balanced | 191 | 329 | 6
1337 hilly | 191 | 329 | 4
42 flat | 214 | 308 | 9
42 balanced | 214 | 308 | 9
42 hilly | 214 | 308 | 7
2024 flat | 205 | 320 | 7
2024 balanced | 205 | 320 | 7
2024 hilly | 205 | 320 | 7
tier-1 camp within 320: 12 of 12
```

Every world has a tier-1 camp within `FIGHT_CAMP_RADIUS` (320): the fallback of plan 13 is
not needed.

## What was built

- **`src/enemies/`** (pure core, coverage scope, ESLint purity rule): tiers, the hostile
  camp grid, line of sight, the pooled strike list, the hostile brain (aggro, chase,
  planted wind-up, slam, rest, give-up, `forget` on a death) and the drawn pose. Rules:
  `src/enemies/CLAUDE.md`.
- **Species 3 Snarlstump** (habitat `open`, rings 1+), its model (trunk, legs, root-arms,
  twig crown, eye slits) and both tiers in the creature atlas (now 64 × 128, the animals'
  texels unchanged); `HOSTILE_CAP` 16 in the sim.
- **Damage:** cause `creature` ("You lost a fight"); strikes go from `CreatureShell.step`
  through `Game.creatureStrike` into `LocalSession.damage`; `hurt` refuses the cause;
  invulnerable takes nothing; Creative players are never targets. Rooms before 9D2 have
  no hostile creatures (`HostCreatures` turns them off and back on when the room closes).
- **Items:** heartwood (273), heartwood block (22, tile 26, axe, 1.5 s), recipe 25 (4 → 1,
  level 1), tier-aware drops (`huntDropsOf`: 1 / 2).
- **Screen:** wind-up, slam and rest poses and the tier's atlas row and scale from one
  instance attribute: one draw call per species with both tiers; the test API's
  `creatures()` rows `tier`, `target`, `strikes()`.
- **Chapter 7** "First fights": task 27 "Defeat 3 Snarlstumps", task 28 "Make a heartwood
  block".
- **The bot:** hostile zones kept clear in chapters 1–6 (`walkTo`'s `allowed`, zoned
  animal camps skipped), `fightOne` in chapter 7, `BotRun.enemies`, the "Fights" section,
  `fightFailures` in the three bot slow tests.
- **Lab, dev tools, bench:** lab scenario `snarlstumps`; camp buttons per tier and the
  jump "Snarlstump camp"; bench scenario `enemies` (suite version 7).
- **Tests:** `src/enemies/*.test.ts`, the hostile soak (`hostileSoak.slow.test.ts`),
  `simSpeed.solo.test.ts` (enemies case), additions to the creature, action, item,
  progress, bot, scenario and bench tests; `e2e/enemies.spec.ts` with three references;
  additions to `e2e/lab.spec.ts`, `e2e/devPanel.spec.ts`, `e2e/bench.spec.ts`.

## Feel values ("Gentle", plan 6.2, all constants in `src/game/config.ts`)

As planned, unchanged: health 12 / 24; chase speed 3.4 / 3.8; aggro radius 10 / 12;
wind-up 800 / 650 ms; damage 2 / 3; cooldown 1600 / 1400 ms; tier 2 scale 1.2; engage gap
1.0, strike reach 1.8, strike dy 1.5; walk speed 1.2, leash 8; chase leash 24, lose slack
8, stuck 5 s, sight dy 4; respawn 5 min; group 2–3; `HOSTILE_CAP` 16; camp cell 96, chance
0.6, spacing 24. New screen values: `SNARL_POSE_RAISE_MS` 200, `SNARL_POSE_SLAM_MS` 150,
`SNARL_POSE_REST_MS` 400. Bot values (`src/bot/fight.ts`): `FIGHT_CAMP_RADIUS` 320,
`BOT_REACTION_MS` 300, give-up 90 s, 5 in a row fail, eat below 14, retreat below 12.

## Acceptance criteria

| AC          | Where                                                                                     |
| ----------- | ----------------------------------------------------------------------------------------- |
| AC1.1–AC1.2 | `species.test.ts`, `hostileCamps.test.ts`, `camps.test.ts` (animal checksums unchanged)   |
| AC1.3       | step 1 (above)                                                                            |
| AC2.1–AC2.5 | `src/enemies/hostile.test.ts`, `sight.test.ts`                                            |
| AC2.6       | `hostile.test.ts` (checksum); allocation by code review (below)                           |
| AC3.1–AC3.2 | `damage.test.ts`, `invulnerable.test.ts`, `pipeline.test.ts`, the health tests            |
| AC4.1–AC4.2 | `items.test.ts`, `blocks.test.ts`, `recipes.test.ts`, `attack.test.ts`, checksums         |
| AC5.1       | `tables.test.ts`, `check.test.ts`, `view.test.ts`                                         |
| AC6.1–AC6.5 | `e2e/enemies.spec.ts`                                                                     |
| AC7.1       | `registry.test.ts`, `e2e/lab.spec.ts`                                                     |
| AC7.2       | `devTools.test.ts`, `e2e/devPanel.spec.ts`                                                |
| AC7.3       | `scenarios.test.ts`, `BenchRunner.test.ts`, `e2e/bench.spec.ts`                           |
| AC8.1–AC8.2 | `bot.slow.test.ts`, `botV3.slow.test.ts`, `botLoot.slow.test.ts` (`fightFailures`)        |
| AC8.3       | `scripts/progressRun.ts` (below)                                                          |
| AC9.1       | `simSpeed.solo.test.ts` (below)                                                           |
| AC10.1      | `npm run check`, `npm run build` (its one note, `INEFFECTIVE_DYNAMIC_IMPORT`, is on main) |
| AC10.2      | every old reference unchanged except `palette.png`                                        |
| AC10.3      | `creaturesNet.test.ts`                                                                    |
| AC10.4      | `e2e/bench.spec.ts`, `e2e/animals.spec.ts`, `e2e/hunting.spec.ts` pass unchanged          |
| AC11.1      | this report, `src/enemies/CLAUDE.md`, the pointer lines                                   |

## Measured

**progressRun** (`npx vite-node scripts/progressRun.ts`, 12 worlds, generator 4): all 12
complete, light errors 0, no death, lowest health 16 (rule ≥ 8), recipe 25 crafted in
every run.

| What                          | Median (min) | Max (min) |
| ----------------------------- | -----------: | --------: |
| Total, chapters 1–5           |         31.9 |      37.9 |
| Chapter 6 Hunting             |          6.2 |      10.0 |
| Chapter 7 First fights        |          6.1 |      10.1 |
| 27 Defeat 3 Snarlstumps       |          2.8 |       6.0 |
| 28 Make a heartwood block     |          2.9 |       5.0 |
| Largest gap between level-ups |          6.3 |       9.1 |

Every target holds (medians: total 30–45, no task above 5, no chapter above 12). Chapters
1–6 are unchanged from 9C1 to the tenth of a minute.

**Fights** (medians per run; lowest health the minimum over all runs):

| Task | Fights | Give-ups (max) | Slams taken | Slams dodged | Lowest health | Eats | Retreats |
| ---- | -----: | -------------: | ----------: | -----------: | ------------: | ---: | -------: |
| 27   |      3 |              0 |           0 |            1 |            16 |    0 |        0 |
| 28   |      1 |              0 |           0 |            0 |            18 |    0 |        0 |

Task 28 needs a fourth heartwood, so the bot fights once more. Aggro over all runs: 57 in
chapter 7, **0 in chapters 1–6**; creature damage 6 points over all runs (tier-1 slams in two
runs), all in chapter 7. Safe zone unchanged: 53.4 / 140.4, `SAFE_RADIUS` 176; the
largest distance of chapters 1–5 (140.4) stays within `SAFE_RADIUS − HOSTILE_ZONE` (150).

**Sim cost (AC9.1),** `simSpeed.solo.test.ts` in this container: 16 chasing Snarlstumps
plus 16 animals 0.08 ms per tick (limit 0.2); 32 animals 0.06 ms (limit 0.15).

**Hostile soak** (`hostileSoak.slow.test.ts`, 30 simulated minutes each on seeds 1 and
1337, generator 4, two target players through the ring-1 camps, one standing still 20 s of
every minute): 5 and 4 camps; about 840 000 creature ticks; 242 spawned, 0 stuck; about
1 100 aggro events, 1 085 strikes, none beyond reach; light errors 0.

**Bench (AC7.3):** the quick run in `e2e/bench.spec.ts` sees 16 hostile creatures and 32
in all in `enemies`, none elsewhere, and at most one creature draw call per species.
Frame times from software WebGL are no evidence; the next `perf-run` on a real device
covers the scenario.

## Decisions and deviations

- **Task 27 counts 3 Snarlstumps, not 4** (plan 6.8 allows tuning, not below 3): with 4
  the bot's median for the task was about 6 minutes, above the 5 a task may take.
- **The bot fights only at camps it reaches over land.** On seed 1 balanced it drowned
  walking to a camp across water; camps without a land path are skipped (unreachable
  counts as infinitely far), and a run fails only if no reachable camp is left.
- **The rest (`recover`) is not planted:** only a wind-up is (plan 6.5, decision 10). A hit
  in the rest pushes the Snarlstump like an animal; the rest's timer goes on.
- **A chase started by a hit** loses its target at max(aggro radius, distance at the hit)
  - `HOSTILE_LOSE_SLACK`, so a hit from 30 blocks (AC2.1) is not given up at once.
- **`CreatureHit.by` defaults to 0** (`SOLO_PLAYER`), so callers from before 9D (the
  single-player session) aggro the solo player without a change.
- **The creature damage call is in `Game.creatureStrike`**, which `CreatureShell.step`
  calls for each strike: the shell owns no session. `pipeline.test.ts` allows `Game.ts`
  (exactly one call), `src/bot/Bot.ts` and `src/net/hostCreatures.ts`.
- **A guest draws every creature at tier 1 without a pose** until 9D2: rooms have no
  hostile creatures before then.
- **The lab's camps lie diagonally** (north-east tier 1, south-west tier 2, about 15.6
  from the start): seed 1337's spawn has the sea to the west, so "16 behind" was water.
- **The jump "Snarlstump camp" reads the camp planner** (`nearestHostileCamp`): the sim
  knows only camps within its sleep radius (64), and ring 1 begins at 176. On seed 1337
  every point has a natural camp within 256, so "None nearby" for this jump is proved by
  the unit test (radius 150 at the spawn), not by the browser spec.
- **Bench test API:** besides `benchCreatures()` (all creatures, as before), the run
  records `benchHostile()` and `benchCreatureDraws()` per scenario; `benchRun.mjs`
  prints the hostile counts.
- **The dev panel test's button count** (`e2e/devPanel.spec.ts`, controller) rose from 52
  to 57: "Give" heartwood and its block, two camp buttons, one jump. The panel's
  references did not change.
- **`palette.png`** gains the heartwood block (regenerated with
  `--update-snapshots=all`, looked at), as AC10.2 allows.
- **AC2.6's allocation:** checked by code review (pooled strikes, no closures, arrays or
  `Math.hypot` in the tick), as 9A1 did for AC3.4: its heap test was tried and dropped as
  unreliable (`docs/phase-9a1-report.md`).
- **The hostile soak** runs 2 × 30 minutes (seeds 1 and 1337) for the plan's hour, as a
  file of its own next to `soakA`/`soakB`; it asserts 0 stuck (measured 0).
- **Atlas and icon checksums re-pinned on purpose:** the creature atlas (tier rows), the
  tile atlas (tile 26) and the item icons (273).

## Known issues

- Commit `ab515b0` (step 10) does not pass `npm run check` on its own: the hygiene test
  counts tracked images, and the three new references became tracked only with that
  commit, after the check had run. The next commit fixes the count (75 → 78).

- Software WebGL in the cloud cannot judge frame times of the `enemies` scenario; the next
  `perf-run` on a real device does.
- The bot dodges by stepping straight back; a player's own way of fighting (circling,
  hitting in the rest) is not measured.

## Hard rule 1

Checked: the Snarlstump, its model and both bark textures, the heartwood icon and tile 26
are drawn by code in this repository; the names "Snarlstump", "Heartwood", "First fights"
are this game's own. No asset, sound, font or protected name was added. The only images
added are the test references `snarl-tiers.png`, `snarl-windup.png`,
`heartwood-items.png` (and the regenerated `palette.png`); all four were looked at.

## Suggestions for the next part

- 9D2 as planned: compact rows first (measure the old scenario at ≤ 5.0 kB/s), then
  targets and strikes in rooms with the early wind-up rows.
- `src/creatures/`, `src/bot/`, `src/health/`, `src/scenarios/` and `src/ui/CLAUDE.md` are
  within 50 bytes of their 8 000 budget: 9D2 should put its room rules into
  `src/enemies/CLAUDE.md` only.

## For the Pi side

No save format change, but worlds saved by this build can hold block 22 and item 273;
after a rollback of the main build heartwood shows as "Unknown item" and the heartwood
block behaves as air. Rooms of this build have no hostile creatures; the build id keeps
host and guests on the same build. No new build variables, packages or lazy chunks.
