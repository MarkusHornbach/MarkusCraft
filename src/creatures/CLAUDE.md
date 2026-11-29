# src/creatures/ — creatures, camps, species (Phase 9 part A)

Pure core (root `CLAUDE.md`, "Architecture invariants"): no `three`, `peerjs` or DOM, no
`Math.random` / `Date.now`; tested in Node, in the coverage scope. Plan:
`docs/phase-9a-plan.md`.

## Files

- `species.ts`: the species table (append-only ids: 1 Tufthop, 2 Bramblebuck), spawn
  conditions, rings
