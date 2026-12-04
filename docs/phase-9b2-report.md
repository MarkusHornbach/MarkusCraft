# Phase 9 part B2 report – Health in rooms

Plan: `docs/phase-9b-plan.md` (part 9B2, section 6.12). Branch `ccr-3a11a5fa-41isc6` (the
session's branch), started from `main` with 9B1 merged.

## What was built

- **The host decides** (`src/net/HostSession.ts`): every member, the host's own player
  too, has `Vitals`; a guest's `hurt` is applied with its record and vitals on the host's
  clock, after the plausibility checks (a fall capped by the member's poses, at most one
  drowning tick per interval). `hostVitals` / `vitalsOf` read them.
- **Regeneration** on the host's clock in `HostSession.update` for everyone below full; a
  changed record is the usual `record` message (the host's own: `onPlayer`).
- **Death in rooms:** `result.death` in the protocol, the new host message `died { id,
cause }` to everyone else, the host's own notice (`PeerEvent` `died`), the room notice
  "Anna fell too far" (`roomDeathText`; "Anna died" for an unknown cause).
- **The damage entry for 9C–9E:** `HostSession.damage(id, { cause, amount })` and
  `LocalSession.damage(...)`; the victim learns its death by the new optional
  `SessionListener.onDeath` (a guest by `died` with its own id).
- **Handing over the vitals:** the host's single-player vitals go into the room and come
  back on close, moved between the simulation clock and the room's wall clock
  (`shiftVitals`); `LocalSession` takes vitals in its constructor.
- **The screen** (`Game`): measurements, `hurt`, the void rule and the death state now run
  in rooms as in single-player (`healthActive` = `healthShown`); a guest sends its landing
  pose before the `hurt` (`Multiplayer.sendPoseNow`, `ClientSession.setPose(..., force)`);
  in a room the flash comes from a record whose health fell.
- `src/health/peakWindow.ts` (`PeakWindow`), the constants `NET_FALL_WINDOW_MS`,
  `NET_FALL_MARGIN`, `NET_DROWN_SLACK_MS` in `src/game/config.ts`.
- **Specs:** `src/net/healthNet.test.ts`, `src/health/peakWindow.test.ts`, two tests in
  `src/actions/hurt.test.ts`, `e2e/mpHealth.spec.ts` (last multiplayer shard).

## Acceptance criteria

| AC    | Where                                                                                    |
| ----- | ---------------------------------------------------------------------------------------- |
| AC9.1 | `src/net/healthNet.test.ts` (applied with the member's vitals, the cap, drowning, junk)  |
| AC9.2 | `healthNet.test.ts` (10 → 20 in delay + 10 intervals ± 250 ms, 10 records; the host)     |
| AC9.3 | `healthNet.test.ts` (guest and host deaths, `died`, late tick, snap), `mpHealth.spec.ts` |
| AC9.4 | `healthNet.test.ts` (`HostSession.damage`), `hurt.test.ts` (`LocalSession.damage`)       |
| AC9.5 | `healthNet.test.ts` (guest entry, return, reconnect in the overlay, host vitals)         |
| AC9.6 | `healthNet.test.ts` (`died` and `result.death` decoding, the generic text)               |
| AC9.7 | `healthNet.test.ts` (`TrafficMeter`, below)                                              |
| AC9.8 | `e2e/mpHealth.spec.ts`                                                                   |
| AC9.9 | `e2e/mpHealth.spec.ts` (a guest's fall of 10 takes 6); 9B1's AC7.4 test removed          |

## Measured

**Traffic (AC9.7):** host and three guests, everyone set to 1 point; for 60 s of the fake
clock each guest sends a drowning tick every 2 s while the host regenerates. Compared with
the same room without health, health adds **0.53 kB/s** in and out together (limit 1).
The guests' ticks keep them dying and respawning (`record`, `result`, `died`), which is
more traffic than regeneration alone: one `record` of about 400 bytes per member per
`REGEN_INTERVAL_MS`.

## Decisions and deviations

- **The landing pose goes first.** The cap reads the member's current pose, but `Game`
  sends poses from the frame before the simulation steps and at most 20 times a second,
  so the host would see a pose from mid-fall and cut the damage. The guest's screen
  therefore sends its pose past the send rate just before a `hurt fall`
  (`Multiplayer.sendPoseNow`). Poses and actions share one ordered channel.
- **The window of the cap** is kept in buckets of one second (`PeakWindow`, no allocation
  per pose), so "the last 10 s" is 10 to 11 s. The member's pose at joining counts too.
  The host's own player is not checked (like the rate limit).
- **A refused drowning tick** answers `invalid` and does not move the interval. A fall is
  capped, never refused.
- **The victim of `HostSession.damage`** has no result, so it learns its death from
  `died` with its own id (guests) or `onDeath` (the host's screen, `LocalSession`). For a
  `hurt` the dying guest gets `death` in its result and no `died`.
- **The test cause:** no cause was added to `DamageCause` for tests (the union is
  append-only and travels in messages); the damage entry is tested with the existing
  causes and amounts a `hurt` never gives (5, 99, 30).
- **The flash in rooms** follows the records: on any screen in a room, a reported record
  whose health is lower than the one before flashes and shakes the hearts; a death flashes
  when the overlay starts. Single-player keeps the 9B1 rule (an accepted `hurt` that
  changed the record). Switching sessions is never a hit.
- **The vitals' clocks.** The single-player session counts in simulation time, the room in
  `performance.now()`. Opening and closing a room moves every time of the vitals by the
  difference of the two clocks at that moment (`shiftVitals`), so protection and
  regeneration go on where they were.
- **A page with `health=off`** never starts the overlay, even if a host with health on
  decides a death for it (its record is full again; it stays where it is).
- **Regeneration in the browser spec** runs on the host's wall clock, so
  `e2e/mpHealth.spec.ts` waits for the first point (about 7 s) instead of the full
  regeneration; the full curve is checked in Node (AC9.2).
- **The host's protection after its own death** is checked in Node only: in the browser
  the steps of the overlay take no wall-clock time, so a check right after the respawn
  would depend on the machine's speed.

## Unit tests changed

`src/actions/hurt.test.ts` (two tests added, its helper records `onDeath`),
`src/testing/netRig.ts` (`hostVitals`, `hostDeaths`, the guests' `deaths` and `records`).
No existing test changed its expectations. `e2e/mpRooms.spec.ts` lost 9B1's AC7.4 test
(replaced by AC9.9).

## Hard rule 1

No image, font, sound or name of another game was added; the room notice uses the death
texts of 9B1.

## Known issues

- A guest that leaves during the overlay appears at its last saved pose, which is where it
  died if the respawn pose had not reached the host (accepted by the plan).
- Rooms of builds before 9B2 and after never meet (the build id), so the protocol change
  needs nothing else.

## For the Pi side

The room protocol changes (`died`, `death` in `result`); host and guests need the same
build, which the build id already ensures. No new build variables, packages, lazy chunks,
save format or signaling requests.

## Suggestions for the next phase

- 9D: call `HostSession.damage` (rooms) or `LocalSession.damage` (single-player) from the
  creature sim with a new cause `'creature'`, and add its death texts.
