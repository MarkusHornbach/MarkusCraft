# Storage 1 – plan: saving worlds on the Pi

Planned 2026-12-20 with the owner (interactive planning session). Implementation is done in two
autonomous sessions, one per part (A, B), each on its own branch with one pull request into
`main` (hard rule 5). This plan is binding for them (hard rules 3 and 6). Where it names a file,
an interface, a text or a constant, use exactly that; where something is still open, choose the
simplest option consistent with this plan and record it in the part's report.

## 1. Goal

A world can be stored on the device (IndexedDB, as today) or on the Pi. The location is chosen
when the world is created. This holds for single-player worlds and for worlds opened to others as
a room (the host writes; a guest still saves nothing). Builds from GitHub Pages store on the device
only and never contact the Pi.

The Pi runs a small storage server from this repository. It stores the encoded save records
(meta and chunk records) as opaque JSON. It does not know the save format, so a later format
version needs no server change. A world on the Pi can be open on one device at a time (a lock
with expiry). If the Pi is unreachable during play, the world stays in memory, the autosave
retries, and the game shows the state where the player can see it.

## 2. Starting point (what exists)

- `src/save/WorldStore.ts`: interface `WorldStore` (`list`, `create`, `load`, `saveMeta`,
  `saveChunks`, `delete`) and `MemoryStore` (test mode, with test hooks `worlds`, `chunks` and
  `failWrites`).
- `src/game/idbStore.ts`: `IdbStore` (database `markuscraft`).
- `src/save/saveFormat.ts`: `encodeMeta`, `encodeChunks` (returns `ChunkRecord`s with `key`,
  `worldId`, `cx`, `cz`, `edits`, `states?`), `decodeWorld`, `listEntries` (ordered: playable
  first, most recently played first), `makeWorldId` (`w<base36 time>-<base36 random>`).
- `src/game/autosave.ts`: a failed write keeps everything dirty and is retried one
  `AUTOSAVE_INTERVAL_MS` (5000) after the failure. `lastError` holds the message.
- `src/game/Game.ts`: `openStore`, `refreshWorldList`, `loadStoredWorld`, `createStoredWorld`,
  `createStoryWorld`, `restartStoryWorld`, `storeNewWorld`, `deleteWorld`, `backToWorlds` (an
  unsaved world is not closed), `closeWorld`, `createAutosave`, `saveNow`. `visibilitychange`
  (hidden) and `pagehide` call `saveNow`.
- `src/game/worldLock.ts`: `acquireWorldLock` (Web Locks, one tab per world in this browser).
- `src/ui/WorldMenu.ts`: the "New world" form (`choiceRow`), the Stories view ("New story
  world"), the world list. `src/ui/PauseScreen.ts`: `setSaveState(text)`, `SAVE_FAILED_TEXT`.
- `src/game/netConfig.ts`: the pattern for build variables overridden by URL parameters.
- On the Pi, nginx already knows for every request which site it belongs to (main or a PR
  preview). PR previews are served on their own host, so a relative path reaches the Pi of
  that site.

## 3. Decisions (made in planning, binding)

1. **Parts.** Part A: the reference server, the client store `PiStore` with its lock calls, the
   merging `RoutedStore`, and the store contract tests. Everything is tested in Node; nothing
   changes on screen. Part B: the shell. That is the location choice, the merged world list, the
   lock while a world is open, the Pi-unreachable behaviour, e2e flows and the docs for the Pi
   side. Pi worlds reach users only with part B, when the lock and the offline behaviour exist.
2. **Which builds offer the Pi.** A new build variable `VITE_PI_STORAGE`: `1` turns the Pi option
   on. The Pi sets it for main and every PR build. GitHub Pages and CI builds leave it unset, so
   they make no request to the storage path. The URL parameter `pistore=1` turns it on and
   `pistore=0` turns it off (it wins over the build variable, like `signal`). It is meant for
   tests and for checking a build by hand.
3. **Relative, same-origin path.** The client talks to `api/storage/v1/` relative to the page
   (`new URL('api/storage/v1/', document.baseURI)`). No address of the Pi is ever written into the
   repository. There is no mixed-content problem.
4. **Sites.** The server takes the site from the request header `X-MC-Site`. On the Pi, nginx
   always sets that header itself (`$site`, overwriting whatever a browser sent). The browser
   sends the header only with the URL parameter `pisite=<name>`. Tests use it so that each test
   has its own empty area on the shared local server. Production pages never send it.
5. **Opaque records.** The server stores the JSON a client sends: one meta record per world and
   one record per chunk key. It validates only the envelope (ids, keys, sizes, JSON objects),
   never the inside. The save format stays at version 9. Nothing that is encoded changes.
6. **Expected outcomes are HTTP 200.** Every answer the client expects in normal use is a `200`
   with `{ "ok": true, ... }` or `{ "ok": false, "error": "<reason>" }`. That covers a world that
   exists already, one not found, one open elsewhere, and a full site. Chromium logs every
   non-2xx response as a console error, and `e2e/fixtures.ts` fails such a test. Non-2xx answers
   are only for malformed requests (400), a body that is too large (413), unknown paths or
   methods (404, 405) and server faults (500).
7. **The lock.**
   - A world on the Pi has at most one lock: `{ holder, token, expiresMs }`, kept in the
     server's memory only (not on disk).
   - **Holder** is a random id per browser, `markuscraft.device.v1` in local storage. It is
     created only the first time a Pi world is created or opened, so single-player on the device
     still leaves no trace. **Token** is a random value per opening, made by the server.
   - **Acquire:** the server grants a new token if the lock is free or expired, or if the same
     holder holds it. That is how a crashed or reloaded tab of the same browser reclaims the world
     at once (owner's choice). If another holder's lock has not expired, the answer is
     `{ ok: false, error: "elsewhere" }`. Tabs of one browser are still kept apart by the
     existing Web Lock, which is taken first.
   - **Heartbeat** every `PI_LOCK_HEARTBEAT_MS` (20 000). **Expiry** `PI_LOCK_TTL_MS` (90 000).
     The planning discussion mentioned about 30 s. 90 s was chosen because Chromium runs timers in
     a hidden tab only about once a minute after a few minutes. A shorter expiry would drop the
     lock of a host whose tab is in the background.
   - **Every write carries the lock** (`X-MC-Holder`, `X-MC-Token`). This applies to meta,
     chunks and delete. A write is accepted if the token is the current one. A write or heartbeat
     whose token is unknown but whose holder matches, while the lock is free or expired, re-takes
     the lock with that token. This covers a server restart, or a laptop that slept past the
     expiry. Otherwise the answer is `{ ok: false, error: "elsewhere" }`. A device that lost its
     lock to another device can never overwrite the world.
   - **Release** on "Save and back to worlds", on delete, and (best effort, `keepalive`) on
     `pagehide`.
   - There is no "Open anyway" button: a device cannot push another device out.
8. **Pi unreachable: warn and retry** (owner's choice).
   - The world stays in memory. The autosave retries as it does today.
   - A visible line in the HUD and in the pause menu says what is wrong.
   - "Save and back to worlds" refuses to close an unsaved world, as today.
   - The browser warns before the page closes (`beforeunload`) while a Pi world has unsaved
     changes and its last write failed.
   - **Known limit, accepted:** Android browsers often skip that warning. A tab that is closed
     or killed while the Pi is away loses what was not written since the Pi went away. There is
     no local outbox.
9. **Location choice.** The "New world" form and the Stories view ("New story world") get a row
   "Saved on" with "This device" and "Pi" when the Pi option is on. "Pi" is preselected. A story
   restart stays where the world was. Lab worlds and test-mode worlds are never stored on the Pi.
   Without the Pi option, the menus look exactly as today, so every reference screenshot holds.
10. **Server technology.** Plain Node 22 ES modules (`.mjs`) using only `node:` modules, with
    `// @ts-check` and JSDoc types. No dependency, no build step, so the Pi can run the files
    directly. The Pi always runs the server from `main`. A PR that changes the server can be
    tested only in CI, not on its Pi preview. The API is versioned (`/v1/`) for this reason.
11. **Files on the Pi.** One JSON file per record:
    - meta: `<root>/<site>/<worldId>/meta.json`
    - chunks: `<root>/<site>/<worldId>/chunks/<cx>_<cz>.json`

    Every file is written to a temporary file (`.tmp-<random>`) first and then renamed, so a
    reader never sees half a record. A delete renames the world's directory to
    `.trash-<random>` first and then removes it. Requests for one world are queued one after
    another inside the server.

12. **No tokens, no accounts.** The Pi store is reachable in the home network only (owner
    decision). Storage 1 adds no authentication.
13. **Kept open for export/import (backlog).** Records stay opaque and both stores speak
    `WorldStore`. A later copy between locations is `load` from one store and `create`, `saveMeta`
    and `saveChunks` into the other. Nothing in this plan may make that harder (no store-specific
    fields in the records).

## 4. The storage protocol (v1)

All paths are below `/api/storage/v1/`. Bodies and answers are JSON (`Content-Type:
application/json`). Every answer carries `Cache-Control: no-store`. Every request except
`health` needs a valid `X-MC-Site` header (else 400).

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

- Lock headers: `X-MC-Holder: <holder>` and `X-MC-Token: <token>`. A write without them is
  `elsewhere`.
- **Patterns** (else 400):
  - site `^[a-z0-9][a-z0-9-]{0,39}$`
  - world id `^[A-Za-z0-9_-]{1,64}$`
  - chunk key `^-?\d{1,7},-?\d{1,7}$` (the client's `chunkKey(cx, cz)`)
  - holder and token `^[A-Za-z0-9_-]{8,64}$`
  - `meta` and each `record` must be JSON objects.
- **Limits:**
  - body ≤ `STORAGE_MAX_BODY_BYTES` (8 MiB, else 413)
  - ≤ `STORAGE_CHUNKS_PER_REQUEST` (256) entries per chunk write (else 400)
  - ≤ `STORAGE_MAX_WORLDS_PER_SITE` (1 000) worlds per site (`full`)
- `GET worlds` lists the worlds in directory order. The client orders them with `listEntries`.
  A `meta.json` that is not valid JSON is listed with `meta: null`, and the client shows it as
  damaged.
- The server ignores directory entries whose names start with a dot.

## 5. Part A – server and stores (about 0.6 units)

Branch: the session's branch. Nothing changes on screen. `GitHub Pages`, CI builds and every
existing spec behave as before.

### Steps

**A1. Protocol constants.** `server/storage/protocol.mjs` exports:

- `STORAGE_API_VERSION` (1)
- the patterns of section 4 as `RegExp`s
- `STORAGE_MAX_BODY_BYTES`, `STORAGE_CHUNKS_PER_REQUEST`, `STORAGE_MAX_WORLDS_PER_SITE`
- `PI_LOCK_TTL_MS` (90 000)

`src/game/config.ts` gets the client's copies: `PI_STORAGE_PATH = 'api/storage/v1/'`,
`STORAGE_CHUNKS_PER_REQUEST`, `PI_LOCK_TTL_MS`, `PI_LOCK_HEARTBEAT_MS` (20 000),
`PI_REQUEST_TIMEOUT_MS` (10 000), `PI_KEEPALIVE_MAX_BYTES` (60 000). `server/storage/protocol.test.ts`
imports both and asserts that the shared values are equal.

**A2. Server core.** `server/storage/storageCore.mjs` exports
`createStorageHandler({ root, now, randomToken })`. It returns a Node `(req, res)` request
handler that implements section 4 and the file layout of decision 11.

- `now` is injected, so lock expiry is tested with a fake clock.
- `randomToken` is injected (default: `crypto.randomBytes(16).toString('hex')`).
- It reads the body up to the limit and answers 413 above it.
- It keeps a per-world queue of `Promise`s so that the operations on one world run in order.
- Locks live in a `Map` keyed by `site/worldId`.

**A3. Server CLI.** `server/storage/storageServer.mjs` takes these options:

- `--root <dir>` (required unless `--temp`)
- `--temp`: a fresh directory under `os.tmpdir()`, removed on exit
- `--port <n>` and `--host <h>` (default `127.0.0.1`), or `--socket <path>` (a Unix socket,
  as the Pi uses for nginx)

It prints `storage server listening` once it is ready. A new npm script
`"storage": "node server/storage/storageServer.mjs --temp --port 9100"` starts it.

**A4. Tests and lint for `server/`.**

- `vite.config.ts`: `test.include` gets `server/**/*.test.ts`, and coverage `include` gets
  `server/storage/*.mjs`.
- `eslint.config.*`: Node globals for `server/**`. The browser-only rules do not apply there.
- `server/` must not import from `src/`. `src/` must not import from `server/` (tests excepted).

**A5. Server tests.** These live in `server/storage/storageCore.test.ts`. They use a real
`http.createServer(handler).listen(0)` and a fresh temporary root per test, and they talk to it
with `fetch`. Each test case below is one `it`:

- health without a site header
- 400 without or with an invalid site
- create, list and load round trip
- create twice gives `exists`
- load and write of a missing world give `notFound`
- chunk upsert replaces the record with the same key
- delete removes meta, chunks and the lock
- site isolation: the same world id in sites `a` and `b`
- path traversal refused: site `..`, id `../x`, key `1,2/../..` all give 400
- 413 above the body limit, and 400 with 257 chunk entries
- `full` at the world limit (the test passes a small limit through an optional
  `createStorageHandler` option `maxWorlds`)
- a broken `meta.json` is listed with `meta: null`
- no `.tmp-` or `.trash-` file is left after the writes and deletes of a test
- non-2xx is used only in the cases of decision 6 (assert the statuses of all expected
  outcomes are 200)

**Lock tests** (fake clock):

- grant
- a second holder gets `elsewhere`
- the same holder re-takes, and the old token's write then gives `elsewhere`
- expiry at `now + PI_LOCK_TTL_MS` frees the lock for another holder
- a heartbeat extends it
- a write without lock headers gives `elsewhere`
- a server restart (a new handler on the same root) with the old token and holder re-takes the
  lock and the write succeeds
- after a restart and a lock taken by another holder, the old holder's write gives `elsewhere`
- release with a stale token is `ok` and leaves the current lock in place

**A6. Store contract.** `src/testing/storeContract.ts` exports
`describeStoreContract(name, makeHarness)`. The harness is
`{ store: WorldStore; plantRaw(id: string, raw: unknown): Promise<void>; dispose(): Promise<void> }`.
The contract (one `it` each):

- an empty store lists nothing
- `create` then `list` gives one `ok` entry with the same meta
- `create` of an existing id rejects
- `load` of an unknown id gives `null`
- `saveChunks` then `load` gives back the same edits and block states (a chest with two stacks)
- a key named in `saveChunks` with no edits and no states clears that chunk on load
- `saveMeta` changes what `load` and `list` return
- `delete` removes the world and its chunks, and other worlds stay
- `list` order: two worlds, the more recently played first, and a planted damaged record last
- what `load` returns may be changed by the caller without changing the store
- an unknown item id in a chest loads (it is not "damaged")

Run it for:

- `MemoryStore`, in a new `src/save/storeContract.test.ts`
- `PiStore` against the real server in-process (`src/game/piStore.test.ts`; `plantRaw` writes
  `meta.json` directly into the root)
- `RoutedStore(device = MemoryStore, pi = PiStore)`, writing into the Pi side through
  `createAt('pi', …)` (`src/save/routedStore.test.ts`; that harness maps `store.create` to
  `createAt('pi', …)`)

**A7. `PiStore`.** `src/game/piStore.ts` follows the pure discipline: no DOM, `fetch` injected,
unit-tested in Node, in the coverage scope. Add it to the list in the root `CLAUDE.md`.

```ts
export type PiFailure = 'unreachable' | 'elsewhere' | 'notFound' | 'exists' | 'full' | 'server';
export class PiStoreError extends Error { constructor(readonly reason: PiFailure, message: string) }
export interface PiStoreOptions {
  baseUrl: string;            // absolute URL ending in '/'
  site: string | null;        // sent as X-MC-Site only when not null (decision 4)
  holder: () => string;       // called the first time a lock is needed (decision 7)
  fetch: typeof fetch;
  timeoutMs?: number;         // default PI_REQUEST_TIMEOUT_MS (AbortController)
}
export type LockOutcome = 'held' | 'elsewhere';
export class PiStore implements WorldStore {
  lock(id: string): Promise<LockOutcome>;       // acquire; keeps the token per world id
  heartbeat(id: string): Promise<LockOutcome>;  // 'elsewhere' also forgets the token
  unlock(id: string, keepalive?: boolean): Promise<void>; // never rejects
  holds(id: string): boolean;
}
```

- `list` uses `GET worlds` and passes the metas and ids to `listEntries`.
- `load` decodes with `decodeWorld`.
- `create` maps `exists` to a rejection, as `MemoryStore` does.
- `saveMeta`, `saveChunks` and `delete` send the lock headers of the world's token. Without a
  token they reject `PiStoreError('elsewhere')`.
- `saveChunks` encodes before its first `await` (the snapshot rule of `IdbStore`). It wraps
  each record as `{ key: chunkKey(cx, cz), record }`, sends at most `STORAGE_CHUNKS_PER_REQUEST`
  per request, and sets `keepalive: true` on a request whose body is at most
  `PI_KEEPALIVE_MAX_BYTES`.
- A rejected fetch or a timeout is `unreachable`. A non-2xx answer is `server`. An answer whose
  JSON does not fit (strict decoding, never `any`) is `server`.
- Unit tests also cover these (`piStore.test.ts`, with a fake `fetch` where the real server
  cannot show it): timeout → `unreachable`, a 500 → `server`, junk JSON → `server`, 600 chunks
  → three requests, keepalive set only on small bodies, `X-MC-Site` sent only when `site` is
  set, lock headers on every write.

**A8. `RoutedStore`.** `src/save/routedStore.ts` is pure:

```ts
export type WorldLocation = 'device' | 'pi';
export type LocatedEntry = WorldListEntry & { location: WorldLocation };
export interface LocatedList {
  entries: LocatedEntry[];
  piFailed: boolean;
}
export class RoutedStore implements WorldStore {
  constructor(device: WorldStore, pi: WorldStore | null);
  listLocated(): Promise<LocatedList>; // a Pi list that rejects → device entries, piFailed true
  createAt(location: WorldLocation, meta: WorldMeta): Promise<void>;
  locationOf(id: string): WorldLocation | null;
  // WorldStore: list() = entries of listLocated() without `location`; create() = createAt('device');
  // load/saveMeta/saveChunks/delete route by locationOf(id); an unknown id rejects.
}
```

- The merged order is the order of `listEntries`. To get it, `saveFormat.ts` exports its
  comparison as `compareListEntries` (a pure refactor, with no change of order).
- An id present in both stores is listed once, from the device. `routedStore.test.ts` checks
  this.
- The routing map is filled by `listLocated` and `createAt`, and an entry is removed by
  `delete`.

**A9. Docs.**

- A new `server/CLAUDE.md` (at most 3 000 bytes): files, the Node-only rule, how to run it.
- A new `docs/storage-details.md`: the protocol table of section 4, the lock rules of decision 7,
  the file layout, and a first version of "For the Pi side" (section 7).
- `src/save/CLAUDE.md`: one paragraph on `RoutedStore` and `PiStore`, linking
  `docs/storage-details.md`.
- Root `CLAUDE.md`:
  - project structure: `server/`
  - tech stack: "Pi storage server: Node standard library only, `server/storage/`"
  - commands: `npm run storage`
  - "Where the rules are": `server/CLAUDE.md` and `docs/storage-details.md`
  - the status row "Storage 1a"
- `scripts/ci/docsBudget.mjs`: add `server/` to `PATH_PREFIXES` (with a test case in
  `docsBudget.test.ts`), so paths under `server/` are link-checked.
- The docs budget must pass.

### Acceptance criteria (Part A)

| AC    | Criterion                                                                                                                                   | Checked by                            |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| AC-A1 | Every case of A5 passes, against the real HTTP server, with a fake clock for the lock                                                       | `storageCore.test.ts`                 |
| AC-A2 | `MemoryStore`, `PiStore` (real server) and `RoutedStore` pass the same contract (A6)                                                        | the three contract runs               |
| AC-A3 | `PiStore` failure mapping, batching, keepalive and headers as listed in A7                                                                  | `piStore.test.ts`                     |
| AC-A4 | `RoutedStore`: a failing Pi list still lists the device worlds with `piFailed: true`; routing per id; a duplicate id is listed once         | `routedStore.test.ts`                 |
| AC-A5 | Client and server constants agree                                                                                                           | `protocol.test.ts`                    |
| AC-A6 | `server/` imports only `node:` modules and its own files; `src/` does not import `server/` outside tests                                    | ESLint rule (`no-restricted-imports`) |
| AC-A7 | The server writes atomically: no `.tmp-`/`.trash-` left, and a reader never sees partial JSON (a test reads while 50 writes of one key run) | `storageCore.test.ts`                 |
| AC-A8 | Nothing on screen changed: no reference screenshot changes; a CI build makes no request to `api/storage` (the e2e of B checks the same)     | CI `e2e-game`, references             |
| AC-A9 | `npm run check` and `npm run build` pass; the coverage threshold holds with `server/` in scope                                              | CI                                    |

Tests are deterministic: no wall-clock waits. Lock expiry comes from the injected clock, the
timeout test from a fake `fetch` that never answers plus a short `timeoutMs`, and the
reader-during-writes test counts results.

## 6. Part B – the shell (about 0.75 units)

Starts from `main` after Part A is merged. Branch: the session's branch.

### Steps

**B1. Configuration.** `src/game/storageConfig.ts` (pure, in the discipline list):
`piStorageFrom(env: { piStorage?: string }, search: string): { site: string | null } | null`.

- `null` means the Pi option is off. It is on when `pistore=1` is given, or when `pistore` is
  absent and `env.piStorage === '1'`. `pistore=0` turns it off.
- `site` comes from `pisite` when it matches the site pattern, else `null`.
- `Game` reads `import.meta.env.VITE_PI_STORAGE`. `src/vite-env.d.ts` (or the existing env
  typing) declares it.

**B2. Device holder.** `src/game/deviceId.ts` (pure, in the discipline list, storage injected):
`deviceHolder(storage, randomBytes)`. It reads `markuscraft.device.v1` or creates a 22-character
base64url id and stores it. It is called only through `PiStore`'s `holder` callback (decision 7).

**B3. Proxy for dev, preview and tests.** `vite.config.ts`: `server.proxy` and `preview.proxy`
send `/api/storage` to `http://127.0.0.1:9100` (headers pass through, so `pisite` reaches the
server). `playwright.config.ts`: a third `webServer` runs `npm run storage` (URL
`http://127.0.0.1:9100/api/storage/v1/health`, `reuseExistingServer: !process.env.CI`).

**B4. Stores in `Game`.**

- `openStore` builds `new RoutedStore(idbStore, piStore)`. `piStore` is `null` when the Pi
  option is off.
- `this.store` becomes that `RoutedStore`. Keep a typed field `this.routed` for `listLocated`,
  `createAt` and `locationOf`.
- `refreshWorldList` uses `listLocated`. When `piFailed` is set it shows the menu message
  `TEXT_PI_LIST_FAILED = 'Worlds on the Pi cannot be shown right now.'`.
- Test mode (`test=1`, also with `save=1`) is unchanged and never uses the Pi.

**B5. Menus.** `src/ui/WorldMenu.ts`:

- When the Pi option is on, the "New world" form gets a `choiceRow` "Saved on" (`data-location`,
  values `device` "This device" and `pi` "Pi", preselected `pi`) below the Mode row. The Stories
  view gets the same row above the story list. The chosen location goes with the form's submit
  and the story's start.
- A world list row gets a badge `.world-location` with "Pi" or "This device", only when the Pi
  option is on.
- With the option off there is no row and no badge, so the DOM is the same as today.

**B6. Opening, creating, deleting.** In `Game`:

- **Open** (`loadStoredWorld`): first the Web Lock (as today). Then, for a Pi world,
  `piStore.lock(id)`:
  - `elsewhere`: release the Web Lock and show
    `TEXT_OPEN_ELSEWHERE = 'This world is open on another device. Try again in a minute or two if it was closed there.'`
  - `unreachable`: release the Web Lock and show `TEXT_PI_UNREACHABLE = 'The Pi cannot be reached.'`
- **Create** (`createStoredWorld`, `createStoryWorld`, `storeNewWorld`): `createAt(location, meta)`,
  then for a Pi world `lock`.
- **Story restart:** delete and create in the world's own location (`locationOf`), holding the
  Pi lock for the delete.
- **Delete:** Web Lock, then for a Pi world `lock`, then `delete` (which frees the lock).
  `elsewhere` shows `TEXT_OPEN_ELSEWHERE`.
- `closeWorld` calls `piStore.unlock(id)` after the save succeeded. `pagehide` calls `saveNow()`
  and then `unlock(id, true)`. Both are best effort.

**B7. The heartbeat.** `src/game/piLock.ts` (pure, in the discipline list) contains
`class LockKeeper`. Its constructor takes `beat: () => Promise<LockOutcome>` and `intervalMs`.

- `tick(nowMs)` starts a beat when one interval has passed since the last one and none is under
  way.
- `state: 'held' | 'unreachable' | 'elsewhere'`. A beat that rejects `unreachable` gives
  `unreachable`, and the next tick retries. A beat answered `elsewhere` gives `elsewhere`.
- `Game` creates a keeper when a Pi world is opened and drops it in `closeWorld`. It ticks from a
  `setInterval` of `PI_LOCK_HEARTBEAT_MS / 4`, so it also runs in a hidden tab and for a room
  host, with `performance.now()`.
- Unit tests use a fake `beat` and pass times as numbers.

**B8. Save state and warnings.**

- `Autosave` gains `get lastFailure(): unknown`, the thrown value of the last failed write
  (`null` after a success). This is a unit-tested change in `autosave.test.ts`.
- `Game` derives one save problem, in this order:
  1. a write failed with `PiStoreError` `elsewhere`, or the keeper is `elsewhere`:
     `TEXT_SAVE_ELSEWHERE = 'Opened on another device – this world is no longer saved here.'`
  2. a write failed with `unreachable` or `server`, or the keeper is `unreachable`:
     `TEXT_SAVE_PI_UNREACHABLE = 'Pi not reachable – not saved yet. Retrying…'`
  3. any other failure: `SAVE_FAILED_TEXT`, as today
- The pause menu shows it through `setSaveState`. The HUD shows it in a new line `.save-warning`
  (top centre, below the quest line; hidden while there is no problem), so it is visible during
  play.
- `beforeunload`: while a Pi world is open, `autosave.dirty` is true and there is a save problem,
  the handler calls `preventDefault()` and sets `returnValue = ''`.
- "Save and back to worlds" keeps refusing to close an unsaved world. Its pause hint shows the
  save problem.
- The test API: `getState().save` gains `location: 'device' | 'pi' | null` and
  `problem: string | null` (the text). `__mc.saveNow(): Promise<void>` runs `saveNow`.

**B9. A room on a Pi world.** Nothing changes in `src/net/`. The host's autosave writes through
the `RoutedStore`. A guest's world is never saved (as today). `HostSession` needs nothing new.

**B10. Docs.**

- `docs/storage-details.md`: the shell part (B4–B8) and the final "For the Pi side".
- `docs/testing.md`: `pistore`, `pisite` and `npm run storage` in the URL parameter list.
- `e2e/CLAUDE.md`: how a spec uses its own `pisite`.
- `src/game/CLAUDE.md`: the new files.
- Root: the status row "Storage 1b" and the owner decision "No tokens or accounts for the Pi
  store (home network)".
- The report `docs/storage-1b-report.md` with "For the Pi side" (section 7). The budget must
  pass.

### End-to-end tests (Part B)

Every spec uses a unique `pisite` per test (for example `t-<testInfo.testId>` reduced to the
site pattern). All waits are on game state or DOM state, never fixed sleeps. Saving is forced
with `__mc.saveNow()`.

1. **`e2e/piStorage.spec.ts`**
   - (a) Without `pistore` there is no "Saved on" row and no badge, and no request goes to
     `api/storage` (`page.on('request')`).
   - (b) With `pistore=1`:
     - "Pi" is preselected
     - create a Pi world, place a block (test API), `saveNow`, then "Save and back to worlds"
     - the row shows the badge "Pi"
     - a device world created next to it shows "This device"
     - reload, open the Pi world: the block is there
     - `getState().save.location` is `'pi'`
   - (c) "New story world" (Developer tools on) with "Pi" creates a story world listed with "Pi".
   - (d) Delete the Pi world: it is gone from the list after a reload.
2. **`e2e/piLock.spec.ts`**
   - Two browser contexts (two devices), one site. Context 1 opens a Pi world. Context 2 (menu
     only) tries to open it and sees `TEXT_OPEN_ELSEWHERE`.
   - Context 1 goes back to worlds, then context 2 opens it.
   - In one context, a reload while the world is open (no release) reopens it at once (same
     holder).
3. **`e2e/piOffline.spec.ts`**
   - Open a Pi world. `page.route('**/api/storage/**', r => r.abort())`. Place a block and
     `saveNow`.
   - `save.problem` is the unreachable text, `.save-warning` is visible, and the pause menu shows
     it.
   - "Save and back to worlds" stays in the pause menu.
   - `page.close({ runBeforeUnload: true })` on a second page in the same state raises a
     `beforeunload` dialog (dismissed).
   - `unroute`, `saveNow`: the problem is gone and `dirty` is false. Back to worlds, reload, open:
     the block is there.
   - This spec allows `net::ERR_FAILED` console errors through a new fixture option
     `allowConsole: RegExp[]` (`test.use({ allowConsole: [/net::ERR_FAILED/] })` in this file
     only; the default is empty).
4. **`e2e/mpPiHost.spec.ts`** (multiplayer project)
   - The host opens a Pi world as a room, and a guest joins and places a block.
   - The host runs `saveNow`. A `GET api/storage/v1/worlds/<id>` from the spec (with the test's
     `X-MC-Site`) returns a chunk record containing that block's cell.
   - The guest's page made no request to `api/storage`.

### Acceptance criteria (Part B)

| AC     | Criterion                                                                                                                                                                                                                                                                                                                                | Checked by                                                                                   |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| AC-B1  | `piStorageFrom`: build variable on/off, `pistore=1/0` wins, `pisite` validated                                                                                                                                                                                                                                                           | `storageConfig.test.ts`                                                                      |
| AC-B2  | `deviceHolder` creates once, reuses, never writes before it is called                                                                                                                                                                                                                                                                    | `deviceId.test.ts`                                                                           |
| AC-B3  | `LockKeeper` beats once per interval, never two at once, and goes to `unreachable` and back and to `elsewhere`                                                                                                                                                                                                                           | `piLock.test.ts`                                                                             |
| AC-B4  | `Autosave.lastFailure` holds the thrown value and is `null` after a success                                                                                                                                                                                                                                                              | `autosave.test.ts`                                                                           |
| AC-B5  | **No data lost when the Pi is unreachable:** a Node test with `Autosave` + `PiStore` + the real server. Mark 3 chunks and the meta; close the server; tick twice past the interval (both writes fail, `dirty` stays true); start a server on the same root and port; tick. The stored records then equal all edits, and `dirty` is false | `src/game/piOffline.test.ts`                                                                 |
| AC-B6  | Lock lost to another device: after a second holder takes the expired lock, the first store's write fails `elsewhere`, and the save problem is `TEXT_SAVE_ELSEWHERE`                                                                                                                                                                      | `piOffline.test.ts` (and a pure `saveProblem` function in `src/game/saveProblem.ts`, tested) |
| AC-B7  | Spec 1 passes: choice, badge, persistence, story world, delete, no Pi request without `pistore`                                                                                                                                                                                                                                          | `e2e/piStorage.spec.ts`                                                                      |
| AC-B8  | Spec 2 passes: "open on another device", release, same-browser reclaim                                                                                                                                                                                                                                                                   | `e2e/piLock.spec.ts`                                                                         |
| AC-B9  | Spec 3 passes: visible problem, refusal to close, `beforeunload`, recovery without loss                                                                                                                                                                                                                                                  | `e2e/piOffline.spec.ts`                                                                      |
| AC-B10 | Spec 4 passes: the host of a room writes to the Pi, and the guest never requests it                                                                                                                                                                                                                                                      | `e2e/mpPiHost.spec.ts`                                                                       |
| AC-B11 | Without the Pi option every existing spec and reference screenshot is unchanged                                                                                                                                                                                                                                                          | CI `e2e-game`, `e2e-mp`                                                                      |
| AC-B12 | Every new spec passes `--repeat-each 3` locally; the shard time budget holds (rebalance `e2e/shards.json` if needed)                                                                                                                                                                                                                     | report                                                                                       |
| AC-B13 | `npm run check`, `npm run build`, `CI result` green; docs budget passes                                                                                                                                                                                                                                                                  | CI                                                                                           |

**Lab scenario (Definition of Done 4).** Storage adds no game element (no block, item, recipe,
creature, task or mechanic), so no lab scenario is needed. The quick start for a check by hand
is `/?pistore=1&pisite=check` against `npm run storage`. Record this in the report.

**Device tests.** None. The feel values are the constants of A1 and B7 (heartbeat 20 s, expiry
90 s, request timeout 10 s). Name them in the report.

## 7. For the Pi side (to repeat in the Part B report, without addresses)

About 0.25 units in `pi-infra`, done after Part B is merged (Part A changes nothing the Pi has
to do; it may install the server early).

1. **Service.**
   - A systemd unit runs `node server/storage/storageServer.mjs --socket <run dir>/storage.sock
--root <state dir>/markuscraft-storage` from a copy of `server/storage/` taken from `main`
     at each main publish. Restart it only if those files changed.
   - It runs under its own system user and gets the usual hardening (read-write only on its
     state dir).
   - Node 22 from the existing install.
2. **nginx.**
   - In the per-site configuration (main and PR sites), `location /api/storage/` proxies to the
     socket.
   - `proxy_set_header X-MC-Site $site;` always overwrites the client's header (decision 4).
   - `client_max_body_size 8m`, no caching, and timeouts above the client's 10 s.
3. **Build variable.** `VITE_PI_STORAGE=1` for main and every PR build.
4. **Cleanup.** When a PR preview is removed, delete `<state dir>/markuscraft-storage/pr-<n>`.
   Worlds belong to the site, so they go with it.
5. **Backup.**
   - Nightly, copy the storage root to a second medium (not the SD card) and keep at least 7
     nights.
   - Files are only ever replaced by rename, so a plain recursive copy is consistent per file.
   - Restore once as a test and record it in `docs/measurements.md`.
6. **Health.** The existing health run checks `GET /api/storage/v1/health` per site and the free
   space of the state dir.
7. **Rollback.** A main build from before Part B does not offer the Pi. Pi worlds then stay
   untouched on the Pi until a current build is back. No data is lost.
8. **Hub file.** Tidy `sync/status.md` below its 6 KB limit (it is at about 7.9 KB). For example,
   fold the finished rows of section 3 into one line each, and move history into git. Do it in
   the next `/sync`.

## 8. Test strategy (summary)

- **Server:** real HTTP in Node, temporary roots, an injected clock and tokens. No sleeps.
- **Stores:** one contract (`src/testing/storeContract.ts`) for `MemoryStore`, `PiStore` (real
  server) and `RoutedStore`. `IdbStore` is not run in Node (no new dev dependency). The existing
  browser specs keep covering it.
- **Shell logic:** pure helpers (`storageConfig`, `deviceId`, `piLock`, `saveProblem`) with unit
  tests. `piOffline.test.ts` proves that nothing is lost across an outage.
- **Browser:** four specs (section 6) against the local reference server through the preview
  proxy, isolated per test by `pisite`. The gate stays deterministic: counts and state, no time
  limits.
- **CI:** the reference server starts as a Playwright `webServer` in every e2e shard. No Pi is
  involved.

## 9. Out of scope

- Moving or copying worlds between the device and the Pi (export/import stays a backlog idea;
  decision 13 keeps it possible).
- Access tokens, accounts, TLS between nginx and the server.
- The Pi as a permanent world host (no headless simulation).
- Any change of the save format or of world generation.
- A local outbox of unsaved Pi writes (decision 8).
- An "Open anyway" that pushes another device out (decision 7).
- Telling a room's guests that the host's world is not being saved.

## 10. Changes to the original scope

| #   | Change                                                                                                                                                           | Reason                                                                                                                                    | Agreed            |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| 1   | Parts cut as A = server and stores (no UI), B = shell, lock in the game, offline behaviour; not A = store and menu, B = lock and offline                         | In the original cut, A could reach `main` with Pi worlds but no lock, and two devices could overwrite one world                           | Owner, 2026-12-20 |
| 2   | A build variable `VITE_PI_STORAGE` (and `pistore`, `pisite` URL parameters) decides whether the Pi is offered                                                    | A runtime probe would request the Pi from GitHub Pages and log a 404 console error (also failing e2e)                                     | Owner, 2026-12-20 |
| 3   | Every write carries the lock token; a free lock is re-taken by the same holder on a write or heartbeat                                                           | A lock can expire while a laptop sleeps or the Pi restarts; without the token check a device that lost the lock could overwrite the world | Owner, 2026-12-20 |
| 4   | Lock expiry 90 s, heartbeat 20 s (instead of about 30 s)                                                                                                         | Chromium runs timers in a background tab only about once a minute; a short expiry would drop a room host's lock                           | Owner, 2026-12-20 |
| 5   | Pi unreachable: warn and retry, plus `beforeunload`; a closed tab on a phone may lose what was not written since the Pi went away (known limit), no local outbox | Android often skips `beforeunload`; an outbox needs conflict rules (about +0.3 units) for a rare case on the home network                 | Owner, 2026-12-20 |
| 6   | "Saved on" also in "New story world"; "Pi" preselected                                                                                                           | Story worlds in rooms should be able to live on the Pi; the Pi is the home of shared worlds                                               | Owner, 2026-12-20 |
| 7   | The same browser may reclaim its own lock at once; other devices wait for the expiry; no "Open anyway"                                                           | A crashed or reloaded tab should not lock its owner out; no device can push another out                                                   | Owner, 2026-12-20 |
| 8   | The Pi runs the storage server from `main` only                                                                                                                  | One server per Pi; a PR's server change is tested in CI, and the API is versioned                                                         | Owner, 2026-12-20 |

## 11. Sizing

Part A about 0.6 units, Part B about 0.75 units (four specs, the menu, the lock in the game).
That is 1.35 units in this repository, close to the owner's 1.3. The Pi side is about 0.25 units
(section 7). The risk is mostly in Part B's `Game` wiring. If B runs long, the order of priority
is B1–B8 and specs 1–3 first, then spec 4 and the docs.
