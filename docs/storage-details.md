# Storage 1: worlds on the Pi

Plan: `docs/storage-1-plan.md`. Reports: `docs/storage-1a-report.md`, `docs/storage-1b-report.md`. The server is in
`server/storage/`, its rules in `server/CLAUDE.md`.

## Protocol v1

All paths are below `/api/storage/v1/`; bodies and answers are JSON, every answer is
`Cache-Control: no-store`. Every request except `health` needs a valid `X-MC-Site` header (400).
nginx sets that header itself on the Pi; the browser sends it only with the URL parameter
`pisite` (tests).

| Method and path              | Body                                           | `ok: true` answer                   | `ok: false` errors                |
| ---------------------------- | ---------------------------------------------- | ----------------------------------- | --------------------------------- |
| `GET health`                 | –                                              | `{ ok, version: 1 }`                | –                                 |
| `GET worlds`                 | –                                              | `{ ok, worlds: [{ id, meta }] }`    | –                                 |
| `POST worlds/<id>`           | `{ meta }`                                     | `{ ok }` (created)                  | `exists`, `full`                  |
| `GET worlds/<id>`            | –                                              | `{ ok, meta, chunks: [record, …] }` | `notFound`                        |
| `PUT worlds/<id>/meta`       | `{ meta }` + lock headers                      | `{ ok }`                            | `notFound`, `elsewhere`           |
| `PUT worlds/<id>/chunks`     | `{ chunks: [{ key, record }] }` + lock headers | `{ ok }`                            | `notFound`, `elsewhere`           |
| `DELETE worlds/<id>`         | – + lock headers                               | `{ ok }` (also frees the lock)      | `elsewhere` (missing world: `ok`) |
| `POST worlds/<id>/lock`      | `{ holder }`                                   | `{ ok, token, ttlMs }`              | `notFound`, `elsewhere`           |
| `POST worlds/<id>/lock/beat` | – + lock headers                               | `{ ok, ttlMs }`                     | `notFound`, `elsewhere`           |
| `DELETE worlds/<id>/lock`    | – + lock headers                               | `{ ok }` (a stale token: also `ok`) | –                                 |

Lock headers: `X-MC-Holder`, `X-MC-Token`. Patterns (else 400): site `^[a-z0-9][a-z0-9-]{0,39}$`,
world id `^[A-Za-z0-9_-]{1,64}$`, chunk key `^-?\d{1,7},-?\d{1,7}$`, holder and token
`^[A-Za-z0-9_-]{8,64}$`. Limits: body 8 MiB (413), 256 chunk entries per write (400), 1 000 worlds
per site (`full`). Non-2xx only for malformed requests (400), too large (413), unknown path or
method (404, 405) and faults (500). A broken `meta.json` is listed with `meta: null`; a broken
chunk file comes back as `null` in `chunks` (the client calls the world damaged).

## The lock

One lock per world, in the server's memory only: `{ holder, token, expiresMs }`, expiry 90 s,
heartbeat every 20 s. Acquire: granted if free, expired, or held by the same holder (a reloaded
tab reclaims at once); else `elsewhere`. Every write, heartbeat and delete carries the headers: a
current token passes; a free or expired lock is re-taken with the token sent (server restart,
sleeping laptop); anything else is `elsewhere`. Release with a stale token is `ok` and changes
nothing. A write also does not extend the lock; only the heartbeat does.

## Files on the Pi

`<root>/<site>/<worldId>/meta.json` and `<root>/<site>/<worldId>/chunks/<cx>_<cz>.json`. Every
file is written as `.tmp-<random>` and renamed; a world is built in a `.tmp-` directory and
renamed into place; a delete renames the world to `.trash-<random>` first. Names starting with a
dot are ignored. A plain recursive copy is consistent per file.

## Client (part A)

`src/game/piStore.ts` (`PiStore`, `PiStoreError` with reasons `unreachable`, `elsewhere`,
`notFound`, `exists`, `full`, `server`), `src/save/routedStore.ts` (`RoutedStore`: device store
plus optional Pi store, `listLocated`, `createAt`, `locationOf`), `src/testing/storeContract.ts`
(one contract for all stores), `src/testing/piHarness.ts` (the real server in the test process).

## The shell (part B)

- **Offered only by the build:** `VITE_PI_STORAGE=1`, or the URL parameter `pistore=1` (`pistore=0`
  turns it off); `src/game/storageConfig.ts`. `pisite=<name>` sends `X-MC-Site` (tests). Test
  mode never uses the Pi. Without the option no request goes to `api/storage` and the menus are
  unchanged.
- **Stores:** `Game.openStore` builds `RoutedStore(IdbStore, PiStore | null)`; the menu list comes
  from `listLocated` (`TEXT_PI_LIST_FAILED` when the Pi list fails). The path is relative
  (`api/storage/v1/`); the holder is `markuscraft.device.v1` in local storage (`deviceId.ts`),
  created at the first lock.
- **Menus:** a "Saved on" row (`This device` / `Pi`, `data-location`, Pi preselected) in the "New
  world" form, "New story world" and "Story"; a `.world-location` badge on each row.
- **Lock:** open and create take the tab lock, then the Pi lock (`Game.lockWorld`);
  `elsewhere` shows `TEXT_OPEN_ELSEWHERE`, `unreachable` `TEXT_PI_UNREACHABLE`. Delete and story
  restart lock first. `LockKeeper` (`piLock.ts`) beats every 20 s from a timer of 5 s, so a hidden
  tab and a room host keep the lock; an accepted write counts as a beat (`confirmHeld`).
  `closeWorld` and `pagehide` (not a cached page, `keepalive`) release it.
- **Save problem:** `saveProblem.ts` picks one text (`TEXT_SAVE_ELSEWHERE`,
  `TEXT_SAVE_PI_UNREACHABLE`, else `SAVE_FAILED_TEXT`) from `Autosave.lastFailure` and the keeper.
  It shows in the pause menu, in the HUD line `.save-warning`, as the hint when "Save and back to
  worlds" refuses, and in `getState().save.problem`. `beforeunload` warns while a Pi world is
  dirty and has a problem. A tab closed during an outage loses what was not written (no outbox).
- **Rooms:** nothing changed in `src/net/`; the host's autosave writes through the `RoutedStore`.
- **By hand:** `npm run storage`, then `/?pistore=1&pisite=check` on `npm run dev` (the dev and
  preview servers proxy `/api/storage` to `127.0.0.1:9100`).

## For the Pi side

The final list (it is repeated in `docs/storage-1b-report.md`). Without addresses:

1. A systemd unit runs `node server/storage/storageServer.mjs --socket <run dir>/storage.sock
--root <state dir>/markuscraft-storage` from a copy of `server/storage/` taken from `main`
   (restart only if the files changed), under its own user, writable only in its state dir.
2. nginx: `location /api/storage/` proxies to the socket, `proxy_set_header X-MC-Site $site;`
   always overwrites the client's header, `client_max_body_size 8m`, no caching, timeouts above
   10 s.
3. `VITE_PI_STORAGE=1` for main and every PR build.
4. Remove `<state dir>/markuscraft-storage/pr-<n>` with a PR preview; back up the root nightly.
5. Health run: `GET /api/storage/v1/health` per site and the free space of the state dir.
6. Rollback: a main build from before part B does not offer the Pi; Pi worlds stay untouched.
7. Hub file: tidy `sync/status.md` below its 6 KB limit in the next `/sync`.
