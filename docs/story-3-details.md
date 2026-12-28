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

## Home, sleep and the dark outdoors (H3)

**The grid by parts.** `DarkGrid` (`src/enemies/darkGrid.ts`) has two buffers: the one in use and the next. `note(world)` compares the
stamps of the chunks the box lies in; only the changed ones' columns are read again. `work(world, day, budget)` goes on with the next
grid (read, on foot, homes, pockets, ways home, ways out) for at most `DARK_GRID_BUDGET` cells a tick, then swaps. A change during the
work waits: the grid in work is finished and used, then the next one starts (a chunk not read yet joins at once). Until the first grid is whole, and while a new one is made, a pack asks the **world** whether a cell
is dark (`DarkPack.darkCell`), so a new torch protects at once. Counters for tests: `cellsRead`, `spent`, `spentMax`, `whole`.

**Dark outdoors.** `StoryDark.when` (world leaves), `night` (only at night), `onFoot` (only cells that can be walked to from the edge of
the box: no roof, tree or closed room). `darkAreasOf(story, ctx)` leaves out areas whose `when` does not hold; `setDarkAreas`
keeps the packs that stay. By day a `night` area reads nothing and has no creature; its creatures go at once in the morning.

**Places** (`src/story/places.ts`, one `StoryPlaces` per `StoryRunner`):

- `{ covered: '<marker>', atLeast, up }`: so many of the marker's cells have a solid block among the `up` cells above them. Kept until an
  edit in that box (`noteEdits`).
- `{ blockIn: '<area>', block }`: a block of that kind that a player placed stands in the area. Counted from `World.edits`, so
  a template's own blocks and the cells of `appearing` never count and unloaded chunks do not matter.

Both are for triggers, signs, appearing blocks and sleep rules; `checkStory` and `checkLayers` refuse them elsewhere.

**Sleep.** `StoryRules.sleep: { part, home?, full?, marks?, says }`. When a rest reaches the morning, `StoryRunner.sleep(sleepers)` is asked
**before** the clock moves: each sleeper gets `part` of full health (rounded down), or all of it at a fire in `home` while `full` holds;
`marks` set flags after a night at a home fire. The sessions apply it (`wake`) and tell each player their own word (`sleep.part`, once in a world by the
flag `sleep.part-said`; `sleep.full`, every time). Without the rule a night heals nothing, as in the adventure.

**The refusal.** `result.rest` is `'dark'` when the story has `sleep` and a cell where a Murkling can stand is within `SLEEP_DARK_STEPS` walked
steps of the fire (`CreatureSim.darkPlaceNear` → `DarkPack.nearFire`; the fire may lie outside the area's box), or the grid of an active area there is not whole. `'danger'` goes first. The
fire is bound all the same, the notice `sleep.dark` says why. It asks for places, not for creatures. Where a small render
distance never loads the whole area, any dark cell of it within those steps refuses; the chunks round the fire must be lit. In an `onFoot` area a block just set under a player
is nobody's ground until the next grid is whole (a few ticks).

**Test story `kit-home`** (seed 5; `src/testing/homeSite.ts`): markers `home.floor`, `home.ridge`, `home.store`, `home.bowl`, `home.stand`;
flags `home.haunted` (the lamp is taken), `home.done`, `home.slept`. Lab: `home-roof`, `home-night`, `home-midnight`. Tests: `places.test.ts`, `homeNight.test.ts`
in `src/story/`, `src/net/sleepNet.test.ts`, `src/enemies/darkGrid.test.ts`, `e2e/home.spec.ts`.

## Feeding a bowl, and midnight (H4)

**Feeding.** `Story.feeds: [{ at: '<marker>', block, when, sets?, clears? }]` (`src/story/feeds.ts`). A `block` placed into any cell of the marker while
`when` holds is used up, no cell changes, the flags do. `applyAction` asks `ctx.feeds` before the protection and answers with `fed`; the session (`LocalSession.feed`,
`HostSession.hostFeed`, also for a guest) lets `StoryRunner.feed` change the flags. While `when` does not hold the cells are what they always are: a protected area.
The fire is an `appearing` block that reads the flags. `checkStory`: the cells lie in protected areas and are free (air, or the fire's own cell).
**Make the marker as large as the bowl:** a log aimed at the rim must not land beside it.

**Midnight.** `sleep.midnight: { when }`, notices `says.midnight` and `says.cold`. All of it is in `StoryRunner`; both sessions only pass on what it says.

- `sleep(sleepers, nowMs)` also returns the **time to wake at**. Midnight is due if the switch is on, `midnight.done` is not set, somebody's fire is in `home` and `when` holds.
  Then (`restUntil`, `src/story/midnight.ts`): begun before `MIDNIGHT_LAST` it ends at `MIDNIGHT_TIME`, or at once if that is over; flags `midnight.done` and `midnight.cold`,
  the healing given, no `marks`. Begun later it lasts till morning without marks and midnight stays due.
- **Cold:** a rest at any fire in `home` gives `rest: 'cold'` (before `'danger'` and `'dark'`). A log, a death (`warmBowl`, before the words for the waking are chosen, so one wakes at the
  burning bowl) or daybreak (in `settle`) clears the flag.
- **Held back:** `midnightHold(nowMs)` → `CreatureSim.setMidnight` → `DarkPack.setHold`, for dark areas that touch `home`. For `MIDNIGHT_GRACE_MS` nobody hunts and none stands within
  `MIDNIGHT_GRACE_GAP` of a player; at most `MIDNIGHT_AWAKE` are awake until the bowl burns. The grace is not saved, the flags are.
- **One press, one use:** after a rest or a fed log the held place input does nothing more (`Game.fireUsed`).
- **The switch:** `MIDNIGHT_ON` false: no flag of it is ever set, the first night counts. `SessionStory.midnight` takes other values (tests, `homeRun`).
- `checkStory`: a home, both notices, a feed that clears `midnight.cold`, a fire that goes out with it; nothing else may set these flags.

**What it costs:** `npx vite-node scripts/homeRun.ts [--kit] [--home ring|four|wall|least|gap] [--grace ms] [--awake n]` (`src/testing/homeRun.ts`); run it after a change of
the values, the Murklings or the bowl. Tests: `src/actions/midnight.test.ts`, `src/net/midnightNet.test.ts`, `src/story/homeRun.slow.test.ts`, `e2e/home.spec.ts`.

## Tools 1: levers, the key, hand lamps, the story's map (H5)

**Levers** (`src/story/levers.ts`). Blocks 34 (down) and 35 (up): solid cubes, not breakable, no item. `Story.levers: [{ at, springs?: true }]`; the action `pull`
(refused `reach`; `gone`: no lever there, or it rests). A lever without an entry may be pulled and does nothing.

- **One that stays** changes its block, so it is saved and sent like any block; triggers read it with `blockAt` (allowed for the lever blocks only where the lever stays). For
  `LEVER_REST_MS` after a pull it takes no other: two players at the same moment are one pull.
- **One that springs** goes up and comes back after `LEVER_BACK_MS`. `{ pulled: '<marker>' }` holds for the one settle of the pull, for any player. The times live in the
  `StoryRunner` and are not saved: a world saved in that second puts the lever back after the load.
- **A trigger that needs a pull may only speak** (`onlySpeaks`, `triggers.ts`): with no flag to change, its `say` is shown every time. That is "The vault does not answer."

**Keepsakes stay.** `applyAction` refuses every action after which the player and the chests hold less of a keepsake (`Story.keepsakes`), reason `keepsake`. Moving it, a chest and
placing it are allowed; feeding it to a cell is not. A death takes food, so `checkStory` refuses a keepsake that is food or that a feed takes. Do not choose a block that needs support (a torch) or a tool (stone): broken the ordinary way with a full bag or by hand it can still be lost. Item 277 is the Tor key (stack 1, not placeable).

**Hand lamps.** `Story.handLamps: true`: a burning lamp (block 33) that a player placed, or that stands in an `open` cell for it, comes off at once with the bare hand and goes into the
bag (`full`: it stays). A lamp of a template elsewhere, and every lamp of an `appearing` block, stays fixed.

**The story's map** (`storyMap` in `src/story/mapItems.ts` gives `Game` everything at once):

- `mapLayers: { <layer id>: Condition }` replaces the `reveal` of those layers (`layersOf`, `mapLayers.ts`); a layer not named follows the catalogue. "New on the map: …" also comes when a
  flag brought it (`flagsMapLine`), not for a condition of another kind (an item, a place, the time). `target` and `self` are forced and cannot be named.
- `outlinesSeen: true`: a protected area is outlined only once a player was within `SEEN_RANGE` of it; kept as the flag `seen.<area>` (set by the runner, for the whole room). `secret: true` on an area:
  never outlined, no flag. Without `outlinesSeen` a secret area is not outlined either.
- `mapNarrow: [area]`: a player inside sees that area's outline, themselves and the others in the room; no land, no layers, no marks. Also for a secret area. The area need not be protected.
- Mark symbols `flag`, `house`, `riddle`, `mine` (`MARK_SYMBOLS`; drawn by `drawMark` in `src/ui/radarDraw.ts`).

**No enemies.** `enemiesKeepOut: [area]`: no natural hostile camp and no shaft guard has its centre there (`src/creatures/keepOut.ts`, shared with `campsKeepOut`). The story's own camps stay.

**Later.** An unlock `{ later: true }`: the recipe list says "Later in the story"; nothing opens it.

**Test story `kit-tools`** (`src/testing/toolsSite.ts`): markers `yard.*`, areas `far-zone`, `secret-zone`, `narrow-zone`, `land`. Lab: `story-tools`. Tests: `lever.test.ts`, `handLamps.test.ts` in
`src/actions/`, `src/story/toolsMap.test.ts`, `src/net/leverNet.test.ts`, `src/net/toolsNet.test.ts`, `e2e/storyTools3.spec.ts`, `e2e/mpStoryTools3.spec.ts`.

## Lessons and notices (H6)

**The notice line** (every world). `NoticeQueue` (`src/game/noticeQueue.ts`): while another waits, a notice stays
`NOTICE_QUEUE_MIN_MS`; at most `NOTICE_QUEUE_MAX` wait (the oldest waiting one gives way); the text that came last is not added again.
`remove` takes back a notice that no longer holds (the cold bowl's). The hint "Protected area" is a state, not news: it has a line of its
own: it waits until the queue is empty and shows while the player is still inside. The book's notices at the top keep their own queue.

**Lessons** (`src/story/lessons.ts`; Story 3's table: `src/story/story3/lessons.ts`, `StoryRules.lessons`). A death's record (`deathRecord`)
keeps what killed, the weapon (none, carried, held), a fallen one of a closed ground's camp, night, and the dark area of the killer
(`Damage.by`, from `CreatureSim.attackerOf`, asked at the strike). `lessonDue` takes the first row that fits and its line said least
often; a line is said twice in a world (flags `lesson.<id>.1`, `.2`), then nothing. `StoryRunner.death` gives the words of a death:
what it cost (the first food lost in a world has `says.foodFirst`, flag `food.lost-said`), then the lesson. Each player hears only
its own; the counters are the world's. The screen shows the waking as one notice and the lesson as a second one behind it.

**Fires and heartwood** (`FireRules.firstPiece`, `wake`, `near`). `StoryRunner.notices(players)`, after every settle, to everyone it holds for: the first piece of
fuel (it also sets the old hint's flag), and a bowl at `near.at` that nobody used, within `FIRE_NEAR_BLOCKS`. `fireUsed`, after an accepted
`rest`: "where one wakes", once for bowls and once for placed campfires. With heartwood in the hand the crosshair says "Burn heartwood".

**Tests.** `src/story/lessons.test.ts`, `src/actions/fireNotices.test.ts`, `src/game/noticeQueue.test.ts`, `src/net/tellNet.test.ts`,
`e2e/storyTools3.spec.ts`. Test stories that look at other things use `SILENT_FIRE`.

## Places 1: the story `story-3`, the shore, the Brow, the Stone Seat (H7)

**The story** (`src/story/story3/story3.ts`, listed since H13, seed 1346, start time 0.3, rooms allowed; lab scenario `story-3`): the Works of the trial (`works.ts`, `outside.ts`; the gate without the
trial's own slate: `FULL_WAYGATE_PLACEMENT`) and, drawn in world cells, the places below. The book ends with the yard door until H8.

- **Ids:** chapter n is 1000 + n, its k-th task 1000 + 100 n + k (`CHAPTER`, `TASK` in `book.ts`): a later chapter moves none.
- **Flags:** `bowl.fed`, `bowl.night`, `bowl.morning`, `home.stage-1`, `brow.seen`, `locker.seen`, `night.now` (set at 0.5, cleared at dawn), `home.haunted`, `home.slept` (H11, below).
- **Markers:** `shore.start`, `.fire` (the campfire's cell), `.bowl` (nine cells that take a log), `.slate`, `.floor` (30 cells under the roof), `.house`, `.locker`, `.name`, `.boat`, `.post-1`,
  `.post-2`; `brow.slate`, `.cairn`, `.stand`, `.top`; `seat.top`, `.tower`, `.words`, `.sketch`.
- **Areas:** `home` (12 round the bowl), `home-night` (the box of the Murklings from H11 on), `shore-fixed` (bowl, slate, posts: closed), `locker`, `brow-top`, `calm-land`, `kept-<id>`.

**Newest words** (`HALF1_NEWEST`): `REMINDERS` (cold bowl; the hill once the yard is open; bench or chest missing), then `EVENTS`, the latest play section first. A package puts its section's
entries at the front of `EVENTS`.

**Ground for the second half** (`reserved.ts`). `RESERVED` boxes are protected, `secret`, without natural camps, and **filled** (`Story.filled`: area ids): every air, water or
torch cell of a cave below the surface becomes stone in the overlay (`fillCaves`), natural chests and shafts in the boxes are gone (`noPlaceAt`). Only the ground as it is generated: nobody can fall
in and be unable to dig out. The gallery's box is cut round one natural shaft and its chest (x 135 to 143, z −59 to −51: the shaft and one block round it).

**Lines of sight.** From the shore the Brow's cairn is seen because two way stones (`way-1`, `way-2`) took the place of two trees; the post towards the Brow is one lower for the same reason; from the Brow both gate lanterns and the tower.
`blockedAt` in `src/testing/landSite.ts` tests such lines. They are 78 to 86 long: a test page draws 64, so look at them with the `far-` views of `scripts/trialViews.mjs` (a page without `test=1`).

**The bot** (`src/bot/story.ts`): `feedBowl` (a flag that a feed sets) and `putInto` (`blockIn`; everything that is to stand there is made first). `covered`: H9, below.

**Tests.** `src/story/story3/story3.test.ts`, `src/net/shoreNet.test.ts`, `src/bot/shore.slow.test.ts`, `e2e/story3Shore.spec.ts`.

## Places 2: the Old Oak, chapter 3, the later places (H8)

**The Old Oak** (`oak.ts`, at `STORY3_OAK`): a paved yard, all of it closed ground (`oak-yard`, floor 66), round a hollow oak, three tier-1 Snarlstumps (`OAK_CAMP`, flag `camp.oak-yard.beaten`, appended
after the other story camps so that the Count Yard stays camp 0), a door of planks between root logs that goes for good when all three are dead at once, the box (8 torches, 4 coal, 3 cooked meat,
1 salve moss), a lamp on a post and Merrin's stone on the path. Protected for good (`oak-zone`). Markers `oak.door`, `.chest`, `.lamp`, `.words`, `.inner`, `.camp`, `.entry`. It is in no task.
From the Brow the crown is seen; the lamp itself is behind a tree.

**Chapter 3** (`CHAPTER.works` 1003, "The Old Works", task `TASK.cleft` 1301: the Works unchanged, 40 points). Glass, bricks and stone bricks come with it. A player who crosses before the home is
made finds the chapter done when it opens.

**The later places** (`later.ts`, only what is seen from outside; the second half builds on them): the wheel tower at the Delve with stones filling its mouth and a slate; the court wall with stones filling
the court (uneven, one block at most, so nobody is caught), its gate and a slate; the broken road (a cleft 9 wide, 12 deep, 31 long with stone steps out, two bridge stumps, Merrin's stone); three
lamp posts along the Tor road (area `road-posts`). Markers `delve.slate`, `.mouth`, `court.slate`, `.stones`, `broken.words`, `.cleft`, `.steps`, `post-a.post`, `-b`, `-c`.

**Flags and map:** `torch.seen` (a torch in the bar once). `mapLayers`' camp layer comes with the yard or the oak; `mapNarrow` holds `undercroft`.

**The bot** walks into a camp's ground (and to the place it is told to step in) before the fight, makes a wooden pickaxe when the stone sword is still locked, and takes the long walk when a
place is too far (`approach`). Tests: `src/bot/bunkhouse.slow.test.ts`, `src/story/story3/story3Oak.test.ts`, `e2e/story3Oak.spec.ts`, lab scenario `story-3-oak`.

## Places 3: chapter 4, the two doors, the Old Cut, the home's second stage, the Thorn Heart (H9)

**The bunkhouse's doors** (`lampWalk.ts`: `drawWorks(true)` is `FULL_WORKS_PLACEMENT`; the trial's drawing is unchanged, `keeperHouse.test.ts` pins its hash). Small door: planks, two by two, a cup
beside it (`works.small-cup`, open for a torch in `yard-zone`), Merrin's stone over the cup; the torch sets `small-door.open` for good. Inner door: planks, its stone (reading it sets `cut.known`, the
pit's mark on the map), a notice for whom it is meant (area `inner-front`); it opens with `home.stage-2` for good. Behind it is the yard as the trial has it until H10. More markers: `works.threshold`,
`.small-words`, `.inner-words`.

**Home stage 2** (`keeperHouse.ts`). `HOUSE_PARTS`: roof (`covered` 27 of 30), furnace, chest, burning keepers' lamp on home ground (`blockIn`). All four at once set `home.stage-2`; `HOME_WHOLE` (without
the lamp) is what a full night's sleep asks for, asked anew each night. Other flags: `lamp.found`, `home.roof`, `home.roof-first` (the roof before the bunkhouse was seen: other words),
`home.slept-whole` (a whole night), `home.slept-keeper` (one after the inner door opened: the word about the wood is then the newest). Lowfire's slate (`LOWFIRE_HOUSE`, `voicesHouse.ts`) lists what is missing while task 1402 is open: one variant for each of the 15 sets.

**The Old Cut** (`oldCut.ts`, `STORY3_CUT`, feet 38 on the floor, land about 52): terraces of four, two seams of coal, the crane (top 64). The lamp store lies behind the wall at +x under a roof of
its own; its gaps show the lamp and let nobody through. Closed are only the chest, the lamp's cell and two stones with their feet (`cut-fixed`). The three lamps are keepsakes of the chest
`lamp-store` (one burns in the open cell `cut.lamp`, two lie in the chest); `Story.handLamps` lets a click take a placed one.

**The Thorn Heart** (`thornHeart.ts`, `STORY3_THORN`): six giant trees round a clearing, chest `thorn-box`, camp `thorn-heart` (three of tier 2, ordinary leash, last in the camp list). No task, no
mark. `thorn.seen` (somebody stood in the clearing) ends the word that points there. Duels: `scripts/duelRun.ts --thorn` (`THORN_ROWS`): the player may step 12 beyond the clearing.

**The bot:** `cover` (a roof of planks from below), `digToChest` (a keepsake whose chest no walk reaches: down from the land above it, up again). `src/testing/wanderer.ts` plays to the bunkhouse in
every order. Tests: `keeperHouse.test.ts`, `oldCut.test.ts`, `src/net/lampsNet.test.ts`, `src/bot/house.slow.test.ts`, `e2e/story3Home.spec.ts`; lab scenarios `story-3-pit`, `story-3-house`.

## Places 4: the far yard, the Lever House, the Eight Stones, chapters 5 and 6 (H10)

**The far yard** (`farYard.ts`, second template `far` of the Works; markers `far.*`): from the bunkhouse's back wall to x 198, 24 deep and 30 wide, floor 51, walls 10 high, foundation stone below; closed as the
Works are (`yard-zone`). `drawWorks(true)` calls `drawFarYard` on the Works' own plan too, so the two templates meet without a seam and the trial's drawing stays byte for byte. `FIVE_WORKS`: centre,
front, `warm`, `mouthBehind` (the glass oven). A warm fire is emberglass behind the mouth at eye height. The asking lever is `works.asking`.

**The Lever House** (`leverHouse.ts`): levers `far.lever-<wood|clay|stone|glass|iron>` from left to right, each on its material, plain levers that stay; the asking lever springs back. `vault-open`: the five
stand as their works are and somebody pulls it; `vault-silent` says "The vault does not answer." at every other pull. `vault.open` takes away the vault's door and the back door (`far.back-door`) for good.
Merrin's stone in the vault (or, H12, standing at the hole) sets `vault.read`. The hole: `far.hole`, one block wide through three, at eye height above `far.eye`.

**The Eight Stones** (`eightStones.ts`, template `stones`, world cells): the path (floor 50 to 51), the lawn (floor 50, so three lower than the land), the ring. `STONES`: the columns were searched so that from
the hole seven are seen with a gap between each two and the last (the eighth) is exactly behind the first. **Move no stone, and build nothing between the hole and the ring, without
`eightStones.test.ts`.** `FELLED` are the wild trees that hung over it. Areas: `stones-zone` and `stones-ring` closed for good, `stones-eighth` (the eighth and its slab) until `vault.read`; the last two are
`secret`, the map draws no outline of them. The eighth, its slab and the way down never show on the map: `offMap` draws grass there.

**The cellar** lies under the lawn's middle, a stair of one block a step leads down from the slab; lit by emberglass. Its chest `cellar` holds the Tor key (a keepsake: it comes back to this chest) and 4
emberglass. `key.found` is set when somebody has carried the key once, for good; then the mark `eight-stones` shows.

**Book:** chapter 1005 (task 1501, 35 points), 1006 (task 1601, 45 points): 285 with the key, level 5. Texts and newest words: `voicesLevers.ts`.

**The bot:** `openGround` (ground closed until a flag: makes the flag, digs it out, takes the keepsake behind it); a story bot alone knows the story's levers now. `src/testing/keeper.ts` (`Keeper`):
`playToDoor`, `playToKey`. Tests: `farYard.test.ts`, `eightStones.test.ts`, `farBuilt.slow.test.ts` (helper `src/testing/farSite.ts`), `src/net/keyNet.test.ts`, `src/bot/key.slow.test.ts`,
`e2e/story3Levers.spec.ts`; lab scenarios `story-3-levers`, `story-3-stones`, `story-3-key` (at home with the key, afternoon).

## The night at home and the ending (H11)

**When** (`night.ts`): trigger `home-haunted` sets `home.haunted` once, at the first dusk (0.46 to 0.5) with `key.found`; its notice comes 58 s before the first Murkling (less if the key is found during that dusk). `home.slept` is home stage 3: a rest at a home
fire till morning with `home.haunted`, after midnight (or at once with `MIDNIGHT_ON` false). It ends task 1701 of chapter 1007, and with it the book: `HALF1_BOOK.ending`. The nights stay haunted.

**Two dark areas, one ground:** `HOME_DARK` = `home-first` (`HOME_FIRST_MURKLINGS`, until the first sleep at home) and `home-night` (`HOME_MURKLINGS`, from then on), both over the area `home-night`; never both at once.
With six, two in three who are caught behind the house at the first dusk die (`docs/story-3-h11-report.md`).

**Never on the roof:** the ruin's broken corner is no stair, and the ground behind and beside it is cut level (`shore.ts`). A block that makes a way up brings the Murklings within twelve steps of the bowl, and the ring of
hint 3 is refused: `night.test.ts` (AC11.1), `src/story/lowfire.slow.test.ts`.

**Measuring:** `src/testing/homeGround.ts` (`LOWFIRE_GROUND`: the real ground with the finished house; `KIT_GROUND`), `homeStage.ts` (player, session, creatures, physics), `homeRun.ts` (midnight) and `duskRun.ts` (the first
evening: `npx vite-node scripts/duskRun.ts [--awake n] [--notice s]`). Run both after a change of the values, the Murklings, the bowl or the house.

**The bot:** `sleepAtHome` (a flag that a night at home sets); `Keeper.playToMorning`, `checkEnd`. Tests: `night.test.ts`, `src/bot/firstHalf.slow.test.ts` (the whole first half), `e2e/story3End.spec.ts`,
walk `story3` in `e2e/germanWalk.ts`; lab scenario `story-3-night`.

## The test players of the first half (H12)

**`npx vite-node scripts/storyRun.ts`** (`--runs 40`, `--pairs 20`, `--seed 1346`, `--players careful,pair`, `--jobs 4`, `--until <goal>`, `--json <file>`, `--story story-3-full`: the same in the full story) plays the first half with `careful`, `hasty`, `unprepared`,
`night`, `skimmer` and `pair` and prints Markdown tables; 220 runs take about nine minutes. `--until yard` stops each run after that goal. **Run it after any change** of a camp, a chest, the food, the dark, an unlock or
a place of the first half; one player alone takes two minutes.

- **Code:** `src/bot/habitPlayer.ts` (`HabitPlayer extends StoryBot`: reads, thinks, takes on food, fights in real time, dies and plays on; the trial's `TrialPlayer` and `HalfPlayer` share it), `halfPlayer.ts` (`LAND_HABITS`: who
  does what how often; `HalfGoal`s in an order drawn per run), `skimmer.ts` (which fact a player knows who reads no sign, and from which text), `halfReport.ts`, `src/testing/halfPair.ts` (the pair: the bot hosts, a guest
  runs 0.7 s behind it, fights and dies on its own).
- **Assumptions, not measurements:** the shares in `LAND_HABITS`, 15 characters a second and 2 s a sign, 20 to 60 s for a riddle (the hasty one 40 to 120 s), the factor 1.4 to 2.5 from bot time to player time. The bot knows
  every way: nobody gets lost, builds for pleasure or explores, so its minutes are a lower bound.
- **A new task needs a line in `SKIM_FACTS`** for each fact without which nobody gets on; `skimmer.test.ts` checks that the words stand in the named text. A fact on a sign alone (`source: 'sign'`) makes the skimmer give up.
- **Second source for the eighth stone:** `vault.read` is set by Merrin's stone or, with the vault open, by standing at the hole (`vault-eye`), with a notice.
- **`walkTo`'s option `towards`** (`src/bot/walk.ts`) looks towards the goal first: far ways are found many times faster and may be a few steps longer. `Bot.shuns`: cells a player goes round.
- **Stuck** (a pit, a wall): it gets out and tries again, at most three times a goal; the table counts it. A number above 0.1 a run means a fault of the player or a trap in the land.
- Tests: `half.slow.test.ts` (two runs a player and a pair), `halfReport.test.ts`, `skimmer.test.ts`.

## Mended after the first players (H13)

Agents who knew nothing played the first half by pictures (`scripts/playerEyes.mjs`, `docs/trial-details.md`); what they stumbled over is pinned in `relay.test.ts`.

- **Only in the full story** (`drawWorks(true)`; the trial's drawing and texts stay): the tower's pale steps, the stone under its last turn, its slits at each turn and the pale frame of the way out (`towerByDay`); the words of the two
  slates of the count once `yard.open` is set (`whenSolved` in `voicesHalf1.ts`); the about text of task 1201 and hints 1 and 2 of task 1301 (`book.ts`).
- **The roof says how far it is:** `roof-half`, `roof-nearly` (`STORY3_ROOF_HALF`, `STORY3_ROOF_NEARLY` covered cells) and the `say` of `home-roof`.
- **Under the eighth stone** a protected cut stone (`stones.under-words`) tells who digs straight down that the stair starts under the slab beside it.
- **Warm ovens** have a lamp behind their glass (`drawWork`), else the glass is as brown by day as a cold one.
- **Rules:** `StoryRules.quietProtected` (no "Needs a pickaxe" at a block a protected area keeps), `SleepRules.says.danger` and `.day` (why a fire gives no rest). Absent: as in the adventure.
- **Steps of planks lead out of the Old Cut** (`STEPS`, `oldCut.ts`), and the natural ditch at the foot of the back wall, in protected ground, is filled (`wallFoot.ts`).
- **The refusing fire names a place** (`result.dark`, `DarkSpot`): of the dark places within `SLEEP_DARK_STEPS` the one nearest to `SLEEP_TORCH_STEPS` (8) from the fire, as one of eight sides and whole steps. The code `sleep.dark.<side>.<steps>.<sides>[.up|.down]` (`tells.ts`) carries it to a guest; the words are
  `SleepRules.says.darkAt` (with the number of the eight sides that have such a place), else `.dark` (just after loading, while the ground is not known yet). Naming the nearest place instead wasted torches beside the fire (eleven and no sleep; now seven, `night.test.ts`). A guest's screen also learns `day`.

## Locks: the key's door, and doors that say why they are shut (A1)

The first package of the second half's technology (`docs/story-3-half-2-plan.md`). `story-3` uses none of it.

**The pin.** `src/story/story3/pin.test.ts` holds a checksum of every field of `story-3` and of the trial (`src/testing/storyPin.ts`: texts, rules, functions by what they say, every block of every placed
template). It names the field that changed. Who may update it: `docs/story-3-half-2b-plan.md`, section 3, decision 7.

**`Story.locks`** (`src/story/locks.ts`): `{ id, at, item?, sets?, when?, answers }`. `at` is a marker, all its cells answer. The place input sends the action `use { x, y, z }`, once a press.

- **A cell can be used only while it shows the template's block.** So an appearing block in it (a grille) covers the lock, and a door that opened (air) answers no more. Refused `gone`, as is a lock that
  was opened: opened means that all of its `sets` are set.
- **With the key** in the hand or the bag, while `when` holds for the one who uses it: one piece is used up and `sets` are set for good, for everybody (`StoryRunner.unlock`, a flag step like a feed's).
  Creative uses nothing up.
- **Else it answers:** nothing changes, and the first answer whose `if` holds is told to that player alone, at every use, on the notice line. The code is `lock.<id>.<number>` (`tells.ts`); each screen
  takes the words from its own story, so the host sends no text.
- **The only way a keepsake goes.** `losesKeepsake` (`apply.ts`) lets exactly the one piece through that `result.lock` names. A used key is in nobody's bag, so no sweep brings it back into its chest.
- **The hint** under the crosshair ("Unlock") comes only with the key and `when`; the screen judges `when` without the world's blocks, so `checkStory` refuses `blockAt`, `covered`, `blockIn`, `pressed` and `pulled` there: set a flag by a trigger and read that.
- **Block 36 `KEYHOLE`** (tile 41): solid, not breakable, no item. A lock may use any other block that can be aimed at and has no use of its own.
- **`checkStory`:** a known marker in a protected area, no open cell, one lock a cell, no breakable block where the protection can be off, no cover of the lock's own block, an id that fits the code; `item` with at least one flag that nothing else changes; the last answer without `if`; at
  most `STORY_LOCKS_MAX` locks and `STORY_LOCK_ANSWERS_MAX` answers. A key that is no keepsake is a warning.
- **The story bot** opens a lock for a flag: it makes the rule of what covers the cell false, then `when`, fetches the key and uses it.

**Test story `kit-lock`** (the only test story with a closed ground): markers `yard.*`, camp `warden`, flags `door.open`, `room.seen`. Lab: `story-lock`. Tests: `src/story/locks.test.ts`,
`src/actions/lock.test.ts`, `src/net/lockNet.test.ts`, `src/bot/lock.test.ts`, `e2e/storyLock.spec.ts`; helpers `toolCell(name, KIT_LOCK)`, `toolsRig({ story: KIT_LOCK })`.

## Light, somebody, one flame, and a door in the dark (A2)

The second package of the second half's technology. `story-3` uses none of it.

**`{ lightAt, atMost }` and `{ lightAt, atLeast }`** (`src/story/lights.ts`): the brightest cell of a marker, block light and by day (`isDay`) sky light. A light in the hand is no light of the world.

- **Unknown light makes neither true**, so a trigger's flag stays as it is. That is why `checkStory` refuses a `not` over it (take the other bound) and a `lightAt` in `appearing.when`: a flag stands between.
- **One world answers for the whole marker:** `StoryEnv.lights` lists the worlds, the first that knows every cell counts. Alone it is the world on the screen; in a room the host's own world, then the
  side world (H2), whose `getLight` is null while a chunk waits to be lit again. That world holds dark areas only, so in a story with rooms the marker lies in the box of a dark area without `when`.
- **A settle reads each marker once** (`StoryLights.during`). Light changes without anybody's action, so a room's host looks every `STORY_LIGHT_LOOK_MS`, also without frames.

**`{ anyIn }`**: a living player of the world is in the area; allowed under `not` (it asks the world, not one player). Dead is who lies there until it wakes: alone the death overlay, in a room until the
teleport of its waking arrives (`Member.dead`).

Both are refused where `blockAt` is: protection, camps, dark areas, marks, map layers, a lock's `when`; and in feeds and `sleep`.

**`Story.oneFlame`** (`src/story/flames.ts`): `ActionContext.goesOut` names the other cups that hold the block; `place` empties them in the same result, so every screen gets one message. Nothing is saved:
the cups say what burns. What goes out is used up.

**The door** is an appearing block on two flags, three triggers and "passed"; the pattern is in `docs/story-kit.md`, "A door that opens in the dark". New in the engine:

- **A closing block gives way** (`AppearingBlocks`, only in a story with a trigger that reads `lightAt`): it never appears on a player, but the host sees a guest late. For `APPEARING_RECALL_MS` after a cell turned solid it goes back to what it
  held if a player turns out to stand in it, and waits. So no margin holds the door open for somebody who only stands near.
- **The light behind it** must not reach the marker through the open door: 14 steps of way from a torch. Else the door opens, is lit, shuts and opens again, for ever; `checkStory` can not see that.

**The story bot** makes `lightAt … atMost` true with the levers that stay, then takes the torch out of the cup; carries a one flame from cup to cup in their order; and makes the flag of an `anyIn` trigger
before it walks into an area no way leads to.

**Test story `kit-dusk`** (markers `dusk.*`): cups `cup-1` to `cup-3`, `lever`, `slide`, `light`, `door`, `stretch`, `way`, `bend`, `room`; flags `slide.shut`, `door.open`, `door.passed`. Lab: `story-dusk`, `story-flame`.
Tests: `src/story/lights.test.ts`, `src/story/flames.test.ts`, `src/actions/duskFlame.test.ts`, `src/actions/duskDoor.test.ts`, `src/net/duskNet.test.ts`, `src/bot/dusk.test.ts`, `e2e/storyDusk.spec.ts`;
helpers `src/testing/duskSite.ts`.

## Food in one chest and the fire road (A3)

The third package of the second half's technology. `story-3` uses none of it. The screen: next heading.

**`{ foodIn: '<area>', atLeast }`** (`src/story/places.ts`): one single chest in the area holds that many pieces of food, all kinds together. Only chests with a stored state count (`World.states`), so an
untouched story or loot chest never does, and one in a chunk that is not loaded does. The counts are kept per area and asked again only after a change of a chest or an edit in it. Refused where `blockIn` is.

**`Story.fireRoad: { when, ended?: { when, say }, stops: [{ id, at, name, known? }] }`** (`src/story/fireRoad.ts`, pure: a screen may ask it too).

- **Known** is a stop with the flag `road.<id>` (set at every accepted use of its bowl, also before the road opens and after it ended) or while `known` holds: for worlds older than the road.
- **A stop is shown only while its bowl burns:** `burningStops` reads the block, also in an unloaded chunk. A player's own campfire is never a stop.
- **The conditions are for the world and for a screen to judge:** no `time`, `inArea`, block, light or crowd in them (`checkStory`): set a flag by a trigger and read that.
- **`road.<id>` belongs to the engine:** no trigger, sign, feed or lock may set or clear it.

**`travel { x, y, z, to }`** (`applyAction`): `reach`; `noRoad` (shut, ended, or no burning stop there); `noStop` (unknown, cold, or the same bowl); `danger` (the test of a rest); `noRoom`. The result carries the place, `travel`.

- **Where one lands** (`travelStand`, `src/health/respawn.ts`): as after a death there, but never in the fire's own cell, and on a corner only if a free side leads to it, so nobody lands behind a wall. `checkStory` refuses a bowl
  without such a place in the template. Its ground must be protected.
- **It changes** the place of waking, ends a break, and marks both bowls as used. Health, food, clock and camps stay as they are.
- **`rest` with `bind: true`** only binds: no sleep, no fuel burnt, no answer about the night. A list on the screen opens with it.
- **The end:** `noRoad` everywhere, and the first use of a bowl of the road says `ended.say` once in a world (code `road.ended`, flag `fire.road-said`), to the one who used it. Not if the road never was open.

**In a room** each travels alone, checked by the host (`HostSession.move`). It takes the new place at once, so nothing hunts, bites or hits the traveller at the old one (`HostCreatures.playerGone`, also used for a death), and it
drops the guest's poses (`Member.arriving`) until one comes with the teleport mark: the answer has arrived. The others get one pose with that mark, so the figure vanishes and appears. A guest's falls are counted from the new place on.
A guest works out the list itself, from the flags and the blocks it knows.

**The story bot** fills a chest of the area that is not the story's own (or sets one down), uses the bowl a flag names, and takes the road wherever that saves `ROAD_SAVES` blocks of way.

**Test story `kit-road`** (markers `yard.*`, `far.*`): `bin` and `store` (the story's own) in the area `larder`, the bowls `yard.fire`, `far.fire` (150 blocks away), `west.fire` (A4; 260 blocks from that one) and `yard.hall-fire` behind `yard.door`, `yard.lever`; flags `larder.full`,
`hall.open`, `road-end.pulled`. Lab: `story-road`. Tests: `src/actions/larder.test.ts`, `src/actions/fireRoad.test.ts`, `src/actions/travel.test.ts`, `src/actions/roadEnd.test.ts`, `src/net/travelNet.test.ts`, `src/bot/road.test.ts`,
`e2e/storyRoad.spec.ts`; helpers `src/testing/roadSite.ts`.

## The fire road on the screen (A4)

**The list** (`src/ui/RoadPanel.ts`, `ui.screen` `road`): the place input on a bowl submits `rest` with `bind: true` instead of a plain `rest` if `roadList` (`src/story/fireRoad.ts`) finds one: the road is open and another stop is known.
The list opens on the accepted answer, whoever submitted it. With the story's fuel in the hand, at a fire of one's own, before the road opens and after it ended the use is what it always was.

- **It shows** the known, burning stops in the story's order (`tHelp`), the one here marked and disabled, "Sleep" while it is night (a plain `rest`), "Close". `Game.refreshRoad` works it out again when a flag changes and at dusk and dawn, never each step:
  a far bowl's block may need its whole chunk (`World.peekBlock`). Rows are kept, so a new stop does not move the controller's focus.
- **It closes** as a sign does (Esc, E, B, Y, Start, Back, a click outside, out of reach, pause), and also at a hit, a death and the end of the road.
- **A guest** works the list out the same way, from the flags and edits it has.

**The journey** (`Game.startJourney`, `src/game/journey.ts`): the answer to `travel` moves the player at once, as A3 built it. What the screen does is separate, on the wall clock:

1. for `ROAD_FADE_MS` the last picture of the old place stays (`Game.draw` draws nothing) while the screen darkens over it;
2. in the dark the chunks load with `ROAD_CHUNK_BUDGET_MS` a frame;
3. after two pictures with nothing pending, or after `ROAD_FADE_MAX_MS` (a frame counts at most `ROAD_FRAME_MAX_MS` of it: a hidden tab loads nothing), the screen brightens. A test page has no limit, and `isReady` / `whenIdle` wait for the end; `getState().journey` is `{ ms, pending }` of the last one.

- **Until then** there is no move, no look, no key but the pause and no action, no fall and no drowning, and nothing hunts the player: alone and as a host by `creatures.step` and `hostTarget`. **A guest** sends its teleport mark only when its picture returns; until the mark comes, but at most `ROAD_SHELTER_MS`,
  its host lets nothing go for it (`Member.shelteredUntilMs`).
- **A refusal** is one line in the message line, by its reason (`ROAD_REFUSALS`).
- A death, another session or another world ends the dark at once (`endJourney`).

Lab: `story-travel` (`kit-road` by night, all four bowls known). Tests: `src/game/journey.test.ts`, `src/actions/fireRoad.test.ts`, `src/net/travelNet.test.ts`, `e2e/fireRoad.spec.ts`, `e2e/mpFireRoad.spec.ts`, the stop `road` of the German walk.

## A finished world goes on (A5)

A world whose story was saved by another version (`src/story/goesOn.ts`, `Game.loadWorld`). `story-3` itself uses none of it yet: `resettle` and `news` come with its version 2.

**At the load** (`carriedOn`, before the session exists; the same object if the version is this build's):

- **From an older version:** `resettle` in the table's order, for the world's player and every stored guest. The feet cell counts, and beside the area who is held up by its edge alone. Where players built or dug at the marker one stands beside it, or in its column (`standNear`). A waking place in the area becomes `null`, so that player wakes at the story's start: a marker without a campfire cannot be a waking place.
- **From a later version** (the way back to an older build): the world opens; only an unknown story id is "newer" now. Who would be inside a block stands at the story's start, or beside it. Tasks done, counts and flags this build does not know are kept (`bookOf` in `src/progress/progress.ts`).
- The version becomes this build's in both cases, so the later build tells and resettles again.
- After it the guests' keepsakes go back into their chests, as at every load.

**After the first story step** (`Game.tellNews`, once, only for an older version): `LocalSession.noteUpdated` (a new task whose flag was set long ago is done at once), then the page of the open chapter if `news` names it (`pageSince`), then one map line (`mapLineSince`, only with the radar unlocked).
Until the page has opened (or there is none), the world is stored as one of the older version (`Game.asStored`): left before its first step, or in a fight, it is told at the next load. A room opened before that step does the same (`HostSession.noteHostUpdated`).

**What needs no rule,** because it is worked out from tasks and flags: the open chapter, unlocked recipes, map layers, signs, story chests nobody opened. The old ending comes only with a `chapterDone`, so never at a load.

**Where an old world differs on purpose:** blocks the player set stay, also where the new build has something else. Ground that a version takes away is gone under them.

**The saved worlds** (`src/testing/saved/`, made once by `scripts/oldWorlds.ts` with the bot, `STORY_3.version` 1): `finished`; `chapter4` (the lamp found, before the house); `midnight` (the bowl cold); `room` (finished, saved with a guest in it). Never make them anew: they are what players have.

**The rehearsal** `src/testing/nextHalf.ts` (test data, not in `STORIES`): version 2, chapter 1008 with the task 1801, iron with the key's task, the stones over the Delve and in the court gone, a shaft under them. `rehearse(story)` makes `storyById` return it; call it before any world of that id exists
(terrain and camps are cached per id), so what needs today's `story-3` has a test file of its own.

Tests: `src/story/goesOn.test.ts`, `src/story/goesOnBack.test.ts`, `src/story/check.test.ts`, `src/save/storySave.test.ts`, `e2e/storyGoesOn.spec.ts`.

## A plain hall that measures the rows (A6)

**`npx vite-node scripts/hallRun.ts`** (`--runs 40`, `--seed 1346`, `--jobs 4`, `--only hall,gallery,crossing,pair`, `--json <file>`) prints what each pair of rows costs which player from which start. It
measures only: no rule, constant or place of the game comes from it. The numbers and what they say: `docs/story-3-a6-report.md`.

- **The hall** (`src/testing/plainHall.ts`): `plainHall(first, second, variant)` builds a template from numbers (`ROWS`: runs and dark steps) and a story round it: fire room, first half, rest room, second half with one
  flame, Dusk Door. Bare, by night, in no list and no lab. `NICHE_SHIFTS`: five places of the niches; run `i` plays variant `i % 5`. A new row is one line in `ROWS` and one in `BESIDE` (the row it shares its half with).
- **The player** (`src/testing/hallBody.ts`): hands and feet stepped at 60 Hz through the real physics; every place, bite, meal, fire and hit goes through the session. `HALL_HABITS` (careful, hasty, runs) are
  assumptions about people, not measurements.
- **A run** (`src/testing/hallRun.ts`): `runHall`, `runGallery` (in with stone, a minute in the ore hall, out with iron), `runCrossing` (one stretch; `old`: in the hall of `scripts/darkRun.ts`, whose means it must meet).
  A death goes by the story's rules; the first half starts again at the fire, the second in the rest room (the side stair is a time, not a place). After five deaths a player gives up.
- **A pair** (`src/testing/hallPair.ts`): a careful host and a hasty guest in a real room, side by side, each waits for the other at the lights.
- **Dark areas:** one a row and one before the door, so that no row pays for the door. What it found (also in `docs/story-kit.md`): each row needs a dark area of its own, and at most 16 hostile creatures are awake at a time.
- Tests: `src/testing/plainHall.test.ts`, `src/testing/hallRun.slow.test.ts`.
