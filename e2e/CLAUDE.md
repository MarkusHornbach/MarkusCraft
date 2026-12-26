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
- A test sets its own timeout only with a comment.
- The lab scenarios have one generated test each in `e2e/lab.spec.ts`; a new scenario needs no
  spec line. Timings, test timeouts, what runs before a push: `docs/test-tiers.md`, "The gate" and
  "Time limits: a net for hangs"; hard rule 4.

## Touch tests

Moved to `docs/testing.md`, "Touch tests".

## Recipe-list tests

Moved to `docs/testing.md`, "Recipe-list tests".

## Controller tests

Controller tests call `installFakePads(page)` (`e2e/gamepad.ts`) before `goto`; the `Pad`
helpers, `stickFor` and `focusOn` are described in `docs/testing.md`, "Controller". Menu
tests read `getState().ui.focus`; a focus move is one `tap` of the D-pad.

## Tests with several game pages

Files named `mp<Name>.spec.ts` (Playwright project `multiplayer`, one worker), with `test` from
`e2e/multiplayer.ts`. Room codes use the code alphabet (no I, O, 0, 1); open heavy pages before a
room opens. Before writing one: `docs/testing.md`, "Tests with several game pages".

## Multiplayer tests and the one room time

Moved to `docs/testing.md`, "Multiplayer specs and the one room time (Test 1c)".

Before changing the touch tests read the "Decisions and deviations" of
`docs/phase-2a-report.md`; for the multiplayer tests `docs/phase-6a-report.md` and
`docs/phase-6b-report.md`.
