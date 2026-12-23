# src/net/ — multiplayer: protocol, host and guest sessions

Pure core (Phase 6; see "Architecture invariants" in the root `CLAUDE.md`). Time reaches
`src/net/` as `nowMs`, randomness as bytes (`crypto.getRandomValues` in the shell). The
browser side (PeerJS, `Multiplayer`, build variables) is in `src/game/CLAUDE.md`.

## Files

- `transport.ts` (Connection, Signaling, RoomDirectory, Network), `memoryTransport.ts`
  (fake clock, seeded delays), `netTest.ts` (ids, messages and one run of the network test,
  candidate pair, texts), `protocol.ts` (messages, `encodeMessage`, validating decoders per
  direction, `validPose`), `roomCode.ts` (codes, peer ids, names, player keys)
- `snapshot.ts` (edits and states → snapshot parts → back, `worldHash`), `HostSession.ts` (the host:
  players, `applyAction` per player, relay, time of day; `local` is the host's own
  `Session`), `ClientSession.ts` (the guest: join, sync, pose, ping, reconnect; a
  `Session`), `interpolation.ts` (`PoseBuffer`, `RemoteRoster`), `authority.ts`
  (`FarReader`: blocks of chunks the host has not loaded)
- `breakTiming.ts` (`breakDueMs`: the grace for early breaks; `BreakClock`: break starts on
  the screen's clock), `traffic.ts` (`TrafficMeter`, `countedNetwork`: messages and bytes
  of a room's connections), `linkCounts.ts` (`LinkCounter`, `countingNetwork`: messages
  sent and handled per own and remote peer id in test mode, with wrapped and open
  connections: the specs' delivery barrier and its connection guard, Test 1c)

## Rooms (Phase 6 part B)

`Game.session` is a `LocalSession` in single-player, the host's `HostSession.local` while
hosting, or the guest's `ClientSession` (the swap: `src/game/CLAUDE.md`). The host's
world, mode and record go into `HostSession`; every action of every player (the host's
own too) goes through `applyAction` there, with the acting player's record and last pose
and a `FarReader` for chunks the host has not loaded. A guest applies only what the host
sends (`blocks`, `record`, `result`); it never checks actions itself.

**A guest's world is never saved** (the autosave writes nothing while `role` is `guest`,
no world lock; `Game.openGuestWorld` loads it with `loadWorld`, after a reconnect at the
player's own pose). The host keeps every guest's record, pose and movement mode
(`HostSession` `departed` and `guestEntries()`), saved with the world's meta
(`currentMeta` asks the room; closing the room hands them to `Game.keepGuests`); a
returning key gets them back in `welcome` (`moveMode` there, `fly` in `pose`), a new one
starts next to the host. The host relays poses from frames and from its message handlers
(at most every 50 ms) and answers pings. `HostSession`, `ClientSession` and `protocol.ts`
are a chunk of their own, loaded the first time a room is opened, joined or listed.

## Gathering together (Phase 6 part C)

While a room is open the action clock of every player, the host's own too, is the room clock
(`src/game/CLAUDE.md`; outside test mode the host's `performance.now()`); records' `breaking` from before the room is cleared. The screens
measure break progress on their own simulation clock: `BreakClock` (in `ClientSession`
and `HostLocalSession`) replaces a record's `breaking.startMs` with the screen's time of
the `startBreak`.

**The grace rule:** a `break` that reaches the host at most `NET_BREAK_GRACE_MS` (400)
before it is due is held (`breakDueMs`) and decided in the next message handler, `update`
or local action after the due time; the player's later actions wait behind it in order.
Earlier is `early`, as before; `Game` then starts the break over. `Game` sends one
`startBreak` or `break` at a time (`breakInFlight`, cleared by its answer or a new
session). More than `ACTION_RATE_LIMIT` (30) actions of a guest within one second are
refused `rate` (the host's own player has no limit). Every guest action reads blocks
through `FarReader` (reach, water, support, tools, stations within 5), also far from the
host. Smelting stays on the guest's screen.

## The figure in the protocol (Phase 6 part D)

`look` in `hello`, `welcome` and `joined`; `profile` (`name`, `look`; counts towards the
rate limit; the host applies the name suffix again and tells everyone, the sender too);
`busy` in `pose`, `fly` and `busy` in `poses`. The look is not saved with the world (every
`hello` brings it); a saved guest entry gets the new name. The figure itself:
`src/render/CLAUDE.md` and `src/player/CLAUDE.md`.

**Held light (Polish 4a):** `pose` carries `held` (0–15, the level of the light in the selected
slot, `HELD_LIGHT_DROP` applied) only when it changed (absent: unchanged), `poses` likewise per recipient; decoded strictly (an out-of-range
level is refused). It travels with the existing pose and a change of level alone sends one.

## Measure and harden (Phase 6 part E)

The network rows of F3 and the traffic numbers: `docs/architecture.md`, "Network overlay and
traffic".

## World options (Phase 7 part A)

`welcome` carries `options` next to `generatorVersion` (`null` for generator 1), validated
like the save; the guest checks the checksum with that generator and opens its world with
it, so a guest never sees another world than the host's. A mismatch is the join error
`terrain`. Builds that differ never meet (`hello` checks `build`).

Shared progress in rooms (Phase 8 part A2, Polish 2): `docs/architecture.md`, "Shared progress
in rooms".

Chests in rooms (Phase 8 part B3a: `chest`, `viewers`, derived loot): `docs/architecture.md`,
"Chests in rooms".

Creatures in rooms (Phase 9 part A2: `hostCreatures.ts`, `creatureBuffer.ts`, the message
`creatures`): `src/creatures/CLAUDE.md`, "Rooms".

Health in rooms (Phase 9 part B2: the host decides, `died`): `src/health/CLAUDE.md`, "Rooms".

Hunting in rooms (Phase 9 part C2: the host's look back, `hurt` rows): `src/hunting/CLAUDE.md`.

Enemies in rooms (Phase 9 part D2: strikes, the grace, early wind-up): `src/enemies/CLAUDE.md`.

Creature health in rooms (Polish 3: a health field on rows when it changed, `result.hit`):
`docs/combat-readout.md`.

The network test (Phase 6 part A): `docs/testing.md`, "Multiplayer".

**A join survives a closed channel (Fix Join 1):** a connection that closes before `ready`
without `bye` or `reject` is tried again on the same signaling (`JOIN_ATTEMPTS` in all, within
`JOIN_TIMEOUT_MS`; `joinRetries` counts them); the host replaces a member's channel at once when
the same peer id says `hello` again. Every attempt closed: `lost`; a room gone on a retry: `closed`.

**Test mode (Test 1c):** `timeouts: false` (`HostOptions`, `ClientOptions`, the rig) turns
off the heartbeat, join and stranger timeouts under a step clock; a closed transport is still
seen (`stepClock.test.ts`). The link counts never change the protocol.

Stories in rooms (Story rooms a: `welcome` `story` and `flags`, the message `flags`,
`result.sign`, `protected`, `storyNet.test.ts`; b: the shell, `e2e/mpStory.spec.ts`): the room rules
for writers in `docs/story-kit.md`, "Stories in rooms"; how it works in
`docs/story-internals.md`, "Story rooms".

Guarded shafts in rooms (Phase 9 part E2: delta rows, the dash's grace, early lunge rows):
`src/guards/CLAUDE.md`, "Rooms".

Resting in rooms (host message `rest`, records carry `respawn`): `docs/camp-details.md`. Appearing blocks,
the message `tell`, keepsakes, shared drops (Story 3 H1), Murklings and `SideWorld` (H2): `docs/story-3-details.md`.

Before changing the network layer read the "Decisions and deviations" of
`docs/phase-6a-report.md` to `docs/phase-6e-report.md` (protocol 6B, timed breaks 6C,
figure 6D, overlay 6E), for shared progress `docs/phase-8a2-report.md`.
