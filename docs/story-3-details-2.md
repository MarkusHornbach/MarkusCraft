# Story 3, second half, part B: how it works

One heading per package of `docs/story-3-half-2b-plan.md`. The first half and the engine of part A: `docs/story-3-details.md`.

## The whole story from the first half's data (B0, B10)

**`story-3`** (`src/story/story3/story3.ts`): `fullStory(values = HALF2, first = FIRST_HALF)` (`half2/full.ts`) makes the story from the first half's own data (`half1.ts`), and that data stands still: it is version 1, the build before, for the tests of old worlds (its own pin). A change of the first half is an entry of `full.ts`. While it was built it was `story-3-full`; that id
is still in the build, unlisted, for worlds saved under it, with a lab scenario of its name (B10, "The swap").

- **A new entry** (sign, camp, chest, area, …) goes into `fullStory` through `swapById(first.signs, HALF2_SIGNS)`: a known id takes that entry's place, a new one goes to the end. The order of the first half's entries never changes, because camps, dark areas and
  triggers count by their index.
- **An entry that replaces or drops one of the first half** gets a line in `REPLACED` (`what`: field and id as `src/testing/storyDiff.ts` prints them, `by`: the package). `full.test.ts` compares the list with the two stories: a forgotten line and
  a line that is no longer true are both red. New entries need no line. Entries without an id are
  named by their marker (`levers`, `feeds`), or by their place in the first half's list (`newest #3`). They cannot go through `swapById`: write the list out (`[...NEW, ...first.newest]`; of the newest words the first that holds is shown).
- **The pin of `story-3`** (`pin.test.ts`) guards the whole story since B10. `full.test.ts` lists what differs from the first half; a package that adds a field takes that list along.
- **The version** is `SECOND_HALF` in `full.ts`. The next change of the story raises it, by "The swap (B10)", "The next version".

**The values** (`half2/values.ts`, `HALF2`): the only numbers of the second half that a finding of the owner may turn. A package that builds a place adds its values, draws the place from them and repeats none. With a value come, in `values.test.ts`:

- one other setting in `TURNED` (the check must accept the story with it), and
- a line in `NUMBER_WORDS` for each sentence that says it: the test then names the sentences to write anew, English and German.
- `sleepPart` is the first half's `STORY3_SLEEP_PART` by default. A finding about both halves turns the constant, one about the full story alone the value. A part
  written into the data of `rules.ts` instead of the constant would not arrive: the value covers it.

**Who wants to be awake where** (`src/testing/awakeCount.ts`, `half2/awake.test.ts`): `crowds(story, stages, atNight)` walks over the land and lists every place where the camps and dark areas within `CAMP_WAKE_RADIUS` hold more than `HOSTILE_CAP` hostile creatures; the
simulation leaves the farther ones asleep there without a word. Distances are flat: height does not count.

- **A package with a camp or a dark area adds its moments to `STORY3_STAGES`** (`src/testing/storyStages.ts`): flags set and cleared, in the order of play. A flag that places something and belongs to no stage turns the test red, and so does
  a condition the count cannot answer (`unanswered`: only flags, beaten camps and the time of day).
- Camps of closed grounds that nobody must beat (`STORY3_LEFT_STANDING`) are counted as standing all the time.
- **The most today is 12 of 16:** the gallery and the ore hall together (B2). Then 11: the yard, the Undercroft and the window while the yard stands; the night walkers, the oak and the home's dark after midnight.
- **What the count leaves out:** a pack stays awake until `CAMP_SLEEP_RADIUS` (64), so somebody who comes from a far pack may still hold its places; `crowds(…, HOSTILE_CAP, CAMP_SLEEP_RADIUS)` answers that too (17 at one stretch between the Works and the Delve while the yard stands: the last pack met there waits until another sleeps). Two players apart wake what
  each has near. Natural camps are not counted (`calm.ts` keeps hostile ones away).

**The players:** `runHalf`, `runPair` (`src/testing/halfPair.ts`), `playedAsPair` (`src/testing/keeperPair.ts`) and `HalfPlayer` take the story. They play up to the first half's last morning
(every task of `HALF1_BOOK` done), whatever chapter opens after it. Tests: `src/bot/firstHalf.slow.test.ts`.

## The land opens (B1)

**The places** are drawings beside the first half's: `wheelTower(false)` and `gateCourt(false)` (`src/story/story3/later.ts`) leave the stones out, `half2/delve.ts` adds `shaft` and `delve-bowl`. By default both still draw the closed first half.

- **The Delve goes down from y 54 to y 20** (`DELVE_FLOOR`, the gallery's level): 32 plank steps in two turns round the wall, from a gap in the rim on the slate's side. The old lift hangs halfway (y 36), so the longest fall is 18 blocks: 14 damage of 20.
- **The tunnel** runs from the shaft towards −z, 3 × 3, whole floor, then the gap (`HALF2.delve`: 6 wide, 4 deep), then the far floor up to the arch of the gallery's mouth (B2). The fallen stones in the gap rise in steps on the near side only: who falls
  in comes out where it came from. Four blocks down cost nothing (`FALL_FREE_BLOCKS`).
- **What stays closed** (`DELVE_AREAS`): the tower, the bowl, its stone. Shaft, tunnel and gap may be dug and built in: natural iron lies near them, behind the walls.
- **`kept-delve` and `kept-broken-road` keep id and boxes but lose their protection** (`half2/opening.ts`): the areas still fill caves and keep natural camps out. Do not drop them; that would change the ground of saved worlds.
- **The court** is empty, its ground, walls and gate stay closed (`kept-gate-court`). **The broken road** is open; only Merrin's stone and the block under it are protected.

**Chapter 8** (`half2/book.ts`): `CHAPTER_2.iron` with its first task, `TASK_2.sword`. The first half's ending is gone from the full book, and there is none until B6a. What the first half opens `later` opens with its last task, so the iron recipes are there at once.
**The map:** the iron layer, the filled chests and the Delve's mark all wait for `KEY_FOUND`.

**Saved worlds of the first half** (`half2/savedWorlds.test.ts`): who was saved on the stones, in the court or where the bowl stands now is set on firm ground, once, and bound to no fire there. The lines are functions of the version that
brings the second half: `openingResettle(version)`, `openingNews(version)`.

- **A new block on open land needs a look at who could be saved there:** a `resettle` area over it, or it stands in ground that was closed.

**The players:** `walkDelve(seed)`, `walkDelvePair(seed)` and `DelveWalker` (`src/testing/delveRun.ts`) go from the tower to the mouth and back; `bridgeCells()` are the stones they lay. `landMarker(name, story)` and `landWorld(from, story)` take the story. Lab scenario
`story-3-delve`; its pictures: the group `story-3-delve` of `scripts/trialViews.mjs`.

## The Delve (B2)

**A row of runs** (`half2/row.ts`) is `{ runs, steps }`: so many runs with so many dark steps on the middle line, a light at each end. It answers where lights stand (`rowLights`: `steps + LIT_STEPS` apart, on one side of the way), where a run's niche begins and how
wide it is (`nicheStart`, `nicheWidth`), and which free rectangle beside the way it gets (`nicheBeside`, as far from every light as it can be). The plain hall of `scripts/hallRun.ts`, the gallery and later the Hall (B5a) draw from it. `LIT_STEPS` (11) holds for a
torch at the height of the feet; the cups of the Undercroft stand a block higher and reach one step less.

**The Long Gallery** (`half2/gallery.ts`, from `HALF2.gallery.row`): the tunnel ends in an arch of wardstone; behind it lies a chamber (`shaft.chamber`, drawn by `delve.ts`, because placements may not overlap), then the way turns once and runs towards −z.

- **Light 0 is two keepers' lamps in the chamber's wall.** One gives 12, less than a torch; together they light exactly as many steps as a cup, so the first run is as long as the others.
- **A cup** is a dark lamp in the floor with an open cell over it that takes a torch and nothing else (`gallery-fixed`, `open`). No flame goes out: it burns for good.
- **`gallery-fixed` is not secret:** its outline shows on the map once somebody was near. Its boxes end just above the ceiling, so nobody "sees" it from the grass. The area `gallery` (the rooms) is the dark area and what the map narrows to.
- `galleryWay(values)` gives the middle line and the lights, for tests, players and measuring.
- **Room:** at most `GALLERY_LONGEST` (64) steps, the length of a template. The ore hall follows the gallery's end (`behindGallery`), so another row moves it.

**The ore hall** (`half2/oreHall.ts`): a plan of text lines, seen from above. 20 × 20, up to 6 high, open land in natural rock: 9 columns with two iron ores each at hand's height, coal, Merrin's second camp. A dark area of its own (`packs.oreHall`): who comes from above meets
six; light takes it from them cell by cell.

- **Nothing in a dark area may stand free with a top one cannot step on to.** Such a top is a pocket of its own, one Murkling sits on it, and the pack stays at three instead of six. Merrin's stone is cut into the wall for that reason.

**Players and measuring:** `playIron(seed, 'gallery' | 'above')` and `playIronPair(seed)` (`src/testing/ironRun.ts`) go from the wheel tower to the sword and back. `delveSite(values)` (`src/testing/delveSite.ts`) is the built Delve, lit, with a bridge and a fire at the shaft's
foot. `npx vite-node scripts/hallRun.ts -- --real gallery` plays it with A6's players and starts (0.7 minutes); a later package adds its place to `REAL_UNITS` (`src/testing/hallTables.ts`). A site may name its `triggers`: the story's others lie elsewhere and would take
most of the time. Lab scenarios `story-3-gallery` (before the mouth) and `story-3-ore` (at the last cup); pictures: the groups of the same names in `scripts/trialViews.mjs`.

## Before the Tor (B3)

**Home stage 4** (`half2/road.ts`): the trigger `home-stage-4` wants the sword's task done, somebody at home and `HALF2.stores` pieces of food in one chest there (`foodIn`). So food laid by long before counts, but neither the road nor chapter 10's page comes while the player is away.
It sets `home.stage-4` and ends task 1901; `HALF2.road.opens` is the condition that opens the road, `HALF2.road.stops` its stops in order.

- **A stop** is a marker with a name (`STOP_NAMES`, `half2/voicesRoad.ts`) and what makes it known in a world older than the road: Lowfire `bowl.fed`, the Waygate `fire.near-used` or `fire.near-said` (saved worlds of the first half have only the second), the wheel tower nothing: its
  bowl must be used once. `settableFlags` and `checkStory` know both `fire.near` flags. A new stop: a member of `RoadStop`, a name, a row in `BOWLS`, its id in `HALF2.road.stops`.
- **The newest words** (`roadEvents`) stand behind the first half's reminders (`HALF1_REMINDERS`) and before its events; a later event goes in front of them.
- **The words of the stores** are made from the number (`storesWords`): another number needs a word in `COUNTS`.
- **Chapter 10** is open after the stores with one task (2001), "Open the Tor Gate": the next section.

**Players:** `playRoad(seed)` and `playRoadPair(seed)` (`src/testing/roadRun.ts`): with the sword from the wheel tower by its bowl and the Waygate's home, the stores, then every ordered pair of stops (`ROUND`); `RoadWalker.standRound` and `timeHome` measure ways home. They begin in the
morning: after sunset the pack round an unlit home hunts, and the road refuses (`danger`). Lab scenario `story-3-stores` (at the chest, six pieces in the bag, the ring whole); its house tells the first half's notices once more, because `once.` flags cannot be set.

## The Gate Court, and a breath (B4)

**The court** (`half2/court.ts`) is the first half's `gateCourt` (`later.ts`) with what makes it a fight: old walls across it `HALF2.court.wallHeight` high with three gaps of two, the camp behind them, a leaf in the gate's frame. A closed ground (`docs/trial-details.md`, "The closed ground"): area and camp
`gate-court`, `HALF2.court.count` stumps of `HALF2.court.tier`. The camp is the last of the list, because the others count by their index.

- **`gives`** (`StoryCamp`): for how many of a camp's creatures the last kill drops; without it, for all. Here 1, so that the court gives two pieces of heartwood in all, however many stand in it.
- **The keyhole** lies in the gate's frame, on the right. An iron block (`court-grille`) lies over it until the camp is beaten; the leaf (`court-gate`) is air once `tor-gate.open` is set. Only the lower five of the gate's cells open; over them is a lintel.
- **Two locks:** `tor-gate` takes the key, `tor-gate-leaf` has no item and only answers, before and after the fight.
- **The number in the words** (`half2/voicesTor.ts`: stone, slate and hint) is made from `court.count`.

**The fire room** (`half2/fireRoom.ts`): behind the leaf a stair goes down in two flights to a room of 6 × 7 with the fourth bowl (stop `tor`, known only by use), the Hall's slate and Merrin's stone. Keepers' lamps light every step, so nothing of the dark comes there. The Hall's mouth is the opening in
the room's far wall (marker `fire-room.mouth`); slate and stone sit in the same wall. **The bowl stands in the corner** because sleep is refused with a Murkling's place within `SLEEP_DARK_STEPS`: from there it is 13 steps to the first dark behind the mouth.

**The Tor's top** (`half2/crown.ts`, placement `tor-top`; the name `crown` belongs to the Waygate): Merrin's third camp in the slope, open at any time.

**Who was saved on ground that changed** is set on firm ground by two more lines in `opening.ts` (`came-court-stone`, `came-tor-top`).

**Fights with walls** (`src/combat/sight.ts`): `isCovered` says that no part of a foe can be aimed at, `stepRound` gives the next cell on the way round. The duel's player and the bot strike only what they see and walk round when they see nobody; the creatures' slam asks as ever. On a ground without walls nothing
changes. Rows `COURT_ROWS` (`npx vite-node scripts/duelRun.ts --court`, 20 s), held by `yard.slow.test.ts`.

**Players:** `playCourt(seed)`, `playCourtPair(seed)` (`src/testing/courtRun.ts`): from full stores by the road to the wheel tower, on foot to the court, the fight, the lock, the bowl, home. Lab scenarios `story-3-court` (before the way in, full bag) and `story-3-fire-room` (gate open, bowl unused); pictures: the groups of the
same names in `scripts/trialViews.mjs`.

## A first look at the balance (B4b)

**`npx vite-node scripts/storyRun.ts -- --from morning`** (`--until sword|stores|gate|fire-room` with B4b's tables, by default on to an ending, "The players reach an ending (B7)"; 40 runs a kind, 20 pairs) lets the first half's test players go on, each from its own first half, down to the fire room. The tables count from its first
morning: who arrives, deaths by place, and what is in the bag at the fire room's door. `--starts <file>` writes the median and the poorest quarter of each kind, and **`npx vite-node scripts/hallRun.ts -- --starts <file>`** plays the Hall's planned rows (`PLANNED_ROWS`, `src/testing/hallTables.ts`) from them.
**Run both after any change** of the Delve, the stores, the road, the court or of points and levels.

- **Code:** `src/bot/torPlayer.ts` (`TorPlayer extends HalfPlayer`: goals `TOR_GOALS`, habits `TOR_HABITS`, all of them assumptions), `src/bot/oreHall.ts` (how one lights, mines and leaves the ore hall; `IronWalker` uses it too), `src/bot/torReport.ts`. The next package with a place adds a goal to `HalfGoal`, its
  section to `TOR_SECTIONS`, what a player must know to `SKIM_FACTS`, and the way through it here.
- **Nothing is drawn for the second half before the first is over:** the first half is played as if nothing came after it (`tor.slow.test.ts` compares the two).
- **The pair** (`src/testing/halfPair.ts`) is the same player as host. The guest keeps its stone sword: the pair makes one of iron. After a death the host has to tell the room that it is up again (`woke`), else it is nobody for `anyIn`.
- **What a new level does to the numbers:** it fills the health. The sword's task brings level 6, the gate's level 7: who reaches the fire room has full health whatever the court cost. A task that gives other points, or optional points before the gate (65 more than today), would change that.
- **A door for the bot** (`passDoors`, `src/bot/story.ts`) is a trigger with `anyIn` whose flag makes a block come or go. Other `anyIn` triggers (the stores, the Hall's packs) are none.
- **The court's walls** count for these players (`LiveStyle.walls`, `Companion.walls`): what stands behind one is out of the hand's way.

## The Quiet Hall (B5a)

Everything is drawn from `HALF2.hall` and `HALF2.packs` in `half2/hall.ts`: another row moves cups, niches and doorways, nothing else has to be touched (`OTHER_HALLS`, `src/testing/hallSite.ts`, are drawn, checked and played). Seen from above, u = x − 285, w = z + 75, feet at 39:

- **First half:** from the mouth at (8, 41) the middle row runs straight east to the rest room, the aisle first south, then east. **Second half:** from the rest room west, the aisle beside the middle on the north side, both to the **last cup** at (9, 26). From there the last stretch goes west and north to the Dusk Door (B5b, below).
- **What fits:** a middle row of at most `MIDDLE_LONGEST` (40) steps, an aisle `DETOUR` (5 to 14) steps longer. Anything else throws "no room in the Hall".
- **Light 0 of each row** is two keepers' lamps, one in the floor, one in the wall three steps on. A row shorter than 40 steps goes on to the rest room with lamps in the floor.
- `hallWay(values, part, row)` gives the middle line and the lights, `hallCups`, `rowRooms` the markers.

**Who is there.** Five dark areas; the two rows of a half are two packs, so both are full whichever way one takes. `hall.in-1` (fire room, stair, first half) and `hall.in-2` (rest room, second half, stretch) are set and cleared by `anyIn`; the first half has its packs only while nobody is in the second. `hall-door` has no `when`: a room must always
know its light. Never more than 16 awake.

- **Nothing natural wakes over the Hall** (`hall-calm`, in `enemiesKeepOut` of the full story): camps on the Tor's slope and the guard of a shaft took places under the cap, and a row stayed empty. **A later place with twelve or more of its own needs the same look.**
- **After the left lever** the packs are gone: "The left lever, the sealed valley" below.

**The rest room** is lit and has no fire. Its lever (`hall-rest.lever`) sets `hall.side-stair` for good; two `appearing` doors open, in the rest room and in the fire room. The stair runs above the first half's aisle and is a narrow area of its own on the map. After a death in the second half one wakes at the fire and walks it without a dark step.

**One flame:** the cups of the second half and the last (`hallFlame`). `HALF2.hall.oneFlame` false leaves them all burning, and Merrin's stone says something else then.

**Players and measuring:**

- `npx vite-node scripts/hallRun.ts -- --real hall` (a minute): A6's three players through the Hall as built, all four pairs of rows, and a pair. `realHall`, `runRealHall`, `runRealHallPair`. They go through the Dusk Door by day (B5b), and take the side stair as a time.
- `playHall(seed, rows, values)`, `playHallPair(seed, rows)` (`src/testing/quietHallRun.ts`): the bot on foot from the bowl to the last cup, with stone and lever. It never strikes, so it needs its six pieces of food. `StoryBot.carryFlame` takes the cups of a flame for one row; the Hall's walker goes row by row instead.
- **Two stories of the same id share their ground:** the world's terrain is kept by story id, so a story made with other values gets the first one's rooms. In tests take `storyOf(values)`.
- Lab scenarios `story-3-hall` (before the mouth), `story-3-rest` (before the stone); pictures: the groups of the same names in `scripts/trialViews.mjs`.

## The Dusk Door and the Bar Room (B5b)

**The door** (`half2/duskDoor.ts`) follows `docs/story-kit.md`, "A door that opens in the dark". `HALF2.door.lastCup` (12) is the way from the last cup to the step before it; 9 to 12 fit, 13 would throw, because no light of the cup would reach the door and nobody would have to give anything up.

- **The shaft** (`dusk-shaft`) goes straight up from the step before the door to the slope, a pane at the bottom and one at the top. The **slide** (`dusk-slide`) closes the hole in the roof under the lower pane; the lever beside the last cup moves it, both ways, as often as one likes.
- **By day the stretch is safe while the slide is open,** and its pack is not there: it comes within three seconds of the slide. Tests of the Hall that want the pack at `hall-door` run by night.
- `dusk-stretch` holds the way from the cup and the doorway itself, so nobody in the doorway counts as gone. `dusk.passed` is set behind the door, once, and leaves it open for good.
- Behind the door the way is dark for the first steps: the first lamp stands round the corner, or its light would reach the door.

**The Bar Room** (`half2/barRoom.ts`) in two templates: `bar-way` (passage at z −70 to −68, stair from x 303, seven steps up) and `bar-room` (x 306 to 319, z −65 to −52, feet at 46). It lies as high as the slope over it allows.

- **The bowl** is a place to wake, no stop of the fire road. Nothing hostile reaches the room.
- **The chamber** behind the window is dark, but not black: the keepers' lamps over the window show pack, bed and cold fire. Marker `bar-room.chamber` is one box round it all; what fills it: `chamberFill` (B6b).
- **The levers** (`bar-room.left-lever`, `-right-lever`): "The last choice" below. The way to the crown leaves by the south wall (z −51, x 317 and 318).

**Players and measuring:** `QuietHallWalker.toBarRoom('day' | 'night')`, `playHallPair(seed, rows, 'day')`; the bot takes the light away by itself (`StoryBot.darken`: only levers within 24 blocks of the place, and it sets no torch on the way it wants dark). `duskDoorRig` (`src/testing/duskDoorSite.ts`) plays the door alone in the built Hall; `src/net/duskDoorNet.test.ts` in a room.
`scripts/hallRun.ts --real hall` prints the stretch in the column "door". Lab scenarios `story-3-dusk` (at the last cup, by day), `story-3-bar`.

**A game for somebody who sees only the screen:** `scripts/playerEyes.mjs serve … lab=story-3-hall lang=de until=bar.seen`. Take a start with food at the fire and the bowl used: from the plain scenario a first death wakes at Lowfire without food, and the calls go into walking.

## The right lever, the open valley (B6a)

**The last choice** (`half2/choice.ts`): `CHOICE_LEVERS`, their triggers and the stone that takes the other lever's place (`CHOICE_APPEARING`), the same for both sides; `leverOf(side)`.

- `end.open` or `end.sealed`, and with either `end.chosen` (the task's flag, and the stair's). Each trigger asks for `not` the other's flag.
- Each pull settles by itself. Of two in one tick the host's order decides, and the second finds stone.
- A lever that is pushed back changes nothing: the flags stay.

**The crown's stair** (`half2/crown.ts`): `crown-way` (from the Bar Room's wall three steps up to the shaft), `crown-foot` (y 49 to 60; its floor is the rock itself, because `hall-1` reaches to y 48 under it), `crown-stair` (y 61 to 99), `tor-crown` (the level ground before the door, feet at 94). Two lanes wide round a core of two by two, twelve steps a round, so there are eleven blocks over one's head.

- **Two stones,** one at each end (`bar-room.crown-door`, `crown-stair.door`), go with `end.chosen`: the crown can be climbed from outside, and nobody may come down that way before.
- Worlds of the first half: who is saved where the stair's head or the level ground stands now wakes at `tor-top.firm` (`opening.ts`, area `came-crown`).
- The stair is not in `bar-area`, so the map does not give it away.

**The open valley** (`half2/open.ts`): bars and last door go, the pack is a story chest, the cairn appears in three parts, the slate on the crown is hidden by an entry that is on until `end.open`. **What appears waits for a player** as everywhere: the crown can be reached from outside. The cairn is one cell deep, so that nobody is ever shut in: a guest who left the room there comes back inside the stones and walks out sideways.

- **`HALF2.darkAfterOpen`** (`brow`, `works`, `stones`, `tor`; any of them or none): boxes and counts are `PLACES`. Lowfire's own night is not in the list and stays.
- **Counts:** 3, 4, 6, 4. Near the Works' gate Undercroft (6) and window (3) are awake too, which makes 16 with the Brow: one more anywhere there is too many. `stones` and `tor` sleep while somebody is in the Hall, whose rows need the whole cap.
- The end's word (`END_EVENTS`) stands before every other newest word, also before what was left undone.

**Players and measuring:** `playOpen(seed)`, `playOpenPair(seed)` (`src/testing/openRun.ts`); `barRoomOf(story)` (`src/testing/endingSite.ts`) is a room before the levers. The storybook's sentences with what shows each: `half2/open.test.ts`. The step of the ending: `half2/open.perf.test.ts`. Scenarios `story-3-levers-end`, `story-3-open`; the pictures: `scripts/trialViews.mjs`.

## The left lever, the sealed valley (B6b)

All of it is data in `half2/sealed.ts` under `end.sealed`; `half2/full.ts` lays it over the first half, whose own files stay as pinned.

- **The chamber** (`chamberFill`, `half2/barRoom.ts`): five boxes of stone, on its own side of the bars. No block may appear in place of a chest, so Merrin's pack stays, enclosed. Three lamps over the window go out (`WINDOW_LAMPS`): without that the stone behind the glass is brown, not black.
- **The lamps** (`DEAD_LAMPS`): three posts of the Tor road, two at Lowfire, four in the gate's floor, the bunkhouse's; the yard's nine keep their own entries (`withYardLit`). `sealed.test.ts` looks for every dead lamp in the templates and turns red when one is missing here. **Not lit:** a lamp under an open cup (it takes the player's torch, and the check refuses an entry there), and the lamps of the ore hall.
- **No Murkling** (`noneWhenSealed`): every dark area of the full story gets `not end.sealed`, whatever file it is from, so a new one needs nothing. The exception is `hall-door`: a room must always know its light, so it has no condition. There two rows of three floor lamps burn instead (`stretchLamps`, `half2/hall.ts`); one lamp each cannot light the stretch to `SAFE_LIGHT`. Before the choice that floor is plain.
- **The fire road** (`ROAD_ENDS`): `fireRoad.ended`; a bowl still binds, heals with heartwood and gives sleep. Whoever never filled the stores never had a road: `road-opens` stays silent after the lever. Sleep at home asks for no ring of light any more, because `home-night` is gone.
- **Stage** `the sealed valley` in `src/testing/storyStages.ts`.

**Players and measuring:** `playSealed(seed)`, `playSealedPair(seed)` (`src/testing/sealedRun.ts`) go home from post to post, every second one by night. `src/testing/wholeRun.ts` plays `story-3` from the first log: the careful test player to the fire room, then a walker with everything that player had to either ending. `afterLever(side)` (`src/testing/valleySite.ts`) is the Bar Room after a lever. A time measured at the levers needs the chunks round them lit (`lightRound` in `half2/open.perf.test.ts`): beside an unlit chunk each edit works out whole chunks again. Scenario `story-3-sealed`; pictures: `scripts/trialViews.mjs`.

## The players reach an ending (B7)

**`npx vite-node scripts/storyRun.ts -- --from morning`** plays each kind of player from the cold bowl to an ending: 40 runs a kind and 20 pairs, under 15 minutes with four processes, the same tables each time. **Run it after any change** of `HALF2`, of the ways, the packs or the points of the second half.
Its tables (`src/bot/endReport.ts`): endings by lever, deaths by place, what each row of the Hall costs, heartwood (won, burned, forged, kept), sleep, journeys, food, minutes by play section and between the two places to stop, the longest stretch without anything new.

- **Code:** `src/bot/endPlayer.ts` (`EndPlayer extends TorPlayer`: goals `hall`, `dusk-door`, `decide`, `after`; habits `HALL_HABITS`, all of them assumptions). Even runs pull the right lever, odd ones the left. After the right one it goes up to the crown, after the left one home on foot.
- **A hint opened counts as something new:** the longest stretch of the player who reads no signs never passes ten minutes, although a goal may take two hints.
- **The row** is drawn by the health one has: with full health the middle row and the aisle are even, with less the aisle comes more often; after a death in a row it takes the other one.
- **Under the Tor it strikes on the run,** as the walkers of `scripts/hallRun.ts` do, and loses about as much as they (12 to 14 a half). Without that it lost nearly twice as much. In the Delve it only runs, as in B4b.
- **`knowsFire`** (`src/bot/story.ts`): the bowl of the Bar Room is the nearest fire of the rest room and out of reach until the Dusk Door was passed. A new fire behind a door needs a line there, else a hurt player walks to nothing.
- **`darken`** (`src/bot/story.ts`): a torch may hide what the eye's lever does, so the bot pulls it once more when the flame is out and it is still too light.
- **The pair:** the guest uses the bowl of the fire room before the Hall, else it wakes a long way off. An ending counts when both screens have the same one (`hasEnded`).
- **`bot.block` reads the chunk itself** (`blockAt`, `src/bot/Bot.ts`): the walk searches ask it millions of times a run.

## Pictures and fresh players (B8)

What players who knew nothing stumbled over, and what holds the mends: `docs/story-3-b8-report.md`, "The findings"; `half2/relay2.test.ts`. **Before a text or a lamp there changes,** read which finding it answers.

- **Notices that show a place** (`once`, data in `half2/hall.ts` and `half2/crown.ts`): the bowl under the gate, the lever of the rest room (until it is pulled), the short way when it opens, the crown after either lever. A pair without the short way died seven times each. Each names its place, because in a room of two both read it, wherever they stand.
- **Plates** (`hall-rest.plate-<half>-<row>`, `fire-room.stair-plate`) stand on the side of the rest room's middle: the longest detour of `HALF2.hall` ends in a corner.
- **Slates change their own words** when what they say is over: the court's (`campBeaten` or the gate open), the one at the right lever (`END_EVENTS`, before its own text). A test that wants the words before the choice takes the last of `texts`.
- **The crown's stair:** a lamp straight ahead at every turn, besides those of the core: in the outer wall while rock lies behind it, in the step from `PEAK` on, or it would shine out of the mountain and tell of the shut stair.
- **The bot that reads no signs** knows words of the tasks (`SKIM_FACTS`, `src/bot/skimmer.ts`): a changed task text may turn `skimmer.test.ts` red.

## The swap (B10)

**`story-3` is the whole story, version 2.** A world of version 1 is one of the first half: it gets `resettle` and `news` once and keeps everything else. `story-3-full` is the same data without the two, still version 1: a world saved under that id had the
second half from its first step.

**The files:** `story3.ts` (`STORY_3`, `STORY_3_FULL`), `half1.ts` (`FIRST_HALF`, in no list; `NIGHT_NOW`). Tests that ask what the first half was (its closed ground, its ending, the build before) use `FIRST_HALF`; all others the whole story.

**The saved worlds** (`src/testing/savedWorlds.ts`, `OLD`): the four of A5 and ten more, saved by the last build before the swap. `at-1` to `at-7`: before the last task of each chapter. `beside`: a house, a chest and pillars right at the kept ground, a
block on the court stone's cell. `slope`: a house on the Tor's side. `two`: two with the key, the guest on the court's stones. The guests of `room` and `two` had empty bags: `guestsWithBags` fills them in the tests.

| What is asked                                                                                                                                                                                                                    | Where                                         |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Every world keeps everything, alone and as a room; chapter 8's page once                                                                                                                                                         | `half2/savedWorlds.test.ts`, `goesOn.test.ts` |
| **Every block of the valley compared:** it changes only in ground the first half kept closed, but for two cells (the court's stone). Nobody loses the ground without being moved, but at two cells, where one comes down a block | `half2/swap.test.ts`                          |
| There and back through the build before                                                                                                                                                                                          | `goesOnBack.test.ts`                          |
| On from the saved end of the first half to both endings                                                                                                                                                                          | `half2/whole.slow.test.ts`                    |

**The next version** (a finding, a new place): (1) save worlds with the build before it, some in the second half too; `scripts/oldWorlds.ts` refuses now, since its worlds are the first half's. (2) A new constant for the version; `SECOND_HALF` stays 2 in `openingResettle` and
`openingNews`, new entries of both are added with the new number. (3) `half1.ts` and what it is drawn from stay as they are (pin `the first half`): a shared file that has to change gets a parameter or a copy. `full.test.ts` and `swap.test.ts` name every changed cell. (4) New values in the pin, once, with a word for each field. `story-3-full` gets what its worlds need under its own version, or stays as it is.
