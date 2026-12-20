# Camp 1b report: respawn point, rest and the night skip

Plan: `docs/camp-1-plan.md`, section 5. Branch `claude/clever-hawking-bjunf6`. Details of the
mechanics: `docs/camp-details.md`.

## What was built

- **Save format 9** (`respawn` on every player record; `src/save/respawnSave.test.ts`).
- **Action `rest`** in both modes (bind, refuse in danger, `locked`), `src/health/rest.ts`,
  `respawnBinding.ts` (a broken campfire clears every binding, present and departed players).
- **Single-player skip**: the session sets the time to 0.02 at once; the screen fades
  (`REST_FADE_MS`) and says "You rested until morning".
- **Respawn at the campfire** (`respawnStand`, `World.peekBlock`), fall back to the world start.
- **Rooms**: host message `rest`, all must rest, notices "Anna is resting", the line "Resting – n
  of m players", "(resting)" in the pause menu's list.
- **Map layer `respawn`** ("Your campfire", shape `flame`).
- **`Story.campfires`** switch (false: `rest` refused `locked`, recipe 29 locked).
- **Lab scenarios** `campfire-rest`, `campfire-respawn` (`Scenario.respawn`), test API
  `getState().respawn` and `holdRestFade`.

## Acceptance criteria

| AC     | Result | Where                                                                     |
| ------ | ------ | ------------------------------------------------------------------------- |
| AC2.1  | met    | `src/save/respawnSave.test.ts`                                            |
| AC2.2  | met    | `src/actions/rest.test.ts`, `pipeline.test.ts`                            |
| AC2.3  | met    | `rest.test.ts`, `src/net/restNet.test.ts`                                 |
| AC2.4  | met    | `rest.test.ts` (local session; in place of `session.test.ts`)             |
| AC2.5  | met    | `src/health/respawn.test.ts`                                              |
| AC2.6  | met    | `rest.test.ts`, `restNet.test.ts`, `e2e/campfireRespawn.spec.ts`          |
| AC2.7  | met    | `restNet.test.ts`                                                         |
| AC2.8  | met    | `restNet.test.ts`; `guardsNet.test.ts` unchanged                          |
| AC2.9  | met    | `states.test.ts`, `catalogue.test.ts`, `e2e/campfireRespawn.spec.ts`      |
| AC2.10 | met    | `src/story/campfire.test.ts`                                              |
| AC2.11 | met    | slow pass green; Story 2 pacing unchanged (largest gap 255 s, tour 3 169) |
| AC2.12 | met    | `e2e/campfireRest.spec.ts`, reference `rest-fade.png` (looked at)         |
| AC2.13 | met    | `e2e/campfireRespawn.spec.ts`                                             |
| AC2.14 | met    | `e2e/mpRest.spec.ts` (`--repeat-each 3`)                                  |
| AC2.15 | met    | `registry.test.ts`, `lab.spec.ts`, `labOpen.spec.ts`                      |

Also run locally: `campfire`, `health`, `chestHint`, `signs` (the place input is routed).

## Measured numbers

- `npm run check`: about 4 minutes. New specs each passed `--repeat-each 3`.
- Story 2 pacing run (`scripts/storyPacing.ts story-2`): identical to 1a.
- Traffic: one `rest` message per recipient and change of the set (AC2.8).

## Decisions and deviations

- The lab pit of `campfire-respawn` is 7 deep, not 6: a fall of 7 costs 3 at health 2.
- Single-player has no resting state; the skip is instant. A `'resting'` result suppresses
  "Respawn point set".
- `World.peekBlock` reads unloaded chunks for the respawn spot.
- `lockedRecipes` on `ProgressTables` carries the story switch.
- The place input on a campfire rests, so a block cannot be placed against a campfire's face.
- The session learns the time of day from the screen (`host.time()`), because a first click
  on a fresh page came before the first `noteStory`.
- Test API additions: `getState().respawn`, `holdRestFade`. Pipeline rule allowances for
  read-only uses of `respawn` in `Game.ts`, `testApi.ts` and the scenarios.
- Feel values (constants in `src/game/config.ts`): `REST_SAFE_MS` 10 000, `REST_MOVE_SLACK` 0.3,
  `REST_MORNING_TIME` 0.02, `REST_FADE_MS` 1200.

## Known issues

- No spec asserts the "(resting)" mark in the pause menu list (the list is built from the
  same state as the notices, which `mpRest.spec.ts` checks).
- No pull request is opened by this session; the owner asks for it.

## Suggestions

- Several campfires per player or a shared room respawn were not planned.

## For the Pi side

Protocol: records carry `respawn`; a new host-to-guest message `rest { resting, time? }` and an
optional `rest: 'danger'` on the result message. Save format 9: an older build lists such a
world as "Saved by a newer version". No build variable, no address.
