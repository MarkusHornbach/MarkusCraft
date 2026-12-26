# Story 3, second half, A4 report: the fire road on the screen

Plan: `docs/story-3-half-2-plan.md`, section "A4". Branch `claude/story-3-half-2-a4`. Package 4 of 6 of the chain.

## In short

- The use of a bowl of the open fire road shows where it leads: the known bowls by name, "Sleep" by night, "Close". A choice by mouse, touch or controller takes the player there.
- The old picture darkens, the player stands at the other bowl, and the new picture shows when its ground is loaded and drawn. Until then no input counts and nothing hurts the player, alone and in a room.
- No save format change (10), no new block, item, action or message of the room. `story-3` uses none of it; its pin is green and untouched.

## What was built

How it works: `docs/story-3-details.md`, "The fire road on the screen (A4)".

1. The list: `roadList` (`src/story/fireRoad.ts`), `src/ui/RoadPanel.ts`.
2. Its three ways of input, focus, and what closes it.
3. The dark of a journey: `src/game/journey.ts`, `Game.startJourney`.
4. "Sleep" and the refusals in words.
5. The guest: its own list, and the host's shelter until its picture returns.
6. A fourth bowl `west` in `kit-road`, the scenario `story-travel`, two browser specs, a stop of the German walk, four pictures.

## Acceptance criteria

| AC    | Result | Where                                                                                                                                                                                                         |
| ----- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC4.0 | met    | `npm run check`, `npm run build` without warnings; `src/story/story3/pin.test.ts` untouched; no new story field, so no new rule of `checkStory`                                                               |
| AC4.1 | met    | `e2e/fireRoad.spec.ts`: mouse, touch, controller                                                                                                                                                              |
| AC4.2 | met    | there, "Sleep"                                                                                                                                                                                                |
| AC4.3 | met    | `e2e/mpFireRoad.spec.ts`                                                                                                                                                                                      |
| AC4.4 | met    | `e2e/fireRoad.spec.ts`, 640 × 360 in both languages; the walk `road` in `e2e/german.spec.ts` and `e2e/helpLanguage.spec.ts`                                                                                   |
| AC4.5 | met    | `e2e/fireRoad.spec.ts`: 260 blocks in the real loop; what the world itself has pending is read at the moment the dark goes: 0. The limit was never reached here. The limit's rule: `src/game/journey.test.ts` |
| AC4.6 | met    | the campfire, home and midnight specs are unchanged and green                                                                                                                                                 |
| AC4.7 | met    | "The pictures" below                                                                                                                                                                                          |

## The pictures

| Picture               | Verdict                                                                                                                                       |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `fire-road-night.png` | Good. Three bowls to choose, the one here is a pale frame with "You are here" and cannot be mistaken for a button. "Sleep" and "Close" apart. |
| `fire-road-day.png`   | Good. The same without "Sleep"; nothing else moves.                                                                                           |
| `fire-road-pad.png`   | Good. The focus frame is clear on the chosen row, the hint bar does not touch the panel.                                                      |
| `fire-road-touch.png` | Good. Rows about 50 px high, none too near to another.                                                                                        |

The first version showed the bowl here as a faded button, hard to read; it became the frame.

## Decisions and deviations

- **The player is moved at the answer, the dark is only the screen's.** The last picture of the old place stands still while the screen darkens over it. So place, record and room never disagree, and a refusal needs no dark.
- **A guest tells its arrival when its picture returns.** Until then the host lets nothing go for it, at most `ROAD_SHELTER_MS`. No new message was needed.
- **The dark ends when everything within the view distance is drawn,** not only the ground near the bowl; the chunks load with a larger budget meanwhile. `ROAD_FADE_MAX_MS` is the net. A hidden tab does not use it up.
- **A test page has no limit,** so a slow machine cannot change a test's result; the pages in the real loop have it.
- **The hint at the crosshair stays "Rest"** at every fire, as today: what a bowl offers would have to be asked every frame, and it needs far chunks.
- **After a hit** a bowl still opens its list, and the journey is refused in words. The list does not hide the bowls: the reason is worth more.
- **"Sleep" is a plain use of the fire,** with the same answers as today (too dark, danger, cold bowl).
- **The title "Where to?" and "You are here" are interface, the names and refusals are signs and help.**
- **`kit-road` got a fourth bowl** (four stops and 250 blocks are in the criteria). No pin or test of A3 changed.

## Constants (`src/game/config.ts`), feel values chosen carefully

`ROAD_FADE_MS` 400 (each way), `ROAD_FADE_MAX_MS` 6000, `ROAD_CHUNK_BUDGET_MS` 40. Not feel values: `ROAD_FRAME_MAX_MS` 1000, `ROAD_SHELTER_MS` 7000.

Measured in this container (software drawing, no evidence for real devices): the dark lasted 0.4 to 0.6 s at view distance 5 and 0.6 to 0.9 s at 8, for 150 and 260 blocks, with nothing missing afterwards.

## Review

An independent reviewer (a sub-agent that saw only the plan's section and the diff) found no blocker.

| No. | Severity   | Finding                                                                                    | Settled                                                                                                                                                         |
| --- | ---------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | should fix | E, M, Z and F4 still worked in the dark.                                                   | They do not; a screen whose answer comes late does not open either, and one that is open closes when a journey starts. Browser test "in the dark of a journey". |
| 2   | should fix | The checks of AC4.5 could not fail, and no 250 blocks ran with the real limit.             | The phone tests travel 260 blocks in the real loop and read the world's own pending chunks at the moment the dark goes.                                         |
| 3   | should fix | Input and harm in the dark, and closing by death, pause and the road's end, were untested. | Tests for a player alone and for a host, each with the same enemies biting after the dark; the three ways of closing are in `e2e/fireRoad.spec.ts`.             |
| 4   | note       | A tab hidden during a journey came back to missing ground.                                 | One frame counts at most `ROAD_FRAME_MAX_MS`; unit test.                                                                                                        |
| 5   | note       | A long first frame could show the new place before the screen was dark.                    | The clock starts with the first frame, as the darkening does.                                                                                                   |
| 6   | note       | A comment stood at the wrong method.                                                       | Moved.                                                                                                                                                          |
| 7   | note       | In Creative heartwood in the hand hid the list although nothing burns there.               | Only Adventure burns it; elsewhere the list opens.                                                                                                              |
| 8   | note       | A guest that died in the dark told the host it was awake.                                  | A death ends the dark without a word to the room; the waking tells it.                                                                                          |
| 9   | note       | This report was missing.                                                                   | It was held back for the review.                                                                                                                                |

## The tests of this session

`npm run affected` on the reviewed state: 34 slow and solo unit files green, 29 of 35 browser tests green. The other 6 (`e2e/german.spec.ts`, the walks `trial` and `story3`) failed for one real reason: the new
panel carried the sign panel's classes, so `.sign-close` meant two buttons. It has classes of its own now (`road-*`). Those 6, `e2e/fireRoad.spec.ts`, `e2e/mpFireRoad.spec.ts` and `e2e/signs.spec.ts` ran again:
green, the pictures unchanged. The gate runs the final state.

## The nightly at the start

The issue "Nightly status" named an older commit, so the nightly was dispatched on `main` (`9a45b48`, run 51957774622). Its result stands in the pull request. The one before it (`6967ca7`) was green.

## Known issues

None.

## For the Pi side

Nothing to do.

## Handover

- **Nothing to do for an author:** a story with `fireRoad` has the list by itself. A phone shows five bowls without scrolling.
- **Functions:** `roadList` (`src/story/fireRoad.ts`); `ROAD_REFUSALS`, `RoadPanel` (`src/ui/RoadPanel.ts`); `Journey` (`src/game/journey.ts`); `HurtEffects.darken`, `brighten`; `Game.startJourney`, `endJourney`.
- **Test API:** `ui.screen` `road`, `ui.road`, `getState().journey`; `isReady` and `whenIdle` wait for the end of a journey.
- **Fields, conditions, actions, flags, blocks:** none new; the next free ids are still 37 and 42.
- **Scenario:** `story-travel`. **`kit-road`:** bowl `west.fire`, 110 blocks west of the start.
- **German walk:** `walkRoad` in `e2e/germanWalk.ts`; a new place for names of help is named in `e2e/helpLanguage.spec.ts`.
