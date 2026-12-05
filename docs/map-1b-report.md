# Map 1b report: ring borders, camps, players and task targets

Plan: `docs/map-1-plan.md` (part 1b: sections 6.11–6.15, AC8.1–AC12.3, decision 10).
Rules now: `src/radar/layers/CLAUDE.md`, `src/radar/CLAUDE.md`, `docs/architecture.md`
("Radar on screen"), `docs/testing.md` ("Map 1b").

## What was built

- **Ring display** (owner decision 10, 2026-12-05, added to the plan's section 4 with
  AC8.3 as the first step): the scale circles stay as in 1a; ring borders are dashed
  circles around the spawn (2.5 px over a dark under-stroke, amber for the safe zone's
  edge, red beyond), labelled "Ring 1", "Ring 2" on the map in the line's colour on a dark
  backing, in the top half, never on the centre line, moved along the circle clear of the
  scale labels and the "N" (`placeBorderLabel`). Legend row "Ring borders" (key
  `borders`, a toggle); the circle draws them through its scale, unlabelled. The
  circle's warning edge points to the next border within 16 blocks; the dev tools' ring
  override moves both (`borders.ts`).
- **Spawn**: a white flag on the map (map only), a rim arrow beyond the zoom.
- **Animal camps**: one layer per non-hostile species ("Tufthop camp", "Bramblebuck
  camp"), revealed from chapter 6, the circle narrowed by a tracked `hunt` task to its
  species; listed from the planner's natural camps (`scanRadar`, source `camps`).
- **Danger zones**: hostile camps get a translucent red zone of their tier's aggro radius
  plus `SNARL_LEASH` on the map and the circle (`zones.ts`).
- **Other players** in a room: arrows in their look's top colour turned by their yaw,
  the name's first letter beside them on the map, rim arrows in that colour (`players`,
  revealed `inRoom`).
- **Task targets**: tasks 27 and 30 carry `mapTarget`; `taskTarget` finds the nearest
  Snarlstump camp in ring ≤ 1 or the nearest guard camp's shaft within 512; the `target`
  layer is forced while one is found: an amber flag in a ring with a pulsing second ring,
  beyond the zoom a rim arrow with its distance ("106").
- **Self**: the player's arrow is the forced layer `self` (no legend row).
- **Lab, dev tools, bench**: the `map` anchor keeps (12, −147) and now also has both
  animal species within 192 (`scripts/mapAnchor.ts`, the registry test); the dev tools
  get a button per new layer and focus buttons for the animal camps; the bench's
  `radarWide` reveals every layer, so it covers the 1b layers unchanged.
- **Tests**: unit tests `borders`, `zones`, `targets`, `scanCamps`, rules, states, check;
  `scanCost.solo.test.ts` with camps; `e2e/mapLayers1b.spec.ts` (AC8.1–AC8.3, AC9.1,
  AC9.2, AC11.2, reference `map-tab-rings`), `e2e/mpRadar.spec.ts` (AC10.1) and updated
  legend, F3 and dev panel counts in `radar`, `radarMap`, `radarPlaces`, `mapLayers`,
  `devPanel`.

## Decisions and deviations

- **B2b AC6.3 changed on purpose**: at 640 × 360 the legend has more rows than fit; its
  rows scroll inside the legend, the page does not (`e2e/radarPlaces.spec.ts` checks
  exactly that instead of "six rows, no scrolling").
- **Players are revealed by `inRoom`** (the plan: "always in a room"), so outside a room
  there is no Players row (AC10.1).
- **The target layer** is revealed and forced by a new rule kind `{ hasTarget: true }`,
  reading the context's `target` (filled by `Game` from a `TargetCache`), instead of a
  `tracked` rule: a tracked task 30 in a world without guard camps finds nothing and shows
  no row. The cache searches once per 16-block square from the square's centre, so the
  answer depends on the square, not on the way in.
- **The target's camp** lies under the target: the overlap rule leaves the camp's claw out
  there (the target has priority 0); its danger zone is still drawn.
- **The pulse** redraws every 8 steps while the target lies within a shown view's zoom:
  the one exception to "standing still draws nothing". As a rim arrow it stands still.
- **Dev tools "Focus"** has no "Target" button: the target is forced, not narrowed by a
  focus, so a focus on it would change nothing.
- **Zone radius** is worked out per camp from its ring around the spawn (`tierOf`), the
  same rule the planner uses, not read from the camp record (the scan keeps no tier).
- **Animal and camp legend rows** say "Tufthop camp · 77 blocks" without a height hint;
  camps sit on the surface, so "below / above" says nothing useful.
- **AC11.1** compares `taskTarget` from the spawn on the bot's 12 worlds with the dev
  tools' `nearestHostileCamp` (the planner's natural camps, the rule `src/bot/fight.ts`
  also follows) and `nearestGuardCamp`; the bot's own function is private and excludes
  camps it found empty.
- **Map 1b's specs** live in a new `e2e/mapLayers1b.spec.ts` (shard 2); its `redraw` and
  `mapLayers.spec.ts`'s step past a whole scan pause (24 steps): within the pause a draw
  showed the scan before the change, which made the 1a `map-tab-wide` reference show a
  stale camp arrow.
- **`map-legend-toggles` is taken in a test of its own**: since Map 1a's merge, CI failed
  AC7.1 on that capture on `main` and on this PR: it never finished within 30 s while the
  two captures before it in the same page did. Moving the spec to another shard did not
  help (it failed there too), so the spec stays in shard 1. The reference now comes from a
  fresh page: open the `map` lab, set zoom 192, switch the layers off, capture. Here every
  capture takes about 0.1 s, even with the CPU throttled 6 ×, so the cause in CI is not
  known.
- **Players' yaw** is rounded to 10° steps, so a turn redraws and a twitch does not.

## Feel values chosen as constants (`src/game/config.ts`)

`MAP_BORDER_WARN` 16, `MAP_BORDER_WARN_ARC_DEG` 60, `MAP_BORDER_LINE_PX` 2.5,
`MAP_BORDER_DASH_PX` [8, 5], `MAP_TARGET_RADIUS` 512, `MAP_TARGET_PULSE_STEPS` 8,
`MAP_TARGET_PULSE_PHASES` 8, `RADAR_CIRCLE_CAMPS` 2, `RADAR_MAP_CAMPS` 8; colours in the
catalogue (ring amber `0xf0b030`, red `0xe0402a`, target `0xffd27f`, zone fill
`rgba(224, 52, 36, 0.22)`). No device test was added (plan section 9).

## Measured performance

Node, this container (`scanCost.solo.test.ts`, best of rounds, seed 1337, generator 4):
Map 1a's scan without camps warm 0.22 ms, cold 3.88 ms; the widest zoom with every 1b
layer and a cold camp planner warm 0.24 ms, cold 5.30 ms (AC3.2's limits: warm ≤ 3 ×,
cold ≤ 60 ms; unchanged). Browser numbers come from software WebGL here and are no
evidence; the next `perf-run` gives the radar light with the 1b layers.

## Known issues

- The bench start page still says "Takes about 5 minutes" (1b did not touch the bench
  screen; a full run takes longer since Map 1a).
- Hint labels are still outside the overlap rule (as in 1a).
- On the circle a target's distance label can touch a neighbouring hint near the rim.

## For the Pi side

Nothing: no save format, protocol, build variable or package changed. Other players'
arrows use the poses rooms already send.

## Hard rule 1

Checked: flags, arrows, rings, zones, the animal symbols and the dashed borders are drawn
by code; no third-party names or assets were added.

## Suggestions

- Fold hint labels into the overlap rule.
- Update the bench start page's time.
- A later target kind (a story goal) is one `MapTargetKind` and one branch in
  `taskTarget`.
