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
