# Phase 9 part B plan – Health (falls, drowning, death and respawn)

Read `CLAUDE.md`, `src/actions/CLAUDE.md`, `src/save/CLAUDE.md`, `src/player/CLAUDE.md`,
`src/bot/CLAUDE.md`, `src/ui/CLAUDE.md`, `src/game/CLAUDE.md`, `src/input/CLAUDE.md`,
`e2e/CLAUDE.md` and `docs/testing.md` first. For 9B2 also read `src/net/CLAUDE.md` and
`src/creatures/CLAUDE.md`, "Rooms". Then read the "Decisions and deviations" of
`docs/phase-1-report.md` (physics), `docs/phase-3a-report.md` (actions, save),
`docs/phase-6c-report.md` (the save, guests), `docs/phase-8b3a1-report.md` (format 6),
`docs/phase-9a1-report.md` (the safe zone) and, for 9B2, `docs/phase-6b-report.md` and
`docs/phase-8a2-report.md`.

Phase 9 "Life and combat" has five parts: 9A life, 9B health, 9C hunting, 9D first enemies
and 9E guarded shafts. This plan covers **9B only**. It is split into two parts, each with
its own implementation session, branch and pull request:

- **9B1, health in single-player:** the health model, falls, drowning, death and respawn,
  the hearts, the breath bar, the hurt flash, save format 7, the bot's measurement and the
  cost bound. Branch: the one assigned to the cloud session, else `phase-9b1-health`.
- **9B2, health in rooms:** the host decides for every member, guests report, regeneration
  runs on the host's clock, a death notice goes to the room. Branch: the assigned one, else
  `phase-9b2-health-rooms`. It starts from `main` with 9B1 merged.

The sessions are autonomous: do not ask the owner questions. Where this plan leaves a
detail open, choose the simplest option consistent with it. Record the choice in the
part's report (`docs/phase-9b1-report.md` or `docs/phase-9b2-report.md`), section
"Decisions and deviations".

Tests name their criterion in the title, as "Phase 9B1 AC2.3" or "Phase 9B2 AC9.1". No
device tests are planned (section 9).

## 1. Goal

In Adventure worlds the player has **health**: 20 points, shown as five hearts that empty
in quarters. There are two ways to be hurt in this part:

- **Falls:** drops longer than 4 blocks hurt. Landing in water never hurts.
- **Drowning:** after 20 s with the head under water, the player loses health every 2 s.

Health **regenerates** by itself after a short pause without damage. At 0 the player
**dies**: a dim red overlay names the cause for 2 s, then the player stands at the world
spawn with full health and **the whole inventory**. Nothing is dropped or lost.

Creative worlds have no health, no damage, no hearts and no death.

In a room (9B2), the screen that runs a player's physics reports what happened (a fall of
n blocks, a drowning tick). The host turns that into damage, regeneration and death for
every member. Everyone in the room sees a notice when someone dies.

The model must carry 9C–9E without a rewrite. A creature's hit in 9D is one more damage
cause, applied by the host through the same pure function. It does not change the model.

## 2. Findings of the planning session

- **The host cannot measure a guest's fall.** Guests run their own physics; the host only
  checks that poses lie inside the world (`validPose`). Poses arrive at most 20 times a
  second (`POSE_SEND_HZ`), repeated ones are dropped, and they carry no ground or velocity
  flag. So a 3-block drop and a 30-block fall look alike to the host. The physics screen
  sees every 60 Hz step, so it **reports the fact** and the host **decides the damage**
  (section 3, decision 1). This adds no new trust: the host already trusts guest movement.
- **Damage is a change to the saved record, so it goes through the action layer.** Health
  lives in `PlayerRecord` and is saved, so the root invariant "one pipeline for changes"
  applies. A new action `hurt` carries the fact. `applyAction` turns it into damage with the
  host's table and reports a death. Regeneration and death use the same pure functions.
- **The goal bot can fall today.** It moves cell by cell and drops to the floor after each
  step, whatever the height (`Bot.fall`). Climbing tasks build pillars, and later walks
  step off them (`goTo`'s staircase moves down one cell, then `fall()` drops the rest). It
  avoids mining under water, but a drop can still end on a lake bed with the head under
  water. Whether this ever reaches a fatal or near-fatal amount is not known, so 9B1
  measures it first (decision 6, AC6.x).
- **Caves and shafts:** a mine shaft is a spiral of plank steps, one block down per step,
  so its stairs are safe. Caves and ravines (floors 14–24, edges up to about 40 above) can
  kill a careless player, which is intended. The main thread does not need them (the bot
  does not use caves). The walk check (`walk.ts`) allows any drop today. 9B1 adds a drop
  limit and proves the spawn shaft safe with it (AC6.4).
- **Existing references and specs.** Most specs open `test=1` worlds. Hearts on their HUD
  would change the Adventure references. Damage could also change specs that teleport the
  player into the air. As with `animals=` in 9A1, a URL switch `health=` is off on `test=1`
  pages by default (6.9). New specs turn it on.
- **Cost.** Per simulation step, health adds one fall tracker and one breath tracker for
  the screen's own player: a few comparisons and one water lookup. The HUD writes the DOM
  only when a value changes. No bench scenario is needed (the bench plays a Creative
  world). The cost is bounded by a solo speed test and a DOM-write count instead (AC5.x).
- **Root `CLAUDE.md`** is 21.2 KB of 25. Each part adds one status row and at most two
  lines; the rules go to a new `src/health/CLAUDE.md`.
- **Pi side:** `sync/status.md` of the Pi repository (read only) shows nothing pending that
  this part depends on.

## 3. Decisions made with the owner

1. **The screen reports, the host decides.** The screen that steps a player's physics
   reports facts with the action `hurt` (a fall's height, a drowning tick, a fall out of
   the world). The session that applies actions (`LocalSession`, the host) computes the
   damage, applies it, runs regeneration and decides death.
2. **Split** into 9B1 (single-player) and 9B2 (rooms).
3. **Health looks the game's own way:** 20 points as **5 hearts that empty in quarters**,
   in a row beside the item bar, drawn by code. Not a row of ten halves above the bar.
4. **Death:** a dim red overlay names the cause for about 2 s of simulation time, with
   input blocked, then the player is moved to the world spawn. There is no button.
5. **Feedback:** a breath bar under the hearts, shown only while the head is under water or
   breath is refilling. On every hit the screen edges flash red for about 300 ms and the
   hearts shake.
6. **Feel values "Gentle"** (6.2).
7. **The bot must never die:** measure first. The slow tests assert no death and lowest
   health ≥ 8 of 20. The bot gets a careful-descent rule only if that fails (6.8).
8. **Room deaths** show as a room notice for everyone ("Anna fell too far").
9. **A fall out of the world** (y < `VOID_Y`) is a death in Adventure, with the overlay.
   Creative keeps the silent safety net.

## 4. Changes to the original scope

The owner's starting prompt was a proposal. Agreed changes, with reasons:

1. **Guests report facts through a new action `hurt`**, not "poses and actions as today".
   Reason: the host cannot measure falls from poses (section 2). The host still decides
   damage, regeneration and death.
2. **9B is split into 9B1 and 9B2.** Reason: rooms carry the authority logic and the long
   multiplayer specs. Until 9B2 is merged, rooms show hearts but deal no damage and do not
   regenerate (6.10).
3. **Five hearts in quarters**, not the classic look. Reason: hard rule 1.
4. **Addition: a breath bar and a hurt flash.** Reason: without them drowning comes
   without warning and damage is easy to miss.
5. **Addition: a death notice in rooms** (9B2). Reason: other players would otherwise see
   a figure jump to the spawn for no reason. It reuses the room notices.
6. **Change: falling out of the world becomes a death in Adventure.** Reason: one rule
   for every way of dying.
7. **Addition: the URL switch `health=`**, off on `test=1` pages. Reason: older specs and
   references stay valid (the 9A1 pattern).
8. **Addition: the walk check gets a drop limit**, and the spawn shaft is proven safe with
   it. Reason: the owner asked whether shafts and caves become dangerous. The stairs must
   not need a harmful drop.

## 5. Out of scope (do not build)

- Hostile creatures, damage from creatures, attacking, weapons, knockback.
- Food, hunger, healing items, potions, armor, status effects.
- Drops, item loss, a death chest, a death counter on screen, a "Respawn" button, beds or
  any other spawn point than the world spawn.
- Sounds, particles, camera shake, a tilted or red-tinted view beyond the flash and the
  overlay.
- Other players' health on screen, health over figures, a health row in the room panel.
- Damage in Creative, a setting for difficulty, a "keep inventory" setting.
- Task-book chapters or tasks about health or combat, XP for surviving, a new book version.
- A new generator version, ladders, or changes to caves, ravines or shafts.
- Lava, fire, suffocation in blocks, cactus or any other damage source.
- Web Workers.
- New device tests (section 9).

## 6. Specification

### 6.1 A new pure directory `src/health/`

`src/health/` is pure core: no `three`, `peerjs` or DOM, no `Math.random` or `Date.now`.
It is in the coverage scope. 9B1 adds it to these places:

- the ESLint purity rule
- the pure list in the root `CLAUDE.md`
- `pipeline.test.ts`, if that test lists pure directories
- `vite.config.ts` coverage

It gets its own `src/health/CLAUDE.md`, which holds all of 9B's rules, including 9B2's room
rules and the HUD rules of 6.7. Neither part grows `src/net/CLAUDE.md` (7.6 KB) or
`src/ui/CLAUDE.md` (7.9 KB) by more than one pointer line each.

Files (names are a guide):

- `health.ts`: the constants' use, `DamageCause`, `fallDamage`, `applyDamage`,
  `regenerate`, death texts
- `vitals.ts`: `Vitals`, the per-player state that is not saved (last hit, protection,
  regeneration clock)
- `fallTracker.ts`: `FallTracker`, the screen's fall measurement
- `breath.ts`: `BreathTracker`, the screen's breath and drowning ticks

### 6.2 Feel values (`src/game/config.ts`)

They are conservative starting values ("Gentle", decision 6), kept as constants and
recorded in the 9B1 report:

| Constant                | Value | Meaning                                             |
| ----------------------- | ----- | --------------------------------------------------- |
| `HEALTH_MAX`            | 20    | points; 5 hearts of 4                               |
| `FALL_FREE_BLOCKS`      | 4     | a drop up to this many blocks never hurts           |
| `FALL_DAMAGE_PER_BLOCK` | 1     | each further whole block                            |
| `BREATH_MS`             | 20000 | head under water this long before drowning starts   |
| `BREATH_REFILL_MS`      | 2000  | empty to full breath with the head out of the water |
| `DROWN_INTERVAL_MS`     | 2000  | one drowning tick per interval while breath is 0    |
| `DROWN_DAMAGE`          | 2     | points per drowning tick                            |
| `REGEN_DELAY_MS`        | 5000  | no regeneration this long after the last damage     |
| `REGEN_INTERVAL_MS`     | 2000  | one point per interval after the delay              |
| `RESPAWN_PROTECTION_MS` | 3000  | no damage this long after a respawn                 |
| `DEATH_OVERLAY_MS`      | 2000  | the overlay before the player is moved to the spawn |
| `HURT_FLASH_MS`         | 300   | the red edge flash                                  |

What follows from them: a fall of 24 blocks or more is fatal at full health. Drowning kills
after about 40 s under water. From 1 point to full takes about 43 s (5 + 19 × 2).

### 6.3 The model (`health.ts`, `vitals.ts`)

- **`PlayerRecord.health`**: an integer 1–`HEALTH_MAX`. A record never stores 0: a death
  sets it back to `HEALTH_MAX` in the same step (6.6). A Creative record always holds
  `HEALTH_MAX`, and nothing changes it.
- **`DamageCause`**: `'fall' | 'drown' | 'void'`. It is an append-only union, sent in
  actions and messages as a string. 9D adds `'creature'` with a source id. Each cause has a
  death text: "You fell too far", "You ran out of air", "You fell out of the world", and
  for the room notice "Anna fell too far", "Anna ran out of air", "Anna fell out of the
  world". An unknown cause from a newer build is refused `invalid`, never thrown on.
- **`fallDamage(blocks)`** = `max(0, floor(blocks − FALL_FREE_BLOCKS + 1e-6)) ×
FALL_DAMAGE_PER_BLOCK`. `blocks` is the drop from the highest point of the fall to the
  landing, as a number with up to 3 decimals.
- **`Vitals`** (per player, held by the session that applies actions, never saved):
  `lastDamageMs`, `protectedUntilMs`, `regenDueMs`. A fresh `Vitals` (load, join) has no
  damage and no protection.
- **`applyDamage(record, vitals, { cause, amount }, nowMs)`** returns `{ record, vitals,
died }`. It is pure, never mutates its inputs and is the one function every damage source
  uses (9D: a creature's hit, called by the host's sim through the session).
  - Inside the protection, or with `amount` 0, nothing changes.
  - Otherwise `health − amount`. At or below 0 it is a death: the record gets
    `HEALTH_MAX`, `vitals.protectedUntilMs = nowMs + DEATH_OVERLAY_MS +
RESPAWN_PROTECTION_MS`, and `died` names the cause.
  - It clears `record.breaking`, as other record changes do.
- **`regenerate(record, vitals, nowMs)`** adds one point per `REGEN_INTERVAL_MS` once
  `REGEN_DELAY_MS` has passed since `lastDamageMs`, up to `HEALTH_MAX`. It returns the same
  objects when nothing changes, so a full player costs nothing and reports nothing.
- **Pipeline rule (tested):** a record's `health` gets a value only in `src/health/`,
  `src/actions/`, the save format and the test tool `setHealth`. `pipeline.test.ts` is
  extended like it was for `track`.

### 6.4 The action `hurt` (`actions.ts`, `apply.ts`)

- **Action:** `hurt { cause: 'fall', blocks } | { cause: 'drown' } | { cause: 'void' }`.
  `blocks` is a finite number from 0 to `WORLD_HEIGHT − VOID_Y`. `decodeAction` validates
  it.
- **Refusals:**
  - `mode` in Creative.
  - `invalid` for an unknown cause or bad numbers.
- **`ActionContext.vitals`** carries the actor's `Vitals`. An accepted result carries
  `player` (when health changed), `vitals` (always) and `death?: { cause }`.
- **Amounts:** `fall` → `fallDamage(blocks)`; `drown` → `DROWN_DAMAGE`; `void` → the
  player's whole health (a death, but not inside the protection: a respawned player cannot
  be inside the void).
- A `hurt` produces **no progress event**.
- `src/actions/CLAUDE.md` gets one line pointing to `src/health/CLAUDE.md`.

### 6.5 The screen's measurements (`fallTracker.ts`, `breath.ts`, `Game.ts`)

Both are pure classes with no allocation per step, fed by `Game.simulate` after
`stepPlayer`, in Adventure worlds with `health` on only.

- **`FallTracker.step(y, onGround, feetInWater, flying)`** returns the drop of a landing,
  else 0.
  - It keeps the highest feet `y` since the player last stood, swam or flew.
  - The drop is reported on the step in which `onGround` becomes true.
  - Water at the feet resets the peak, so landing in water at least 1 block deep never
    hurts.
  - `reset()` is called on every teleport (`setPlayer`, respawn, loading, a guest's snap),
    so a teleport is never a fall.
  - `Game` submits `hurt { cause: 'fall', blocks }` when `fallDamage(blocks) > 0`.
- **`BreathTracker.step(headInWater, dtMs)`** returns true on a drowning tick. Breath runs
  down while the eye's cell (`eyeY`) is water, and refills at `BREATH_REFILL_MS` from empty
  to full outside it. At 0 a tick comes every `DROWN_INTERVAL_MS`. `reset()` refills it on
  respawn and load. Breath is not saved; a loaded world starts with full breath.
  - `Game` submits `hurt { cause: 'drown' }` on each tick.
- **Void:** in Adventure with `health` on, `respawnIfFallen` becomes a `hurt { cause:
'void' }`. The player is held where they are until the session answers. Creative and
  `health=off` keep today's silent safety net.
- **Pause:** single-player pauses the simulation, so breath, regeneration and the overlay
  pause too.

### 6.6 Death and respawn (`Game.ts`, `src/ui/`)

- An accepted `hurt` whose result carries `death` starts the **death state** in `Game`:
  - The open inventory or chest screen closes (the chest with `closeChest`). A held break
    stops.
  - The overlay shows (6.7). Movement and look input are ignored, and the player's
    velocity is 0. Actions are not submitted.
  - After `DEATH_OVERLAY_MS` of simulation time, the player is moved to `spawnPosition()`
    as a teleport (`rememberPosition`, `FallTracker.reset`, `BreathTracker.reset`, the
    figure snaps). The overlay hides.
- The record already holds `HEALTH_MAX` when the overlay starts, but the hearts show 0
  until the respawn, so the screen reads like a death. The test API reports the true record.
- **The inventory is untouched**: slots, selected slot, XP, finds, crafts and the tracked
  task stay as they were. A test compares the record before and after (AC3.2).
- **Regeneration in single-player:** `LocalSession.noteTime(nowMs)`, called once per
  simulation step next to `notePose`, runs `regenerate` and reports a changed record
  through `onPlayer`. Its cost with full health is one comparison.

### 6.7 On screen (`src/ui/`)

- **Hearts** (`HealthBar.ts`, part of the HUD): five hearts in a row beside the item bar on
  its left, on the bar's baseline. Each heart shows 0–4 quarters, filled clockwise from the
  top. They are drawn on canvases by code in the game's own palette and outline (a darker
  rim, a light spot), with no image file. Where the bar leaves no room beside it (phone
  layouts, the touch stick), the row sits above the bar's left end. A layout test proves
  it never overlaps the bar, the touch stick, the touch buttons, the tracker or the room
  notices at 640 × 360, 844 × 390 and 1280 × 720.
  - Shown in Adventure while playing, hidden with the HUD (inventory, chest, pause, world
    menu), never in Creative or with `health=off`.
  - At 4 points or less the hearts pulse slowly (CSS), as a warning.
- **Breath bar:** a slim bar the width of the heart row, directly under it. It is shown
  while the head is under water or breath is not full, and it empties from right to left.
  In the last 25 % it turns a warning colour.
- **Hurt flash:** on every accepted damage, the screen edges flash red for
  `HURT_FLASH_MS` (a CSS gradient frame, no pointer events) and the heart row shakes once.
- **Death overlay:** a full-screen dim red layer over the game, under the pause menu, with
  the cause text in the centre ("You fell too far"). It has no button and takes no focus
  or pointer. It is gone after the respawn.
- **DOM cost:** the HUD writes the hearts, the breath bar and the classes only when a
  value changes. Breath is drawn in steps of 5 %.
- **F3 row:** `Health 14 / 20 · breath 100 %`, in Adventure with `health` on.

### 6.8 The bot and the main thread (`src/bot/`)

- The bot plays with real health. Its `LocalSession` gets `Vitals` and `noteTime` on the
  bot's clock (`clockMs`).
- **Falls:** `Bot.fall` measures the drop from the cell it left (feet y) to the floor it
  lands on, and submits `hurt { cause: 'fall', blocks }` when `fallDamage` > 0. A landing
  in water counts as no fall (the same rule as the screen).
- **Breath:** after every move and every action, the bot's `BreathTracker` is stepped by
  the clock time that passed, with `headInWater` from the cell above its feet. It submits
  the drowning ticks.
- **The run fails on a death** (`fail('died: …')`).
- **`BotRun.health`:** lowest health, falls that hurt (count, largest drop, total damage),
  drowning ticks, per task. `scripts/progressRun.ts` prints a "Health" section: median and
  maximum over the 12 worlds, lowest health, and the tasks where damage happened.
- **The rule (decision 7):** `bot.slow.test.ts`, `botV3.slow.test.ts` and
  `botLoot.slow.test.ts` assert no death and lowest health ≥ 8 (`BOT_MIN_HEALTH`). The
  12-world run must show the same, and the report gives the numbers.
- **Only if that fails:** the bot gets the careful-descent rule: it never moves into a
  cell from which `fall()` would drop more than `FALL_FREE_BLOCKS`. Instead it digs or
  places a staircase down, and it never ends a move with its head in water. Then the
  balance table (30–45 minutes, no task above 5, no chapter above 12) and
  `maxSpawnDistance` are re-measured. If `SAFE_RADIUS` changes, the camp checksums are
  re-pinned in the same commit, as 9A1 did (`src/bot/CLAUDE.md`, "The safe zone").
- **The walk check** (`walk.ts`) gets a `maxDrop` option, default unlimited, so older
  proofs are unchanged. With `maxDrop = FALL_FREE_BLOCKS`:
  - The spawn shaft's top to its chamber and back must hold in all 12 worlds, as asserted
    in `caveWalks.slow.test.ts`.
  - For cave entrances and ravines, the share that still holds is only reported. Caves
    are optional and may hurt.

### 6.9 URL switch and test API (`urlParams.ts`, `testApi.ts`)

- **`health=`** takes `on` or `off`.
  - Default: `on` for a page without `test=1`, `off` on every `test=1` page. Off means no
    measurements, no `hurt` from the screen, no regeneration step, no hearts and the silent
    void rule. Records still carry `health`, and the save is unchanged.
  - Creative worlds have no health whatever the switch says.
- **Test API** (documented in `docs/testing.md`):
  - `getState().health` (1–20, or `null` in Creative) and `getState().breath` (0–1)
  - `getState().dead` (true during the overlay)
  - `setHealth(n)`: a test tool like `give`, through `replaceRecord`
  - `hurt(cause, blocks?)`: submits the action as the screen would
  - `step(n)` advances health, breath and the overlay like every other simulation state.

### 6.10 Rooms in 9B1

- Records in room messages carry `health`: `decodePlayer` is shared, so the protocol
  changes with format 7. Host and guests need the same build, which `hello`'s build check
  already ensures.
- **In 9B1 a room deals no damage:** while the session is a room (host or guest), `Game`
  does not step the trackers, submits no `hurt` and calls no `noteTime`. The hearts show the
  record's health and do not move. The void rule stays silent in rooms. The report records
  this.
- Guest entries keep `health` like every other record field. A returning guest gets its
  health back.

### 6.11 The save format 7 (`saveFormat.ts`)

- `SAVE_FORMAT_VERSION` = 7. Every player record (the world's player, each guest entry and
  network records) gets `health`, an integer 1–`HEALTH_MAX`.
- A format 7 record without it, or with another value, is damaged (a guest entry is
  dropped). Formats 1–6 load with `HEALTH_MAX` and are written back as 7.
- An older build lists a format 7 world as "Saved by a newer version" and never writes it,
  as for format 6.
- `src/save/CLAUDE.md` gets the version 7 paragraph. The root's "Saving" line changes
  "now 6" to "now 7" and adds "health", without growing.

### 6.12 Health in rooms (9B2)

- **The host decides.** `HostSession` keeps a `Vitals` for every member and its own player.
  A guest's `hurt` is an action like any other: `applyAction` with that member's record,
  vitals and the host's clock. It counts towards `rate`; a drowning tick every 2 s is far
  below the limit.
- **Plausibility checks** (refused `invalid`, never throwing):
  - A `fall` is capped to the member's highest pose `y` of the last 10 s minus its current
    pose `y`, plus 2 (the host never needs to know when the guest landed).
  - More than one `drown` per `DROWN_INTERVAL_MS − 250` from one member is refused.
- **Regeneration** runs in `HostSession.update` (frames and the 250 ms timer) on the host's
  clock for every member with health below the maximum. A changed record goes out as
  today's `record` message, so traffic is at most one record per member per
  `REGEN_INTERVAL_MS`.
- **Death:** the dying player's `result` carries `death`. Its screen (host or guest) starts
  the death state (6.6) from that result and sends its next pose as a teleport (`tp`), so
  everyone sees the figure snap to the spawn. The host sends every other member
  `died { id, cause }`, and the host's own screen shows the same notice. The room notice
  column shows "Anna fell too far" for `NET_NOTICE_MS`.
- **Protection** is on the host's clock. `hurt`s that arrive during the dying player's
  overlay, for example a late drowning tick, are ignored by the protection.
- **Joining and leaving:** a fresh `Vitals` on join. A guest who leaves during the overlay
  keeps `HEALTH_MAX` (the record is already full) and appears at its saved pose next time.
  The saved pose is the spawn once the respawn pose was received; otherwise, where it died.
  This is accepted and recorded.
- **Closing the room:** the host's own `Vitals` go back to its `LocalSession`. Guests' end
  with the session.
- **The guest screen** runs the trackers and submits `hurt` like a single-player screen.
  It shows its own record's health from the host's `record` messages, and the flash on
  every record whose health fell. It never regenerates by itself.
- **Protocol:** the host message `died { id, cause }`, validated like the other host
  messages. An unknown cause shows the generic text "Anna died".
- **9C–9E:** the host's creature sim will call the session's damage entry
  (`HostSession.damage(memberId, { cause, amount })` and `LocalSession.damage`), which runs
  `applyDamage` and the same death path. 9B2 builds this entry and tests it with a test
  cause, so that 9D adds no new path.

## 7. Acceptance criteria

### 9B1

**Model**

- **AC1.1** `health.test.ts`: `fallDamage` gives 0 for drops 0–4.999, 1 at 5, 20 at 24;
  `applyDamage` never mutates its inputs. Damage inside the protection changes nothing. A
  death returns a record at `HEALTH_MAX` with every other field equal, and names the cause.
  `regenerate` adds nothing before `REGEN_DELAY_MS`, one point per interval after it, never
  above the maximum, and returns the same objects at full health.
- **AC1.2** `hurt` is decoded and validated (causes, numbers, extra fields); refused `mode`
  in Creative and `invalid` for junk. It produces no progress event. `pipeline.test.ts`
  fails if `health` is given a value outside the allowed places.
- **AC1.3** An unknown `DamageCause` from a newer build is refused, never thrown on.

**Measurements**

- **AC2.1** `FallTracker`, scripted with `stepPlayer` on test worlds:
  - Walking, jumping on flat ground and stepping down 1–4 blocks give no damage.
  - A drop of 5 from standing gives 1, and a drop from 30 gives 26 (a death).
  - Landing in water 1 deep from 30 gives nothing.
  - A teleport upward and the fall back to where the player stood give nothing beyond the
    real drop.
  - Flying in Creative never counts.
- **AC2.2** `BreathTracker`: the first drowning tick comes at `BREATH_MS +
DROWN_INTERVAL_MS` (± one step) of continuous immersion, then every interval. Surfacing
  for one step does not refill to full, but `BREATH_REFILL_MS` out of the water does.
- **AC2.3** A player standing in deep water from full health dies after 40 s ± 1 step of
  simulation time, and not earlier.

**Death and respawn**

- **AC3.1** With `health=on`, a death in each cause (fall, drown, void) shows the overlay
  for `DEATH_OVERLAY_MS` with the right text. Then the player stands at `spawnPosition()`
  with 20 health and full breath, and takes no damage for `RESPAWN_PROTECTION_MS`.
- **AC3.2** The record after a death equals the one before in every field except `health`
  and `breaking`. A full inventory, an open chest screen and a held break all behave as
  section 6.6 says.
- **AC3.3** Creative and `health=off`: no `hurt` is ever submitted (spied), the hearts are
  absent, and a void fall moves the player silently as before.

**Screen**

- **AC4.1** The reference `hud-health` (1280 × 720) shows 13 of 20 points (3 full hearts,
  one at one quarter, one empty) and a breath bar at 40 %, and is looked at. The reference `hud-health-phone` (844 × 390, touch) shows the same
  layout. The reference `death-overlay` shows "You fell too far". All are judged in the
  report against hard rule 1.
- **AC4.2** The layout test of 6.7: no overlap at the three sizes, mouse and touch.
- **AC4.3** `e2e/health.spec.ts` with `health=on` on an Adventure test world:
  - A fall from a teleport 10 above the ground takes 6 points, flashes, and regeneration
    brings the hearts back to full after about 5 + 12 s of `step`.
  - Diving into water empties the breath bar and starts drowning.
  - Death and respawn work as in AC3.1, and the inventory is kept.
  - A reload keeps the saved health (with `save=1`).
  - The console stays clean.

**Cost**

- **AC5.1** `healthSpeed.solo.test.ts`: `FallTracker.step` plus `BreathTracker.step` plus
  `regenerate` at full health, best of rounds, ≤ 0.002 ms per simulation step. A code
  review in the report confirms that there is no allocation per step.
- **AC5.2** In the browser, 600 simulation steps with health full and the head dry cause
  no DOM write to the heart row or breath bar (a `MutationObserver` count of 0). Under
  water the breath bar is written at most once per 5 % of breath.

**Bot and the main thread**

- **AC6.1** The bot plays with health (6.8). `bot.slow.test.ts`, `botV3.slow.test.ts` and
  `botLoot.slow.test.ts` complete the book with no death and lowest health ≥ 8.
- **AC6.2** `scripts/progressRun.ts` prints the "Health" section. Over the 12 worlds no run
  dies, and the lowest health is ≥ 8. The report gives median and maximum of falls that
  hurt, the largest drop, drowning ticks and the lowest health.
- **AC6.3** If the careful-descent rule was needed, the balance targets still hold, and
  `SAFE_RADIUS` and the camp checksums are re-derived as `src/bot/CLAUDE.md` says. The
  report gives the numbers before and after.
- **AC6.4** The walk check with `maxDrop = FALL_FREE_BLOCKS`: the spawn shaft's top to its
  chamber and back holds in all 12 worlds. The share of entrances and ravines that still
  holds is reported.

**Save and URL switch**

- **AC7.1** Format 7: round trip; formats 1–6 load with `HEALTH_MAX` and are written as 7;
  a format 7 record with a missing or out-of-range `health` is damaged (a guest entry is
  dropped). A format 8 record is "newer". `protocol.test.ts` round trips records with
  health.
- **AC7.2** `urlParams.test.ts` covers `health` (on, off, junk; off on `test=1` by default).
- **AC7.3** Every existing browser spec and reference passes unchanged; no reference is
  regenerated except the new ones. Unit tests pass unchanged, apart from tests that pin
  the format version, list pure directories or count references (`repoHygiene.test.ts`),
  each named in the report.
- **AC7.4** In a room (9B1), no `hurt` is submitted and no record's health changes, on
  either screen, during a fall from 30 (one check in `e2e/mpRooms.spec.ts`).

**Docs**

- **AC8.1** `src/health/CLAUDE.md` exists. The root gets a status row, `src/health/` in the
  pure list, one line in "Where the rules are", and format 7 in the "Saving" line.
  `npm run docs:budget` passes with no limit raised.

### 9B2

- **AC9.1** `HostSession`: a guest's `hurt` is applied with that member's record and
  `Vitals` on the host's clock. Its `result` and `record` reach the guest, and its health
  falls by the table's amount. The plausibility rules of 6.12 refuse or cap as specified.
- **AC9.2** Regeneration on the host's clock for every member and the host itself: a guest
  at 10 is at 20 after `REGEN_DELAY_MS + 10 × REGEN_INTERVAL_MS` (± 250 ms, the timer), with
  at most one `record` message per interval.
- **AC9.3** Death of a guest: its result carries `death`, its screen shows the overlay and
  sends a teleport pose to the spawn, and every other member gets `died` and shows the
  notice. Death of the host works the same way. Protection holds on the host's clock.
- **AC9.4** `HostSession.damage` (the 9C–9E entry) with a test cause goes through
  `applyDamage` and the same death path; tested in Node.
- **AC9.5** Join, leave, reconnect: health is kept in the guest entry; a reconnect during
  the overlay ends with the player at full health; closing the room hands the host's
  `Vitals` back to its local session.
- **AC9.6** `protocol.ts` decodes `died` with validation; an unknown cause gives the
  generic text.
- **AC9.7** Traffic, measured in Node with `TrafficMeter`: four players, all regenerating
  from 1 to 20 at once, while drowning ticks arrive from all guests: the extra traffic from
  health is ≤ 1 kB/s.
- **AC9.8** `e2e/mpHealth.spec.ts`, host and guest with `health=on`: the guest falls and
  its hearts drop, regenerates, dies with the overlay, appears at the spawn, and the host
  sees "… fell too far". Both consoles stay clean. Every `mp*.spec.ts` that 9B2's changes
  could touch passes.
- **AC9.9** 9B1's AC7.4 is replaced: rooms deal damage.

## 8. Test strategy

- **Unit (Node):** model, causes, the action and its refusals, the trackers (scripted
  `stepPlayer` runs), death and respawn in `LocalSession`, save format 7, URL params, the
  pipeline rule, the walk check's `maxDrop`.
- **Solo file:** AC5.1.
- **Slow files:** the three bot tests (AC6.1) and the shaft proof (AC6.4).
- **Script:** `scripts/progressRun.ts` with its "Health" section (AC6.2).
- **Browser specs:**
  - 9B1: `e2e/health.spec.ts`, the references `hud-health`, `hud-health-phone` and
    `death-overlay`, the layout test and the DOM-write count, plus one check in
    `e2e/mpRooms.spec.ts`.
  - 9B2: `e2e/mpHealth.spec.ts`.
  - Run with `MC_CONTAINER_GPU_STALL=1` and alone. New specs land in the last shard of their
    kind; CI rebalances only if the time budget says so.
- **Old tests:** the existing references must not change (AC7.3). If one does, the cause is
  a bug in the off switch, not a reason to regenerate.

## 9. Device tests

None planned (the testing principle). The feel values are the constants of 6.2, recorded
in the 9B1 report. Performance is secured by the speed bound and the DOM-write count
(AC5.x); there is no new per-frame rendering.

A session may add one test only if the owner's answer is needed to unblock a concrete
decision. Such a test must start at once, for example `?health=on` with `setHealth`, and
name that decision.

## 10. Implementation steps

Each step ends with `npm run check`, `npm run build`, the affected specs, a commit and a
push.

### 9B1

1. **Measure first:** the pure `fallDamage` and `BreathTracker`, bot fall and breath
   recording without damage, the "Health" section in `scripts/progressRun.ts`. Run the 12
   worlds and record what a careful player would lose. This decides whether step 6 needs
   the careful-descent rule.
2. **Scaffolding and the model:** `src/health/` with the purity rule, coverage and its
   `CLAUDE.md` stub; `applyDamage`, `regenerate`, `Vitals`, causes (AC1.1, AC1.3).
3. **Save format 7** and the record field (AC7.1).
4. **The action `hurt`**, `LocalSession` vitals and `noteTime`, the pipeline rule (AC1.2).
5. **Screen measurements and death:** `FallTracker`, breath in `Game`, the void rule, the
   death state, `health=`, the test API, no damage in rooms (AC2.x, AC3.x, AC7.2, AC7.4).
6. **The bot with health** (and, only if step 1's numbers demand it, the careful-descent
   rule with the re-measurement); the walk check's `maxDrop` (AC6.x).
7. **HUD:** hearts, breath bar, flash, overlay, F3 row, the references, the layout and DOM
   tests, `e2e/health.spec.ts` (AC4.x, AC5.2).
8. **Speed bound** (AC5.1).
9. **Docs, report and PR:** the status row, `src/health/CLAUDE.md`, `docs/testing.md`,
   `src/save/CLAUDE.md`, `src/bot/CLAUDE.md`, `docs/phase-9b1-report.md`, the hard rule 1
   check, the PR (AC8.1). Watch it until merged.

### 9B2

1. Host `Vitals` per member, `hurt` from guests, plausibility rules (AC9.1).
2. Regeneration on the host's clock (AC9.2).
3. Death in rooms: the result, the teleport pose, `died`, the notice (AC9.3, AC9.6).
4. The damage entry for 9C–9E (AC9.4); join, leave and close (AC9.5).
5. Traffic test (AC9.7); `e2e/mpHealth.spec.ts` and the affected mp specs (AC9.8, AC9.9).
6. Docs (`src/health/CLAUDE.md` "Rooms", a pointer in `src/net/CLAUDE.md`),
   `docs/phase-9b2-report.md`, the PR. Watch it until merged.

## 11. For the owner and for the Pi side

- **Owner:** nothing to test (section 9). Each part ends with one PR to merge.
- **Pi side, 9B1:** a new save format (7). An older build lists a world saved by 9B1 as
  "Saved by a newer version" and never writes it, so **a rollback of the Pi's main build
  after 9B1 makes worlds saved in between unplayable until the build is current again**
  (no data is lost). Records in room messages change, so host and guests need the same
  build (the build id ensures it). No new build variables, packages or lazy chunks.
- **Pi side, 9B2:** the room protocol changes (`died`). There is nothing else new. The
  9B2 report confirms this under "For the Pi side", without addresses.

## 12. Documentation

**By 9B1:**

- A status row; `src/health/` in the pure list; a line in "Where the rules are" for
  `src/health/CLAUDE.md`; "now 7" in the root's "Saving" line.
- `src/health/CLAUDE.md`: the model, causes, the action, the trackers, death, the URL
  switch, the extension point for 9C–9E.
- `src/save/CLAUDE.md`: version 7. `src/actions/CLAUDE.md`: `hurt` in the list and a
  pointer. `src/bot/CLAUDE.md`: health in the bot, the "Health" section, `maxDrop`.
- `docs/testing.md`: `health=` and the test API.

**By 9B2:** a status row, `src/health/CLAUDE.md` "Rooms", and one pointer line in
`src/net/CLAUDE.md`.

## 13. Risks and fallbacks

- **The bot falls too far** (AC6.1 fails). Fallback: the careful-descent rule of 6.8. If
  that moves the balance targets out of range, tune `BOT_TIME` only where the descent
  costs time, and record it.
- **Fall measurement on slopes and steps.** Walking down a hill must never add up to a
  fall. The peak resets on every step on the ground, and AC2.1 covers stairs and slopes.
- **Swimming at the surface** may dip the eye under water and cost breath while the
  player feels "on top". Fallback: measure the head at `eyeY − 0.1`, recorded.
- **HUD space on phones** (the stick, the bar, the tracker). Fallback: the hearts above
  the bar's left end on every touch layout, recorded.
- **Older references change** because the switch leaks. That is a bug to fix, not a reason
  to regenerate (AC7.3).
- **9B2: a guest's late `hurt` after its own death.** It is covered by the protection on
  the host's clock (6.12); a test sends one in the overlay.
- **Root `CLAUDE.md` growth.** Each part adds one row and at most two lines; details go to
  `src/health/CLAUDE.md`.
