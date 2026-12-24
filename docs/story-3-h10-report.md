# Story 3, first half, H10 report: places 4, the Lever House and the Eight Stones

Plan: `docs/story-3-half-1-plan.md`, section 6, "H10". Branch `claude/story-3-half-1-h10`. Package 10 of 14 of the chain.

## In short

- Chapters 5 and 6 can be played, alone and for two: five works in the far yard say how five levers must stand, the vault opens and is empty, its hole shows seven stones of eight, and the Tor key lies under the one it hides.
- Try it: `?lab=story-3-levers` (the inner door is open), `?lab=story-3-stones` (in the open vault), `?lab=story-3-key` (at home with the key, afternoon), `?lab=story-3` for the whole way. The trial's
  world is unchanged. No save format change.

## What was built

How it works: `docs/story-3-details.md`, "Places 4".

1. The far yard with its walls. 2. Five works, five levers, the asking, the vault. 3. The path, the hole, the ring. 4. The cellar, the key as a keepsake, the texts of play sections 7 and 8, chapters 5
   and 6, the mark on the map. 5. The bot from the inner door to the key, alone and for two. 6. Lab scenarios, browser test, pictures.

## Acceptance criteria

| AC     | Result | Where                                                                                                                                                                              |
| ------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC10.1 | met    | `farYard.test.ts`: all 32 settings through a real session; the look into each fire mouth from in front and from behind                                                             |
| AC10.2 | met    | `eightStones.test.ts`: 1 201 rays across, a grid of rays from every place in the vault, three points beside the path                                                               |
| AC10.3 | met    | `eightStones.test.ts`: every cell of ring, cellar and stair before and after the vault's stone was read                                                                            |
| AC10.4 | met    | `farBuilt.slow.test.ts` (way search with jumps round the doors, light, falls, traps), `keeperHouse.test.ts` (the trial's hash), `terrainV5.test.ts`                                |
| AC10.5 | met    | `src/net/keyNet.test.ts`                                                                                                                                                           |
| AC10.6 | met    | `src/bot/key.slow.test.ts`: 10 seeds alone, 3 for two, with wrong answers on the way; level 5 at 285 points. `house.slow.test.ts` seed 1 plays from the shore to the key in one go |
| AC10.7 | met    | `e2e/story3Levers.spec.ts`, three tests; reference `story3-eye-hole.png`: seven stones                                                                                             |
| AC10.8 | met    | below                                                                                                                                                                              |

## The pictures

`node scripts/trialViews.mjs <dir> day|night <views>`; software WebGL.

| Place, views                                                   | Day                                                                                                     | Night                                                                                   |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Yard (`yard-far-entry`, `-house`, `-over`, `-back`, `-window`) | good: five works of five materials, each with a chimney; the open Lever House is seen when one steps in | dark, but the kiln's red wall and the forge stand in their own light                    |
| Sawpit, mason's bench (`work-wood`, `-stone`)                  | good: a black fire mouth at eye height                                                                  | good: black                                                                             |
| Kiln, forge (`work-clay`, `-iron`)                             | good: a bright orange mouth                                                                             | good: the only light near by                                                            |
| Glass oven (`work-glass`, `-glass-behind`)                     | good: rubble and Merrin's stone in front, the glow at the back                                          | front black; behind good. The glow is not seen through the glass from in front          |
| Levers (`levers`)                                              | good: five levers on five materials in one look, the slate beside them                                  | dim: levers and slate can be made out                                                   |
| Hole (`vault-hole`, `far-hole`)                                | good: exactly seven stones, a clear gap between each two, also at a small render distance               | the storybook's "black" is nearly true: dark shapes before a dark sky, nobody can count |
| Path, ring (`path`, `ring-entry`, `-from-side`, `-over`)       | good: a straight old paving, eight stones alike on a sunken lawn                                        | dark; the stones can be told from the wood                                              |
| Cellar (`cellar`, `cellar-out`)                                | good: chest, three stones, two panes of Merrin's glass                                                  | the same                                                                                |

## Decisions and deviations

- **The five works stand** where the way through the yard passes the sawpit first and the forge last; which are warm is only seen by walking up to them. From the bunkhouse's window a part of the forge's glow shows.
- **Levers from left to right** in the slate's order (wood, clay, stone, glass, iron), as a player reads them.
- **One try costs about 55 steps** from the levers to the asking lever and back (plan: at least 40, storybook: about 60).
- **The ring lies three blocks lower than the land** (floor 50), the path with it; the storybook asks for a free line only. The land beside the path is cut 6 wide where it would rise into the view.
- **Twenty wild trees** whose crowns hung over path or ring are gone, trunk and leaves.
- **All eight stones show on the map as land,** alike: hiding one would point at it. The areas of the ring and of the eighth stone draw no outline; the ring's mark comes with the key.
- **A stone pickaxe** is needed for the eighth stone, as for any stone block a player digs; everybody at this point has had one.
- **One sentence of Merrin's stone in the cellar** is two now ("If you must, not now. The Hall below is dark, …"): it was too long for the writing rule. The storybook is corrected.
- **German:** "das Gewölbe" (vault), "der Fragehebel" (asking lever), "die Hall" stays a name (`docs/language-details.md`).
- **`story-3-key`** stands in the finished house with the key in the bag. The lab builds only near the start, so the ring far away is untouched and its chest holds a second key, in this lab world only.
- **The bot alone did not know a story's levers** (`Bot.ts` lists the parts of a story by hand); no earlier story needed one. It does now.
- **`Keeper`** moved from `house.slow.test.ts` to `src/testing/keeper.ts`, the way search's helpers from `worksBuilt.slow.test.ts` to `worksSite.ts`; both tests check what they did.

## The nightly at the start

`main` (`c55a03f`): dispatched, run 51550979838, **green**.

## Feel values

Shapes are constants of `farYard.ts`, `leverHouse.ts` and `eightStones.ts` (the works' places, the hole, the stones). 35 points for the vault and 45 for the key are the storybook's. No new number in `config.ts`.

## The tests of this session

@@TESTS@@

## Measured performance

Nothing in a hot path changed.

## Known issues

- At night nobody can count the stones through the hole, as the storybook says; no text tells the player to come back by day.

## For the Pi side

Nothing to do. (`sync/status.md` was not read: that repository is not among this session's.)

## Handover

- **Names:** flags, markers, areas: `docs/story-3-details.md`, "Places 4". The key's flag is `key.found` (`KEY_FOUND` in `eightStones.ts`), set once, for good, by whoever carries the key.
- **H11:** the next chapter is 1007. New words of play section 9 go to the front of `EVENTS` (`voicesHalf1.ts`), before `LEVER_EVENTS`. `?lab=story-3-key` is the evening's start: time 0.4, house finished
  (`home.stage-2`), 285 points.
- **What comes out of the back door:** it is open from `vault.open` on (`far.back-door`); the path and the ring are closed ground, the land beside them is not.
- **Bot:** `Keeper.playToKey` ends at the ring's entry with the key in the bag; `key.slow.test.ts` shows how to begin at the inner door in a second instead of ten.
- **Views:** `LAND['story-3']` and `FAR['story-3']` in `scripts/trialViews.mjs`.

## Review

@@REVIEW@@
