# Fix Crag 1: a slightly weaker Cragkeeper — report

No plan: the owner's arena check of Balance 1 (2026-12-15) and two answers in the session.

## Why

The owner judged the fights in `?lab=arena`, `?lab=snarlstumps` and `?lab=cragkeeper` on a
real device:

- Snarlstumps are fine; strong ones are challenging.
- The Cragkeeper is very hard. Outside it is fine when you always dodge; in a closed room it
  feels like a boss fight. Chapter 8's guard fight is such a room (the guarded shaft), so the
  owner chose to weaken it a little now, by less damage (not less health): each mistake costs
  less, the fight keeps its length.

## Nightly state found at the start

Issue "Nightly status" (#70, last run 2026-12-14): gate, nightly e2e and perf green, no
failing tests; the flake hunt was cancelled (no report); the quarantine candidates are the old
ones, nothing new. Latest `perf-run` issue: #37 (all green).

## What changed

- `src/game/config.ts`: `CRAG_SLAM_DAMAGE_1` / `_2` 5 / 5 → 4 / 4, `CRAG_LUNGE_DAMAGE_1` /
  `_2` 7 / 8 → 6 / 7. Health, wind-ups, cooldowns, telegraphs and dazes are unchanged.
- `src/combat/bands.ts`: B5 and B7 moved down to the new values (owner's decision).
- Tests: `src/guards/guard.test.ts` (standing still now survives 4 slams, dies at the 5th),
  `e2e/guards.spec.ts` (a dash takes 6: 20 → 14).

## The duel table (seed 1337, 100 duels per row, `scripts/duelRun.ts`)

| Row                              | Before: lost / deaths | After: lost / deaths | Old band          | New band         |
| -------------------------------- | --------------------- | -------------------- | ----------------- | ---------------- |
| B5 tier 1, iron sword, attentive | 50 % / 18 %           | 40 % / 1 %           | 50–80 % / 5–25 %  | 35–65 % / 0–10 % |
| B6 tier 1, iron sword, careless  | 100 % / 100 %         | 100 % / 100 %        | – / 50–100 %      | unchanged        |
| B7 tier 2, iron sword, attentive | 70 % / 16 %           | 55 % / 5 %           | 60–85 % / 10–35 % | 45–75 % / 0–15 % |
| F1-B5 with 2 cooked meat         | 50 % / 0 %            | 40 % / 0 %           | deaths 0 %        | unchanged        |
| F1-B7 with 2 cooked meat         | 50 % / 0 %            | 40 % / 0 %           | deaths 0 %        | unchanged        |

Time per fight is unchanged (B5 about 14 s, B7 about 16 s). Standing still and only clicking
still loses every time: the Cragkeeper stays the hardest fight, but a dodging player rarely
dies.

## Decisions and deviations

- Only damage changed, as the owner chose; the lunge keeps one point more than the slam (it is
  the move you must side-step).
- The bands follow the new values rather than the plan's set A: the owner's judgement on a
  device decides over the plan's targets.

## Known issues

- `e2e/combatReadout.spec.ts` "reference readout-fight" once failed while four specs ran
  together (a regen tick fell inside the 12 steps: "-4" for "-3"); 39 of 39 runs of the file
  passed alone, also on `main`. Unrelated to this change; a candidate if the nightly sees it.

## Checks

`npm run check` and `npm run build` pass. Browser specs: `e2e/guards.spec.ts`,
`e2e/mpGuards.spec.ts`, `e2e/arena.spec.ts`, `e2e/combatReadout.spec.ts` pass. No reference
changes (nothing visual). Hard rule 1: nothing new but numbers.

## For the owner

`?lab=cragkeeper` or `?lab=arena` ("Cragkeeper camp", "Strong Cragkeeper camp") shows the new
values at once. Stories can still use the Cragkeeper as their hardest fight; give the player
food before it.

## For the Pi side

Nothing: no build variable or protocol change (host and guests run the same build, as always).
