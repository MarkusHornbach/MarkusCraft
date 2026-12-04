# src/guards/ — guarded shafts, the Cragkeeper (Phase 9 part E)

Pure core (root `CLAUDE.md`, "Architecture invariants"): no `three`, `peerjs` or DOM, no
`Math.random` / `Date.now`; tested in Node, in the coverage scope. Plan:
`docs/phase-9e-plan.md`; decisions: `docs/phase-9e1-report.md`. The feel values are the
constants under "Guarded shafts" in `src/game/config.ts`.

## Files

- `guardCamps.ts`: `GuardGrid` (one camp per generator-4 grid shaft in ring ≥ 1), ids,
  `hasGuards`; `chamber.ts`: `GuardSite`, `guardHome`, `inChamber`, `detourAround`;
  `stats.ts`: `CRAG_STATS`, `fightStats`; `lunge.ts`: `lungeWanted`, `startTelegraph`,
  `stepLunge`
- Tests: `guardCamps.test.ts` (AC1.2, AC1.3), `guard.test.ts` (AC2.1–AC2.6, AC10.3),
  `guards.slow.test.ts` (confinement AC2.4, the soak); helpers `src/testing/guardWorlds.ts`
