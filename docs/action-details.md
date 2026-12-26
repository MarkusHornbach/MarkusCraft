# Action details

Text moved out of `src/actions/CLAUDE.md` (budget). Current state only.

## Chests (Phase 8 part B3a)

`ActionContext.states` reads block states (the world, or the host's `FarReader`); an
accepted result may carry `states: StateChange[]`, which the sessions set after the blocks
and report through `onStates`. Actions (both modes; the cell's rules, then the block must be
a chest, else `invalid`): `chestMove { x, y, z, from, fromChest, to, toChest, item }`
(move, merge, swap as `moveStack`, inside a side or across; Creative swaps equal items),
`quickMove { x, y, z, slot, fromChest, item }` (onto stacks of the item first, then free
slots: chest in slot order, player 9–35 then the bar, Creative the bar; `full` if nothing
moved), `takeAll { x, y, z }` (`missing` if empty, `full` if nothing moved), `openChest`
and `closeChest {}` (change nothing; a room tracks viewers). `item` is the item the screen
showed: another item or an empty slot answers `missing`. Creative player slots are 0–8
(9–35 `invalid`). Every accepted move stores the chest explicitly (the sessions leave out one within the bag, `movesWithinBag`); placing a chest stores an
empty one. **Breaking a chest:** Adventure needs room for the chest and all its contents
together (`startBreak` and `break`, `full`, HUD "No room for the chest's items"), then adds
them with one notice per item kind and removes the state; Creative answers `notEmpty`
("Empty the chest first") while it holds items. The support rule is unchanged.

## A chosen number of items (Language 1a)

`moveSome { from, to, item, count }`, `chestMoveSome { x, y, z, from, fromChest, to, toChest,
item, count }` and `discardSome { slot, item, count }`: Adventure only (Creative `mode`).
`count` is a whole number from 1 to `STACK_SIZE` (99), else `invalid`; the same source and
target is `invalid`. The source must still hold `item` and at least `count`, else `missing`.
The target must be empty or hold the same item: another item is `occupied` (never a swap), a
full stack `full`. If fewer than `count` fit, what fits moves and the rest stays. The chest
form follows the chest's cell rules and a world's food limit (`limits.food`: what may be
carried moves, `food` if nothing), and counts for "store" tasks like `chestMove`. The older
actions are unchanged. Pure rules: `roomForSome`, `moveSome` (`src/items/inventory.ts`);
tests: `src/actions/splitStack.test.ts`, `src/net/splitNet.test.ts`.

## Leaf decay after a log (Camp 1a)

An accepted `break` of a log (both modes) appends the generated leaves it
held after those cells (`addDecay`, `src/world/CLAUDE.md`): no drops, no notice, no progress
event (`eventsOf` reads the broken block only), one `blocks` message in a room.
`ActionContext.keepLeaf` (placed leaves, story placements) is built only by the sessions,
like `protectedAt`.
