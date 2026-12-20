# Guide 1c – report (Story 2 touch-up)

Plan: `docs/guide-1-plan.md`, part Guide 1c (section 8). Branch `claude/sleepy-bohr-2aqdk1`, one pull
request into `main`. This report is spoiler-free.

## What was built

- **Version and restart (step 1).** Story 2's `version` is 2 with `resetBelow` 2: worlds of version 1 show
  "Story updated – restart needed".
- **The blocked window (step 2).** The first north window moved to a free cell; the hold's template is 21
  wide, with a 3-cell apron round it that clears base trees (ground stays). `checkSockets` passes for every
  story; `KNOWN` in `sockets.slow.test.ts` is empty. `windows.slow.test.ts`: each window cell has a
  reachable face from inside and from outside. The terrain checksum of `story-2` is re-pinned (the template
  is wider and one window moved); no other story's checksum changed.
- **Texts (steps 3–5).** `src/story/story2/guide.ts`: an `intro` per chapter, an `about` per task, three hints
  per task, and the `ending`. Hints of Polish 4b that were not rewritten are moved unchanged; new or changed
  ones follow `plainTextIssues` (`guide.test.ts` checks the list). The `road-open` trigger no longer says
  anything: the ending replaces the old closing notice.
- **Hint chain removed (step 6).** `hints.ts`, `hints.test.ts` and `e2e/storyHints.spec.ts` are gone; the
  start sign keeps its story text with the line "Open the quest book for hints." (the wording without key
  names, so it fits keyboard, touch and pad).
- **Marks (step 7).** Every Story 2 mark has `tasks` (default `'tracked'`); the old `reveal` rules are gone.
  The far flag shows only while task 1032 or 1033 is tracked. Hunts and build tasks use the implicit
  targets of Guide 1b; no camp or generator change.
- **Lab and bot (step 8).** New lab points `story2-windows` and `story2-end` (the scenario field
  `book.leaveLast`: every task but the last done). The story bot completes `story-2` unchanged.

## Decisions and deviations

1. **The apron is part of the hold's template** (21 × 9 × 21), so its placement is at (−8, 0, −10) and the
   markers shifted by 3. The bot's fixed-cell test shifted its expectations by the same 3. No ledge was
   needed: the socket check and the inside/outside test pass without one.
2. **`story2-end` stands outside the yard** (on the surface, 14 blocks north of the start), so walking in
   finishes the last task and opens the ending; the lab sets the flags but not the book's last task.
3. **Hunt marks.** A tracked hunt shows its camp target; where the mark and the target coincide the map draws
   only the target, so the spec for the far flag tracks the build task (1033).
4. **The first chapter's page now opens in a new Story 2 world** (it has an intro), so
   `e2e/storyMenu.spec.ts` closes it before pausing.
5. **Writing rule on moved hints.** Moved texts stay as they were (some sentences are longer than the rule
   allows); only new or changed texts follow it.
6. **Flags and triggers:** the hint chain's flags and triggers are gone (Story 2 no longer needs the extra
   flags that counted against `FLAGS_MAX`).

## Known issues

`e2e/mpFigure.spec.ts` ("three guests, draw calls, the look and the belt") timed out in CI on `main` (run #936) and on this PR (twice, also after one re-run), and passes locally. It is unrelated to this part and is quarantined in this PR (`tests/quarantine.json`, class B, issue 70); a small fix PR should find the cause and remove the entry.

Nothing else found. The distances of the hunts' camps are as measured in Guide 1b.

## Performance

No change of cost: one wider template (a few hundred more cells stamped), texts as table data. Nothing
benchmarked.

## Tests run

`npm run check` (with the slow pass: socket check for every story, the story bot of `story-2`), `npm run
build`; browser: `guideStory2` (new, `--repeat-each 3`), `storyMenu` (changed, `--repeat-each 3`), `story`,
`storyMap`, `labOpen`, `questBook`, `storyProgress`, `signs`, `guidePanel`, `guideSites`, `taskTracker`,
`lab`. No reference screenshot changed.

## For the Pi side

No protocol change, no build variable, no save format change (`SAVE_FORMAT_VERSION` stays 8). Old Story 2
worlds ask for a restart. Only the usual deploy.
