# Polish 4b – the quests (report)

Plan: `docs/polish-4-plan.md`, part 4b (items 2, 4, 3). Branch `claude/serene-ptolemy-xf1qo4`.

## What was built

- **Counting ahead and the settle (item 2).** `stepProgress` counts `mine`, `craft`, `place` and
  `store` events for the open chapter and every later chapter, each task capped at its goal
  (`WorldProgress.counts`, no format change). `settleBook` finishes the open chapter's tasks at their goal
  and count-1 `craft` tasks whose recipe any present player has in `crafted`, then does the same for the
  chapter that opens (chained, bounded by the number of chapters). `settleProgress` / `LocalSession.settle`
  run it once when a world opens (`Game.useSession`). Lab scenario `craft-ahead`.
- **The quest line (item 4).** `QuestLine` (`src/ui/TaskTracker.ts`) on the inventory and in the chest
  header; the "Task" tag on the recipe row of the tracked craft target (`RecipeList.setTaskTarget`).
- **Tiered hints (item 3).** `src/story/story2/hints.ts` (`withHints`) adds triggers, flags and sign texts
  to `story-2`'s start sign; no template, placement, checksum or story version changed.

## Decisions and deviations

- **Story-2 bot test timeout 180 s to 300 s** (`src/bot/story2.slow.test.ts`, AC3.1): on CI under coverage the run took 171 s on `main` and 151 to 214 s on this PR, so the old limit failed by chance. It takes about 55 s without coverage.
- **Chest line in the header row**, not above it (the plan's fallback, chosen up front): it needs no extra
  height at 640 × 360 (`chestTouch` AC5.3 passes unchanged).
- **No quest line on the Map tab.** The Map tab fills the whole panel on purpose (the owner's finding after
  B1); the line would have cost the map 28 px (`radarPlaces` AC6.2 pins "the map fills the panel"). The
  plan said "every tab"; the line shows on Items, Crafting and Tasks.
- **Phone (≤ 480 px high):** the line is 14 px and the panel's padding and gap shrink (2 px / 3 px) so the
  five-and-a-part rows of the recipe list and the panel in 360 px stay as they were (`touchLayout`,
  `progressTouch`). The Map tab keeps its old padding.
- **`SIGN_TEXTS_MAX` 16 → 128.** Three levels for 35 tasks need 105 variants; 16 was the only limit in the
  way (a limit, not a kit tool; `protocol.ts` reads the same constant for `result.sign`, the protocol tests
  follow it). The text limits (8 lines of 48, 280 characters) are unchanged and checked.
- **Hint chain details** (`docs/story-kit.md`, "Tiered hints on a sign"): the plan's "triggers clear
  `hint.ask`" cannot be one trigger (`checkStory` refuses a trigger that clears a flag its own condition
  needs, or sets a flag it needs unset), so the levels are `once` triggers, `hint-answered` clears the ask
  and `hint-reset` clears the helper flag. Task 1000 (the read itself) has no hint; `hint-first` clears the
  ask of that first read. A stored world that already read the ledger needs no extra read: its first story
  step after the load runs `hint-first` harmlessly. **The finished ledger text has no hint line.**
- **Re-measured pins:** `src/bot/story.slow.test.ts` (`kit-progress`: the last task's `place` cells 1 → 0
  and `buildCells` 7 → 6, because the placing counted ahead while the chapter before was played);
  `src/net/progressNet.test.ts` (the host's saved book now also holds the coal counted ahead);
  `soak.test.ts`'s model and two cases of `progress.test.ts` follow the new rule. `checkTables` results,
  the goal bot and the story bot tests pass unchanged otherwise; tables not retuned.
- **Quest-line text on touch:** uses the same `trackerText` parts as the HUD (label and count).
- **Not done:** a room spec step for AC5.3 beyond the existing `mpProgress` run (the host steps, a guest's
  craft counts ahead through the same `stepProgress`; covered by `src/net/progressNet.test.ts` and the
  unchanged `mpProgress` specs).

## Feel values

None added (the line's sizes are layout, not feel).

## Measured

- Hint chain: 35 tasks × 4 triggers + 3 more triggers; the story's total stays under
  `STORY_TRIGGERS_MAX` 256 and its flags under `FLAGS_MAX`, checked by `hints.test.ts`.
- No hot path of the pure core changed beyond `stepProgress` (one more loop over tasks per event); `npm test`
  brakes pass. No frame-time numbers (software WebGL is no evidence).

## References

Regenerated and looked at: `inventory`, `item-icons`, `pad-inventory`, `pad-recipe-list`,
`recipe-list-locked`, `recipe-list-touch`. `chest-screen*`, the map references, `tasks-tab-touch` compare unchanged.

## For the Pi side

No protocol, build variable or save format change; only the usual deploy. `result.sign` may carry an index
up to 127 now; host and guests run the same build as always.

## Suggestions

A "hint" on the Map tab or HUD would make the sign's levels easier to find; the Map tab could show the
quest line in its phone grid if the owner misses it there.

## Spoilers below

The hint texts are in `src/story/story2/hints.ts`: one rough, one more exact and one precise text per
task (direction and landmark), for every task of story-2's book except the first (the read itself).
