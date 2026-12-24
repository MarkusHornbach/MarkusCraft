# Story 3, first half, H5 report: tools 1

Plan: `docs/story-3-half-1-plan.md`, section 6, "H5". Branch `claude/story-3-half-1-h5`. Package 5 of 14 of the chain.

## In short

- Levers that stay or spring back, a key nobody can throw away, lamps taken by hand, a map that follows the story, land without natural enemies, and "Later in the story" in the recipe list work in the
  neutral test story `kit-tools`, alone and in a room.
- **Nothing was cut:** the narrowed map (step 6) and the three mark symbols (step 7) are in.
- No save format change. Stories without the new fields take the old code path.

## What was built

How it works: `docs/story-3-details.md`, "Tools 1"; how to use it: `docs/story-kit.md`, "Levers, the key, lamps by hand and the story's map".

1. Blocks 34 and 35, the action `pull`, `Story.levers`, the condition `pulled`, the prompt "Pull".
2. Item 277 `TOR_KEY`, the refusal `keepsake`, `Story.handLamps`.
3. `Story.mapLayers`, `outlinesSeen`, `Area.secret`.
4. `Story.enemiesKeepOut`, the unlock `{ later: true }`.
5. All of it for a guest; browser tests; lab scenario `story-tools`.
6. `Story.mapNarrow`.
7. The mark symbols `house`, `riddle`, `mine`.

## Acceptance criteria

| AC    | Result | Where                                                                                                                                  |
| ----- | ------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| AC5.1 | met    | `src/actions/lever.test.ts`, `src/net/leverNet.test.ts`                                                                                |
| AC5.2 | met    | `src/actions/handLamps.test.ts` (one row for every action kind; a new kind does not compile without a row), `src/net/toolsNet.test.ts` |
| AC5.3 | met    | `src/actions/handLamps.test.ts` (100 times; the trial's fixed lamps)                                                                   |
| AC5.4 | met    | `src/story/toolsMap.test.ts`; the existing map tests are unchanged                                                                     |
| AC5.5 | met    | `blocks.test.ts`, `items.test.ts` and the others: rows added, none changed                                                             |
| AC5.6 | met    | `e2e/storyTools3.spec.ts` (mouse, touch, lamp, layer, map), `e2e/mpStoryTools3.spec.ts` (the guest pulls)                              |

## Decisions and deviations

- **The room test is a file of its own,** `e2e/mpStoryTools3.spec.ts`: only `mp*` files run in the project for several pages.
- **"By key" is the place input** (right click, "Place", LT), as for signs, bowls and chests; there is no key for it on the keyboard in this game.
- **One input, one pull:** a held button does not pull again.
- **A lever that stays rests for 0.3 s** after a pull. Without it two players at the same moment would pull it up and down.
- **A lever without an entry** takes the pull and does nothing.
- **A trigger that only speaks:** a wrong answer has to be heard at every pull and changes no flag. So `checkStory` allows a trigger without `set` and `clear` if it needs a `pulled` and has a `say`;
  the message `flags` of a room may carry words alone. The protocol's shape is the same.
- **`secret` holds without `outlinesSeen` too.** No story had the field, so nothing changes.
- **The distance to a closed place** is measured to the nearest cell of its boxes, in all three directions.
- **`seen.<area>` is a flag like others:** settable for `checkStory`, but not "never read".
- **Story marks, the player and the others** in a narrowed map: marks are hidden, the others in the room stay visible.
- **The keepsake words** come on the notice line: "You keep this: the story needs it".
- **The key's icon** is a plain ring and bit in brass; a mountain in the ring could not be read at 16 pixels.
- **Pins adjusted because tables grew:** the texture checksum (tiles 0 to 38 are unchanged), the icons' checksum, the story list. `kit-tools` got its own terrain checksum.

- **One commit was pushed with the docs budget red** (54 bytes too many in the root file); the next one repaired it.

## The nightly at the start

`main` (`61f4538`), run 51469130099: green.

## Feel values chosen as constants

`LEVER_BACK_MS` 1000 and `SEEN_RANGE` 24 (the plan's), `LEVER_REST_MS` 300, `STORY_LEVERS_MAX` 32.

## The tests of this session

`npm run affected`: 34 slow and solo unit files and 92 browser tests, green. It ran before the review's fixes; after them `npm run check`, `npm run build` and `e2e/storyTools3.spec.ts` ran
again, and the gate runs the final state.

**CI, first run (51474945432):** one red test, `e2e/mpStoryTools3.spec.ts`. The test let go of the mouse after six steps, before the host had answered the guest's `startBreak` on the slower machine.
It holds the button until the block changed now; the game is unchanged (a torch in a room behaves the same).

**The deferred tests (run 51477854454):** 552 browser tests, two red, both a pinned list that a new thing makes longer: the buttons of the dev tools (`e2e/devPanel.spec.ts`, "Give" the Tor
key: 105) and the menu of test stories (`e2e/story.spec.ts`). Pins extended, the two tests ran again. The slow unit files over the local budget (bots of all stories, the trial's room, the home)
ran here once: 12 files, green.

## Known issues

- None known.

## For the Pi side

Nothing to do. (`sync/status.md` was not read: that repository is not among this session's.)

## Handover

- **For H6 and all later packages:** a new action kind needs a row in `src/actions/handLamps.test.ts`; the compiler says so.
- **A new item or test story** also needs the count in `e2e/devPanel.spec.ts` or the list in `e2e/story.spec.ts`; the gate may defer both.
- **For H7:** `secret: true` on protected places that shall not show; `{ later: true }` for the iron recipes; `enemiesKeepOut` with one large area round the start.
- **For H10 (the vault):** five entries in `levers` and one that springs; right = `all` of five `blockAt` and `pulled`, `once`, sets the flag that an `appearing` block reads; wrong = `all` of `pulled` and
  `not` the five, only a `say`. "Key found" is a trigger with `hasItem: Item.TOR_KEY` and `once`; `mapLayers.iron` and the marks read its flag.
- **The gallery:** `mapNarrow` with its area; it may be `secret`.
- **Tests:** `toolsRig`, `toolCell` in `src/testing/toolsSite.ts`; `lookAt` in `e2e/toolsYard.ts`.

## Review

One independent review of the whole diff before the pull request: no blocker, two "should fix", five notes.

1. **Should fix: a keepsake could be fed to a cell, and a keepsake that is food blocked a death.** No story does either. Fixed: feeding one is refused (`keepsake`), `hurt` is never refused, and
   `checkStory` refuses a keepsake that is food or that a feed takes.
2. **Should fix: many rows of the table for AC5.2 were refused for other reasons** and never reached the rule. Fixed: new tests for a placeable keepsake (set down, taken, fed), a chest broken
   with the key in it, and a deadly fall under the trial's rules.
3. **Note: the docs said a lever without an entry answers `gone`;** it takes the pull and does nothing. Text corrected.
4. **Note: `mapLayers` had no effect on `target` and `self`,** which are forced. Fixed: `checkStory` refuses them.
5. **Note: "New on the map" could come while the map is locked.** Fixed: no notice then.
6. **Note: a layer whose condition is an item, a place or the time brings no notice.** Kept: the notice compares flags and progress; written down in the details.
7. **Note: no controller test pulls a lever, and the notice was tested as a function only.** The browser test reads the notice in the game now. The controller uses the same place input as
   the mouse and the touch button, whose controller tests exist (signs, chests); no new one.

The reviewer read the fixes and the changed room test too: all settled, two more notes.

8. **Note: a placed keepsake that needs support or a tool could still be lost by the ordinary break rules.** Neither the key nor the lamp does. Written down in the details as a rule for choosing one.
9. **Note: a comment in `e2e/storyTools3.spec.ts` had the order of two notices reversed.** Corrected.
