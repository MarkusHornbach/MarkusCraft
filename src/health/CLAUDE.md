# src/health/ — health, damage, death and regeneration (Phase 9 part B)

Pure core (see "Architecture invariants" in the root `CLAUDE.md`): no `three`, `peerjs`,
DOM, `Math.random` or `Date.now`; in the coverage scope. Plan:
`docs/phase-9b-plan.md`; feel values: "Health" in `src/game/config.ts`.

## Files

- `health.ts` (`DamageCause`, `fallDamage`, `applyDamage`, `regenerate`, `heal` for `eat`:
  `src/hunting/CLAUDE.md`, death texts),
  `peakWindow.ts` (the host's fall cap, 9B2),
  `vitals.ts` (`Vitals`, `FRESH_VITALS`), `fallTracker.ts` (`FallTracker`, `feetInWater`,
  `headInWater`), `breath.ts` (`BreathTracker`), `heartFill.ts` (the heart's strips)
- Tests: `health.test.ts`, `trackers.test.ts` (scripted physics), `healthSpeed.perf.test.ts`;
  the action in `src/actions/hurt.test.ts`, the save in `src/save/healthSave.test.ts`

## The model

`PlayerRecord.health` is an integer 1–`HEALTH_MAX` (20, five hearts of four quarters; a story's
rules may raise full health, `maxHealthOf`, and change death: `docs/trial-details.md`); a
record never holds 0: a death refills it in the same step. Creative records stay full and
nothing changes them. **`DamageCause`** (`'fall' | 'drown' | 'void'`) is an append-only
union sent as a string; an unknown cause (a newer build) is refused `invalid`, never thrown
on; 9D adds `'creature'` (`src/enemies/CLAUDE.md`). Texts: "You fell too far", "You ran out of air", "You fell out
of the world", "You lost a fight"; `roomDeathText` gives "Anna fell too far", or "Anna died" for an unknown
cause.

- `fallDamage(blocks)` = `max(0, floor(blocks − 4 + 1e-6))`: 5 blocks take 1, 24 take 20.
- `Vitals` (`lastDamageMs`, `protectedUntilMs`, `regenDueMs`) live next to the record in
  the session that applies actions, never saved; a load or join starts fresh.
- **`applyDamage(record, vitals, { cause, amount }, nowMs)`** is the one damage function
  (9D's creature hits too). Pure, never mutates. Inside the protection or with amount 0 it
  returns the same objects. A hit clears `breaking`; at 0 the record is full again,
  `protectedUntilMs = now + DEATH_OVERLAY_MS + RESPAWN_PROTECTION_MS`, `died` names the
  cause.
- **`regenerate`**: the first point `REGEN_DELAY_MS + REGEN_INTERVAL_MS` after the last
  hit, then one per interval, up to full; a loaded player below full starts the timer on
  the first call. It changes only `health` (a break goes on) and returns the same objects
  at full health. 1 to 20 takes 43 s.
- **Pipeline rule** (`pipeline.test.ts`): a record's `health` gets a value only here, in
  `src/actions/`, the save format and the test tool `setHealth`.

## The action `hurt`

`hurt { cause: 'fall', blocks } | { cause: 'drown' } | { cause: 'void' }`: the screen that
steps a player's physics reports a fact, the session decides. `blocks` is finite, 0 to
`HURT_BLOCKS_MAX` (`WORLD_HEIGHT − VOID_Y`); no other field. Refusals: `mode` (Creative),
`invalid` (decoding). Amounts: `fallDamage(blocks)`, `DROWN_DAMAGE` (2), the whole health
for `void`. `ActionContext.vitals` carries the actor's vitals; an accepted result carries
`vitals`, `player` when health changed, and `death: { cause }`. No progress event.
`LocalSession` keeps the vitals (`vitals`) and `noteTime(nowMs)` regenerates once per
simulation step (one comparison at full health), reporting a changed record by `onPlayer`.

## The screen (`Game`)

On while `healthShown` (Adventure, `health=on`, no performance test), in rooms too.
After physics, each simulation step:

- **`FallTracker.step(y, onGround, feetInWater, flying)`** keeps the highest feet y since
  the player last stood, swam (feet cell water) or flew and returns the drop on the landing
  step; `Game` submits `hurt fall` when it takes points. `reset(y)` on every teleport
  (`setPlayer`, the respawn) and every load: a teleport is never a fall, a fall from there
  is (a teleport 10 up takes 6).
- **`BreathTracker.step(headInWater, dtMs)`** (the eye's cell): 20 s of breath, refilled
  in 2 s out of the water; at 0 it returns a tick every `DROWN_INTERVAL_MS` (the count of
  ticks: the bot steps whole moves). `Game` submits `hurt drown` per tick. Not saved;
  `reset` on load and respawn. A player in deep water dies after 40 s.
- **Void:** below `VOID_Y` the player is held at its last position and `hurt void` is
  submitted once; a death answers it, anything else (protection) moves the player to the
  spawn silently (invulnerable in a lab world: the scenario's start, Lab 1b). Creative and `health=off` keep the old silent safety net.
- **Death state:** an accepted `hurt` with `death` closes the chest screen (with
  `closeChest`) and the inventory, stops a held break and crafting, zeroes the velocity and
  ignores movement, look and every press but the menu and F3 for `DEATH_OVERLAY_MS` of
  simulation time; then `setPlayer` to `spawnPosition()`, breath reset. The record is full
  at once; the hearts show 0 until the respawn. Slots, XP, finds, crafts and `track` stay.
- Pause stops all of it (single-player pauses the simulation).

## On screen (`src/ui/HealthBar.ts`, `src/ui/HurtEffects.ts`)

Five hearts, the breath bar, the hurt flash and the death overlay; DOM writes only on a change.
Before changing how health looks: `docs/health-details.md`, "On screen".

## URL switch and test API

`health=on|off` (on without `test=1`, off on every `test=1` page) and the test API:
`docs/testing.md`, "Phase 9 part B1".

## The bot

`src/bot/CLAUDE.md`, "Health": the bot plays with real health; the slow tests want no death
and lowest health ≥ `BOT_MIN_HEALTH` (8).

## Rooms (9B2)

The host decides for everyone on its clock; a guest's falls are capped by the host and a guest sends
its landing pose first. Before changing rooms, `hurt` or death of a guest: `docs/health-details.md`,
"Rooms (9B2)".

Respawn at a bound campfire and `rest` (Camp 1b): `docs/camp-details.md`.
