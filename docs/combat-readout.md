# The combat readout (Polish 3)

Plan: `docs/polish-3-plan.md`; decisions: `docs/polish-3-report.md`. The feel values are the
constants under "Polish 3" in `src/game/config.ts`; their numbers are named nowhere else.

## Files

- Pure (`src/combat/`, `src/health/`, in the coverage scope): `targetFrame.ts` (`TargetFrame`:
  which creature the frame shows and for how long; `frameName`, `healthTone`, `FrameView`),
  `floatNumbers.ts` (`FloatNumbers`: the pool of hit numbers), `heartFill.ts` (the heart's
  outline and the strips of equal area), `src/guards/stats.ts` (`maxHealthOf(species, tier)`),
  `src/world/raycast.ts` (`solidDistance`: the look's block ray, allocation-free)
- Shell: `src/ui/TargetFrame.ts` (`TargetFrameUi`), `src/ui/FloatNumbers.ts`
  (`FloatNumbersUi`), `src/ui/HealthBar.ts` (hearts, number, change label), `ui.css`;
  `Game.stepReadout`, `noteOwnHit`, `noteHealthChange`, `noteEatAccepted`;
  `Renderer.projectToScreen`; `CreatureShell.frameSource`
- Rooms: `src/net/protocol.ts` (rows of 7 and 10 fields, `result.hit`), `hostCreatures.ts`,
  `creatureBuffer.ts` (`healthOf`, `noteHealth`), `HostSession.ts`, `ClientSession.ts`
- Tests: `targetFrame.test.ts`, `floatNumbers.test.ts`, `heartFill.test.ts`,
  `src/guards/stats.test.ts`, `src/hunting/hit.test.ts` (`CreatureHitResult.health`),
  `protocol.test.ts`, `huntNet.test.ts`, `enemiesNet.test.ts`; `e2e/combatReadout.spec.ts`,
  `e2e/health.spec.ts`, `e2e/healthHud.spec.ts`, `e2e/mpHunting.spec.ts`

## The target frame

**Shown** while health is shown (Adventure, `health=on`), a world is open, the HUD is
visible (not in the inventory, a chest, the pause screen) and the player is not dead; never
in Creative. **Which creature:** each simulation step `Game.stepReadout` casts the look: the
block ray (`solidDistance`: the first solid block, leaves too, stops it) up to
`TARGET_FRAME_RANGE`, then the creature pick of the drawn boxes (`pickMarginOf`) within that
distance. A creature looked at beats the last one hit; the last hit (`noteHit`, an accepted
own hit) is kept when the look finds nothing. **Hide:** `TARGET_FRAME_HIDE_MS` of simulation
time after the last look or hit. **Defeated:** health 0 or `dying` shows "Defeated" for
`TARGET_FRAME_DEFEATED_MS`, also if the creature is removed meanwhile; a new look replaces
it. A creature gone otherwise hides the frame.

**Content:** the name (`frameName`: "Strong " before a hostile species at tier 2; "Unknown
creature"), a bar (health / max; tone green above `TARGET_TONE_MID`, yellow above
`TARGET_TONE_LOW`, else red, `data-tone`) and "21 / 27". Health and max come from the sim
alone; on a guest from `CreatureBuffer.healthOf` (unknown: full) and `maxHealthOf`.

**Place:** `.target-frame`, top centre, 52 px (one notice line below the progress notice),
200 px wide (touch 180); up to 480 px high 48 px, 160 px, name, bar and count in one line.
A wrapped (two-line) progress notice pushes it down: `ProgressNotice.show` measures the
notice's lower edge once per change and `TargetFrameUi.clearBelow` sets `top` to
`TARGET_FRAME_NOTICE_GAP` below it, back to the CSS place when the notice goes. No pointer,
no focus. **Writes** only on change (name, bar width and count, tone, visibility).

## Floating numbers

On an accepted own `hit` (alone and on the host from the result's `creature`; a guest from
its `result.hit`): "-6" at the drawn creature's head (box top centre) projected once
(`Renderer.projectToScreen`, canvas CSS px; behind the camera or off screen: none). Class
`kill` (gold, larger) on a kill. A CSS animation rises 40 px over `FLOAT_NUMBER_MS`; the DOM
is written only at the start and the end (`expire` on simulation time). At most
`FLOAT_NUMBERS_MAX` at once; a full pool reuses the oldest. Hidden with the frame's rule.

## Hearts, number and change label

Each heart's 0–4 quarters are vertical strips of equal area (`STRIP_BORDERS`, from the
heart's four Bézier curves `HEART_CURVES`), filled from the left, emptied from the right
(`fillEdge`). Beside them `.health-count` "13 / 20" (one write per change). Above them
`.health-change`: "-6" (loss, red) on every drop of health, "+6" (heal, green) on an accepted
`eat` (the item's heal, capped at full, from the health before the eat); regeneration and the
respawn stay silent. It rises over `HEALTH_CHANGE_MS`.

## Rooms

The host sends a creature's health only when it changed since the last row to that guest
(a hit by anyone, a give-up's heal); row formats and traffic: `docs/architecture.md`,
"Network overlay and traffic". A guest's own accepted hit answers `result.hit`
`[creature, damage, health]`: the guest sets the buffer's health at once (`noteHealth`), the
frame and the number follow. Rows and the result leave the host in send order on one data
channel.

## Lab and test API

Scenario `readout` (Snarlstump 13 blocks ahead, three Tufthops behind, health 13, stone
sword, iron sword, cooked meat, salve moss). Test API (`docs/testing.md`, "Polish 3"):
`targetFrame()`, `floatNumbers()`, `healthChange()`, `queueNotice(text)`.
