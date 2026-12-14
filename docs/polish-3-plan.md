# Polish 3 plan – Combat readout

Read `CLAUDE.md`, `src/combat/CLAUDE.md`, `src/health/CLAUDE.md`, `src/ui/CLAUDE.md`,
`src/hunting/CLAUDE.md`, `src/creatures/CLAUDE.md`, `src/net/CLAUDE.md`,
`src/scenarios/CLAUDE.md`, `e2e/CLAUDE.md` and `docs/testing.md` first. Then read the
"Decisions and deviations" of `docs/balance-1a-report.md`, `docs/balance-1b-report.md`,
`docs/phase-9b1-report.md` (the hearts) and `docs/phase-9e2-report.md` (creature traffic).

One part, one implementation session, one branch (the one assigned to the cloud session,
else `polish-3-readout`) and one pull request. Criteria are named "Polish 3 AC1.1" and so on.

## 1. Goal

After Balance 1 the fights are a challenge, but the player cannot read them: no damage and
no health is shown, and a Cragkeeper takes 22 iron-sword hits with no visible progress.
After Polish 3:

- A **target frame** at the top centre names the creature you look at or last hit, with
  its health bar and "120 / 170".
- Your **own hits** rise as numbers ("-8") at the creature; **your own health changes**
  show at the hearts ("-5" in red, "+6" in green for food).
- Your **own health** is a number beside the hearts ("14 / 20").
- The hearts **drain right to left**, inside a heart as well.
- All of it works alone and in a room, with mouse, touch and controller, down to 640 × 360.
- `?lab=readout` starts in front of a Snarlstump, so the readout can be checked at once.

## 2. Findings of the planning session (2026-12-14)

Verified in the code (`main` at `e174480`):

1. **A guest does not learn its own hit.** The room's `result` message carries `ok`,
   notices and `lost`; `CreatureHitResult` (damage, kill) stays on the host. The guest sees
   only the `CREATURE_ROW_HURT` row, applied at its drawing time, about
   `CREATURE_INTERP_DELAY_MS` (300) late.
2. **Health changes without a hit.** `giveUp` (`src/enemies/hostile.ts`) heals a hostile
   creature to full at once when it abandons a chase. Health sent only with hits would leave
   a guest showing a stale value.
3. **The aim is short.** Since Balance 1 the crosshair picks a creature only within the held
   item's reach (2.5–3.5). A frame tied to "aimed at" would stay empty while the player walks
   up to an enemy.
4. **Guests know no creature health at all** (`CreatureShell` test rows: `health: null`).
   They know species and tier from the entry row, so the maximum can be derived from
   `fightStats(species, tier)` (`src/guards/stats.ts`) or the species table.
5. **Heart fill.** `drawHeart` fills a pie wedge clockwise from 12 o'clock. With 3 quarters
   the top-left quarter is empty, so a heart empties on its left first while the row
   empties right to left.
6. **Screen space.** Top left: the task tracker and room notices. Top right: the radar.
   Top centre: the progress and story notices (`top: 10px`). Under the crosshair: the
   cooldown arc, the break bar and the chest hint.
7. **Traffic.** Creature rows are pinned at 6.95 kB/s (9E2 AC12.2) and 6.80 kB/s (AC12.6),
   with "camp pulled" at ≤ 8.0 and hunting (9C2 AC9.5) at ≤ 8 per guest; everything from
   the host ≤ 20 kB/s. Rooms refuse a guest of another build (`reject 'build'`), so the
   protocol may grow optional fields without a version step.
8. **Doc room.** Root `CLAUDE.md` 23 394 of 25 000 bytes; `src/health/CLAUDE.md` 7 932,
   `src/ui/CLAUDE.md` 7 875, `src/net/CLAUDE.md` 7 329, `src/combat/CLAUDE.md` 6 922 of
   8 000.

## 3. Decisions made with the owner (2026-12-14)

1. **Nightly:** green (#70, last run 2026-12-13); no failing test. The nine quarantine
   candidates all come from runs on or before 2026-12-12, before Test 1c2 landed, as
   classified by Balance 1 (decision 1). No action; the report records the state found.
2. **Rooms:** health travels when it changes (a hit or a heal), never per tick: the hitter's
   own `result` carries the hit, rows carry the new health, an entry row carries it when
   the creature is wounded.
3. **Frame target:** what you look at within `TARGET_FRAME_RANGE` (16), else the creature
   you last hit, until `TARGET_FRAME_HIDE_MS` (4 s) after the last look or hit.
4. **Frame place:** top centre, below the notice line.
5. **Floating numbers:** placed once at the hit (the creature's head projected to the
   screen), then a CSS rise and fade; no DOM writes during their life.
6. **Heart numbers:** every loss in red, food heals in green; regeneration shows none.
7. **Heart fill:** four vertical strips of equal area; a heart fills from its left edge.
8. **Extras:** the lab scenario `readout`; "Strong" in a tier-2 creature's name; the bar's
   colour by the share left and "Defeated" on a kill.
9. **One part.**

## 4. Changes to the original scope

The owner's starting prompt (high level, 2026-12-14) proposed: a WoW-style target frame of
the creature last hit or aimed at; floating damage numbers for own hits and at the hearts;
own health as a number; a fixed heart fill direction; single player and room, with health
sent only with hit events; a lab scenario. Agreed changes:

| #   | Change                                                                                                                         | Reason                                                                                                                                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Rooms: health sent on every change (hits and heals); the hitter's `result` carries its hit; a wounded entry row carries health | A guest's own "-6" would otherwise come 300 ms late (finding 1), and a give-up's heal would leave a stale value (finding 2). Still nothing per tick. |
| 2   | The frame shows what you look at within 16 blocks (its own pick), not only what the crosshair aims at within weapon reach      | Since Balance 1 the aim reaches 2.5–3.5 only (finding 3); the frame would stay empty while walking up to an enemy.                                   |
| 3   | The frame sits at the top centre, below the notice line                                                                        | The top corners and the notice line are taken (finding 6); the crosshair area holds the arc and the break bar.                                       |
| 4   | Floating numbers are placed once and rise by CSS                                                                               | Keeps "DOM writes only on change" without an exception; in melee the creature stays near the crosshair anyway.                                       |
| 5   | The heart number shows food heals in green as well as losses                                                                   | Makes food's effect in a fight readable (Balance 1: food is the tactic that saves a fight); regeneration stays silent (noise).                       |
| 6   | Heart fill in equal-area vertical strips                                                                                       | One continuous right-to-left drain over the whole row.                                                                                               |
| 7   | New lab scenario `readout` (health 13, a Snarlstump and Tufthops in view); `arena` unchanged                                   | Everything is checkable at once; the arena keeps full health for the band comparisons of Balance 1.                                                  |
| 8   | "Strong Snarlstump" / "Strong Cragkeeper" for tier 2                                                                           | Explains a different maximum for the same species.                                                                                                   |
| 9   | Bar colour by share left; "Defeated" for a second after a kill                                                                 | The kill is the moment the readout matters most; colour reads faster than digits.                                                                    |

## 5. Out of scope (do not build)

Health bars above creatures in 3D, damage values in the inventory or tooltips, any change to
combat values (damage, health, cooldowns, reach), new weapons or items, armour, numbers for
other players' hits, frames for other players, a "combat numbers" setting (offered, not
chosen), a new protocol message kind, a save format change, bot changes, a device test.

## 6. Specification

### 6.1 Where things live

- **Pure** (`src/combat/`, in the coverage scope): `targetFrame.ts` (the frame's choice,
  timers and view: `TargetFrame`, `frameName`, `healthTone`), `floatNumbers.ts` (the
  numbers' pool on simulation time: `FloatNumbers`). `maxHealthOf(species, tier)` beside
  `fightStats` in `src/guards/stats.ts` (animals: their species' health).
  `src/health/heartFill.ts`: the heart outline as data (the curves `HealthBar` draws), the
  strip borders, `heartQuarters(points, index)`.
- **Shell:** `src/ui/TargetFrame.ts`, `src/ui/FloatNumbers.ts`; `src/ui/HealthBar.ts` (the
  strips, the number, the change label); `Game.ts` (the frame pick, feeding both);
  `CreatureShell.ts` (health and maximum of a drawn creature, alone and as a guest).
- **Action layer:** `CreatureHitResult` (`src/actions/apply.ts`) gains `health`: the
  creature's health after the hit, 0 on a kill (the value `CreatureSim.applyHit` sets).
- **Rooms:** `src/net/protocol.ts`, `HostSession.ts`, `hostCreatures.ts`,
  `ClientSession.ts`, `creatureBuffer.ts`.
- **Lab:** one entry `readout` in `src/scenarios/registry.ts`.

### 6.2 The hearts and the own number (`HealthBar`, `heartFill.ts`)

- **Strips:** `heartFill.ts` integrates the outline numerically and gives the three inner
  borders (x in the 16-unit box) that split the heart into four strips of equal area (the
  middle one is 8 by symmetry). A heart with q quarters fills from its left edge to border q
  (q = 4: the whole heart); the light spot moves to the left lobe, shown from q ≥ 1. Health
  20 → 19 empties the right strip of the fifth heart; 13 is three full hearts and the left
  strip of the fourth.
- **The number:** `.health-count` beside the hearts, inside their panel: "14 / 20"
  (`tabular-nums`, width fixed for "20 / 20", so the row never moves); "0 / 20" while dead;
  the warning colour at `LOW_HEALTH` (4) or less. Shown with the hearts; written only when
  health changes.
- **The change label:** `.health-change` above the right end of the hearts: "-5" (red) on
  every fall of health, whatever the cause (a lethal hit shows the health it took); "+6"
  (green) when an accepted `eat` raised it (the points actually gained). Regeneration and the
  respawn's refill show nothing. One label; a new change restarts it (CSS rise and fade);
  it hides after `HEALTH_CHANGE_MS` (1 000) of simulation time.
- Layouts as today (mouse beside the bar's left, touch and below 760 px above its left
  end); the panel grows by the number's width and must still clear the bar and every touch
  control at 640 × 360.

### 6.3 The target frame (pure `targetFrame.ts`, screen `TargetFrame.ts`)

- **The look pick:** each simulation step, while the frame may show, `CreatureShell.pick`
  along the view ray up to `TARGET_FRAME_RANGE` (16) with the input mode's margin, stopped by
  the first solid block on the ray (a block ray of the same range); dying creatures skipped.
  Allocation-free. Hitting still uses the held item's reach (unchanged).
- **The choice:** the looked-at creature if any; else the creature this player last hit,
  until `TARGET_FRAME_HIDE_MS` (4 000) after it was last looked at or hit. A creature that
  dies while shown shows "Defeated" (count replaced, bar empty) for
  `TARGET_FRAME_DEFEATED_MS` (1 000), then the frame hides; a new look replaces it at once.
  A creature that leaves the drawn set (gone, out of a guest's set) hides the frame at once.
- **When:** only while the hearts are (`healthShown`: Adventure, health on, no performance
  test), the HUD is visible and the player is not dead. Never in Creative.
- **Content:** name (`frameName`: the species name, "Strong " before it at tier 2 of a
  hostile species), a bar (width = health / max, `healthTone`: above
  `TARGET_TONE_MID` (0.5) green, above `TARGET_TONE_LOW` (0.25) yellow, else red) and
  "120 / 170". Own palette, drawn by CSS.
- **Place:** `.target-frame`, centred, `top` one notice height below the progress notice
  (about 52 px), 200 px wide (touch 180; up to 480 px high 160 with name and count in one
  line). No pointer, no focus. It never covers the tracker, the radar, the menu button, a
  touch control or a shown progress notice.
- **DOM writes** only on change: the name on a new target, the bar and count on a health
  change, the class on a tone change, the visibility on show and hide.
- **Test API:** `targetFrame()` → `{ id, name, health, max, tone, defeated } | null`.

### 6.4 Floating numbers (`floatNumbers.ts`, `FloatNumbers.ts`)

- On an accepted own `hit` (alone and host: the result; a guest: its result's `hit`, 6.5):
  one label "-8" (the hit's damage; class `kill` on a kill: larger, gold). Its place: the
  drawn creature's box top centre projected to the screen once; behind the camera or off
  the view: no label.
- A pool of `FLOAT_NUMBERS_MAX` (6) labels in `.float-numbers` (no pointer); a full pool
  reuses the oldest. Each label lives `FLOAT_NUMBER_MS` (800) of simulation time; the CSS
  animation (rise about 40 px, fade) runs on its own. Writes per label: at its start (text,
  position, class) and at its end (hidden), none in between.
- Hidden with the HUD; only while `healthShown`.
- **Test API:** `floatNumbers()` → `[{ text, kind: 'hit' | 'kill' }]` (live labels), and
  `healthChange()` → `{ text, kind: 'loss' | 'heal' } | null`.

### 6.5 Rooms

- **The hitter:** an accepted `hit` of a guest answers with `result { …, hit: [creature,
damage, health] }` (optional; only for that guest's own accepted `hit`). `ClientSession`
  turns it into `result.creature` (its own pose as `fromX`, `fromZ`). The guest's numbers
  and frame use it at once.
- **Everyone's rows:** per guest the host keeps the health it last sent of each creature.
  A row is due when the health changed (a hit by anyone, a give-up's heal), also with no
  other change. Such a row carries the health as one field after the state: a short,
  absolute or delta row then has 7 fields (a delta row includes yaw and state), an entry
  row 10 when the creature's health is below its maximum. The decoder accepts 7 and 10 and
  refuses a health outside 0–`CREATURE_HEALTH_LIMIT` (1 000) or not an integer; 8 stays
  invalid. A creature whose health did not change never carries it.
- **The guest:** `CreatureBuffer` keeps each creature's health (its maximum on an entry row
  without health), updated on receipt (not at drawing time: the hitter's `result` and the
  rows travel in the host's send order). Test rows' `health` become numbers for guests.
- **The host's own screen** reads its sim as alone.
- **Traffic:** the four existing scenarios keep their pins (6.95, 6.80, 8.0, 8 per guest;
  all ≤ 20 kB/s). The hunting (AC9.5) and "camp pulled" tests also count the readout's
  bytes (the health fields and `hit` arrays, as encoded) and print them; the readout adds at
  most 3 % of the host's bytes and at most 0.5 kB/s in each.

### 6.6 The lab scenario `readout`

Id `readout`, name "Combat readout", line "Look at the Snarlstump, hit it, eat, read the
numbers". The arena's seed and options, its stone floor and cleared air (no room), chapter 8
open, health 13, the bar: stone sword, iron sword, cooked meat 8, salve moss 4. Camps: one
tier-1 Snarlstump 13 blocks ahead (beyond its aggro radius, within the frame's range), the
look on it; three Tufthops 12 blocks behind. The arena's dev tools work there as in every
lab world (single or strong Snarlstump, Cragkeeper camps, clear creatures).

## 7. Acceptance criteria

### Hearts

- **AC1.1** `heartFill.test.ts`: the four strips' areas are equal within 1 %; borders rise
  left to right; `heartQuarters` for 0–20.
- **AC1.2** `e2e/healthHud.spec.ts` reads the canvases' pixels: at 19 the fifth heart's right
  strip is empty and its left three are filled; at 13 the fourth heart's left strip only.
- **AC1.3** The number reads "20 / 20", "13 / 20", "0 / 20" while dead; the change label
  shows "-6" on a fall of 10, "+6" on cooked meat at 13, nothing on a regeneration point or
  the respawn (`healthChange()`).
- **AC1.4** DOM writes: none at a constant health over 60 steps (the existing AC5.2 counts
  the number and the label too); one write of the number per change.
- **AC1.5** Layout: the hearts with "20 / 20" clear the bar, the tracker and every touch
  control at 640 × 360 touch, 960 × 540 and 1280 × 720 mouse (the existing AC4.1/AC4.2
  checks); `hud-health.png`, `hud-health-phone.png`, `death-overlay.png` regenerated and
  looked at.

### Target frame

- **AC2.1** `targetFrame.test.ts`: look beats last hit; the hide timer from the last look or
  hit; "Defeated" for 1 s, then null; a new look during "Defeated" replaces it; a creature
  gone hides it; `frameName` ("Strong Cragkeeper" at tier 2, animals plain); the tones at the
  borders.
- **AC2.2** `maxHealthOf` equals `initHostile`'s health for both tiers of both hostile
  species and the species' health for animals (a unit test in `src/guards/`).
- **AC2.3** `e2e/combatReadout.spec.ts` (`?test=1&lab=readout&health=on`), real input: the
  frame shows "Snarlstump 27 / 27" when the view rests on it at 13 blocks; looking at the
  sky keeps it for 4 s of simulation time, then hides it; a stone wall between hides the
  look (the dev tools or a placed block); with the controller and with touch the frame
  follows the look the same way.
- **AC2.4** A hit with the stone sword sets "21 / 27"; the kill shows "Defeated", hidden
  1 s later. A tier-2 Snarlstump (dev tools) reads "Strong Snarlstump 40 / 40". The bar is
  green, yellow and red at 27, 12 and 6.
- **AC2.5** Never in Creative, with `health=off`, in the inventory, chest or pause screen, or
  while dead.
- **AC2.6** Layout: the frame clears the tracker, the radar, the menu button, every touch
  control and a shown progress notice at 640 × 360 touch, 960 × 540 and 1280 × 720 mouse.
- **AC2.7** DOM writes: none over 60 steps with the frame on an unchanging creature; a hit
  writes the bar and the count once each.

### Floating numbers

- **AC3.1** `floatNumbers.test.ts`: lifetimes on simulation time, the pool's reuse of the
  oldest, no allocation per add.
- **AC3.2** In the spec of AC2.3: a hit makes one live label "-6" near the creature's
  projected head (within 40 px); a kill makes one of kind `kill`; labels are gone after
  0.8 s of simulation time; a label writes the DOM only at its start and its end.
- **AC3.3** Reference `readout-fight.png` (1280 × 720: frame, a rising number, the hearts
  with their number and a change label) and `readout-phone.png` (touch 640 × 360), looked
  at.

### Rooms

- **AC4.1** `pipeline.test.ts` or `hit.test.ts`: `CreatureHitResult.health` equals the sim's
  health after `applyHit` (hit and kill, both tiers).
- **AC4.2** `protocol.test.ts`: `result.hit` and rows of 7 and 10 fields round-trip; 8
  fields, a negative, fractional or too large health are refused.
- **AC4.3** `huntNet.test.ts`: a guest's accepted hit yields its `result.creature` with
  damage and health equal to the host's; a second guest learns the new health by a row.
- **AC4.4** `enemiesNet.test.ts`: after a give-up's heal both guests hold full health; a
  creature whose health never changes carries no health field in 600 ticks of sends; an
  entry row of a wounded creature carries its health.
- **AC4.5** Traffic (6.5): the four existing pins hold; the readout's bytes ≤ 3 % of the
  host's and ≤ 0.5 kB/s in the hunting and "camp pulled" scenarios; numbers in the report.
- **AC4.6** `e2e/mpHunting.spec.ts` (or `mpEnemies.spec.ts`), one room time: a guest hits a
  creature; its frame shows the host's health at once and a "-N" label; another guest
  looking at it reads the same value. `--repeat-each 3` locally on the step clock.

### Lab and the rest

- **AC5.1** `?lab=readout`: `registry.test.ts` (limits, camps on land, health 13),
  `e2e/lab.spec.ts` / `labOpen.spec.ts` open it; AC2.3 starts from it.
- **AC5.2** Every reference that shows the hearts is regenerated and looked at; the report
  lists them.
- **AC5.3** `npm run check` and `npm run build` pass; docs budget passes (section 10);
  `CI result` green on the pull request.
- **AC5.4** Hard rule 1: the frame, numbers and hearts are code and CSS; no third-party
  names or assets.

## 8. Test strategy

- **Pure logic in Node:** the frame's choice and timers, the numbers' pool, the strip
  borders, `maxHealthOf`, the hit result's health, the protocol fields. All on simulation
  time, so `step(n)` decides every timer in the browser too.
- **Browser specs** check what only the screen shows: real-input look and hits, the layout
  boxes at three sizes and two input modes, DOM write counts (`MutationObserver`, as
  `health.spec.ts` AC5.2), canvas pixels for the strips, references. New and changed specs
  pass `--repeat-each 3` locally before their commit.
- **Rooms** in `src/net/*Net.test.ts` on the memory transport (traffic, give-up, ordering);
  one room spec on the step clock (`e2e/CLAUDE.md`, "One room time").
- **Local rule** after each step: `npm run check`, `npm run build`, the specs the step
  touches with `MC_CONTAINER_GPU_STALL=1`.

## 9. Implementation steps

1. **Hearts:** `heartFill.ts` and its test, strips in `HealthBar`, the number, the change
   label, `healthChange()`; `healthHud.spec.ts` and `health.spec.ts` updated; references
   (AC1.1–AC1.5).
2. **Pure readout:** `targetFrame.ts`, `floatNumbers.ts`, `maxHealthOf`,
   `CreatureHitResult.health`; unit tests (AC2.1, AC2.2, AC3.1, AC4.1).
3. **The screen alone:** the look pick, `TargetFrame.ts`, `FloatNumbers.ts`, `Game` wiring,
   test API (AC2.5, AC2.7).
4. **Lab scenario and spec:** `readout`, `e2e/combatReadout.spec.ts`, references
   (AC2.3, AC2.4, AC2.6, AC3.2, AC3.3, AC5.1).
5. **Rooms:** `result.hit`, health on rows, the buffer, the guest's frame and numbers;
   unit tests, traffic, the room spec (AC4.2–AC4.6).
6. **References, docs, report, pull request** (AC5.2–AC5.4).

## 10. Documentation

- New `docs/combat-readout.md`: the frame (choice, timers, place, writes), the numbers, the
  heart strips and labels, the room fields, the test API. The details live here, not in the
  nested files.
- `src/combat/CLAUDE.md`: one short paragraph "Combat readout (Polish 3)" with the files and
  a pointer to `docs/combat-readout.md`.
- `src/health/CLAUDE.md` (at its limit): the hearts' sentence ("filled clockwise from the
  top") rewritten to the strips plus a pointer, no net growth; if it does not fit, the "URL
  switch and test API" paragraph moves to `docs/testing.md` first.
- `src/ui/CLAUDE.md`: the existing Balance 1 pointer line names the frame and numbers too
  (≤ 100 bytes more).
- `src/net/CLAUDE.md`: one sentence (health on rows, `result.hit`); the row format in
  `docs/architecture.md`, "Network overlay and traffic".
- `docs/testing.md`: `targetFrame()`, `floatNumbers()`, `healthChange()`.
- Root `CLAUDE.md`: the status row "Polish 3"; in "Where the rules are" the
  `src/combat/CLAUDE.md` line adds "target frame, numbers". Nothing else grows.

## 11. Feel values chosen as constants (`src/game/config.ts`)

`TARGET_FRAME_RANGE` 16, `TARGET_FRAME_HIDE_MS` 4 000, `TARGET_FRAME_DEFEATED_MS` 1 000,
`TARGET_TONE_MID` 0.5, `TARGET_TONE_LOW` 0.25, `FLOAT_NUMBER_MS` 800, `FLOAT_NUMBERS_MAX` 6,
`HEALTH_CHANGE_MS` 1 000; `CREATURE_HEALTH_LIMIT` 1 000 (a decoding bound, not a feel
value). The report names the final values. No device test (testing principle): the owner
judges the readout in `?lab=readout` and `?lab=arena`.

## 12. Risks and fallbacks

- **The look pick's cost** (a block ray and a creature pick of 16 every step). Both are
  allocation-free; the input brake and `figure.motion` stay within their limits. Fallback:
  the look pick every third step (20 Hz, the creature tick), the frame unchanged.
- **Small screens:** the frame, the notice and the radar at 640 × 360. Fallback: the
  one-line frame (160 px) from 480 px height down, already specified; never over a control.
- **Order of `result` and rows on a guest:** both leave the host in send order on the same
  data channel; AC4.3 checks the order. Fallback: a row never lowers a value the own result
  set within `CREATURE_INTERP_DELAY_MS`.
- **Traffic:** if the readout's bytes pass 3 %, rows carry health only for creatures within
  `CREATURE_GUEST_RADIUS` / 2 of the guest (the frame's range is 16), measured again.
- **Doc budget:** `src/health/CLAUDE.md` has 68 bytes free; the moves of section 10 make
  room.
- **Reference churn:** every reference with hearts changes (strips and number); the step
  that changes them regenerates them and the report lists them.

## 13. For the owner and for the Pi side

- The owner: open `?lab=readout`, look at the Snarlstump, hit it, eat, take a slam; then
  `?lab=arena` against a Cragkeeper. A feel change is a new constant in a follow-up.
- The Pi side: the room protocol gains optional fields (`result.hit`, health on creature
  rows); host and guests run the same build, as always (`reject 'build'`). No build
  variable, package, chunk or signaling change: the usual preview check only.
