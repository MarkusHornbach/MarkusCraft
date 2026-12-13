# Balance 1 plan – Combat balance: fights that matter

Read `CLAUDE.md`, `src/enemies/CLAUDE.md`, `src/guards/CLAUDE.md`, `src/hunting/CLAUDE.md`,
`src/creatures/CLAUDE.md`, `src/health/CLAUDE.md`, `src/bot/CLAUDE.md`,
`src/scenarios/CLAUDE.md`, `src/items/CLAUDE.md`, `src/input/CLAUDE.md` and `docs/testing.md`
first. Then read the "Decisions and deviations" of `docs/phase-9c1-report.md`,
`docs/phase-9d1-report.md`, `docs/phase-9e1-report.md` (single-player) and
`docs/phase-9c2-report.md`, `docs/phase-9d2-report.md`, `docs/phase-9e2-report.md` (rooms,
Balance 1b only), plus `docs/lab-1b-report.md` (dev tools).

Balance 1 has two parts, each with its own implementation session, branch and pull request;
1b starts from `main` with 1a merged:

- **Balance 1a, single-player:** melee reach and attack cooldown per item, the buffered
  press and the cooldown arc, knockback only on the first hit, camp aggro with staggered
  wind-ups, new enemy feel values, the pure duel simulator with its target bands as tests,
  the shared fight policy (bot and simulator), the bot's fights, the lab scenario `arena`
  with its dev tools. Branch: the one assigned to the cloud session, else
  `balance-1a-solo`.
- **Balance 1b, rooms:** the host's hit check with the new reach and cooldown, the guest's
  buffered press and arc, camp aggro and staggered wind-ups in rooms, the traffic measured
  against Phase 9E2's, the room specs. Branch: the assigned one, else `balance-1b-rooms`.

## 1. Goal

The owner: no fight is a challenge. Snarlstumps and even Cragkeepers die in a few clicks.
The adventure stays the centre of the game, so fights must matter, but they must not be
hard or frustrating. After Balance 1:

- A tier-1 Snarlstump camp fought with a stone sword costs an attentive player about a third
  to a half of their health. A careless player can die there.
- A first Cragkeeper fight costs half or more. Death is possible but not the rule.
- Food in a fight is a tactic that saves a fight going badly.
- Every number is a constant in `src/game/config.ts`. The target bands live in unit tests
  that run a deterministic duel simulator on the real pure core. The owner judges the feel
  in one place, `?lab=arena`.

## 2. Findings of the planning session (2026-12-13)

Verified in the code (`main` at `8f9dca7`):

1. **Reach.** The crosshair picks creatures within `REACH` 5; the action layer accepts a hit
   whose eye is within `HIT_REACH` = `REACH + REACH_TOLERANCE` = **6.5** of the box. A
   Snarlstump's slam strikes at a box gap ≤ `SNARL_STRIKE_REACH` 1.8. Phase 9D accepted
   kiting as "gentle" (`docs/phase-9d-plan.md`, "Hitting from range is easy").
2. **Speed.** The player walks at 4.3 and sprints at 5.6; Snarlstumps chase at 3.4 / 3.8,
   Cragkeepers at 3.0 / 3.3. So **kiting stays possible at any reach** for a player who
   keeps moving. A shorter reach makes it cost attention and time, not impossible. That is
   intended (the kiting band, 6.8).
3. **One cooldown.** `ATTACK_COOLDOWN_MS` 400 for every item (`checkHit`, `Game.attack`, the
   bot). Iron sword 8 / 0.4 s = 20 damage/s. The stone sword kills a tier-1 Snarlstump (12)
   in 2 hits (0.4 s) and the spear in 3 hits (0.8 s), within its 800 ms wind-up.
4. **Damage taken.** Snarlstump slams 2 / 3 of 20 every wind-up plus a 1 600 / 1 400 ms rest;
   Cragkeeper slam 4 / 5, lunge 5 / 6.
5. **Knockback.** `applyHit` pushes a hostile creature 4 b/s with a hop on every hit except
   in the wind-up (planted), so a chasing Snarlstump is pushed out of its strike reach again
   and again. The Cragkeeper is never pushed.
6. **The daze.** The iron sword kills a tier-1 Cragkeeper (40) in 5 hits = 1.6 s; one
   telegraph (900 ms, planted) plus one daze (1 500 ms) gives about 6 free hits. The first
   lunge decides the fight.
7. **Weapons at hand.** The stone sword is open from level 1, so a chapter-7 player may hold
   it. Chapter 6 leaves 8 cooked meat (heals 6); chapter 8 makes the iron sword before task
   30; salve moss (heals 12) drops from Cragkeepers.
8. **Early clicks are lost.** A press during the cooldown is submitted and refused `early`
   without a sign. With slower weapons this would feel like "my click did nothing".
9. **Camps.** Each Snarlstump notices the player on its own (sight, aggro radius 10 / 12).
   A camp's mates usually notice together when the player walks up, but a hit from range
   pulls only the hit one.
10. **Traffic.** 9E2 measured 5.78 kB/s of creature rows (limit 8.0) and 16.99 kB/s in all
    (limit 20) with 12 Snarlstumps and 4 Cragkeepers fighting. Wind-up, telegraph, lunge and
    daze entries are sent at once in urgent rounds; a change to `chase` is an ordinary delta
    row. Camp aggro changes states that would change anyway when the mates saw the player.
11. **Bot.** `src/bot/fight.ts` and `guardFight.ts` hit whenever within `REACH` and at the
    cooldown, step back from a wind-up after `BOT_REACTION_MS` (300), side-step lunges, eat
    and retreat. They fight one creature at a time.
12. **Doc limits.** Root `CLAUDE.md` 23 829 of 25 000 bytes; `src/enemies/` 7 959,
    `src/guards/` 7 930, `src/creatures/` 7 984, `src/bot/` 7 993, `src/hunting/` 6 399 of
    8 000.

## 3. Decisions made with the owner (2026-12-13)

1. **Nightly:** no action. The only red was the flake hunt, cancelled by its 75-minute
   limit while re-running the room specs Test 1c2 changed; no test failed. The nine
   quarantine candidates come from runs before Test 1c2's fixes; the quarantine stays empty.
   Each part's report records the nightly state it found.
2. **Two parts**, 1a single-player and 1b rooms (as Phase 9).
3. **Melee reach per item:** a field of the item table, with defaults for the hand, tools and
   other items. Hand and tools 2.5, swords 3.0, the spear 3.5 (longer, but slower and
   weaker). Block reach stays `REACH` 5. The session's tolerance for a hit shrinks from 1.5
   to `MELEE_REACH_TOLERANCE` 0.5.
4. **Animals too:** one reach rule for every creature. The bot's chapter 6 time is measured
   (AC 1.9).
5. **Attack cooldown per item:** a field of the item table (same defaults scheme). A press
   during the cooldown is **buffered** (one press at most) and sent when the cooldown ends,
   if a creature is still aimed at. A **cooldown arc** under the crosshair shows the
   cooldown filling. Mouse, touch and controller alike.
6. **Knockback only on the first hit:** a hit on a hostile creature that is not fighting
   pushes as today; a hit on one that is fighting (chase, wind-up, recover, telegraph, lunge,
   daze) pushes nothing. Animals unchanged; the Cragkeeper is never pushed.
7. **Camp aggro with staggered wind-ups:** when a hostile creature starts a fight (by sight
   or by a hit), its camp's awake mates take the same target, under the existing leash and
   give-up rules. A camp starts at most one wind-up per `CAMP_WINDUP_GAP_MS` (500).
8. **Target bands, set A** (6.8): attentive and careless styles over 100 seeded duels; food
   is not used in the bands; with 2 cooked meat no attentive duel ends in death.
9. **`?lab=arena`** with a fight readout, "Single Snarlstump" (tier 1 / 2), "Clear
   creatures" and "Strong Cragkeeper camp" in the dev tools.
10. **Wider creature aim on touch and controller:** `CREATURE_PICK_MARGIN` 0.1 stays for the
    mouse; `CREATURE_PICK_MARGIN_PAD` 0.3 for touch and controller.
11. **Kiting band:** kiting stays possible but costs time (6.8).
12. **Shared fight policy:** one pure policy module drives the simulator's attentive style
    and the bot's fights.

## 4. Changes to the original scope

The owner's starting prompt (high level, 2026-12-13) proposed: melee reach ~3 against
creatures, a per-weapon cooldown field, new enemy feel values (e.g. no knockback on enemies
already chasing), camp aggro, a duel simulator with bands and `?lab=arena`. Agreed changes:

| #   | Change                                                                                                                                                                                                                                                                                                               | Reason                                                                                                                                               |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Split into 1a (single-player) and 1b (rooms)                                                                                                                                                                                                                                                                         | The scope is larger than any earlier single part; rooms need their own traffic measurement and specs (as 9C–9E).                                     |
| 2   | Reach is a per-item field (2.5 / 3.0 / 3.5), not one constant 3                                                                                                                                                                                                                                                      | Gives the spear a role (reach against speed and damage) at the cost of one field; the order hand < tool < spear < swords stays in damage per second. |
| 3   | Session tolerance for hits 0.5 instead of 1.5                                                                                                                                                                                                                                                                        | 1.5 on top of 3 would leave a 4.5 reach in the rules; rooms keep their rewind slack for latency.                                                     |
| 4   | Buffered press and cooldown arc                                                                                                                                                                                                                                                                                      | Slower weapons would otherwise swallow early clicks silently (finding 8): the frustration the owner wants to avoid.                                  |
| 5   | Knockback: first hit only (the "e.g." made concrete)                                                                                                                                                                                                                                                                 | No push-away loop while fighting, but the opening hit still has its feedback; animals unchanged.                                                     |
| 6   | Staggered wind-ups per camp (`CAMP_WINDUP_GAP_MS`)                                                                                                                                                                                                                                                                   | With camp aggro, 2–3 slams in the same instant drain health in an unreadable burst; pacing keeps every slam readable and dodgeable.                  |
| 7   | Bands set A with an explicit careless style, death rates and a food check                                                                                                                                                                                                                                            | "Death only when careless" needs a measurable careless player; food stays the margin, not part of the band.                                          |
| 8   | Arena: fight readout, single Snarlstump, clear creatures, strong Cragkeeper                                                                                                                                                                                                                                          | The owner compares the feel with the bands; every band row is startable at once.                                                                     |
| 9   | Wider creature pick margin on touch and controller                                                                                                                                                                                                                                                                   | With reach 3 a moving target is harder to hold under the crosshair with a thumb stick.                                                               |
| 10  | Kiting band                                                                                                                                                                                                                                                                                                          | Makes "kiting is possible but not free" a tested promise instead of an accident of the numbers.                                                      |
| 11  | Shared fight policy for bot and simulator                                                                                                                                                                                                                                                                            | The bot then proves in real worlds what the bands measure in the arena; one model to tune.                                                           |
| 12  | Details approved with the plan (2026-12-13): item facts show reach; the cooldown follows the item of the last hit; a buffered press expires after 300 ms; the arena's chamber-like room; chapter 6 at most 1.0 min slower; root status rows 9A1–9C2 move; room traffic ≤ baseline + 5 % and a "camp pulled" scenario | Proposed by the planning session when the plan was shown; agreed by the owner as drafted.                                                            |
| 13  | B1's deaths at most 2 % instead of 0 % (owner, 2026-12-13, after Balance 1a)                                                                                                                                                                                                                                         | Balance 1a measured 1 %: no tuning gave B1 a median of 30–50 % with 0 deaths (`docs/balance-1a-report.md`)                                           |

## 5. Out of scope (do not build)

New weapons or items, armour, an equipment slot, level-based damage, blocking or dodge
inputs, new enemy species, projectiles, changes to world generation (camps, chambers,
checksums), knockback on players, stagger or stun of players, critical hits, sweep attacks,
changes to the death rules or to chapters 1–6 (they stay fight-free), a change of the save
format or the protocol's message kinds, a device test.

## 6. Specification

### 6.1 Where things live

- **New pure directory `src/combat/`** (no `three`, `peerjs`, DOM, `Math.random`,
  `Date.now`; in the ESLint pure list and the coverage scope; nested `src/combat/CLAUDE.md`):
  `policy.ts` (the fight policy, 6.7), `duel.ts` (the duel simulator, 6.8), `bands.ts`
  (the band table as data), `arenaWorld.ts` (the flat arena of the simulator), tests
  `policy.test.ts`, `duel.test.ts` (determinism, the readout), `bands.slow.test.ts` (the
  bands).
- `scripts/duelRun.ts`: prints the band table (6.8); `--rows <ids>`, `--duels <n>`, `--seed`.
- The item fields in `src/items/items.ts`; the hit rules in `src/hunting/attack.ts`; knockback
  in `src/creatures/CreatureSim.ts`; camp aggro and staggering in `src/enemies/hostile.ts`
  and `CreatureSim.ts`; the press buffer and arc in `Game.ts` and `src/ui/` (or `src/render/`,
  whichever holds the crosshair).
- Doc room: details go into `src/combat/CLAUDE.md`. The enemy, guard, creature and bot files
  replace their old numbers with a pointer instead of growing (6.12).

### 6.2 Melee reach and cooldown per item (1a)

- `ItemDef.weapon` gains `cooldownMs` and `reach` beside `damage`. Items without a weapon use
  `MELEE_HAND` (no item and every non-tool) or `MELEE_TOOL` (any tool) from `config.ts`:
  `{ damage, cooldownMs, reach }`. Pure helpers in `attack.ts`: `meleeOf(item)` returns the
  three; `damageOf` stays as a wrapper.
- Starting values (the simulator tunes them in step 1a-5; the order must hold in damage per
  second):

  | Item         | Damage | Cooldown ms | Reach | Damage/s |
  | ------------ | -----: | ----------: | ----: | -------: |
  | hand, other  |      1 |         400 |   2.5 |      2.5 |
  | any tool     |      2 |         500 |   2.5 |      4.0 |
  | antler spear |      5 |         700 |   3.5 |      7.1 |
  | stone sword  |      6 |         650 |   3.0 |      9.2 |
  | iron sword   |      8 |         650 |   3.0 |     12.3 |

- **The rule:** `checkHit` refuses `reach` when the eye is farther than `reach +
MELEE_REACH_TOLERANCE` (0.5) from the box, and `early` before `Vitals.hitReadyMs −
ATTACK_COOLDOWN_SLACK_MS`. `Vitals.lastHitMs` becomes `hitReadyMs` (the accepted hit's
  time plus the cooldown of the item that made it), so switching to a faster item after a
  slow hit gains nothing. Vitals are not saved: no format change. `HIT_REACH` goes;
  `ATTACK_COOLDOWN_MS` goes (the item table holds the values). `pipeline.test.ts` and the
  refusal reasons are unchanged.
- **The pick:** `CreatureShell.pick` and `pickCreature` take the held item's reach
  (`REACH` stays for blocks). The pick margin is `CREATURE_PICK_MARGIN` (0.1) with the mouse
  and `CREATURE_PICK_MARGIN_PAD` (0.3) with touch or controller (the input mode, `src/input/`).
- **Item facts** (`itemFacts`): a weapon reads `Damage 6 · Reach 3`; the hand's and tools'
  values are not shown (unchanged lines for tools apart from that).

### 6.3 The press buffer and the cooldown arc (1a, the screen)

- `Game.attack`: a press while `now < hitReadyMs` (the screen's own copy of the vitals' value,
  updated from `onResult`) is stored as **one** buffered press; holding behaves as today (a
  hit at each ready time). When the ready time comes, a buffered press sends `hit` if a
  creature is aimed at then; otherwise it is dropped. A buffered press older than
  `ATTACK_BUFFER_MS` (300) is dropped (no surprise hit long after a click).
- **The arc:** a thin ring segment under the crosshair (CSS, no canvas), drawn only while the
  cooldown runs after a hit, filling from 0 to 1 over the held item's cooldown; hidden in
  Creative, in menus and with the HUD hidden. It must not cover the crosshair's creature ring.
  Test API: `attackCooldown()` → `{ readyInMs, buffered }`.

### 6.4 Knockback (1a, `CreatureSim.applyHit`)

A hostile creature is pushed only when `isFighting(c)` was false before the hit (the hit that
starts the fight). Animals as today; a lunge-capable creature never. A kill as today.

### 6.5 Camp aggro and staggered wind-ups (1a, `hostile.ts`, `CreatureSim.ts`)

- **Pull:** when a hostile creature enters `chase` from a calm state (sight in
  `thinkHostile`, or `provoke`), every other creature of the same camp that is awake, not
  dying and not fighting, and whose own position is within its wander leash plus
  `CREATURE_LEASH_SLACK` of the camp centre, starts a chase of the same target in the same
  tick (`pullCamp`). It counts as `aggro` in `HostileStats` (field `campPulls` for the share).
  The pulled creature follows the ordinary give-up rules (chase leash, lose distance, stuck
  time); a pulled guard does not exist (guard camps hold one). No allocation in the tick.
- **Staggering:** `CampEntry` keeps `lastWindupMs`. A creature of the camp may enter `windup`
  (or `telegraph`) only when `now − lastWindupMs ≥ CAMP_WINDUP_GAP_MS` (500); otherwise it
  stays in `chase` at the engage gap (planted at the gap, facing the target) and tries again
  at the next tick. `creatureChecksum` covers `lastWindupMs` through its camp entry.
- Unit tests: pull by sight and by hit, no pull from beyond the leash, pull into a give-up,
  the gap between two wind-ups of a camp ≥ 500 ms over a soak, the soak's existing promises.

### 6.6 Feel values (1a, `config.ts`; the simulator tunes them in step 1a-5)

Starting values; the report names the final ones.

| Constant                     | Now         | Start       |
| ---------------------------- | ----------- | ----------- |
| `SNARL_HEALTH_1` / `_2`      | 12 / 24     | 24 / 40     |
| `SNARL_DAMAGE_1` / `_2`      | 2 / 3       | 3 / 4       |
| `SNARL_WINDUP_MS_1` / `_2`   | 800 / 650   | 700 / 600   |
| `SNARL_COOLDOWN_MS_1` / `_2` | 1600 / 1400 | 1200 / 1100 |
| `CRAG_HEALTH_1` / `_2`       | 40 / 60     | 90 / 130    |
| `CRAG_SLAM_DAMAGE_1` / `_2`  | 4 / 5       | 5 / 6       |
| `CRAG_LUNGE_DAMAGE_1` / `_2` | 5 / 6       | 7 / 8       |
| `CRAG_COOLDOWN_MS_1` / `_2`  | 1800 / 1600 | 1400 / 1200 |
| `CRAG_DAZED_MS_1` / `_2`     | 1500 / 1200 | 900 / 700   |
| `CRAG_LUNGE_COOLDOWN_MS`     | 5000        | 4000        |
| `CAMP_WINDUP_GAP_MS`         | –           | 500         |

Unchanged on purpose: aggro radii and the chase leash (so `HOSTILE_ZONE`, the safe zone and
every camp checksum stay), chase speeds, strike reach and height, the lunge's geometry, the
telegraph times, the drops, `HEALTH_MAX`, regeneration, food, death rules. Tuning order if a
band fails: enemy health, then enemy cooldowns, then damage, then weapon cooldowns; never
the geometry. Each change is one line in the report's tuning table with the band it fixed.

### 6.7 The fight policy (1a, `src/combat/policy.ts`)

A pure function from what a player sees to what it does in one decision step, used by the
simulator and the bot:

- Input: own pose and health, the foes' rows (position, state, facing, how long the state was
  seen; never hidden timers), the held item's melee values, `hitReadyMs`, the food on the
  bar, the style's parameters (reaction time, dodges, eats, retreats).
- Output: one of `hit(id)`, `moveTo(x, z)` / `moveAway(from)` / `sideStep(dir)`, `eat(slot)`,
  `retreat`, `wait`.
- **Attentive:** targets the nearest foe that is not winding up; steps away from any wind-up
  within strike reach + 0.5 once it has seen it for its reaction time; side-steps a telegraph
  after its reaction time (away from the drawn facing, toward more free cells); hits when in
  reach and ready; eats below 14 when no foe is winding up within reach (only where the style
  may eat); retreats below `BOT_RETREAT_BELOW` with no food.
- **Careless:** walks into reach and hits when ready; never steps away or side-steps; never
  eats.
- **Kiter:** hits when ready and in reach, then walks straight away at `WALK_SPEED` until the
  nearest foe's box gap is ≥ its reach + 1, turns and waits for it to come into reach.
- The bot's `fightAt` and `guardFight` keep their outer loops (camp choice, walking, give-ups,
  reports) and ask the policy what to do in the fight; the bot's style is attentive with a
  fixed reaction of `BOT_REACTION_MS` (300) and food allowed.

### 6.8 The duel simulator and the bands (1a, `src/combat/duel.ts`, `bands.ts`)

- **What runs:** the real pure core: `CreatureSim` (camps as test camps), `stepPlayer`
  (player physics), `applyAction` for `hit` and `eat`, `applyDamage` for strikes, the
  policy as the player. 60 Hz steps; a duel ends at the last foe's death, the player's
  death, or `DUEL_TIMEOUT_MS` (120 s, counts as a failed row if it happens in a band row).
- **Worlds:** Snarlstump rows on `arenaWorld` (a flat stone floor, open on all sides, no
  water); Cragkeeper rows in real guard chambers (`src/testing/guardWorlds.ts`, seed 1337,
  the nearest chamber per tier).
- **Variation (seeded, `deriveSeed`):** per duel a reaction time uniform in 250–450 ms, a
  start angle, a start distance just outside the aggro radius, the camp's count (2 or 3,
  half each). 100 duels per row; the same seed gives the same table.
- **Readout per row:** median and 90th percentile of time to kill (per foe and total),
  median health lost (a death counts as 100 %), death rate, hits made, slams and lunges taken
  and dodged.
- **Bands (unit tests, `bands.slow.test.ts`, set A):**

  | Row | Fight (weapon)                   | Style     | Health lost (median) | Deaths  |
  | --- | -------------------------------- | --------- | -------------------- | ------- |
  | B1  | tier-1 camp of 2–3 (stone sword) | attentive | 30–50 %              | ≤ 2 %   |
  | B2  | tier-1 camp of 2–3 (stone sword) | careless  | 60–100 %             | 20–60 % |
  | B3  | tier-1 camp of 2–3 (spear)       | attentive | 40–65 %              | ≤ 5 %   |
  | B4  | tier-2 camp of 2–3 (iron sword)  | attentive | 35–60 %              | ≤ 5 %   |
  | B5  | Cragkeeper tier 1 (iron sword)   | attentive | 50–80 %              | 5–25 %  |
  | B6  | Cragkeeper tier 1 (iron sword)   | careless  | –                    | ≥ 50 %  |
  | B7  | Cragkeeper tier 2 (iron sword)   | attentive | 60–85 %              | 10–35 % |
  - **Time to kill:** a tier-1 Snarlstump with the stone sword 2–4 s per foe (B1 median);
    a tier-1 Cragkeeper with the iron sword 12–25 s (B5 median).
  - **Food (F1):** rows B1, B3, B4, B5, B7 again with 2 cooked meat on the bar and eating
    allowed: 0 deaths in every row.
  - **Kiting (K1):** B1 with the kiter: deaths 0 %, total time to kill at least 1.5× B1's
    median.
  - **Order (O1):** one tier-1 Snarlstump (no camp), attentive, each item: time to kill
    strictly falls from hand to tool to spear to stone sword to iron sword.

- `scripts/duelRun.ts` prints the table above with the measured values beside the bands;
  the report contains its output for the final values.

### 6.9 The bot (1a)

- The bot fights through the policy (6.7). With camp aggro it fights the whole camp, the
  nearest non-winding foe first; task 27 still counts kills of species 3.
- It must finish every chapter on the 12 worlds of `scripts/progressRun.ts` with no death
  and lowest health ≥ `BOT_MIN_HEALTH` (8), as today (`bot.slow.test.ts`, `botV3`,
  `botLoot`). If a world fails, first improve the policy (eat earlier, retreat sooner, pull
  one foe at the camp's edge), never a feel value that a band pins.
- Chapters 1–7 still never aggro a guard; chapters 1–6 no aggro and no damage
  (`fightFailures`).
- `formatFights` gains the camp pulls and the time per fight.

### 6.10 The lab scenario `arena` and the dev tools (1a)

- **Scenario `arena`:** a generator-4 lab world, seed fixed, terrain Flat, trees Few (lab
  worlds are Adventure, where None is not offered); two scenario boxes make the arena: a 40 × 40 stone floor at
  the start and a box of air above it (clears trees and grass), noon, chapter 8 open. The bar holds
  stone sword, iron sword, antler spear, stone pickaxe, 8 cooked meat, 8 salve moss; health 20. A walled 7 × 7 × 3 room with a log column in its middle (the guard chamber's shape) at
  one side of the arena, so a Cragkeeper can be fought in a chamber-like room: stand in it
  and press "Cragkeeper camp" (its chamber is the box at the player's feet).
- **Dev tools, "Camp":** "Single Snarlstump" and "Single strong Snarlstump" (a test camp of
  count 1), "Strong Cragkeeper camp" (tier 2), "Clear creatures" (removes every test camp
  and its creatures). Natural camps are untouched.
- **Fight readout:** one line in the panel, "Last fight: 14.2 s, lost 9 of 20 health,
  7 hits, 2 dodged". A fight starts with the first aggro on the player and ends when no
  creature targets the player any more, or at a death; pure bookkeeping in
  `src/combat/readout.ts`, fed by the screen. Test API: `lastFight()`.
- Lab spec `e2e/arena.spec.ts`: the scenario opens with the bar and the room, a single
  Snarlstump is spawned and killed with the stone sword through real input, the readout
  reads a fight with the hits counted, "Clear creatures" leaves none.

### 6.11 Balance 1b: rooms

- **The host's hit check:** `rewindReader.within` uses the held item's reach +
  `MELEE_REACH_TOLERANCE` + `HIT_REWIND_SLACK`; the cooldown uses the member's
  `hitReadyMs` on the host's clock. A guest pressing at its own ready time with up to 150 ms
  of jitter each way is never refused `early` (the buffer sends on the guest's clock; the
  slack and the buffer together must cover it, or the slack grows: decision in the report).
- **The guest:** the buffer and the arc as alone (the guest's `hitReadyMs` from its results).
- **Camp aggro and staggering** run in the host's sim unchanged; guests see the states as
  today (chase as delta rows, wind-ups as urgent rows).
- **Traffic:** at the start of 1b, `src/net/enemiesNet.test.ts` and
  `src/net/guardsNet.test.ts` measure the 9D2 and 9E2 scenarios on `main` (baseline); after
  the change: creature rows ≤ the baseline + 5 % in both, and ≤ 8.0 / 20 kB/s; no new
  message kind and no new per-tick field. A new scenario "a camp pulled": four players, two
  tier-1 camps of 3 pulled by one hit each, 30 s: within the same limits.
- **Specs:** `e2e/mpEnemies.spec.ts`: a guest hits a Snarlstump of a camp of 2 at the
  sword's reach; both mates chase the guest on host and guest; a hit from 4 blocks is
  refused `reach`. `e2e/mpHunting.spec.ts`: a guest's held attack lands at the item's
  cooldown without `early` refusals.

### 6.12 Documentation

- New `src/combat/CLAUDE.md` (≤ 8 000 bytes): the files, the policy, the simulator, the bands,
  `scripts/duelRun.ts`, the melee values' home.
- `src/enemies/CLAUDE.md` and `src/guards/CLAUDE.md`: replace the listed numbers ("health 12 /
  24, chase speed …", "Health 40 / 60") with a pointer to `config.ts` and `src/combat/`; add
  one sentence each for camp aggro / staggering and knockback. Net size must not grow.
- `src/hunting/CLAUDE.md`: the hit rules (reach and cooldown per item, `hitReadyMs`, the
  buffer, the arc).
- `src/scenarios/CLAUDE.md` (7 938), `src/ui/CLAUDE.md` (7 995) and `src/input/CLAUDE.md`
  (7 941) get at most a pointer each ("Balance 1: `src/combat/CLAUDE.md`"); the arena's
  dev tools, the readout, the arc and the pad pick margin are described in
  `src/combat/CLAUDE.md`. Where even a pointer does not fit, an older detail of that file
  moves to `docs/architecture.md` or `docs/testing.md` first.
- Root `CLAUDE.md`: `src/combat/` in the pure lists, one line in "Where the rules are", one
  status row per part. To make room, the root's status rows 9A1 to 9C2 move to
  `docs/architecture.md`, "Status of earlier parts".

## 7. Acceptance criteria

### Balance 1a

- **AC1.1** Reach and cooldown come from the item table (6.2): `attack.test.ts` /
  `hit.test.ts` refuse `reach` just beyond each item's reach + 0.5 and accept just inside;
  `early` is decided by `hitReadyMs` of the item that made the last hit. `items.test.ts`
  pins the fields; `itemFacts` shows reach.
- **AC1.2** The pick uses the held item's reach and the input mode's margin
  (`pick.test.ts`); blocks keep `REACH` 5 (an existing break spec unchanged).
- **AC1.3** Buffer and arc (6.3): `e2e/hunting.spec.ts` (or a new `attackCooldown.spec.ts`):
  a click 200 ms into a 650 ms cooldown lands one hit at the ready time; a click 400 ms
  before it does not (dropped); held attack hits at each ready time; the arc shows and fills;
  a reference screenshot of the crosshair with the arc, looked at.
- **AC1.4** Knockback (6.4): unit test: the opening hit pushes, the next hits while chasing
  do not; animals and the Cragkeeper unchanged.
- **AC1.5** Camp aggro and staggering (6.5): the unit tests listed there; the hostile soak
  still holds (no creature leaves its camp for good, the tick allocates nothing);
  `simSpeed.perf.test.ts` and the creature brake within their limits; camp checksums
  unchanged.
- **AC1.6** Every band of 6.8 (B1–B7, F1, K1, O1) passes in `bands.slow.test.ts` with the
  final feel values; the same seed prints the same table twice (`duel.test.ts`).
- **AC1.7** Chapters 1–6 stay fight-free and chapters 1–7 never aggro a guard
  (`fightFailures`, `BotRun.enemies`).
- **AC1.8** The bot finishes the book on the 12 worlds (`scripts/progressRun.ts`) and in
  the three bot slow tests with no death and lowest health ≥ 8; the report shows chapter 7
  and 8 times, lowest health, eats and retreats per world.
- **AC1.9** The chapter 6 hunting time (median over the 12 worlds) grows by at most 1.0
  minute of estimated player time against `main`, and the total of chapters 1–5 is
  unchanged.
- **AC1.10** `?lab=arena` (6.10) and its dev tools: `e2e/arena.spec.ts`, `devTools.test.ts`
  (the new buttons' pure parts), `registry.test.ts` (the scenario); the readout's unit tests.
- **AC1.11** The existing fight specs (`enemies.spec.ts`, `guards.spec.ts`, the hunting
  specs, `lab.spec.ts`, `devPanel.spec.ts`) pass after updating distances and counts that
  assumed reach 5 or the old health; every change named in the report.
- **AC1.12** `npm run check` and `npm run build` pass; docs budget passes (6.12); the report
  lists the final feel values and the duel table.

### Balance 1b

- **AC2.1** The host refuses a guest's hit beyond the held item's reach + tolerance + rewind
  slack and accepts it inside, for each weapon (`huntNet.test.ts`).
- **AC2.2** A guest attacking at its ready time with ±150 ms of jitter is never refused
  `early` over 100 hits (`huntNet.test.ts`, step clock).
- **AC2.3** Camp aggro in rooms: a guest's hit pulls the camp's mates onto that guest; on the
  host's own player likewise; staggering holds over a 60 s room soak (`enemiesNet.test.ts`).
- **AC2.4** Traffic (6.11): creature rows ≤ baseline + 5 % in the 9D2 and 9E2 scenarios,
  ≤ 8.0 / 20 kB/s, the "camp pulled" scenario within the same limits; numbers in the report.
- **AC2.5** `e2e/mpEnemies.spec.ts` and `e2e/mpHunting.spec.ts` (6.11) pass
  `--repeat-each 3` locally on the step clock.
- **AC2.6** `npm run check`, `npm run build`, the `mp*` specs it touches; `CI result` green.

## 8. Test strategy

- **The pure core carries the proof.** Rules (reach, cooldown, knockback, pull, staggering)
  are unit-tested in Node; the feel is pinned by the bands, which run the real sim and action
  layer, not a model of them. No band runs in the browser.
- **Determinism:** seeded variation only (`deriveSeed`); a band failing is a real change in
  the numbers, never noise. The bands are `*.slow.test.ts` (ordinary gate, no wall clock).
- **Browser specs** check what only the screen shows: the buffer and the arc, the pick on
  real input, the arena and its readout. Room specs follow `e2e/CLAUDE.md` ("One room time").
- **The bot** is the end-to-end proof in real worlds (12 worlds, three slow tests).
- **Local rule** after each step: `npm run check`, `npm run build`, the specs the step
  touches with `MC_CONTAINER_GPU_STALL=1`; a new or changed spec `--repeat-each 3`.

## 9. Device tests

None (the testing principle). The owner judges the feel in `?lab=arena`; the values are
constants (section 13).

## 10. Implementation steps

### Balance 1a

1. **Item fields and the hit rule:** `cooldownMs`, `reach`, `MELEE_HAND`, `MELEE_TOOL`,
   `meleeOf`, `hitReadyMs`, `MELEE_REACH_TOLERANCE`, item facts; unit tests (AC1.1).
2. **The screen:** the pick with the item's reach and the mode's margin, the press buffer,
   the arc, test API; specs (AC1.2, AC1.3).
3. **Knockback, camp aggro, staggering** in the sim; unit tests, soak (AC1.4, AC1.5).
4. **`src/combat/`:** the policy, the simulator, the arena world, `scripts/duelRun.ts`, the
   bands as tests (expected to fail with the old values; committed with `it.todo` until
   step 5 if they do).
5. **Tuning:** the starting values of 6.6, then the order of 6.6 until every band holds; the
   tuning table in the report (AC1.6).
6. **The bot** on the policy; the 12-world run, the slow tests (AC1.7–AC1.9).
7. **Arena and dev tools** (AC1.10).
8. **Existing specs updated, docs, report, PR** (AC1.11, AC1.12).

### Balance 1b

1. **Baseline traffic** on `main` (6.11).
2. **The host's check and the guest's buffer** (AC2.1, AC2.2).
3. **Camp aggro in rooms and the traffic** (AC2.3, AC2.4).
4. **Room specs, docs, report, PR** (AC2.5, AC2.6).

## 11. For the owner and for the Pi side

- The owner: after 1a, open `?lab=arena`, take each weapon against "Single Snarlstump",
  "Snarlstump camp" and "Cragkeeper camp", and compare the readout with the bands. Feel
  changes are a new constant in a follow-up, never a device test.
- The Pi side: nothing (no protocol, save format or build variable change). A PR preview of
  1b is the place to try a camp fight together.

## 12. Documentation

See 6.12; each part adds its status row and its report (`docs/balance-1a-report.md`,
`docs/balance-1b-report.md`).

## 13. Feel values chosen as constants (`src/game/config.ts`)

The melee values per item (6.2), `MELEE_REACH_TOLERANCE`, `ATTACK_BUFFER_MS`,
`CREATURE_PICK_MARGIN_PAD`, `CAMP_WINDUP_GAP_MS`, the enemy values of 6.6, `DUEL_TIMEOUT_MS`.
The report names the final values.

## 14. Risks and fallbacks

- **Bands that cannot all hold at once** (e.g. B2's careless deaths need high damage, B1's 0 %
  attentive deaths need low damage). Fallback: widen the attentive style's dodge (it is a
  model of an attentive player, not a skill test), then adjust staggering; if still not, the
  report proposes band changes to the owner and the part stops at the bands that hold (no
  silent widening).
- **The bot fails a world** with camp aggro. Fallback: the policy pulls one foe at the camp's
  edge or eats earlier; never a feel value pinned by a band.
- **Chapter 6 gets slow** with reach 2.5–3.5 against fleeing animals (AC1.9). Fallback: the
  spear's reach first (its role), then the bot's chase; never a separate animal rule.
- **The guest's `early` refusals in rooms** (AC2.2). Fallback: a larger
  `ATTACK_COOLDOWN_SLACK_MS` for room guests, measured.
- **Doc budget:** the moved status rows and pointers make room; `src/combat/CLAUDE.md` takes
  the new detail.
