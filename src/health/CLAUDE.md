# src/health/ — health, damage, death and regeneration (Phase 9 part B)

Pure core (see "Architecture invariants" in the root `CLAUDE.md`): no `three`, `peerjs`,
DOM, `Math.random` or `Date.now`; in the coverage scope. The plan is
`docs/phase-9b-plan.md`; the feel values ("Gentle") are the constants under "Health" in
`src/game/config.ts`.

## Files

- `health.ts` (`DamageCause`, `fallDamage`, `applyDamage`, `regenerate`, `heal` for `eat`:
  `src/hunting/CLAUDE.md`, death texts),
  `peakWindow.ts` (the host's fall cap, 9B2),
  `vitals.ts` (`Vitals`, `FRESH_VITALS`), `fallTracker.ts` (`FallTracker`, `feetInWater`,
  `headInWater`), `breath.ts` (`BreathTracker`)
- Tests: `health.test.ts`, `trackers.test.ts` (scripted physics), `healthSpeed.solo.test.ts`;
  the action in `src/actions/hurt.test.ts`, the save in `src/save/healthSave.test.ts`

## The model

`PlayerRecord.health` is an integer 1–`HEALTH_MAX` (20, five hearts of four quarters); a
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

- **Hearts:** five 16 px canvases drawn by code (own palette: dark rim, light spot), each
  0–4 quarters filled clockwise from the top, in `.health` inside the HUD: beside the item
  bar on its left on its baseline; on touch and below 760 px width above the bar's left end
  (`ui.css`). Shown with the HUD while `healthShown` and a world is open. At 4 points or
  less they pulse (CSS). Each hit shakes the row once.
- **Breath bar** under the hearts, their width; visible while health is active and the head
  is under water or breath is not full; drawn in 5 % steps, warning colour at 25 % or less.
- **Hurt flash** (`.hurt-flash`, a red gradient frame, `HURT_FLASH_MS` wall-clock) on every
  accepted `hurt` that changed health or killed. **Death overlay** (`.death-overlay`,
  dim red, the cause text): over the HUD, under the menus; no button, focus or pointer.
- DOM writes only on a change (`e2e/health.spec.ts` counts them with a `MutationObserver`).
- F3 row "Health": `14 / 20 · breath 100 %` while `healthShown`.

## URL switch and test API

`health=on|off`: on without `test=1`, off on every `test=1` page (older specs and
references stay unchanged); off means no measurements, no `hurt` from the screen, no
regeneration step, no hearts and the silent void. Records still carry `health`. Test API:
`getState().health` (null in Creative), `breath`, `dead`; `setHealth(n)` (through
`replaceRecord`), `setBreath(f)`, `hurt(cause, blocks?)`; `step(n)` advances all of it.

## The bot

`src/bot/CLAUDE.md`, "Health": the bot plays with real health; the slow tests want no death
and lowest health ≥ `BOT_MIN_HEALTH` (8).

## Rooms (9B2)

The host decides for everyone on its clock (`HostSession`). It keeps `Vitals` per member
(fresh on join; the host's own come from its `LocalSession` and go back on close, moved
between the clocks by `shiftVitals`). Every screen runs the trackers and submits `hurt`; a
guest sends its landing pose first (`Multiplayer.sendPoseNow`). **Plausibility** (guests):
a fall is capped to the highest pose of the last `NET_FALL_WINDOW_MS` (10 s, `PeakWindow`)
minus the current pose plus `NET_FALL_MARGIN` (2); a second `drown` within
`DROWN_INTERVAL_MS − 250` is refused `invalid`; `hurt` counts towards `rate`.
**Regeneration** runs in `HostSession.update` for everyone below full (a `record`
message; the host's own: `onPlayer`). **Death:** the result carries `death`; the dying
screen shows the overlay, its respawn sends a teleport pose; the other guests get `died
{ id, cause }` (any string; unknown: "Anna died"), the host's screen the notice. In a
room the screen flashes when its record's health falls. **9C–9E:**
`HostSession.damage(id, { cause, amount })` and `LocalSession.damage` run `applyDamage`
and the same death path; the victim learns it by `onDeath` (a guest: `died` with its own
id). Specs: `src/net/healthNet.test.ts`, `e2e/mpHealth.spec.ts`.
