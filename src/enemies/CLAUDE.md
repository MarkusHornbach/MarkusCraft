# src/enemies/ — hostile creatures (Phase 9 part D)

Pure core (root `CLAUDE.md`, "Architecture invariants"): no `three`, `peerjs` or DOM, no
`Math.random` / `Date.now`; tested in Node, in the coverage scope. Plan:
`docs/phase-9d-plan.md`; decisions: `docs/phase-9d1-report.md`. The feel values
("Gentle") are the constants under "First enemies" in `src/game/config.ts`.

## Files

- `tiers.ts`: `tierOf(ring)`, `TIER_STATS`, `HOSTILE_ZONE` (26)
- `hostileCamps.ts`: `HostileGrid`, hostile camp ids

## Tiers

One species entry (species 3 Snarlstump, `src/creatures/species.ts`) in two strengths:
the camp's tier is `tierOf(ring)`, 1 in ring 1, 2 in ring 2 and beyond; test camps name
theirs (default 1). Animals have tier 1 and nothing reads it.

## Hostile camps

Their own grid of `HOSTILE_CAMP_CELL` (96) at `HOSTILE_CAMP_CHANCE` (0.6), the centre
hashed in the cell (`deriveSeed(seed, SALT_HOSTILE_CAMPS)`). A candidate is a camp in ring
≥ 1, on habitat `open` (the common camp checks of `src/creatures/habitat.ts` only), more
than `HOSTILE_CAMP_SPACING` (24) from every animal camp's centre (the spawn camp
included); species: the weighted hashed pick among the hostile species that fit; count:
the hashed group size. The animal grid never picks a hostile species. Ids
`2⁴³ + (cx + 2²⁰) · 2²¹ + (cz + 2²⁰)`, between the animal grid's and the test camps'.
`CampPlanner.campsIn` returns animal camps, then hostile ones; `animalCampsIn` the former
only. `campChecksum` covers the animal camps (`CAMP_CHECKSUMS_1337` unchanged by 9D);
`hostileCampChecksum` (with tiers) pins seed 1337's hostile camps within 448
(`HOSTILE_CHECKSUMS_1337`, `hostileCamps.test.ts`). `scripts/campStats.ts --hostile`
prints the nearest camp per tier on the bot's 12 worlds.
