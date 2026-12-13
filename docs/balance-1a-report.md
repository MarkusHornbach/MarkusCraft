# Balance 1a report – combat balance, single-player

Plan: `docs/balance-1-plan.md` (part Balance 1a). Branch `claude/tender-ride-bcq8be` (the
session's branch). Draft: completed while the part is built; the final sections follow at
its end.

## Nightly state found at the start

Issue "Nightly status" (#70): the flake hunt was cancelled, no failing tests; quarantine
candidates exist and are left to the Test sessions (plan, decision 1). Latest `perf-run`
issue: #37 (all green).

## Tuning (step 5, AC1.6)

### The model changes the tuning needed

With the plan's starting values the attentive policy dodged nearly every slam (B1 lost
0 %): a planted 700 ms wind-up is escaped from the engage gap in about 230 ms, so every
reaction of 250–450 ms dodged, and one reaction per duel made a duel dodge all wind-ups or
none. Four changes to the model, each the smallest that made a band measurable:

| Change                                                                                                                              | Where                  | Why                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Each new state of a foe is noticed up to `NOTICE_SPREAD_MS` (600) late, drawn per state (seeded)                                    | `duel.ts`              | One reaction per duel made the loss a step function of the reaction (0 % at 250 ms, death at 400 ms); attention split over a camp is per event                 |
| The dodge steps away from every foe within the dodge gap + 1 (the wind-up counted twice)                                            | `policy.ts` `dodge`    | A dodge from one foe walked into its camp mate (the plan's fallback: widen the dodge)                                                                          |
| Below `eatBelow` with food and a wind-up near, the attentive player backs off first                                                 | `policy.ts`            | In a camp of 3 a wind-up is always near: F1 rows died with food unused                                                                                         |
| The kiter's retreat: away from every near foe; beyond `KITE_RADIUS` (12) from where it first hit, along the circle round that point | `policy.ts` `kiteAway` | A straight retreat drifts past the chase leash, the camp gives up and heals: K1 never won (100 % timeouts); a single foe flip-flopped a kiter between two foes |

### The tuning table

Each line is a change from the plan's starting values (6.6) with the band it fixed. Order
of the plan: health, cooldowns, damage, weapon cooldowns (unchanged); the wind-up is a feel
value of the starting table, not geometry, and was needed because no other lever moves the
dodge rate.

| Constant                                                                            | Start       | Final     | Band it fixed                                                                        |
| ----------------------------------------------------------------------------------- | ----------- | --------- | ------------------------------------------------------------------------------------ |
| `SNARL_HEALTH_1` / `_2`                                                             | 24 / 40     | 27 / 40   | B1–B3 exposure (5 stone-sword hits), per-foe 3.5 s                                   |
| `SNARL_WINDUP_MS_1` / `_2`                                                          | 700 / 600   | 850 / 850 | With the notice spread: B1 30 %, B4 40 % (600 ms gave B4 deaths 37 %)                |
| `SNARL_DAMAGE_1` / `_2`                                                             | 3 / 4       | 2 / 2     | B1 and B4 deaths (3 and 4 gave a death tail in camps of 3)                           |
| `SNARL_COOLDOWN_MS_1` / `_2`                                                        | 1200 / 1100 | 700 / 700 | B2 careless losses (a careless player takes every slam)                              |
| `CRAG_HEALTH_1` / `_2`                                                              | 90 / 130    | 170 / 200 | B5 time to kill 7.7 s → 14.0 s (band 12–25), B6 deaths                               |
| `CRAG_WINDUP_MS_2`                                                                  | 800         | 1000      | B7 deaths 37 % → 16 %                                                                |
| `CRAG_SLAM_DAMAGE_2`                                                                | 6           | 5         | B7 lost 90 % → 70 %, F1-B7 deaths                                                    |
| `CRAG_COOLDOWN_MS_1` / `_2`, `CRAG_SLAM_DAMAGE_1`, `CRAG_WINDUP_MS_1`, lunge values | start       | start     | –                                                                                    |
| `CAMP_WINDUP_GAP_MS`                                                                | 500         | 500       | Tried 250–1000: a wider gap made deaths worse (planted mates wind up at point blank) |

### Bands that do not hold

- **B1 deaths 1 % (band 0 %):** one duel of 100, a camp of 3 against a reaction of 439 ms.
  No point of the grids (tier-1 wind-up 750–950, notice spread 400–800, damage 2–3, cooldown
  500–1100, health 24–30, the camp gap) gave B1 a median of 30–50 % with 0 deaths: camps of
  3 lose about twice what camps of 2 lose, and the band's median lies between them.
  **Proposal to the owner:** B1 deaths ≤ 2 %. `bands.slow.test.ts` pins the exact failure
  (`B1: deaths 1 %`); the band is not widened.

### Other decisions

- A strike from the hostile soak showed a Snarlstump falling 4 blocks: in the air,
  `steer` checked the x and z columns but not the diagonal one. Fixed for hostile species
  only (`brain.ts`); for animals the same fix changed a bot hunt of the generator-4 loot run,
  so animals keep their paths (known issue below).
- The Cragkeeper's lunge never starts in the duels (the attentive player stays within the
  slam's gap); the lunge values stay the plan's starting values.
- `enemiesNet.test.ts` AC12.5: the guest walks away 500 ms before the slam on its screen
  (9D2: 300 ms into an 800 ms wind-up), so the test still exercises the grace.

## Known issues

- Animals can still fall into a pit diagonally from a ledge in the air (`steer`, see above).
