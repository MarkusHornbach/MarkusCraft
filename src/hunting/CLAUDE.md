# src/hunting/ — hunting: the attack, drops, food (Phase 9 part C)

Pure core (see "Architecture invariants" in the root `CLAUDE.md`): no `three`, `peerjs` or
DOM, no `Math.random` / `Date.now`; tested in Node, in the coverage scope. Plan:
`docs/phase-9c-plan.md`; decisions: `docs/phase-9c1-report.md`, `docs/phase-9c2-report.md`. The feel values
("Gentle") are the constants under "Hunting" in `src/game/config.ts`.

## Files

- `attack.ts`: `meleeOf(item)` (damage, cooldown, reach per item, Balance 1:
  `src/combat/CLAUDE.md`), `damageOf`, `hitLimitOf` (reach + `MELEE_REACH_TOLERANCE`),
  `HUNT_DROPS` / `huntDropsOf` (Tufthop 1 raw meat + 4 tufts, Bramblebuck 3 raw meat + 1
  antler), `distanceToBox`, `checkHit`, `tooEarly`, the `CreatureReader` the action layer
  reads (`ActionContext.creatures`)
- `simReader.ts` (a `CreatureReader` over a `CreatureSim`, read only), `food.ts` (`FOODS`,
  `healOf`, `isFood`), `eatTimer.ts` (`EatTimer`: the screen's hold-to-eat timer, stepped
  per simulation step), `pick.ts` (`pickCreature`: the crosshair against creature boxes),
  `history.ts` (`PositionHistory`: a room host's recent positions, 9C2)
- Tests: `hit.test.ts`, `food.test.ts`, `pick.test.ts`, `history.test.ts` (and `.solo`:
  the heap bound); rooms in `src/net/huntNet.test.ts`, `e2e/mpHunting.spec.ts`; the chapter in
  `src/progress/hunt.test.ts`, the bot in `src/bot/hunt.test.ts`

## Items, the block and recipes

Items 268 raw meat, 269 cooked meat (`food { heal }`: 2 and 6), 270 antler, 271 tuft, 272
antler spear (`weapon { damage }` 5, stack 1, no place; no tool, so it breaks at hand
speed). Block 21 tuft block (opaque, 0.6 s by hand, no tool class, yields itself, in the
palette after the chest; tile 25). Recipes 22 spear (workbench), 23 cooked meat (furnace),
24 tuft block (no station), all level 1.

## The action `hit`

`{ kind: 'hit', creature }`. Refusals in order: `gone` (no such creature, dying, unknown
species, or a session without creatures, e.g. a room whose host has no animals), `reach` (the eye farther
than `hitLimitOf(held item)` from the box), `early` (before `Vitals.hitReadyMs` −
`ATTACK_COOLDOWN_SLACK_MS`: the last hit's time + its item's cooldown). Adventure: the held item's damage; a kill
puts the drops into the inventory (what does not fit is lost, the screen says "Inventory
full") and emits the event `{ kind: 'hunt', species }`. Creative: every hit kills, nothing
drops, no event. The result's `creature` row is applied by the session alone
(`CreatureSim.applyHit`, guarded by `pipeline.test.ts`): health falls (never below 1
without a kill), red tint `CREATURE_HURT_FLASH_MS`, a push away from the hitter
(`CREATURE_KNOCKBACK`, a hop; a hostile one only on the fight's opening hit) through `stepCreature`'s `canEnter` (never off a cliff or
into water), panic `CREATURE_PANIC_MS`; a kill sets `DYING`, the creature falls over for
`CREATURE_DEATH_MS`, is removed and respawns at its camp after `respawnMs`.

## The action `eat`

`{ kind: 'eat', slot, item }`. Refusals in order: `mode` (Creative), `invalid` (no food),
`missing` (the slot holds another item), `healthy` (full health). One piece leaves the
slot; health rises by `healOf`, never above `HEALTH_MAX` (`heal`, `src/health/`). A break
in progress goes on.

## The screen

`CreatureShell.pick` fills a box buffer of the drawn creatures (dying ones skipped; a
guest's are the host's as it draws them) and `pickCreature` returns the nearest box along the view ray, grown by
`pickMarginOf` (pad and touch wider), within the held item's reach; allocation-free. `Game.updateTarget` takes the
creature only if it is nearer than the block hit (then there is no block target). The
crosshair gets a ring (`.crosshair.on-creature`). The break input sends `hit` on the press,
then at each ready time while held; an early press is buffered, the cooldown arc fills
(`src/combat/CLAUDE.md`). The place input with food selected and the
crosshair anywhere starts the `EatTimer`: `EAT_MS` held sends `eat`; the eat bar
(`.eat-bar`) shows the progress; a press at full health shows "Not hurt" once. The figure:
instance attribute `aFx` (hurt, fall) tints red and rolls the dying creature onto its side,
still one draw call per species.

## The bot (Phase 9 part C)

`src/bot/hunt.ts`: the bot's sim is created when chapter 6 opens (the safe-zone measure
stops there) and ticked to the bot's
clock. `huntOne` walks over land (`walkTo`, `maxDrop` `FALL_FREE_BLOCKS`) to the nearest
camp of the species within `HUNT_CAMP_RADIUS` (256) (a straight walk only without a lake
on the line; camps it cannot reach over land are skipped), chases the nearest creature
within 40 at `SPRINT_SPEED` and hits with the spear (else any tool) at the cooldown. A chase over `HUNT_GIVE_UP_MS`
(60 s) gives up and tries another camp; `HUNT_GIVE_UPS_MAX` (5) in a row fail the run. A
camp without a creature waits for its respawn. `eatIfLow` eats cooked meat below
`BOT_MIN_HEALTH + 6`. `obtain` hunts drops with no recipe. Stats: `BotRun.hunting`.

## Rooms (Phase 9 part C2)

`HostSession` passes `ActionContext.creatures` from `HostCreatures`: its own player's hits
read the sim now (`reader`), a guest's `rewindReader`, whose `within` accepts the box at
the current position or any position of the last `HIT_REWIND_MS` (600; `PositionHistory`,
13 entries per pool object, recorded after every tick, only of the creature's current life)
within the hit limit + `HIT_REWIND_SLACK` (0.5). The cooldown runs on the host's clock with the
member's vitals and the guest's wider slack `ROOM_HIT_SLACK_MS` (Balance 1b: the reader's
`earlySlackMs`; two hits' delays differ); `hit` counts towards `rate`. An accepted hit: the host calls `applyHit`
(the sessions are the only callers), the actor's record gets the drops (`record`), its
result carries `lost`, the book counts `hunt` for the room; two kills of one creature in
arrival order: the second is `gone`. Then each guest's changed creatures go out at once
(not waiting for the send round). **Rows:** a hit since the last send is told once as
state `CREATURE_ROW_HURT` (5, `brain.ts`), a kill as `DYING` (4), `gone` after its fall.
**The guest** (`CreatureBuffer`) starts the tint and the fall when its drawing reaches the
row (300 ms late, like positions) and keeps a dying creature after `gone` until its fall
is over. Traffic: four players hunting 32 creatures for 30 s: 2.6 kB/s of creatures per
guest, 11.8 kB/s from the host (AC9.5; limits 8, 20).

**Snarlstumps** (9D): tier-aware drops (`huntDropsOf`), heartwood, chapter 7: `src/enemies/CLAUDE.md`.
**Cragkeepers** (9E1): salve moss (1 / 2 by tier; a food, heals 12, stack 16), the swords,
chapter 8: `src/guards/CLAUDE.md`.

A story's food limit (`foodLimit.ts`, Trial 1c): `docs/trial-details.md`, "The body rules".

## Test API

`aimAt(id)`, `hit()`, `target()`, `eat()`, `creatures()` rows' `drawn`: `docs/testing.md`.
