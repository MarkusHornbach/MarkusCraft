# Test 2b report: causes and stale expectations

Plan: `docs/test-2-plan.md`, part Test 2b. Branch `claude/laughing-thompson-sbkfzc`, one pull
request into `main`. Evidence runs are `repeat.yml` dispatches on this branch; budget used: 3 of 4
`repeat.yml` runs (a fourth was cancelled at once, see below), 1 of 3 `nightly.yml` dispatches
(at the start, on `main`), local runs for the rest.

## What was built

- **`joinRoom` joins once** (`e2e/multiplayer.ts`): the rejoin and its annotation are gone.
- **Brakes measure once** (`src/testing/timing.ts`): `expectBrake` has no attempt loop and no
  `BRAKE_ATTEMPTS`; every brake already took the best of N rounds (`bestOf`, `bestOfBoth`, one
  hand-written best of 5 in `net.brake.test.ts`).
- **No serial files:** `mpFigure.spec.ts` and `mpRooms.spec.ts` ("three players") lost
  `mode: 'serial'`. Every test of both opens its own players; none shares state.
- **Derived counts** (below).
- **One test font:** `e2e/fixtures.ts` (`useTestFont`, also in `players.open`), a `fc-list` check in
  `.github/actions/e2e-setup` (used by every browser job of `ci.yml` and `nightly.yml`), and
  `e2e/fontProbe.spec.ts` (one label's width, pinned at 102.11 px).
- **`repeat.yml`** sets `MC_NIGHTLY=1`, so a listed `@nightly` test is measured too (before, the
  nightly-tagged `mpMenus` AC7.5 and AC7.8 were silently skipped).
- `src/ui/controlLines.ts`: the pause screen's three controls tables, moved out of
  `PauseScreen.ts` so the specs count rows from them.

## Causes of the named failures (AC-B1, AC-B2)

Evidence: `repeat.yml` run 50837656327 (the named tests × 20, before the fixes), run 50837660717
(`room` × 20, before the `mpPiHost` and `mpFigure` fixes) and run 50850272780 (the named tests × 20 on
the branch head with the fixes). Local runs under one busy core.

| Test                                            | Before                                                      | Cause                                                                                                                                                                                                                                                                                                                               | After                                                                 |
| ----------------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `mpPiHost` AC-B10                               | 13 of 20 failed (and 10 of 20 in `room`)                    | The host is a real-loop page on the wall clock with its 5 s heartbeat; the guest was in test mode on the step clock, which sends no ping while nobody steps it. Under load the host dropped the guest (debug output: guest `reconnecting`, host with one player, guest link `open: 0`). Fix: the guest opens with `roomclock=wall`. | 20 of 20                                                              |
| `mpFigure` AC12.4/AC12.8                        | 13 of 20 timed out (240 s)                                  | Four software-WebGL pages; each of the three guests teleported 300 blocks and the spec waited for `whenIdle`, i.e. for a whole new generated view per guest. Fix: the guests are not waited for (only the host's picture is measured). 1.5 min here, and 20 of 20 on the runner.                                                    | 20 of 20                                                              |
| `leafDecay` AC1.10 and `lab` AC3.2 `leaf-decay` | 6 of 20 failed at the 30 s `waitForFunction`                | `lab=leaf-decay` (seed 1337, many trees) takes 35 s to open on a runner where the other labs take 8–17 s (nightly: 35.0 s for AC3.1). Not a hang: a slow world. Fix: `untilReady` is a 90 s net.                                                                                                                                    | 20 of 20 each                                                         |
| `mpMenus` AC7.14                                | 2 of 20 (a screenshot of 4 964 pixels; 1 timeout in `room`) | The runner's wider font moved the text. The test font fixes it.                                                                                                                                                                                                                                                                     | 20 of 20                                                              |
| `mpMenus` AC7.8                                 | not measured before (nightly-tagged)                        | The spec asserted `elapsed < 17 000` after waiting 17 000 for the menu: failed once in 20 at 17 097 ms. Fix: the bound is the game's own heartbeat and reconnect window plus 12 s slack.                                                                                                                                            | 19 of 20 before the fix; the fix is not re-measured (see Open causes) |
| `mpMenus` AC7.5                                 | not measured before (nightly-tagged)                        | –                                                                                                                                                                                                                                                                                                                                   | 20 of 20                                                              |
| `radarPlaces` "Radar circle size"               | quarantined (3 flakes in 7 days)                            | Not reproduced: 0 of 20 in run 50837656327. Probably the font (a width).                                                                                                                                                                                                                                                            | 20 of 20, entry removed                                               |

**Quarantine (AC-B2):** both entries of 2026-12-19/20 are removed (`mpFigure` 20 of 20 on the final
head, `radarPlaces` 20 of 20). One entry is added (below). One entry in total.

## Open causes

- **A data channel closes during a join (AC-B4).** With the rejoin gone, `room` × 20 (run 50837660717) had one join failure: `mpChest` AC3.7, "The host closed the world." thrown by the
  join (the guest's connection closed before the welcome; the game's text for this is unchanged).
  About 1 in 1 500 joins, as measured in Test 1c2. No cause was found within the time box: the
  closed channel is the real WebRTC connection (PeerJS) on a loaded runner. `mpChest` AC3.7 is
  quarantined (class B) as the victim of this run; any spec that joins can be hit, so a nightly
  failure with this text is this cause, not a regression. A candidate fix for a later part: the
  guest's join retries its connection inside the join timeout instead of failing at the first close
  (a game change, out of 2b's scope).
- `mpMenus` AC7.8's new bound is not re-measured on the final commit.

## Derived counts (AC-B6)

Specs changed to read the count from the table: `crafting.spec.ts` (items given), `touchLayout.spec.ts`
(controls rows, recipe rows, palette), `torch.spec.ts` (palette), `inventoryScreen.spec.ts` (palette,
inventory and bar slots), `worldMenu.spec.ts` and `ui.spec.ts` (controls rows), `gamepadMenus.spec.ts`
(pad controls), `progress.spec.ts` (task count), `recipeRows.ts` (recipe rows), `bench.spec.ts` (rows from
`ORDER`, `SCENARIOS`, `SAMPLE_RESULT`). Left as they are, with the reason: `devPanel.spec.ts` (100 buttons: the
sum of many sections, no table), `chestTouch.spec.ts` (63 slots: layout), `animals.spec.ts` (32 creatures: a
camp layout, not a table), `crafting.spec.ts` (20 icon canvases: what the grid shows).

## Test font (AC-B7)

The probe measures "New world" on the world menu: 102.11 px locally (cloud container, DejaVu Sans). The
pull request's CI run logs the same probe; the pinned value is checked within 1 px. Reference screenshots
were regenerated locally over all 60 spec files with `--update-snapshots=changed` (495 tests): only
`e2e/screenshots/sword-items.png` changed (looked at: panel text and slots intact).

## Other acceptance criteria

- **AC-B3:** no serial file remains. **AC-B5:** `npm run test:brakes` × 20 with three busy cores: 0 failures.
- **AC-B8:** no pull request ran `ci.yml` between 2a's merge (#107, 14:48 UTC) and this one, except the
  push run of the merge itself (#1012: 8.8 minutes, success). The owner's 12-minute target is therefore not
  measurable yet; this PR's run is the first real one.
- **AC-B9:** `CI result` on this PR and the next nightly: see the pull request.

## Decisions and deviations

- A fourth `repeat.yml` dispatch was cancelled seconds after the start (a formatting error in my own
  commit left `MC_NIGHTLY` out); it ran no test.
- The local reproduction under three busy cores starved every page (join timeouts in all runs), so it
  was repeated with one busy core: the original `mpPiHost` failed 1 of 10, the fixed one 0 of 10; the
  20-run `repeat.yml` evidence above is what counts.
- `untilReady`'s 90 s is a safety net from evidence (35 s), not a changed expectation.
- `src/ui/controlLines.ts` exists only so the specs can count rows; `PauseScreen.ts` imports it.

## Known issues

See "Open causes". The nightly's "too long" list (several `mp*` tests above a third of their timeout)
is unchanged.

## For the Pi side

Nothing: no change to the Pi storage server, the signaling host or the build variables.
