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
  of a room's connections)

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
(`src/game/CLAUDE.md`); records' `breaking` from before the room is cleared. The screens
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

## Measure and harden (Phase 6 part E)

The network rows of F3 and the traffic numbers: `docs/architecture.md`, "Network overlay and
traffic".

## World options (Phase 7 part A)

`welcome` carries `options` next to `generatorVersion` (`null` for generator 1), validated
like the save; the guest checks the checksum with that generator and opens its world with
it, so a guest never sees another world than the host's. A mismatch is the join error
`terrain`. Builds that differ never meet (`hello` checks `build`).

## Shared progress (Phase 8 part A2)

In an Adventure room the task book belongs to the host: `HostSession` holds it (from
`HostOptions.progress` when the room opens), runs `eventsOf` and `stepProgress` for every
accepted action of every player and for every pose (a guest's from `pose`, its own from
`HostLocalSession.notePose`), with everyone in the room `present`. Progress ids are
`local` for the screen's own player and the member id for guests, so `noticeTexts` works
unchanged; finished tasks carry `by`, the actor's name. XP, finds and crafts live in the
records and so in the guest entries. `welcome` carries `progress`; the host message
`progress { progress, done: [{ task, by }] }` goes to every guest when the book changes,
before the changed records (at most one per action; a pose that completes nothing sends
nothing). `ClientSession` reports it through `onProgress` (`outcomesOfBook`) and derives
its own level-ups and first finds from its records (`outcomesOfRecord`). Each player's
`craft` is locked by its own level. With four players placing twice a second, every place
changing the book, the host sends about 16.5 kB/s (AC8.6, limit 20). Polish 2: records
carry `track`; a guest's `track` is an action like any other (it counts towards `rate`),
kept in its guest entry.

## Chests in rooms (Phase 8 part B3a)

Snapshot parts carry `states` (`[cx, cz, index, kind, slots]`, as in a chunk record) after
the edits, a state never split (`splitSnapshot`, `joinStates`); `worldHash(edits, states)`
covers them. The host sets an action's states after its blocks and sends every guest
`chest { x, y, z, slots }` (only changed slots, count 0 empties) or `{ …, gone: true }`,
after `blocks`, before `record`s; the guest patches its stored state (or an empty chest),
`onStates`. Both diff against `World.stateFor` (stored, else derived): an untouched loot
chest of generator 4 is the derived loot on both sides (Phase 8 part B3b). `FarReader.getState` reads chests the host has not loaded. **Viewers:** the
host keeps every player's open chest (`openChest` / `closeChest`, counted for `rate`) and
sends `viewers { x, y, z, ids }` to each of its viewers when the set changes (open, close,
leave); a broken chest's viewers get `ids: []` (`onViewers`). `result.notices` takes up to 32. Four moving players, each guest moving twice a second in one chest: 14.4 kB/s from the
host (AC3.5, limit 20).

Creatures in rooms (Phase 9 part A2: `hostCreatures.ts`, `creatureBuffer.ts`, the message
`creatures`): `src/creatures/CLAUDE.md`, "Rooms".

Health in rooms (Phase 9 part B2: the host decides, `died`): `src/health/CLAUDE.md`, "Rooms".

Hunting in rooms (Phase 9 part C2: the host's look back, `hurt` rows): `src/hunting/CLAUDE.md`.

Enemies in rooms (Phase 9 part D2: strikes, the grace, early wind-up): `src/enemies/CLAUDE.md`.

The network test (Phase 6 part A): `docs/testing.md`, "Multiplayer".

Guarded shafts in rooms (Phase 9 part E2: delta rows, the dash's grace, early lunge rows):
`src/guards/CLAUDE.md`, "Rooms".

Before changing the network layer read the "Decisions and deviations" of
`docs/phase-6a-report.md` to `docs/phase-6e-report.md` (protocol 6B, timed breaks 6C,
figure 6D, overlay 6E), for shared progress `docs/phase-8a2-report.md`.
