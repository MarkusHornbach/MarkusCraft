# src/hunting/ — hunting: the attack, drops, food (Phase 9 part C)

Pure core (see "Architecture invariants" in the root `CLAUDE.md`): no `three`, `peerjs` or
DOM, no `Math.random` / `Date.now`; tested in Node, in the coverage scope. Plan:
`docs/phase-9c-plan.md`; decisions: `docs/phase-9c1-report.md`. The feel values
("Gentle") are the constants under "Hunting" in `src/game/config.ts`.

## Files

- `attack.ts`: `damageOf(item)` (hand and every non-tool 1, any tool 2, a weapon its
  `damage`), `HUNT_DROPS` / `huntDropsOf` (Tufthop 1 raw meat + 4 tufts, Bramblebuck 3 raw
  meat + 1 antler), `distanceToBox`, `HIT_REACH` (`REACH + REACH_TOLERANCE`), `checkHit`,
  `tooEarly`, the `CreatureReader` the action layer reads (`ActionContext.creatures`)
- `simReader.ts` (a `CreatureReader` over a `CreatureSim`, read only), `food.ts` (`FOODS`,
  `healOf`, `isFood`), `eatTimer.ts` (`EatTimer`: the screen's hold-to-eat timer, stepped
  per simulation step), `pick.ts` (`pickCreature`: the crosshair against creature boxes)
- Tests: `hit.test.ts`, `food.test.ts`, `pick.test.ts`; the chapter in
  `src/progress/hunt.test.ts`, the bot in `src/bot/hunt.test.ts`

## Items, the block and recipes

Items 268 raw meat, 269 cooked meat (`food { heal }`: 2 and 6), 270 antler, 271 tuft, 272
antler spear (`weapon { damage }` 5, stack 1, no place; no tool, so it breaks at hand
speed). Block 21 tuft block (opaque, 0.6 s by hand, no tool class, yields itself, in the
palette after the chest; tile 25). Recipes 22 spear (workbench), 23 cooked meat (furnace),
24 tuft block (no station), all level 1.

## The action `hit`

`{ kind: 'hit', creature }`. Refusals in order: `gone` (no such creature, dying, unknown
species, or a session without creatures, e.g. a room before 9C2), `reach` (the eye farther
than `HIT_REACH` from the box), `early` (closer to the last hit than `ATTACK_COOLDOWN_MS −
ATTACK_COOLDOWN_SLACK_MS`; `Vitals.lastHitMs`). Adventure: the held item's damage; a kill
puts the drops into the inventory (what does not fit is lost, the screen says "Inventory
full") and emits the event `{ kind: 'hunt', species }`. Creative: every hit kills, nothing
drops, no event. The result's `creature` row is applied by the session alone
(`CreatureSim.applyHit`, guarded by `pipeline.test.ts`): health falls (never below 1
without a kill), red tint `CREATURE_HURT_FLASH_MS`, a push away from the hitter
(`CREATURE_KNOCKBACK`, a hop) through `stepCreature`'s `canEnter` (never off a cliff or
into water), panic `CREATURE_PANIC_MS`; a kill sets `DYING`, the creature falls over for
`CREATURE_DEATH_MS`, is removed and respawns at its camp after `respawnMs`.

## The action `eat`

`{ kind: 'eat', slot, item }`. Refusals in order: `mode` (Creative), `invalid` (no food),
`missing` (the slot holds another item), `healthy` (full health). One piece leaves the
slot; health rises by `healOf`, never above `HEALTH_MAX` (`heal`, `src/health/`). A break
in progress goes on.

## The screen

`CreatureShell.pick` fills a box buffer of the drawn creatures (dying ones skipped; none
in a room) and `pickCreature` returns the nearest box along the view ray, grown by
`CREATURE_PICK_MARGIN`, within `REACH`; allocation-free. `Game.updateTarget` takes the
creature only if it is nearer than the block hit (then there is no block target). The
crosshair gets a ring (`.crosshair.on-creature`). The break input sends `hit` on the press,
then every `ATTACK_COOLDOWN_MS` while held. The place input with food selected and the
crosshair anywhere starts the `EatTimer`: `EAT_MS` held sends `eat`; the eat bar
(`.eat-bar`) shows the progress; a press at full health shows "Not hurt" once. The figure:
instance attribute `aFx` (hurt, fall) tints red and rolls the dying creature onto its side,
still one draw call per species.

## The bot (Phase 9 part C)

`src/bot/hunt.ts`: the bot's sim is created when chapter 6 opens (the safe-zone measure
stops there) and ticked to the bot's
clock. `huntOne` walks over land (`walkTo`, `maxDrop` `FALL_FREE_BLOCKS`) to the nearest
camp of the species within `HUNT_CAMP_RADIUS` (256), chases the nearest creature within 40
and hits with the spear (else any tool) at the cooldown. A chase over `HUNT_GIVE_UP_MS`
(60 s) gives up and tries another camp; `HUNT_GIVE_UPS_MAX` (5) in a row fail the run. A
camp without a creature waits for its respawn. `eatIfLow` eats cooked meat below
`BOT_MIN_HEALTH + 6`. `obtain` hunts drops with no recipe. Stats: `BotRun.hunting`.

## Test API

`aimAt(id)`, `hit()`, `target()`, `eat()`: `docs/testing.md`.
