# Kit 1b report – story kit: zones and templates

Plan: `docs/kit-1-plan.md` (part Kit 1b: sections 6.9–6.13, 6.15, 6.16, AC2.1–AC2.12,
steps 1–10). Branch `claude/zen-cannon-52dhwq` (the session's branch), started from `main`
after Kit 1a (pull request #76). Ran beside Test 1c under the plan's rules: no file of
`src/net/`, `e2e/mp*.spec.ts`, `e2e/multiplayer.ts`, `src/game/roomClock.ts`,
`src/testing/netRig.ts`, `scripts/ci/`, `.github/workflows/`, the quarantine list or the
nightly was changed.

## Nightly state found at the start

Issue "Nightly status", 2026-12-12: gate green (#598), perf green (2 flagged: `camps.cold`,
`sim.asleep`, outside this part's code). Quarantine × repeat red with 1 failure
(gamepadMenus back guard AC3.7, already quarantined). The seven quarantine candidates are
left to the Test 1c sessions (plan, decision 14), as in Kit 1a. Latest `perf-run` issue:
#37 (all green).

## What was built

1. **Wardstones** (blocks and items 23–25, tiles 27–29): Wardstone, Wardstone bricks,
   Glowing wardstone (light `WARDSTONE_LIGHT` 10). Solid cubes, unbreakable in both modes,
   yet placeable items (`BlockDef.item`), so stories and Creative can build with them.
   Painted by code (a grey stone with groove bands and diamonds; the glowing one with a
   pale cyan band).
2. **Protection:** `Area.protect` (a condition); `break`, `startBreak` and `place` answer
   `protected` in a protected cell, also a break whose carried `needsSupport` block above
   is protected. `LocalSession.protectedAt` is the one door (`pipeline.test.ts`). HUD:
   "Protected area" on the notice line once per entry, "This place is protected" on a
   refused edit.
3. **Templates** (`src/story/templates/`): text layers, palette (`keep`, `air`), 8
   orientations, markers, `foundation`, `clearAbove`, `capture` and `compare`.
4. **Generator 5 stamping:** `layout.ts` resolves placements, markers, marker-based area
   boxes (with `margin`, `top`) and a marker start; `TerrainV5` stamps per chunk; the radar
   drops places inside placements and ores where the overlay writes.
5. **The margin rule:** `STORY_MARGIN` 5, proven with the player physics (`margin.test.ts`);
   `checkStory` refuses a closed marker without it.
6. **Story camps:** `camps: [{ id, species, count, at, tier?, while? }]`, ids from 2⁴⁵,
   placed and dropped by `CreatureSim.setStoryCamps` on load and after flag changes.
7. **Map layers** `zones` ("Protected areas", map only) and `marks` ("Story marks", map
   and circle), revealed by `storyWorld`; reference `map-story-layers`.
8. **Dev tools "Zone outlines"** (`src/render/ZoneOutlines.ts`, one draw call), scenario
   anchors at story markers, scenarios `zones`, `templates`, `story-camps`.
9. **The bot** respects protection: no edit in a protected cell, walks out of a zone
   before digging, skips targets behind one, enters areas on foot first.
10. Test stories `kit-zones` (the yard with its gate, the meadow camp that leaves, two
    marks) and `kit-templates` (every template in all 8 orientations, the yard on a
    hillside); `TERRAIN_CHECKSUMS_KIT` pins both.

## Acceptance criteria

- **AC2.1** `src/actions/protection.test.ts` (both modes, support break, chest moves, a
  protection following its flag).
- **AC2.2** `src/story/margin.test.ts` (5 holds, 4 fails with 1 674 breaches, the test
  bites with margin 1); `checkStory` refuses margin 1, no `top`, an unprotected area.
- **AC2.3** `e2e/zones.spec.ts` (lab `zones`).
- **AC2.4** `blocks.test.ts`, `items.test.ts`, `lightRules.test.ts`; references
  `wardstones-day` and `wardstones-night` (looked at: the bricks, the plain floor rim and
  two glowing corners by day; at night the walls dark except the warm glow around the
  corners).
- **AC2.5** `src/story/templates/templates.test.ts`.
- **AC2.6** `src/story/storyGen.slow.test.ts` (chunk borders in any order, hillside
  foundation and clearing, light 0, checksums) and `storyGen.perf.test.ts`.
- **AC2.7** `storyGen.slow.test.ts` (radar agreement on `kit-templates`, no place inside a
  placement).
- **AC2.8** `src/story/camps.test.ts`; `e2e/zones.spec.ts` (lab `story-camps`, and a stored
  world reloaded with the flag set).
- **AC2.9** `src/story/mapItems.test.ts`; `e2e/storyMap.spec.ts` (reference
  `map-story-layers`, looked at: the red protected rectangle around the yard, the violet
  banner at the gate).
- **AC2.10** `e2e/zones.spec.ts` (reference `zone-outlines`, looked at: the inner area in
  white, the protected zone in red).
- **AC2.11** `e2e/lab.spec.ts` opens every scenario; `e2e/zones.spec.ts`.
- **AC2.12** `src/bot/story.slow.test.ts` (`kit-zones` completes, the yard equals its
  template afterwards, light 0).

## Feel values chosen (constants in `src/game/config.ts`)

- `STORY_MARGIN` 5 (proven, not felt: the smallest margin the physics test accepts).
- `WARDSTONE_LIGHT` 10 (a lantern-like glow, dimmer than a torch's 14).
- Template limits `TEMPLATE_MAX_X/Y/Z` 64 / 48 / 64, palette 32, markers 32;
  `STORY_PLACEMENTS_MAX` 64, `STORY_CAMPS_MAX` 16, `STORY_MARKS_MAX` 32.

## Decisions and deviations

1. **Wardstones as unbreakable items:** a new flag `BlockDef.item` makes a block placeable
   though not breakable (`isPlaceable` = targetable and (breakable or item)). The palette
   and the Give buttons list them; nothing yields them.
2. **Check order:** `protected` comes after `reach` and the cell checks and before
   `unbreakable`, so a wardstone in a protected yard says "This place is protected".
3. **`protected` is not in the net protocol's refusal list:** `src/net/` is closed to this
   part and story worlds have no rooms. A room session never sees the reason.
4. **HUD:** "Protected area" uses the notice line (as pickups do), the refusal the message
   line; neither needed a new element.
5. **Markers and areas:** an area box may be `{ marker, margin?, top? }`; the start may be
   a marker name (its lowest cell). Layout problems go to `errors`, never a throw, so a
   broken story still loads and `checkStory` names the problem.
6. **The margin covers the closed marker from its bottom to the world top**, not the ground
   below it: the yard's foundation can be dug under, but no protected cell can be reached
   from below (the floor is protected). The margin rule as planned (6.10) is horizontal.
7. **`STORY_MARGIN` is 5, not the planned 4:** the physics test found 1 674 landings on a
   wall top at margin 4 (sprint jumps from a platform at the edge); 5 gives none.
8. **Templates cannot place water** (a placed source would flow out of the box and break
   the round trip); `foundation` fills through air, water and leaves to the first solid
   block.
9. **`TerrainV5` takes an optional story** (tests stamp test stories not in `STORIES`).
10. **Story camps are looked at on load and on flag changes only;** `checkStory` refuses
    `time` and `inArea` in a camp's `while`, since they would not be watched.
11. **Story camp removal:** the sim drops a removed camp's creatures and respawn timers at
    once and its entry at the next camp lookup (a creature tick), so a returning camp is
    full.
12. **Mark symbols:** `symbol` has one value, `'flag'` (drawn as a violet swallow-tailed
    banner so that it differs in shape from the spawn's triangular flag, not only in
    colour). The field stays for later symbols.
13. **The `zones` layer's legend** reads "Protected areas · N boxes" (no distance, it is
    an overlay).
14. **The gate mark at zoom 192** gives way to the spawn's flag under the overlap rule when
    the two are within a few pixels; the spec counts scan entries there.
15. **Zone outlines** are drawn through blocks (`depthTest` off), so a box underground
    shows too.
16. **Dev panel specs:** the controller and touch walks skip the hidden Story section's
    switch outside story worlds; the counts now include the three wardstone Give buttons
    and the two new layer buttons (91).
17. **Scenario `zones` stands within the margin** (3 west of the gate), so the "Protected
    area" line shows at once; `templates` stands west of the hillside yard facing the
    gallery.
18. **The bot** walks out of protection with `walkTo` (no breaks, drops up to
    `FALL_FREE_BLOCKS`) and judges a target by `goTo`'s straight way (the longer axis
    first), a conservative test; it never needs a refusal to learn about protection.

## Measured

- Generator 5 chunk with templates: 0.308 ms against 0.292 ms for the base (1.06 ×, limit
  1.2; an earlier run 1.04 ×), Node in this container.
- `runStoryBot('kit-zones')`: completes in 26.4 s bot time with 29 actions; `kit-flags`
  unchanged (251.4 s, 34 actions); light errors 0.
- Software WebGL numbers are no evidence; no frame-time claim is made.

## Browser specs run in this container

With `MC_CONTAINER_GPU_STALL=1` after `npm run build`: `zones.spec.ts` and
`storyMap.spec.ts` (new, both `--repeat-each 3`), `story.spec.ts`, `lab.spec.ts`,
`labTouch.spec.ts`, `devPanel.spec.ts`, `mapLayers.spec.ts`, `mapLayers1b.spec.ts`,
`radarMap.spec.ts`, `inventoryScreen.spec.ts`, `torch.spec.ts`, `touchLayout.spec.ts`,
`crafting.spec.ts`, `gamepadInventory.spec.ts`, `worldMenu.spec.ts`: all passed. The
reference `palette.png` was regenerated (the three wardstones) and looked at.

## Known issues

- Story camps follow flags, not time: a camp meant for the night needs a trigger that
  sets a flag.
- The bot's way test is conservative: a target that a detour could reach is skipped if
  the straight way crosses protection.
- The night reference has little contrast; the rule-based check is the light value (9 next
  to a glowing corner).

## Hard rule 1

No binary assets were added; wardstone textures are painted by code. New references are
screenshots of the game itself. Names (wardstone, Tufthop, Bramblebuck) are this game's
own; a search of the diff for protected names found none.

## Suggestions for Kit 1c

- Signs can reuse markers (`{ marker }`) for their cells and the protection of their
  yard.
- The combined story `kit-all` can take `kit-zones`' yard with a closed gate area whose
  protection a sign's flag lifts.
- A `--story <id>` switch in `scripts/progressRun.ts` once stories have real content.

## For the Pi side

Nothing: no protocol, save format, build variable or server change.
