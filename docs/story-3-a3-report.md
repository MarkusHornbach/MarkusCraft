# Story 3, second half, A3 report: the larder and the fire road

Plan: `docs/story-3-half-2-plan.md`, section "A3". Branch `claude/story-3-half-2-a3`. Package 3 of 6 of the chain.

## In short

- In the neutral test story `kit-road` six pieces of food in one chest join the fire bowls: from a burning bowl a player travels to every other one that somebody has used, until a lever ends it.
- It works alone and in a room, where each travels on their own; also to bowls no screen has loaded. There is no screen for it yet: that is A4.
- No save format change (10), no new block or item. `story-3` uses none of it; its pin is green and untouched.

## What was built

How it works: `docs/story-3-details.md`, "Food in one chest and the fire road"; how to use it: `docs/story-kit.md`, "Food in a chest and bowls that lead to each other".

1. The condition `foodIn` (`src/story/places.ts`, `src/story/conditions.ts`); templates `test-road`, `test-bowl`; story `kit-road`.
2. `Story.fireRoad` (`src/story/fireRoad.ts`), the flags `road.<id>`, which stops are known, the rules of `checkStory`.
3. The action `travel` alone, and `rest` that only binds (`bind: true`).
4. `travel` in a room.
5. The end of the road and its words.
6. The story bot, the traffic, the scenario `story-road`, `e2e/storyRoad.spec.ts`.

## Acceptance criteria

| AC    | Result | Where                                                                                                                                                                                        |
| ----- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC3.0 | met    | `npm run check`, `npm run build` without warnings; `src/story/story3/pin.test.ts` untouched; a test per rule of `checkStory` in `src/story/check.test.ts` and `src/actions/fireRoad.test.ts` |
| AC3.1 | met    | `src/actions/larder.test.ts`; by a guest: `src/net/travelNet.test.ts`                                                                                                                        |
| AC3.2 | met    | `src/actions/travel.test.ts`, "refused journeys"                                                                                                                                             |
| AC3.3 | met    | there, "a journey"                                                                                                                                                                           |
| AC3.4 | met    | `src/actions/fireRoad.test.ts`                                                                                                                                                               |
| AC3.5 | met    | `src/net/travelNet.test.ts`, the room with 0, 80 and 200 ms each way                                                                                                                         |
| AC3.6 | met    | there, "the traffic": 8.9 kB/s with four players, of whom three travel every two seconds (limit 20)                                                                                          |
| AC3.7 | met    | `src/bot/road.test.ts` (five beginnings alone, three with a second player who travels on its own)                                                                                            |

**Bytes:** a guest's question 84 (`travel`), the answer 65 to 67, of which the place takes 20. No new message kind; the end's words are a `tell` as before.

## Decisions and deviations

- **Both bowls count as used on a journey:** the one left and the one reached.
- **To the bowl one stands at** the answer is `noStop`; from a bowl that is no burning stop, `noRoad`.
- **Nobody lands in the fire's cell, nor on a corner no free side leads to.** A death may still wake there as before; a journey may lead beside a wall, so its place is chosen more strictly (`travelStand`).
- **The road's conditions are for the world only:** no time, area, block or light in `when`, `ended.when`, `known`. A screen without the whole world (A4's list) judges them the same way as the host. A flag set by a trigger stands in.
- **`checkStory` asks more than the plan:** a protected bowl with a fire and room beside it, two to 16 stops, short names, and that nothing else sets or clears `road.<id>`.
- **"Ended" is said only if the road had been open,** to the player who uses a bowl first after it.
- **The place in the answer is three whole numbers,** the cell one stands in.
- **A guest's poses are dropped until one with the teleport mark comes,** whatever moved it: a death on the way ends the wait too.
- **The rest that only binds** says nothing of the night, burns no fuel and wakes no waiting for others in a room.
- **"5 seeds" for the bot** means five beginnings (time of day, place), as in A1 and A2; for the pair also the guest's food, its pace and the network's delays.
- **The bot's way to the far bowl:** the first time on foot, later by the road, as for a player.
- **Pins extended because tables grew** (rows added, none changed): story list, German list, terrain checksum of `kit-road`, the developer list in `e2e/story.spec.ts`, the action lists in `handLamps.test.ts` and `bodyRules.test.ts`.

## Constants (`src/game/config.ts`)

`STORY_FOOD_MAX` 64, `STORY_STOPS_MAX` 16, `STORY_STOP_NAME_MAX` 24 (limits for authors). No open feel value: a journey takes no time of its own; how it looks is A4's. `ROAD_SAVES` 32 in `src/bot/story.ts` is the bot's.

## Review

An independent reviewer (a sub-agent that saw only the plan's section and the diff) found no blocker.

| No. | Severity   | Finding                                                                                                                                    | Settled                                                                                                                                                                                     |
| --- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | should fix | An untouched story chest counted as soon as somebody moved things within their own bag with it open: every accepted move stored the chest. | The sessions store no chest for a move within the bag any more (`movesWithinBag`); test in `larder.test.ts`. Rearranging the stacks inside the chest still counts: somebody has touched it. |
| 2   | note       | A rest that only binds did not end a rest that waited for the others in a room.                                                            | It does; test in `travelNet.test.ts`.                                                                                                                                                       |
| 3   | note       | A teleport mark that still waited for the send rate could reach the host after `travel` and pass for the arrival.                          | The guest sends it before the journey; test in `travelNet.test.ts` at all three delays.                                                                                                     |

## The tests of this session

`npm run affected`: 34 slow and solo unit files (with `src/bot/firstHalf.slow.test.ts`) and 53 browser tests, green, before the review's fixes; after them `npm run check`, `npm run build`,
`e2e/storyRoad.spec.ts` and the two chest specs ran, green. The gate runs the final state.

## The nightly at the start

The issue "Nightly status" named an older commit, so the nightly was dispatched on `main` (`6967ca7`, run 51949035851): green. The red one before it (run 51937487254) had failed in `e2e/piStorage.spec.ts`, which A2 had put
into quarantine.

## Known issues

None.

## For the Pi side

Nothing to do.

## Handover

- **For the list (A4):** `session.fireRoad()` gives `{ state: 'closed' | 'open' | 'ended', stops }` for `LocalSession` and `HostLocalSession`; `stops` are the known, burning ones in the story's order, the bowl one stands at among them.
  A guest's `ClientSession` has no such door: ask the pure functions of `src/story/fireRoad.ts` (`roadState`, `burningStops`, `stopAt`) with the guest's flags and the story's cells.
- **Opening it:** `rest` with `bind: true` binds and marks the bowl as used without sleeping. **Going:** `travel { x, y, z, to }`; the answer has `travel: { x, y, z }`, and `Game.onActionResult` moves the screen already.
- **Refusals that need words:** `noRoad`, `noStop`, `danger`, `noRoom` (and `reach`). They have none yet; no player can cause one before A4.
- **Flags of the engine:** `road.<id>`, `fire.road-said`. **Tell code:** `road.ended` (its words come from `fireRoad.ended.say`: `Tell.text(rules, locks, road)`).
- **Conditions:** `{ foodIn, atLeast }`; `StoryEnv.states`, `StoryRunner.noteStates` after changed chests. **Blocks, tiles:** none new; the next free ids are still 37 and 42.
- **Scenario:** `story-road`. **Test helpers:** `src/testing/roadSite.ts` (`roadRig`, `roadWorld`, `roadCell`).
- **For part B:** `known` lets a player travel to a bowl nobody has used since the road was built. Never put it on a bowl behind a door that may be shut.
