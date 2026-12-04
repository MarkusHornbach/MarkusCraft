# Phase 9 part D1 report – First enemies in single-player

Work in progress; completed in step 11.

## Step 1: nearest hostile camps on the bot's 12 worlds (AC1.3)

`npx vite-node scripts/campStats.ts --hostile` (generator 4, trees "Few"):

```text
world | nearest tier 1 | nearest tier 2 | hostile camps within 320
1 flat | 194 | 304 | 7
1 balanced | 194 | 304 | 7
1 hilly | 194 | 322 | 5
1337 flat | 191 | 329 | 5
1337 balanced | 191 | 329 | 6
1337 hilly | 191 | 329 | 4
42 flat | 214 | 308 | 9
42 balanced | 214 | 308 | 9
42 hilly | 214 | 308 | 7
2024 flat | 205 | 320 | 7
2024 balanced | 205 | 320 | 7
2024 hilly | 205 | 320 | 7
tier-1 camp within 320: 12 of 12
```

Every world has a tier-1 camp within `FIGHT_CAMP_RADIUS` (320): the fallback of plan 13 is not needed.
