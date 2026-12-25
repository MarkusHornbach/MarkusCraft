# Health details (moved from `src/health/CLAUDE.md`)

Health on screen and in rooms. What a session must know before it changes a line stays in the nested file.

## On screen (`src/ui/HealthBar.ts`, `src/ui/HurtEffects.ts`)

- **Hearts:** five 16 px canvases drawn by code (dark rim, light spot), each
  0–4 quarters as strips of equal area filled from the left (`heartFill.ts`), then "13 /
  20" and a change label (Polish 3: `docs/combat-readout.md`), in `.health` inside the HUD: beside the item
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
