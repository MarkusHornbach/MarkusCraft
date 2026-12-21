# Fix Join 1 report: a join survives a connection that closes before the welcome

A small fix without a plan document (the owner's starting prompt of 2026-12-21). Branch
`claude/lucid-hawking-yvqcn1`, one pull request into `main`. Budget used: 1 of 2 `repeat.yml`
runs, 1 of 2 `nightly.yml` dispatches.

## Nightly at the start (session rule)

No nightly had run on `main` since Test 2b (`de3edf4`). Dispatched at the start: run 50866417382. Coverage, brakes, perf, quarantine (`mpChest` AC3.7 10 of 10), bounded repeat and
references green. The three failures Test 2b expected to fix passed: `lab` AC3.2 leaf-decay,
`leafDecay` AC1.10, `mpPiHost` AC-B10. **One failure:** `mpMenus` AC7.14, `room-panel.png` 4 964
pixels (0.11) different against the 0.08 limit. It passed in the four nightlies before it (two of
them with 2b's test font) and locally; the suite keeps no image. Classified as unstable, class C
(screenshot), quarantined in this pull request (`tests/quarantine.json`, a line in issue #70). The
next session that touches the room panel finds the cause; the entry leaves after 10 of 10.

## What was built

- **`ClientSession.join` tries again** (`src/net/ClientSession.ts`): a connection that closes
  before `ready`, while the host neither sent `bye` nor `reject`, ends the attempt with the new
  join failure `lost`, and `join` connects once more on the same signaling. At most
  `JOIN_ATTEMPTS` (3, `src/game/config.ts`) in all, and never past `JOIN_TIMEOUT_MS` (15 s): the
  join timeout now also ends a join that waits for a connection (`inTime`), so the total wait is
  not longer than before, and a connection that comes after the time is up is closed.
- **Real refusals end the join at once:** `reject` (`full`, `build`, `duplicate`) and the host's
  `bye` (`closed`) are never tried again. On a repeated attempt a room that is not found any more
  is `closed` (the host closed it), every other connect failure `lost`.
- **Texts:** every attempt closed: "Lost the connection to the host." (`JOIN_TEXT.lost`, the
  game's existing `TEXT_HOST_LOST`); the host closing the room stays "The host closed the world.".
- **No ghost, no doubled connection** (`src/net/HostSession.ts`): a `hello` from a peer id that
  already holds a member's channel is that guest itself (its first channel closed on its side
  only); the host closes the old channel, removes the member as `lost` (its record and place go to
  `departed`) and admits the new one, which gets them back. A second tab has its own peer id and is
  refused `duplicate` as before. The guest keeps its key, so its identity, name and items.
- **Visible, never hidden:** `ClientSession.joinRetries` counts the repeated attempts;
  `Multiplayer` logs `[net] join tried again N× after a closed connection` (`console.info`, not a
  console problem) and sums them in `getState().net.joinRetries`. `joinRoom` still joins exactly
  once and adds the annotation `join retried by the game` when the game tried again.
- **Test mode:** `net.join(code, { dropLinks: n })` closes the join's first n real channels as
  they open (`droppingNetwork`, only when the link counter exists, i.e. test mode).

## The cause

Not found: the channel that closes is the real WebRTC data channel (PeerJS) on a loaded runner,
and no trace of the closing was kept. One real defect on the way was found and fixed: a channel
that closed between `connect` resolving and `hello` setting `onClose` reported it to nobody, and
the join then waited for its timeout ("The host did not answer."). `hello` now checks `conn.open`.
The retry is the simplest safe fix that needs no protocol or signaling change: it uses only
messages and rules that exist (`hello`, the duplicate rule), and builds still never meet.

## Tests

- **Unit** (`src/net/joinRetry.test.ts`, `netRig` with planned breaks: `LinkBreak` `open`,
  `welcome`, `welcome-silent`): close before the welcome then success (both clocks), after the
  host admitted the guest and saw the close (its place kept, one entry), when the host never saw the
  close (replaced at once, the other guest's roster holds it once, actions work), a second tab
  still refused, every attempt closed (`lost`, both clocks), the join timeout kept, the host's
  `bye` during the join (`closed` at once), the room gone on a repeated attempt (`closed`), room
  full and another build (at once, no retry).
- **Browser** (`e2e/mpRooms.spec.ts`, "Fix Join 1"): the first real channel closed: the join
  succeeds with `joinRetries` 1 and the host lists the guest once; three closed channels: "Lost the
  connection to the host." and `joinRetries` 2.
- **`repeat.yml` run 50868896755** (head `bab570f`, × 20): `mpChest` AC3.7 20 of 20, `mpMenus`
  AC7.8 20 of 20 (its Test 2b bound, re-measured), the new test 20 of 20. `mpChest` AC3.7 left the
  quarantine (also 10 of 10 in the nightly's quarantine job). Its failure was rare: the unit tests
  are the evidence, the 20 runs only show nothing broke.
- `npm run check`, `npm run build`, `npm run affected` (47 browser tests, the slow and solo unit
  files) green locally.

## Why `lab=leaf-decay` opens slowly (investigation, 45-minute box)

Measured locally (software WebGL, preview build, time from `goto` to `isReady()`, two rounds):

| World                                          |               Ready | Frames to ready |
| ---------------------------------------------- | ------------------: | --------------: |
| `lab=leaf-decay` (1337, gen 4, balanced, many) |         4.0 / 3.7 s |         57 / 52 |
| `lab=campfire`, `lab=fall`                     |           1.8–1.9 s |           41–45 |
| `seed=1337&gen=4&terrain=balanced&trees=many`  |         3.4 / 3.0 s |         55 / 50 |
| the same, `trees=normal` / `few`               |           1.6–2.1 s |           40–48 |
| `seed=42`, gen 4, balanced, `many` / `few`     | 2.8–3.6 / 1.6–1.7 s |   55–60 / 35–40 |

Every "many trees" world is slow, lab or not (about 1.8×); the scenario adds about 0.5 s. All load
the same chunks (169 generated, 121 lit, 81 meshed) with the same chunk work per frame (about 7 ms).
In Node, for the same chunks around the start of seed 1337 (best of 3): generation 42 against 35 ms,
light 163 against 113 ms, meshing 415 against 351 ms: about 120 ms more in all. But the cutout
faces (leaves) grow from 22 780 (`few`) to 141 905 (`many`), six times. **The cost is drawing:**
each software-rendered frame draws six times the alpha-tested leaf faces (77 against 44 ms a
frame), and chunk loading is budgeted per frame, so fewer frames a second means a longer load. On a
loaded CI runner with several browsers that scales to 35 s.

**Recommendation** (not done here): give `leaf-decay` `trees: 'normal'` if its tree and hedge
still stand where the scenario needs them (a scenario change: check its anchor and blocks), or let
the test world load chunks without drawing until ready (a shell change for every lab). Generation,
light and the scenario's resolution are not the cause.

## Decisions and deviations

- Retries happen at once, without a pause: a pause would need time to pass, and under the step
  clock (test mode) nothing moves time during a join. `JOIN_ATTEMPTS` bounds them there.
- A repeated attempt whose signaling had to be opened again (a new peer id) can meet the guest's
  own first channel on the host inside `DUPLICATE_STALE_MS`; that `duplicate` is read as `lost`
  (tried again, then "Lost the connection"), never as "already in this world in another tab".
- The host's other players see the repeated join as "left" and "joined" when the host had admitted
  the first channel; with a channel closed before `hello` they see nothing.
- The quarantine of `mpMenus` AC7.14 was entered by hand in issue #70's table; the next nightly
  writes the table from `tests/quarantine.json` again.

## Known issues

- The cause of the closing channel is still open (see "The cause").
- `mpMenus` AC7.14 is quarantined with an unknown cause (class C).
- The nightly's "Too long" list is unchanged.

## For the Pi side

Nothing: no change to the Pi storage server, the signaling host or the build variables. The
repeated join is a new data channel on the guest's existing signaling peer, like a reconnect.
