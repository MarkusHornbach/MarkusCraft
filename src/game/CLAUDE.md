# src/game/ — the loop, wiring, screens, storage, multiplayer shell

Shell. `autosave.ts`, `perfStats.ts`, `netConfig.ts`, `buildCommit.ts`, `piStore.ts`, `storageConfig.ts`, `deviceId.ts`, `piLock.ts`, `saveProblem.ts` and `journey.ts` follow the pure
discipline (no DOM, unit-tested in Node, in the coverage scope). `Game.ts` touches almost
every area: rules that span several are in `docs/architecture.md`.

## Files

- `Game.ts` (loop, wiring, screens, world loading), `config.ts` (all constants),
  `testApi.ts`, `urlParams.ts`, `Radar.ts` (the radar in the shell: `src/radar/CLAUDE.md`),
  `CreatureShell.ts` (the creature sim of the open world: `src/creatures/CLAUDE.md`),
  `lab.ts` (the meta of a lab world: `src/scenarios/CLAUDE.md`)
- `autosave.ts` (pure: when to write what), `idbStore.ts` (WorldStore on IndexedDB),
  `worldLock.ts` (one tab per world); Pi worlds (Storage 1b): `piStore.ts`, `storageConfig.ts`
  (`pistore`, `pisite`), `deviceId.ts`, `piLock.ts` (`LockKeeper`), `saveProblem.ts`:
  `docs/storage-details.md`
- `perfStats.ts` (pure: frames and chunk work of the last ten seconds), `benchEnv.ts`
  (browser, GPU and screen for a performance test result)
- `backGuard.ts` (one history entry, so the browser's Back stays in the game; the rule is
  in `src/input/CLAUDE.md`, "Back guard")
- `netConfig.ts` (pure: build variables and URL parameters → NetConfig), `multiplayer.ts`
  (`Multiplayer`: opens or joins a room, drives the session from frames and a 250 ms timer,
  notices, wake lock, room list; loads the session code lazily), `playerIdentity.ts`
  (player key, name and look in local storage, stored only once multiplayer is used, a
  name typed or a look chosen; `parseIdentity` is pure), `buildCommit.ts` (pure: the build
  id; used by `vite.config.ts`), `peerTransport.ts` (Signaling, Connection, RoomDirectory
  with peerjs; own chunk, dynamic import; each incoming data channel is wrapped once, however
  often its `open` fires: `peerTransport.test.ts` fakes `peerjs`)

## Screens

Outside test mode: world menu → (play) → game ⇄ pause menu → "Save and back to worlds".
The settings page is the pause screen without its world parts. The performance test is a
screen of its own next to menu, game and pause (`src/bench/CLAUDE.md`). The inventory lies
over the running game (`src/ui/CLAUDE.md`). Play buttons request the pointer lock (mouse)
or fullscreen (touch) synchronously inside the click. The test lab (Lab 1a) is a screen
next to the world menu; its lab worlds are never stored and have their own pause menu
(`src/scenarios/CLAUDE.md`). Story worlds (Kit 1a: "New story world", versions; rooms since Story rooms b:
`docs/story-internals.md`, "Story rooms"): `src/story/CLAUDE.md`. `Game.loadWorld` and the stores: `src/save/CLAUDE.md`.

## The "New world" form and the world list (Phase 7 part A)

Moved to `docs/architecture.md`, "The "New world" form and the world list".

## Multiplayer configuration (Phase 6)

The signaling and STUN addresses reach the game only through the build variables
`VITE_SIGNAL_URL` (e.g. `wss://<host>/`) and `VITE_STUN_URLS` (comma-separated `stun:`
URLs), overridden by the URL parameters `signal` and `stun` (`stun=none` empties the
list); an invalid value counts as not set. Never write an address of the Pi or the
owner's domain anywhere in the repository; docs say "the Pi's signaling host". Without a
signaling server the build says "Multiplayer is not available in this build." The build
id `__BUILD_COMMIT__` comes from `BUILD_COMMIT`, else `GITHUB_SHA`, else git, else `dev`;
every peer id starts with `mc-<build>-`, so only the same build sees each other.
Single-player loads neither `peerjs` nor the network test's chunk and requests nothing
outside its origin (AC1.7).

## Rooms in the shell (Phase 6 part B)

`Multiplayer` swaps `Game.session` through `useSession` (`Game` never asks which kind it
is; the sessions: `src/net/CLAUDE.md`). While a room is open or joined, the pause menu and
the inventory do not pause the world (the frame still steps; `Input` gives no input while
paused), the time of day comes from the room (`Multiplayer.timeOfDay`: the host's wall
clock, the guest's last pong), and a 250 ms timer keeps the session answering in a hidden
tab. The host needs no timer of its own. Both modes can be opened to others. Notices
("Anna joined") use wall-clock time (`NET_NOTICE_MS`, at most `NET_NOTICES_MAX`).
**The room clock (Test 1c, `roomClock.ts`, pure):** `Multiplayer.now()` drives both
sessions, the frames that run them and the figures' interpolation. Outside test mode it is
`performance.now()` with the 250 ms timer. In test mode the step clock (the default since Test 1c2;
`?roomclock=wall` keeps the wall clock) makes it a count of whole steps that only `__mc.step(n)` and
`__mc.net.tick(n)` move (`Multiplayer.advance` per step, `settle` after the batch runs the
room's frame): no timer, `timeouts: false`. In test mode `Multiplayer` also counts each
connection's messages per peer (`src/net/linkCounts.ts`; `__mc.net.links`, `selfId`,
`roomTime`, `clock`, `flush`); outside it connections are not wrapped. The creature shell
draws on `Multiplayer.now()` as well. Notices and the traffic meter
stay on wall time. The specs' side: `e2e/CLAUDE.md`, "One room time".
The pause menu's player list is in admission order (by player id, on host and guest alike);
a guest dropped by the heartbeat comes back with a new id, at the end of the list.

## Player identity

The player key and name (`markuscraft.player.v1`) are stored only once multiplayer is used
or a name typed: single-player leaves no trace. `markuscraft.player.v1` holds
`{ key, name, look }`; a record without a valid look loads as 0, and `saveIdentity`
leaves a stored record that says the same untouched.

"Your player" (pause screen, after "Settings"; `src/ui/PlayerSection.ts`): the name (the
same value as the field of "Join a world"; sent to the room on `change`), a preview
(`FigurePreview`, its own WebGL2 context, created when the section is shown and in view,
at most 30 pictures a second, disposed with `forceContextLoss` when the page closes;
without WebGL the head icon) and nine look buttons (`aria-label` "Look: Fern", "Look:
Automatic (Fern)"). A new look is sent at once.

Before changing how `Game` switches screens or loads worlds read the "Decisions and
deviations" of `docs/phase-3a-report.md` and `docs/phase-4p-report.md`; for rooms
`docs/phase-6b-report.md`.
