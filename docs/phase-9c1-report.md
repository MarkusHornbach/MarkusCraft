# Phase 9 part C1 report – Hunting in single-player

Plan: `docs/phase-9c-plan.md` (part 9C1). Branch `ccr-5f31d540-fxhdro` (the session's
branch), started from `main` with the plan merged.

## Step 1: measured first

**Camps on the bot's 12 worlds (AC6.1)**, `npx vite-node scripts/campStats.ts --bot`
(generator 4, trees "Few"; horizontal distance from the spawn to the camp's centre):

| World         | Nearest Tufthop | Nearest Bramblebuck (≤ 256) |
| ------------- | --------------- | --------------------------- |
| 1 flat        | 12              | 49                          |
| 1 balanced    | 12              | 49                          |
| 1 hilly       | 12              | none (nearest 260)          |
| 1337 flat     | 12              | 108                         |
| 1337 balanced | 12              | 108                         |
| 1337 hilly    | 16              | 130                         |
| 42 flat       | 12              | 108                         |
| 42 balanced   | 12              | 108                         |
| 42 hilly      | 12              | 108                         |
| 2024 flat     | 12              | 69                          |
| 2024 balanced | 12              | 166                         |
| 2024 hilly    | 12              | 166                         |

11 of 12 worlds have both species within 256. Seed 1 hilly's nearest Bramblebuck camp lies
260 from the spawn, so the plan's fallback (section 13) applies to that world only.

**An unknown block id in a chunk record:** `decodeChunk` accepts every id 0–255, and the
block lookup arrays (`BLOCK_SOLID`, `BLOCK_RENDER`, … sized 256) treat an id without a row
as air (not solid, not drawn, replaceable, opacity 0). So an older build loads a world with
the tuft block (21): the world is not "damaged", and the tuft blocks behave like air there
(invisible, walk-through, placeable over). No gap to fix.

## What was built

- **`src/hunting/`** (pure core, coverage scope): `damageOf`, `HUNT_DROPS`, `checkHit`, the
  `CreatureReader` of the action layer (`simReader`), food (`healOf`), the screen's
  `EatTimer`, `pickCreature` (the crosshair against creature boxes). Rules:
  `src/hunting/CLAUDE.md`.
- **Items 268–272** (raw meat, cooked meat, antler, tuft, antler spear), **block 21** (tuft
  block, tile 25, in the palette after the chest), **recipes 22–24** (spear at the
  workbench, cooked meat in the furnace, tuft block without a station), all level 1.
- **Creatures** have health (Tufthop 4, Bramblebuck 10). `CreatureSim.applyHit`: health
  falls, red tint, a push away from the hitter through the terrain rules, panic; a kill
  sets `DYING`, the creature rolls over and is removed after `CREATURE_DEATH_MS` with its
  respawn timer. The checksum covers health and the hit times.
- **Actions** `hit` (refusals `gone`, `reach`, `early`; drops on a kill, the event `hunt`;
  Creative one-hit) and `eat` (`mode`, `invalid`, `missing`, `healthy`; heal capped at 20).
- **The screen:** the nearer of block and creature is the target; a ring around the
  crosshair; the break input hits at the press and every 0.4 s while held; the place input
  with food held for 1.2 s eats, with a bar; "You are not hurt" at full health. The
  creature shader got one vec2 instance attribute (hurt, fall): still one draw call per
  species. Test API `aimAt`, `hit`, `target`, `eat`; creature rows carry `health`.
- **Chapter 6 "Hunting"**: tasks 22 Hunt 4 Tufthops, 23 Hunt 2 Bramblebucks, 24 Make an
  antler spear, 25 Make 8 cooked meat, 26 Make 4 tuft blocks, 35 XP each. Task type `hunt`;
  the static check takes hunt drops as a source and needs the species in a habitat.
- **The bot** hunts (`src/bot/hunt.ts`), eats when low, and gets hunt drops through
  `obtain`. `scripts/progressRun.ts` prints a "Hunting" section.
- **Specs:** `e2e/hunting.spec.ts` (AC5.1–AC5.6, four references) and one check in
  `e2e/mpRooms.spec.ts` (AC7.3).

## Feel values ("Gentle", plan 6.2, all constants in `src/game/config.ts`)

As planned, unchanged: Tufthop 4 health, Bramblebuck 10; damage hand 1, tools 2, spear 5;
`ATTACK_COOLDOWN_MS` 400, slack 50; knockback 4 b/s with a 3 b/s hop; hurt tint 250 ms;
death fall 600 ms; panic 4 s; `EAT_MS` 1200; raw meat heals 2, cooked 6;
`CREATURE_PICK_MARGIN` 0.1. Bot values in `src/bot/hunt.ts`: give-up 60 s, 5 in a row
fail, camps within 256, eats below `BOT_MIN_HEALTH + 6` (14).

## Acceptance criteria

| AC          | Where                                                                                           |
| ----------- | ----------------------------------------------------------------------------------------------- |
| AC1.1–AC1.2 | `src/hunting/hit.test.ts`                                                                       |
| AC1.3       | `src/hunting/pick.test.ts`; no allocation by code review (below); the screen in spec            |
| AC2.1–AC2.2 | `src/creatures/` tests (hit, push at a cliff edge and a shore, panic, dying, checksum)          |
| AC3.1–AC3.3 | `items.test.ts`, `blocks.test.ts`, `recipes.test.ts`, `food.test.ts`, checksums                 |
| AC4.1–AC4.2 | `src/progress/hunt.test.ts`, `tables.test.ts`, `check.test.ts`                                  |
| AC5.1–AC5.6 | `e2e/hunting.spec.ts`                                                                           |
| AC6.1       | step 1 (above)                                                                                  |
| AC6.2       | `bot.slow.test.ts`, `botV3.slow.test.ts`, `botLoot.slow.test.ts`                                |
| AC6.3       | `scripts/progressRun.ts` (below)                                                                |
| AC7.1       | `npm run check`, `npm run build` (its one note, `INEFFECTIVE_DYNAMIC_IMPORT`, is on `main` too) |
| AC7.2       | every old reference unchanged except `palette.png` (decision below)                             |
| AC7.3       | `e2e/mpRooms.spec.ts`, "Phase 9C1 AC7.3"                                                        |
| AC7.4       | `e2e/bench.spec.ts`, `e2e/animals.spec.ts`, `simSpeed.solo.test.ts` (below)                     |
| AC8.1       | this report, `src/hunting/CLAUDE.md` and the pointers                                           |

## Measured

**progressRun** (`npx vite-node scripts/progressRun.ts`, 12 worlds, generator 4): all 12
complete, light errors 0, no death, lowest health 17.

| What                          |    Median (min) |       Max (min) |
| ----------------------------- | --------------: | --------------: |
| Total, chapters 1–5           |            31.9 |            37.9 |
| Chapter 6 Hunting             |             6.2 |            10.0 |
| 22 Hunt 4 Tufthops            |             2.4 |             5.2 |
| 23 Hunt 2 Bramblebucks        |             2.7 |             7.1 |
| 24 / 25 / 26                  | 0.0 / 0.3 / 0.1 | 0.0 / 0.4 / 0.2 |
| Largest gap between level-ups |             6.3 |             9.1 |

Every target holds (medians). Hunting: 12 of 12 runs hunted, 3 give-ups over all runs (at
most 1 per task), cooked meat eaten 0 times; hits per kill: Tufthop 2.0, Bramblebuck 5.0
(the bot holds its pickaxe: the spear needs the antler of task 23). Safe zone unchanged:
53.4 / 140.4, `SAFE_RADIUS` 176.

**Bench (AC7.4):** `simSpeed.solo.test.ts` (32 creatures ≤ 0.15 ms per tick, now with
health and hits in the tick) passes; `e2e/animals.spec.ts` AC5.4 (32 creatures cost the
same draw calls as before) and the bench suite (`e2e/bench.spec.ts`, 17 tests) pass. Frame
times from software WebGL are no evidence; the next `perf-run` on a real device covers it.

## Decisions and deviations

- **The bot's sim starts at chapter 6**, not at task 1 (plan 6.9 says it is stepped during
  chapters 1–5 too). The bot ignores creatures there, so stepping it would only cost time;
  starting it later keeps chapters 1–5 identical to 9B. The safe-zone measure stops at
  chapter 6 (hunting leaves the safe zone by design; hostile camps come in 9D).
- **The bot walks over land to camps and in the chase** (`walkTo` with `maxDrop`
  `FALL_FREE_BLOCKS`), not with its digging moves: digging under the sea drowned it. No
  `huntWalkFactor` was needed; chase steps count as walking.
- **A give-up moves on to another camp** instead of the next creature of the same camp
  (seed 42 balanced gave up five times in a row at one camp whose creatures stood behind
  water). A camp found empty waits for its respawn before it is tried again.
- **The bot's last hit time lives on the bot** across hunts, so a new chase never meets
  `early`.
- **Fallback for seed 1 hilly (plan 13)** was not needed: the Bramblebuck camp lies 260
  from the spawn but within 256 of where the bot stands when chapter 6 opens.
- **"Every recipe crafted" (AC6.2)** is read as recipes 22–24: the bot never crafted
  recipes 5, 6, 8, 9, 14, 15, 18 and 19 before this part either. The slow tests assert
  22–24 and at least 6 kills (`BotRun.recipesCrafted`; the name `crafted` is reserved for
  the record field by the pipeline guard).
- **Eats are 0** over the 12 runs: the bot's health never falls below 17. `eat` is
  exercised by `src/bot/hunt.test.ts` instead.
- **The report's total** is chapters 1–5 minus loot trips; chapter 6 has its own row.
- **`palette.png` was regenerated** (AC7.2): the tuft block is a placeable block, so the
  Creative palette gains it as plan 6.3 says. The image was looked at: a third row with the
  tuft block, nothing else moved. The palette count in `inventoryScreen.spec.ts` and
  `torch.spec.ts` is now 19.
- **The tile atlas and item icon checksums** were re-pinned (AC3.3, deliberate).
- **Stack size:** food and materials stack to 99 like other items; the spear 1.
- **Creative:** a hit kills and plays the death fall; nothing drops.
- **References** are taken at the specs' default 960 × 540 view, not 1280 × 720.
- **The pickup notice** after a kill shows the last drop only ("+4 Tuft"), as the existing
  notice does for several items.
- **Specs close in before each hit:** a hit creature flees, so `closeIn` tries four sides
  until `target()` is the creature. Test camps lie on land (spawn + 40 x for the
  Bramblebuck, + 40 z for the Tufthop; − 40 is water on seed 1337).
- **AC1.3 allocation by code review** (as 9A1 AC3.4): `pickCreature` works on scalars, a
  caller-owned result and a box buffer that `CreatureShell` grows only when the number of
  drawn creatures exceeds it.
- **The new spec** is not in `e2e/shards.json`; the last shard picks it up
  (`scripts/ci/timings.mjs`).

- **Older specs that count the book, the recipes or the palette** were updated after the
  PR's first CI run (they had not been in the local runs): 26 tasks and "5 more chapters"
  (`progress.spec.ts`, `taskTracker.spec.ts`), 24 recipe rows (`crafting.spec.ts`,
  `recipeRows.ts`, `touchLayout.spec.ts`), 19 palette slots (`touchLayout.spec.ts`).
  `mpHealth.spec.ts` now polls the hearts after a guest's death: the overlay comes with the
  host's answer, the hearts with the next frame, and CI read them in between.

## Known issues

- None that fail a test. The bot hunts Bramblebucks with its pickaxe (5 hits): a player
  with a spear needs 2, so chapter 6 is likely shorter for players than the bot says.

## Hard rule 1

Checked: every new texture (tile 25, five item icons) is painted by code in
`src/render/textures/`; no image, sound or font was added except the four reference
screenshots (`repoHygiene.test.ts` counts 71). Item, block, species and task names are
original. A search of the changed files for third-party game names finds only the hard
rule's own text in `CLAUDE.md`.

## Suggestions for the next part

- 9C2: rooms (plan 6.12). `CreatureShell.pick` returns null in a room; 9C2 lifts that.
- If the device tests ever show hunting too slow, the bot's Bramblebuck hits (5 per kill)
  are the pessimistic side; a spear-first order would need the antler from somewhere else.

## For the Pi side

Nothing new to configure. No save format change; worlds saved by 9C1 can hold block 21 and
items 268–272. After a rollback of the main build, those items show as "Unknown item" and
the tuft blocks behave as air (step 1). Room messages carry the new item ids; the build id
keeps host and guests on the same build. No new build variables, packages or lazy chunks.
