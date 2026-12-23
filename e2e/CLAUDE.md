# e2e/ — Playwright browser tests

The test API (`window.__mc`, URL parameters, `getState()` fields) and the procedures for
references and the performance test are in `docs/testing.md`.

## Files

- `fixtures.ts` (fails any test whose page logs a console error or warning), `game.ts`
  (opens the game and wraps the test API), `e2e/helpers.ts` (measures pixels), `touch.ts`,
  `gamepad.ts` (the fake controller), `sites.ts` (tree, beach and rock near the start
  point), `lightScenes.ts` (tunnel, room with a window, roof over a chunk corner),
  `recipeRows.ts` (recipe rows that never move), `chests.ts` (a chest ahead, the chest
  screen's slots), `screenshots/`
- `multiplayer.ts` (several players in their own contexts, `netQuery`, `openNetTest`,
  `openTestPlayer`, `hostRoom`, `joinRoom`, `untilNet`, the room-time helpers), `mp*.spec.ts` (tests with several
  game pages; project `multiplayer`; `mpHarden.spec.ts`: overlay, host without frames,
  soak, large world; `mpFigure.spec.ts`: the figure of others), `playerSection.spec.ts`
  ("Your player"), `leaves.spec.ts` ("Collide with leaves"), `timings.json` (median
  seconds per test; sizes the CI shards)

## Rules

- Tests wait on game state (`__mc.isReady()`, `__mc.whenIdle()`), never on fixed sleeps.
  In test mode the simulation only advances through `__mc.step(n)`; rendering and chunk
  loading keep running. Tests without `test=1` cover the start screen and the real loop.
- **This cloud container's Chromium** logs "GPU stall due to ReadPixels" in every test
  (CI's browser does not). Run the browser tests here with `MC_CONTAINER_GPU_STALL=1`,
  which allows exactly that message (`ALLOWED_CONSOLE` in `e2e/fixtures.ts`); CI runs
  without it.
- Run the browser suite alone: a build or `npm run check` in parallel makes menu tests
  time out. The whole suite runs only in the nightly (an hour in a cloud session); locally
  run the affected specs (`npm run affected`), long commands in the background.
- Headless runs (moved from the root `CLAUDE.md`): wait on game state, never on fixed sleeps;
  `e2e/fixtures.ts` fails a test whose page logs a console error or warning; after changing
  anything visual, open the produced screenshots with the Read tool and judge them by eye.
- Without `test=1` the page starts in the world menu and `?seed=` only pre-fills the "New
  world" form. Such tests use `openMenu`, `createWorld`, `pauseWithMouse` and
  `backToWorlds` from `e2e/game.ts`. `openMenu` stores a render distance of 2 first: three
  parallel browsers with software WebGL render at only 1 to 7 frames per second, so keep
  these tests light and never assert on wall-clock time without taking the best of several
  rounds. The "New world" form is reset when the list of stored worlds arrives:
  `WorldMenu` sets `data-ready` then, and `openMenu` waits for it. `createWorld` chooses
  Creative unless told otherwise.
- Every visual feature gets both a rule-based assertion (measurable pixel or state facts)
  and, where useful, a reference screenshot comparison (`e2e/screenshots/`). Text-only
  reference screenshots use `maxDiffPixelRatio` 0.05, which is loose enough to miss a whole
  button: after changing a menu, regenerate with `--update-snapshots=all` and look at the
  result. After changing anything visual, open the produced screenshots with the Read tool
  and judge them by eye. World references: `docs/testing.md`, "Regenerating references of
  the world".
- A test that changes blocks should end with `verifyLight()` being 0. Brightness of pixels
  is compared as gamma-encoded values (`meanLuminance`) or as linear light
  (`linearBrightness`); say which. Light scenes are built by `e2e/lightScenes.ts`.

One test font and derived counts (Test 2b): `docs/testing.md`, "One test font and derived counts".

## Pi storage specs (Storage 1b)

`piStorage`, `piLock`, `piOffline` and `mpPiHost` use `e2e/piSite.ts`: `piSite(testInfo)` gives
each test its own storage site (`?pistore=1&pisite=<site>`) on the shared reference server
(`npm run storage`, a Playwright `webServer`; the preview proxies `/api/storage`). A spec that
cuts the Pi on purpose allows `net::ERR_FAILED` with `test.use({ allowConsole })`. Real-loop pages
are always dirty: assert `save.problem`, not `save.dirty`.

## The gate rule (`docs/test-tiers.md`)

A spec in the pull request gate asserts no elapsed wall-clock time, waits only on game state and
counters (a timeout below 10 s on a wait for another page or a rendered result is wrong), and has
no retry. A load, endurance or real-time test gets `{ tag: '@nightly' }` and leaves the gate; an
unstable test unrelated to your work goes to `tests/quarantine.json` with a named cause. Never
pass `--grep-invert` on the command line (it replaces the config's list). `MC_NIGHTLY=1` /
`MC_QUARANTINE=run` run the tagged / quarantined tests.

- **The gate runs a small core plus the areas the change touches** (`tests/gate.json`,
  `tests/areas.json`). **A new spec file needs its line in `tests/areas.json`** (the area whose
  source it tests, rank 1) in the same pull request, or `scripts/ci/select.test.ts` fails; a
  new reference screenshot is selected with the spec that names it. Run `npm run affected --
--list` to see what your change selects and why.
- **Before a push** to a branch with an open pull request run `npm run affected` once (it runs
  the related slow unit files and the selected specs) and `npm run build`. A new or changed
  test needs no local repeat: the nightly repeats it three times.
- **A new test file's timing** counts 60 s (game) or 120 s (room) until `e2e/timings.json`
  knows it (`node scripts/ci/timings.mjs --refresh <merged.json>…`). The lab scenarios have one
  generated test each in `e2e/lab.spec.ts`; a new scenario needs no spec line.
- **A test sets its own timeout only with a comment** that names its slowest nightly duration
  (the timeout is at least 3 times it); a test above a third of its timeout is listed as "too
  long" in the nightly issue.

## Touch tests

Moved to `docs/testing.md`, "Touch tests".

## Recipe-list tests

Moved to `docs/testing.md`, "Recipe-list tests".

## Controller tests

Controller tests call `installFakePads(page)` (`e2e/gamepad.ts`) before `goto`; the `Pad`
helpers, `stickFor` and `focusOn` are described in `docs/testing.md`, "Controller". Menu
tests read `getState().ui.focus`; a focus move is one `tap` of the D-pad.

## Tests with several game pages

Files named `mp<Name>.spec.ts`. They run in the Playwright project `multiplayer` with one
worker, next to the `game` project: with more software-rendered pages at once, WebRTC
connections between them starve on a 4-core machine and take more than 15 s. They use
`test` from `e2e/multiplayer.ts`: `players.open()` makes a player in its own browser
context with the console checks. Playwright starts the local PeerJS server
(`npm run signal`, `127.0.0.1:9000`, discovery on) next to the preview server; pages pass
`netQuery()` (`signal=http://127.0.0.1:9000/&stun=none`). Room tests use `openTestPlayer`
(test mode, seed 1337, noon, frozen, the local server), `hostRoom`, `joinRoom` (waits until
the guest's world is ready), `joinError` and `untilNet`. Room codes in tests must use the
code alphabet (no I, O, 0, 1).
Open heavy pages (`openTestPlayer` generates a world) before a room opens: on a busy CI
runner a load seconds long can starve a guest past the heartbeat, which then rejoins with a
new id (`docs/fix-mp-list-report.md`).
In a test with three or more pages, open those whose picture is never looked at with `unseen: true`
or `skipDrawing` (`unseen.ts`): they rasterize nothing and load up to four times faster.

## Multiplayer tests and the one room time

Moved to `docs/testing.md`, "Multiplayer specs and the one room time (Test 1c)".

Before changing the touch tests read the "Decisions and deviations" of
`docs/phase-2a-report.md`; for the multiplayer tests `docs/phase-6a-report.md` and
`docs/phase-6b-report.md`.
