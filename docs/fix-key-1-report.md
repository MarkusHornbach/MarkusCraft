# Fix Key 1 report – the radar zoom key on a German keyboard

A bug fix after Map 1b, asked for directly by the owner (no plan file): in the test lab
(`?lab=map`, the radar circle shown, the dev tools panel closed), pressing Z did not change
the circle's zoom (Map 1a, AC2.3: 32 → 48 → 96).

## What was built

- **The cause:** the keydown handler in `src/game/Game.ts` matched the key's position,
  `e.code === 'KeyZ'`. German QWERTZ keyboards swap Z and Y, so the key labelled Z sends
  `code: 'KeyY'` (`key: 'z'`) and never matched. The other suspects were checked and are
  fine: `isPlaying()` is true in the lab, the closed panel (`labTools.open` false, opened
  and closed by F4, Esc or "Close") lets the key through, and a new `circleZoom` reaches
  `Radar.step` and its draw key. `KeyM` and `KeyE` worked because they have the same place
  on QWERTZ.
- **The fix:** `src/input/keyLabels.ts` (pure, unit-tested, in the coverage scope):
  `isLetterKey(code, key, letter)` takes the key that types the letter (`e.key`), except
  a positional play key (`POSITIONAL_PLAY_CODES`: WASD, C, F, Space, Shift). A key that
  types no Latin letter falls back to the US position (`Key<LETTER>`). `Game.ts` uses it
  for Z. `KEY_HELD` in `src/input/Input.ts` is exported so a unit test pins that every
  held key is in `POSITIONAL_PLAY_CODES`.
- **Tests:** `src/input/keyLabels.test.ts`; in `e2e/mapLayers.spec.ts` the test "AC2.3:
  the key labelled Z zooms the circle on a German keyboard" sends the QWERTZ key events
  through the DevTools protocol (`pressByLabel`; `keyboard.press` always types the US key)
  and fails without the fix (the zoom stays at 48).

## Decisions and deviations

- **Labelled Z, not the position** (owner, 2026-12-05, asked before the fix): on QWERTZ
  the labelled Z zooms and the labelled Y does nothing. On AZERTY the labelled Z is the
  forward key (`KeyW`) and only moves; no key zooms there by keyboard (the settings row
  and the D-pad still do). Movement stays positional on every layout.
- E and M stay positional (`e.code`): they have the same place on QWERTY and QWERTZ, and
  the fix stays within the reported bug.

## Known issues

- AZERTY has no keyboard key for the circle zoom (see above).

## Checks

`npm run check`, `npm run build`, and `e2e/mapLayers.spec.ts` (with
`MC_CONTAINER_GPU_STALL=1`).

## Suggestions

- If AZERTY or other layouts matter, check the other letter shortcuts (E, M, F, C) by
  label in the same way.
