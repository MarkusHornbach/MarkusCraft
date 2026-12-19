# Polish 5 – find the animals in story worlds, list Story 2 (report)

Plan: `docs/polish-5-plan.md` (one part). Branch `claude/laughing-planck-rvxyic`.

## Nightly state found at the start

Issue "Nightly status" (#70, run 2026-12-17, `main`'s last commit 2026-12-19, so the nightly
runs): every tier green, no failing test, quarantine empty. Its nine quarantine candidates are
the old ones earlier sessions found (each flaky run predates this part; none is new), so nothing
was quarantined or fixed before the task. Latest `perf-run` issue: #37 (all green).

## What was built

- **Step 1, the rule `huntReached` (map).** A new condition leaf `{ huntReached: <species id> }`
  (`src/story/conditions.ts`): it holds when the book has a `hunt` task of that species whose
  chapter is reached (the open chapter is that one or a later one, or the book is complete). With
  `complete` (Creative) it holds if the tables have such a task; with no book it never holds. The
  animal camp layers (`animalLayers`, `src/radar/layers/catalogue.ts`) are revealed by
  `{ all: [RADAR, { any: [{ chapterReached: 6 }, { huntReached: <species> }] }] }`. `checkLayers`
  and `checkStory` refuse an id that is not in `SPECIES`. `focusOf`, the targets, the scan and
  the notice are unchanged: the focus and "New on the map: <Name> camp" follow on their own.
- **Step 2, the listing (menu).** `story-2` is `listed: true` with the blurb "A longer tale full
  of exploring, building and a few fights." (59 characters). `story-1` is `listed: false`; it keeps
  its blurb, data and tests and is started through Developer tools ("New story world").
- **Step 3:** docs (`src/radar/layers/CLAUDE.md`, `src/story/CLAUDE.md`, `docs/story-kit.md`, the
  status row) and this report.

## Tests

- Node: `conditions.test.ts` (AC1.1), `states.test.ts` (AC1.2 for every prefix of the Adventure
  book and Creative, AC1.3, AC1.6, AC1.7), `catalogue.test.ts` and `check.test.ts` (AC1.4),
  `story1.test.ts` and `story2.test.ts` (AC2.1).
- Browser: `e2e/storyMap.spec.ts` gains the AC1.5 test (`?lab=story2-e`, `--repeat-each 3`);
  `e2e/storyMenu.spec.ts` checks the one `story-2` card and starts a `story-2` world (AC2.2,
  `--repeat-each 3`); `e2e/story1.spec.ts` starts `story-1` from "New story world" (AC2.3).
  Run locally and passing: `storyMap`, `storyMenu`, `story1`, `story1Places`, `story`,
  `worldMenu`, `mapLayers`, `mapLayers1b`, `radarMap`, `labOpen`.

## Decisions and deviations

- **Lab scenario:** no new scenario; `story2-e` starts with an animal hunt open and serves as the
  scenario that starts at the change (DoD 4), as the plan says.
- **The AC1.6 load test** lives in `states.test.ts`: a format 8 meta of a `story-2` world in the
  first animal-hunt chapter round-trips through `encodeMeta` / `decodeMeta` unchanged, keeps the
  build's story version (so `Game.loadWorld` shows no "This story was updated") and reveals both
  animal layers. Story data changed only in `listed` and `blurb`; no checksum or version pin moved.
- **`openMenu(page, query, storeSettings, devTools)`** (`e2e/game.ts`) gained a fourth parameter
  that also stores "Developer tools" on, so `e2e/story1.spec.ts` can reach "New story world"
  without its own init script.
- **`huntReached` without allocations:** it walks the tables' tasks in a loop instead of filtering
  them.
- No notice pin of a bot or browser test changed; the story bot tests did not need a change.
- **`pad-world-menu.png`** shows the world list, not the Story view, so it was not regenerated.
- **CI fix outside the plan:** `e2e/mpMenus.spec.ts` › AC7.5 ran into its 180 s test timeout on
  this PR (twice) and on `main` (run 50460210395, the merge of #95), while waiting for the third
  guest's world (`joinRoom`). The same runner image had passed it in 1.8 min the night before.
  On 2026-12-19 every test of that shard ran about twice as slow. The test opens four worlds in
  turn, so it now gets 300 s like the file's "five players" test. A separate fix PR would have
  needed a second branch, which this session may not push, so the fix rides in this PR.

## Known issues

- A guest in a story room has no map (as before); only the host sees the camps there (out of
  scope).
- A revealed layer helps only where a camp lies within the zoom or `RADAR_PLACE_FAR_RADIUS`. At
  `story2-e` a Bramblebuck camp is drawn on the map at the widest zoom (symbol or rim arrow,
  AC1.5). Places of later hunts were not measured further; a target flag belongs to Guide 1.

## Feel values

None.

## Measured

No performance test changed. `huntReached` costs one pass over the book's tasks per animal layer
when the layer states are worked out (no allocation). Software WebGL numbers are not evidence.

## References

`e2e/screenshots/story-menu.png` (the Story view: one card, the new blurb) was regenerated and
looked at. `map-story-layers.png` and the other map references compare unchanged.

## Suggestions

- Guide 1: a map target for hunt tasks, so a hunt far from every camp still points somewhere.
- Measure where Story 2's later hunts lie relative to the nearest camp of their species.

## For the Pi side

No protocol, build variable or save format change; only the usual deploy.
