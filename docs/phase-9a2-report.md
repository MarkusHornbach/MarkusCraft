# Phase 9 part A2 report – Creatures in rooms

Plan: `docs/phase-9a-plan.md` (part 9A2, sections 6.11, 7 "9A2" and 10 "9A2"). Branch
`ccr-5c6c4c82-2uag01` (the session's branch), started from `main` with 9A1 merged (pull
request #51).

## What was built

- **The host decides** (6.11): `HostSession` takes the screen's sim (`HostOptions.creatures`)
  and owns it while the room is open. `src/net/hostCreatures.ts`: `HostCreatures` ticks it
  on the host's clock from `update` (frames, the 250 ms timer) and from the message
  handlers, with every member's pose; `HostCreatureWorld` is its `CreatureWorld` over the
  host's chunks and `FarReader` (new `FarReader.blocksOf` and `epoch`).
- **Protocol** (`protocol.ts`): the host message `creatures { tick, c, gone }`, its
  validating decoder, `welcome.creatures`, `hello.view` (the guest's render distance),
  `yawToByte` / `byteToYaw`.
- **Interest sets**: per guest, the creatures within `CREATURE_GUEST_RADIUS` that changed
  since its last send, at `CREATURE_SEND_HZ`.
- **The guest** (`src/net/creatureBuffer.ts`): `CreatureBuffer` in `ClientSession`,
  interpolated `CREATURE_INTERP_DELAY_MS` late, never simulating.
- **Wake budget** (`CreatureSim`): an optional `wakeCost` / `wakeBudget` of
  `CreatureWorld`; camps whose side-generated chunks would pass the budget wait.
  `CreatureSim.tick` steps one tick after its own last time, so the sim's time runs on
  unchanged when a room opens or closes.
- **The shell**: `CreatureShell.sync(world, room)` with the roles off (ticks in the loop),
  host (the room ticks it; drawn at `HostCreatures.fraction`), guest (drawn from the
  buffer, light from the guest's world). F3 on a guest: `Creatures 7 (host)`
  (`guestCreaturesRow`). `Multiplayer` passes the sim to the room and the render distance to
  `hello`.
- **Specs**: `e2e/mpAnimals.spec.ts` (new, last multiplayer shard); the 9A1 room check in
  `e2e/mpRooms.spec.ts` became "Phase 9A2 AC10.7".

## Acceptance criteria

| AC     | Where                                                                                                          |
| ------ | -------------------------------------------------------------------------------------------------------------- |
| AC10.1 | `src/net/creaturesNet.test.ts` (fields, lengths, duplicates, unknown species), `protocol.test.ts` (round trip) |
| AC10.2 | `creaturesNet.test.ts` (one host, three guests, 40 s)                                                          |
| AC10.3 | `creaturesNet.test.ts` (a camp about 310 from the host; the budget test)                                       |
| AC10.4 | `creaturesNet.test.ts` (Node, `TrafficMeter`)                                                                  |
| AC10.5 | `creaturesNet.test.ts` (late joiner, reconnect, the 2 s rule, closing)                                         |
| AC10.6 | `e2e/mpAnimals.spec.ts`; the mp specs run below                                                                |
| AC10.7 | `e2e/mpRooms.spec.ts` ("Phase 9A2 AC10.7"), `DebugOverlay.test.ts`                                             |

## Measured numbers (Node and Chromium in this container; never device evidence)

- **Accuracy (AC10.2):** 266 000 checks of three guests' drawn positions against the host's
  at the render point: median error 0.005 blocks, 99th percentile 0.20, **maximum 0.47**
  (limit 0.5). The largest errors are fleeing creatures that turn within one send interval
  (a turn shorter than 200 ms is cut). No creature missing after 1 s inside the radius, none
  drawn beyond radius + 8.
- **Far camp (AC10.3):** a Bramblebuck camp 220, −221 from the spawn of seed 1337
  (generator 1) next to a guest with render distance 5: full for 1 200 of 1 200 ticks, no
  rule broken, `FarReader` at most 7 chunks (limit 32).
- **Traffic (AC10.4):** four players moving as in `players`, 32 creatures in range of all
  (37 % not idle): the host sends **7.60 kB/s for creatures** (limit 8) and **19.60 kB/s in
  all** (limit 20), at 5 Hz and radius 48: no fallback was needed.

## Decisions and deviations

- **The host's screen's sim is the room's.** `Game` passes `CreatureShell.current` to
  `HostSession`; closing the room leaves the same object to the screen, so creatures and
  respawn timers go on. A host page with `animals=off` (every `test=1` page by default) has
  no sim: its room has no creatures, whatever its guests' pages say. A guest's own
  `animals=` does not matter; it draws what the host sends.
- **Sim time.** `CreatureSim.tick` advances the sim's own time by 50 ms (`CREATURE_TICK_MS`)
  instead of taking the game's simulation time, so respawn timers keep their meaning across
  the switch between the loop (single-player) and the host's wall clock (room). In a room
  the host's `__mc.step(n)` no longer advances creatures; they follow the wall clock.
- **Catch-up.** After a stall the host makes up at most `CREATURE_CATCH_UP_TICKS` (20, one
  second) and then skips ahead.
- **"Loaded on the guest who woke it"** is read as "within the render distance of any
  guest" (Chebyshev, the chunk manager's square), from `hello.view` sent once on joining; a
  later change of the render distance is not told (the host's view of it stays the
  joining value). `view` missing in `hello` (older test messages) counts as the minimum, 2.
- **FarReader budget.** A camp waits if the side-generated chunks of the awake camps plus
  its own (each over leash + 6) would pass `AUTHORITY_CACHE_CHUNKS − CREATURE_FAR_RESERVE`
  (32 − 8 = 24), so guests' actions keep room. Overlapping areas are counted twice
  (conservative). The view reads side chunks through its own small cache (no string keys
  per block), refreshed when `World.chunkEpoch` or `FarReader.epoch` changes.
- **Interest sets** use horizontal distance, enter at 48 and leave at 52
  (`CREATURE_GUEST_SLACK` 4): no flicker at the edge, and still inside radius + 8.
- **"Not refreshed for 2 s".** The host sends only changes, so a standing creature is not
  repeated. Instead every `creatures` message confirms the whole interest set (the channel
  is ordered and reliable; leaving is explicit in `gone`), and the host sends an empty
  message at least every second (`CREATURE_KEEPALIVE_MS`) while the set is not empty. The
  guest drops what no message confirmed for 2 s. A first version resent unchanged
  creatures every second instead: 9.8 kB/s for creatures, above the limit.
- **Time on the guest.** Positions are placed by the host's tick (`tick × 50 ms` plus the
  smallest delay seen, which creeps up by 1 ms per message and jumps after a host stall),
  not by their arrival; a creature that was not sent for longer than 1.5 send intervals
  gets a hold point one send before its new position; a creature new to the guest is
  shown once the render point reaches its first position (else it would run 300 ms ahead).
- **Head yaw** is not sent; guests draw the head straight. The brain state travels for the
  test API (and 9C); the gait comes from the drawn movement, as on the host.
- **Ids** in the message are the full creature ids (up to about 2⁴⁹ for test camps); the
  decoder accepts any safe integer.
- **Constants** added: `CREATURE_SEND_HZ` 5, `CREATURE_GUEST_RADIUS` 48,
  `CREATURE_GUEST_SLACK` 4, `CREATURE_INTERP_DELAY_MS` 300, `CREATURE_GUEST_TIMEOUT_MS`
  2 000, `CREATURE_KEEPALIVE_MS` 1 000, `CREATURE_FAR_RESERVE` 8,
  `CREATURE_CATCH_UP_TICKS` 20. Feel values (no device test): the interpolation delay and
  the send rate, as the plan proposed.

## Tests changed on purpose

- `src/net/protocol.test.ts`: the round-trip lists gain `hello.view`, `welcome.creatures`
  and two `creatures` messages (the protocol changed).
- `e2e/mpRooms.spec.ts`: the 9A1 check "a room shows no creatures" (AC6.4) is replaced by
  AC10.7, as the plan says.
- `e2e/shards.json`: `mpAnimals.spec.ts` in the last multiplayer shard.

## Browser specs run in this container

`MC_CONTAINER_GPU_STALL=1`, alone: every `mp*.spec.ts` (13 files, `mpAnimals.spec.ts`
new), `e2e/animals.spec.ts` and `e2e/bench.spec.ts`: all passed. One run of
`mpRooms.spec.ts` "Phase 6 AC5.5" (the time of day) failed while this session ran lint
and a unit test beside it (the rule in `e2e/CLAUDE.md`: run the browser suite alone); run
alone twice it passed. No reference screenshot changed or was added (none in 9A2). Hard
rule 1: no third-party asset or protected name was added.

## Known issues

- The traffic is close to both limits (7.6 of 8, 19.6 of 20) in the plan's scenario. More
  moving creatures (a herd fleeing from four players) would pass them; the plan's fallbacks
  (4 Hz, 3 Hz, radius 32, then 5 cm and decimetres) are one constant each.
- A guest's render distance changed during the session is not told to the host.
- Fleeing creatures that turn within 200 ms are drawn with the corner cut (at most about
  half a block).

## For the Pi side

The room protocol changed (`creatures`, `welcome.creatures`, `hello.view`): host and guests
need the same build, which the build id ensures. No new build variables, packages, lazy
chunks or signaling requests; no save format or generator change. A rollback loses nothing
(creatures are never saved).

## Device tests

None added (testing principle).

## Suggestions for 9B and later

- 9C's hunting action can target a creature by its id as received; the host's sim has
  `remove(id, 'killed')`.
- If traffic grows (more species, larger groups), the cheapest step is the send rate
  (`CREATURE_SEND_HZ`), then sending species only with a creature's first entry.
