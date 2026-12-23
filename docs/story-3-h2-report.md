# Story 3, first half, H2 report: rooms, part 2: light and dark places where only a guest stands

Plan: `docs/story-3-half-1-plan.md`, section 6, "H2". Branch `claude/story-3-half-1-h2`. Package 2 of 14 of the chain.

## In short

- Murklings live in rooms, also where only a guest is and the host is far away: they wake, hunt and bite, and a torch drives them off.
- The trial can be played by two from start to end. Its pause menu offers "Playing together" now.
- In a room a short dark stretch costs a guest less than it costs a player alone (below, "Feel values").

## What was built

How it works: `docs/story-3-details.md`, "The dark in rooms (H2)".

1. `SideWorld` (`src/net/sideWorld.ts`): the host's second lit world for dark areas only guests are near.
2. `CreatureWorld.darkView`: one source of light and stamps per area; `HostCreatureWorld` reads the side world's blocks too.
3. The room's dark areas and time of day in the host's simulation.
4. Bites on guests: held like every strike, decided by the light at the guest's latest pose.
5. The trial without `rooms: false`, version 8; `e2e/mpTrial.spec.ts`; the story bot as a room's host.

## Acceptance criteria

| AC    | Result | Where                                                                                                                                     |
| ----- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| AC2.1 | met    | `src/net/darkNet.test.ts`: 200 accepted edits by both, some while the chunks come in                                                      |
| AC2.2 | met    | the same file: hunted by several, bitten twice, a torch in the cup by a real action                                                       |
| AC2.3 | met    | the same file, 0, 80 and 200 ms each way (below)                                                                                          |
| AC2.4 | met    | the same file, in the ordinary pass (a counter): jobs per tick, also after edits, no chunk without a guest, dropped after 20 s, made anew |
| AC2.5 | met    | the same file: the host's chunks come and go one by one; the same nine creatures                                                          |
| AC2.6 | met    | the same file (below)                                                                                                                     |
| AC2.7 | met    | `e2e/mpTrial.spec.ts`, the host 200 blocks away until the cup burns                                                                       |
| AC2.8 | met    | `src/net/trialRoom.slow.test.ts`: the bot hosts, a guest is in the room; same book, flags and world for both                              |

**Traffic** (what the host sends, 30 s in the dark at night, six Murklings hunting all the time):

| Room                             |       All | Of it creatures |
| -------------------------------- | --------: | --------------: |
| two players, 16 creatures awake  |  1.9 kB/s |        1.0 kB/s |
| four players, 32 creatures awake | 14.2 kB/s |        4.6 kB/s |

The limit is 20 kB/s.

**Bites with delay** (four dark cells at a sprint, 40 runs): alone a median of 1 bite, in the room 0 at every delay; none of the 40 runs took a
bite, about half of them had one on its way that the light at the end saved them from. Standing on the last lit cell for 60 s: none.

## Decisions and deviations

- **Bites wait like every strike** (`STRIKE_GRACE_MS`, 150 ms) and then ask only for the light. A guest who runs on in the dark is bitten however far it got.
- **The side world shares the host's `edits`,** so nothing is copied. It keeps its object for the life of the room; only its chunks go.
- **Source per area by parity:** the stamps of the two worlds are told apart by their last bit. No creature knows of the change.
- **A pack that sleeps forgets its stamp** (`DarkPack.asleep`): the grid is worked out once more at each waking, also alone.
- **An edit's light follows over a few ticks** where the quick update cannot do it (beside the unlit ring): `World.setBlock` takes an optional `later`, the side
  world lights one stale chunk per tick, the edit's own chunk first.
- **When the host was in the area before the guest came near,** the side world is not started (plan: only when the host's own world lacks the chunks). If it then
  walks away, the Murklings are gone for about 1.7 s and come back whole. If the side world was there first, it stays as long as a guest is near.
- **The bot in a room** needed a seam: `BotOptions.room`. Alone nothing changed for it.
- **Tests changed:** `storyNet.test.ts` counts the yard's Snarlstumps by their species, as the ledge's Murklings are in its room now. `works.test.ts`,
  `german.test.ts` and `story.test.ts` pin version 8; `pipeline.test.ts` allows `sideWorld.ts` its one `setBlock`. The tests of Story 1, Story 2 and Adventure are untouched.
- **One commit of this branch (`e5023df`) was pushed with `npm run check` red** (the version pins and the pipeline guard); the next one, `72e53e3`, repaired it.
- **`e2e/trial.spec.ts`** expected the trial to offer no room; it expects the button now (found by the deferred tests, run 51425212271).
- **No lab scenario:** the package adds no game element.
- **`docs/story-kit.md`** said plates and dark areas are for playing alone; both work in rooms now.

## The nightly at the start

`main` (`63b096c`), run 51414219866, dispatched by this session: green, no failing and no unstable test.

## The tests of this session

The nine slow unit files the gate leaves to the nightly (the bot's runs of Story 1, Story 2 and the trial, the room run, the yard's and the dark's fights)
ran here: 57 tests, green. `npm run affected`: 63 browser tests, 33 slow unit files and the solo file, green
(before the last fix, `World.unlight`, which came after it with its own unit test; the gate runs the final state).

## Feel values chosen as constants

`SIDE_WORLD_RADIUS` 48, `SIDE_WORLD_DROP_MS` 20 000 (both from the plan). No feel value of the Murklings changed. **For H12:** four dark cells at a sprint cost
a guest nothing (alone: one bite, 3 points), because the held bite falls due when the guest is in the light again. That is the price of never biting in the
light. Longer stretches bite.

## Performance

In this container (software, no evidence for real devices): the trial's two areas need 34 chunk jobs, one per creature tick; the slowest two 33 and 11 ms, all
others at most 5 ms. An edit that changes light costs the side world 0.2 to 1.5 ms. Without a guest near a dark area one check per tick.

## Known issues

- The hitch of the first job (33 ms here) falls on the host's screen once, when a guest first comes near a dark area.

## For the Pi side

Nothing to do. (`sync/status.md` was not read: that repository is not among this session's.)

## Handover

- **Dark areas work for any member of a room.** A story only names `dark`; nothing more is needed for rooms.
- **`SideWorld`:** `creatures.side` of a `HostSession`; `side.world.verifyLight()`, `side.jobs`. A new reader of light far from the host takes `darkView(area)`.
- **Any new way to change blocks in a room** must go through `HostSession.setBlocks` or `broadcastBlocks`, else the side world misses it.
- **The bot in a room:** `hostingBot(story)` in `src/testing/roomBot.ts`; guests join `rig` before `runner.play()`. New calls of the bot to its session go into `BotSession`.
- **Rooms in tests:** `Rig` options `world`, `hostScreen`; `rig.runNow(ms)` for synchronous play.
- **The trial** is version 8 and open for rooms; `kit-body` and `kit-dark` keep `rooms: false`.

## Review

One independent review of the whole diff before the pull request: no blocker, two "should fix", three notes; then one of the fixes.

1. **Should fix: an edit beside the unlit ring lit up to six chunks at once, past the brake.** Fixed: the queue above; the test of AC2.4 now makes edits.
2. **Should fix: the side world went after 20 s with the host in the area, though the guest never left; the Murklings then vanished when the host walked away.**
   Fixed: it stays while a guest is near; new test. What is left of it is named above.
3. **Note: no bite lands on a guest crossing four dark cells; the test hid that.** The plan's rule; recorded under "Feel values" for H12. The test's comment says it now.
4. **Note: AC2.1 did not assert its 200 edits.** Fixed.
5. **Note: AC2.4 is no `*.brake.test.ts`.** Kept: it counts jobs, not time, so it can run in every ordinary pass.
6. **Blocker, found in the review of the fixes: an edit after one of the trial's two areas was dropped threw in the host's tick** (the queue tried to light a
   chunk without all its neighbours). Fixed: a kept chunk that lost a neighbour loses its light (`World.unlight`); new test with the reviewer's steps.
7. **Note: `src/world/CLAUDE.md` did not name `World.unlight`.** Fixed.
