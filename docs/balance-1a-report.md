# Balance 1a report – combat balance, single-player

Plan: `docs/balance-1-plan.md` (part Balance 1a). Branch `claude/tender-ride-bcq8be` (the
session's branch). The rules now live in `src/combat/CLAUDE.md`.

## Nightly state found at the start

Issue "Nightly status" (#70): the flake hunt was cancelled, no failing tests; quarantine
candidates exist and are left to the Test sessions (plan, decision 1). Latest `perf-run`
issue: #37 (all green).

## What was built

1. **Melee per item** (`2dfa13c`): damage, cooldown and reach per item (`meleeOf`; hand,
   tool, spear, two swords), `Vitals.hitReadyMs` (the cooldown of the item of the last
   hit), `reach` against the held item's reach + 0.5, the pick on the screen with the held
   item's reach and a wider pad and touch margin, item facts with "Reach N"; the screen's
   press buffer (`ATTACK_BUFFER_MS` 300) and the cooldown arc; test API `attackCooldown()`.
2. **Knockback, camp aggro, stagger** (`6bf5289`): only the opening hit pushes a hostile
   creature; a fight pulls the camp's calm mates in (`pullMate`, `campPulls`); a camp's
   wind-ups and telegraphs are `CAMP_WINDUP_GAP_MS` apart.
3. **`src/combat/`** (`687dd02`): the fight policy (attentive, careless, kiter), the duel
   simulator on the real core, the arena world, the bands as data,
   `bands.slow.test.ts`, `scripts/duelRun.ts`.
4. **Tuning** (`43c905d`): the feel values below, until the bands hold (one known row).
5. **The bot** (`d0cfa83`): Snarlstump and Cragkeeper fights through the policy
   (`src/bot/policyFight.ts`), the report's camp pulls and bot seconds per fight; hunting
   chases at sprint speed, camps over land.
6. **The arena** (`3b3499e`): lab scenario `arena`, "Single Snarlstump", "Single strong
   Snarlstump", "Strong Cragkeeper camp", "Clear creatures", the fight readout
   (`src/combat/readout.ts`, test API `lastFight()`), `e2e/arena.spec.ts`.
7. **Specs and docs** (`021f549`, `a063eea`, this commit): `e2e/attackCooldown.spec.ts`
   (reference `attack-arc`), the fight specs on the new values, `src/combat/CLAUDE.md`, the
   nested docs trimmed to pointers, root rows 9A1–9C2 moved to `docs/architecture.md`.

## Final feel values

Snarlstump (tier 1 / 2): health 27 / 40, wind-up 850 / 850 ms, damage 2 / 2, cooldown
700 / 700 ms (chase speed, aggro radius, scale unchanged). Cragkeeper (tier 1 / 2): health
170 / 200, slam 5 / 5 after 900 / 1000 ms, cooldown 1 400 / 1 200 ms, lunge 7 / 8, dazed
900 / 700 ms, lunge cooldown 4 s (telegraph 900 / 800 ms unchanged). Melee: hand 1 /
400 ms / 2.5, tool 2 / 500 ms / 2.5, antler spear 5 / 700 ms / 3.5, stone sword 6 / 650 ms
/ 3, iron sword 8 / 650 ms / 3. `CAMP_WINDUP_GAP_MS` 500, `ATTACK_BUFFER_MS` 300,
`MELEE_REACH_TOLERANCE` 0.5, `NOTICE_SPREAD_MS` 600 (simulator only). These are the feel
values the session chose as constants (testing principle); the owner judges them in
`?lab=arena`.

## Tuning (step 5, AC1.6)

### The model changes the tuning needed

With the plan's starting values the attentive policy dodged nearly every slam (B1 lost
0 %): a planted 700 ms wind-up is escaped from the engage gap in about 230 ms, so every
reaction of 250–450 ms dodged, and one reaction per duel made a duel dodge all wind-ups or
none. Four changes to the model, each the smallest that made a band measurable:

| Change                                                                                                                              | Where                  | Why                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Each new state of a foe is noticed up to `NOTICE_SPREAD_MS` (600) late, drawn per state (seeded)                                    | `duel.ts`              | One reaction per duel made the loss a step function of the reaction (0 % at 250 ms, death at 400 ms); attention split over a camp is per event                 |
| The dodge steps away from every foe within the dodge gap + 1 (the wind-up counted twice)                                            | `policy.ts` `dodge`    | A dodge from one foe walked into its camp mate (the plan's fallback: widen the dodge)                                                                          |
| Below `eatBelow` with food and a wind-up near, the attentive player backs off first                                                 | `policy.ts`            | In a camp of 3 a wind-up is always near: F1 rows died with food unused                                                                                         |
| The kiter's retreat: away from every near foe; beyond `KITE_RADIUS` (12) from where it first hit, along the circle round that point | `policy.ts` `kiteAway` | A straight retreat drifts past the chase leash, the camp gives up and heals: K1 never won (100 % timeouts); a single foe flip-flopped a kiter between two foes |

### The tuning table

Each line is a change from the plan's starting values (6.6) with the band it fixed. Order
of the plan: health, cooldowns, damage, weapon cooldowns (unchanged); the wind-up is a feel
value of the starting table, not geometry, and was needed because no other lever moves the
dodge rate.

| Constant                                                                            | Start       | Final     | Band it fixed                                                                        |
| ----------------------------------------------------------------------------------- | ----------- | --------- | ------------------------------------------------------------------------------------ |
| `SNARL_HEALTH_1` / `_2`                                                             | 24 / 40     | 27 / 40   | B1–B3 exposure (5 stone-sword hits), per-foe 3.5 s                                   |
| `SNARL_WINDUP_MS_1` / `_2`                                                          | 700 / 600   | 850 / 850 | With the notice spread: B1 30 %, B4 40 % (600 ms gave B4 deaths 37 %)                |
| `SNARL_DAMAGE_1` / `_2`                                                             | 3 / 4       | 2 / 2     | B1 and B4 deaths (3 and 4 gave a death tail in camps of 3)                           |
| `SNARL_COOLDOWN_MS_1` / `_2`                                                        | 1200 / 1100 | 700 / 700 | B2 careless losses (a careless player takes every slam)                              |
| `CRAG_HEALTH_1` / `_2`                                                              | 90 / 130    | 170 / 200 | B5 time to kill 7.7 s → 14.0 s (band 12–25), B6 deaths                               |
| `CRAG_WINDUP_MS_2`                                                                  | 800         | 1000      | B7 deaths 37 % → 16 %                                                                |
| `CRAG_SLAM_DAMAGE_2`                                                                | 6           | 5         | B7 lost 90 % → 70 %, F1-B7 deaths                                                    |
| `CRAG_COOLDOWN_MS_1` / `_2`, `CRAG_SLAM_DAMAGE_1`, `CRAG_WINDUP_MS_1`, lunge values | start       | start     | –                                                                                    |
| `CAMP_WINDUP_GAP_MS`                                                                | 500         | 500       | Tried 250–1000: a wider gap made deaths worse (planted mates wind up at point blank) |

### Bands that do not hold

- **B1 deaths 1 % (band 0 %):** one duel of 100, a camp of 3 against a reaction of 439 ms.
  No point of the grids (tier-1 wind-up 750–950, notice spread 400–800, damage 2–3, cooldown
  500–1100, health 24–30, the camp gap) gave B1 a median of 30–50 % with 0 deaths: camps of
  3 lose about twice what camps of 2 lose, and the band's median lies between them.
  **Proposal to the owner:** B1 deaths ≤ 2 %. `bands.slow.test.ts` pins the exact failure
  (`B1: deaths 1 %`); the band is not widened.

## Measurements

### The duel table (`npx vite-node scripts/duelRun.ts`, AC1.6)

Duel table: seed 1337, 100 duels per row

| Row            | Fight                                          | Lost (median) |     Band | Deaths |     Band | Per foe s (median / p90) | Total s (median / p90) | Hits | Slams taken / dodged | Lunges taken / dodged | Eats | Fails          |
| -------------- | ---------------------------------------------- | ------------: | -------: | -----: | -------: | -----------------------: | ---------------------: | ---: | -------------------: | --------------------: | ---: | -------------- |
| B1             | tier-1 camp of 2–3 (stone sword), attentive    |          30 % |  30–50 % |    1 % |    0–0 % |          3.5 / 3.8 (2–4) |             8.0 / 10.7 | 12.3 |            3.5 / 4.0 |             0.0 / 0.0 |  0.0 | B1: deaths 1 % |
| B2             | tier-1 camp of 2–3 (stone sword), careless     |          60 % | 60–100 % |   31 % |  20–60 % |                3.3 / 3.3 |              6.6 / 9.9 | 11.4 |            6.7 / 0.0 |             0.0 / 0.0 |  0.0 | holds          |
| B3             | tier-1 camp of 2–3 (spear), attentive          |          40 % |  40–65 % |    5 % |    0–5 % |                4.4 / 4.7 |             9.6 / 13.4 | 14.6 |            4.6 / 5.4 |             0.0 / 0.0 |  0.0 | holds          |
| B4             | tier-2 camp of 2–3 (iron sword), attentive     |          40 % |  35–60 % |    4 % |    0–5 % |                3.6 / 3.8 |             7.8 / 10.8 | 12.3 |            3.7 / 4.1 |             0.0 / 0.0 |  0.0 | holds          |
| B5             | Cragkeeper tier 1 (iron sword), attentive      |          50 % |  50–80 % |   18 % |   5–25 % |      14.0 / 14.5 (12–25) |            14.0 / 14.5 | 21.6 |            2.5 / 2.5 |             0.0 / 0.0 |  0.0 | holds          |
| B6             | Cragkeeper tier 1 (iron sword), careless       |         100 % |        – |  100 % | 50–100 % |                    – / – |                  – / – | 15.0 |            4.0 / 0.0 |             0.0 / 0.0 |  0.0 | holds          |
| B7             | Cragkeeper tier 2 (iron sword), attentive      |          70 % |  60–85 % |   16 % |  10–35 % |              16.3 / 16.9 |            16.3 / 16.9 | 24.4 |            2.8 / 3.1 |             0.0 / 0.0 |  0.0 | holds          |
| F1-B1          | B1 with 2 cooked meat                          |          30 % |        – |    0 % |    0–0 % |                3.7 / 4.2 |             8.7 / 11.9 | 12.4 |            3.6 / 4.6 |             0.0 / 0.0 |  0.5 | holds          |
| F1-B3          | B3 with 2 cooked meat                          |          40 % |        – |    0 % |    0–0 % |                4.8 / 5.3 |            10.9 / 15.6 | 14.9 |            4.9 / 6.2 |             0.0 / 0.0 |  0.9 | holds          |
| F1-B4          | B4 with 2 cooked meat                          |          40 % |        – |    0 % |    0–0 % |                3.9 / 4.3 |             8.9 / 12.4 | 12.4 |            3.9 / 4.7 |             0.0 / 0.0 |  0.7 | holds          |
| F1-B5          | B5 with 2 cooked meat                          |          50 % |        – |    0 % |    0–0 % |              15.2 / 16.1 |            15.2 / 16.1 | 22.0 |            2.7 / 2.6 |             0.0 / 0.0 |  1.3 | holds          |
| F1-B7          | B7 with 2 cooked meat                          |          50 % |        – |    0 % |    0–0 % |              18.2 / 19.2 |            18.2 / 19.2 | 25.0 |            3.6 / 3.2 |             0.0 / 0.0 |  1.8 | holds          |
| K1             | B1 with the kiter                              |           0 % |        – |    0 % |    0–0 % |              19.9 / 23.0 |            43.5 / 69.1 | 17.1 |            0.0 / 0.0 |             0.0 / 0.0 |  0.0 | holds          |
| O1-hand        | one tier-1 Snarlstump (hand), attentive        |          40 % |        – |    0 % |        – |              12.0 / 12.9 |            12.0 / 12.9 | 27.0 |            3.5 / 2.7 |             0.0 / 0.0 |  0.0 | holds          |
| O1-tool        | one tier-1 Snarlstump (tool), attentive        |          20 % |        – |    0 % |        – |                7.8 / 8.4 |              7.8 / 8.4 | 14.0 |            2.3 / 1.7 |             0.0 / 0.0 |  0.0 | holds          |
| O1-spear       | one tier-1 Snarlstump (spear), attentive       |          10 % |        – |    0 % |        – |                4.3 / 4.5 |              4.3 / 4.5 |  6.0 |            1.1 / 0.9 |             0.0 / 0.0 |  0.0 | holds          |
| O1-stone sword | one tier-1 Snarlstump (stone sword), attentive |          10 % |        – |    0 % |        – |                3.4 / 3.5 |              3.4 / 3.5 |  5.0 |            0.6 / 0.5 |             0.0 / 0.0 |  0.0 | holds          |
| O1-iron sword  | one tier-1 Snarlstump (iron sword), attentive  |          10 % |        – |    0 % |        – |                2.7 / 2.8 |              2.7 / 2.8 |  4.0 |            0.6 / 0.4 |             0.0 / 0.0 |  0.0 | holds          |

K1: total 43.5 s against B1's 8.0 s (at least 1.5×: holds)
O1: 12.0 > 7.8 > 4.3 > 3.4 > 2.7 s (holds)

### The bot (12 worlds, `scripts/progressRun.ts`, AC1.7–AC1.9)

Every run completes, no death, light errors 0; chapters 1–6 without aggro or damage and
chapters 1–7 without guard aggro (`fightFailures`, the three bot slow tests pass).

| Chapter (median / max min) | `main`      | Balance 1a  |
| -------------------------- | ----------- | ----------- |
| 1–5 total                  | 32.8 / 38.8 | 32.7 / 38.8 |
| 6 Hunting                  | 6.2 / 10.0  | 6.3 / 24.6  |
| 7 First fights             | 8.8 / 12.8  | 9.5 / 11.7  |
| 8 Guarded shafts           | 7.9 / 13.0  | 9.4 / 16.1  |

Chapters 1–5 are the same per world (the total's median differs by rounding over the
runs). Per world (estimated player minutes; lowest health over the run and in the fights;
eats and retreats in tasks 27–30):

| World         | Ch. 7 | Ch. 8 | Lowest | Lowest in fights | Eats | Retreats |
| ------------- | ----: | ----: | -----: | ---------------: | ---: | -------: |
| 1 flat        |   9.3 |   5.7 |     12 |               12 |    4 |        0 |
| 1 balanced    |   9.5 |   5.8 |     12 |               12 |    4 |        0 |
| 1 hilly       |   5.5 |  12.2 |     12 |               12 |    4 |        0 |
| 1337 flat     |   9.6 |   9.0 |     12 |               12 |    4 |        0 |
| 1337 balanced |   9.7 |  10.9 |     12 |               12 |    4 |        0 |
| 1337 hilly    |  11.7 |   5.7 |     12 |               12 |    4 |        0 |
| 42 flat       |  11.2 |   9.8 |     12 |               12 |    4 |        0 |
| 42 balanced   |   7.0 |   5.7 |     14 |               14 |    0 |        0 |
| 42 hilly      |   7.4 |  15.3 |     12 |               12 |    4 |        0 |
| 2024 flat     |   9.8 |  10.2 |     20 |               20 |    0 |        0 |
| 2024 balanced |  11.3 |  16.1 |     12 |               12 |    4 |        0 |
| 2024 hilly    |   7.7 |   3.3 |     12 |               12 |    4 |        0 |

Fights (medians over the runs): task 27 one fight of the camp (3 kills), 1 slam taken, 15
dodged, 17.2 bot s per fight, lowest 16; task 30 two slams and two lunges taken, 9 and 6
dodged, 4 eats, lowest 12, 46.4 bot s; camp pulls 0 (median). Cragkeepers defeated in 12 of 12 runs (tier 1 in 2, tier 2
in 10).

### Performance (`npm run test:perf`, this container)

`sim.median` 0.065 ms (limit 0.15), `sim.hostile` 0.090 ms (0.2), `sim.guard` 0.104 ms
(0.25), `actions.apply` 0.0006 ms; the creature brake (`npm run test:brakes`) passes. The
hostile soak and the camp checksums are unchanged. Software numbers only; no device
measurement was needed (no new drawing beyond one CSS ring).

## Decisions and deviations

- A strike from the hostile soak showed a Snarlstump falling 4 blocks: in the air,
  `steer` checked the x and z columns but not the diagonal one. Fixed for hostile species
  only (`brain.ts`); for animals the same fix changed a bot hunt of the generator-4 loot run,
  so animals keep their paths (known issue below).
- The Cragkeeper's lunge never starts in the duels (the attentive player stays within the
  slam's gap); the lunge values stay the plan's starting values.
- `enemiesNet.test.ts` AC12.5: the guest walks away 500 ms before the slam on its screen
  (9D2: 300 ms into an 800 ms wind-up), so the test still exercises the grace.
- **Room traffic (step 3):** with camp aggro a pulled camp sends more creature rows; the
  9E2 test's bound moves to the plan's 8.0 kB/s (measured 6.45 kB/s, all rows); 1b
  measures the rooms properly (AC2.4).
- **The bot's hunt chases at `SPRINT_SPEED`** without the path factor (step 6): with the
  slower knockback-free hunts the 12-world run first showed chapter 6 at 14.2 min against
  `main`'s 6.2 and two drownings; a player sprints after a fleeing animal. With this,
  chapter 6's median is 6.3 (AC1.9 holds, +0.1).
- **`walkToCamp` tries a land path from the bot's own cell first**, then from the surface
  above it: the bot stood on tree leaves, where the old surface search started on the
  canopy and found no way. A camp it cannot reach over land is skipped for the run.
- **A straight walk to a camp only when the line has no lake** (`dryLine`: at most 6 water
  columns in a row); the straight walk drowned the bot twice.
- **The bot fights inside the camp's leash less 6** (`FIGHT_LEASH_MARGIN`): the policy's
  backing off took the bot past the leash, the camp gave up and healed (many 90 s
  give-ups); outside the area every move but hit, eat and retreat steps back towards the
  camp. Foes are all creatures of the species within the fight radius; a fight is won
  when one died and none fights any more.
- **The arena** uses seed 99 (Flat, Few): seed 1337's Flat spawn lies 15 above the lowest
  ground within 20, seed 99's within 3. Its floor spans 40 × 40, so `registry.test.ts`'s
  limit for placements grows from 16 to 20 of the anchor. The plan's "stand in the room and
  press Cragkeeper camp" needs a free centre, but the room's centre is the log column:
  a guard test camp beside a log column two high takes the column as the chamber's centre
  (`guardSiteAt`; on a real shaft's stair the jump's spot is next to the shaft's column, so
  `devPanel.spec.ts` AC8.2 now checks the column, not the feet cell).
- **The readout** counts the hit that provokes a fight (it lands in the step before the
  creature targets the player); dodged = the sim's missed slams and dashes (alone every
  strike aims at the player). It never counts in a room (lab worlds only).
- **Spec changes (AC1.11):** `enemies.spec.ts` (health 27 / 40, six and eight spear hits,
  spear cooldown 42 steps, wind-up 51 steps; the wind-up reference is taken at step 25
  instead of 24 and still matches), `guards.spec.ts` (health 170, 22 iron-sword hits at 39
  steps, the dash 7), `hunting.spec.ts` (an early press is buffered, not refused `early`),
  `devPanel.spec.ts` (the four new buttons: 97 controller targets; selectors by tier and
  count), `mpHunting.spec.ts` (`guestHit` steps the room until the guest's screen
  cooldown is over: `tickRoom` passes no simulated time, so the buffered press never
  fired).
- **Docs:** `src/ui/CLAUDE.md` had no room for the pointer: its list of reports per screen
  moved to `docs/architecture.md`, "Reports per screen".

## Acceptance criteria

- AC1.1–AC1.5: unit tests (`hit.test.ts`, `items.test.ts`,
  `pick.test.ts`, `campFight.test.ts`), the hostile soak, `simSpeed.perf.test.ts`;
  AC1.3: `e2e/attackCooldown.spec.ts` (reference `attack-arc`, looked at: a half-filled
  lower arc outside the creature ring).
- AC1.6: every band holds except **B1's deaths (1 %)**, pinned in `bands.slow.test.ts`
  with the proposal above; `duel.test.ts` prints the same table twice.
- AC1.7–AC1.9: above (chapter 6 +0.1 min, chapters 1–5 unchanged).
- AC1.10: `e2e/arena.spec.ts`, `devTools.test.ts`, `registry.test.ts`, `readout.test.ts`.
- AC1.11: the spec changes listed under decisions; run locally with
  `MC_CONTAINER_GPU_STALL=1` (new specs `--repeat-each 3`): enemies, guards, hunting, lab,
  devPanel, arena, attackCooldown, mpEnemies, mpGuards, mpHunting, animals, kitAll, zones,
  mpAnimals, mpRooms.
- AC1.12: `npm run check`, `npm run build` and `npm run docs:budget` pass.

## Known issues

- Animals can still fall into a pit diagonally from a ledge in the air (`steer`, see above).
- Chapter 6's maximum grew (10.0 → 24.6 min, seed 2024 balanced and hilly): two or three
  Bramblebuck hunts there give up after a long chase before another camp works. The median
  holds; a better pick of the next camp would shorten them.
- The bot never kites and never uses the lunge's daze on purpose; the policy dodges
  lunges by side-steps only.
- Hard rule 1: checked; no third-party assets or names (the arena, the arc and the readout
  are code and CSS).

## Suggestions

- Owner: decide B1's death band (proposal ≤ 2 %), then judge each weapon in `?lab=arena`
  against "Single Snarlstump", "Snarlstump camp" and "Cragkeeper camp".
- 1b: the host's reach check per item and the guest's buffer on the host's clock (6.11);
  the room specs' `tickRoom` helpers should step a guest's screen time where a hit follows.
- A later bot part could pick hunting camps by expected time rather than distance.

## For the Pi side

Nothing: no build variable, protocol or preview change in 1a.
