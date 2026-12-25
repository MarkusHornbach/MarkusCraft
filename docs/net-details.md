# Multiplayer: details moved out of `src/net/CLAUDE.md`

How some things in `src/net/` work inside.

## The figure in the protocol (Phase 6 part D)

`look` in `hello`, `welcome` and `joined`; `profile` (`name`, `look`; counts towards the
rate limit; the host applies the name suffix again and tells everyone, the sender too);
`busy` in `pose`, `fly` and `busy` in `poses`. The look is not saved with the world (every
`hello` brings it); a saved guest entry gets the new name. The figure itself:
`src/render/CLAUDE.md` and `src/player/CLAUDE.md`.

**Held light (Polish 4a):** `pose` carries `held` (0–15, the level of the light in the selected
slot, `HELD_LIGHT_DROP` applied) only when it changed (absent: unchanged), `poses` likewise per recipient; decoded strictly (an out-of-range
level is refused). It travels with the existing pose and a change of level alone sends one.

## World options (Phase 7 part A)

`welcome` carries `options` next to `generatorVersion` (`null` for generator 1), validated
like the save; the guest checks the checksum with that generator and opens its world with
it, so a guest never sees another world than the host's. A mismatch is the join error
`terrain`. Builds that differ never meet (`hello` checks `build`).

## Joining

**A join survives a closed channel (Fix Join 1):** a connection that closes before `ready`
without `bye` or `reject` is tried again on the same signaling (`JOIN_ATTEMPTS` in all, within
`JOIN_TIMEOUT_MS`; `joinRetries` counts them); the host replaces a member's channel at once when
the same peer id says `hello` again. Every attempt closed: `lost`; a room gone on a retry: `closed`.

## Test mode

**Test mode (Test 1c):** `timeouts: false` (`HostOptions`, `ClientOptions`, the rig) turns
off the heartbeat, join and stranger timeouts under a step clock; a closed transport is still
seen (`stepClock.test.ts`). The link counts never change the protocol.

## Pose relay

The host relays poses from frames and from its message handlers (at most every 50 ms) and answers pings.
