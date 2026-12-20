# Storage 1b report: the shell

Plan: `docs/storage-1-plan.md`, part B. Details: `docs/storage-details.md`. Storage adds no game
element, so no lab scenario; the quick start for a check by hand is `/?pistore=1&pisite=check`
against `npm run storage`.

## What was built

- Pure helpers in `src/game/`: `storageConfig.ts`, `deviceId.ts`, `piLock.ts` (`LockKeeper`),
  `saveProblem.ts`; `Autosave.lastFailure`.
- `Game`: `RoutedStore` over IndexedDB and the Pi, the two locks on open, create, delete and story
  restart, the heartbeat, the save problem in pause menu, HUD (`.save-warning`) and `beforeunload`.
- `WorldMenu`: the "Saved on" row (form, "New story world", "Story") and the `.world-location`
  badge. `__mc.saveNow()`, `getState().save.location` and `.problem`.
- Dev, preview and Playwright proxy `/api/storage` to the reference server (`npm run storage`
  runs as a Playwright `webServer`); the fixture option `allowConsole`.
- Specs: `e2e/piStorage.spec.ts`, `piLock.spec.ts`, `piOffline.spec.ts`, `mpPiHost.spec.ts`
  (helpers: `e2e/piSite.ts`); unit tests incl. `src/game/piOffline.test.ts`.

## Acceptance criteria

| AC     | Result | Where                                                                 |
| ------ | ------ | --------------------------------------------------------------------- |
| AC-B1  | met    | `storageConfig.test.ts`                                               |
| AC-B2  | met    | `deviceId.test.ts`                                                    |
| AC-B3  | met    | `piLock.test.ts`                                                      |
| AC-B4  | met    | `autosave.test.ts`                                                    |
| AC-B5  | met    | `piOffline.test.ts`                                                   |
| AC-B6  | met    | `piOffline.test.ts`, `saveProblem.test.ts`                            |
| AC-B7  | met    | `e2e/piStorage.spec.ts`                                               |
| AC-B8  | met    | `e2e/piLock.spec.ts`                                                  |
| AC-B9  | met    | `e2e/piOffline.spec.ts`                                               |
| AC-B10 | met    | `e2e/mpPiHost.spec.ts`                                                |
| AC-B11 | CI     | the menus have no new DOM without the option; CI `e2e-game`, `e2e-mp` |
| AC-B12 | see PR | new specs passed locally; shards in `e2e/shards.json`                 |
| AC-B13 | see PR | `npm run check`, `npm run build`, CI                                  |

## Decisions and deviations

- A real-loop page marks its world dirty all the time (the player moves), so the specs assert
  `save.problem` and `save.lastError`, not `save.dirty === false`.
- An accepted write counts as a heartbeat (`LockKeeper.confirmHeld`): after an outage the problem
  clears with the next successful write, not up to 25 s later.
- The "Saved on" row is also in the public "Story" view (same choice as "New story world").
- `pagehide` releases the Pi lock only when the page is not kept in the back/forward cache.
- The spec for a reload reopens at once: the reload's `pagehide` already releases the lock; the
  same-holder reclaim is covered by the server tests (`storageCore.test.ts`).
- Specs name their site from the last 20 characters of `testId` plus repeat and retry index
  (the first characters are the file's hash and would share sites).
- `mpPiHost` places the guest's block with a `place` action (the test `setBlock` is refused on a
  guest).
- The `beforeunload` spec waits for the dialog with `expect.poll`: `page.close` returns first.

## Feel values (constants)

Heartbeat 20 s, lock expiry 90 s, request timeout 10 s, keeper timer 5 s (`src/game/config.ts`).

## Known issues

- A tab closed or killed during an outage loses what was not written since (plan decision 8).

## Suggestions

Export/import between the device and the Pi (`load` from one store, `create` and `saveChunks` into
the other) stays a backlog idea.

## For the Pi side

1. **Service.** A systemd unit runs `node server/storage/storageServer.mjs --socket <run
dir>/storage.sock --root <state dir>/markuscraft-storage` from a copy of `server/storage/`
   taken from `main` at each main publish (restart only if the files changed), under its own
   system user, read-write only on its state dir; Node 22.
2. **nginx.** In the per-site configuration, `location /api/storage/` proxies to the socket;
   `proxy_set_header X-MC-Site $site;` always overwrites the client's header; `client_max_body_size
8m`; no caching; timeouts above 10 s.
3. **Build variable.** `VITE_PI_STORAGE=1` for main and every PR build.
4. **Cleanup.** Delete `<state dir>/markuscraft-storage/pr-<n>` when a PR preview is removed.
5. **Backup.** Nightly copy of the storage root to a second medium (at least 7 nights); restore
   once as a test and record it in `docs/measurements.md`.
6. **Health.** The health run checks `GET /api/storage/v1/health` per site and the free space.
7. **Rollback.** A main build from before part B does not offer the Pi; Pi worlds stay untouched.
8. **Hub file.** Tidy `sync/status.md` below its 6 KB limit in the next `/sync`.
