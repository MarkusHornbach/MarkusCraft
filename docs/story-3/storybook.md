# Story 3 storybook: The Second Hand

The complete written design of Story 3, before anything is built. Bound by `docs/design/guide.md`;
what exists is in `docs/design/catalogue.md`; the concept and why it was chosen:
`docs/story-3/concepts.md`. This file holds no coordinates, no story data and no templates.

- **State:** approved after review 2, revised after the owner's trial (`docs/story-3/revision-3.md`), then reviewed again and
  corrected (`docs/story-3/review-3.md`: findings, the owner's decisions, every correction). Play sections 4 and 5 are built
  (`docs/trial-1-plan.md`) and stay as they are, texts included; both halves are built (`docs/story-3-half-1-plan.md`,
  `docs/story-3-half-2b-plan.md`; what the second plan's sections 3 and 4 decided stands in this file) and on the menu as one story since B10.
- **Numbering:** "play section" means a section of play in chapter 3 of this file. Play sections 6 to 14 have new
  numbers; the table of old and new stands in `docs/story-3/revision-3.md`.
- **Spoilers:** all of it. There is no spoiler rule for Story 3 (guide, decision 9).
- **For the review:** the puzzle solver gets only the parts headed "Player view" of section 4 and
  the texts of section 3; the parts headed "Solution", sections 5 and 7 and the notes marked _Design
  note_ are cut out first. Section 3 names puzzles only by their titles.
- **Numbers** that rest on rules not yet built are marked _assumed_.
- **Names.** Every place, person and creature name here is invented for this game. Tufthop,
  Bramblebuck, Snarlstump and Cragkeeper are the game's own. The keeper Merrin was called Maren in the
  concept and in review 1; Story 1 has a keeper of that name.
- **Expected length**, as information only: four to six hours for a first play; the first half
  (section 15) two hours for a player who goes straight on, about three for one who explores and builds.

## 1. Overview

### The tale in short

1. The player wakes with empty hands beside a cold fire bowl on a shore. A slate stands there, and
   somebody the player never sees writes on it: the **Writer**. It pulled the player out of the
   water.
2. The Writer is far away and under stone. It cannot see; it feels the old works of the valley:
   plates, doors, lamps. It helps the player to live and to grow, and it asks for one thing: "There
   is a door under Karn Tor. I cannot open it from my side."
3. The player makes a ruin at the shore into a home. In the Old Works they find words cut into stone by an older, tired hand, signed **M.**:
   the keeper **Merrin**. Five of her six keepers went down into the dark one night and never came
   back. She says the Writer was shut in on purpose, and that it writes well.
4. The inner door of the Works opens only for a keeper: somebody with a roof and a keeper's lamp. The player becomes
   one. Merrin hid the key to the Tor "for eyes only", where the Writer cannot feel. The player finds
   it, keeps the home bright for a night, forges iron, crosses the dark Quiet Hall below the Tor, where things live that cannot bear
   light, and passes a door that opens only to somebody who stands in the dark.
5. Behind it are two levers and two voices. One lever lifts the bars: the Writer goes free and
   carries Merrin, who barred the door from inside and no longer answers, up into the sun. The other
   drops the roof and shuts both in for good. No task says which. The valley after the choice is a
   different one.

**Why the player cares.** Somebody speaks to **this** player about what they just did, and saved
their life before the first word. The player owes the Writer something, likes it, and step by step
gets reasons to doubt it. Every place is also a piece of evidence for the last choice.

**What is true** (_Design note_, never said in one place). The Writer is the dark under the Tor, which
learned to count and to write on the keepers' slates. It never lies; it leaves things out. It is not
cruel: what lies in the dark comes to it, and it keeps it, as it kept the five keepers. Merrin was the
last keeper. She hid the key so that she could not change her mind, went in, let the gate fall shut
and barred the last door from inside. She died there, in doubt. Before that night three of the nine keepers had left over the
water in a boat called Lark, to fetch help. The player came in the Lark. Nothing says who sent them; the name on
the boat and one stone in the Old Cut let the player guess it. Both tell the truth as they see it.
Whether freeing the Writer is right is left to the player. Neither ending is a failure.

### The world in words

One generated world, hilly, trees normal, with caves and shaft chests, natural camps on. All story
places lie within about 360 blocks of the start; Karn Tor is the farthest.

**Compass words are the author's only.** The site search may turn or mirror the whole layout. No text
the player reads names a compass direction; places are named by what is seen ("where my lamps burn").

| Place                | Where                              | Needs from the land                                | Kind of need |
| -------------------- | ---------------------------------- | -------------------------------------------------- | ------------ |
| **Lowfire** (start)  | 0                                  | flat grass at a shore; sand and clay within 40     | fixed        |
| **The Brow**         | 60 north of Lowfire                | a rise at least 8 above Lowfire with an open top   | fixed        |
| **The Stone Seat**   | 75 east of the Brow                | none: a tower on its own stone foot                | free         |
| **The Old Oak**      | 75 west of the Brow                | none: the building brings the oak and a paved yard | free         |
| **The Old Works**    | gate 80 north of the Brow          | ground 60 wide with at most 4 of height difference | fixed        |
| **The Old Cut**      | about 50 behind the Works          | none: the building brings the pit and its crane    | free         |
| **The Eight Stones** | 60 behind the Works' back door     | none: a paved path leads to it and keeps the view  | free         |
| **The Delve**        | 60 beside the Works                | none: a wheel tower over a shaft, 12 high          | free         |
| **The Thorn Heart**  | 150 to 250 from Lowfire, in a wood | none: the grove brings its trees                   | free         |
| **Karn Tor**         | gate 120 to 160 behind the Works   | a rise at least 20 above the Works, top above y 85 | fixed        |

- **Four fixed needs** (a shore, a rise near it, flat ground, a peak beyond): the catalogue calls two
  or three per place findable; no place here has more than one, and only two are linked by a view
  (Brow to gate). Everything else is brought by buildings: the cleft, the oak, the path that keeps the
  eye's view free, the lamp posts of the road.
- **The world is found:** seed 1346 has all of it (`docs/trial-1-plan.md`, section 2).
- Natural enemy camps near the story's places are taken out by the story (a designer's tool, section
  10); a world without any would hardly be found. No ground higher than the Works' wall within 8
  blocks of it.
- **The Brow's view:** the two gate lamps hang at least 12 high, above the trees.
- **The broken road:** between the last two lamp posts a cleft crosses the Tor road, on open land. The
  building brings it.

**What is seen from where.** Sight ends at about 80 blocks, 100 for big or glowing things. Nothing
below promises more than the next link.

- From Lowfire: the shore, a broken boat in the sand, the Brow.
- From the Brow (each 75 to 80 away): two lamps glowing on a great gate; one huge oak above the wood,
  with a single lamp burning under it; a thin tower of stone.
- From the Stone Seat: the Brow and the shore.
- From the bunkhouse's small door: a high crane over a pit (the Old Cut), 50 away.
- From the Works' back door: a paved path and, at its end, a ring of standing stones; the first dead
  lamp post of a road; a wheel tower.
- Along the Tor road: from each lamp post the next one (50 apart), and from the last one the gate.
- From the Tor's top: the last posts of the road. The Hall folds back at its rest room, so the crown
  stands within 50 of the gate. After one ending they burn, and the player walks
  home along them.

**What blocks the way.** Nothing blocks the land: the player can walk, dig and build everywhere
outside the closed places. Closed (protected) are only riddles, gates and fighting grounds, all small. The Old Cut and the player's home are open
land: everything there can be dug and built. What stands above ground is closed
with its floor and up to the sky; what lies under the Tor only with a shell of 5 blocks and its light
shafts, so the slope above stays open land:

- the fire bowl and two lamp posts at Lowfire (their own cells only);
- the Old Oak's paved yard;
- the Old Works inside their wall, with the cleft and the Undercroft;
- the Eight Stones with their cellar;
- the Delve's Long Gallery (not its shaft, not its ore hall), and the fire bowl at the wheel tower (its own cells only);
- the lamp posts of the Tor road (their own cells only);
- Karn Tor's inside: the Gate Court, the gate, the stair, the fire room, the Quiet Hall, the Bar Room,
  the chamber, and the small crown on the top where the way out ends.

Every light shaft into a closed place is glazed: light passes, a player does not. Every pit in a
closed place has a fixed way out (the cleft has a keepers' stair up to the yard). What holds the
player back elsewhere is danger and knowledge.

### The rhythm: guided, then open

The owner's rule after the trial: **after a guided part comes a longer open stretch**, and the player always has a goal
to work towards. _Guided_ = closed places with riddles, cups or a fight that must be met. _Open_ = free land, any
order, any pace; the goal is known, the way is the player's.

| Play section       | Kind             | The goal the player carries through it                   | About (min)  |
| ------------------ | ---------------- | -------------------------------------------------------- | ------------ |
| 1 A cold fire      | short start      | a fire before dark                                       | 10           |
| 2 The Brow         | **open**         | stone, a place for things, a look round                  | 25           |
| 3 The Old Oak      | open, for choice | the box under the tree                                   | 10 to 15     |
| 4 The Count Yard   | guided           | the yard door                                            | 15           |
| 5 The Undercroft   | guided           | the far side                                             | 15           |
| 6 A keeper's house | **open, long**   | a lamp from the pit, a roof at the shore: the inner door | 30 to 60     |
| 7 The Lever House  | guided, short    | the vault                                                | 15           |
| 8 Eyes only        | half open        | the key                                                  | 15           |
| 9 Small feet       | **open**         | a home that holds at night. **The first half ends here** | 10 to 25     |
| 10 The Delve       | guided           | iron, the sword                                          | 30           |
| 11 Before the Tor  | **open, long**   | full stores, the fire road, the bridge, the Thorn Heart  | 30 to 50     |
| 12 The Gate Court  | guided           | the gate; then **a short open breath**                   | 15 + 5 to 15 |
| 13 The Quiet Hall  | guided           | the Dusk Door                                            | 25           |
| 14 Two levers      | the end          | to decide; then the valley is open again                 | 10           |

**Why the end stays in one piece.** From the rest room on, the way back is black, and behind the last cup lies only the
decision. A long open stretch between Hall and levers would let the air out of both. So the breath lies **before** the
Hall: the gate is open, the fire room's bowl joins the fire road, and the player can be at home in a moment, sleep,
cook, and return when they like. It is as long as the player wants, and it needs no new content.

### The arc of tension

Calm waking and a first uneasy night; an open morning with a first own corner; (the oak, for who wants it: lost, then
won); the Old Works with a fight and the first riddle; a short dark that bites; a house with five empty beds; **a long
calm stretch under the open sky: a pit, a roof, a lamp, and one danger for who looks for it**; the turn of the tale in a vault; a search with the eyes; the
first night that comes for the home, and a quiet morning after it. Then iron behind a longer dark; a long stretch of the
player's own plans; a fight that cannot be walked round; one more evening at home; the Quiet Hall as the peak; then no
fight at all, only two levers.

### The player's growth

- **Body:** 20 points of health at level 1, 32 at level 7 (_assumed_, catalogue section 16).
- **Arms:** stick and pick (helpless), antler spear or stone sword (fair against tier 1), iron
  sword (one cut kills what lives in the dark; forged inside the Delve and felt on the way out).
- **Light:** none; torches; at the end the player lays islands of light through a hall, and
  at last one flame at a time.
- **Fire:** old fire bowls; from level 4 their own campfire. By day a fire heals only when fed heartwood; a night's sleep at
  it gives half back.
- **Home:** four stages before the end and one after it (section 6). Each gives something no other place gives.
- **Knowledge:** two voices. The player learns to read both and to check each against the world.

### One rule of light

**Safe light is 8 or more**, from placed light or the sun (_assumed_; the catalogue's "below 4" is
replaced by this one number). A torch (14) makes safe light for 6 steps around it. Daylight through a
shaft does the same around its foot. A torch in the hand never counts. Murklings exist only in the
places the story names, only in cells below 8, and never enter a cell of 8 or more.

Placing a torch from the light into the dark is free of risk. So the dark has teeth only where
torches cannot be put anywhere: in closed places, where fire stands **only in the old lamp cups**. The
distances between cups make the dark runs; they are drawn from this rule (reach 5, safe 6): cups 20
apart leave 9 steps of dark, cups 17 apart leave 6, cups 15 apart leave 4.

### Fire, food and the rule of death (set here, as the owner asked)

- **Health outside** returns very slowly (_assumed_: 1 point in 2 minutes).
- **Food** is the supply for every day: raw meat 2, cooked meat 6, salve moss 12. **A player carries at
  most 6 pieces of food**, of any kind together. What is more stays in the
  chest; a seventh piece from a hunt is lost, with a notice (as built).
- **A fire heals at once only when it is fed heartwood:** one piece, held in the hand and used on any fire, heals to
  full in about 15 s if no enemy is near. Heartwood comes only from Snarlstumps (1 from tier 1, 2 from tier
  2; the three of the Gate Court drop 2 in all). So a full heal by day is a fight won earlier, and each piece is a
  choice: burn it now, or keep it (the iron sword needs two).
- **Sleep heals too** (owner, after the trial). Who sleeps through the night at **any** fire gets half of their full
  health back (12 of 24). Who sleeps **at home** wakes with **full** health: at Lowfire's bowl, or at a campfire of their own on the home
  ground (also inside the house), while the old house has a **roof**, and a furnace and a chest stand there. Sleep needs a night, so it comes once in 18 minutes at most; it is refused
  while an enemy is near. By day a fire without heartwood only becomes the place to wake.
- **Death.** The player wakes at the fire they last used, or at Lowfire, **without any food and with
  half of their full health, or with the health they had 60 s before they died if that was lower**, but
  never with less than 6 points: raw meat, cooked meat and salve moss in the inventory are gone.
  Everything else stays, also heartwood. Enemies that were not beaten for good are back and healed;
  opened doors, placed torches and solved puzzles stay
  (only the Hall's second half keeps no more than one flame).
- **What it costs, whoever dies.** At least half the health, which by day no fire gives back for nothing. Who
  was badly hurt before wakes badly hurt: a fall from a rock heals nobody. A player with
  empty pockets pays a hunting trip of some minutes before the next try; a player with heartwood
  pays a piece of it; a player with food at home in a chest pays the way. Preparation is rewarded, not
  punished, and dying is never the cheapest cure: who is hurt at night can simply sleep, and keeps the food.
- **Why it fits the story.** The Writer pulls the player back: "I pulled you back. It cost what you
  carried to eat. I cannot make something from nothing." Each death is one more thing owed.
- Notice at the first loss of food: "The Writer pulled you back. Carried food is lost; in a chest it is safe." Later:
  "The Writer pulled you back. Your food is gone." With no food carried: "The Writer
  pulled you back." After either end: "You wake at your fire."
- Notice at the first use of a fire with heartwood carried: "Heartwood burns hot: one piece heals you
  here."
- **More about heartwood**, since the trial left it to one stone that calls it "stump heart": a notice at the first
  piece won, "Heartwood! Hold it and use it on a fire. One piece heals you fully."; and at a fire the hint at the
  crosshair says "Burn heartwood" instead of "Rest" while a piece is in the hand. Who has had the first of these does not get the older
  notice at the fire as well.
- Notice at the first sleep away from home: "Sleep gives half your health back. A finished home gives all." In
  the finished home, each time: "You slept at home. You wake up whole."
- **Where one wakes** is said before the first death: at the first use of each new kind of fire (bowl, campfire) the notice
  "You will wake here if you die." And at the Waygate's bowl, when a player comes near it for the first time and has not used it: "An old fire bowl. Use it,
  and you wake here." Without it a defeat in the yard costs the whole way from the shore.
- A camp is beaten for good only when all of it lies dead at once. After a death all are back.
- A campfire can be picked up and carried. By day that gains nothing, because the fuel is what heals; at night it is half a heal, once.
- No fire can be set in a closed place. The campfire recipe opens at level 4.

**The trial's answer:** the price is right (owner: four to five deaths, "the difficulty is right"). Fights, bites and
the rule of death stay as built. What was missing was the lesson, not mercy.

### After a death: one lesson

After the notice at waking a second one names what killed the player and what to do. It says a rule of the world, never
a riddle's answer. For each cause the list is walked down, one line per death. **Each line is said at most twice**, then the
game is silent about it: who still dies there has chosen to.

| What killed the player                        | The notice                                                          |
| --------------------------------------------- | ------------------------------------------------------------------- |
| a Murkling                                    | "They cannot bite in the light. Go from light to light."            |
| a Murkling in the Undercroft, at night        | "By night the old shaft gives no light. Sleep first, cross by day." |
| a Snarlstump, no weapon carried               | "A tool is no weapon. Make a sword or a spear at the workbench."    |
| a Snarlstump, a weapon carried but not held   | "You carry a weapon. Take it into your hand before you fight."      |
| a Snarlstump, weapon in hand                  | 1: "When they rear up, step back. Then strike."                     |
|                                               | 2: "Take cooked meat into a fight. Eat before it is too late."      |
| a Snarlstump on closed ground, one had fallen | "If you leave, they all stand again. Beat them in one go."          |
| a fall                                        | "That was too deep. Four blocks down are safe, more will hurt."     |
| water                                         | "You ran out of air. Come up sooner."                               |

- **Never more than two notices after a death:** waking, then the lesson. That food in a chest is safe is part of the first waking notice.
- Notices follow each other and never cover each other.

### Nothing needed to survive stands on one sign alone

Each such fact has at least two sources, and at least one of them is no sign: a notice, the book, or the world itself.

| Fact                                     | Told by a sign                      | Told without a sign                                              |
| ---------------------------------------- | ----------------------------------- | ---------------------------------------------------------------- |
| A tool is no weapon                      | stone at the oak, stone at the gate | the lesson after a defeat                                        |
| Heartwood heals at a fire, from the hand | stone at the Waygate's bowl         | notice at the first piece; "Burn heartwood" at the crosshair     |
| Food in a chest is safe                  | slate at Lowfire                    | the book's task for the chest; the first waking notice           |
| Where one wakes after a death            | none                                | notice at the first use of a fire; felt at the first death       |
| Only the old house at the shore is home  | slate at Lowfire, inner door        | the book's tasks for the chest and for the house                 |
| Sleep heals, at home fully               | newest word when the roof is closed | notice at the first sleep; the book's task for the house         |
| Murklings cannot bite in the light       | stone at the stair; window slate    | seen through the window; the lesson; the book's hints            |
| The Undercroft needs the day             | stone at the stair                  | notice at dusk; the lesson; the book's third hint                |
| Fire stands only in the cups             | stones at stair, gallery, fire room | the game refuses any other cell; the book's hints                |
| A closed fight is won in one go          | stone at the court                  | they stand again before the player's eyes; the lesson; the hints |
| Home is not safe at night any more       | newest word                         | notice at the first dusk; refused sleep says how; the book       |
| Iron kills a Murkling at one cut         | Merrin's cellar stone               | the introduction of chapter 8; felt with stone in the Undercroft |

## 2. Regions and places

### The Shore: Lowfire

- **Look.** A keepers' house of stone at a sandy shore: walls three high, a doorway, two window holes, a floor of 5 by 6,
  and of its roof only a third. A fire bowl before it, a slate beside the bowl, two dead lamp posts. A small broken boat
  lies in the sand: the player's.
- **Play.** The calm place: wood from lone trees, Tufthops on the meadow, sand and clay at the water,
  stone under the grass. **The player's home, which grows through the whole story** (section 6): the _home ground_ is
  everything within 12 blocks of the bowl.
- **Danger.** None by day. At night two Snarlstumps walk at the edge of the wood, 60 blocks away. **From the first dusk
  after the key was found,** Murklings come at night to every dark spot within 30 blocks of the
  bowl (play section 9).
- **Secret.** The boat's locker under the sand (a chest: 6 planks, 2 cooked meat, 2 coal, 1 wooden
  axe) and its name board: "LARK". What the name means, a stone in the Old Cut tells.
- **Why return.** The chest keeps food safe from death, sleep under the roof heals fully, and each stage gives
  something new. The slate changes. In one ending the home must be lit; in the other its lamp posts burn.

### The Brow and the Stone Seat

- **Look.** A bare hill with one slate on top; farther off a thin stone tower with a cold camp below
  it: a cairn, a ring of stones for a fire, cut stones.
- **Play.** The two lookouts. The Stone Seat holds the first sketch: the map begins here.
- **Danger.** None. **Secret.** Merrin's first camp: the first place where the second hand speaks of
  itself.

### Thorn Wood

- **Look.** Dense wood. At its edge one huge hollow oak in a small paved yard, a lamp of old glowing
  stone before it, a door of roots in its trunk. Deeper in, a clearing with Bramblebucks, and far in,
  the Thorn Heart: six giant trees round a clearing.
- **Play.** Hunting (antlers for the spear, the best meat) and fights. Heartwood: fuel and sword grip.
- **Danger.** Three tier 1 Snarlstumps keep the oak's yard. Three of tier 2 hold the Thorn Heart, from the first half on (owner, review 3).
- **Secret.** The Thorn Heart's chest: 2 salve moss and 4 heartwood.
- **Why return.** Meat before every long trip. The night walkers, for who wants heartwood: a fight
  for a heal.

### The Old Works

- **Look.** A walled keepers' yard of stone bricks, cut in two by a deep cleft. Front: the Waygate
  with two glowing lamps and nine lamps in its floor, the Count Yard with nine stone plates, a fire
  bowl, the gatekeeper's shed with a bench. A roofed Lamp Walk leads onto the cleft and ends in the
  air; a stair goes down from it. Below: the Undercroft, black. Across the cleft: the keepers'
  bunkhouse, five small works, each with a fire mouth, and the Lever House. Slates everywhere; cut
  stones in corners where no slate stands.
- **Play.** Riddles: plates, lamps, levers, doors. One fight in the yard, one short dark below. Inside
  the wall nothing can be broken or built, except where a plate or a lamp cup takes something.
- **Danger.** Two tier 1 Snarlstumps in the Count Yard. Murklings in the Undercroft.
- **Secret.** The cut stones. In the bunkhouse: six beds, five of them left in a hurry; a small door to the outside and an inner door
  to the far yard, both shut at first.
- **Why return.** The fire bowl at the Waygate; the bench; the back door to everything behind.

### The Old Cut

- **Look.** An open pit in the grass behind the Works, 20 wide and 14 deep, with ledges and black seams of coal in its walls. A
  wooden crane stands over it, 12 high: the landmark. On the side of the Works steps of planks lead up from terrace to terrace. At the bottom one wall has come down, and
  between the fallen stones something glows.
- **Play.** The story's free mine: nothing in it is closed. The player goes down by the steps or a way of their own, and digs through the fallen wall from any side, also from above.
  The steps came with H13: without them two of three players sat at the bottom for ten to twenty calls and dug up blind through
  the rock. **Danger.** The depth: a fall from the rim costs 10. No enemy. **Secret.** Merrin's stone about the three who left.
- **Why return.** Coal for torches, meat and glass, close to the Works.
- **In this world** (H9) its middle is [249, 52, 94], 63 ahead of the small door, whose crane is seen from the threshold. The place named here before,
  round [237 to 241, 8 to 24], lies on the other side of the Works: no line leads there from that door. The far yard may still grow backwards.

### The Eight Stones

- **Look.** Eight standing stones, all alike, at the end of a paved path. Nothing else.
- **Play.** A place to look closely. **Danger.** None. **Secret.** What Merrin hid.

### The Delve

- **Look.** A wheel tower over a wide shaft with a stair, a fire bowl beside it. At the bottom a short tunnel with a fallen
  floor, then the keepers' Long Gallery (closed, with three lamp cups), then a hall with iron in its
  walls. Shaft, tunnel and hall are open land: the player may dig and build there.
- **Play.** Iron, behind the first long dark. A place to forge: the sword can be made in the ore hall.
- **Danger.** Murklings in the gallery and in the ore hall, in every cell without safe light; none in the shaft and the tunnel, whose
  obstacle is the fallen floor. **Secret.** Merrin's second camp in the hall.
- **Why return.** More iron. The gallery's cups stay lit.

### Karn Tor

- **Look.** A bare grey peak. A road of dead lamp posts, broken once by a cleft, climbs to a walled
  court at its foot: the Gate Court, with the stumps of old inner walls, and in its back wall the Tor Gate. Behind it: a stair down, a room with a fire bowl, the
  Quiet Hall (wide, pillared, black, folded back at a lit rest room in its middle), the Dusk Door, and behind it, up a passage with a bend and
  a short stair, the Bar Room with a window and two levers.
- **Play.** A fight that must be met, then the peak of survival: a hall crossed from one island of
  light to the next.
- **Danger.** Three tier 2 Snarlstumps in the Gate Court; Murklings in the Hall.
- **Secret.** The Tor's top can be climbed from outside at any time: Merrin's third camp with her last
  stone before she went in. It stands inside the crown's own ground; the rest of the top is open land.

## 3. Sections of play

In likely order. The Brow, the oak, the Stone Seat and the Count Yard can be done in any order; so
can the Delve and a first look at the Gate Court. "Slate" is the Writer, "stone" is Merrin. Texts are
drafts in simple English.

### Slates have two pages

Every slate has its own text for its place and a second page, **"The newest word"**, the same on all
slates; using the slate again turns the page (a designer's tool, section 10). So a player who never
walks back to Lowfire misses nothing. Each page stays within a sign's 280 characters. The Writer
knows only what the old works can feel: where the player stood on old stone, what lamp burns, what
door opened, whether it is day, one thing the player carries. It never names a direction or a
distance, and it never sets a mark on the map. A place page stays as long as its riddle is unsolved,
also after the story's end.

### The book: chapters, tasks, points

One chapter is open at a time; a task done early counts when its chapter opens. Nothing optional is
in the book. Recipes that the next task needs open **with the task before it**, whatever the level. The home's
stages are tasks of the book (section 6); they give few points, because each brings its own advantage.

| Ch. | Title            | Task                          | XP  | Done when                                                        | Opens                              |
| --- | ---------------- | ----------------------------- | --- | ---------------------------------------------------------------- | ---------------------------------- |
| 1   | Awake            | Feed the fire bowl            | 30  | the bowl at Lowfire burns                                        |                                    |
| 2   | The valley       | Look over the valley          | 10  | the player stood on the Brow's top                               |                                    |
| 2   |                  | Make a place for your things  | 5   | home stage 1: a workbench and a chest stand on the home ground   | the map shows Tufthops             |
| 2   |                  | Open the yard door            | 50  | the Count Yard's door is open                                    | torches, coal from logs; map: coal |
| 3   | The Old Works    | Cross the cleft               | 40  | the player stood in the bunkhouse                                | glass, bricks, stone bricks        |
| 4   | A keeper's house | Find a keeper's lamp          | 10  | the player carries a burning keepers' lamp, or one burns at home |                                    |
| 4   |                  | Make the ruin a home          | 15  | home stage 2: roof, furnace, chest and lamp                      | the inner door                     |
| 5   | The Lever House  | Open the vault                | 35  | the vault is open                                                |                                    |
| 6   | Eyes only        | Find the key                  | 45  | the player carries the Tor key                                   | iron ingot, iron tools, sword      |
| 7   | Small feet       | Sleep through a night at home | 10  | home stage 3: slept at home until morning, with the key carried  |                                    |
|     |                  | _the first half ends here_    |     |                                                                  |                                    |
| 8   | Iron             | Forge an iron sword           | 40  | an iron sword was made                                           |                                    |
| 9   | Before the Tor   | Fill your stores              | 5   | home stage 4: six pieces of food lie in a chest at home          | the fire road                      |
| 10  | Under Karn Tor   | Open the Tor Gate             | 75  | the gate is open                                                 |                                    |
| 10  |                  | Cross the Quiet Hall          | 50  | the player stood at the last cup                                 |                                    |
| 10  |                  | Pass the Dusk Door            | 40  | the player stood in the Bar Room                                 |                                    |
| 11  | Two levers       | Pull one of the two levers    | 0   | one of the two levers was pulled                                 |                                    |

**In another order.**

- _The Works before the Brow:_ the yard door counts when chapter 2 is open, and it is. The Brow must
  still be climbed before chapter 3 opens; the slate at the Waygate says so in its newest word. Who never
  fed the bowl reads there: "The bowl at your shore is still cold. Feed it first." These two reminders go
  before every other newest word, and so does the one about the chest.
- _Without the oak:_ nothing is missing. Torches open with the yard door; the yard's two stumps give
  the two heartwood of the sword.
- _The Delve, the Gate Court or the Tor's top early:_ all can be walked to at once. The gallery and
  the court can be tried and are hard; the gate stays shut without the key.
- _The key early:_ impossible. The Eight Stones are closed until somebody stood at the vault's hole (notice, H12: "Somebody cut this hole to look through it. Count what you see.") or Merrin's stone in the vault has been
  read (section 4, puzzle 3). So the end is never reached with the Works unsolved.
- _The house first:_ a roof, a furnace and a chest can be ready on the second day, and sleep there heals fully from then
  on. The lamps can be taken from the pit before the Works are seen. Both count when chapter 4 opens; only the door waits
  for all of it. Building early is rewarded, never lost.
- _A night slept at home before the key is found_ heals, but is not stage 3: the small ones come only after it, and chapter 7 cannot be done
  before chapter 6. So the first half never ends in the cellar.
- _The Works without a chest at home:_ the yard door opens and torches with it, but chapter 3 waits. The newest word says
  so: "Your bowl burns, but your things lie nowhere. Make a chest and a bench at the shore."
- _Iron without the Delve:_ from any deep cave, or as ingots from a natural shaft chest. The sword
  task counts either way.

**Introductions.**

| Ch. | Introduction                                                                                                                                           |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | "Sand, a cold fire bowl, a slate with fresh words. Somebody knows you are here."                                                                       |
| 2   | "The Writer cannot come to you. It asks you to come to it, when you are strong enough. Look around first."                                             |
| 3   | "The keepers' yard. The Writer knows every plate and lamp of it. It does not know what else is written here."                                          |
| 4   | "The door behind the five beds opens for keepers only. It asks for a roof and a lamp at the old house by the shore. The land is open: take your time." |
| 5   | "The inner door is open. The last keepers worked behind it, and the vault is there."                                                                   |
| 6   | "The vault holds no key. Somebody moved it and hid it from the Writer. Not from you."                                                                  |
| 7   | "You have what the Writer wants. At home, something else is waking. It comes at night, and it does not like your lamp."                                |
| 8   | "Stone needs two cuts where iron needs one. In the dark there is no time for two."                                                                     |
| 9   | "You carry iron. The way to Karn Tor is long, and nobody waits for you there with food. Go when you are ready, not before."                            |
| 10  | "You carry the key. Below the gate is a hall where no lamp has burned for years. The gate has waited for years. It can wait until you have slept."     |
| 11  | "Two voices have told you what to do. Now nobody says anything."                                                                                       |

- **Blurb:** "Somebody writes to you. You have never seen them."
- **Ending of the book** (both choices): "You stood at the last door and chose. Nobody could do it for you.
  The valley is now what you made of it. Walk it, and read what is written."

### Section 1: A cold fire

- **Wants, and what for.** The sun is low (the story starts in late afternoon). The player wants to
  know who writes, and wants a fire before dark, because the slate says so.
- **In the way.** Empty hands; no wood at the bowl; the nearest trees are a few lone ones along the
  shore, the many are in the wood.
- **Does.** Breaks logs by hand, puts a log into the bowl (the fire appears above it), finds the boat, perhaps
  its locker. Rests at the fire: morning. **Instead:** walks off into the dusk. At the wood's edge two
  Snarlstumps stand at night; a player with empty hands meets them, runs or dies, and wakes at the
  bowl with half health at most: the rule of death, learned where it costs least.
- **Costs and gives.** A few minutes. Gives a place to wake, the first answer, and the Writer's wish,
  which is the story's goal.
- **State.** Level 1, 20 health, no weapon, no food (2 cooked meat with the locker), no light.
- **Map.** Nothing but the player's own place. **Pace.** Calm with a shiver; an open morning follows.

Slate at the bowl, first:

> You are awake. Good. I pulled you out of the water. Do not thank me yet. Night is near. The bowl
> in the ground beside you burns if you feed it wood. Do not go under the trees tonight.

When the fire burns:

> Warm? I feel the bowl. I do not feel you. I cannot see at all. I feel old stones, plates, doors and
> lamps, and I count. Sleep. I will write in the morning.

In the morning (it becomes the newest word):

> I am far from you and under stone. There is a door under Karn Tor that I cannot open from my side.
> Will you walk to it one day? Not now. You would die. First find stone: it is under the grass. Then
> climb the hill behind you and look.

When the player has stood at the boat's locker: "Your boat broke on old stones under the shore. I felt
it. I lifted one stone, and it lifted you. I am sorry for the boat."

Task **Feed the fire bowl**: "The bowl in the ground before the slate is cold. It burns if it gets wood. Lone trees stand along
the shore." Hints: "Any tree gives logs. Your hands are enough." / "Hold a log and use it on the bowl." / "The bowl is the square
of stone in the ground, with earth in its middle. The dark lamps on posts are not it."

### Section 2: The Brow

- **Wants, and what for.** To see where they are, as the slate said; to find stone for tools; to have a place
  where things are safe.
- **In the way.** Nothing but a short climb. This section is the open morning.
- **Does.** Makes planks, a bench, a wooden pickaxe (level 2 comes with it), a chest: **home stage 1**. Digs stone. From the top
  sees three things: two lamps on a gate, a lamp under a huge oak, a thin tower. Chooses.
  **Instead:** hunts Tufthops, follows the shore, finds a cave or coal in a rock face.
- **Costs and gives.** Gives a chest in which food is safe from death, before the first death that costs any; and the
  valley as a choice of three. Level 2: 22 health; stone tools, stone sword, furnace, cooked meat.
- **State.** Level 1 to 2, 22 health, tools, raw meat perhaps, no light.
- **Map.** Tufthops, once the chest stands: who must hunt again finds them quickly. **Pace.** Calm; the first hard thing
  follows where the player chooses it.

Slate on the Brow:

> You stand on the Brow; I count your steps on the top stone. Where two lamps burn on a gate: the Old
> Works. Mine. Where one lamp burns under a great tree: a keepers' box. Take what is in it. I do not
> feel what stands around a thing. Above ground I never do.

Slate at Lowfire, once a chest stands there:

> Something heavy stands on my stones now. A box? Good. When I pull you back, the food you carry
> is lost. Food in a box stays. Keepers slept here once. The house had a roof then. The old doors of this valley still know it.

Task **Make a place for your things**: "Set up a workbench and a chest near the bowl. Food in a chest stays safe when you
die. This old house is the one that counts as your home." Hints: "Four planks make a workbench, eight planks make a chest." / "One log gives four planks. Three logs are enough." /
"Put both down near the fire bowl at the shore, not farther than twelve steps."

Task **Look over the valley**: "The Writer says: climb the hill behind Lowfire and look." Hints:
"The slate on top names two of the things you see." / "The third, the thin tower, nobody names. Go
and look." / "Lights mean old keepers' places."

### Section 3: The Old Oak (not in the book)

- **Wants, and what for.** The lamp under the tree: a box the Writer calls a gift.
- **In the way.** Three Snarlstumps stand in the oak's paved yard. The box is inside the trunk, behind
  a door of roots. A cut stone on the path, the first of its kind:

  > Three stumps keep the oak. Not with a stick. Not with a pick. While one of them stands, the roots
  > hold the door.

- **Preparation.** An edge: the stone sword (level 2; two stone and a stick). Or a point: the antler
  spear, for which a Bramblebuck must be run down. Meat; cooked, if the player has coal.
- **Does.** Most players try it with the pickaxe first and are beaten or run. In the yard nothing can
  be built, so no pillar helps, and the door stays shut while a stump lives: the box cannot be robbed
  at a run. The stumps never leave the yard, so none can be drawn out (section 5, "Closed fighting
  grounds"). They come back armed. **Choices:** craft first; hunt first; or leave it, now or for good.
- **Costs and gives.** Costs health, perhaps a death. Gives 3 heartwood (three full heals at a fire,
  or a sword's grip and one heal), and the box: 8 torches before they can be made, 4 coal, 3 cooked
  meat, 1 salve moss.
- **State.** Level 2, 22 health; stone sword or spear after the first try; 2 to 4 cooked meat.
- **Pace.** Tension; the walk on is calm.

Newest word, once the player carries a torch: "You carry fire on a stick. The lamps of the Works
need it, and so will you." Only when the oak's camp is beaten it goes on: "Was something standing around the box? I am sorry. I told
you I do not feel them."

### The Stone Seat (any time, not in the book)

A calm side trip of five minutes. Under the tower: a cold camp and two stones. In the dead fire lies a piece of coal. On its top a third, small stone: "From here I
counted our lamps, each evening. There were fewer every year. M."

> M. camped here. If a slate speaks to you, it is not me. I cut stone, because it cannot feel what is
> cut in stone.

The second stone is a sketch of the valley. Reading it puts three marks on the map: Lowfire, the Old
Works, Karn Tor. Notice: "You copy the old sketch."

A player who never comes here finds the same sketch at the Waygate, on the inner side of a pillar.

### Section 4: The Old Works, the Count Yard (trial section, part 1)

- **Wants, and what for.** The Writer's works: "the key to the Tor Gate lies in the Lever House, at
  the back". The gate under the Tor is the way to the Writer's door.
- **In the way.** The Count Yard: a shut door at its far side, nine plates in the floor, two
  Snarlstumps walking between them. A cut stone outside the gate: "Two stumps walk the yard. A tool
  is no weapon. M."
- **Preparation.** A weapon; food; a few blocks of anything.
- **Does.** Reads the slate. Fights the two stumps: the yard is closed ground, no pillar can be
  built, and the stumps never leave it; who walks out finds both alive and whole again. Finds what the
  plates want (puzzle **The morning count**). **Instead:** walks round the Works' wall and finds the
  wheel tower, the paved path with the ring, the lamp road.
- **Costs and gives.** A fight (fair with sword or spear) and a thought. Gives 2 heartwood: the first
  the player owns, and the first choice about it (heal at the bowl now, or keep both for a sword).
  The door opens for good; the camp does not come back. Torches and coal from logs can be made, just
  when the next room is dark. For most players level 3: 24 health.
- **State.** Level 2 to 3, 22 to 24 health, stone sword or spear, 2 to 4 cooked meat.
- **Map.** Three marks if a sketch was read. **Pace.** Tension, then a riddle.

Slate at the Waygate:

> The Old Works. Keepers kept the lamps here. The key to the Tor Gate lies in the Lever House, at the
> back. The yard door wants the morning count. Nine keepers, nine plates, each had their own. Some
> stayed in bed. I count feet, not faces: I never learned whose.

Stone beside the Waygate's fire bowl: "Stump heart burns hot. One piece closes every wound. A good blade
wants two for its grip. M."

Slate in the yard, while a stump lives: "Nine plates. Two stumps walk among them, and I feel only their weight.
While one of them walks, no plate answers."

Slate in the yard, when a plate is pressed for the first time: "A foot on a plate. Or a stone. I
cannot tell which. That is a secret; keep it."

Task **Open the yard door**: "The door of the Count Yard is shut. The Writer has forgotten the
morning count. Two stumps guard the plates. If you run away, both stand whole again." Hints in section 4.

Once the door is open the two slates here say so (a place page stays only as long as its riddle is unsolved). At the gate: "The
Old Works. Keepers kept the lamps here. The morning count was right, and the yard door stands open. It stays open. The Lever
House is at the back, over the cleft." In the yard: "The count was right. The door stands open. You need no more feet here. I
count them all the same."

### Section 5: The Lamp Walk and the Undercroft (trial section, part 2)

- **Wants, and what for.** To cross the cleft: the Lever House stands on the far side.
- **In the way.** The walk ends in the air: two spans sleep, the third has fallen for good. From the
  end of the second span a stair goes down into the Undercroft, which runs under the cleft to the far
  side and is black.
- **Preparation.** Torches (now they can be made: a furnace, logs burned to coal, sticks). Food.
  Perhaps one heartwood burned at the Waygate bowl first.
- **Does.** Puts a torch into the first lamp cup: a span of stone grows over the cleft. A torch in
  the hand does nothing. Lights the second. Beside the walk a window of thick glass in the floor
  shows a ledge of the Undercroft, 5 below: small quick shapes with pale eyes. A torch in the cup beside the
  window throws safe light down through the glass onto the ledge, and they flee from it. Then the stair: it turns down in the
  tower on pale steps, slits let the day in at each turn, and it ends at a way out framed in pale stone. Below, fire
  stands only in two cups; between them, by day, the sun stands in an old glazed shaft like a lamp.
  The player crosses two short dark runs, cup to sun to cup, with a stone sword that needs two cuts
  for each of them. **By night** the sun's island is gone and one run is long; the bowl at the Waygate
  lets the player rest till morning. **Instead:** the player walks round the wall; the back of the
  Works has only a door that opens from inside.
- **If the player falls into the cleft:** it hurts (8 points) and does not shut anyone in: a keepers'
  stair leads from the cleft's floor back up to the Count Yard.
- **Costs and gives.** Four or five torches, a few points of health, a first fright. Gives the far
  yard, and the three rules the end rests on: placed fire counts, the sun counts, a torch in the hand
  does not.
- **State.** Level 3, 24 health, stone sword or spear, 2 to 4 cooked meat, torches.
- **Pace.** A short hard stretch. The trial section ends in the bunkhouse, in light.

Slate at the walk:

> The walk over the cleft sleeps. Each span wakes when its lamp has fire. Put fire in the cup. Fire
> in your hand I cannot feel. The last span fell long ago. The keepers went under.

Slate at the window: "Under this glass it is dark. They are not mine. They are what I was, before I
learned to count."

Stone at the head of the stair:

> Fire stands only in the cups down there. By day the sun stands in the old shaft like a lamp. By night
> there is none. Light is the only wall that holds them. It is the only wall that holds it. M.

Task **Cross the cleft**: "The bridge is broken. The keepers went under the cleft." Hints: "Light
the two lamp cups on the walk: a torch on top of each. Then take the stair." / "The stair turns down to a way out framed in pale
stone. Below, put a torch in each cup you reach. Run from light to light." / "By day the old shaft gives a third light. At night, rest and wait."

### Section 6: A keeper's house (the long open stretch)

- **Wants, and what for.** Through the bunkhouse window the player sees the far yard, a glow in two fire mouths, and the
  Lever House with the vault: twenty steps away, behind a shut door. And they come out of the dark hurt, with little
  food and no quick cure. A home answers both.
- **In the way.** The Undercroft's far stair comes up inside the keepers' **bunkhouse**: six beds, five with
  the covers thrown back, a table still laid, a dead lamp. Nothing is broken. The inner door asks for a
  keeper: a roof, a furnace, a keeper's lamp. The player has a ruin and a chest. The lamps lie at the bottom of a pit, behind
  a fallen wall.
- **Preparation.** The player's own plan: the pit first or the roof first; stone and wood on the way; meat for the trip.
- **Does.**
  1. Puts a torch into the lamp cup beside the **small door**: it opens to the outside and stays open. From now on nobody has to
     go through the Undercroft again. Outside: open grass, and a crane against the sky.
  2. Goes to **the Old Cut**. Finds a way down 14 blocks; takes coal from the walls; digs through the fallen stones
     to the glow: one burning keepers' lamp on the ground, taken up by hand, and beside it a chest with two more and 2 cooked
     meat. So the first lamp teaches that a set lamp can be taken again.
  3. Goes home, by any way: over the Brow, past the Stone Seat, through the wood. **Makes the ruin a home: stage 2.** At least 27
     of the 30 cells of the old floor have a solid block somewhere above them, up to eight high; a furnace and a chest
     stand on the home ground; one keepers' lamp burns there. Any material, any shape, any height, an upper floor or not.
     Notices on the way: "More than half of the old house has a roof now." / "The roof is nearly closed. 3 more blocks will do. Look for holes from above." /
     "The old house has a roof again."
  4. Sleeps under the new roof and wakes up whole: the first full heal without a fight.
  - **Instead, and all of it now worth it:** the oak, if it was left out (heartwood; torches exist now); the Stone Seat and its
    sketch; caves and the unguarded shaft, which the map shows from now on; glass for windows, bricks from the shore's
    clay; a second and third lamp, set where the player likes; a hunt for Bramblebucks; and **the Thorn Heart**, the one danger of this
    stretch (owner, review 3): three of tier 2 round a chest. It gives the full sleep, the cooked meat, the heartwood and the campfire of
    level 4 a use now. A careful player with a stone sword and full health wins it, a careless one does not (section 5); it can wait for iron.
- **Costs and gives.** Half an hour or more of the player's own time. Gives full sleep at home, three lamps that can stand in a wall or a roof, coal,
  and the inner door. Level 4 with the first lamp: 26 health and the campfire, a place to wake that the player carries.
- **State.** Level 3 to 4, 24 to 26 health, stone sword or spear, 2 to 5 heartwood.
- **Map.** Caves and shafts from the bunkhouse on; a mark for the Old Cut when the stone at the inner door was read.
- **Pace.** Calm, after two hard rooms. The only danger is what the player looks for. Guided again after it.

Stone in the bunkhouse:

> We were nine once, then six. Six slept here. One night the lamp went out. In the morning five beds were empty and nothing
> was broken. It does not break things. It takes what lies in the dark. I was the sixth. M.

Slate in the bunkhouse:

> Five keepers. I remember their feet on the stair. They came down to me in the dark, one night. I did
> not call them. I did not send them back. They do not answer any more.

Stone at the small door, over the lamp cup: "The small door opens when its lamp burns. Leave the lamp burning behind you. We did not. M."

Stone at the inner door:

> This door opens for keepers only. A keeper has a roof, a furnace, a chest and a keeper's lamp. The old house at the
> shore tells the door. Three lamps burn in the Old Cut, under the crane, for nobody. M.

Newest word, once the player stood in the bunkhouse:

> You are behind my cleft. The next door does not listen to me. It wants a keeper, with a roof and a lamp. At the
> shore you have walls. Behind the Works I feel three lamps, deep in the ground.

Notice at the first lamp: "A keeper's lamp. Set it down, take it up again: it is never lost."

Notice when the small door opens: "The small door is open. It stays open." Notice in front of the shut inner door: "This door
opens for a keeper only."

Stone at the pit's edge: "The Old Cut. We took coal here, until the wall came down on our lamp store. Dig where you like. M."

Stone in the lamp store:

> Nine lamps for nine keepers. Three of us went over the water in the Lark, to bring help. Their lamps wait here. If you
> came from over the water, take them. M.

Slate at Lowfire, when the old house's roof is closed (once; the newest word too): "It is darker in the old house now. A
roof? Good. I like roofs. I have had one for a long time. Sleep at your fire beside it. It will do more for you now." Not before it is closed:
an early "good" would stop the player one block short.

Newest word, after the first full sleep at home, until somebody has stood in the Thorn Heart's clearing (its camp comes again, so "still lives" cannot be told): "Deep in the wood something
of the keepers lies on my stones. I do not know what stands around it. You know how that goes."

Newest word, when stage 2 is done: "A keeper's lamp burns on your stones. I had stopped counting. The door behind the beds is
open. Not for me. For you." If the house was done before the bunkhouse was seen, the third and fourth sentence are: "Behind my cleft a door is open now." Notice at the same moment: "Far away, in the Old Works, a door opens: the one behind the beds."

Task **Find a keeper's lamp**: "Get a keeper's lamp from the Old Cut, the pit with the crane. It is behind the Works. The
inner door opens for keepers only." Hints:
"Light the lamp by the small door in the bunkhouse. It leads outside. Look for a crane." / "The steps of planks lead down,
and up again. They are on the side of the Works. Four blocks down are a safe fall." / "Something glows between the fallen stones at the bottom. Dig there."

Task **Make the ruin a home**: "Close the roof of the old house at the shore. Set a furnace, a chest and a keeper's lamp in it or near the bowl. Then a night's
sleep there heals you fully." Hints: "Any block makes a roof. Pile a few blocks beside the wall and climb up: from above it is easy. Where you see the
floor, a block is missing." / "Furnace, chest and lamp may stand in the house or near the fire bowl." / "The door in the Works opens by
itself. Go back through the small door of the bunkhouse." While the task is open, a stage half done answers: the slate at
Lowfire lists what is missing ("I miss: a roof. A lamp.").

_Design note._ Why a door that asks for a home and not a second riddle: the player has just solved one, and the owner wants the
home to matter. Why it is not a list of work: 17 blocks close the roof, one trip fills the furnace, and each part gives something
by itself. Why the lamp: it brings the trip down the pit, and it is the door's sign for a keeper. It is not brighter than a torch (12 against 14:
safe for 4 steps, a torch for 6) and no text says so; what it can do is stand in a wall, a floor or a roof. What the first keepers' door "knows": the house, the
bowls and the doors stand on the same old stones as the slates. A lamp that the player set can be taken up again by hand and
cannot be thrown away, so none is ever lost.

### Section 7: The Lever House

- **Wants, and what for.** The key in the vault.
- **In the way.** The vault door and five levers.
- **Does.** Walks through the inner door as a keeper. Looks at the five works, solves **The works tell the truth**. The vault
  opens. It holds no key. **Instead:** tries settings of the levers one after another; each try costs the walk
  to the asking lever at the yard's end and back.
- **Costs and gives.** A thought and a walk. Gives no key, and the turn of the tale: the stone in the vault. A small chest: 2
  salve moss.
- **State.** Level 4, 26 health, full after a night at home.
- **As built** (H10): the levers stand from left to right in the slate's order; the way from them to the asking lever and back is about 55 steps.
- **Pace.** Short and strange. The search that follows is calm too, outdoors.

Slate at the Lever House:

> Five levers for five works: wood, clay, stone, glass, iron. A lever up says: this work is still
> warm. When the levers tell the truth, pull the asking lever at the yard's end. It asks
> once, each time you pull it.

Stone in the vault:

> The key is not here. I took it. The Writer feels plates and levers and lamps. It does not see. So I
> hid the key for eyes only. My eye is in the back wall of this room. Do not open the door under the
> Tor. It writes well. M.

Chest label (a small stone): "For whoever comes after me. Not for it."

Newest word, after the vault opened:

> The vault is open and I feel no key in it. She moved it. Merrin, the last keeper. She shut the door
> on me. I did not ask to be shut in. Did she leave words? I cannot read stone. Ask yourself who has
> kept you alive.

Task **Open the vault**: "Five levers, five works. The vault wants the truth." Hints in section 4.

### Section 8: Eyes only

- **Wants, and what for.** The key, and to see what Merrin thought worth hiding it for.
- **In the way.** Not knowing where. No mark, no arrow, no direction in any text.
- **Does.** Solves **Merrin's eye**. A player who walked round the Works before has seen the ring
  already and found it closed; now they know why to go back, and a stone there says that it has changed.
- **Costs and gives.** A search of ten minutes in open land. Gives the **Tor key**, Merrin's longest
  stone, **4 emberglass** from the same chest (lamps as bright as a torch, for walls and roofs: of use the same evening), and with the task the recipes
  for iron. Level 5: 28 health.
- **State.** Level 4 to 5, 26 to 28 health.
- **Map.** Marks for the Eight Stones and for the Delve appear with the key, and with them iron. **Pace.** Calm. The
  first evening at home follows, and it is not calm.

Stone in the cellar, beside the chest with the key:

> You have eyes, so you are not it. Here is the key. I ask you not to use it. If you must: the Hall
> below is dark and they are quick. Stone needs two cuts, iron one. Iron lies under the wheel tower.
> A sword's grip is heartwood: the stumps carry it.

**In the first half alone** the last four sentences are: "If you must, not now. The Hall below is dark, they are quick, and stone needs two cuts." Nobody
is sent to iron that is not there yet.

Small stone on the chest: "My glass burns like a torch and sits in any wall. They go where people sleep. M."

Second stone in the cellar:

> I hid the key first, so that I could not change my mind. Then I went in and let the gate fall shut
> behind me. It opens from neither side without the key. M.

Newest word, once the player carries the key: "You carry a key of mine. You found it without me. I
am glad you have eyes. I am a little afraid of them."

Task **Find the key**: "Merrin hid the key to the Tor Gate 'for eyes only'." Hints in section 4.

### Section 9: Small feet (the first half ends here)

- **Wants, and what for.** To keep what they built: a bed that heals. The player comes home with the key, and the evening is not calm.
- **In the way.** What lived below the Works came out by the back door. From the first dusk after the key was found, Murklings stand within 30 blocks of
  Lowfire's bowl at night in every cell without safe light that can be reached on foot from open ground: never on a roof or a tree, never in a
  closed room. They dig nothing, open
  nothing and climb one block. No fire at home lets anybody rest while one of them is within 12 steps of it with
  no wall between (the bowl's own light keeps them only 9 steps off, so it is not enough alone). **What stage 2 gave is
  taken away by night, and stage 3 wins it back.**
- **Preparation.** What is left of the day: torches, stone, Merrin's four emberglass, the second and third lamp, a look at home with other eyes: where is it dark?
- **Does.** Makes the place safe **in any way they like**: lights in every corner, a wall round the yard, a campfire of their own inside the
  house. When it is dark the player sees pale eyes at the edge of their light. A gap is found by the small ones, not by a
  list. Then uses the fire: it lets them sleep, or says why not. **Instead:** sleeps at the gate's bowl and does it tomorrow; stands in the light
  with a sword and waits, which wins nothing.
- **Midnight** (owner, review 3; once only). The first sleep they are allowed at home does not last. The screen comes back, it is the middle of the night, and
  the bowl is cold and dark, as on the first day. Now it shows what the home is worth without it:
  - lights that reach the bowl from all sides: a calm walk to the wood, pale eyes far off;
  - a closed ring with a dark middle: dark, but nothing gets in;
  - a gap, for example four torches at the four sides: a few seconds, then small feet from there. Into the light, or quickly to the bowl.

  A log in the bowl, the very first act of the story, and it burns. Nobody rests at home before that. The next sleep lasts until the morning: **that is home
  stage 3.** It never happens again.

- **If it fails.** A bite, a torch set in haste, another try the same night. Who dies wakes at their fire with
  half health and no food carried; **the bowl burns again after a death**, also without a log, so its light is safe
  ground and nobody can be caught in a circle of deaths. The chest is safe. At daybreak it burns again too; the night then still wants to be slept.
- **Costs and gives.** An evening. Gives a home that holds, the full sleep back, and the feeling of having been right with the
  lamp. The first half ends with a quiet morning: the player has a key, a home, and two voices.
- **State.** Level 5, 28 health, full in the morning; stone sword; 6 pieces of food and more in the chest; heartwood 2 or more.
- **Map.** Nothing new. **Pace.** Open and calm by day, uneasy at night, very calm in the morning.
- **Every later night** asks nothing new: lights stay, and a safe home stays safe. That is wanted: it is a prize, not a duty.

Newest word, from that first dusk on: "Small feet run over your house stones tonight. They came through my back door. I cannot shut it, and I cannot
call them. They stand where it is dark."

Notice at the same moment, once: "It gets dark. Something small is moving near your home."

Notice when a fire refuses a rest: "Too dark 9 steps north-east of the fire. Set a torch there. Dark sides: 3." (How many of the eight sides still have such a place: the player sees an end; three blocks or more under or over the fire: "Too dark below, 8 steps east of the fire. …") It names a place where a small one can
stand, if there is one about eight steps out, one of eight sides and the steps, so each answer leads to one torch (three parties of the test players lit up to eighteen and
never learned which side was open). If the fire cannot name a place yet: "Small feet are too near. Light a ring of torches, eight steps round
the fire."

Notice at midnight: "It is midnight, and the fire bowl is cold. It wants a log." Notice when a fire at home is used before the bowl burns: "The fire bowl is cold. Feed it
first."

Newest word on the morning after:

> I counted small feet all night. None of them stayed in your light. Merrin lit her lamps like that, every evening, for
> years. Then she took my key and went away. Now you have it. You have a roof, too. So had she.

Task **Sleep through a night at home**: "Take a log home and sleep at your fire until morning. Small
ones came out of the Works. At night they stand in the dark there. Use the fire at night: it tells you where it needs a light." Hints: "They fear light and cannot open a wall. Walk round your home at dusk: where is it dark?" /
"The fire keeps them nine steps away. It must be twelve, or a wall must stand between. If the bowl goes cold, feed it a log." / "Set eight torches in a ring, eight steps from the bowl. Then use the bowl: it tells you where one is missing."

### Section 10: The Delve

- **Wants, and what for.** Iron for a sword of which one cut kills a Murkling. The player has felt
  the two cuts in the Undercroft, and Merrin's stone names the place.
- **In the way.** The shaft and a tunnel with a fallen floor (open land: torches anywhere, any
  bridge). Then the Long Gallery: closed, 60 long, three lamp cups 20 apart, three dark runs of nine
  steps each. No fire can be set inside.
- **Preparation.** A night at home for full health; torches, cooked meat, a heartwood for a second try by day; the bowl beside
  the wheel tower, or a campfire set at the shaft's foot, as the place to wake. For forging inside: two heartwood, sticks, coal, and
  stone for a furnace is in the hall.
- **Does.** Lights the shaft and the tunnel as they like. In the gallery runs or fights from cup to
  cup; each lit cup is ground won for good. Mines iron in the ore hall, sets a bench and a furnace
  there and forges the sword. Walks back through the same three dark runs, and now each Murkling
  falls at one cut. **Choices:** fight in the dark (sword in the hand, blind) or see (torch in the
  hand, helpless); eat on an island or press on; burn heartwood before or keep it for the grip.
  **Instead:** dig down to the hall from above, past the gallery (the map shows the gallery's
  outline; the hall lies beyond its end). Digging stays free, but the ore hall is dark ground with small ones of its own until
  the player lights it; or skip the Delve for a cave or a shaft chest.
- **Costs and gives.** Health, food, torches; perhaps a death, which costs the food carried and
  leaves the lit cups. Gives iron (first find 40 XP), the sword (level 6: 30 health).
- **State.** Level 5 to 6, 28 to 30 health, stone sword in, iron sword out, 6 pieces of food.
- **Map.** A mark for the Delve and the iron layer since the key. Inside the gallery the map narrows to the gallery's own outline.
  **Pace.** Hard. The second long open stretch follows.

Stone at the gallery's mouth: "Fire stands only in the cups from here. Fire in the hand shows them
to you and does not stop them. Three cups in the floor. I lit them once. M."

Stone in the ore hall (Merrin's second camp): "I tried to drive it out of the Delve with lamps. Forty
lamps. It waited in the Tor. It has time. I have not."

Slate at the wheel tower: "The Delve. My small ones are in it. No. Not mine. I said that already.
Take fire."

Stone at the wheel tower's bowl: "All bowls are one fire. It carries you from one to the next, if you ask. I asked once. Since
then I walk. M." (It speaks of what comes in play section 11. Until then the bowl is a bowl.)

Task **Forge an iron sword**: "Stone needs two cuts, iron one." Hints: "Iron ore lies deep: under
the wheel tower, or in any deep cave. It needs a stone pickaxe." / "Smelt it with coal. A sword
takes two ingots and two heartwood." / "Heartwood falls from Snarlstumps. Do not burn your last two."

### Section 11: Before the Tor (the second long open stretch)

- **Wants, and what for.** The Tor. Everything here is a plan for that trip: more food, more heartwood, better light, a shorter way.
- **In the way.** Nothing that must be done today. The Tor is far, the court's stone says three old ones wait, and the player
  carries six pieces of food at most.
- **Does.** Goes home with iron and fills a chest: **home stage 4**, done when six pieces of food (one full bag) lie in one chest
  on the home ground. What for: after a death in the court or the Hall the next try starts from a full bag, not from a hunt.
  The Writer answers with the **fire road**: from now on the old bowls carry the player from one to another. Then, in any order and as
  much as they like:
  - the **Thorn Heart** with the new sword, if it was left: salve moss and heartwood for the Hall;
  - **emberglass** (level 6): lamps for walls and roofs, for the home that is attacked every night;
  - more iron from the Delve: a better pickaxe, an iron block for the pride of it;
  - the night walkers for two heartwood; a natural shaft with a rich chest;
  - the **broken road** (below), which wants a bridge or a way round;
  - the Tor's top, with Merrin's third camp and the whole road below.
- **Costs and gives.** Time the player chooses. Gives the supply for the last trip and the fire road.
- **State.** Level 6, 30 health, iron sword, 6 pieces of food carried and six or more in the chest, 16 or more
  torches, 0 to 4 heartwood.
- **Map.** Everything it can show outside closed places. **Pace.** Open, by day calm; the player ends it when they feel ready.

Newest word, when the player carries an iron sword: "You carry iron. Merrin carried iron too. I never
asked you to. I am not angry. Bring it. The Hall is not kind."

Newest word, when stage 4 is done:

> Your box is heavy. You pack for the long way. I can make it shorter. All bowls are one fire. Ask it, and it carries you
> from bowl to bowl. As I once carried you out of the water.

Notice at the same moment: "The fire bowls are joined. Use one to travel to another."

Task **Fill your stores**: "Put six pieces of food into one chest at home. That is a full bag, for the day when you
wake without food. Be home before dark: at night small feet wait round the house." Hints: "Tufthops live near the shore, Bramblebucks at the edge of the wood." / "Raw meat counts too, but
cooked meat heals three times as much. More than you need is no loss: you will come back for it." / "All six pieces must lie in one chest, near the fire bowl."

### The broken road (part of play section 11)

Between the last two lamp posts a cleft crosses the road: 9 wide, 12 deep, 31 long, with the stumps of a
bridge on both sides. It is open land. The player crosses as they like: a bridge of any form, a stair
down and up, a tunnel, or a walk round its end of about a minute. A fall hurts (8 points); fallen
stones at one end lead out. What the player builds here stays, and it is on the way home after the end. The cleft is in
the land from the first half on (review 3), so nothing built there is ever swallowed later.

Stone at the edge: "The bridge fell when I was young. Each of us crossed in our own way. M."

### Section 12: The Gate Court, and a breath

- **Wants, and what for.** To use the key.
- **In the way.** The gate lies at the back of a walled court, and three tier 2 Snarlstumps stand in
  it. The court is closed ground: no pillar, no wall, no tunnel. While one of them lives, a grille
  covers the keyhole. They never leave the court; who walks out finds all three alive and whole again. This fight cannot be walked round. A stone at the last
  lamp post: "Three old ones in the court. Harder than any before. The gate does not show its lock
  while they stand. M."
  Old inner walls stand in the court, two high, with three narrow gaps: a stump that loses sight of the
  player has to go round.
- **Preparation.** Iron sword, food, full health from a night at home, a campfire set outside the court as the place to wake.
- **Does.** Fights in one go. Uses the walls: slips through a gap, wins the seconds to eat a piece, meets
  the first one round the corner alone. Wins: the grille lifts, the key
  turns. Behind the gate a stair goes down to a room with a fire bowl, a slate, a stone, and the black
  mouth of the Quiet Hall. **Here the story breathes:** the bowl joins the fire road, so home is one step away, for a night's
  sleep, a full bag and new torches. Nothing in the Hall runs away. May climb the Tor's top from outside: Merrin's third camp.
- **Costs and gives.** The hardest fight outdoors. Gives 2 heartwood (heals for the Hall) and
  the gate: level 7, 32 health.
- **State.** Level 6 to 7, 30 to 32 health, iron sword, 6 pieces of food, 16 or more torches.
- **Pace.** Hard, then open for as long as the player likes. The peak follows and stays in one piece to the end.

Newest word, when the gate is open: "My gate is open. I have waited for so long that I can wait one evening more. Go home. Sleep. Fill
your bag. Then come down to me."

Newest word, at the end of the Hall (B8): "You came through the Hall, from light to light. I counted every step. Nobody has come this far since
her."

Slate at the court: "My gate. Six feet stand on its stones, and they are not yours. I cannot lift
the grille while one of them lives. You have the key; I feel it near." Once they are beaten (B8): "The stones before my gate are quiet now. Only your
feet stand on them."

Notice behind the gate (B8): "Behind the Tor Gate a stair leads down to a room with a fire bowl in its corner."

The short way (B8): a plate in the fire room, "To the middle room of the Hall. Opened from there."; notice at the first step into the rest room, "A lever at the
south end of the Hall's middle room opens a short way back."; and at the pull, "A door opens in the middle room: the short way back to the fire."

Slate in the fire room:

> The Quiet Hall. Fire stands only in the cups; the floor takes none. Go from cup to cup. Between the
> cups it is theirs. In the middle the keepers had a room with light. At the far end is the Dusk Door.
> Behind it I wait.

Stone in the fire room:

> I lit the cups of the long aisle and took my torches out behind me. It must not follow my road. The
> Dusk Door opens for the dark only. The first keepers made it so. Who would speak with it must first
> stand where it stands. M.

Stone on the Tor's top (Merrin's third camp):

> Tomorrow I go in and drop the bars from inside. Then it cannot open the last door, and neither can
> I. Somebody must sit with it. If the bars are down when you come, I did it. Do not look for me.

Task **Open the Tor Gate**: "The key fits the gate at the foot of Karn Tor." Hints: "Dead lamp posts
lead from the back of the Works up to it. On the map its court is a grey square. One goes in from the west." / "The lock shows only when all three are dead at once." /
"Go by day. Take iron and food. Step back when they rear. Use the walls to eat."

### Section 13: The Quiet Hall and the Dusk Door

- **Wants, and what for.** The door at the far end, and the answer behind it.
- **In the way.** A hall in two halves with a lit rest room between them. In each half the middle row
  has one cup and two dark runs of nine steps; the side aisle has two cups and three runs of six
  steps, and is a longer walk (R14, decided after the measuring: both cost about the same). Murklings wait only in the half where
  somebody is, of two players in the half of the one who is farther on. No fire can be set; the rest room has light and no fire. At the end, one
  last cup and the Dusk Door. **In the second half only one cup burns at a time:** the next one lit puts
  out the last. The way forward is as before; the way back is black.
- **Preparation.** Everything: full health (from a night at home, or a heartwood in the fire room), six pieces of
  food, torches, the iron sword, the last heartwood.
- **Does.** Chooses a row for each half. Runs or fights across each dark run, sets a torch in the next
  cup, eats on the island. In the rest room pulls a lever: a keepers' side stair opens from the fire
  room to here and stays; from now on the second half starts here, also after a death. Going back to
  the fire is always possible. From the first half it costs the dark runs again, and a heartwood for the
  heal. In the second half it decides the row: from the middle row's one cup a player can still turn
  back through one long dark; the aisle takes its toll in smaller pieces, but behind its second cup lies nothing but dark. At the last cup solves **The Dusk Door**.
- **Costs and gives.** Health, food and heartwood: the "is it enough?" of the story. Gives the Bar
  Room. The Dusk Door stays open once passed.
- **State.** Level 7, 32 health, iron sword, 6 pieces of food (2 or more of them salve moss), 2 to 4
  heartwood going in.
- **Map.** The Hall shows only its outline. **Pace.** The peak. Then no enemy any more.

Stone in the rest room: "From this room on, one cup burns at a time. Light the next, and the last goes
out. The first keepers built it so. Nobody shall lay a road of light to that door. M."

Plates beside the four doorways of the rest room (B8): "Back to the Tor Gate." / "On to the Dusk Door."

Slate at the Dusk Door: "You are close. I can feel your feet on the last stones. Please."

Tasks: **Cross the Quiet Hall** ("From cup to cup. A cup without a flame is a dark ring in the floor, mostly between two pale pillars.
Between the cups it is theirs.") Hints: "Each half has
two ways. One has fewer cups and longer dark, one more cups and shorter dark." / "Eat on the islands, not in the
dark." / "The lever in the middle room opens a short way back to the fire." **Pass the Dusk Door**
("The last door of the Hall is shut. It does not run away: if you are hurt and have no food, go home first and come back rested.") Hints in section 4.

### Section 14: Two levers

- **Wants, and what for.** To know. And then to decide.
- **In the way.** Nothing. The room is lit by old glowing stone, with a fire bowl. A window of thick
  glass shows a dark chamber: the inside of the last door with heavy bars across it, a pack, a bed of
  tuft, a cold ring of stones. Nobody is to be seen; the chamber bends away into the dark. Under the
  window, on the player's side, lies a flat stone: it was pushed out from within before the gap there
  was walled up. Left and right of the window: a lever each.
- **Does.** Reads. Looks. Pulls one. The first lever pulled counts; the other goes dead.
- **Gives.** The end of the book, and one of two valleys (section 8).

Stone pushed out under the window:

> Day three in here. It talks to me. It is not cruel. It is hungry for places without light, as a
> child is hungry. I am no longer sure I was right. I am tired. M.

Slate at the right lever:

> The right lever lifts the bars. She is in here with me. She does not answer any more; I do not know
> why. I kept her, as I keep all that is in the dark. Lift the bars and I carry her up into the sun.
> Then I go. I never lied to you.

Stone at the left lever:

> The left lever drops the roof of the chamber: its side of the bars, not yours. Then nothing comes
> out, ever. Pull it. I know this as I go in. Do not look for me. M.

Task **Pull one of the two levers**: "One left, one right. Nobody will choose for you."

Notices at the levers, right: "The bars lift: the last door is open. A way up is open in the south wall." Left: "Stone falls and fills the chamber. A way up is
open in the south wall."

Notice on the crown (B8), right: "Fresh stones lie on the Tor's top, as on a grave. Westward it goes down." Left: "Westward it goes down from the Tor. The old lamps burn there, all the
way home."

- **Right lever (open).** The bars are gone, the last door stands open. The chamber (small: at most 250 cells) is empty: the bed,
  the cold fire ring, Merrin's pack (a chest: 8 emberglass, 2 salve moss, her stone pickaxe). A stair
  grows from the Bar Room up to the Tor's crown. There, in the sun, stands a fresh cairn of the Works'
  cut stone, and a slate beside it (_as built:_ the stair stands from the start behind one stone; the lever takes the stone away):

  > I carried her up, stone by stone, as I promised. She is in the light now. Thank you. I will not
  > write again. Outside I have no need of words.

  That is the newest word on every slate from now on. Murklings now come at night to five places, not only to Lowfire: also to the Brow, the Works' gate,
  the Eight Stones and the foot of the Tor, wherever it is dark there. (A dark place is a box of at most 61 × 61 × 16; the whole road cannot be one.) The lamp posts stay dead. The fire road stays open.

- **Left lever (seal).** Stone fills the chamber; the window goes black. (_as built:_ the three lamps nearest to the window go out with it. A lamp under a torch's cup, in the Lamp Walk and the Undercroft, stays dark: the player's own torch burns there.) The same stair grows up to the
  Tor's crown. Every lamp post of the Tor road burns, and the player walks home along them; the lamps
  of the Works and the two posts at Lowfire burn too. No Murkling is left anywhere: the nights at Lowfire are
  quiet again, and the Undercroft, the gallery and the Hall are empty and can be walked; in the last stretch before the Dusk Door two old lamps burn.
  The fire road ends: a bowl only warms now (notice at the first try: "The fire only warms you
  now. You walk."), as Merrin walked. The newest word on every slate: "You chose her. I
  do not hate you. It is dark here. Sit by the slate sometimes."

## 4. Puzzles

Each has a "Player view" (all that can be seen, read or tried, in the order met) and, apart from it,
a "Solution". Hints are the quest book's three steps; the place gives the first help, a stone the
second. No puzzle can be spoiled for good: nothing a puzzle needs can be lost, every solved state
stays, and every text can be read again.

### Puzzle 1: The morning count (Count Yard)

**Player view.**

- Entering the Works, the player walks under the Waygate: an arch three wide and three deep. Nine
  small lamps of old stone are set into its floor, three by three. Some glow, some are dark. At one
  corner of the square stands a short post of iron.
- The slate at the gate (section 3): the yard door wants the morning count; nine keepers, nine
  plates, each had their own; some stayed in bed; the Writer never learned whose plate was whose.
- The yard, straight ahead through the gate: nine stone plates in the floor, three by three, two
  steps apart. At one corner of this square stands the same short post of iron. At the far side a door
  without a handle. Above the door nine small stones in a square, all dark; a small iron stone sits
  at the same corner.
- The plates feel nothing while a stump of the yard lives. The first dead plate says it ("The plate does
  not answer while the stumps walk."), and so does the yard's slate until both are beaten (Trial 1h).
- Stepping on a plate: one of the nine stones above the door glows, the one in the same place of the
  square. Stepping off: it goes dark. The slate in the yard then says that a foot and a stone feel
  the same.
- A block of any kind can be put on a plate and taken off again. Anywhere else in the yard the game
  says "This place is protected".
- With all nine plates pressed the door stays shut. With none, too.
- At the yard's well a cut stone: "For those who forget: the count lies where we all walked, each
  morning. Who stood had their lamp lit. M."

**If stuck.** Hints: "A stone at the well speaks of a place everybody walked over." / "Look at the
floor under the Waygate. Its iron post stands at the same corner as the yard's." / "Press each plate
whose lamp glows in the gate's floor, and no other. Beat both stumps first. A block on a plate is enough."

**Solution.** The gate's floor is the count: a glowing lamp is a keeper who stood, a dark one stayed
in bed. The iron posts mark the same corner of both squares, so the pattern can be laid over the
plates from any side. The player presses exactly the five plates whose lamps glow (blocks, or blocks
and their own feet). The door opens and stays open. Trying all cases is 512 and no way round.

### Puzzle 2: The works tell the truth (Lever House)

**Player view.**

- The far yard holds five small works, each of its own material: a sawpit (planks), a kiln (bricks),
  a mason's bench (stone bricks), a glass oven (glass), a forge (iron blocks). Each has a fire mouth
  at the height of the eyes. In some a glow can be seen, in others none. (Seen from the front: the kiln and the forge glow; the
  sawpit and the mason's bench do not.)
- The glass oven's chimney has fallen across its front; where its fire mouth should be lies rubble.
- Beside the rubble a cut stone: "The chimney fell the winter before I left. The glass men worked
  on. M."
- The Lever House: five levers in a row, each standing on a different block: planks, bricks, stone
  bricks, glass, iron. All are down. A vault door. The slate (section 3): a lever up says "this work
  is still warm"; when the levers tell the truth, the asking lever at the yard's end must be pulled.
- The asking lever stands at the far end of the yard, about 60 steps from the Lever House and back.
  It asks once and springs back by itself. With a wrong setting a notice says: "The vault does not
  answer. The levers do not tell the truth yet."

**If stuck.** Hints: "Walk the yard. Look into each fire mouth: a warm one glows orange, a cold one is grey." / "The glass men worked on after
their chimney fell. Walk round their oven." / "Up: clay, glass, iron. Down: wood, stone. Then pull
the asking lever."

**Solution.** Warm are the kiln and the forge (a glow in the fire mouth) and the glass oven (its
fire mouth was moved to the back; the glow is seen only from behind). Up: clay, glass, iron. Down:
wood, stone. Then the asking lever. Trying all 32 settings costs a walk of about half a minute each
time, a quarter of an hour in all: the walk round the works is quicker. Nothing is punished.

### Puzzle 3: Merrin's eye (vault, then the Eight Stones)

**Player view.**

- Before, perhaps: a player who walked round the Works has seen a ring of eight standing stones at
  the end of a paved path. Digging or breaking there gives "This place is protected".
- The stone in the vault (section 3): the Writer feels and does not see; the key is hidden "for eyes
  only"; "My eye is in the back wall of this room."
- In the vault's back wall, at eye height, is a hole one block wide through a wall three blocks
  thick. Through it the player sees a paved path running straight away and, at its end, standing
  stones, side by side with a gap between each. Who counts them counts seven. By night the view is black.
- When the vault opens, a notice says: "The vault opens. A door opens in the back wall of the Works, too." It leads out
  onto that path.
- The ring, 60 steps away: eight standing stones, each three blocks high and all alike, not evenly set;
  no chest, grass in the middle.
- Where the path meets the ring a small cut stone: "My eye sees seven. The eighth I set myself. What I
  set, your hands may take. M." (Before the vault's stone was read it says: "Eight stones. Nothing for you here. M.")
- Breaking a standing stone or the ground: "This place is protected". One stone breaks like any other.

**If stuck.** Hints: "Look through the hole in the vault's back wall. Count the stones you see." /
"The ring has eight. Seen from the vault, one hides behind another." / "Stand on the path, the Works
behind you. Break the stone that hides behind the middle one, and dig under it. A stair starts under the slab at its foot."
A player who digs straight down under the eighth stone meets a cut stone: "You counted well. Do not dig deeper. My stair
starts under the slab beside this stone. M." The slates give no help here, on purpose: "I cannot help you look. I am sorry."

**Solution.** From the hole seven stones can be seen, in the ring there are eight: the eighth stands
exactly behind the middle one, in line with the hole. The player goes there, breaks it and the slab under it, and climbs down a
short stair into a cellar: a chest with the Tor key, and Merrin's two stones. The ring is closed until
the vault's stone has been read, so the key cannot be found by chance before; after that only the
eighth stone gives way. Trying all eight finds it too, in half a minute; accepted, because only the count
says which one, and nothing breaks by it. The chest stands in closed ground and cannot be broken.

### Puzzle 4: The Dusk Door (end of the Quiet Hall)

**Player view.**

- Read before: Merrin's stone in the fire room ("The Dusk Door opens for the dark only. … Who would speak with it must first stand where it stands.").
- The last lamp cup of the Hall stands twelve steps before a door without handle or keyhole. A torch
  in it makes the player safe for six steps around; at the door its light is faint, but it is there.
- In the roof above the door is a glazed shaft. By day a pale beam of daylight falls through it onto
  the door. By night there is none.
- Beside the last cup, a lever. An old keepers' plate under it: "The eye of the Hall. Shut at dusk."
- The cup before the last one went out when the last one was lit.
- With a torch in the last cup the player stands safe, and the door stays shut. Using the door while any
  light falls on it: "There is still light on this door."
- When the lever is pulled: "Above you, something slides shut.", and back: "Above you, something slides open." (B8: before, both said the same)
- When no light is left on the door and a player is in this last stretch: "Stone moves, ahead of you." If
  light comes back before somebody has gone through: "Stone moves. The door is shut again."

**If stuck.** Hints: "Remember what Merrin's stone in the fire room said about this door." / "Two
lights fall on the door: yours and the sun's. The lever shuts the sun out." / "Shut the shaft. Take your torch out of the last cup. Run to the door." Nothing can go wrong for good: the torch can be
set again at once.

**Solution.** The door opens while a player stands in the last stretch of the Hall and **no light
at all** reaches the door (light 0 at the door; a torch reaches 13 steps, so only the last cup and
the shaft matter, and an empty Hall never opens it). The door answers at once by a notice, stands open
only while it stays dark, and never shuts on somebody in it. The Bar Room's own light does not reach it: a bend
lies between. The player shuts the shaft with the lever (or
comes at night), then takes their own torch out of the last cup, the last island of safety, and runs
at least seven steps through the dark while the Murklings close in. Behind the door lies the lit Bar
Room. Once somebody has gone through, the door
stays open for good.

### The last choice is no puzzle

There is nothing to solve at the two levers and no hint. The quest book's task has no hints.

## 5. Fights

Losses are _assumed_ from today's table (catalogue section 8) and must be measured again under the
new rules. "Badly prepared" = a tool in the hand, no food. "Well prepared" = the weapon named, two or
more cooked meat, stepping back from the wind-up.

| Fight                          | Purpose                                       | Enemy                  | Badly prepared                                                   | Well prepared                                                                                                                   | What the player must change after a defeat    | Winning opens                       |
| ------------------------------ | --------------------------------------------- | ---------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | ----------------------------------- |
| Night walkers (off the path)   | makes the first warning true; later: fuel     | 2 tier 1, night only   | death or flight                                                  | stone sword: loses 4 to 8                                                                                                       | come armed, or stay away                      | 2 heartwood each night              |
| The Old Oak (off the path)     | the lesson: a tool is no weapon               | 3 tier 1, closed yard  | dies, or runs with nothing                                       | sword: 14 of 22, 14 % deaths, careless 37 % (measured)                                                                          | make a weapon; cook meat                      | the root door: the box; 3 heartwood |
| The Count Yard                 | the same lesson for who skipped the oak       | 2 tier 1, closed yard  | likely death                                                     | loses 4 to 8 of 22                                                                                                              | make a weapon                                 | the plates in peace; 2 heartwood    |
| The Undercroft                 | light as a wall, first test                   | Murklings              | by night, or without torches: bitten out                         | stone sword, by day: loses 3 to 6 of 24                                                                                         | come by day; light each cup                   | the far yard                        |
| The Long Gallery               | makes iron wanted, then felt                  | Murklings              | no food: turns back at the second cup                            | in with stone: 18 to 27 of 28, eats; out: 9 to 18                                                                               | bring meat; burn a heartwood first            | iron; the sword                     |
| The Gate Court                 | the test of the sword; cannot be walked round | 3 tier 2, closed court | stone sword, careless: dies; careful: 20 of 30, 0 to 16 % deaths | iron: 16 of 30, careless 20, no deaths from full health (measured)                                                              | forge iron; eat behind the inner walls        | the lock; 2 heartwood               |
| The Quiet Hall                 | the peak: is the supply enough?               | Murklings              | middle rows, no food: dead in the second half                    | from 32 with iron and 6 food: aisles 23, middle rows 21, the door 8 more; eats three to four (measured, A6)                     | the other row; bring salve; use the rest room | the Dusk Door                       |
| The Thorn Heart (off the path) | a danger to seek, from play section 6 on      | 3 tier 2, open ground  | stone sword, careless: always dies                               | stone sword, careful, 26 health: 9 to 14 % deaths on the built ground (H9; 2 to 6 % on a bare field); iron: 10 of 30 (measured) | as above                                      | salve moss, 4 + 6 heartwood         |

**What the fights do together.** The story has two that must be fought (the Count Yard, the Gate
Court) and three darks that must be crossed (Undercroft, Hall; the gallery for who wants the Delve's
iron), and one night at home that must be held. Each asks for something the one before did not: a weapon at all; daylight and cups; food for
three long runs; iron and a full body; a choice of row, a reserve, a way without
return, and at last giving up the light.
A player who changes nothing and tries again fails again at the yard, the gallery, the court and the
Hall: the second try needs a weapon, meat, iron, or another row.

- **Every fight can be read before:** a stone names number and strength.
- **Closed fighting grounds** (oak, yard, court). Nothing can be built there. Their stumps never step out
  of the ground, also not after a player who runs or strikes from the gate. As soon as no player is
  inside, the living heal and the dead stand again. The prize (root door, plates, lock) stays shut until
  all are dead at once; then the camp is gone for good. So each of these fights is won in one go.
- **Running and pillars.** In open land a Snarlstump that cannot reach its target for
  four seconds walks back to its camp and is whole again (a rule of Story 3, section 10); striking
  from a pillar wins nothing. Running away always works, as today: it saves the player and gains
  nothing.
- **After a defeat** the player wakes with half health or less, no food, and one line that names the lesson (section 1). The table's sixth column says what
  they change.
- **Murklings** (numbers in section 10). The first bite falls half a second after a step into the dark, then
  one every half second, 3 points each. So a dark run of nine steps (1.6 s at a sprint) costs 9 points to
  one who only runs, about 6 to one who fights with iron, more with stone; a run of seven costs 6, a run of
  four 3; walking costs one bite more on the long ones. From safe light nobody can strike them: they keep 4
  blocks away. They are
  faster than a sprint and are already in the dark ahead, so nobody outruns them; one gets through.
- **Unchanged after the trial** (owner): all numbers of stumps and Murklings. What the new rules shift: a night's sleep makes
  later fights start nearer to full health, so the columns "well prepared" hold more often. To be measured again:
  the gallery, the court and the Hall, each from full health, and the yard after a night at the gate's bowl.
- **Measured for review 3** (100 to 300 runs each, tables there): from full health with six pieces of food the gallery (in and out), the court and the Hall
  are all passed without one heartwood; from half health without food the gallery is always lost, the court and the Hall at least every second time. So sleep and stores decide these fights, and heartwood is
  what a player burns who will not wait for the night.
- **Too easy for two?** If the trial shows it, camps get one more enemy per further player.

## 6. Building and crafting

No task of the book counts materials. Each crafted thing answers something the player has just felt:

| Thing                | The felt problem it solves                                                          |
| -------------------- | ----------------------------------------------------------------------------------- |
| Wooden pickaxe       | "stone is under the grass" and hands give none                                      |
| Stone sword / spear  | the yard (or the oak) was lost with a pickaxe                                       |
| Furnace, cooked meat | raw meat heals 2, cooked 6; death took the food; fire heals only for heartwood      |
| Torches              | the lamp cups of the walk and the Undercroft, right behind the yard door            |
| Chest                | six pieces of food are all one can carry; death takes them; in a chest food is safe |
| Roof                 | the way out of the Undercroft ends hurt; a night at the finished home heals fully   |
| Keeper's lamp        | the inner door; a lamp that can stand in a wall or a roof, before there is glass    |
| Campfire             | a place to wake at the Delve and before the court, far from the old bowls           |
| Iron sword           | a Murkling needs two cuts of stone and one of iron: felt in the Undercroft          |
| Emberglass (level 6) | a lamp block for walls, where a torch cannot stand; the home at night               |

**The home in five stages.** The owner's wish: the home grows through the whole story, every stage gives a real advantage, how it is
built stays free. A stage asks for a **result**, never for a blueprint, and is asked on the _home ground_ (12 blocks round the
bowl) and over the old floor.

| Stage                    | When (play section)       | The result that is checked                                                                                                | The advantage, found nowhere else                                                                      |
| ------------------------ | ------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 1 A place for things     | 2, before the first fight | a workbench and a chest stand there (the fire burns since chapter 1)                                                      | food that death cannot take; the map shows Tufthops                                                    |
| 2 A keeper's house       | 6, after the Undercroft   | roof: 27 of the 30 cells of the old floor have a solid block above them; a furnace and a chest; one burning keepers' lamp | **a night's sleep heals fully** (roof, furnace, chest); with the lamp: the inner door of the Works     |
| 3 Safe against the night | 9, after the key          | slept at home until morning while the small ones are about, over the midnight when the bowl goes cold                     | the full sleep is back, every night; the home works round the clock                                    |
| 4 Stores and forge       | 11, with iron             | six pieces of food in one chest                                                                                           | the next try starts from a full bag; **the fire road**; iron tools and emberglass from the own furnace |
| 5 After the end          | after 14                  | nothing is asked                                                                                                          | open: the lit home is the one safe place in a dark valley; sealed: lamp posts burn, quiet nights       |

- **Two checks are asked anew each night:** roof, furnace and chest for the full sleep. Who takes the roof off gets half, as at any fire.
  A stage once reached stays reached in the book, and an opened door stays open.
- **"Bright enough" is not a check of its own.** A number of lit cells would be a form to fill in. The small ones find a dark corner
  better, and they show it.
- **A house elsewhere** is allowed and useful (walls, chests, a campfire: half the health at night). Only the old house speaks to the
  door and heals fully (owner, review 3: shore only, but told early). The slate and the book's task say it with the first chest, before anybody
  has built much. On the home ground everything counts, a campfire inside the house too.
- **Tearing down the old walls** is allowed. Only what lies above the old floor counts.
- **Forge and stores** were two of the owner's words. The forge is not checked: the furnace of stage 2 is the forge, and the sword may as well be
  made in the ore hall.

**Building, where the player decides:**

- **Lowfire.** The five stages above, on free land, in any form.
- **The Old Cut.** The way down and the way through the fallen wall.
- **The Delve's shaft and tunnel.** The fallen floor: any bridge, a stair, a tunnel round it; or a
  shaft of the player's own down to the ore hall. A forge set up underground.
- **The Quiet Hall.** Which row, which cups, where to eat: the player lays their islands of light.
- **Lowfire by night** (stage 3). Every dark corner near home is a place where Murklings
  stand. Light, walls, a roof: how the player makes it safe is free, and the world answers the same night.
- **The broken road.** Any way over, through or round the cleft; it stays.
- **After the open ending.** The same at five places of the valley: "keep your lamps lit".

## 7. Progress plan

Levels use the game's table (7 levels: 0, 50, 125, 190, 270, 370, 460). Health per level is _assumed_.

| Level | Health | Reached by a player who skips everything optional | Opens                                                    | Felt as                                                      |
| ----- | ------ | ------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------ |
| 1     | 20     | start                                             | planks, sticks, bench, wooden tools, chest, antler spear |                                                              |
| 2     | 22     | the first pickaxe                                 | stone tools, stone sword, furnace, cooked meat           | the weapon for the yard is possible                          |
| 3     | 24     | the yard door                                     | (torches and coal from logs come with the door's task)   | two points more before the first dark                        |
| 4     | 26     | the first keeper's lamp                           | campfire                                                 | a place to wake of one's own, in the middle of the open land |
| 5     | 28     | the key                                           | (iron recipes come with the key's task)                  | two points more before the first night of the small ones     |
| 6     | 30     | the forged sword                                  | emberglass, iron block                                   | sword and body grow in the same minute                       |
| 7     | 32     | the Tor Gate                                      | nothing: health only                                     | twelve points more than at the start, at the Hall            |

Glass, bricks and stone bricks open with the task "Cross the cleft": right before the roof, not after it.

Level 7 opens no recipe, and none exists that would help in the Hall; this is said openly.

**Points, added up for the player who skips everything optional** (tasks; first craft 5 each; first
iron ore 40):

| After                                                      | Sum | Level |
| ---------------------------------------------------------- | --- | ----- |
| the bowl (30); planks, sticks, bench, pickaxe (20)         | 50  | 2     |
| chest (5) and its task (5); the Brow (10); stone sword (5) | 75  | 2     |
| the yard door (50)                                         | 125 | 3     |
| furnace, coal, torch (15); the cleft (40)                  | 180 | 3     |
| the first keeper's lamp (10)                               | 190 | 4     |
| the home, stage 2 (15); the vault (35)                     | 240 | 4     |
| the key (45)                                               | 285 | 5     |
| the night at home (10): **end of the first half**          | 295 | 5     |
| stone pickaxe (5); iron ore (40); ingot (5); sword (5)     | 350 | 5     |
| the sword's task (40)                                      | 390 | 6     |
| the stores (5)                                             | 395 | 6     |
| the Tor Gate (75)                                          | 470 | 7     |
| the Hall (50); the Dusk Door (40)                          | 560 | 7     |

- **Up to the yard door the sum is the trial's** (75 before it, 125 after it), so the built part keeps its level-up at the door. The new
  home stage took its ten points from the Brow's task.
- A player who never mines iron (ingots from a shaft chest) has 45 less: 345 and level 5 at the sword, 425 and level 6
  at the gate, 475 and level 7 at the Hall's last cup. No task waits for any of it.
- No recipe a task needs is tied to a level: torches come with the yard door, iron with the key.
- **Deeds outside the book give no points,** only what lies there: supplies, heartwood, evidence. Extra
  points come from the game's own rule alone: first coal ore 20, each further first craft 5. A player who
  does everything is a little ahead (level 5 perhaps in the vault, level 6 at the first ingot) and still reaches level 7 at the
  gate, unless they mine coal and craft nine or more things no task needs.
- After level 7 the Hall, the Dusk Door and the choice give no growth, only the end.

**Expected state along the way** (a careful player; a careless one has two meat less and dies once
or twice before the Delve):

| Play section       | Level | Health | Weapon               | Food carried           | Heartwood            | Light                     | Home                   | Fights                |
| ------------------ | ----- | ------ | -------------------- | ---------------------- | -------------------- | ------------------------- | ---------------------- | --------------------- |
| 1 A cold fire      | 1     | 20     | none                 | 0 to 2 cooked          | 0                    | none                      | the bowl burns         | none (night walkers)  |
| 2 The Brow         | 1–2   | 22     | pickaxe              | raw meat               | 0                    | none                      | **stage 1**            | none                  |
| 3 The Old Oak      | 2     | 22     | spear or stone sword | 2 to 4 cooked          | +3                   | 8 torches after           | 1                      | 3 × tier 1            |
| 4 The Count Yard   | 2–3   | 24     | spear or stone sword | 2 to 4 cooked          | +2                   | can make torches          | 1                      | 2 × tier 1            |
| 5 The Undercroft   | 3     | 24     | same                 | 2 to 4 cooked          | 2 to 5               | 5 torches used            | 1                      | Murklings, short      |
| 6 A keeper's house | 3–4   | 26     | same                 | + 2 cooked, then 6     | same                 | torches, 3 keepers' lamps | **stage 2**            | none                  |
| 7 The Lever House  | 4     | 26     | same                 | + 2 salve moss         | same                 | torches                   | 2                      | none                  |
| 8 Eyes only        | 4–5   | 28     | same                 | 4 to 6                 | same                 | torches, own fire         | 2                      | none                  |
| 9 Small feet       | 5     | 28     | same                 | 6, more at home        | 2 to 5               | 8 or more torches         | **stage 3**            | Murklings at night    |
| 10 The Delve       | 5–6   | 30     | stone, then iron     | 6 pieces               | 2 go into the sword  | 10 torches used           | 3                      | Murklings, long       |
| 11 Before the Tor  | 6     | 30     | iron sword           | 6, six more at home    | 0 to 3 (more: Heart) | 16 or more torches        | **stage 4**, fire road | what the player seeks |
| 12 The Gate Court  | 6–7   | 32     | iron sword           | 6 pieces               | +2                   | same                      | 4                      | 3 × tier 2            |
| 13 The Quiet Hall  | 7     | 32     | iron sword           | 6 pieces, 2 to 3 salve | 2 to 4               | 3 to 7 torches used       | 4                      | Murklings, the peak   |
| 14 Two levers      | 7     | 32     | iron sword           | what is left           | what is left         | lit room                  | then **stage 5**       | none                  |

**Where each supply forces a decision.**

- _Health:_ before the yard, the gallery and the Hall (go in below full, burn a heartwood, or give the day away and sleep); on every
  island of light (eat now, or run on). A night costs time and the way home, not a thing. In the Hall itself there is no fire.
- _Food:_ six pieces, so which ones: cooked meat or the rare salve; after each death (hunt first, or try
  again hurt); the gallery cannot be crossed twice without it.
- _Fire (heartwood):_ from the yard on. Two pieces are the sword's grip; each other piece is one
  full heal **now, by day, on the spot**: what sleep cannot do. The player without the oak has exactly two until the Gate Court, and two
  again for the Hall.
- _Light:_ torches are cheap on purpose; the cups are what is scarce. The decision is the row, in the
  second half the one flame, and at the Dusk Door the giving up. At home: what to light, what to wall.

**Food.** Tufthops near Lowfire (1 raw meat each), Bramblebucks in the wood (3 each), cooked at a
furnace with coal (coal ore, the locker's 2, the oak's 4; from logs after the yard door). Salve moss:
the vault (2), the oak (1), the Thorn Heart (2).

**Fires.** Fixed bowls: Lowfire, the Waygate, the wheel tower, the Tor's fire room, the Bar Room. From level 4 the
player's own campfire, outside closed places. The player wakes at the fire used last. A fire
that gives no rest says why: "You cannot rest: an enemy is near." / "You wake here if you die. Sleep comes when it is dark." A campfire never belongs to the fire road.

## 8. Free play

What a player finds who leaves the main path:

- **The Old Oak** (section 3): the first fight for who wants it, and heartwood early.
- **The boat's locker** at Lowfire, and the Writer's answer to it.
- **Merrin's three camps** (the Stone Seat, the Delve's ore hall, the Tor's top). Each has one stone.
  They deepen the evidence that the main way already gives in the bunkhouse and at the window.
- **The Bramblebucks' clearing:** the spear before any sword; the best meat.
- **The night walkers:** two heartwood a night, for a fight.
- **The Thorn Heart:** a tier 2 camp round a chest with salve moss and heartwood: the reserve for the
  Hall, and the grip of a second player's sword.
- **The Old Cut** on the first morning already: its lamps burn for whoever comes. **The Lark:** the boat's name, and the stone
  in the lamp store that explains it.
- **The Delve:** on the map, but not in the book.
- **The land itself:** caves and ravines with coal and iron, the unguarded mine shaft near the start,
  and beyond 176 blocks natural camps and shafts with a Cragkeeper and a rich chest.
- **Early arrivals.** The wheel tower, the Eight Stones (closed), the lamp road, the Gate Court and
  the Tor's top can be walked to from the first morning. Each has its stone that says what waits.

**After the end.**

- _Opened:_ the valley has nights now. Murklings stand in the dark around Lowfire, the Brow, the
  Works' gate, the Eight Stones and the foot of the Tor; the player's lamps are the wall, and Merrin's emberglass is the first of them. A cairn stands
  in the sun on the Tor. The Hall can be walked to the end, the chamber stands open.
  This is home stage 5: the player's house is the one place that was already safe. The fire road stays.
- _Sealed:_ the fire road ends, and the way home is walked. The nights are free again, also at Lowfire. The lamp road burns from the Tor down to the Works, and the posts at Lowfire burn. No
  Murkling anywhere; the dark places can be walked.

## 9. Two players

**The first half is built for two from the start** (owner, review 3); what the engine lacks for it: section 10. Everything works alone. What changes by two, and the solo form of each shared element:

| Element           | By two                                                                                              | Alone                            |
| ----------------- | --------------------------------------------------------------------------------------------------- | -------------------------------- |
| The morning count | players may stand on plates                                                                         | blocks on all five plates        |
| Fights            | one draws the stumps, one strikes; about half the loss each                                         | step back from the wind-up; food |
| Dark runs         | one carries the torch (sight), one the sword                                                        | switch between torch and sword   |
| The asking lever  | one stays at the levers, one at the asking lever                                                    | the walk                         |
| The Dusk Door     | one takes the torch out, both run                                                                   | take the torch out and run       |
| The last choice   | the first lever pulled counts for both; they agree first                                            | the player's own                 |
| The home          | one roof, one chest, one lamp for all; each sleeps for their own health; it is night until all rest | the player's own                 |
| Midnight          | all wake at once, wherever they sleep; one holds the gap, one brings the log                        | the log, or first a torch        |
| The fire road     | each travels alone, and only from a bowl with no enemy near                                         | the same                         |
| Death             | each loses only their own food; a friend can share meat                                             | food in a chest                  |

- Slates say "you" and fit one or several. Task XP goes to all; first finds and crafts to the one who
  does them, so a second player is at most a few points behind; no recipe depends on it.
- **Heartwood for two swords:** four pieces. The yard gives two; the oak three, the night walkers two
  a night, the Thorn Heart ten. A pair that skips all of these forges the second sword after the Gate
  Court (two), before the Hall, and then has none to burn.
- A solved puzzle, an opened door and a lit cup hold for everyone and for good (the Hall's second half
  has one flame for all).
- A friend who walks ahead alone needs the host's game to know the light where the friend stands
  (section 10, engine work).
- The key is used up at the gate and opens it for all. **Whoever leaves the room carries neither key nor keepers' lamps away:** they lie in their
  chests again (a designer's tool, needed in the first half; the chests cannot be broken).

## 10. New mechanics needed

**Built since the trial** (parts 1a to 1h; how: `docs/trial-details.md`): pressure plate; appearing blocks; named open cells; fixed bowls;
"this camp is beaten"; camps that keep to their ground, at a marker's height; the rules of death, food and the fed fire;
health per level; the Murkling and the dark places; the slate's second page; a start in the middle; an area without
animal camps. **Still to build:** lever, key, a door that shuts again, light as a condition, and the tools marked with a size below.

### From the puzzle package (decision 5), all really used

| Part                 | What the player experiences                                                           | Where                                                                                        |
| -------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Pressure plate       | a plate feels a foot or a block                                                       | Count Yard                                                                                   |
| Appearing blocks     | spans, stairs, bars, lids, lamps, a cairn and a fire appear or go                     | bowl, Lamp Walk, shaft lid, side stair, Bar Room, both endings (also the slate at the cairn) |
| Light as a condition | placed fire and the sun count, a torch in the hand does not                           | Lamp Walk, Dusk Door                                                                         |
| Lever                | a switch that stays; the asking lever springs back                                    | Lever House, asking lever, rest room, Dusk Door shaft, the last choice                       |
| Door                 | opens on a condition, never shuts on a player; the Dusk Door shuts again until passed | root door, yard door, small door, inner door, vault, back door, grille, Dusk Door            |
| Key                  | one named item, used up at its door                                                   | Tor key at the Tor Gate                                                                      |

Appearing blocks stand only in closed places; every use above lies in one (section 1, "What blocks
the way": the posts, the crown and the bowl are closed cells).

### The rules of Story 3 (decisions 2 and 3), as used here

| Rule           | In this story (_assumed_ until built)                                                                    |
| -------------- | -------------------------------------------------------------------------------------------------------- |
| Level-up       | +2 health per level, filled at once                                                                      |
| Health outside | 1 point in 2 minutes                                                                                     |
| Fire           | heals to full in about 15 s **for one heartwood** held in the hand; no enemy near; waking there is free  |
| Sleep          | at night, at any fire: half of full health; at Lowfire with roof, furnace and chest: full (new)          |
| Lesson         | after a death one notice by its cause (new)                                                              |
| Death          | wake at the last fire, carried food gone; half health or that of 60 s before, the lower, at least 6      |
| Food           | at most 6 pieces carried, all kinds together                                                             |
| Darkness       | one number: safe light is 8 or more; Murklings only in named places, only below 8, also underground      |
| Snarlstumps    | one that cannot reach its target for 4 s goes back and heals; a camp is beaten when all are dead at once |
| Closed grounds | their stumps never step out; with no player inside the living heal and the dead stand again              |
| Rest           | not while a Murkling is within 12 steps of the fire with no wall between                                 |

The fire's price was this storybook's answer to the catalogue's warning that a carried fire makes food worthless. After the
trial the owner kept it for the day and added the sleep for the night. A carried fire now heals half once in 18 minutes, so
food keeps its worth.

### One further mechanic: the Murkling

- **What the player experiences.** Small, quick shapes in the dark, with pale eyes. They never step
  into safe light. In the dark they are faster than a sprinting player and are all around, so running
  away is no answer; getting to the next light is. When a light is set, those caught in it flee.
- **Where.** The window (shown, safe), the Undercroft (tested, short), the Long Gallery (long, and the
  iron sword felt on the way out), the Quiet Hall (the peak), the Dusk Door (the twist: giving up
  light), Lowfire at night once the key is found, five places after the open ending.
- **Why the story needs it.** The Writer is "what is left when the lamps go out"; the last third is
  about light as the only wall. A Snarlstump that is merely absent in light would fight at the edge of
  a torch like anywhere else. Only an enemy that light itself stops makes each lit cup a gain and each
  dark run a decision.
- **Smallest version that is enough.** One creature, one behaviour, one simple look. _Assumed:_ 8
  health; a bite of 3 at a reach of 1.5 after a wind-up of 0.3 s, then 0.7 s until its next; speed 6.2
  (walk 4.3, sprint 5.6); up to six awake around a player, two of them biting by turns: the first bite
  half a second after the player steps into the dark, then one every half second; back 20 s after a kill
  while the place is dark; no drops. While the player stands in safe light it keeps 4 blocks away from
  that light, out of a sword's reach, and a bite never reaches into safe light. Two lit cups so close that
  this leaves no room have none between them. No pack tactics, no other attack, no second kind.

### The second further mechanic: the fire road

- **What the player experiences.** They use an old bowl and choose another one they have used before; the screen darkens, and they
  stand beside it. By night the same list also has "Sleep".
- **Where.** Opened by home stage 4 (play section 11). Four bowls: Lowfire, the Waygate, the wheel tower, the Tor's fire room. Never a
  campfire, never the Bar Room, not with an enemy near (the same test as for rest).
- **Why the story needs it.** The way home is one to two minutes, and the last third asks for it five times or more. It also carries the tale: the
  easy way is a gift of the Writer, Merrin's stone says why she walked, and after the left lever it is gone.
- **Why so late.** Before that each way is new or leads past something open, and the walk after a death is part of its price.
- **What it must not break.** It moves nobody into a closed place that was not reached on foot, heals nothing and
  brings nothing back. The gate court is not on it, so its fight still costs the walk or a campfire.
- **Smallest version that is enough.** A list of names over the screen, a fade, the existing move to a fire. **Size M.** If it has to go, the
  story still works: only the breath before the Hall becomes a walk of about two minutes each way.

### Designer's tools the story assumes

Nothing here is a new thing for the player to learn; the gap list and review 1 read such tools as
free. Whether they count is the owner's call; this list is the place to cut.

Sizes as in `docs/design/gaps.md`: S = hours, M = one session, L = several. "Half" = needed for the first or the second half.

| Tool                                                                                                           | Used for                            | Half | Size | Without it                                                                                                                                                                         |
| -------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ---- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Condition "at least n of these columns are covered"                                                            | the roof                            | 1    | S–M  | stage 2 asks for no roof: the home loses its core                                                                                                                                  |
| Condition "a block of this kind stands in this area"                                                           | bench, chest, furnace, lamp at home | 1    | S–M  | exact cells: a blueprint                                                                                                                                                           |
| Sleep heals half, or fully where a condition holds                                                             | every fire; home stage 2            | 1    | S    | needed (owner)                                                                                                                                                                     |
| Condition "slept at a fire on the home ground until morning"                                                   | home stage 3                        | 1    | S    | the stage has no end                                                                                                                                                               |
| A sleep that ends at midnight, once; the bowl goes out and wants a log again                                   | midnight                            | 1    | S–M  | the first half ends with a click                                                                                                                                                   |
| Recipe list: "later in the story" instead of a level                                                           | iron in the first half              | 1    | S    | it would say "Level 7"                                                                                                                                                             |
| Rest refused near a Murkling with no wall between, and saying so                                               | home stage 3                        | 1    | S–M  | home by night asks nothing                                                                                                                                                         |
| Murklings on open land, only by night and only while a flag holds, only where one can walk to from open ground | home, later four more places        | 1    | M    | needed: today a dark place is there from the start, by day too, and a roof or a tree would be one. The box round home may hold 60 000 cells: 61 × 61 × 16, so no more than 16 high |
| A set keepers' lamp can be taken up by hand, and cannot be thrown away                                         | the three lamps                     | 1    | S    | a lamp set wrongly is lost: the story could stop                                                                                                                                   |
| Lessons after a death; notices that wait for each other                                                        | section 1                           | 1    | S–M  | needed (owner)                                                                                                                                                                     |
| Heartwood: notice at the first piece, "Burn heartwood" at the crosshair                                        | section 1                           | 1    | S    | the rule stays on one stone                                                                                                                                                        |
| Map layers opened one by one, narrowed inside an area; outlines only when seen                                 | "The map" below                     | 1    | M    | the whole radar at once: against the owner's rule                                                                                                                                  |
| Three mark symbols (house, riddle, mine)                                                                       | the map                             | 1    | S    | one symbol for all                                                                                                                                                                 |
| Lever (stays, springs back)                                                                                    | Lever House; later rest room, end   | 1    | S–M  | needed                                                                                                                                                                             |
| Key as an item that cannot be thrown away; its door                                                            | cellar; Tor Gate                    | 1    | M    | needed; the door only in the second half                                                                                                                                           |
| No natural enemy camps in named boxes                                                                          | the land round the story's places   | 1    | S    | the tool for animals exists already                                                                                                                                                |
| A test player that knows levers, the search, the home and the night; one who skims                             | section 15                          | 1    | L    | large; the first half cannot be tested by numbers                                                                                                                                  |
| Condition "a chest in this area holds n pieces of food"                                                        | home stage 4                        | 2    | S–M  | today's task kind "store" with cooked meat                                                                                                                                         |
| The fire road                                                                                                  | above                               | 2    | M    | the way is walked                                                                                                                                                                  |
| Light as a condition; a door that shuts again and asks "a player is here"                                      | Dusk Door                           | 2    | M    | needed                                                                                                                                                                             |
| The story puts out a lamp cup                                                                                  | the Hall's one flame                | 2    | S    | the Hall repeats the gallery                                                                                                                                                       |
| Key and keepers' lamps of a player who leaves return to their chests                                           | rooms                               | 1    | S    | by two, one who leaves could stop the story                                                                                                                                        |
| One more enemy per further player in a camp                                                                    | only if two find fights easy        | –    | S    | fights are easy for two                                                                                                                                                            |

The first half needs about fourteen small tools, three of a session's size, the test players and the work for rooms, besides its places and texts; the
plan cuts them into parts. **First to cut:** the three mark symbols, then the roof's count (one marked cell over the fire place instead of 27 of 30).

**Engine work for rooms** (nothing to learn; **needed for the first half**, owner, review 3; several sessions). Collected from the trial's reports:

| What a room lacks today                                                              | Without it                                |
| ------------------------------------------------------------------------------------ | ----------------------------------------- |
| the host sets no appearing blocks                                                    | no door, span, bowl fire or stair appears |
| the host knows no light where only a guest stands, and starts no dark places         | no Murkling wakes                         |
| a guest is not told what a death took, what a fire did, that food stayed, the lesson | the rules work, but nobody explains them  |
| a guest sees one page of a slate, not the newest word                                | half of the Writer is missing             |
| a guest's screen does not know open cells and the start of the story                 | "Protected area" at every cup             |
| key and lamps leave with their carrier                                               | the story can stop                        |
| heartwood goes to whoever strikes last; may one piece heal two?                      | the plan's question; one piece heals one  |

Closed places show their outline on the map only after the player has stood near them; the eighth stone and the cellar never do, else
the map would solve puzzle 3. The named dark places are plain areas and show nothing. Glass lets light through and no
player: the window over the Undercroft and every shaft rest on it (to be confirmed when built).

### The map, and from when

The owner's rule: **the map shows only what fits the progress.** Ore appears when the player can use it, iron not before it is needed.

| From                                   | The map shows                                                               | Earned by                                          | Used for                    |
| -------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------- | --------------------------- |
| the start                              | the player, their fire; a closed place's outline once it was seen from near |                                                    |                             |
| home stage 1                           | **Tufthops and Bramblebucks** (layer)                                       | the first own place                                | hunting again after a death |
| a sketch stone (Stone Seat or Waygate) | marks for Lowfire, the Old Works, Karn Tor                                  | finding and reading Merrin's sketch                | not getting lost            |
| the first camp beaten                  | enemy camps near the player (layer)                                         | the first fight won                                | going there, or around      |
| the yard door                          | **coal** (layer)                                                            | torches can be made now                            | torches, meat, later glass  |
| the bunkhouse                          | **caves and shafts** (layer)                                                | the open stretch begins                            | exploring                   |
| the stone at the inner door            | a mark for the Old Cut                                                      | Merrin names it                                    | the lamps                   |
| the key found                          | marks for the Eight Stones and the Delve; **iron**, filled chests (layers)  | Merrin's stone names them; iron can be smelted now | the sword                   |
| the Delve's ore hall reached           | nothing new: from here on it shows all it can                               |                                                    |                             |

- **Guided places narrow the map.** Inside the Undercroft, the Long Gallery and the Hall it shows only that place's own outline: no
  ore, no caves, no animals. Outside again, everything is back.
- **In the first half alone** iron, filled chests and the Delve's mark do not appear yet (section 15).
- Each new layer says so by the notice that exists already ("New on the map: Coal").

No task has a direction or a mark of its own. The tracked task shows its name only.

## 11. The trial section

**Built, played and approved** by the owner: 30 minutes, four to five deaths, "exactly right". Liked: the lamp riddle, mining for coal,
torches only in the cups. What follows below describes it as built.

**What changes in it when the first half is built.** The trial begins in the middle; the full story reaches the same gate on foot.

| In the trial                                                | In the first half                                                                                                    |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| start at the gate, 70 XP, a wooden pickaxe and axe          | start at the shore with nothing; the same 70 points are earned before the gate (section 7)                           |
| a slate of its own at the gate                              | gone; its place in the wall stays empty. The slate "The Old Works" and all other signs stay, word for word           |
| "The newest word": two texts                                | the full list, with the reminders for the bowl, the chest and the hill first                                         |
| the whole map from the start                                | layers by progress; in the yard no ore is shown, coal comes with the yard door                                       |
| the bunkhouse is the end; its two doors are wall and planks | the small door with its lamp cup and stone, the inner door with its stone; the task "Cross the cleft" stays the same |
| the book's ending after the bunkhouse                       | chapter 4 opens there                                                                                                |
| a night at the bowl only skips the time                     | it heals half (owner). **The trial gets this too,** with the lessons, the chest notice and the heartwood notices     |
| who arrives has no food but the shed's two pieces           | who arrives may carry meat, eight torches and heartwood from the oak. The shed's chest stays                         |

- **To measure again:** the yard with 0 to 4 cooked meat and a pickaxe. In the trial an empty pocket made the lesson hold (1g: with three
  pieces a careful player loses only 43 of 100). In the full story such a player has hunted, found coal and built a furnace, and has had the stone
  sword in the list since then. It is accepted unless the skimming player wins more than half that way.
- **Morning or evening:** the trial starts in the morning, the full story reaches the gate at any hour. The notice at dusk covers it.
- **The trial stays** as an entry for tests, no longer listed. Its bunkhouse stays the end: the two new stones and the open small door
  belong to the full story only.

**"The Old Works by day": sections 4 and 5**, from the Waygate through the Count Yard, over the
Lamp Walk and under the cleft into the bunkhouse. About 20 to 30 minutes. Built and played first.

- **Start.** Morning, at the Waygate's fire bowl. Level 2 with 70 XP, 22 health, a wooden pickaxe
  and a wooden axe, no food, no weapon, no torches, no heartwood. Two cooked meat lie in a chest beside
  the bench in the gate's shed (Trial 1g: in the pocket they were lost with the first defeat). The land round the Works is
  there: trees, stone under the grass, Tufthops on a meadow, coal in a rock face.
- **A slate for the trial only**, in place of the first sections: "You are awake. Good. I pulled you
  out of the water and carried you here; do not ask how. I am far away and under stone. I feel plates,
  doors and lamps. I cannot see. Behind this yard lies a key that I need you to find."
- **Exploring.** The yard, the well, the gate's floor, the shed with a bench, the wall and what lies
  behind it, the window over the Undercroft; the land for wood, stone, coal and meat.
- **A fight that matters.** The two Snarlstumps of the Count Yard, on closed ground. With the pickaxe
  it is lost. The player wakes at the bowl with half health at most and no food, makes a stone sword, hunts,
  and comes back. The two heartwood they win are the first: burn one now, or keep both?
- **Crafting with a purpose.** The sword; then a furnace, coal from logs, sticks and torches for the
  lamp cups and the Undercroft.
- **One puzzle.** The morning count.
- **A level-up that is felt.** Opening the yard door brings level 3 (70 + 5 for the sword + 50): two
  more points of health at once, and with the task torches can be made, in front of cold lamps.
- **The end.** Two short dark runs under the cleft with a stone sword, and up into the bunkhouse: five
  empty beds, Merrin's stone, the Writer's answer. The trial ends there.
- **What the trial is to show.** Whether the two voices carry in few simple words. Whether the fed
  fire and the price of death hurt in the right measure, or too much. Whether a dark run of four
  steps is a fright and not a formality, and what nine would be. Whether "blocks only on plates and
  in cups" is understood. Whether the first puzzle is a thought and not a search. Whether the
  pickaxe really loses in the yard: measured at damage 1 (Trial 1g), a careful player dies in 98 of 100
  fights, a skilled one in about half. At the old damage 2 a skilled player won nine of ten.
- **Engine it needs** (smallest set): health per level, slow healing, the fed fire, the rules of
  death and of six pieces of food; camps that keep to their ground, and at a marker's own height; plate, appearing blocks, light as a condition, door; closed places with named cells; "camp
  beaten"; the slate's second page; and the Murkling in its smallest version, because the last third
  of the story rests on it and nothing else can test it.

## 12. Guideline check

| Principle (guide)                | Carried by                                                                                                                                                          |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 Exploring an open world        | the Brow's three sights; the Old Cut and the long open stretches (play sections 6, 9, 11); Merrin's camps; section 8                                                |
| 2 Goals: what, and what for      | the Writer's wish from the first morning; every task follows a text that gives its reason                                                                           |
| 3 Places and chests after fights | the box behind the root door; the far yard; the lock behind the court; the Thorn Heart                                                                              |
| 4 Winning fights                 | yard and court must be met; the oak is lost, then won; stones name strength; death costs                                                                            |
| 5 Mining and building freely     | the home in five stages; the Old Cut; the broken road; the Delve's shaft, tunnel and forge                                                                          |
| 6 Effort without tedium          | no counted materials (a full bag of six is the one number, and it is what the player carries); effort is a lost fight, a search with the eyes, a dark run, a choice |
| 7 Crafting for an advantage      | the table of section 6: each thing answers a felt problem                                                                                                           |
| 8 Levelling up                   | section 7: each level at a deed; needed recipes come with tasks; the last level before the peak                                                                     |
| 9 Surviving                      | heartwood by day, sleep by night; death takes food and half the health; the home; cups; gallery and Hall                                                            |
| 10 Puzzles                       | section 4: each joins a slate's half and a stone's half, or two rules of light                                                                                      |
| 11 A small frame story           | section 1; the bunkhouse; the vault; the window; two different valleys                                                                                              |
| 12 The map that grows            | each layer when its use begins; marks only from stones; narrower in guided places                                                                                   |
| 13 Everything together           | the Delve (light, fight, food, heartwood, building, iron, a level); the Quiet Hall                                                                                  |

**The weakest now: principle 4 in its variety.** There are only Snarlstumps and Murklings. The fights
mean something through what they guard, what they ask and what a defeat costs, not through their kinds. The first half has one
fight that must be met, two darks and one night; the new open stretches add none on purpose.

**Second weakest: the home stands in one place.** Building is free in form but not in place: only the old house heals fully and opens the
door. A player who wants to live on a hill gets half. A freer check would need the game to understand what a house is.

**Third: from the finished roof to the key nothing that must be done costs health.** Calm on purpose; the Thorn Heart is there for who wants more.

**Rules of the guide.** _Rhythm:_ the table in section 1; no two guided sections follow each other without an open one but 4 and 5
(built, liked) and 13 and 14 (reason in section 1). _Any order:_ section 3, "In another order", and section 8. _Never stuck:_
the key and the lamps cannot be lost, pits have ways out, solved states stay, torches and food can always be made
again, heartwood can always be won again from the night walkers; and since every night heals, no player stays hurt. _Alone and by two:_ section 9.
_Show, test, twist:_ light is shown at the walk and the window, tested in the Undercroft and the
gallery, twisted at the Dusk Door; levers are shown in the Lever House and twisted at the last
choice; the two voices are shown as harmless warnings, tested in the bunkhouse and the vault, twisted
at the levers. _Help in steps:_ place, stone, quest book. _Only real promises:_ the Writer knows only
what a flag knows; the one thing it "does" beyond the kit, pulling the player back, is the rule of
death, and later the fire road; "I carry her up" is a cairn that appears.

## 13. Walked through as a player who has not read it

Done again by the author after the revision. Spots where the next wish was unclear, and the repair:

1. **A player who never returns to Lowfire** would miss the Writer's turn. Repair: the second page of
   every slate.
2. **Gate first, with empty hands:** a stone outside the Waygate names the two stumps.
3. **Gate first, without the Brow:** the book would wait in chapter 2 without saying why. Repair: the
   Waygate slate's newest word then reads: "You have not looked from the hill yet. Do. I want you to
   know where you are."
4. **After the yard, two heartwood and no word about them.** Repair: the stone at the Waygate's bowl
   names both uses, a notice at the first fire repeats one, and Merrin's cellar stone the other.
5. **After the vault,** the way out: the notice about the back door, and the path seen through the eye.
6. **After the key,** two wishes pull apart (the gate, or iron first). Kept on purpose: the court can
   be tried with stone; its stone and the cellar's stone tell what each costs.
7. **In the Hall,** a death sends the player back. Repair: the first half's cups stay lit, and the side
   stair starts the second half in the middle.
8. **At the window,** the player may expect to meet Merrin. Repair: the Writer's own words ("she does
   not answer any more"), her stone pushed out under the glass, and the five beds before.
9. **In the bunkhouse without a torch:** the small door wants fire in its cup. Repair: the torch in the last cup of the Undercroft can be taken
   out again, and the stair is lit by the day.
10. **At the shut inner door** the player may take it for a riddle. Repair: its stone says plainly what it wants, a notice says for whom
    it opens, and the book opens chapter 4 with the same words.
11. **On the first night of the small ones** a player who built in the dark parts of the shore is surprised by the refusal. Repair: the notice
    names both ways, light and wall. At midnight the notice names the bowl, and the act is the story's first.
12. **With the key in hand** the player may run on to the Tor and forget the home. Allowed; the court's stone and the closed fight send them
    back, and chapter 7 waits in the book.
13. **After the right lever,** the promise must be seen kept: the cairn stands where the way out ends.

## 14. Open points

- The texts carry the story. The new ones are drafts; those of play sections 4 and 5 are final.
- Murklings, stumps, health per level, food and death were measured in the trial and stay. **New and only assumed:** the half sleep, the
  full sleep at home, midnight, the times of the open stretches.
- **Decided for the second half** (owner, 2026-12-27; review 3's R14 to R16): the Hall's aisle has two cups, so both rows cost about the same; digging past
  the gallery stays free, and the ore hall is dark until it is lit; the court stays as designed, a careful player may win it with stone. And: from full health with a full bag no heartwood is needed.
- **If it proves too easy** (sleep, stores and the fire road together), take from the sleep first: a third instead of half. If it proves too
  hard, loosen the food first, the bites last.
- The site search has run: seed 1346 has all four needs (`docs/trial-1-plan.md`, section 2), and room for the Old Cut.
- Minor findings left as they are: `docs/story-3/review-2.md` and `docs/story-3/review-3.md`.

## 15. The two halves

**State:** the second half has come (B10, `docs/story-3-b10-report.md`): the menu has one story, and worlds of the first half go on in it. What follows
is how the first half stood alone.

**The first half: from the shore to the key,** play sections 1 to 9, chapters 1 to 7. It contains the shore with the house, the Brow, the
Stone Seat, the Old Oak, the Old Works whole, the Old Cut, the Eight Stones and the Thorn Heart. **The second half: from the Delve to the end,** play sections 10
to 14, chapters 8 to 11.

**Why it ends after the night and not at the key.** The key is a question ("what now?"), and a half that stops there stops in the
middle of a step. The night at home answers what the first half was about: the player came with nothing, and now something that
fears light goes round their house and does not get in. The owner's words "to the key" are kept: the night is the evening of the same day.

**How it ends well.**

- The last picture is a morning: the player steps out of a house of their own; the slate has a new word (play section 9).
- The book closes with an ending of its own, in the first half only: "The night is over and your house stands. You have a key, a roof and
  two voices. One of them wants you to come. You will know when. Until then the valley is yours."
- Afterwards everything stays open: the oak, the Stone Seat, caves, the house.
- Every question asked is answered or carried on purpose: _open_ stay only "who is right?" and "what lies under the Tor?".

**What stands in the first half for places of the second** (the first two in closed ground, so that nobody builds there):

| Place           | In the first half                                                  | Its slate, first half only                                                                                              |
| --------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| The Delve       | the wheel tower stands; stones fill the shaft's mouth; no bowl yet | "The Delve. Old stones fill its mouth. They are too heavy for me yet. You were lighter. Do not wait here."              |
| Karn Tor        | the lamp posts and the court's wall; stones fill the court         | "My gate is under these stones. I cannot lift them yet. You have the key, or you will. I have waited longer than this." |
| The broken road | the cleft and the stumps of its bridge stand already, open land    | the stone at the edge, as in play section 11                                                                            |

- **Iron waits.** Iron recipes, the iron layer, filled chests on the map and the Delve's mark open with the key in the full story, in the first half
  alone not at all; the recipe list says "later in the story" and no level. Merrin's cellar stone does not name the iron yet (play section 8).
- **When the second half comes,** the stones are gone in a world that goes on. No slate promises a day: a promise that does not move would be a lie, and
  the Writer never lies. Saved worlds should go on (tasks and
  flags are only added). What a player has built where the Hall or the crown will stand is the plan's question; **if it cannot be
  solved safely, the second half also gets a start of its own** with the state of section 7, row 10, as the trial had.

**How it will be tested,** in this order, before the owner plays:

1. **Simulated players** (40 seeded runs each): careful, hasty, unprepared, by night, and new **the skimmer**: opens no sign to read it; knows
   only the notices, the names of tasks and their first sentence, and opens a hint after ten minutes without progress. _It must reach the end of
   the first half._ Where it stops, a fact stands on one sign alone. New to measure: how often each home stage is reached and when; the health at the start of each
   guided section; the share of time in open and guided parts; hunts after a death (the owner found them a bit annoying): at most one in
   three deaths should need one after home stage 1.
2. **Fresh agents in a relay.** Each plays one stretch by pictures, texts and keys, writes a diary (what I want, what I think is true, what I do not
   understand, what I would do next) and hands on the saved world and the diary, nothing else. Five legs: play sections 1 and 2; 3 and 4; 5 and
   6 as far as the pit; 6 the house, and 7; 8 and 9. The diary is what is tested too: whoever takes over must find from it and the book what to do.
   One leg is played by an agent told to skim. Whoever runs it reads the log only afterwards.
3. **The owner** plays the first half, in one world, over several evenings.

## 16. Where a player may get stuck

In the order of the risk, as the author expects it. "Stuck" = ten minutes without a next step. The relay and the skimmer look at these first.

| No. | Place                                 | What may happen                                                                   | What helps, in this order                                                                          |
| --- | ------------------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 1   | The Eight Stones (8)                  | the hole in the vault is not looked through, or by night; the eight look alike    | the vault's stone; the path starts at the hole; hints 1 to 3; trying all eight takes half a minute |
| 2   | The inner door (6)                    | taken for a riddle; the player searches the bunkhouse, or goes back into the dark | its stone; the notice; chapter 4's text; hint 1 names the small door and the crane                 |
| 3   | The roof (6)                          | "closed" by eye, but some cells are open; or a new house was built elsewhere      | the slate lists what is missing; hint 1: look up inside; the task names the old house              |
| 4   | The first night of the small ones (9) | the bowl refuses rest and the player does not see from where                      | the refusal names light and wall; eyes in the dark; hint 3 gives a ring that always works          |
| 4b  | Midnight (9)                          | no log at hand, the wood lies in the dark                                         | any log, also one from the house; a death or the day lights the bowl again; hint 2                 |
| 5   | The yard's count (4)                  | the lamps in the gate's floor are not seen as the pattern                         | as built in the trial: the well's stone, the three hints                                           |
| 6   | The sword before the yard (4)         | "a tool is no weapon" is understood, the sword is not found in the list           | the lesson names it with the workbench                                                             |
| 7   | The fallen wall in the pit (6)        | the glow is not seen by day, or no way down is found                              | the stone at the edge; hints 2 and 3; digging from above works                                     |
| 8   | The small door (6)                    | no torch left; the cup is not seen                                                | the stone hangs over the cup; the torch of the last cup below can be taken                         |
| 9   | The asking lever (7)                  | levers are set, nothing happens, the lever at the yard's end is forgotten         | the slate; hint 3                                                                                  |
| 10  | Dusk before the Undercroft (5)        | the player waits at the stair instead of sleeping                                 | the notice at dusk; the lesson; the night now heals half                                           |
| 11  | The Dusk Door (13)                    | nobody takes their last light away                                                | the door's notices; Merrin's stone; the three hints                                                |
| 12  | The Gate Court (12)                   | lost again and again with stone                                                   | the lesson; the stone at the last post; chapter 8 wants the iron sword first                       |
| 13  | Stores (11)                           | food lies in two chests, three pieces each                                        | the task says one chest; hint 3                                                                    |
