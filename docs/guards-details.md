# Guard details (moved from `src/guards/CLAUDE.md`)

Sections of the guarded shafts' rules that did not fit their nested file (Story 2a, docs room).

## Rooms (Phase 9 part E2)

Decisions: `docs/phase-9e2-report.md`. Creature rows are deltas since 9E2
(`docs/architecture.md`, "Network overlay and traffic"). Guard camps wake in rooms; every
member is a target as in 9D2 (`src/enemies/CLAUDE.md`, "Rooms"); `setGuards` stays for
tests. **Strikes:** a strike whose creature is `dazed` in its tick is a dash
(`HeldStrike.lunge`). On a guest it is held for `STRIKE_GRACE_MS` (150) like a slam and
misses if a pose arriving in the window has a box gap > `CRAG_LUNGE_HIT_GAP` or `|dy|` >
`CRAG_STRIKE_DY` to the dazed guard; a slam's height is the creature's `fight.strikeDy`.
The host's own player is struck at once. **Early rows:** entering `telegraph`, `lunge` or
`dazed` is sent at once (9D2's urgent rounds). The guest (`guestLunge.ts`) draws from each
row's arrival: the crouch, gliding to the planted place within `CREATURE_EARLY_GLIDE_MS`;
the dash along the facing at `CRAG_LUNGE_SPEED` (at most `CRAG_LUNGE_MAX`), on the line to
the `dazed` row's position once known; the slump from the drawn end; its late drawing takes
over at the `dazed` row. Salve moss is the existing `eat`. Measured: telegraph drawn 790 ms
before a tier-1 dash (100 ms each way, AC12.4); with 4 guards creatures 5.78 kB/s, all
16.99 (AC12.6).
