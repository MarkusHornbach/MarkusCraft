# Architecture

Read on demand. The invariants every session needs are in the root `CLAUDE.md`; the rules
of one directory are in that directory's `CLAUDE.md`. This file holds the overview, the
rules that span several areas, and the file lists of the directories without a nested
file.

## Data flow

```
input (keys, mouse, fingers, controller) ──► Input ──► Game (fixed 60 Hz steps)
                                                          │ builds an action
                                                          ▼
                       Session (LocalSession │ HostSession.local │ ClientSession)
                                                          │ applyAction (pure)
                                                          ▼
                       onBlocks / onPlayer / onResult ──► World.setBlock ──► light update
                                                          │
                       ChunkManager (generate → light → mesh) ──► ChunkMeshes ──► Renderer
```

- `src/main.ts` reads URL parameters, checks WebGL2 and starts `Game`
  (`src/game/Game.ts`), which owns the loop: the fixed timestep with an accumulator,
  rendering that interpolates, the screens and the world loading.
- Input from every source ends in `Input` (`src/input/CLAUDE.md`); game logic never asks
  which source or mode it came from.
- Every change to blocks or items is an action through the session
  (`src/actions/CLAUDE.md`). In a room the host's `HostSession` applies the actions of all
  players and sends the results; a guest only applies what the host sends
  (`src/net/CLAUDE.md`).
- The world's chunks go through the stages generated → lit → meshed
  (`src/world/CLAUDE.md`); light is derived from the blocks and never saved. Meshes and
  the shader turn light into colour (`src/render/CLAUDE.md`).
- Saving: `Autosave` decides, `IdbStore` writes `WorldMeta` and edited chunks
  (`src/save/CLAUDE.md`).

## Rules that span several areas

- **`Game.ts`** touches every area. When changing it, read the nested file of each area the
  change reaches: screens and multiplayer shell (`src/game/CLAUDE.md`), input and focus
  (`src/input/CLAUDE.md`), the inventory and recipe list (`src/ui/CLAUDE.md`), the
  performance test's side-effect rules (`src/bench/CLAUDE.md`), the break flow in rooms
  (`src/net/CLAUDE.md`, "Gathering together").
- **Timed breaking** spans `src/actions/` (the rule and the action clock), `src/items/`
  (break times, tools, gating), `src/net/` (host clock, grace rule) and `src/ui/Hud.ts` /
  `src/render/BreakOverlay.ts` (progress and cracks).
- **The torch** spans `src/world/` (flags, support rule, light, aim box), `src/render/`
  (`emitTorch`, the painted icon) and `src/items/` (recipe 20).
- **The figure** spans `src/player/` (looks, motion), `src/render/` (geometry, atlas, draw
  calls), `src/net/` (protocol), `src/ui/` ("Your player") and `src/game/` (identity).
- **The back guard** lives in `src/game/backGuard.ts`; its rule is in
  `src/input/CLAUDE.md`, as it pairs with the pad's B.

## Multiplayer and the Pi

The owner's decisions, moved from the root `CLAUDE.md` (Setup 1 D1).

- Multiplayer is played from the builds the Pi serves (the main build and the PR
  previews). The Pi's main build is the home of shared worlds; worlds are stored per site,
  so GitHub Pages stays a single-player site and each PR preview starts with an empty
  world list (owner, 2026-11-17).
- Builds get the signaling and STUN addresses from the build variables `VITE_SIGNAL_URL` and
  `VITE_STUN_URLS`; docs say "the Pi's signaling host" (owner, 2026-11-17).
- Before planning or implementing a phase part that touches multiplayer, the Pi preview,
  Pi storage or build variables, read `sync/status.md` in the owner's private repository
  `MarkusHornbach/pi-infra` if it is reachable (read only, never write there). Never copy
  hostnames, domains, addresses or secrets from it into this repository (code, docs,
  tests, commit messages, pull requests). What the Pi side has to do goes into the part's
  report under the heading "For the Pi side", without addresses (owner, 2026-11-17).

## Pure files in the shell

Moved from the root `CLAUDE.md`, "Architecture invariants" (Setup 1 D1). The rule of the pure directories (no `three`,
no DOM, no `Math.random` / `Date.now`) also holds for these files outside them. A new one is
added here and to `coverage.include` in `vite.config.ts`, a texture file also to the rule in `eslint.config.js`.

The same rule covers `render/textures/tiles.ts`, `itemIcons.ts`, `cracks.ts`, `figureTexture.ts` and
`creatureTexture.ts`.

`input/TouchTracker.ts`, `input/padMapping.ts`, `input/focusMove.ts`, `input/keyLabels.ts`, `game/autosave.ts`,
`game/perfStats.ts`, `game/netConfig.ts`, `game/piStore.ts`, `game/storageConfig.ts`, `game/deviceId.ts`,
`game/piLock.ts`, `game/saveProblem.ts`, `game/journey.ts` and `game/buildCommit.ts` follow the same discipline (no DOM, unit-tested in
Node, in the coverage scope) although they live in the shell.

## CI jobs

`.github/workflows/ci.yml` (the gate), `nightly.yml`, `repeat.yml`, `deploy.yml`; the rules,
the selection and the time limits are in `docs/test-tiers.md`, the summary for sessions in the
root `CLAUDE.md`, section "CI".

**Triggers:** `pull_request` (`opened`, `synchronize`, `reopened`, `ready_for_review`), `push`
to `main` only, and `workflow_dispatch` with the input `files` (a change set to measure).
Runs on `main` are never cancelled; a newer push cancels the older run of a pull request, and
every dispatch is its own concurrency group. A pull request that changes only `.md` files skips
`build` and `e2e`; `CI result` is still green.

- `select` (always): `scripts/ci/select.mjs`: the changed files, the picked tests with the reason
  for each, the shard matrix, the deferred tests (job summary); uploads `gate-plan.json`.
- `checks` (after `select`): npm ci, actionlint (pinned, SHA-256 checked), lint, docs budget,
  type check, the ordinary unit pass and the slow and solo files related to the change.
- `build` (after `select`, unless Markdown only): `npm run build`, uploads `dist/`.
- `e2e` (after `build`): the matrix of `select`, one job per shard, each with its own
  signaling and storage server (Playwright's `webServer`); blob report each.
- `report` (after `e2e`): merges the blobs into HTML and JSON, timing summary, the verdict of
  `scripts/ci/gateReport.mjs`; artifacts `e2e-timings` (90 days) and, on a failure,
  `playwright-report` (14 days).
- `CI result` (always): the one required check: green only if every job that had to run
  passed and the others were skipped.

**Repeat** (`repeat.yml`, dispatch): listed tests × n; `scripts/ci/deferred.mjs` writes the dispatch
for the tests a gate run deferred (`docs/test-tiers.md`, "The deferred rule").

**Nightly** (`nightly.yml`, schedule 03:37 UTC and dispatch): `plan`, `build`, `suite` (every
browser test once), `coverage`, `brakes`, `perf`, `quarantine`, `repeat`, `references`, `status`
(writes the issue "Nightly status", `scripts/ci/nightly.mjs`); details in `docs/test-tiers.md`.

**Time budget:** a pull request run reaches `CI result` in about 10 minutes (at most 12 on a
slow runner): `select` and `checks` and `build` before the shards, a game shard of at most 6
test-minutes (two workers), a room shard of at most 3 (one worker), at most 8 `e2e` jobs.
**Rebalancing** is a refresh of `e2e/timings.json` (`node scripts/ci/timings.mjs --refresh
<merged.json>…`); the packing follows it. Time limits per job: `select` 5, `checks` 12, `build`
10, `e2e` 15 (Playwright stops after 10), `report` 10, `CI result` 5 minutes; nightly suite and
repeat shards 60 (Playwright stops after 55), `coverage` 120, `brakes` 40, `perf` 30.

## Waiting for CI in a cloud session

An implementation session runs without the owner: it never ends a turn while it waits on
CI without a live background poller that will wake it (owner, 2026-12-11).

**In a project thread** (`message_coordinator` is there) a poller does not work: the sandbox pauses
when the turn ends. There `subscribe_pr_activity` wakes the thread for its pull request,
`send_later` for a dispatched run, and an hourly scheduled task is the net below both
(`.claude/skills/implement-plan/project-chain.md`, 3.2 and 3.4). The rules on pollers below are for
sessions outside a project; "A notification is no result", "Carry on" and "Fix pushes" hold for both.

- **Start the poller before ending the turn** and check that it runs (`pgrep -af`). Use
  `run_in_background` with a loop over `gh api` that exits when no run is pending, then
  prints the count. A foreground loop dies at the 10-minute tool limit.
- **At most 55 minutes per poller** (`timeout` 3 300 000 ms, 150 × 20 s). The prompt
  cache lasts an hour; when a poller ends with runs still pending, read the result and
  start the next one.
- **Never kill what you will need** (`pkill -f` on a pattern can hit the poller). Stop a
  poller only by its own pid, and start its replacement first.
- **A notification is no result.** Read the runs after it (conclusion, the `report` job's
  summary); exit 144 means a killed poller.
- **Carry on without being asked** until the pull request is merged or closed: fix, push,
  then wait with a new poller.

**Fix pushes** (Test 2):

- **Wait for the whole run.** Do not push a fix while any job of the run is still going: an
  early push cancels unfinished shards that may hold further failures.
- **Collect every failure first:** the failing tests from `report`'s summary, and the deferred
  list of `select`.
- **Fix them all, verify locally** (`npm run affected` plus the named specs), **push once.**
- **No second try:** nobody re-runs a failed job to get green. The one exception is an
  infrastructure failure before any test ran (a browser download), re-run once and recorded
  in the report.

## Making a rule file smaller

For the root and the nested `CLAUDE.md` files (Setup 1; root "Docs hygiene").

- **Move, do not rewrite:** word for word into the area's file in `docs/`, or a new `docs/<area>-details.md`.
- **What stays:** what a session must know before it changes a line: invariants, "never", "always", ids and
  formats, where a constant lives, the list of files. **What goes:** how something works inside, measurements,
  history, details of screens, the bot and the lab.
- **A pointer for each move:** "Before changing <what>: `docs/<file>`, <heading>"; a rule that goes keeps a half
  sentence in place. What is said twice stays in one place, and the other points there.
- **Proof:** `node scripts/docsMoved.mjs origin/main <files>`; every line it prints is in the report with its reason.

## Files of directories without a nested `CLAUDE.md`

- `src/main.ts`: entry point: reads URL params, checks WebGL2, starts the game.
- `src/util/`: `rng.ts`, `noise.ts`, `math.ts` (pure).
- `src/testing/` (helpers for tests only): `timing.ts`, `terrainChecksum.ts`,
  `sampleWorld.ts`, `lightChecksum.ts`, `lightScenes.ts` (tables with emitters, artificial
  volumes), `lightEdits.ts` (a lit test world, random edits), `netRig.ts` (a host and
  guests over the memory transport with a fake clock), `terrainMeasure.ts` (plains, water,
  trees, open land, ores per terrain; Phase 7 part A), `startingTables.ts` (the progress
  tables with the plan's starting values, so engine tests do not follow the tuning).
- `scripts/` (dev tools): `signalServer.mjs` (local PeerJS server, `npm run signal`),
  `figurePreview.ts` (sheet of all looks, front and back), `shot.mjs`, `atlasPreview.ts`,
  `iconPreview.ts` (sheet of all item icons), `terrainStats.ts` (terrain statistics per
  generator preset and generation time), `progressRun.ts` (the goal bot over 12 worlds:
  `src/bot/CLAUDE.md`), `perf.ts` (generation, light, meshing, edits), `compareShots.mjs` (old
  reference next to new), `benchRun.mjs` (plays the performance test headlessly),
  `perfRuns.ts` (comparison table from saved `perf-run` issues), `editCost.ts` (where an
  edit's time goes on the `edit` route; run it bundled), `docsCoverage.mjs` (names of an
  old `CLAUDE.md` missing from today's rule files), `docsMoved.mjs` (sentences and table rows of old rule files that stand nowhere any more, Setup 1), `mapAnchor.ts` (the lab anchor
  `mapView`: `src/radar/layers/CLAUDE.md`), `campStats.ts` (camp distances per world), `darkRun.ts` (what a run through the dark costs, Trial 1d), `trialRun.ts` (five test players play the trial, Trial 1g), `homeRun.ts` (what midnight at home costs, Story 3 H4), `duskRun.ts` (the first evening there, H11), `storyRun.ts` (test players play Story 3's first half, H12; `--from morning`: on to an ending, B7), `hallRun.ts` (what the rows of a dark hall cost, A6; `--real gallery,hall`: as built), `trialViews.mjs` (pictures of every place of the Works) and `playerEyes.mjs` (an agent plays by picture, Trial 1h),
  `designTables.ts` (the number tables of `docs/design/catalogue.md`; logic and test in `scripts/ci/`).
- `scripts/ci/` (the CI jobs' logic, no dependencies): `select.mjs` (the gate's selection, shards,
  `args <n>` for a shard job), `specList.mjs` (every browser test from `playwright --list`),
  `gate.mjs` (the lists of `tests/gate.json` and their budgets), `unitSelect.mjs` (related slow and
  solo unit files), `affected.mjs` (`npm run affected`), `replay.mjs` and `prHistory.mjs` (the
  evidence of Test 2a), `gateReport.mjs` (the `report` job's verdict), `ciResult.mjs` (the verdict
  of `CI result`), `timings.mjs` (blob reports' JSON → timing summary; `--refresh`:
  `e2e/timings.json`), `docsBudget.mjs` (sizes of the `CLAUDE.md` files and the device test list,
  the link check), `quarantine.mjs` (the quarantine list and its filters), `references.mjs`,
  `nightly.mjs`, `perf.mjs` (`docs/test-tiers.md`); unit tests `*.test.ts` next to them.
  Before changing them or `ci.yml` read the "Decisions and deviations" of `docs/ci-1-report.md`
  and `docs/test-2a-report.md`.
- `.github/workflows/`: `ci.yml`, `nightly.yml`, `repeat.yml`, `deploy.yml`; `.github/actions/e2e-setup`
  (Node, dependencies, cached Chromium, `dist` for a browser job).
- `docs/`: phase plans and reports, `ci-1-plan.md` and `ci-1-report.md` (CI round 1),
  `docs-1-plan.md` and `docs-1-report.md` (Docs round 1), `device-tests.md` (the open
  tests on real devices, filled out by the owner) and `device-tests-done.md`,
  `architecture.md` (this file), `testing.md` (the test API).

## Network overlay and traffic

Moved from `src/net/CLAUDE.md` (Phase 6 part E, "Measure and harden").

The F3 overlay has five network rows, shown only in a room (`netRows`,
`Multiplayer.debugInfo`): role, status, code and players; the round trip (a guest's own; on
the host what each guest reports in `ping.rtt`); the link of each connection from
`getStats()` every 2 s (`linkKind`: "direct", "via STUN", "relay"); the signaling state;
messages and bytes per second in and out over the last 2 s, counted by a `TrafficMeter`
around the room's network (`countedNetwork`). `traffic.ts` and the stats code are in the
lazy session chunk. Relayed poses are cut to millimetres and 1e-4 rad (`compactPose`) and
leave out flags that are false: with four moving players the host sends about 13 kB/s
(AC14.6, limit 20). The scenario `players`: `src/bench/CLAUDE.md`.

**Creature rows** (Phase 9 part D2, `hostCreatures.ts`, `creatureBuffer.ts`): per guest the
host gives each creature in its interest set a short number (the smallest free, below
`CREATURE_NUMBERS` 64). Entering the set it is sent once as an entry row `[n, id, species,
tier, x, y, z, yaw, state]`; positions in steps of 1/20 block (`CREATURE_POS_UNIT`, 5 cm),
yaw in 1/256 turn; `gone` lists numbers (left out when empty), freed only with that message
and reused in a later one. A welcome (a join, a reconnect) numbers afresh. **Delta rows**
(Phase 9 part E2): later rows are `[n, dx, dy, dz, yaw, state]` against the last position
sent to that guest (each within ± `CREATURE_DELTA_MAX` 1024), without `state` (5 fields) or
`yaw` and `state` (4) when they did not change; an **absolute row** `[n + 64, x, y, z,
yaw, state]` goes at least every `CREATURE_ABSOLUTE_MS` (2 s) per creature, still ones too,
and for a larger step. The decoder refuses wrong lengths, numbers ≥ 64 (≥ 128 for an
absolute row), deltas beyond the limit and a number twice; the guest refuses a message
whose entry row names a number in use or whose other row names one not in use (after its
`gone`), keeps an unknown species' number, and after a refusal skips the deltas of the
numbers it named until their next absolute row. Measured (Node, 30 s,
`src/net/creaturesNet.test.ts`, `enemiesNet.test.ts`, `guardsNet.test.ts`), creatures and
all from the host: four moving players and 32 animals 3.51 and 15.50 kB/s (9A2 full rows
7.6 / 19.6, 9D2 compact rows 4.52 / 16.51; limits 4.5 and 17); plus 16 Snarlstumps fighting
(16 animals) 5.69 and 16.71 (9D2 7.55 / 18.58; limits 6.0 and 20); 16 animals, 12
Snarlstumps and 4 Cragkeepers fighting 5.78 and 16.99 (limits 8 and 20).

**Health on rows** (Polish 3, `docs/combat-readout.md`): a creature's health travels only
when it changed since the last row to that guest (a hit by anyone, a give-up's heal): a
short row gains it as a 7th field (a delta row padded to `[n, dx, dy, dz, yaw, state,
health]`, an absolute row `[n + 64, x, y, z, yaw, state, health]`), an entry row of a
wounded creature as a 10th; 8 fields stay wrong, the health is an integer 0 to
`CREATURE_HEALTH_LIMIT` (1 000). A guest's own accepted `hit` answers with `result.hit`
`[creature, damage, health]`. Unknown health on a guest means full. Measured (Node, 30 s):
the readout's bytes 0.197 kB/s (2.56 % of the host's 7.70) with four players hunting, 0.002
kB/s with a pulled camp (limits 3 % and 0.5 kB/s); the creature pins above unchanged
(3.51 / 15.50; 6.62 / 17.74 since Balance 1b; 6.48 / 17.62 with guards).

## Shared progress in rooms

Phase 8 part A2 (moved from `src/net/CLAUDE.md` in Test 1c1).

In an Adventure room the task book belongs to the host: `HostSession` holds it (from
`HostOptions.progress` when the room opens), runs `eventsOf` and `stepProgress` for every
accepted action of every player and for every pose (a guest's from `pose`, its own from
`HostLocalSession.notePose`), with everyone in the room `present`. Progress ids are
`local` for the screen's own player and the member id for guests, so `noticeTexts` works
unchanged; finished tasks carry `by`, the actor's name. XP, finds and crafts live in the
records and so in the guest entries. `welcome` carries `progress`; the host message
`progress { progress, done: [{ task, by }] }` goes to every guest when the book changes,
before the changed records (at most one per action; a pose that completes nothing sends
nothing). `ClientSession` reports it through `onProgress` (`outcomesOfBook`) and derives
its own level-ups and first finds from its records (`outcomesOfRecord`). Each player's
`craft` is locked by its own level. With four players placing twice a second, every place
changing the book, the host sends about 16.5 kB/s (AC8.6, limit 20). Polish 2: records
carry `track`; a guest's `track` is an action like any other (it counts towards `rate`),
kept in its guest entry.

## Chests in rooms (Phase 8 part B3a, moved from `src/net/CLAUDE.md`)

Snapshot parts carry `states` (`[cx, cz, index, kind, slots]`, as in a chunk record) after
the edits, a state never split (`splitSnapshot`, `joinStates`); `worldHash(edits, states)`
covers them. The host sets an action's states after its blocks and sends every guest
`chest { x, y, z, slots }` (only changed slots, count 0 empties) or `{ …, gone: true }`,
after `blocks`, before `record`s; the guest patches its stored state (or an empty chest),
`onStates`. Both diff against `World.stateFor` (stored, else derived): an untouched loot
chest of generator 4 is the derived loot on both sides (Phase 8 part B3b). `FarReader.getState` reads chests the host has not loaded. **Viewers:** the
host keeps every player's open chest (`openChest` / `closeChest`, counted for `rate`) and
sends `viewers { x, y, z, ids }` to each of its viewers when the set changes (open, close,
leave); a broken chest's viewers get `ids: []` (`onViewers`). `result.notices` takes up to 32. Four moving players, each guest moving twice a second in one chest: 14.4 kB/s from the
host (AC3.5, limit 20).

## The tracked task (Polish 2, moved from `src/actions/CLAUDE.md`)

`PlayerRecord.track`: `0` automatic (`TRACK_AUTO`, the default), `-1` hidden
(`TRACK_HIDDEN`) or a chosen task id. `track { task }` sets it: `task` is an open task of
the open chapter or `-1`; refusals `mode` (Creative), then `invalid` (an unknown id, a done
task, another chapter's task, `0`). It changes only `track`, not `breaking`; the screen
decides what a press means. What the tracker shows is derived (`trackedTask`).

## Radar on screen

Moved from `src/radar/CLAUDE.md` (Phase 8 parts B1, B2b, B3b); zoom, symbols and legend
from Map 1a (what is shown: `src/radar/layers/CLAUDE.md`).

The circle (`RadarCircle`, in the HUD, so it hides with it): heading-up, a cube-root
distance scale whose rim is the circle's zoom (`settings.circleZoom`: 32 / 48 / 96 blocks,
default 48; `KeyZ`, the D-pad up, the settings row "Radar circle zoom"), an "N" tick on the
rim that turns with the view; coal a dark dot with a light rim, iron a tan diamond, a shaft
a light brown hollow square, a cave a grey downward triangle, a chest a filled amber square
with a dark band (a red frame when guarded), a camp a dark disc with a red claw; hint
labels upright, nearest first, one that would cover another is left out; `beyond` arrows on
the rim. Symbol radius `MAP_SYMBOL_PX` (4 / 5 / 6 px by "Map symbol size", default Medium)
and label size `MAP_LABEL_PX` do not change with the circle's size; overlapping symbols
follow the overlap rule. Size: the setting "Radar circle size" (`settings.radarSize`, 0–2,
default 1 Medium): PC 112 / 168 / 224 px, top-right 12 px; touch 88 / 128 / 168 px below
the bag button, never larger than the room down to 4 px above the highest right-hand
button (`Game.touchCircleRoom`; never below Small). On touch a tap on it opens the Map tab.
The bench keeps Small. Shown in Adventure while playing, unlocked, with the setting "Radar
circle" on, or in the bench scenarios `radar` and `radarWide`.

The Map tab (`MapTab`): north-up ("N" above the centre), linear, at the map's zoom
(`settings.mapZoom`: 48 / 96 / 192, default 48; "−" / "+" above the legend, the wheel over
the map, the D-pad down / up), rings at thirds of it labelled with their distance, a
background of the loaded chunks' top blocks (leaves included, shaded by height, cached per
chunk while the tab is open, redone on `onBlocks` or a reloaded chunk) over a dark hatch
where no chunk is loaded, the player arrow, up to 8 veins and 6 places per layer and one
legend row per shown layer ("Shaft · 24 blocks · far", "Cave · none within 192"). A row is
a toggle button (`aria-pressed`; off: dimmed, its symbol struck through, nothing drawn;
stored in `settings.mapLayers`); a forced layer's row is disabled and says "· always
shown". On the Map tab the panel fills the screen (12 px margin); the canvas is the largest
square leaving the legend 200 px; symbols and labels grow with the square, at most
`MAP_SYMBOL_GROWTH` (1.3 ×). On screens up to 480 px high the header (tabs in two rows,
Close) moves beside the map above the zoom row and the legend (which scrolls), so the
square is as high as the screen (640 × 360: 348 px); a world's pause menu there leaves
"Radar circle zoom" and "Map symbol size" to the settings page. F3 row "Radar": "zoom 48 /
96 · 6 layers · 3 hidden · scan 0.4 ms · draw 0.2 ms".

**Map 1b** (decision 10 of `docs/map-1-plan.md`): the scale circles stay thin grey, labelled
on the centre line. Ring borders are circles around the spawn, dashed (`MAP_BORDER_DASH_PX`)
and `MAP_BORDER_LINE_PX` (2.5) wide over a dark under-stroke, amber for the safe zone's
edge and red beyond; on the map each is labelled "Ring 1", "Ring 2" on a dark backing in
the top half, moved along its circle off the centre line, the scale labels and the "N"
(`placeBorderLabel`); the circle draws them through its cube-root scale, unlabelled. The
circle's warning edge: an arc on the rim toward the next border outward, within
`MAP_BORDER_WARN` (16), stronger as it nears. Hostile camps get a translucent red zone of
the danger radius under the symbols (`ZONE_FILL`, `zones.ts`); animal camps are a cream
disc with ears (Tufthop), a tan one with an antler (Bramblebuck), else a paw; the spawn a
white flag (map only); other players an arrow in their look's top colour turned by their
yaw, their name's first letter beside it on the map, rim arrows in that colour; the task
target a flag in the tracker's amber in a ring with a pulsing second ring, its rim arrow
with the distance ("106"). The pulse redraws every `MAP_TARGET_PULSE_STEPS` (8) while the
target lies within a shown view's zoom, the one exception to "standing still draws
nothing".

## Status of the latest parts

Moved from the root `CLAUDE.md` (Setup 1 D1). A finished part adds its row here; the older rows: "Status of
earlier parts" below. Before changing an area read the "Decisions and deviations" of the reports whose
row names it.

| Part                 | Plan                                                          | Report                                                                                                                                                                   | Before changing                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Story 3, first half  | `docs/story-3-half-1-plan.md`                                 | `docs/story-3-h1-report.md` to `-h13-`                                                                                                                                   | H1: rooms, keepsakes; H2: dark; H3: home, sleep; H4: midnight; H5: levers, map; H6: notices; H7: shore; H8: oak; H9: house; H10: levers, stones; H11: night; H12: bots; H13: opened (`docs/story-3-details.md`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Story 3, second half | `docs/story-3-half-2-plan.md`, `docs/story-3-half-2b-plan.md` | `docs/story-3-a1-report.md` to `-a6-`, `docs/story-3-b0-report.md`, `-b1-`, `-b2-`, `-b3-`, `-b4-`, `-b4b-`, `-b5a-`, `-b5b-`, `-b6a-`, `-b6b-`, `-b7-`, `-b8-`, `-b10-` | A1: pin of the first half, locks; A2: light conditions, one flame, a door that opens in the dark; A3: food in one chest, the fire road; A4: its list and the dark of a journey; A5: a saved world in a build with more chapters; A6: a plain hall that measures its rows (`docs/story-3-details.md`); B0: the full story beside the first half, its values, who is awake where; B1: the Delve, the court and the broken road open, chapter 8; B2: the Long Gallery, the ore hall, the sword; B3: the stores at home, the fire road; B4: the Gate Court, its lock, the fire room; B4b: what test players bring to the Hall's door; B5a: the Quiet Hall to its last cup; B5b: the Dusk Door, the Bar Room; B6a: the right lever, the stair to the crown, the open valley; B6b: the left lever, the sealed valley; B7: the test players reach both endings; B8: fresh players, and what they stumbled over mended; B10: the whole story is `story-3`, the worlds of the first half go on (`docs/story-3-details-2.md`) |
| German 1             | –                                                             | `docs/german-1-report.md`                                                                                                                                                | names, the German writing rule                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Setup 1              | `docs/setup-1-plan.md`                                        | `docs/setup-1-report.md`, `-s1-`, `-d1-` to `-d4-`                                                                                                                       | the chain in a project, what the `CLAUDE.md` files hold                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

## Open topics

Moved from the root `CLAUDE.md`, "Status" (Setup 1 D1); one line per open topic stays there.

**Open:** Phase 4 part C (Web Workers) only if a starting prompt asks for it; the rest
of Phase 7 and Phase 8 B3c on and C–E are not planned; the Story 2 length target (P1) is open
(`docs/story-2c-report.md`). What each built series contains: "Built series" below.

**Storage 1** (worlds on the device or on the Pi, a lock per Pi world;
`docs/storage-1-plan.md`): built (A server and stores, B the shell); the Pi side is open
(`docs/storage-1b-report.md`, "For the Pi side").

**Story 3:** storybook `docs/story-3/storybook.md`, reviewed (`docs/story-3/review-3.md`: decisions;
no spoiler rule for it, owner 2026-12-22). In two halves: shore to key (sections 1 to 9, for two from
the start), then the Delve to the end. World: seed 1346. Both halves are built
and on the menu as `story-3`, version 2 (B10); worlds of the first half go on. The owner plays it:
`docs/story-3-half-1-for-the-owner.md`, `docs/story-3-half-2-for-the-owner.md`. The owner's findings: `docs/story-3-half-2b-plan.md`,
section 6, and "If the owner finds otherwise" in the reports `docs/story-3-b1-report.md` to `docs/story-3-b10-report.md`.

**The project chain** (Setup 1, `docs/setup-1-report.md`): built. A usage limit was seen in Story 3's half 2b: the thread went on by itself (`docs/story-3-b10-report.md`). Not yet seen: a lost coordinator; the next chain's
report says so when it happens.

**Trial 1** (its section 11, `docs/trial-1-plan.md`, parts 1a to 1h): built, played and approved by the owner.

## Status of earlier parts

Moved from the root `CLAUDE.md` (Phase 9 part A planning; rows 7A–8B3b in Kit 1
planning; rows 9A1–9C2 in Balance 1a; rows Lab 1a–9E2 in Story 1 planning; rows Map 1a–Fix Key 1 in Story 2 planning; rows Test 1a–Kit 1b in Guide 1 planning; rows Guide 1a–Menu 1b in Trial 1a; rows Kit 1c–Test 1c2 in Camp 1 planning; rows Balance 1a–Fix Crag 1 and the "Built series" text in Storage 1 planning; rows Polish 4a–5 in Design 1; rows Test 2a–Design 1 in Language 1 planning; rows Trial 1a–1h in Language 1d; rows Language 1a–1d in Chain 1). Before changing an area, read the "Decisions and deviations" of the reports
whose row names it.

| Part        | Plan                           | Report                           | Before changing                                                           |
| ----------- | ------------------------------ | -------------------------------- | ------------------------------------------------------------------------- |
| 1           | `docs/phase-1-plan.md`         | `docs/phase-1-report.md`         | world, meshing, physics, the test API                                     |
| 2A          | `docs/phase-2-plan.md`         | `docs/phase-2a-report.md`        | input, the menu, the touch tests                                          |
| 3A          | `docs/phase-3-plan.md`         | `docs/phase-3a-report.md`        | generation, actions, saves, menus, start                                  |
| 3B          | `docs/phase-3-plan.md`         | `docs/phase-3b-report.md`        | items, inventory, break rules                                             |
| 3C          | `docs/phase-3-plan.md`         | `docs/phase-3c-report.md`        | recipes, tools, break rules, recipe list                                  |
| 4A          | `docs/phase-4-plan.md`         | `docs/phase-4a-report.md`        | light, chunks, mesher, shader, references                                 |
| 4P          | `docs/phase-4p-plan.md`        | `docs/phase-4p-report.md`        | performance test, `Input`, screens                                        |
| 4E          | `docs/phase-4e-plan.md`        | `docs/phase-4e-report.md`        | remeshing after edits, chunk budget                                       |
| 4B          | `docs/phase-4-plan.md`         | `docs/phase-4b-report.md`        | torch, block flags, night, Brightness                                     |
| 5A          | `docs/phase-5-plan.md`         | `docs/phase-5a-report.md`        | `Input`, controller, focus, menus, back                                   |
| Polish 1    | `docs/polish-1-plan.md`        | `docs/polish-1-report.md`        | the recipe list, the hold                                                 |
| 5B          | `docs/phase-5-plan.md`         | `docs/phase-5b-report.md`        | inventory screen, recipe list, focus                                      |
| 6A          | `docs/phase-6-plan.md`         | `docs/phase-6a-report.md`        | network layer, network test, mp specs                                     |
| 6B          | `docs/phase-6-plan.md`         | `docs/phase-6b-report.md`        | sessions, protocol, room menus, mp specs                                  |
| 6C          | `docs/phase-6-plan.md`         | `docs/phase-6c-report.md`        | save format, timed breaking in rooms                                      |
| 6D          | `docs/phase-6-plan.md`         | `docs/phase-6d-report.md`        | figure, looks, identity, "Your player"                                    |
| 6E          | `docs/phase-6-plan.md`         | `docs/phase-6e-report.md`        | overlay, relayed poses, `players`                                         |
| CI 1        | `docs/ci-1-plan.md`            | `docs/ci-1-report.md`            | `ci.yml`, `scripts/ci/`                                                   |
| Fix pad     | –                              | `docs/fix-pad-flaky-report.md`   | pad test timing, back pairing                                             |
| Fix CI      | –                              | `docs/fix-ci-flaky-report.md`    | back guard window, net test waits                                         |
| Docs 1      | `docs/docs-1-plan.md`          | `docs/docs-1-report.md`          | `CLAUDE.md` layout, docs budget                                           |
| 7A          | `docs/phase-7a-plan.md`        | `docs/phase-7a-report.md`        | generator 2, save format 3, leaves                                        |
| 8A1         | `docs/phase-8a-plan.md`        | `docs/phase-8a1-report.md`       | progress, save format 4, Tasks tab, bot                                   |
| 8A2         | `docs/phase-8a-plan.md`        | `docs/phase-8a2-report.md`       | shared progress, protocol, mp specs                                       |
| Polish 2    | `docs/polish-2-plan.md`        | `docs/polish-2-report.md`        | tracker, `track`, save format 5, Tasks tab                                |
| Fix Adv 1   | `docs/fix-adventure-1-plan.md` | `docs/fix-adventure-1-report.md` | torch unlock, dark rule, smelting row                                     |
| 8B1         | `docs/phase-8b1-plan.md`       | `docs/phase-8b1-report.md`       | radar, ores, feature unlocks, Map tab                                     |
| 8B2a        | `docs/phase-8b2-plan.md`       | `docs/phase-8b2a-report.md`      | generator 3, caves, walk check, `caves`                                   |
| 8B2b        | `docs/phase-8b2-plan.md`       | `docs/phase-8b2b-report.md`      | radar places, map and circle size                                         |
| 8B3a1       | `docs/phase-8b3a-plan.md`      | `docs/phase-8b3a1-report.md`     | block state, chest, save format 6, rooms                                  |
| 8B3a2       | `docs/phase-8b3a-plan.md`      | `docs/phase-8b3a2-report.md`     | chest screen, task 21, book 2, `store`                                    |
| 8B3b        | `docs/phase-8b3b-plan.md`      | `docs/phase-8b3b-report.md`      | generator 4, loot, Chest radar kind, bot                                  |
| 9A1         | `docs/phase-9a-plan.md`        | `docs/phase-9a1-report.md`       | creatures, camps, `animals=`, bench, bot                                  |
| 9A2         | `docs/phase-9a-plan.md`        | `docs/phase-9a2-report.md`       | creatures in rooms, protocol, mp specs                                    |
| Fix UI 1    | –                              | `docs/fix-ui-1-report.md`        | browser menu, Creative radar, `radar=1`                                   |
| 9B1         | `docs/phase-9b-plan.md`        | `docs/phase-9b1-report.md`       | health, `hurt`, save format 7, bot, HUD                                   |
| 9B2         | `docs/phase-9b-plan.md`        | `docs/phase-9b2-report.md`       | health in rooms, `died`, `damage`, mp specs                               |
| 9C1         | `docs/phase-9c-plan.md`        | `docs/phase-9c1-report.md`       | hunting, `hit`, `eat`, chapter 6, bot hunt                                |
| 9C2         | `docs/phase-9c-plan.md`        | `docs/phase-9c2-report.md`       | hunting in rooms, rewind, `hurt` rows                                     |
| Lab 1a      | `docs/lab-1-plan.md`           | `docs/lab-1a-report.md`          | test lab, scenarios, `lab=`, lab worlds                                   |
| Lab 1b      | `docs/lab-1-plan.md`           | `docs/lab-1b-report.md`          | dev tools panel, invulnerable, record door                                |
| 9D1         | `docs/phase-9d-plan.md`        | `docs/phase-9d1-report.md`       | enemies, tiers, `strikes`, chapter 7, bench                               |
| 9D2         | `docs/phase-9d-plan.md`        | `docs/phase-9d2-report.md`       | compact rows, room strikes, grace, mp specs                               |
| 9E1         | `docs/phase-9e-plan.md`        | `docs/phase-9e1-report.md`       | guards, lunge, swords, chapter 8, bench                                   |
| 9E2         | `docs/phase-9e-plan.md`        | `docs/phase-9e2-report.md`       | delta rows, guards in rooms, mp specs                                     |
| Map 1a      | `docs/map-1-plan.md`           | `docs/map-1a-report.md`          | radar, layers, zoom, settings, bench suite 9                              |
| Map 1b      | `docs/map-1-plan.md`           | `docs/map-1b-report.md`          | ring borders, camps, players, task targets                                |
| Fix MP      | –                              | `docs/fix-mp-list-report.md`     | player list order, heavy pages in mp specs                                |
| Fix Key 1   | –                              | `docs/fix-key-1-report.md`       | letter shortcuts by label (QWERTZ Z)                                      |
| Test 1a     | `docs/test-1-plan.md`          | `docs/test-1a-report.md`         | tiers, quarantine, nightly                                                |
| Test 1b     | `docs/test-1-plan.md`          | `docs/test-1b-report.md`         | counters, brakes, `test:perf`, perf trend                                 |
| Test 1c1    | `docs/test-1c-plan.md`         | `docs/test-1c1-report.md`        | room clock, link counts, barrier, `repeat`                                |
| Kit 1a      | `docs/kit-1-plan.md`           | `docs/kit-1a-report.md`          | story kit, flags, save format 8, generator 5                              |
| Fix Dup     | –                              | `docs/fix-mp-dup-report.md`      | one wrapper per incoming data channel                                     |
| Kit 1b      | `docs/kit-1-plan.md`           | `docs/kit-1b-report.md`          | templates, protection, wardstones, map zones                              |
| Kit 1c      | `docs/kit-1-plan.md`           | `docs/kit-1c-report.md`          | signs, `read`, sign panel, `kit-all`, bot                                 |
| Test 1c2    | `docs/test-1c-plan.md`         | `docs/test-1c2-report.md`        | step clock default, room specs, guard                                     |
| Balance 1a  | `docs/balance-1-plan.md`       | `docs/balance-1a-report.md`      | melee, fight policy, duels, bot fights, arena                             |
| Balance 1b  | `docs/balance-1-plan.md`       | `docs/balance-1b-report.md`      | room hit slack, camp aggro in rooms, traffic                              |
| Story 1a    | `docs/story-1-plan.md`         | `docs/story-1a-report.md`        | say, blockAt, story chests, bot camps, flags                              |
| Story 1b    | `docs/story-1-plan.md`         | `docs/story-1b-report.md`        | Story view, `story1/`, bot entry, lab split                               |
| Polish 3    | `docs/polish-3-plan.md`        | `docs/polish-3-report.md`        | target frame, hit numbers, hearts, row health                             |
| Fix Crag 1  | –                              | `docs/fix-crag-1-report.md`      | Cragkeeper damage, bands B5 and B7                                        |
| Rooms a     | `docs/story-rooms-plan.md`     | `docs/story-rooms-a-report.md`   | story runner, any rule, story protocol                                    |
| Rooms b     | `docs/story-rooms-plan.md`     | `docs/story-rooms-b-report.md`   | story state into rooms, guest meta, menus                                 |
| Story 2a    | `docs/story-2-plan.md`         | `docs/story-2a-report.md`        | unlock tables, story guards, pacing, Emberglass                           |
| Story 2b    | `docs/story-2-plan.md`         | `docs/story-2b-report.md`        | story-2 site and data, bot far ways, story lab                            |
| Story 2c    | `docs/story-2-plan.md`         | `docs/story-2c-report.md`        | story-2 chapters 4–6, bot guard way, length open                          |
| Polish 4a   | `docs/polish-4-plan.md`        | `docs/polish-4a-report.md`       | held light, pose `held`, day 12 / night 6 min                             |
| Polish 4b   | `docs/polish-4-plan.md`        | `docs/polish-4b-report.md`       | count ahead, settle, quest line, sign hints                               |
| Polish 5    | `docs/polish-5-plan.md`        | `docs/polish-5-report.md`        | `huntReached`, animal layers, Story view listing                          |
| Guide 1a    | `docs/guide-1-plan.md`         | `docs/guide-1a-report.md`        | book texts, chapter panel, quest book, hint, bin                          |
| Guide 1b    | `docs/guide-1-plan.md`         | `docs/guide-1b-report.md`        | sites, ghosts, bound marks, targets, sockets                              |
| Guide 1c    | `docs/guide-1-plan.md`         | `docs/guide-1c-report.md`        | Story 2 texts, hold apron, version 2, `guide.ts`                          |
| Camp 1a     | `docs/camp-1-plan.md`          | `docs/camp-1a-report.md`         | leaf decay, `keepLeaf`, campfire block 29, recipe 29                      |
| Camp 1b     | `docs/camp-1-plan.md`          | `docs/camp-1b-report.md`         | respawn point, `rest`, night skip, save format 9                          |
| Storage 1a  | `docs/storage-1-plan.md`       | `docs/storage-1a-report.md`      | `server/`, `PiStore`, `RoutedStore`, store contract                       |
| Storage 1b  | `docs/storage-1-plan.md`       | `docs/storage-1b-report.md`      | Pi worlds in the shell, `LockKeeper`, save problem                        |
| Menu 1a     | `docs/menu-1-plan.md`          | `docs/menu-1a-report.md`         | world list rows, list height                                              |
| Menu 1b     | `docs/menu-1-plan.md`          | `docs/menu-1b-report.md`         | start screen layout, developer block, join section                        |
| Test 2a     | `docs/test-2-plan.md`          | `docs/test-2a-report.md`         | gate, `select.mjs`, `areas.json`, nightly, no retries                     |
| Test 2b     | `docs/test-2-plan.md`          | `docs/test-2b-report.md`         | test font, `joinRoom` joins once, brakes once, counts                     |
| Fix Join 1  | –                              | `docs/fix-join-1-report.md`      | join tries again, `joinRetries`, `dropLinks`                              |
| Design 1    | –                              | `docs/design/gaps.md`            | the design guide, the element catalogue and its tables                    |
| Trial 1a    | `docs/trial-1-plan.md`         | `docs/trial-1a-report.md`        | plates, open cells, appearing blocks, `src/story/story3/`                 |
| Trial 1b    | `docs/trial-1-plan.md`         | `docs/trial-1b-report.md`        | closed grounds, `HostileRules`, `toolDamage`, yard duels                  |
| Trial 1c    | `docs/trial-1-plan.md`         | `docs/trial-1c-report.md`        | full health, fed fire, death, food limit, `rooms: false`                  |
| Trial 1d    | `docs/trial-1-plan.md`         | `docs/trial-1d-report.md`        | the Murkling, `Story.dark`, `safeLight`, `Chunk.changed`                  |
| Trial 1e    | `docs/trial-1-plan.md`         | `docs/trial-1e-report.md`        | the Old Works' places, `WorksPlan`, `lightTheWay`                         |
| Trial 1f    | `docs/trial-1-plan.md`         | `docs/trial-1f-report.md`        | slates, second page, `start.xp`, `asNew`, the trial's texts               |
| Trial 1g    | `docs/trial-1-plan.md`         | `docs/trial-1g-report.md`        | test players, the shed's chest, food against the pickaxe                  |
| Trial 1h    | `docs/trial-1-plan.md`         | `docs/trial-1h-report.md`        | keepers' lamps, `campsKeepOut`, `trialViews`, `playerEyes`                |
| Language 1a | `docs/language-1-plan.md`      | `docs/language-1a-report.md`     | `moveSome` and its kin, the amount picker, `Scenario.chests`              |
| Language 1b | `docs/language-1-plan.md`      | `docs/language-1b-report.md`     | any text on a screen, `src/text/`, labels in tables                       |
| Language 1c | `docs/language-1-plan.md`      | `docs/language-1c-report.md`     | a story's texts, `storyTexts`, how a page finds its language              |
| Language 1d | `docs/language-1-plan.md`      | `docs/language-1d-report.md`     | a text's group (`UiText`, `HelpText`), `help=`, both rows of the settings |
| Chain 1     | –                              | `docs/chain-1-report.md`         | the skill `implement-plan`, `unseen` players, the deferred rule           |

### Built series

Moved from the root `CLAUDE.md` (Storage 1 planning). Built: Phase 9 (9A–9E), Lab 1, Map 1,
Test 1, Kit 1 (how to write a story: `docs/story-kit.md`), Balance 1, Story 1, Polish 3, Story
rooms. Story 2 (a two-hour chapter: `docs/story-2-plan.md`, spoiler-free; content
`docs/story-2-content.md`, read only by 2b and 2c): 2a (engine and pacing measurement), 2b (the
site, every template, chapters 1–3) and 2c (chapters 4–6, the whole book; listed since Polish
5); the length target (P1) is open (`docs/story-2c-report.md`). Guide 1 (guidance for every
story, then the Story 2 touch-up; `docs/guide-1-plan.md`, spoilers only in
`docs/guide-1-content.md`): 1a (texts and screens), 1b (map and sites), 1c (Story 2's texts,
hold and marks). Polish 4 (playability fixes from the Story 2 playthrough,
`docs/polish-4-plan.md`): 4a the night (notice bug, held light, shorter night), 4b the quests
(counting ahead, quest line, start sign hints). Polish 5: animal camps on the map in story
worlds, Story 2 listed, Story 1 only under Developer tools. Camp 1 (leaf decay, the campfire:
respawn point, rest, night skip; `docs/camp-1-plan.md`): 1a (decay, block) and 1b (respawn,
rest, save format 9; `docs/camp-details.md`).

**Test 2** (`docs/test-2-plan.md`): the gate of core plus changed areas, the full suite in the nightly, no
retries (2a); causes of the named failures, one test font, derived counts (2b; open causes in
`docs/test-2b-report.md`).

## Reports per screen

Before changing the inventory screen or the recipe list read the "Decisions and
deviations" of `docs/phase-3b-report.md`, `docs/polish-1-report.md` and
`docs/phase-5b-report.md`; for the menus `docs/phase-3a-report.md` and
`docs/phase-6b-report.md`; for "Your player" `docs/phase-6d-report.md`.

## Reading older docs

Multiplayer was "Phase 4" in the Phase 3 documents and "Phase 2, Part B" in
`docs/phase-2-plan.md` (now Phase 6; never implement 2B); Phase 3 part D (Web Workers) is
now Phase 4 part C (never implement 3D); personalization was Phase 5; "Part D" and
"AC11.x" in the reports of 6B and 6C mean Part E and AC14.x (Part D, the figure, was
inserted later); Polish 1 and 2 name their criteria "Polish 1 AC1.1", "Polish 2 AC1.1"
and their device tests' origins "P1", "P2".

## The "New world" form and the world list (Phase 7 part A, moved from `src/game/CLAUDE.md`)

Under the Mode row and its hint: "Terrain" (Flat, Balanced, Hilly) and "Trees" (None, Few,
Normal, Many), radio groups built like the Mode row (`choiceRow`, `data-terrain`,
`data-trees`); `showForm` preselects Balanced and Few. **The `None` rule:** in Adventure
`None` is disabled (not focusable) and the hint under Trees says "No trees only in Creative:
Adventure needs wood."; switching to Adventure while `None` is chosen selects `Few`. The
form scrolls on small screens; the menu comes back at the top when it is shown again. A list
row has two lines (Menu 1a): the name alone on line 1 (`.world-row-name`), line 2 (`.world-row-info`)
holds the badge, the summary, and the date or the problem; only the summary is cut with "…". A row shows "Adventure · Balanced · Few trees", or "Creative · Classic" for generator 1. The
F3 overlay has a row "World" ("Generator 2 · balanced · few", "Generator 1"). The settings
page has the switch "Collide with leaves" below "Invert controller look", then "Radar
circle" (`settings.radar`, default on), in every input mode; on phones "Collide with leaves"
and "Radar circle" share a line. The slider "Radar circle size" (Small, Medium, Large)
follows (B2b; sizes and the full-screen Map tab: `src/radar/CLAUDE.md`), then "Radar circle
zoom" and "Map symbol size" (Map 1a; on phones not in a world's pause menu, where 360 px
leave no room: `docs/architecture.md`, "Radar on screen").
