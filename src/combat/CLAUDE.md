# src/combat/ — fight balance: melee, the fight policy, the duel simulator (Balance 1)

Pure core (root `CLAUDE.md`, "Architecture invariants"); tested in Node, in the coverage
scope. Plan: `docs/balance-1-plan.md`; decisions: `docs/balance-1a-report.md`,
`docs/balance-1b-report.md` (rooms), `docs/fix-crag-1-report.md` (Cragkeeper damage). The feel
values live in `src/game/config.ts`: the melee values (`MELEE_HAND`, `MELEE_TOOL`,
`SPEAR_MELEE`, `STONE_SWORD_MELEE`, `IRON_SWORD_MELEE`), "First enemies" (`SNARL_*`) and
"Guarded shafts" (`CRAG_*`); their numbers are named nowhere else in the docs.

## Files

- `policy.ts`: the fight policy (`decide`, `FightView`, `FoeView`, `FightStyle`,
  `FightMove`, `FightMemory`, `botStyle`, `KITE_RADIUS`, `DODGE_GAP`)
- `duel.ts`: the duel simulator (`runDuel`, `runRow`, `readout`, `DuelSpec`,
  `DuelReadout`, `NOTICE_SPREAD_MS`); `arenaWorld.ts`: its flat arena
- `bands.ts`: the target bands as data (`BAND_ROWS` B1–B7, `FOOD_ROWS` F1, `KITE_ROW` K1,
  `ORDER_ROWS` O1, `rowFailures`, `kitingHolds`, `orderHolds`)
- `readout.ts`: the arena's fight readout (`FightReadout`, `formatFight`)
- Tests: `policy.test.ts`, `duel.test.ts` (determinism, the readout),
  `bands.slow.test.ts` (every band on the real core), `readout.test.ts`
- Elsewhere: `scripts/duelRun.ts`, `src/bot/policyFight.ts`, `src/hunting/attack.ts`
  (`checkHit`), `src/creatures/CreatureSim.ts` (knockback, camp aggro),
  `src/enemies/hostile.ts` (`pullMate`, the stagger), `e2e/arena.spec.ts`,
  `e2e/attackCooldown.spec.ts`

## Melee per item

Every item has `{ damage, cooldownMs, reach }` (`meleeOf`): the hand, any tool, the spear
and the two swords (`itemFacts` shows reach). `hit` is refused `reach` beyond the held
item's reach + `MELEE_REACH_TOLERANCE` (0.5) and `early` before `Vitals.hitReadyMs` (the
last hit's time + the cooldown of the item that made it) minus the slack. The pick on the
screen uses the held item's reach, grown by `CREATURE_PICK_MARGIN` (controller:
`CREATURE_PICK_MARGIN_PAD`); blocks keep `REACH`.

**The screen** (`Game.attack`): a press before the screen's own `hitReadyMs` is kept as
one buffered press, sent at the ready time if a creature is aimed at then, dropped when
older than `ATTACK_BUFFER_MS` (300). A held input hits at each ready time. **The arc**
(`.attack-arc`, `Hud.setAttackCooldown`): a lower half-ring outside the crosshair's
creature ring, filling over the cooldown after a hit; hidden when ready and in Creative.
Test API `attackCooldown()` → `{ readyInMs, buffered }`.

## Knockback and camp aggro

Only the hit that starts a fight pushes a hostile creature; a fighting one stands. The
Cragkeeper is never pushed; animals as before. **Camp aggro:** a hostile creature that
starts a fight (by sight or by a hit) pulls every calm awake mate of its camp within its
wander leash + `CREATURE_LEASH_SLACK` into the chase (`pullMate`, counted in
`HostileStats.campPulls`). **Stagger:** a camp's next wind-up or telegraph starts at least
`CAMP_WINDUP_GAP_MS` (500) after its last one.

## The fight policy

`decide(view, style, memory)` gives one move: `hit`, `moveTo`, `moveAway`, `sideStep`,
`eat`, `retreat`, `wait`. A wind-up or telegraph counts once it has been seen for the
style's `reactionMs`. Styles: **attentive** (backs out of a seen wind-up's reach
`DODGE_GAP`, away from the threat weighted twice against the other foes; side-steps a
telegraph away from the drawn facing to the freer side; eats below `eatBelow`, first
backing off when a wind-up is near; retreats with no food below `retreatBelow`; never
walks into a wind-up's reach to reach another foe), **careless** (hits, never dodges or
eats), **kiter** (hits, then backs away from the foes' centroid, bending round the anchor
of its first hit within `KITE_RADIUS` (12) so the camp's leash never heals it). The bot
plays `botStyle(BOT_REACTION_MS, BOT_RETREAT_BELOW)` (`src/bot/CLAUDE.md`).

## The duel simulator and the bands

`runDuel(spec, seed, index)`: a real `CreatureSim` on `arenaWorld` (Snarlstumps) or a
real guard chamber (Cragkeeper), the real action layer and player physics, the policy at
the think rate. Per duel a seeded variation: reaction, start distance and a late notice of
each wind-up of up to `NOTICE_SPREAD_MS` (600). It stops at a win, a death or 120 s.
`runRow` plays a row's duels (`BAND_DUELS` 100, `BAND_SEED`); `readout` gives the median
and 90th percentile of time to kill (per foe and total), health lost, the death and
timeout rates.

**Bands** (plan 6.8, set A): B1–B7 (weapon × tier × style: health lost %, deaths %, time
per foe), F1 (the food rows: no deaths), K1 (the kiter is slower than the attentive B1 and
never dies), O1 (the weapons in damage order kill faster). `bands.slow.test.ts` holds every
row; a row that cannot hold is listed in `KNOWN` with the report's reason (none: B1's
deaths are 0–2 %, owner 2026-12-13). **`scripts/duelRun.ts`** prints the table:
`npx vite-node scripts/duelRun.ts [--rows B1,K1] [--duels 100] [--seed 1337]`. A tuning
change runs it first, then the slow test.

## The arena (lab, dev tools)

Scenario `arena` (seed 99, Flat, Few): a 40 × 40 stone floor, the air above cleared, a
walled 7 × 7 × 3 room with a log column 12 east, chapter 8 open, the bar: stone sword,
iron sword, antler spear, stone pickaxe, cooked meat, salve moss. Dev tools ("Camp"):
"Single Snarlstump" and "Single strong Snarlstump" (a test camp of 1), "Strong Cragkeeper
camp" (tier 2), "Clear creatures" (every test camp and its creatures; natural camps stay).
A guard test camp beside a log column two high takes the column as the chamber's centre
(`guardSiteAt`), else the player's feet cell.

**The readout** (the line under the camp buttons, lab worlds only): "Last fight: 14.2 s,
lost 9 of 20 health, 7 hits, 2 dodged" (", died"). A fight starts in the step a creature
first targets the player (the provoking hit counts) and ends when none does, or at a
death; dodged = slams and dashes that missed. `Game` feeds it each step
(`CreatureShell.targetsPlayer`, `missedStrikes`); test API `lastFight()`.

## Rooms (Balance 1b)

The host checks a guest's hit against the held item's reach + `MELEE_REACH_TOLERANCE` +
`HIT_REWIND_SLACK` over the rewound positions, and the cooldown with `ROOM_HIT_SLACK_MS`
(200) instead of `ATTACK_COOLDOWN_SLACK_MS`: with 50–200 ms delays a guest pressing at its
own ready time is never refused `early` (150 is the least that held). The guest's buffer and
arc run on its own screen clock, as alone. Camp aggro and the stagger run in the host's sim
unchanged: a hit pulls the camp onto the hitter's member id. Traffic: the 9D2 and 9E2
scenarios are pinned at the baseline of 1b + 5 % (6.62 and 6.48 kB/s of creature rows); two
pulled camps of 3 with four players: 2.31 kB/s, 13.31 kB/s in all. Tests:
`src/net/huntNet.test.ts`, `src/net/enemiesNet.test.ts`, `src/net/guardsNet.test.ts`,
`e2e/mpEnemies.spec.ts`, `e2e/mpHunting.spec.ts`.

## Combat readout (Polish 3)

`targetFrame.ts` (`TargetFrame`: the creature the frame shows, looked at or last hit, its
timers and "Defeated") and `floatNumbers.ts` (`FloatNumbers`: the hit numbers' pool); the
screen in `src/ui/TargetFrame.ts`, `src/ui/FloatNumbers.ts`. Everything else, the hearts'
strips and the room fields: `docs/combat-readout.md`.
