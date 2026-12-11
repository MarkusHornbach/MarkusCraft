# Test 1b report – counters, brakes, `test:perf`, the perf trend

Plan: `docs/test-1-plan.md` (sections 6.2, 7, 10 "Test 1b"); rules: `docs/test-tiers.md`.
Branch `claude/admiring-planck-x4wo6l`, started from `main` with Test 1a merged.

## Nightly state found at the start

Issue #70 updated the same day, gate (`ci.yml` on `main`) green (#497). The quarantine tier is
red by design (16 entries, over the limit, exempt until 1c; pass rates 6/10 to 10/10). No test
was flaky twice in 7 days, so no quarantine candidate. `perf-run` issues: latest is #37, all
green. Numbers from software WebGL are never evidence.

## What was built

- **`*.perf.test.ts` and `npm run test:perf`** (`scripts/ci/perf.mjs`, tests in
  `scripts/ci/perf.test.ts`): 41 results from the former millisecond tests, each run alone
  (`MC_PERF=1`, otherwise `vite.config.ts` excludes the files). `expectFasterThan(value,
  limit, name)` prints a `PERF {json}` line; the runner writes `perf-results.json`
  (`{ test, value, limit, unit }`), exits non-zero on a broken limit, a failed file or a
  repeated name, and `perf.mjs median` takes the median of several runs. The limits and test
  bodies are unchanged (they were moved with `git mv`, or cut verbatim out of mixed files:
  `terrain.test`, `terrainV2.test` (spawn search), `mesher.test`, `ChunkManager.test`,
  `apply.test`, `hardening.test` (two), `lightUpdate.slow` (two)). The shared set-up of
  `apply` and `hardening` went to `src/testing/actionScene.ts` and `netFour.ts`.
- **Counters** (plan 6.2): `GenStats` (`chunks`, `heightColumns`, `carvedChunks`,
  `shaftColumns`) on generators 1–4 and `CaveStats` (`regions`, `masks`, `spans`) on the
  carver; `lightStats` (chunks lit, queue entries, edits, edit queue, cells touched);
  `meshStats` (chunks, layers; faces are `indices.length / 6`); `scanStats` (scans, ore cell
  columns, veins) next to the existing `VeinIndex.built` and `PlaceIndex.built`;
  `CreatureSim.creatureTicks` and `campLookups`; `CampPlanner.stats`. Every increment is per
  column, queue run, chunk or shaft, never per inner-loop cell.
- **Counter tests** (`counters.test.ts` in `world/generation`, `world/light`,
  `world/meshing`, `radar`, `creatures`; `lightUpdate.slow` for edits) replace every row of
  plan section 7's unit table: exact values for seed 1337 plus the ratios of the original
  ACs (generator 2 ≤ 1.15 × version 1, generator 3 and 4 ≤ 1.35 × generator 2 in height
  columns, generator 3 light ≤ 1.5 × generator 2, a cave chunk ≤ 4 × a terrain chunk,
  places and chests ≤ 1.2 ×, the widest radar zoom ≤ 3 ×, no creature tick for sleeping
  camps, 32 creature ticks per sim tick, an edit and the opened hall relight a pinned number
  of cells).
- **Ten brakes** (`*.brake.test.ts`: generation, meshing, light, radar, creatures, actions,
  net, input, figure, health) with `expectBrake` and `bestOf`: three times the baseline,
  ratios where a same-run reference exists. `src/util/timingRules.test.ts` fails if
  `expectFasterThan` or `expectBrake` appears outside their files, if an area lacks a brake, or
  if any other unit test measures elapsed time (AC2.1 is self-enforcing).
- **CI:** `unit-timed` is reduced to `npm run test:brakes` (job "area brakes", 10 minutes).
  The nightly's new `perf` job runs `test:perf` three times and takes the median per test;
  `nightly.mjs` keeps the last 14 medians per test in the issue's JSON block, shows the
  change against the earlier median and flags above +20 % (`perfTrend`, `parsePerfTrend`,
  unit-tested on recorded data).

## Acceptance criteria

BASELINES_AND_AC

## Decisions and deviations

- **Brake limits.** Local idle baselines were taken from the first complete `test:perf` run in
  this container, which is slower than the GitHub runners (CI logs of run #497's `unit-timed`
  job: `light 1.282 / meshing 5.272 ms`, `generation 0.330 / 0.416 ms`, `radar 0.17 / 2.85 ms`,
  `sim 0.0727 ms`), so three times the container value is the rule. Where the old test
  compared two sides in the same run, the brake is three times the baseline ratio (g3 / g2
  1.3, lit / plain 1.2, light / mesh 0.24); `actions` has a floor of 0.003 ms because the
  baseline (0.0008 ms) is near timer noise.
- **Names of results** must be unique (the trend keys on them); `caveLight` and the host's two
  AC14.5 tests got their own names, and the runner fails on a repeat.
- **The gate keeps the functional part** of every mixed test (the action, relay and spawn
  assertions, the 81-chunk load, the 16 meshed chunks); only the timing code moved.
- **`unit-timed` stays**, reduced to the brakes, because coverage alone needs 6.5–12 minutes on
  a runner, far beyond the 8 minutes plan 6.2 allows for folding the plain pass into `checks`.
- **Allocation check of the figure motion** (`step` writes into its object) stays in the gate,
  in `figureMotion.test.ts`; the health and pad files had no other assertion.
- **Count of brakes is ten**, not nine: plan section 7 names "brakes health" next to the nine
  areas of 6.2.
- **Net counters (messages, bytes):** `hardening.test.ts` AC14.6 and the traffic tests already
  count bytes per second; nothing was added. The net area has only its brake.
- **Mixed hot-path state:** counters on the light and mesher are module-wide (the code keeps
  its scratch buffers there); tests reset them first.

## Known issues

- The A/B cost measurement of counting is noisy in this container (±4 % between runs of the
  same code); see AC2.3 for how the 2 % bound was argued.
- The first nightly after the merge fills the perf trend; its first night shows every row as
  "new".

## Suggestions for Test 1c

- Nothing in 1b touches room code; 1c starts as planned with `mpMenus` AC7.4, `mpFigure`
  AC12.5 and AC12.4.
