# Progress details

Text moved out of the nested `CLAUDE.md` files (budget). Current state only.

## Book versions and later task additions (Phase 8 part B3a)

Task 21 "Store 32 stone in a chest" joined chapter 3 after task 12 (book order is the
table's order, not id order). Book 2's rule (`BOOK_UPGRADES`): a book 1 with tasks 9–12
done gets task 21 done, without XP or notice; otherwise nothing changes. `decodeMeta` runs
it, so a host's room always opens upgraded. **The rule for later additions:** a task added
to an existing chapter raises `BOOK_VERSION` and adds one rule (the chapter's other tasks
done → the new one done); no save format change.

## Counting ahead and the settle (Polish 4b)

Later chapters' counts live in `WorldProgress.counts`, capped at the goal (a count at its goal
waits there; no format change). A task finishes only in the open chapter: after each event, and
once when a world opens (`LocalSession.settle`, `settleProgress`), `settleBook` finishes every
open-chapter task at its goal and every count-1 `craft` task whose result is made by a recipe in
the `crafted` of any present player, then does the same for the chapter that opens, up to the
number of chapters (XP, `taskDone` and `unlocked` in table order). `hunt`, reach and `flag` tasks
never count ahead. `checkTables` is unchanged (it plays chapter by chapter, a lower bound).

## Guidance texts (Guide 1a)

Optional table data, never saved: `Chapter.intro`, `Task.about` and `hints` (three levels), the
book's `ending` (`ProgressTables.ending`, from `StoryBook.ending`); limits in `config.ts`
(`GUIDE_*`), checked by `checkTables` (`guideText.ts`). `guide.ts` is pure: `guideAfter` (the page
a step opens after a `chapterDone`), `guideAtStart`, `guideContent`, `guideCalm` (the panel waits
while hurt or aggroed), `trackedNotice` (title and first sentence once per change of the shown task,
nothing after a load), `hintFlag`, `hintLevelsOpen`, `guideBookView` (the quest book's extras). Story
books only have texts; the Adventure shows its task title alone in the tracked notice.

## Static check

`checkTables(tables)` checks the structure (unique ids, known chapters, items, blocks,
levels and tasks, 1–6 tasks per chapter, rising levels, one unlock per recipe), then plays
the book abstractly: per open chapter it completes every task whose requirement can be
produced from `NATURAL_BLOCKS` with the gating of `hardness.ts` and the recipes unlocked so
far, adding the task's XP and the first crafts and finds the task cannot avoid (an item
with one recipe and no natural source, an ore that is the only source). It returns the
guaranteed XP and the unlocked recipes after each chapter; failures name the task or
recipe. A `store` task needs its item and a chest.

**The light rule** (Fix Adventure 1): `DARK_BLOCKS` (`darkBlocks` in the tables: coal and
iron ore) are found only in the dark. A light source is a recipe whose result block emits
light (`isLightSource`; the torch). Until one is unlocked and can be made, dark blocks are
no source and a `reachBelow` task cannot be done; a stuck task then says `needs light
(coal ore), no light source before it`. So no unlock may need the thing it unlocks.
