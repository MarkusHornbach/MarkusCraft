# src/enemies/ — hostile creatures (Phase 9 part D)

Pure core, tested in Node. Plan: `docs/phase-9d-plan.md`; reports 9d1, 9d2. Closed grounds,
`HostileRules`, the Murkling (`safeLight.ts`, `darkGrid.ts`, `darkPack.ts`): `docs/trial-details.md`. The feel values
("Gentle") are the constants under "First enemies" in `src/game/config.ts`.

## Files

- `tiers.ts`: `tierOf(ring)`, `TIER_STATS`, `tierStats`, `toTier`, `HOSTILE_ZONE` (26)
- `hostileCamps.ts`: `HostileGrid`, hostile camp ids; `sight.ts`: `canSee` (a voxel walk
  without allocation); `strikes.ts`: the pooled `StrikeList`
- `hostile.ts`: the brain (`thinkHostile`, `stepHostile`, `provoke`, `giveUp`,
  `forgetPlayer`, `HostileStats`); `pose.ts`: `poseOf` (wind-up, slam and rest as drawn)
- Tests: `tiers`, `hostileCamps`, `sight`, `hostile` (states, timings, sight, give-ups,
  cap, AC2.3's reaction window, no allocation), `damage`, `pose`; the soak
  `hostileSoak.slow.test.ts` (`src/testing/hostileSoak.ts`); `e2e/enemies.spec.ts`
- Elsewhere: species 3 in `src/creatures/species.ts`, the states in `brain.ts`, the sim's
  calls in `CreatureSim.ts`; `src/bot/fight.ts`, `fightChecks.ts`. The Cragkeeper (9E1)
  runs this brain with its own stats and a lunge: `src/guards/CLAUDE.md`.

## Tiers

One species entry (species 3 Snarlstump) in two strengths: the camp's tier is
`tierOf(ring)`, 1 in ring 1, 2 in ring 2 and beyond; test camps name theirs (default 1).
`TIER_STATS`: the `SNARL_*` values of `src/game/config.ts` (Balance 1:
`src/combat/CLAUDE.md`); animals have tier 1. `HOSTILE_ZONE` = `SNARL_LEASH` +
`CREATURE_LEASH_SLACK` + the largest aggro radius: no hostile creature can notice a player
farther from every camp centre.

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
target from any distance (`provoke`); a fight pulls in the camp's calm mates, wind-ups
are staggered (Balance 1). **Chase** at the tier's speed; a gap between the boxes ≤
`SNARL_ENGAGE_GAP` after the cooldown starts the **wind-up**: planted, facing the target; at its end the **slam** adds a `Strike` if the gap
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
`hurt` refuses it (`invalid`); `pipeline.test.ts` pins the callers.

## Drops, block, chapter 7

`huntDropsOf(species, tier)`: 1 heartwood (273) at tier 1, 2 at tier 2. Heartwood block
(22, tile 26, axe, 1.5 s), recipe 25 (4 heartwood, level 1). Chapter 7 "First fights":
task 27 "Defeat 3 Snarlstumps" (`hunt` species 3), 28 "Make a heartwood block".

## The screen

Wind-up, slam and rest come from `poseOf` (`pose.ts`), one draw call per species. Before changing how
a fight looks or the test API rows: `docs/enemy-details.md`, "The screen".

## The bot

Chapters 1–6 keep out of every hostile zone (`fightFailures` wants `maxSpawnDistance ≤ SAFE_RADIUS −
HOSTILE_ZONE`); chapter 7 fights the nearest camp. Before changing the
bot's fights or `fightFailures`: `docs/enemy-details.md`, "The bot".

## Lab, dev tools, bench

Lab scenario `snarlstumps` (a tier-1 and a tier-2 camp of 2, the player between them).
Dev tools: "Snarlstump camp", "Strong snarlstump camp"; the jump "Snarlstump camp" reads
the planner (`nearestHostileCamp`, natural camps within `DEV_CAMP_NEAR`). Bench scenario
`enemies` (suite 7): 16 Snarlstumps, 16 animals, the player a target without damage
(`__mc.benchHostile()`, `benchCreatureDraws()`); `simSpeed.perf.test.ts` ≤ 0.2 ms a tick.

## Rooms (Phase 9 part D2)

The host's sim targets every member; a strike on a guest is held for `STRIKE_GRACE_MS` and can miss.
Before changing rooms, strikes, deaths or the early wind-up: `docs/enemy-details.md`,
"Rooms (Phase 9 part D2)".
