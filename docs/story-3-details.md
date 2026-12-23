# Story 3, first half: how it works

One heading per package of `docs/story-3-half-1-plan.md`. The trial's rules: `docs/trial-details.md`.

## Rooms: doors, words and belongings (H1)

**Appearing blocks.** After every settle of the story the host asks `StoryRunner.appear()`, sets the blocks in its world, tells
its `FarReader` and its own screen, and sends an ordinary `blocks` message with `by` 0 (nobody's arm swings). On the wire: `flags`,
then `blocks`, then the book. A block that is to appear where any member stands waits until that member has left. The host reads
a story cell as a player alone does (`storyCell`: loaded block, edit, template) and generates no chunk for it.

**Words for one player.** `src/story/tells.ts` holds `TELLS`: code → text and where it is shown (`waking`, `message`, `notice`).
A session reports codes through `SessionListener.onTell`, the local one and the host for their own player; a guest gets the
message `{ t: 'tell', codes }` (1 to `TELL_CODES_MAX`), ignores a code it does not know, and shows the text in its own language.
Order: the `result` (or `died`), then the `tell`. **To add a word:** one entry in `TELLS`, and the session that decides it tells it
(`tellsOfResult`, `tellsOfDeath`, or `HostSession.tell` and `LocalSession.tell`). Codes that name a story's own text take it from the
story's rules (`woke.*`, `fire.hint`).

**Slates and open cells.** `result.newest` (index into `Story.newest`, at most `STORY_NEWEST_MAX`) stands beside `sign`; the guest's
panel has the second page as alone. `ClientSession.protectedAt(x, y, z, edit)` judges open cells as the host does; what was placed it knows from
its own copy's edits. Only the host decides an action; a guest's answer is for its screen.

**The start of a new guest.** If the story's `start` names `xp`, `items` or `crafted`, a guest who joins for the first time gets
`storyStartRecord` and stands at the story's start (`HostSession.guestStart`). Otherwise as before: a fresh record, beside the host.

**Keepsakes.** `Story.keepsakes: [{ item, chest }]`, one entry per thing. `sweepKeepsakes` (`src/actions/keepsakes.ts`) takes them out
of a guest's record and puts them into the named story chest. It runs when a guest leaves, is cut off or the room closes, over the
stored guests when a room opens (`HostSession.swept`) and when a world is loaded (`LocalSession.sweepGuests`: the save of a page that
was closed with its room open still has them in the guest's record). A chest never gets more of the item than the list names, so a
save torn between chest and record doubles nothing. In a full chest the last ordinary stack gives way to the host's bag; what does not
fit there is lost. A chest that is gone: the host's bag takes the thing. The host's own player keeps everything.

**Shared drops.** `StoryRules.shareDrops`: `CreatureSim` notes who hit a creature since it was last whole (`strikersOf`), on a closed ground
who hit any creature of the camp since the camp was. At the kill the host gives everyone else on that list the killer's amount
(`HostSession.shareDrops`, `takeDrops`), the dead too. They are told: `drops.shared`, `drops.lost`. Who left the room is off the list. Animals and stories without the rule: the last hit.

**Tests and tools.** Test story `kit-room` (`KIT_ROOM`: markers `room.store`, `room.spare`, `room.plate`, `room.on`, `room.door`, `room.gate`; flag `door.open`);
lab scenario `keepsake`. In test mode (`test=1`) `openRoom` ignores `rooms: false`; menus never offer such a room.
`trialNet.test.ts`, `tellNet.test.ts`, `keepsakeNet.test.ts`, `shareNet.test.ts` in `src/net/`, `e2e/mpTrial.spec.ts`.

## The dark in rooms (H2)

**Where the light comes from.** Murklings live by the stored light of their area. Where the host stands, its own world has it. Where only a
guest stands, the host keeps a second lit `World` (`SideWorld`, `src/net/sideWorld.ts`): the same seed, generator and `edits`, only the
chunks of dark areas with a guest within `SIDE_WORLD_RADIUS` (horizontally) and one ring around them. Before each creature tick it generates or
lights **at most one chunk**; an area whose last guest left is dropped after `SIDE_WORLD_DROP_MS`; while
a guest is near it stays, also when the host joins it. Without such a guest it holds nothing. It is never
saved and never drawn. The trial's two areas need about 34 ticks (1.7 s) until the pack wakes.

**Edits.** `HostSession.noteEdit` tells the `FarReader` and the side world of every change, whoever made it. Its light is right after any edits
(`side.world.verifyLight()` is 0) a few ticks later: where the quick update cannot do it, `World.setBlock(…, later)` names the stale chunks
and each is lit again in a tick of its own, the edit's own chunk first.

**One source per area.** `CreatureWorld.darkView(area)` gives a pack its world: the host's own if that has all the area's chunks lit, else the side
world, never a mix. The stamps of both are told apart by their last bit, so a change of source is a change like any other: the grid is
worked out again, the creatures stay. `HostCreatureWorld` reads blocks from the host's chunk, else the side world's, else the `FarReader`. A pack that
falls asleep forgets its stamp (`DarkPack.asleep`).

**Time** is the room's clock (`sim.setTime` in `HostSession.stepCreatures`).

**Bites on a guest** wait `STRIKE_GRACE_MS` like every strike; then they land only if the guest's latest pose stands in the dark
(`HeldStrike.bite`). Distance does not save, only light, as alone. The guest runs no pack; it draws rows as for every creature.

**The bot in a room.** `hostingBot(story)` (`src/testing/roomBot.ts`): the story bot as the host; guests join its `rig` before `runner.play()`.

**Tests.** `src/net/darkNet.test.ts`, `src/net/trialRoom.slow.test.ts`, `e2e/mpTrial.spec.ts`. `creatures.side.jobs` counts chunks made or lit.
