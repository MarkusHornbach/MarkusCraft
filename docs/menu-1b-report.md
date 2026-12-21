# Menu 1b report: start screen hierarchy, developer block, join section, footer note

Plan: `docs/menu-1-plan.md`, part Menu 1b (section 5). No game element, so no lab scenario.

## What was built

- `src/ui/WorldMenu.ts`, `ui.css`: `.world-play-row` (play button and a small red "Delete"), the
  button row "New world", "Story", "Settings"; the form row without "Performance test"; one
  `.world-dev` block ("Performance test", "New story world", "Test lab") that is in the DOM only
  with "Developer tools" and hidden outside the list and form views; `.world-note` only without the
  Pi option.
- `src/ui/JoinSection.ts`, `src/game/Game.ts`: the section is built only with a signaling address;
  `.join-toggle` ("Join a world", `aria-expanded`), `.join-body` collapsible, the join link button
  and `.join-status` outside it; `open` / `setOpen`; a listed room opens it once unless the user
  toggled it.
- Specs: new `e2e/startScreen.spec.ts` (in a shard), `openJoin` in `e2e/game.ts`; adapted
  `mpMenus` (plus one test for the auto-open rule), `playerSection`, `bench`, `gamepadMenus`,
  `piStorage`.
- Docs: `docs/ui-details.md` ("The start screen (Menu 1)"), `src/ui/CLAUDE.md`, `docs/testing.md`.

## Acceptance criteria

| AC      | Result | Where                                                                                                                   |
| ------- | ------ | ----------------------------------------------------------------------------------------------------------------------- |
| AC1b.1  | met    | `startScreen.spec.ts`, `worldMenu.spec.ts` (AC4.3 path)                                                                 |
| AC1b.2  | met    | `startScreen.spec.ts`, `bench`, `lab`, `story` specs                                                                    |
| AC1b.3  | met    | `startScreen.spec.ts`, `storyMenu.spec.ts`                                                                              |
| AC1b.4  | met    | `startScreen.spec.ts` (collapse, link, status), `mpMenus.spec.ts` (auto-open, no reopening)                             |
| AC1b.5  | met    | `startScreen.spec.ts`                                                                                                   |
| AC1b.6  | met    | `worldMenu.spec.ts` AC4.1, `piStorage.spec.ts`, `startScreen.spec.ts`                                                   |
| AC1b.7  | met    | `gamepadMenus.spec.ts`, `startScreen.spec.ts`                                                                           |
| AC1b.8  | met    | `startScreen.spec.ts` (touch 640 × 360, 360 × 740, 1280 × 800)                                                          |
| AC1b.9  | met    | `world-menu`, `pad-world-menu`, `story-menu`, `join-section` regenerated, `start-dev` new; all opened and judged by eye |
| AC1b.10 | met    | `npm run check`, `npm run build`, specs listed in the commit bodies; CI result green on the PR                          |

## Decisions and deviations

- **`STORED_SETTINGS` of `bench.spec.ts`** now includes `devTools: true` (the menu button is a
  developer button); the spec that compares the stored settings still holds.
- **`openJoin` repeats its click** if the section opened by itself in between (a listed room).
- **Touch AC1b.8** sets the menu up in landscape and resizes, as in Menu 1a (rotate hint).
- **`worldMenu.spec.ts`**: not changed beyond the regenerated reference; its phone test already
  covers `.world-play-row button` through `.world-view button:not(.world-row)`, and the developer
  buttons by touch are measured in `startScreen.spec.ts`.
- Feel values chosen as constants: none.

## Known issues

None. Performance: no change (DOM and CSS only).

## Suggestions for the next part

None; Menu 1 is complete.

## For the Pi side

Nothing. No protocol, save format, server or build variable change.
