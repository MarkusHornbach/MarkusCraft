# Phase 9 part C1 report – Hunting in single-player

Plan: `docs/phase-9c-plan.md` (part 9C1). Branch `ccr-5f31d540-fxhdro` (the session's
branch), started from `main` with the plan merged.

## Step 1: measured first

**Camps on the bot's 12 worlds (AC6.1)**, `npx vite-node scripts/campStats.ts --bot`
(generator 4, trees "Few"; horizontal distance from the spawn to the camp's centre):

| World         | Nearest Tufthop | Nearest Bramblebuck (≤ 256) |
| ------------- | --------------- | --------------------------- |
| 1 flat        | 12              | 49                          |
| 1 balanced    | 12              | 49                          |
| 1 hilly       | 12              | none (nearest 260)          |
| 1337 flat     | 12              | 108                         |
| 1337 balanced | 12              | 108                         |
| 1337 hilly    | 16              | 130                         |
| 42 flat       | 12              | 108                         |
| 42 balanced   | 12              | 108                         |
| 42 hilly      | 12              | 108                         |
| 2024 flat     | 12              | 69                          |
| 2024 balanced | 12              | 166                         |
| 2024 hilly    | 12              | 166                         |

11 of 12 worlds have both species within 256. Seed 1 hilly's nearest Bramblebuck camp lies
260 from the spawn, so the plan's fallback (section 13) applies to that world only.

**An unknown block id in a chunk record:** `decodeChunk` accepts every id 0–255, and the
block lookup arrays (`BLOCK_SOLID`, `BLOCK_RENDER`, … sized 256) treat an id without a row
as air (not solid, not drawn, replaceable, opacity 0). So an older build loads a world with
the tuft block (21): the world is not "damaged", and the tuft blocks behave like air there
(invisible, walk-through, placeable over). No gap to fix.
