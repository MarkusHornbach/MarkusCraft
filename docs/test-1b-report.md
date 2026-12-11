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
  `scripts/ci/perf.test.ts`): 39 results from the former millisecond tests, each run alone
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

### Baseline values (step 1)

Local idle values of the first complete `test:perf` run in this container (software only,
4 cores); the old tests logged few of them, so the CI column holds what run #497's
`unit-timed` log printed.

| Result                                          |     Local (ms unless noted) |                 Limit |                            CI log |
| ----------------------------------------------- | --------------------------: | --------------------: | --------------------------------: |
| `gen.v1.average` (chunk)                        |                   0.33–0.48 |                    15 |                                 – |
| `gen.v1.vs-phase1` (49 chunks)                  |                       0.354 |                 0.371 |                                 – |
| `gen.v2-vs-v1`                                  |                       0.358 |                 0.409 |                                 – |
| `gen.g3-vs-g2`, `gen.g4-vs-g2` (sum of 4 seeds) |                  1.92, 1.93 |                  1.99 | 0.416 vs 0.330 per chunk (1.26 ×) |
| `gen.first-chunk`                               |                        13.5 |                   400 |                               7.8 |
| `gen.v2.spawn-slowest`                          |                        14.2 |                   200 |                                 – |
| `cavelight.light`, `cavelight.meshing`          |                 68.5, 352.6 |           94.2, 504.5 |                                 – |
| `light.vs-mesh` (16 chunks)                     |                        24.5 |                  38.1 |    1.282 / 5.272 per chunk (0.24) |
| `light.caves`                                   |                         3.2 |                   6.2 |                    2.805 vs 1.342 |
| `light.edit`, `light.hall`                      |                 0.028, 0.37 |                0.5, 5 |                       0.024, 0.56 |
| `mesh.average`, `mesh.lit-vs-plain`             |                   6.0, 7.05 |               20, 8.1 |    4.99 / 5.94 per chunk (1.19 ×) |
| `chunks.load81`                                 |                         953 |                  3000 |                                 – |
| `radar.warm`, `radar.cold`                      |                   0.25, 3.8 |                10, 80 |                        0.17, 2.85 |
| `radar.wide.warm`, `.cold`                      |                   0.26, 5.5 |              0.69, 60 |                        0.20, 4.25 |
| `camps.cold`, `camps.warm`                      |              0.0076, 0.0015 |                2, 0.2 |                     0.007, 0.0010 |
| `sim.median`, `.hostile`, `.guard`, `.asleep`   | 0.107, 0.128, 0.157, 0.0008 | 0.15, 0.2, 0.25, 0.01 |       0.073, 0.100, 0.116, 0.0003 |
| `actions.apply`                                 |                      0.0008 |                   0.2 |                                 – |
| `net.action`, `net.relay`                       |               0.0107, 0.024 |                0.2, 1 |                    0.0075, 0.0436 |
| `input.pad`, `figure.motion`                    |              8.3, 11.9–18.2 |                20, 20 |                 21.5 (Phase 5), – |
| `health.step`                                   |                     0.00005 |                 0.002 |                                 – |

### Criteria

- **AC2.1** Every row of section 7's unit table has its counter test (see "What was
  built") and the area's brake; `timingRules.test.ts` proves no `expectFasterThan` or
  `expectBrake` outside `*.perf.test.ts` and `*.brake.test.ts`, one brake file per area, and
  no other unit test measuring elapsed time. The counter values are pinned for seed 1337
  (generators: 58 507 / 58 237 / 62 234 height columns for version 1 / 2 / 3 and 4 over 15 × 15
  chunks, 97 carved chunks, 49 shaft columns; light: 127 215 queue entries for 16 terrain
  chunks, an edit run 1 307 edits / 190 500 queue entries / 73 859 cells; mesher: 1 247
  layers, 33 662 faces; radar: 76 columns, 314 veins, 60 built columns on a cold scan).
- **AC2.2** `npm run test:perf` runs all 19 files (39 results) with unchanged limits in 2 minutes
  and wrote `perf-results.json`, exit 0. The nightly's `perf` job runs it three times and
  `perfTrend` puts the medians into the issue (dispatched run: see "Nightly proof").
- **AC2.3** Counting cost, alternating A/B against `80b94c5` (twelve pairs, one process per
  run, best of each; `ab.ts` in the session's scratchpad): generation 2 +1.7 %, generation 3
  +1.1 %, light +3.1 %, meshing −0.6 %, radar warm −3.7 %, radar cold 0.0 %, creature sim
  +3.0 %. The same code differs by up to ±4 % between runs here (the medians of the same
  pairs read −4 % to +14 %), so the measurement cannot resolve 2 %; the counters add one
  field increment per column, per chunk, per queue run or per creature tick (about 1 ns
  against 3 µs to 14 ms of work), which puts them below 0.1 %. The two best-of figures above
  2 % (light, sim) have the opposite sign in their medians.
- **AC2.4** `npm test` three times in a row with three busy cores (`while :; do :; done` ×3):
  0 failures (274, 265, 287 s); and the brakes (`npm run test:brakes`) 30 times: 30 of 30.
  The first set-up (brakes in the ordinary pass) failed 2 runs of 20 and 5 of 30 under load
  (the generation ratio, the version 1 chunk, light, input), which led to the three-attempt
  rule, alternating sides and the solo pass (plan step 1b.4's fallback). One run of the slow
  pass failed once under load in that first set-up, while lint and a build ran beside it; its
  test was not named in the lost output and did not fail in the three later runs. Time: the
  idle `npm test` takes 196 s now against 292 s on `80b94c5` (the perf files left it).
  The full 20 runs were not repeated because the only timing-dependent tests are the ten
  brakes, which ran 30 times; nothing else in `npm test` asserts time (the guard test).
- **AC2.5** `unit-timed` is reduced to `npm run test:brakes` (about a minute). `checks`
  stays as it is: coverage alone needs 6.5–12 minutes, so it cannot absorb the plain pass
  within 8.
- **AC2.6** The stability criterion: Ten full `ci.yml` dispatch runs (#583, #584, #586–#592, #594) on one code state
  (`b0db1d4`; #594 ran on `9e23043`, which differs only in this report) all succeeded on
  attempt 1 and none lists a flaky test in its `flaky.json`. The count started three times:
  runs #549–#558 ran on a commit whose health brake failed under coverage (fixed in
  `d172bef`, the `checks` job turned red); #560–#569 had one retried pass (`mpGathering`
  AC9.7, run #560), quarantined in `2814412`; #571–#580 had one more (`night` AC8.6, a 60 s
  timeout, run #579), quarantined in `b0db1d4`. Run #585 of the last batch failed outside
  the tests: `playwright install --with-deps` in shard 2/4 got `403 Forbidden` from the
  Microsoft apt repository. It was not counted as test instability; #594 replaced it.

### Nightly proof

Dispatched on the branch (run 48798894501): `plan`, `build`, `perf`, `flake-hunt`,
`e2e-nightly` and `status` succeeded; the `quarantine` shard 1/3 is red by design (the
quarantined tests are flaky on runners). `status` wrote issue #70: "Perf | green (39 tests, 0
flagged)", a 39-row perf trend table (every row "new") and the JSON trend block; the issue
got no comment, so nothing notified.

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

- Two tests were quarantined during the stability runs (the count restarted each time):
  `mpGathering` AC9.7 and `night` AC8.6; 1c has both (see its suggestions).
- `npx playwright install --with-deps chromium` fails when the Microsoft apt source answers
  403 (run #585). 1c may add a retry to the install step in `ci.yml`.
- The A/B cost measurement of counting is noisy in this container (±4 % between runs of the
  same code); see AC2.3 for how the 2 % bound was argued.
- The first nightly after the merge fills the perf trend; its first night shows every row as
  "new".

## Suggestions for Test 1c

- Nothing in 1b touches room code; 1c starts as planned with `mpMenus` AC7.4, `mpFigure`
  AC12.5 and AC12.4.
- **Evaluate a general refactoring, not test-by-test fixes (owner, 2026-12-11).** The
  quarantine holds 18 entries and the stability runs of 1b met two more unstable tests, each
  quarantined here and each costing a restart of the 10-run count: `mpGathering` AC9.7
  (passed only on its retry, run #560) and `night` AC8.6 (timed out at 60 s on a slow
  runner, passed on the retry, run #579). The owner wants 1c to judge, as its first step,
  whether the browser specs need a broader refactoring than the room clock (6.6) and the
  render waits (6.8) already give, and to record the result in the 1c report. 1c leaves
  both entries only with the fix or a reason (AC3.3, AC3.4, AC3.6).
