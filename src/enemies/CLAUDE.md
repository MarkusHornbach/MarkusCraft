# src/enemies/ — hostile creatures (Phase 9 part D)

Pure core (root `CLAUDE.md`, "Architecture invariants"): no `three`, `peerjs` or DOM, no
`Math.random` / `Date.now`; tested in Node, in the coverage scope. Plan:
`docs/phase-9d-plan.md`; decisions: `docs/phase-9d1-report.md`, `docs/phase-9d2-report.md`. The feel values
("Gentle") are the constants under "First enemies" in `src/game/config.ts`.

## Files

- `tiers.ts`: `tierOf(ring)`, `TIER_STATS`, `tierStats`, `toTier`, `HOSTILE_ZONE` (26)
- `hostileCamps.ts`: `HostileGrid`, hostile camp ids; `sight.ts`: `canSee` (a voxel walk
  without allocation); `strikes.ts`: the pooled `StrikeList`
- `hostile.ts`: the brain (`thinkHostile`, `stepHostile`, `provoke`, `giveUp`,
  `forgetPlayer`, `HostileStats`); `pose.ts`: `poseOf` (wind-up, slam and rest as drawn)
- Tests: `tiers`, `hostileCamps`, `sight`, `hostile` (states, timings, sight, give-ups,
  cap, AC2.3's reaction window, no allocation), `damage` (the session's damage), `pose`
- Elsewhere: species 3 in `src/creatures/species.ts`, the states in `brain.ts`, the sim's
  calls in `CreatureSim.ts`; `src/bot/fight.ts`, `fightChecks.ts`; the soak
  `src/enemies/hostileSoak.slow.test.ts` (with `src/testing/hostileSoak.ts`); `e2e/enemies.spec.ts`.

## Tiers

One species entry (species 3 Snarlstump) in two strengths: the camp's tier is
`tierOf(ring)`, 1 in ring 1, 2 in ring 2 and beyond; test camps name theirs (default 1).
`TIER_STATS`: health 12 / 24, chase speed 3.4 / 3.8, aggro radius 10 / 12, wind-up 800 /
650 ms, damage 2 / 3, cooldown 1600 / 1400 ms, scale 1 / 1.2. Animals have tier 1 and
nothing reads it. `HOSTILE_ZONE` = `SNARL_LEASH` + `CREATURE_LEASH_SLACK` + the largest
aggro radius: no hostile creature can notice a player farther from every camp centre.

## Hostile camps

Their own grid of `HOSTILE_CAMP_CELL` (96) at `HOSTILE_CAMP_CHANCE` (0.6), the centre
hashed in the cell (`deriveSeed(seed, SALT_HOSTILE_CAMPS)`). A candidate is a camp in ring
≥ 1, on habitat `open` (the common camp checks of `src/creatures/habitat.ts` only), more
than `HOSTILE_CAMP_SPACING` (24) from every animal camp's centre (the spawn camp
included); species: the weighted hashed pick among the hostile species that fit; count:
the hashed group size. The animal grid never picks a hostile species. Ids
`2⁴³ + (cx + 2²⁰) · 2²¹ + (cz + 2²⁰)`, between the animal grid's and the test camps'.
`CampPlanner.campsIn` returns animal camps, then hostile ones; `animalCampsIn` the former
only. `campChecksum` covers the animal camps (`CAMP_CHECKSUMS_1337` unchanged by 9D);
`hostileCampChecksum` (with tiers) pins seed 1337's hostile camps within 448
(`HOSTILE_CHECKSUMS_1337`). `scripts/campStats.ts --hostile` prints the nearest camp per
tier on the bot's 12 worlds. Awake hostile creatures count towards `CREATURE_CAP` and
`HOSTILE_CAP` (16): a hostile camp that would pass it waits.

## Behaviour

States (row numbers): `chase` 6, `windup` 7, `recover` 8, besides `idle`, `wander`,
`return`, `dying`; never `flee`, no panic. **Targets:** `PlayerPoint.target` (Adventure,
health shown, not dead); Creative players never. **Aggro** at the think rate in `idle`,
`wander` or `return` back within the wander leash: the nearest target within the aggro
radius (horizontal), `|dy| ≤ HOSTILE_SIGHT_DY` and `canSee` eye to eye (solid blocks and
leaves stop it), a tie to the lower id. A hit (`applyHit` with `by`) makes the hitter the
target from any distance (`provoke`). **Chase** at the tier's speed; a gap between the
boxes ≤ `SNARL_ENGAGE_GAP` after the cooldown starts the **wind-up**: planted (a hit
gives no knockback), facing the target; at its end the **slam** adds a `Strike` if the gap
is ≤ `SNARL_STRIKE_REACH`, the feet differ by ≤ `SNARL_STRIKE_DY` and it is still a
target (else a miss); then `recover` for the cooldown. **Give up** (to `return`, health
full at once): beyond `HOSTILE_CHASE_LEASH` from the camp, the target beyond aggro radius

- `HOSTILE_LOSE_SLACK`, `HOSTILE_STUCK_MS` without getting a block closer, or no target
  any more. `forget(player)` ends every fight on a player in the same tick (a death). The
  tick allocates nothing; `creatureChecksum` covers target, timers and tier.

## Damage

`CreatureSim.strikes` is cleared at the start of every tick. The sim's owner passes each
strike on its player to the session: `CreatureShell.step` through `Game.creatureStrike`
(`LocalSession.damage({ cause: 'creature', amount })`, the flash), the bot in `Bot.ts`;
a strike that kills calls `sim.forget`. Cause `creature`: death text "You lost a fight";
`hurt` refuses it (`invalid`); `pipeline.test.ts` pins the callers. Invulnerable takes
nothing. Rooms: below.

## Drops, block, chapter 7

`huntDropsOf(species, tier)`: 1 heartwood (273) at tier 1, 2 at tier 2. Heartwood block
(22, tile 26, axe, 1.5 s), recipe 25 (4 heartwood, level 1). Chapter 7 "First fights":
task 27 "Defeat 3 Snarlstumps" (`hunt` species 3), 28 "Make a heartwood block".

## The screen

`poseOf` gives wind-up (rising over `SNARL_POSE_RAISE_MS`), slam (`SNARL_POSE_SLAM_MS`)
and rest (`SNARL_POSE_REST_MS`); `Creatures.ts` turns the root-arms and leans the trunk
from the instance attribute `aPose` (tier row offset, wind-up, slam), the tier's scale in
the instance matrix: one draw call per species with both tiers. Test API: `creatures()`
rows `tier`, `target`; `strikes()` (`docs/testing.md`).

## The bot

Chapters 1–6 keep out of every hostile zone (`walkTo`'s `allowed`, zoned animal camps
skipped); `fightFailures` wants `maxSpawnDistance ≤ SAFE_RADIUS − HOSTILE_ZONE` and 0
aggro and damage before chapter 7. `fightOne`: the nearest camp within
`FIGHT_CAMP_RADIUS` (320) reachable over land, hit at the cooldown, step back
`BOT_REACTION_MS` (300) after a wind-up starts, eat below 14, retreat below 12, give up
after 90 s (5 in a row fail). "Fights" in `scripts/progressRun.ts` (`formatFights`).

## Lab, dev tools, bench

Lab scenario `snarlstumps` (a tier-1 and a tier-2 camp of 2, the player between them).
Dev tools: "Snarlstump camp", "Strong snarlstump camp"; the jump "Snarlstump camp" reads
the planner (`nearestHostileCamp`, natural camps within `DEV_CAMP_NEAR`). Bench scenario
`enemies` (suite 7): 16 Snarlstumps, 16 animals, the player a target without damage
(`__mc.benchHostile()`, `benchCreatureDraws()`); `simSpeed.solo.test.ts` ≤ 0.2 ms a tick.

## Rooms (Phase 9 part D2)

The host's sim (`HostCreatures`, `src/net/hostCreatures.ts`) targets every member:
`HostSession` sets `target` before each step (an Adventure room, not dead: a death keeps
it off for `DEATH_OVERLAY_MS`; the host's own player also `hostTarget`, its screen's
health shown and no overlay). After each tick the strikes go out: one on the host's own
player at once to `HostSession.damage` (as alone); one on a guest is **held for
`STRIKE_GRACE_MS` (150)** on the host's clock, and misses if any pose of that guest
arriving in the window (`notePose`, up to and including its end) has a gap >
`SNARL_STRIKE_REACH` or `|dy|` > `SNARL_STRIKE_DY` to the creature; else
`damage(id, { cause: 'creature', amount })`. Every death in the room (any cause,
`announceDeath`) calls `playerDied`: `sim.forget` and the player's held strikes go; the
others get `died` with `creature` ("Anna lost a fight"). **Early wind-up:** a creature
entering `windup`, or going from it to `recover` (the slam), is sent at once to the guests
that hold it (`urgent`, a round with only those rows). The guest (`CreatureBuffer`) starts
the pose on arrival (`poseAt` on its own clock), glides the drawn creature to the planted
place over `CREATURE_EARLY_GLIDE_MS` (100) while its 300 ms late drawing has not reached the
wind-up row, and shows the slam on arrival too; a `hurt` row keeps the wind-up. Rows carry
the tier (entry rows, `src/creatures/CLAUDE.md`, "Rooms"). Tests:
`src/net/enemiesNet.test.ts`, `e2e/mpEnemies.spec.ts`; traffic: `docs/architecture.md`,
"Network overlay and traffic".
