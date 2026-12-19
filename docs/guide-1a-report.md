# Guide 1a – report (texts and screens)

Plan: `docs/guide-1-plan.md`, part Guide 1a. Branch `claude/guide-1a`, one pull request into `main`
(it carries the plan and the code). This report is spoiler-free.

## What was built

- **Book texts (step 1).** `Chapter.intro`, `Task.about` and `hints` (three levels), the book's
  `ending`; limits `GUIDE_*` in `src/game/config.ts`; `checkTables` and `checkStory` refuse a text
  over its limit, blank, or with a control character, hints without an `about`, and every story use
  of a `guide.` flag. Test story `kit-guide` (base generator 4, natural camps, a six-cell build, a
  flag task on foot, a mine task and a hunt of a Tufthop, a mark, intro for both chapters, an
  ending). The terrain checksum equals `kit-progress`' (same base and pad), pinned with its own key.
  The story bot completes it, light 0.
- **Writing rule (step 5).** `src/story/plainText.ts`, `plainTextIssues`; `kit-guide` passes.
- **Panel and ending (step 2).** `src/ui/GuidePanel.ts`, `Game.requestGuide` / `openGuide`; the pure
  decisions are in `src/progress/guide.ts` (`guideAfter`, `guideAtStart`, `guideCalm`).
- **Tracked-task notice (step 3):** `trackedNotice`, pushed by `refreshTracker`.
- **Quest book (step 4).** Detail area, hint button, chapter pages, "Ending" line in `TasksTab.ts`;
  the `hint` action (`src/actions/`, `StoryRunner.openHint`, `HostSession.hostHint`).
- **The bin asks first (step 6).** `src/ui/TrashConfirm.ts`, `Game.askTrash`.
- **Lab and docs (step 7).** Scenario `guide-quest`; `docs/story-kit.md` "Guiding the player" and
  the nested files.

## Decisions and deviations

1. **Quarantine.** `e2e/radarPlaces.spec.ts` "Radar circle size" is in `tests/quarantine.json`
   (class B, issue 70). I did not edit the nightly issue's quarantine table (an outward write; the
   nightly rewrites the issue from the file).
2. **Docs room.** Moved to `docs/progress-details.md`, `docs/input-details.md`,
   `docs/ui-details.md`: two `progress` sections, two `input` sections, the recipe list section of
   `ui`. After the part `src/progress/CLAUDE.md` is 7 618 bytes and `src/story/CLAUDE.md` 7 566
   (the step 0 target 7 400 held at the start; both stay under the 8 000 limit).
3. **The mark of `kit-guide`** still uses `reveal` (`chapterReached`); `StoryMark.tasks` is Guide 1b.
4. **New refusal reason `done`** (all three levels open): no existing reason fitted. `invalid` and
   `locked` are used as the plan says. `ActionContext.storyFlags` carries the flags (set by the
   sessions only; absent: `invalid`).
5. **Notice at world creation** only for a task that has an `about`. A title alone on a new
   Adventure or old test story world would repeat the tracker and change many existing specs; every
   later change of the shown task (task done, chapter opened, another picked) shows the notice, in
   the Adventure with the title alone (plan AC3.2). Named change of Adventure behaviour: its notice
   line now also names the task the tracker moves to. `e2e/progress.spec.ts` was updated (two
   expectations).
6. **Trash.** One dialog owned by `Game` (not by the inventory screen), so every input path works
   alike; the only path that ends in `discard` from the UI is the inventory bin (there is no bin on
   the chest screen). Esc, B and Start keep the items; a click outside keeps them; the picked
   slot marker is cleared when the bin is pressed (as before). Four existing specs click "Throw
   away" now (`inventoryScreen`, `touchLayout`, `gamepadInventory`).
7. **Panel details.** The quest book opens a page over the open inventory (closing returns to the
   inventory); a chapter page opens by itself only when no screen is open and the game is not
   paused, otherwise it waits (one page at most, the newest). A page that waits for calm adds
   "New chapter: <title>" to the notice queue. "In a fight" is: damage in the last
   `GUIDE_PANEL_CALM_MS`, or a hostile creature in a fight state (the screen's own creature list,
   also on a guest). Finished chapters' pages show each task's description only above 480 px of
   screen height. On a phone the task titles run in two columns.
8. **Hint flags** are written through `StoryRunner.openHint` (local session and room host); the
   flag event of the book also runs (as for a sign's `sets`). `pipeline.test.ts` guards the single
   writer.
9. **Done rows** of the open chapter are buttons (they only select) in books that have guidance
   texts; in the Adventure they stay plain. Hidden buttons of the tab exist only while in use.
10. **Test API:** `ui.screen` `guide` and `trash`, `ui.guide`, `ui.trash`, `showGuidePanel`.
11. **Feel value:** `GUIDE_PANEL_CALM_MS` 4 000 (conservative; no device test).

## Known issues

- A page that waits is dropped when a world closes (never persisted), as intended.
- The panel is not reopened if the player pauses while it waits; it opens on the next step of a
  running game.
- The hunt of `kit-guide` relies on natural camps near the start; the bot completes it, the
  distance of the nearest camp was not measured (Guide 1b measures targets).

## Performance

No hot path changed. The panel and the notice cost a few DOM nodes per progress step; the calm check
reads the creature list only while a page waits. Nothing was benchmarked (software WebGL numbers
are no evidence).

## Suggestions

- Guide 1b: bind the `kit-guide` mark to its task; the quest book already shows the count slot.
- The inventory's quest line could show the first sentence of the selected task.

## Tests run

`npm run check`, `npm run build`; browser: `guidePanel`, `questBook`, `trash`, `mpStory`,
`progress`, `progressTouch`, `taskTracker`, `inventory`, `inventoryScreen`, `gamepadInventory`,
`touchLayout`, `signs`, `story`, `storyProgress`, `storyHints`, `notices`, `labOpen`, `lab`,
`mpProgress`; the new specs with `--repeat-each 3`.

## For the Pi side

Guide 1a adds the `hint` action and the result reason `done` to the room protocol. Host and guests
must run the same build (`hello` already enforces it). No build variable, no save format change
(`SAVE_FORMAT_VERSION` stays 8), no new address. Only the usual deploy.
