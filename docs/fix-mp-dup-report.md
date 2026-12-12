# Fix: a host wraps one guest's data channel twice

The first step of the revised Test 1c2 (owner's choice from the exit statement of
`docs/test-1c1-report.md`, 2026-12-12): the transport fix, its unit test and the
re-measurement of the three pilots that failed with it. The migration of the other room
specs onto the barrier is 1c2's rest and not part of this fix.

## Nightly state found at the start

Issue #70 (2026-12-12 07:14 UTC, `652c253`) is the run that 1c1 classified: its red tier is
the quarantine × repeat of the first 1c1 attempt's branch (`gamepadMenus` AC3.7), not a
regression on `main`; the candidates are the 1a entries that 1c1 handled or made
`@nightly`. No new entry. `perf-run`: latest #37, all green.

## The bug

`src/game/peerTransport.ts` handed an incoming `DataConnection` to `onConnection` from its
`open` event. In about 2 % of joins in CI that event fired twice for one channel (1c1 runs
#6 and #8: the host's link counts showed `connections: 2` for the guest, the guest 1). Each
`PeerConnection` wrapper listens to the channel's `data`, so the host's session handled every
message of that guest twice: a guest's actions could be applied twice.

## What was built

- `PeerSignaling` keeps a `WeakSet` of the incoming channels it has accepted; a repeated
  `open`, or a repeated `connection` event for the same channel, is ignored. Outgoing
  channels already settled once (`connect`'s `finish`).
- `src/game/peerTransport.test.ts` fakes `peerjs` (`vi.mock`): a channel whose `open` fires
  twice gives one connection and delivers a message once; a channel announced twice gives
  one; two guests give two. The first two fail without the fix (2 connections).
- `mpHealth` AC9.8/AC9.9 and `mpGathering` AC9.7 are back in the gate (1c1 had tagged them
  `@nightly` as its fallback exit for this bug). Their rig tests in `healthNet.test.ts` and
  `gatheringNet.test.ts` stay.

## Measurement

`.github/workflows/repeat.yml`, no retries, quarantine off:

| Run | Tests × repeat                                    | Commit    | Result           |
| --- | ------------------------------------------------- | --------- | ---------------- |
| #8  | (1c1, before the fix) the three pilots × 50       | `eb94bf3` | 3 failures / 150 |
| #9  | `mpHealth` AC9.8/AC9.9, `mpGathering` AC9.7, × 50 | `54bb5d7` | 0 failures / 150 |
|     | and `mpRooms` AC7.3 × 50, 10 shards, 11.5 min     |           |                  |

Run id #9: 48987380799. Each test 50/50. At the old rate (about 2 % of joins), 150 clean
runs had a chance of 0.98^150 ≈ 5 %, so the fix is very likely what closed it; the nightly's
flake history will show the rest. Locally (cloud container, `MC_CONTAINER_GPU_STALL=1`):
`netTest`, `mpHealth`, `mpGathering`, `mpRooms` 28/28. `npm run check` and `npm run build`
pass.

## Decisions and deviations

- **The two pilots were untagged before the measurement**, in their own commit: `repeat.yml`
  runs without `MC_NIGHTLY=1`, so a `@nightly` test would have run 0 times. The measured
  commit has the code and specs this pull request proposes (only docs follow it).
- **Guard by channel, not by a flag per handler**, so a repeated `connection` event for the
  same channel is covered too; why PeerJS repeats `open` was not found (not reproduced
  locally, 1c1 also not in 40 local joins).
- **A fix report, not a 1c2 report:** the migration stays 1c2's; its plan was revised with
  the owner in the same pull request (`docs/test-1c-plan.md`, decisions 7–10).

## Known issues

- The 8 room entries of the quarantine wait for 1c2's migration; the revised 1c2 is planned
  in `docs/test-1c-plan.md` (revision after 1c1: decisions 7–10, the connection guard).

## Suggestions for 1c2

- Start from the measured state: the barrier plus one wrapper per channel. The `connections`
  field of `__mc.net.links` stays the quick check for a doubled wrapper.

## For the Pi side

Nothing: no build variable, protocol or preview change.
