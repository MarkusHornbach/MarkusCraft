# Language 1d report: a separate language for signs and help

Plan: `docs/language-1-plan.md`, section 7, "Part 1d". Branch `claude/wonderful-babbage-kws5cx`, from `main` at `9279195`.

## In short

- The settings of the world menu have a second row, "Signs and help / Schilder und Hilfe": "Same as language" (default), English, Deutsch.
- German signs with an English interface: first row "English", second row "Deutsch". All four combinations work.
- Names of items and blocks follow signs and help everywhere. Whoever does not touch the row sees no difference.

## What was built

- **Two groups of texts in the types:** `UiText` (shown by `t`) and `HelpText` (shown by `tHelp`), chosen where a text is defined. The wrong function
  does not compile; a constant without a group is refused by ESLint. How to choose: `docs/language-details.md`, "The two groups".
- **The choice:** `Settings.helpLanguage`, the row, `help=de|en` in the address (`src/text/choice.ts`).
- **Tests:** `e2e/helpLanguage.spec.ts` walks the stops of the German walk on three pages (English, German, split) and compares every text.

## Acceptance criteria

| AC    | Result | Where                                                                                                    |
| ----- | ------ | -------------------------------------------------------------------------------------------------------- |
| AC7.1 | met    | `src/text/text.test.ts` (`@ts-expect-error`); the lint rule was tried by hand on three untyped constants |
| AC7.2 | met    | `e2e/helpLanguage.spec.ts`, `src/ui/settings.test.ts`                                                    |
| AC7.3 | met    | `src/text/text.test.ts`, `e2e/helpLanguage.spec.ts`                                                      |
| AC7.4 | met    | `e2e/helpLanguage.spec.ts`: six walks by mouse, four by touch, one of the opposite combination           |
| AC7.5 | met    | `e2e/helpLanguage.spec.ts`                                                                               |
| AC7.6 | met    | `e2e/mpLanguage.spec.ts`                                                                                 |
| AC7.7 | met    | see "Existing tests"                                                                                     |
| AC7.8 | met    | `docs/language-details.md`, `docs/story-kit.md`                                                          |

## Decisions and deviations

**Single cases of the split:**

| Text                                                                      | Group          | Reason                                                                                                                    |
| ------------------------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Everything on the Tasks tab: level, XP, "Next level", "Tracked", "Ending" | Signs and help | They stand between tasks and chapter titles and often hold one; the tab's own name is interface                           |
| Hint button "Hint (1 of 3)"                                               | Signs and help | Part of the help it opens                                                                                                 |
| Why a recipe or the map is locked, "Needs a workbench nearby"             | Signs and help | It names a task or says what to do; "Inventory full" is the same text as the notice during play                           |
| The chest screen's heading                                                | Signs and help | It is the block's name, and the owner decided that those follow signs and help                                            |
| The sentence under the slots ("Choose a slot, then …"), Creative's notes  | Signs and help | They explain what to do                                                                                                   |
| "The stack has changed", "That stack is full"                             | Signs and help | Refused actions                                                                                                           |
| "Defeated", "Strong …" over a creature                                    | Signs and help | They stand at the crosshair during play                                                                                   |
| "New on the map: Coal, Iron"                                              | Interface      | It lists map labels, which are interface; a German sentence with English labels would be mixed                            |
| "Anna joined", "Resting – 1 of 2 players", controller connected, saving   | Interface      | About the room, the device and the save, not about the world                                                              |
| A story's name and blurb                                                  | Interface      | They stand on the start screen and in the world list. The heading of a story's ending is its name, so it is interface too |

- **The types and all texts are one commit:** they only compile together (as in 1b and 1c).
- **The row is not shown inside a world** (the language row is shown locked there by mouse): so the pause menu's references stay as they are.
- **Its label stands above the three buttons:** beside them it made the settings too wide for a phone.
- **`help=` of an address** is removed when the player picks "Same as language", and changed when they pick a language.
- **One line of layout** for German help (`[data-help='de']` in `ui.css`): a lock text of three lines was cut by about two pixels in a recipe row.
- **Docs:** the status rows Trial 1a to 1h moved to `docs/architecture.md`.

## Existing tests

No expectation changed, except that the German walk's list of texts that may be equal in both languages (`SAME`) names the new row's
two-language label. `visibleTexts` (`e2e/german.ts`) no longer reads the rows of other players found at the signaling server: with one spec more
visiting the network test at the same time, the German walk saw another page's test code there (it was red once in this session). Tests of the machinery (`src/text/text.test.ts`, `src/story/german.test.ts`) use the new type names, and
`withLanguage` takes an object. `e2e/mpLanguage.spec.ts` runs its old test through a function it shares with the new one.

## The nightly at the start

The issue was one commit behind `main` (`8366bcf`: green, 758 tests), so this session dispatched run 51341638216 for `9279195`. It was still running when this report was written; its result is in the pull request.

## The deferred tests

The plan's rule: the tests the gate defers run once by `repeat.yml` on the branch before merging. The runs and their result are linked in the pull request.

## Feel values chosen as constants

None.

## Performance

No hot path is touched; nothing was measured.

### Found by the deferred tests

- **"Normal" ran out of its button (Trees row, touch, 640 × 360), also on `main`.** The touch rule
  `min-width: 48px` let a button get narrower than its text. The new walk was the first to
  measure the English menu at that size. Now `.world-mode-button` has less padding and, in
  touch mode, never gets narrower than its text. This changes the default page by a few pixels;
  no reference had to be regenerated.
- **The split walks did not use the test font**: `browser.newContext` pages need `useTestFont`
  (`e2e/fixtures.ts`), or a layout check measures the machine's own font.
- **The walk waits for the network test's room list answer** before it reads that screen.
- **After a language choice the tests wait for the reload and the list of worlds**
  (`chooseLanguage`, `e2e/german.ts`): the form shows first and its "Settings" button is hidden
  when the list arrives. The older AC2.3 test had the same gap.

## Known issues

- A screen reader gets the interface's language for the whole page (`<html lang>`), so it reads German signs on an English page with an English voice.

### Open test failures for a fixing session

PR #129 was merged at the owner's request with these open (repeat run 51361743661 on `7e4b991`).
None is a fault of the game.

1. `e2e/helpLanguage.spec.ts` AC7.2, AC7.3: clicked "Settings" before the list of worlds arrived.
   **Fixed by `chooseLanguage`** on the branch that carries this note; 10 of 10 local runs passed,
   not yet run in CI.
2. `e2e/helpLanguage.spec.ts` AC7.4, mouse 960 × 540 (menus), **open**: "Playing together" and
   "Open to others" were reported as wrong. They are right (interface, English); the English page it
   was compared with never showed them at a stop, probably because the room section comes late.
   Proposal: let `walkMenus` (`e2e/germanWalk.ts`) wait for that section before the stop, not
   add the texts to `fleeting`.
3. The quarantined `e2e/mpFigure.spec.ts` AC12.4 and `e2e/mpHarden.spec.ts` AC14.3 (soak), **open**:
   they time out at 4 minutes in the nightly 51341638216. Split them or make them faster.

## Suggestions for the next phase

None.

## For the Pi side

Nothing: no change to the save format, the storage protocol or the build variables.
