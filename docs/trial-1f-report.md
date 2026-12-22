# Trial 1f report: the two voices, the book, the entry

Plan: `docs/trial-1-plan.md`, part 1f. Branch `claude/relaxed-ritchie-l6k6f4`.

## What was built

- **The slate** (block 31): dark, with pale writing, unbreakable, a sign like the cut stone and the board.
- **The second page, "The newest word":** one list for all slates of a story (`Story.newest`). The button "Turn the page" turns, and so
  does using the same slate again.
- **The texts:** twelve slates and stones from the gate to the bunkhouse, the trial's own first slate among them. The yard's slate answers the
  first plate that is pressed.
- **Merrin's sketch** in the gate's passage puts three marks on the map: Lowfire, the Old Works, Karn Tor.
- **The book:** both tasks with their texts and three hints each, the chapter's page, the ending.
- **The start:** a story can begin further on (`start.xp`, `items`, `crafted`): 70 points, wooden pickaxe and axe, 2 cooked meat.
- **The entry:** "The Old Works (trial)" is the second card under "Story"; `?lab=trial` opens the same start.
- **Lab:** `trial`, `slate-pages`.

## Acceptance criteria

| AC    | Result | Where                                                                                                                    |
| ----- | ------ | ------------------------------------------------------------------------------------------------------------------------ |
| AC6.1 | met    | `src/story/story3/voices.test.ts`                                                                                        |
| AC6.2 | met    | the same file: a list of words for directions, distances and unbuilt things, and each text read by eye                   |
| AC6.3 | met    | `e2e/trial.spec.ts`: mouse, touch, controller; reference `slate-newest.png`                                              |
| AC6.4 | met    | `src/bot/story.slow.test.ts` ("Trial 1f") and `e2e/trial.spec.ts`: 70 + 5 (first stone sword) + 50 = 125 points, level 3 |
| AC6.5 | met    | `src/bot/story.slow.test.ts`: both tasks, no death, before sunset; then it walks to all twelve signs and reads them      |
| AC6.6 | met    | `src/scenarios/registry.test.ts` (same record and look) and `e2e/trial.spec.ts` (both opened, compared)                  |
| AC6.7 | met    | `e2e/trial.spec.ts`: no room panel in the pause menu                                                                     |

The whole trial once in a browser: `e2e/trial.spec.ts`, 18 s here. It uses the test tools for the ways and hands over stone, planks and
torches; the bot's run is the one that gathers and walks everything.

## Decisions and deviations

- **Two ways to the second page.** The plan names using the slate again. That alone is hidden, and needs a close in between, so there is a
  button too. Used again within 10 s the slate shows its other page; later it starts with its place's text.
- **Texts that are not the storybook's,** because it has none: the sketch's lines, the yard slate before the first press ("Nine plates.
  Nobody has stood on them for a long time."), the ending, the menu line, "You copy the old sketch.".
- **Texts left out:** the newest word about the oak (the oak is not built) and the one about the hill in the morning.
- **The radar is open from the start,** not from level 3: else the sketch would mark a map the player does not have.
- **A notice under an open sign is shown again** when the sign is closed. The sign hides the notice line, so the sketch's notice was never seen.
- **The bunkhouse's stones stand on stone feet** inside, so they cannot be read from outside before the cleft is crossed.
- **The start's record is made in `src/actions/`** (`storyStartRecord`), where alone a record's health may be written.
- **One chapter** for both tasks, as 1e left it.

## Changed expectations of existing tests

- **Lists and counts, by the new block:** `blocks.test.ts`, `items.test.ts`, `hardness.test.ts`, `lightRules.test.ts`,
  `textureChecksums.test.ts` (37 tiles; the first 36 are unchanged, checked).
- **The trial's own numbers:** version 5 (`story.test.ts`), its start chunk (`terrainChecksum.ts`), listed (`works.test.ts`).
- **The listed stories are two:** `story1.test.ts`, `story2.test.ts`, `storyMenu.spec.ts` with its reference `story-menu.png`.
- **The palette has one more block:** `inventoryScreen.spec.ts` and its reference `palette.png`.
- **Set-up only:** `plates.spec.ts` looks for its planks in the bar, because the start's tools are now in the first slots.

## The nightly at the start

The issue was red for an older commit (`6bfa48f`) on `story.spec.ts` AC1.9, which 1e had already fixed. `nightly.yml` was dispatched on
`main` (`7ca1df9`, run 51121737198): **green**, 720 browser tests, nothing failing or unstable.

`mpStory.spec.ts` AC2.4 is on its "too long" list (146 s of 180 s). In this container it takes 3 minutes and hits that limit; with a longer
limit it passes in 3.1 min on this branch and 3.0 min on `main`. It is left as it is.

## Feel values chosen as constants

`SLATE_TURN_MS` 10 s. The start's 70 points are the storybook's.

## What a room will need

- The room's protocol carries which text of a sign was chosen, not the newest word: a guest would see one page.
- A guest's start record is an ordinary new one, without the story's points and items.
- "The newest word" goes by the reader's bag, so two players may read different ones; that is fine.

## Known issues

- **At the gate the map shows two of the three marks.** Karn Tor lies 224 blocks away, past the map's widest radius (192), and the map
  draws a rim arrow for a layer only when none of its marks is in range. At the head of the stair, on the Lamp Walk, all three show.
- **Without a stone sword the yard door does not bring level 3** (120 of 125 points). Who fights the yard with another weapon gets it later.
- `trial.spec.ts` has no entry in `e2e/timings.json` yet.

## Suggestions for 1g

- Decide whether each far story mark gets its own rim arrow.
- Judge the pace: how long the texts take, and whether twelve signs before and in the Works are too many at once.

## For the Pi side

Nothing: no change to the save format, the storage protocol or the build variables.
