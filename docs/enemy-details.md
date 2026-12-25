# Enemy details (moved from `src/enemies/CLAUDE.md`)

The screen, the bot, the lab and rooms. What a session must know before it changes a line stays in the nested file.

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
`FIGHT_CAMP_RADIUS` (320) reachable over land, fought through the fight policy
(`src/bot/policyFight.ts`) within the camp's leash less 6, give up after 90 s (5 in a row
fail). "Fights" in `scripts/progressRun.ts` (`formatFights`).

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
