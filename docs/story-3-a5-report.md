# Story 3, second half, A5 report: a finished world goes on

Plan: `docs/story-3-half-2-plan.md`, section "A5". Branch `claude/story-3-half-2-a5`. Package 5 of 6 of the chain.

## In short

- A world whose story was finished opens in a build with more chapters: the book goes on with the first new chapter, its introduction comes once, and tasks, points, bag, chests, blocks and flags are what they were.
- Who was saved on ground that a version took away stands on firm ground after the load, stored guests too.
- Proved with four worlds of the first half that the bot played and today's code saved, and with a rehearsal of a version 2 of `story-3` that is test data only. No save format change (10); `story-3`, its version and its pin are untouched.

## What was built

How it works: `docs/story-3-details.md`, "A finished world goes on (A5)"; for an author: `docs/story-kit.md`, "Versions".

1. `src/testing/nextHalf.ts` (the rehearsal), `src/testing/oldWorlds.ts`, `scripts/oldWorlds.ts`, four worlds in `src/testing/saved/`.
2. The book: the new chapter's page after the first step (`pageSince`), new tasks whose flag was set long ago (`noteUpdated`).
3. `Story.resettle` (`carriedOn` in `src/story/goesOn.ts`).
4. Recipes, map, slates, keepsakes and rooms go on by themselves; new map layers share one line (`Story.news`, `mapLineSince`).
5. `e2e/storyGoesOn.spec.ts` on the page `rehearse=1`.

## Acceptance criteria

| AC    | Result | Where                                                                                                                                                                                                                  |
| ----- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC5.0 | met    | `npm run check`, `npm run build` without warnings; `src/story/story3/pin.test.ts` untouched; a test per rule of `resettle` and `news` in `src/story/check.test.ts`; one older test changed on purpose, see "Decisions" |
| AC5.1 | met    | `src/story/goesOn.test.ts`, all four worlds. The only difference: `seen.…` flags of closed places near the player, which any build sets at the first step                                                              |
| AC5.2 | met    | there                                                                                                                                                                                                                  |
| AC5.3 | met    | there: on the stones over the shaft, at its edge, in the court, for the player, a guest and both waking places; with the marker built over or dug away; a player beside it is not moved                                |
| AC5.4 | met    | there: iron is made at once; the notices are "This story was updated" and "New on the map: Iron, Chest"                                                                                                                |
| AC5.5 | met    | there: bag, chest, guest's record                                                                                                                                                                                      |
| AC5.6 | met    | there, over the memory transport                                                                                                                                                                                       |
| AC5.7 | met    | there, and `src/story/goesOnBack.test.ts` for the way back to today's `story-3`                                                                                                                                        |
| AC5.8 | met    | `e2e/storyGoesOn.spec.ts`: the list, the page, bag, flags and health; left before its first step the world tells the news at the next load; after it was read, not again                                               |

## Decisions and deviations

- **A waking place on ground that is gone is given up** instead of moved to the marker: a waking place is a campfire's cell, and a marker without one cannot be it. That player wakes at the story's start, as after a campfire was broken.
- **`Story.news` is a second new field.** The plan names the introduction and the one line about the map; both need to know what a version added, and only the author knows. Without it nothing is told.
- **The version is stored as the old one until the news was told** (`Game.asStored`). Otherwise a world left in the pause menu, or in a fight, would never show its new chapter. A resettle that runs again changes nothing: nobody stands there any more.
- **The way back (AC5.7): a story version above the build's opens now, for all stories.** Before, such a world was listed as "Saved by a newer version". The test Kit 1a AC1.5 in `src/save/storySave.test.ts` says so now; an unknown story id is still "newer". Who would be inside a block goes to the story's start.
- **Something was lost and is cured for all stories:** an older build dropped the counts of tasks it does not know with its next step of the book. They are kept (`bookOf`).
- **The marker is only the first choice:** built over or dug away, the player stands beside it or in its column.
- **The rehearsal also clears the stones of the court,** so that AC5.3 can fail there: with the stones left nobody would have to be moved.
- **`rehearse=1` works only where `navigator.webdriver` is true,** so no player can save a world with the rehearsal. Its data are a small file of their own that is loaded only then.
- **What needs today's `story-3` and what needs the rehearsal are two test files:** terrain and camps are cached per story id.
- **No lab scenario:** the package adds no game element for players; the test page is `rehearse=1`.

## Constants

None new, no feel values.

## Review

An independent reviewer (a sub-agent that saw only the plan's section and the diff) found no blocker. All fixes are in the commit "story: news kept until told, …".

| No. | Severity   | Finding                                                                                  | Settled                                                                                                                  |
| --- | ---------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| 1   | should fix | A world saved before its first step never told the news.                                 | Stored as the older version until told; the browser test leaves it before the first step.                                |
| 2   | should fix | `resettle` could put a player inside a block set at the marker, or over a hole.          | `standNear` looks at the world's blocks; unit tests with a pillar, a wall and a hole; the kit advises a protected place. |
| 3   | should fix | Who stood beside the area, held up by its edge alone, was not moved and fell 7 blocks.   | The body's footprint counts where nothing else holds it; unit test.                                                      |
| 4   | should fix | AC5.6 took blocks and chests from a second load, not from the room.                      | They come from the room's world.                                                                                         |
| 5   | note       | The unit tests use a copy of `Game.loadWorld`; the real one is only in the browser test. | The browser test now compares bag and flags too, and the stored version. `openOld` is documented as the copy it is.      |
| 6   | note       | The waking place becomes the story's start, not the marker.                              | The first decision above.                                                                                                |
| 7   | note       | `noteUpdated` did nothing in a room opened before the first step.                        | `HostSession.noteHostUpdated`; unit test.                                                                                |
| 8   | note       | `checkStory` refused a deck over water as a target.                                      | Only cells up to the water's surface are wet; unit test.                                                                 |
| 9   | note       | The way back did not check the story's start for blocks.                                 | `standNear` there too.                                                                                                   |

## The tests of this session

`npm run affected` on the reviewed state: 34 slow and solo unit files and 72 browser tests green. `src/bot/firstHalf.slow.test.ts` (the bots of the first half): green. What the gate defers runs once on the branch; the run stands in the pull request.

## The nightly at the start

The issue "Nightly status" named an older commit (green), so the nightly was dispatched on `main` (`11d16cc`, run 51965836457).

It was red in one test, `e2e/padSoak.spec.ts`, Part B: "Execution context was destroyed, most likely because of a navigation". Not a fault of the game and not of the chain: the soak presses random controller buttons, its way depends on the frame pacing, and in the pause menu's settings it can change the
language, which loads the page again (since Language 1). Measured here: 9 of 9 green with the test's own seed; with 24 other seeds two runs ended by a reload from the settings screen. It is in quarantine (`tests/quarantine.json`) with this cause and the cure. The other red line, `e2e/helpLanguage.spec.ts`,
was in quarantine before.

## Known issues

- A guest who joins a room of an updated world reads the new chapter in the book; the page and the notices come on the host's screen only.
- An older build that opens a later world shows no hint that it is one.

## For the Pi side

Nothing to do.

## Handover

- **New fields of a story:** `resettle: [{ area, below, to }]`, `news: [{ version, chapters?, layers? }]`. `story-3` uses neither; its version 2 will.
- **Functions:** `carriedOn`, `pageSince`, `mapLineSince`, `TEXT_STORY_UPDATED` (`src/story/goesOn.ts`); `rehearse` (`src/story/story.ts`); `freeToStand` is exported (`src/health/respawn.ts`).
- **For the second half:** its real version 2 replaces the rehearsal in `src/story/goesOn.test.ts`; the four saved worlds stay as they are. `resettle` is needed wherever stones or ground of the first half go (the Delve, the court).
- **Actions, flags, blocks, items, save format:** none new; the next free ids are still 37 and 42.
- **For A6:** nothing of this package is needed.
