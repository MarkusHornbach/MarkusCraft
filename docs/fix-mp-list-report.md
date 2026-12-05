# Fix: the flaky player list of `mpMenus.spec.ts` AC7.4

A test fix, not a game phase. `e2e/mpMenus.spec.ts` "Phase 6 AC7.4, AC7.6: the player list
follows joins and leaves; "Leave world"" failed now and then in CI shard `e2e-mp (1/3)` and
passed on a re-run.

## Seen

- PR #66 (run 47563458900, attempt 1): `untilList` on the host expected
  `["Ada (host) (you)", "Bo", "Cy"]` and saw `["Ada (host) (you)", "Cy", "Bo"]` for the whole
  2 s. The step timings of the blob report: Cy's `openTestPlayer` waited 7.3 s for its
  world, its `joinRoom` 6.0 s (Bo's join had taken 2.8 s).
- `main` (run 47545251548, job 145752723074): the same test failed one line earlier: Cy's
  `joinRoom` threw "The host closed the world." (the join's connection closed).

## How the list is ordered

The pause menu's "Playing together" list (`src/ui/RoomPanel.ts`) shows `Multiplayer.players`
(`src/game/multiplayer.ts`) unchanged. On the host that is `HostSession.players()`, the
members map in insertion order; on a guest its own entry and the roster, sorted by id. Ids
come from `HostSession.nextId`, which only grows, and a member is inserted when it is
admitted. So both sides show the order of admission, which is join order. No plan or doc
promises an order beyond that (Phase 6 plan, pause menu and AC7.4: names, "(host)",
"(you)", following joins and leaves); the "Decisions and deviations" of the 6A and 6B
reports say nothing about it.

## Cause

Bo can only be listed after Cy if Bo got a higher id than Cy, and a guest gets a new id
only by being admitted again: the host dropped Bo (`HEARTBEAT_TIMEOUT_MS`, 5 s without a
message, or a stale duplicate key) and Bo's `ClientSession` reconnected within its window
as a new member. That fits the timings: Cy's page generated a world (7.3 s) and then
loaded the guest world (6 s) while the host and Bo were in a room, on a 4-core runner with
software WebGL in every page. The `main` failure is the same overload hitting Cy's own join.
The order rule itself is deterministic; the test's unstated precondition (nobody drops
between the joins) was not.

## Fix

The test opens Cy's page (`openTestPlayer`, the world generation) before the host opens
the room, so the longest load happens while nobody's heartbeat counts. Every check is
unchanged: the same lists in the same order, on the host and on Bo, within 2 s.

The order rule is now written down in `src/game/CLAUDE.md` ("Rooms in the shell"), and
the hint about heavy pages in `e2e/CLAUDE.md` ("Tests with several game pages").

## Decisions and deviations

- **The order stays admission order** (the owner's choice in this session). Sorting by colour
  slot instead was considered: it changes product behaviour without a plan, a guest
  dropped before the next one is admitted would still move, and it does not help with the
  "host closed" join failure.
- Cy's join itself (the guest world, 6 s on CI) still happens inside the room; that load is
  what the test is about and cannot move. If the test still fails in CI, the next step is
  to check (not verified here) whether a starved host page can drop a guest whose messages
  are still waiting in its task queue when the 250 ms timer runs `HostSession.update`.

## Verification

In this cloud container: `npm run check` and `npm run build` pass;
`MC_CONTAINER_GPU_STALL=1 npx playwright test e2e/mpMenus.spec.ts` alone: 14 of 14 passed
(AC7.4 in 26.9 s). The failure never showed locally, so whether the fix holds is decided in
CI.
