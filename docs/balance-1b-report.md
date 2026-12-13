# Balance 1b report – combat balance in rooms

Plan: `docs/balance-1-plan.md` (part Balance 1b, section 6.11). Branch
`claude/nifty-fermi-3b7u90` (the session's branch). The rules now live in
`src/combat/CLAUDE.md`, "Rooms", and `src/hunting/CLAUDE.md`, "Rooms".

## Nightly state found at the start

Issue "Nightly status" (#70, last run 2026-12-12): no failing tests; the flake hunt was
cancelled by its time limit (as at the planning session, decision 1); quarantine candidates
from runs before Test 1c2 are left to the Test sessions. The issue is younger than two days
after `main`'s last commit, so the nightly is on. Latest `perf-run` issue: #37 (all green).

## What was built

1. **Baseline** (step 1): the 9D2 and 9E2 traffic scenarios measured on `main` at `4cf36f1`
   (Balance 1a merged), and for comparison at the plan's `8f9dca7` (before 1a).
2. **The host's check and the guest's slack** (step 2): `huntNet.test.ts` proves the host's
   reach check per item (hand, tool, spear, both swords: refused at the limit + 0.3,
   accepted at the limit − 0.3, the limit being reach + `MELEE_REACH_TOLERANCE` +
   `HIT_REWIND_SLACK`). A guest hitting at its own ready time with delays of 50–200 ms each
   way was refused `early` 19 times in 100; the guest's rewind reader now carries
   `earlySlackMs` = `ROOM_HIT_SLACK_MS` (200), used by `applyAction`'s `hit` instead of
   `ATTACK_COOLDOWN_SLACK_MS` (50). The host's own player and single-player keep 50.
3. **Camp aggro in rooms** (step 3): no code change; the pull and the stagger run in the
   host's sim and target member ids. `enemiesNet.test.ts`: a guest's hit pulls the camp
   onto that guest (host and guest see both fighting), the host's own hit pulls onto the
   host (id 1), a 60 s room soak with two guests keeps a camp's wind-ups ≥ 500 ms apart; the
   traffic scenarios are pinned at baseline + 5 %, and the new "camp pulled" scenario.
4. **Room specs and docs** (step 4): `e2e/mpEnemies.spec.ts` and `e2e/mpHunting.spec.ts`
   (one new test each), `src/combat/CLAUDE.md` "Rooms", `src/hunting/CLAUDE.md`, the root's
   status row.

## Measurements

### Traffic (AC2.4; host's creature rows, all bytes from the host; 30 s, four players)

| Scenario                                         | `8f9dca7` (before 1a) | `main` baseline (1a) | Balance 1b   | Limit (creatures)     |
| ------------------------------------------------ | --------------------- | -------------------- | ------------ | --------------------- |
| 9D2/9E2: 16 animals, 16 Snarlstumps              | 5.69 / 16.71 kB/s     | 6.62 / 17.74 kB/s    | 6.62 / 17.74 | ≤ 6.95 (+5 %), all 20 |
| 9E2: 16 animals, 12 Snarlstumps, 4 Cragkeepers   | 5.78 / 16.99 kB/s     | 6.48 / 17.62 kB/s    | 6.48 / 17.62 | ≤ 6.80 (+5 %), all 20 |
| Camp pulled: two tier-1 camps of 3, one hit each | –                     | –                    | 2.31 / 13.31 | ≤ 8.0, all 20         |

1b changes no creature traffic (the same seeds give the same bytes); the rise from
`8f9dca7` to `main` is 1a's camp aggro (11.0 → 14.9 Snarlstumps fighting on average). In the
camp-pulled scenario 5.9 of 6 Snarlstumps fight on average and the hits made 4 pulls.

### The guest's cooldown slack (AC2.2)

`huntNet.test.ts`, delays 50–200 ms each way (memory transport, seeded), 100 hits with the
hand, the spear and the iron sword at the guest's own ready time: `early` refusals with a
slack of 50 ms: 19; 150 ms: 0; 175 ms: 0; 200 ms: 0.

## Decisions and deviations

- **B1's death band (owner, 2026-12-13):** at most 2 % instead of 0 %, as Balance 1a
  proposed (it measured 1 %). `bands.ts` holds 0–2 %, `bands.slow.test.ts` pins no known
  failure any more; the plan records the change (section 4, row 13).
- **The slack grows, not a hold** (plan 6.11, "or the slack grows"; risk "guest's `early`
  refusals"): `ROOM_HIT_SLACK_MS` 200 for a guest's hits. 150 ms is the least that held at
  150 ms of jitter; 200 adds a margin for the 10 ms steps of the test and for real Wi-Fi. A
  honest guest never hits faster on average (it sends at its own cooldown); a modified
  client could hit up to 200 ms early each time, which the room accepts (a home game).
  Holding early hits like the break grace was the alternative; it delays every early hit
  on screen and needs a queue per member, for no gain in a room of family players.
- **The slack lives on the reader** (`CreatureReader.earlySlackMs`), not in
  `ActionContext`: only the guest's rewind reader carries it, so the host's own player and
  `LocalSession` keep `ATTACK_COOLDOWN_SLACK_MS` without a session change.
- **The guest's screen keeps its own ready time** (send time + held item's cooldown on its
  simulation clock), not one derived from results: the host's `hitReadyMs` is on the host's
  clock and results do not carry vitals; the slack measures exactly against the screen's
  send times. A refused hit still runs the screen's cooldown, as alone.
- **Baseline:** "measure on `main`" taken literally, at the start of 1b (1a merged); the
  plan's reference commit is shown beside it. The limits use `main`'s numbers.
- **AC2.1 margin:** the host's sim nudges a held creature by up to 0.25 blocks in a tick
  before the history records it, so the test checks ±0.3 around each limit, not ±0.05.
- **9C2 AC9.6** (`huntNet.test.ts`): the early hit now comes 150 ms after the first
  (cooldown 400 − the guest's slack 200), not 300 ms.
- **The e2e camp test** cannot keep the camp from seeing the guest before the hit (the
  aggro radius is far beyond the sword's reach); it checks the outcome on both screens.
  The pull by a hit alone is proved in `enemiesNet.test.ts`, where the pose and the hit
  reach the host in one step.

## Acceptance criteria

- AC2.1: `huntNet.test.ts` "the host's hit check per item".
- AC2.2: `huntNet.test.ts` "a guest's hits at its ready time" (100 hits, 0 `early`),
  `hit.test.ts` and `history.test.ts` (the slack).
- AC2.3: `enemiesNet.test.ts` "camp aggro in a room" (three tests).
- AC2.4: the table above; `enemiesNet.test.ts`, `guardsNet.test.ts`.
- AC2.5: `e2e/mpEnemies.spec.ts`, `e2e/mpHunting.spec.ts`: `--repeat-each 3` locally on
  the step clock, 15 of 15 passed (with `MC_CONTAINER_GPU_STALL=1`).
- AC2.6: `npm run check`, `npm run build` pass; `CI result` on the pull request.

## Known issues

- A modified guest client could gain up to `ROOM_HIT_SLACK_MS` per hit (see decisions).
- Hard rule 1: checked; this part adds tests, one constant and docs only.

## Feel values chosen as constants

`ROOM_HIT_SLACK_MS` 200 (`src/game/config.ts`). No device test (testing principle).

## Suggestions

- Owner: try a camp fight together in this PR's preview on the Pi (plan section 11).
- If real Wi-Fi shows `early` refusals in rooms, raise `ROOM_HIT_SLACK_MS` (it must stay
  below the shortest cooldown, 400 ms; `hit.test.ts` pins that).

## For the Pi side

Nothing: no build variable, protocol or preview change.
