# server/ — the Pi storage server

Plain Node 22 ES modules (`.mjs`) with `// @ts-check` and JSDoc types. Standard library only
(`node:` imports), no dependency, no build step: the Pi runs the files directly. `server/` never
imports from `src/`, and `src/` never imports `server/` except in tests (ESLint
`no-restricted-imports`). Protocol, lock rules, file layout: `docs/storage-details.md`.

## Files

- `storage/protocol.mjs`: the constants (patterns, limits, `PI_LOCK_TTL_MS`). The client keeps
  copies in `src/game/config.ts`; `storage/protocol.test.ts` checks they agree.
- `storage/storageCore.mjs`: `createStorageHandler({ root, now, randomToken, maxWorlds })`, a
  Node `(req, res)` handler. `now` and `randomToken` are injected for tests. Requests of one
  world run in order through a queue. Records are opaque JSON; only the envelope is checked.
- `storage/storageServer.mjs`: the command line (`--root <dir>` or `--temp`, `--port`,
  `--host`, or `--socket <path>`); prints `storage server listening`.
- `storage/storageCore.test.ts`: real HTTP on a temporary root, fake clock for the locks.

## Running

`npm run storage` serves a temporary root on `127.0.0.1:9100` (the e2e specs of part B use it).
Expected outcomes (exists, not found, elsewhere, full) are HTTP 200 with `ok: false`: Chromium
logs every non-2xx as a console error and the e2e fixture fails on that.

The Pi runs the server from `main`; a change here is tested in CI only. The API is versioned
(`/v1/`).
