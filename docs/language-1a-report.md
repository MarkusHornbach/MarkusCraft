# Language 1a report: splitting stacks

Plan: `docs/language-1-plan.md`, section 4. Branch `claude/busy-euler-x5qodn`.

## In short

- A player in an Adventure world moves a chosen number of items between inventory, bar and chest, or into the bin: pick a stack, press
  "Split", choose the amount, press "Choose slot", then the target.
- It works by mouse, touch and controller, and in rooms. Two players at one stack neither lose nor double items.
- Everything that worked before works as before; the save format is unchanged.

## What was built

- **Three actions** (`moveSome`, `chestMoveSome`, `discardSome`; `docs/action-details.md`). The host decides on its own state; a source that
  no longer holds the amount answers `missing`. A target with another item is `occupied`: a split never swaps.
- **The amount picker** (`src/ui/SplitPicker.ts`) and what both screens share (`src/ui/SplitChoice.ts`): `docs/ui-details.md`, "Splitting a stack".
- **Lab scenario `split`** (`?lab=split`): a chest with full stacks, an inventory with two free slots. Scenarios can fill chests now (`chests`).

## Acceptance criteria

| AC    | Result | Where                                                                                                  |
| ----- | ------ | ------------------------------------------------------------------------------------------------------ |
| AC1.1 | met    | `src/actions/splitStack.test.ts`: every row, both directions, in the chest and in the inventory        |
| AC1.2 | met    | the same file: 2 000 random sequences, fixed seed                                                      |
| AC1.3 | met    | `src/net/splitNet.test.ts`: four pairs of amounts in three orders of arrival                           |
| AC1.4 | met    | `splitStack.test.ts` (5 of 8 with 4 carried, refused with 6); the notice on screen: `split.spec.ts`    |
| AC1.5 | met    | `split.spec.ts` (mouse, controller), `splitTouch.spec.ts` (touch)                                      |
| AC1.6 | met    | `splitTouch.spec.ts`, in the real 640 × 360 view, English and German                                   |
| AC1.7 | met    | `mpSplit.spec.ts`, with the picker open and with an amount waiting                                     |
| AC1.8 | met    | no expectation changed; nine references show the new button; `pipeline.test.ts` pins two lists (below) |
| AC1.9 | met    | `SAVE_FORMAT_VERSION` is 10                                                                            |

## Decisions and deviations

- **A stack holds 99**, not the 64 of the plan's example ("12 of 64"); amounts go up to `STACK_SIZE`.
- **"Split" in the inventory stands above the bin,** in a column that was empty. The panel keeps its size.
- **The chest panel is wider than its slots** (588 px, 560 px on low screens). With three German buttons the header had no room for the
  tracked task; it has now. While nobody else has the chest open, the empty "Also open" line gives its room to the task as well.
- **The refusal checks** run in the order mode, chest, slots, source, target, food. A full target therefore answers `full` before the food limit.
- **The messages** the plan left open: "Another item is in that slot", "That stack is full". They and "The stack has changed" stand for
  three seconds or until the next press.
- **A whole picked stack that changes** behaves as before the part (AC1.8); only an open picker or a waiting amount is dropped.
- **The bin asks with the amount** ("Throw away 5 Stone?"); "All" of a stack asks like any other amount.
- **`pipeline.test.ts`:** `moveSome` joins the functions only `src/actions/` may call; `src/scenarios/resolve.ts` may build one chest state.
- **AC1.6 runs outside test mode:** the test view is always 960 × 540, whatever the window.

## Existing tests

No expectation changed. References made anew because they show the button, each looked at: `chest-screen`, `chest-screen-touch`,
`pad-chest-screen`, `inventory`, `inventory-touch`, `pad-inventory`, `item-icons`, `item-icons-hunting`, `progress-notice`. New:
`split-picker-touch`, `split-chest-touch`, `split-inventory-touch`.

## The nightly at the start

The planning session's run for `main` (`f5cc65c`, run 51292361691): green, 730 tests, nothing unstable.

## The deferred tests

The gate ran 130 browser tests and deferred 301 to the nightly (the plan had measured 99; `Game.ts` and `config.ts` select more areas).
All 301 ran once on this branch through `repeat.yml`, in two halves (runs 51303531187 and 51303534692): green. They ran next to the gate, not
after it, on the same commit. The eight slow unit files the gate defers ran in the session: green.

## Feel values chosen as constants

`SPLIT_NOTICE_MS` 3 000. The held − and + use the craft button's two values.

## Performance

No hot path is touched; nothing was measured.

## Known issues

- Older than this part: the bin's question is not closed by a pause that comes from elsewhere (a lost pointer lock, a death).

## Suggestions for part 1b

- The picker's and the buttons' German words are already measured to fit; "Split" on the 48 px button leaves room for at most seven letters.
- The new texts to translate: the picker's (`SplitPicker.ts`), three lines and the button (`SplitChoice.ts`), the bin's question with an amount.

## For the Pi side

Nothing: no change to the save format, the storage protocol or the build variables.
