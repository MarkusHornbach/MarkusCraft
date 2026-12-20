# Storage 1a report: the storage server and the stores

Plan: `docs/storage-1-plan.md`, part A. Details: `docs/storage-details.md`. Nothing changes on
screen; no game element was added, so no lab scenario.

## What was built

- `server/storage/` (`protocol.mjs`, `storageCore.mjs`, `storageServer.mjs`), `npm run storage`.
- `PiStore` (`src/game/piStore.ts`), `RoutedStore` (`src/save/routedStore.ts`),
  `compareListEntries` in `src/save/saveFormat.ts`, the constants in `src/game/config.ts`.
- `src/testing/storeContract.ts` run for `MemoryStore`, `PiStore` and `RoutedStore`.
- ESLint rules for the `server/` boundary, `server/` in tsconfig, vitest and coverage, the docs
  budget's path prefixes.

## Acceptance criteria

| AC    | Result              | Where                                                                                        |
| ----- | ------------------- | -------------------------------------------------------------------------------------------- |
| AC-A1 | met                 | `server/storage/storageCore.test.ts`                                                         |
| AC-A2 | met                 | `src/save/storeContract.test.ts`, `src/game/piStore.test.ts`, `src/save/routedStore.test.ts` |
| AC-A3 | met                 | `src/game/piStore.test.ts`                                                                   |
| AC-A4 | met                 | `src/save/routedStore.test.ts`                                                               |
| AC-A5 | met                 | `server/storage/protocol.test.ts`                                                            |
| AC-A6 | met                 | ESLint `no-restricted-imports` (`eslint.config.js`)                                          |
| AC-A7 | met                 | `storageCore.test.ts` (no leftovers; reads during 50 writes)                                 |
| AC-A8 | met by construction | no game code uses the new files; CI `e2e-game`                                               |
| AC-A9 | see PR              | `npm run check`, `npm run build`, coverage in CI                                             |

## Decisions and deviations

- `RoutedStore.load` of an id it has not listed or created returns `null` instead of rejecting:
  the store contract demands `null` for an unknown id. `saveMeta`, `saveChunks` and `delete`
  reject as planned.
- The server's per-world queue is plain promise chaining; creates also queue per site so the
  world limit holds under races.
- A write does not extend a lock (only the heartbeat does).
- The `PiStore` contract run locks each world right after `create` (a write needs the token), via
  a wrapper in the test.
- `GET worlds` is sorted by id so the answer is deterministic.
- Reader test (AC-A7) checks that no read sees broken JSON while 50 writes run.

## Known issues

None.

## Suggestions for part B

Wire `RoutedStore` into `Game` as the plan's B4 says; `listLocated` needs no change.

## For the Pi side

Part A changes nothing the Pi has to do. The server may be installed early; the list is in
`docs/storage-details.md` and is repeated, final, in the part B report.
