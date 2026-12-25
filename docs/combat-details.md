# Combat details (moved from `src/combat/CLAUDE.md`)

The duel simulator, the bands and the arena. What a session must know before it changes a line stays in the nested file.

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
