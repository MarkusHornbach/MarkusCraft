# Trial 1a report: the yard, rough (plates, appearing blocks, named cells)

Plan: `docs/trial-1-plan.md`, part 1a. Branch `claude/relaxed-wozniak-mvb26k`. The planning session
opened no pull request of its own, so this one also carries the plan and the storybook's documents.

## What was built

- **Named cells** (`StoryArea.open`): cells of a protected area where listed blocks (`'any'`: every
  block) may be placed and taken again. `protectedAt` takes the edit asked for (`CellEdit`).
- **The plate** (block 30, tile 35, "Stone plate", an unbreakable item like the wardstones) and the
  world leaf `{ pressed: '<marker>' }`: a solid block above it, or any player's feet on it.
- **Appearing blocks** (`Story.appearing`, `src/story/appearing.ts`): the session sets them after a
  settle; the first look after a load brings every cell in line, also in unloaded chunks.
- **Story rules** (`Story.rules`, first field `regenIntervalMs`), alone and on a room's host.
- **Story 3's modules** (`src/story/story3/`): the site, the body rules, the Works with the Waygate's
  floor and the Count Yard, the unlisted story `story-3-trial`.
- **The bot** presses plates (it fetches blocks outside the zone) and frees them.
- **Lab:** `plates` (the neutral story `kit-plates`), `trial-yard`.
- How it works: `docs/story-internals.md`, "Plates, open cells and appearing blocks"; how to write
  it: `docs/story-kit.md`.

## Acceptance criteria

| AC    | Result | Where                                                                                     |
| ----- | ------ | ----------------------------------------------------------------------------------------- |
| AC1.1 | met    | `src/actions/plates.test.ts`, `e2e/plates.spec.ts`                                        |
| AC1.2 | met    | the same; the stone changes in the same story step (one of 60 a second)                   |
| AC1.3 | met    | `src/story/story3/works.test.ts` (512 patterns), `plates.test.ts`, `e2e/plates.spec.ts`   |
| AC1.4 | met    | `plates.test.ts` (unloaded chunk, waiting for a player), `e2e/plates.spec.ts`             |
| AC1.5 | met    | every older checksum in `src/testing/terrainChecksum.ts` and every save test is unchanged |
| AC1.6 | met    | `src/bot/story.slow.test.ts` (both stories, light 0)                                      |

## Decisions and deviations

- **"Two steps apart"** is read as two free floor cells between two plates (a plate every third cell).
- **What presses:** feet at most 0.05 above the plate (`PLATE_FOOT_HEIGHT`), so a jump over it does
  not count; creatures do not press. The feet's position is enough, no new field in the room protocol.
- **A block may be taken only if it was placed** (the cell is an edit), so an open cell never lets a
  player break what the template has there.
- **The gate and the yard are two templates.** One would need 40 markers and the limit is 32; the
  limit stayed, since a test pins it. Both have a fixed height, so their floors lie level.
- **The protected zone covers the gate too**, five blocks round both templates up to the sky.
- **The well's stone has no text yet** ("Nothing is written here."): the texts come in 1f. The same
  goes for the hints and the slate that answers the first pressed plate.
- **The plates also work while the stumps live.** The storybook wants them dead first; that needs the
  closed ground of 1b (`campBeaten`).
- **The book has one task**, "Open the yard door", 50 XP. The full small book is 1f.
- **Appearing blocks are judged once a step after the triggers.** One that reads a flag a trigger just
  set follows in the same step.
- **The yard's outside is untouched:** trees stand against the wall and the gate. The wall and ground of
  the whole Works are 1e.
- **The bot's world hands its edits to the session only in stories with open cells:** with them placed
  leaves would stay on felled trees, which older bot runs never saw.

## Changed expectations of existing tests

Only lists that pin a table's length or content: `blocks.test.ts` (ids, names, flags, counts),
`lightRules.test.ts`, `items.test.ts`, `hardness.test.ts` (22 × 51 pairs), `textureChecksums.test.ts` (36 tiles; tiles 0–34
have the old checksum 890113449), `story.test.ts` (two stories more), `inventoryScreen.spec.ts` (palette
names), `devPanel.spec.ts` (101 buttons), `story.spec.ts` (two names more in the developer's list), and the
reference `palette.png` (one block more).

## The nightly at the start

Issue "Nightly status": its commit was `main`'s head, so no run was dispatched. One test was red,
`e2e/mpFigure.spec.ts` AC12.4 (246 of 240 s on a docs-only commit): now in quarantine with that cause.
`e2e/mpMenus.spec.ts` AC7.14 stays in quarantine from Test 2b.

## Feel values chosen as constants

`PLATE_FOOT_HEIGHT` 0.05, `STORY3_REGEN_INTERVAL_MS` 120 000 (storybook section 10); in `works.ts` the
plates' spacing 3, the walls' height 5 and the yard's inside of 15 by 15.

## What a room will need

- **The host does not set appearing blocks yet:** the condition `pressed` already reads every member's
  feet and blocks far away, and the flag is set, but the stones stay dark and the door shut until the
  world is played alone again (then they come right). The host has to call `StoryRunner.appear` after a
  settle, send the changes as an ordinary `blocks` message and let blocks wait for every member.
- A guest's screen does not know open cells: it still shows "Protected area" there. The host decides
  rightly either way.
- The regeneration interval already comes from the story on the host.

## Known issues

- The lamps in the gate's floor lie side by side and run into each other when seen flat; 1h looks at it.

## Suggestions for 1b

- The closed ground can use the marker `yard.inner`; add `campBeaten` to `MORNING_COUNT_PRESSED` and to the
  panel's stones.
- The yard's template has one marker left; new places go into a template of their own.

## For the Pi side

Nothing: no change of the storage protocol, the save format or the build variables.
