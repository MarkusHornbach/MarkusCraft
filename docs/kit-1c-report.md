# Kit 1c report – story kit: signs and the combined test

Plan: `docs/kit-1-plan.md` (part Kit 1c: AC3.1–AC3.7, steps 1–5). Branch
`claude/jolly-dijkstra-74uvsh` (the session's branch), started from `main` after Kit 1b
(pull request #77). Ran beside Test 1c under the plan's rules: no file of `src/net/`,
`e2e/mp*.spec.ts`, `e2e/multiplayer.ts`, `src/game/roomClock.ts`, `src/testing/netRig.ts`,
`scripts/ci/`, `.github/workflows/`, the quarantine list or the nightly was changed.

## Nightly state found at the start

Issue "Nightly status" (#70), 2026-12-12: gate green; the only red test is the already
quarantined gamepadMenus back guard. The quarantine candidates are left to the Test 1c
sessions (plan, decision 14), as in Kit 1a and 1b. Latest `perf-run` issue: #37 (all green).

## What was built

- **Sign blocks** 26 Inscribed stone and 27 Sign board (tiles 30–31, painted by code in
  `src/render/textures/tiles.ts`; map colours): unbreakable cubes that are items (palette,
  dev tools), `isSign`.
- **`src/story/signs.ts`:** `StorySign` (`id`, `at` cell or marker, `title?`, `texts` with
  optional `if`, `sets?`), `SignIndex` (sign by cell), `signText` (first variant that holds,
  else "Nothing is written here."). `Story.signs?`; `settableFlags` counts `sets`;
  `overlayBlockAt` in `layout.ts`.
- **`checkStory`:** sign count, ids, markers, one sign a cell, a sign block in the cell after
  stamping, title, lines, characters, conditions, `sets` names; warning for a last text with
  a condition.
- **The `read` action** (`{ kind: 'read', x, y, z }`, both modes): refusals `reach` and
  `invalid` (no sign block); changes nothing. `LocalSession` answers an accepted read with
  `onSign(cell, view)` (text chosen before the read's flags), then sets `sets` like a
  trigger (`onFlags`, book, triggers). Guarded in `pipeline.test.ts`.
- **The sign panel** (`src/ui/SignPanel.ts`, CSS in `ui.css`): opened by the place input on
  a sign (mouse, touch "Place", controller LT; hint verb "Read"); closed by Esc, E, B, Y,
  Start (then pauses), the browser's Back, "Close", a click or tap outside, leaving reach, a
  pause, a death, a new session. `getState().ui.screen` `'sign'`, `ui.sign`.
- **The bot reads signs** (`src/bot/story.ts`): a flag no solvable trigger sets is solved by
  walking within reach of a sign that sets it and submitting `read`.
- **Test stories** `kit-signs` (template `TEST_SIGNS`: sign A, a blank sign block, sign B
  whose text depends on A) and `kit-all` (every tool, below); terrain checksums and version
  pins; lab scenarios `signs` and `kit-all`.
- **`docs/story-kit.md`** complete: signs, the `KIT_ALL` walkthrough, adding a story step by
  step with its scenario and bot proof.

## Acceptance criteria

- **AC3.1** `src/world/blocks.test.ts` (ids, unbreakable, items), texture checksums,
  `src/actions/read.test.ts` (refusals, accepted read sets flags).
- **AC3.2** `src/story/signs.test.ts` (variants, blank sign, limits in `checkStory`).
- **AC3.3** `e2e/signs.spec.ts`: mouse, touch, controller, Esc/B/Back/"Close"/outside,
  640 × 360 phone layout without scrolling; reference `sign-panel.png` (looked at).
- **AC3.4** `e2e/signs.spec.ts` mouse test: sign B before and after reading sign A.
- **AC3.5** `e2e/signs.spec.ts`, `e2e/kitAll.spec.ts` (enter meadow, read the sign, the camp
  leaves, the yard unprotects, four tasks done).
- **AC3.6** `src/bot/story.slow.test.ts`: `runStoryBot('kit-all')` completes; the test checks
  protection, camp and mark before and after, the final flag set, light 0.
- **AC3.7** `docs/story-kit.md`.

## Feel values chosen (constants in `src/game/config.ts`)

`SIGN_LINES_MAX` 8, `SIGN_LINE_CHARS` 48, `SIGN_TEXT_MAX` 280 (eight lines fit the panel at
640 × 360), plus the limits `STORY_SIGNS_MAX` 64 and `SIGN_TITLE_MAX` 32.

## Decisions and deviations

1. **Text before flags:** the panel shows the text chosen with the flags as they were
   before the read; the read's own `sets` apply afterwards (`onSign` before `onResult`). A
   sign that sets the flag its own variant reads therefore changes on the next read.
2. **`read` in rooms:** accepted in both modes and changes nothing; only `LocalSession`
   (story worlds, which have no rooms) answers with `onSign` and flags. The net sessions
   stay untouched (Test 1c rules).
3. **Dev tools:** a read's flag change reports an empty `fired` list (no trigger fired).
4. **Blocks:** the signs reuse the wardstone helper (unbreakable items, not light sources).
5. **Extra closes:** E closes like Esc (it is the inventory key, which is blocked while the
   panel is open); Start closes and pauses; the panel also closes out of reach.
6. **The bot** reads a sign only when no trigger setting the flag is solvable (triggers
   first, as the plan's solver order).
7. **`kit-all`** reuses `TEST_YARD` and `TEST_SIGNS` (no new template). Its yard protection
   ends with the gate (`protect: { not: { flag: 'gate.open' } }`): protection is a union of
   areas, so the zone itself has to stop protecting.
8. **Steps 3 and 4** went into one commit (the integration test needs the bot's skill).
9. **Shards:** `signs.spec.ts` in game shard 2, `kitAll.spec.ts` in game shard 3, chosen
   without timings (both specs are short); `report` will show if they need moving.

## Measured

Bot runs in Node in this container (bot time, actions, light errors):
`kit-flags` 251.4 s, 34 actions, 0; `kit-zones` 26.4 s, 29, 0; `kit-signs` 1.3 s, 2 (2
reads), 0; `kit-all` 12.2 s, 1 action (flag 3, inArea 2, all 1, read 1), 0.

## Browser specs run in this container

`MC_CONTAINER_GPU_STALL=1`: `signs.spec.ts` (`--repeat-each 3`, 18 passed),
`kitAll.spec.ts` (`--repeat-each 3`, 3 passed), `inventoryScreen`, `torch`, `touchLayout`,
`devPanel` (48 passed), `lab`, `labTouch`, `chestHint`, `chestScreen` (24 passed);
references `sign-panel.png` (new) and `palette.png` (two new icons) regenerated and looked at.

## Known issues

None found. The panel's text is not translated (in-game text is English).

## Hard rule 1

The sign tiles are painted by code; block names, test texts and story names are neutral and
original. No third-party assets or names were added.

## Suggestions for later parts

- The first real story can use `docs/story-kit.md` as is; signs could later gain pages or a
  book item if a story needs longer texts.

## For the Pi side

Nothing: no protocol, save format, build variable or server change.
