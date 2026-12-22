# Story 3 storybook: The Second Hand

The complete written design of Story 3, before anything is built. Bound by `docs/design/guide.md`;
what exists is in `docs/design/catalogue.md`; the concept and why it was chosen:
`docs/story-3/concepts.md`. This file holds no coordinates, no story data and no templates.

- **State:** written, not yet reviewed (`docs/design/review-sheet.md`), nothing built.
- **Spoilers:** all of it. There is no spoiler rule for Story 3 (guide, decision 9).
- **For the review:** the puzzle solver gets only the parts headed "Player view" of section 4 and
  the texts of section 3; the parts headed "Solution", section 7 and the notes marked _Design note_
  are cut out first. Section 3 names puzzles only by their titles.
- **Numbers** that rest on rules not yet built are marked _assumed_.
- **Names.** Every place, person and creature name here is invented for this game. Tufthop,
  Bramblebuck, Snarlstump and Cragkeeper are the game's own.
- **Expected length**, as information only: three to four hours for a first play, the trial section 20
  to 30 minutes.

## 1. Overview

### The tale in short

1. The player wakes with empty hands beside a cold fire bowl on a shore. A slate stands there, and
   somebody the player never sees writes on it: the **Writer**. It pulled the player out of the
   water.
2. The Writer is far away and under stone. It cannot see; it feels the old works of the valley:
   plates, doors, lamps. It helps the player to live and to grow, and it asks for one thing: "There
   is a door under Karn Tor. I cannot open it from my side."
3. In the Old Works the player finds words cut into stone by an older, tired hand, signed **M.**:
   the keeper **Maren**. She says the Writer was shut in on purpose, and that it writes well.
4. Maren hid the key to the Tor "for eyes only", where the Writer cannot feel. The player finds
   it, forges iron, crosses the dark Quiet Hall below the Tor, where things live that cannot bear
   light, and passes the door that opens only in the dark.
5. Behind it are two levers and two voices. One lever lifts the bars: the Writer goes free, and
   Maren, who barred the door from inside and has slept there since, perhaps with it. The other
   drops the roof on the stair and shuts both in for good. No task says which. The valley after the
   choice is a different one.

**Why the player cares.** Somebody speaks to **this** player about what they just did, and saved
their life before the first word. The player owes the Writer something, likes it, and step by step
gets reasons to doubt it. Every place is also a piece of evidence for the last choice.

**What is true** (_Design note_, never said in one place). The Writer is the dark under the Tor, which
learned to count and to write on the keepers' slates. It never lies; it leaves things out. Maren was
the last keeper. She could not kill it, so she went in and barred the door behind her. Both tell the
truth as they see it: the Writer is lonely and wants out; where it goes, the things of the dark
follow. Whether freeing it is right is left to the player. Neither ending is a failure.

### The world in words

One generated world, hilly, trees normal, with caves and shaft chests, natural camps on. All story
places lie within about 330 blocks of the start. North is "up".

| Place                   | From the start             | What it needs from the land                                    |
| ----------------------- | -------------------------- | -------------------------------------------------------------- |
| **Lowfire** (start)     | 0                          | flat grass at a shore, sand and a lake bed with clay within 40 |
| **The Brow**            | 60 north                   | a hill at least 10 above Lowfire with an open top              |
| **The Stone Seat**      | 80 east of the Brow        | a rock or rise, open ground around                             |
| **Thorn Wood, Old Oak** | 90 west of the Brow        | the edge of a dense wood, flat ground for a camp               |
| **Thorn Heart**         | about 280 west             | deep in the same wood, flat                                    |
| **The Old Works**       | 150 to 220 north           | flat ground 60 wide; a hillside behind it on the north side    |
| **The Eight Stones**    | 70 north-west of the Works | an open hillside, seen from the Works' north wall              |
| **The Delve**           | 60 north-east of the Works | a hillside rising 10 within 12 blocks                          |
| **The Saddle**          | 70 north of the Works      | a low pass between two rises, flat for a camp                  |
| **Karn Tor**            | 130 north of the Works     | the highest bare peak near, at least 25 above the Works        |

No natural enemy camp may lie within 40 blocks of a story place (the site search checks it).

**What is seen from where** (sight ends at about 80 blocks, 100 for big things):

- From Lowfire: the shore, a broken boat in the sand, the Brow.
- From the Brow: three odd things. North, two lamps glow on a great gate (the Waygate of the Old
  Works). West, one huge old oak stands above the wood, and something glints at its foot. East, a
  thin tower of stone on a rock (the Stone Seat).
- From the Stone Seat: Lowfire, the Brow, the Works' east wall and a dark hole in a hill behind it
  (the Delve).
- From the Works' north wall: a ring of standing stones on a hillside (the Eight Stones), a row of
  dead lamp posts climbing north (the Tor road), the Saddle.
- From the Saddle: Karn Tor, bare and grey, a gate at its foot. From the Tor's top: the whole way
  back as a chain of places, at night as a chain of the player's own lights.

**What blocks the way.** Nothing blocks the land: the player can walk, dig and build everywhere
outside five closed places. Closed (protected, with their floors) are only: the Old Works inside
their wall, the fire bowls' plinths, the Tor Gate with the stair behind it, the Quiet Hall, the Bar
Room. What holds the player back elsewhere is danger and knowledge: a camp too strong for a stick,
a dark that bites, a key hidden for eyes only.

### The arc of tension

Calm waking and a first uneasy night; an open morning; a first fight that is lost and then won; the
Old Works with a fight and the first riddles; the turn of the tale in a quiet vault; a search with the
eyes; iron in a dark that bites; a calm stretch at home with the forge; a hard road up the Tor; the
Quiet Hall as the peak; then no fight at all, only two levers.

### The player's growth

- **Body:** 20 points of health at level 1, 32 at level 7 (_assumed_, catalogue section 16). Each
  level comes from a deed, and the last one before the Quiet Hall.
- **Arms:** stick and pick (helpless), antler spear or stone sword (fair against tier 1), iron
  sword (one cut kills what lives in the dark).
- **Light:** none; torches from a chest before they can be made; torches of their own; at the end
  the player lays a road of light through a hall.
- **Fire:** two old fire bowls; from level 4 their own campfire, carried along.
- **Knowledge:** two voices. The player learns to read both and to check each against the world.

### The rule of death (set here, as the owner asked)

The player wakes at the fire they last used, or at Lowfire, **with half of their full health and
without any food**: raw meat, cooked meat and salve moss in the inventory are gone. Tools,
weapons, torches, materials, the key and everything in chests stay. Enemies are healed; opened doors,
placed torches and solved puzzles stay.

- **Why it fits the story.** The Writer pulls the player back: "I pulled you back. It cost what you
  carried to eat. I cannot make something from nothing." Each death is one more thing owed.
- **Why it fits the play.** Survival means preparation (decision 3): a defeat costs the supply, so
  the player prepares again instead of running back in. Dying is no cure and no free way home: it
  costs the food. Nothing is lost that cannot be had again in a few minutes of hunting, and progress
  in the world stays, so the second try is easier. Food in a chest at home is safe: a reason for a
  home.
- Notice at waking: "The Writer pulled you back. Your food is gone."

### Fire

Fire heals (_assumed_: about 1 point per second, no enemy near). To keep food worth something:

- No fire can be set in a closed place (protection refuses it, as today).
- The campfire recipe opens at level 4. Before that there are two fixed fire bowls: Lowfire and the
  Waygate. A third stands behind the Tor Gate, a fourth in the Bar Room.
- Coal is scarce early: coal ore must be found, and burning logs to coal opens at level 3.

Whether this is enough is a question for the trial section.

## 2. Regions and places

### The Shore: Lowfire

- **Look.** A roofless keepers' house of stone at a sandy shore, a fire bowl before it, a slate beside
  the bowl. A small broken boat lies in the sand: the player's.
- **Play.** The calm place: wood from lone trees, Tufthops on the meadow, sand and clay at the water,
  stone under the grass. The player's base: bench, furnace, chest, later a roof.
- **Danger.** None by day. At night two Snarlstumps walk at the edge of Thorn Wood, 60 blocks west.
- **Secret.** The boat's locker under the sand (a chest: 6 planks, 2 cooked meat, 1 wooden axe) and
  its name board: "LARK". The slate answers once the player has found it.
- **Why return.** The slate changes after every deed. The chest keeps food safe from death. In one
  ending the home must be lit.

### The Brow and the Stone Seat

- **Look.** A bare hill with one slate on top; to the east a thin stone tower on a rock with a cold
  camp below it: a cairn, a ring of stones for a fire, a cut stone.
- **Play.** The two lookouts. The Stone Seat holds the first sketch: the map begins here.
- **Danger.** None. **Secret.** Maren's first camp: her stone is the first place where the second
  hand speaks of itself.
- **Why return.** To look: lamps and bridges the player has woken can be seen from here.

### Thorn Wood

- **Look.** Dense wood. At its edge one huge hollow oak, a keepers' box at its roots. Deeper, the
  Antler Glade (a clearing with Bramblebucks) and, far in, the Thorn Heart: six giant trees round a
  clearing.
- **Play.** Hunting (antlers for the spear, the best meat) and fights. The only place for heartwood.
- **Danger.** Three tier 1 Snarlstumps sleep at the Old Oak. Three of tier 2 hold the Thorn Heart.
- **Secret.** The Thorn Heart's chest: 2 salve moss, the strongest food, and 4 heartwood.
- **Why return.** Meat before every long trip.

### The Old Works

- **Look.** A walled keepers' yard of stone bricks, cut in two by a deep cleft. Front: the Waygate
  with two glowing lamps, the Count Yard with nine stone plates, a fire bowl. Across the cleft: five
  small works, each with a chimney, and the Lever House. Under the yard, behind a grate: a cellar.
  Slates everywhere; cut stones in corners where a slate does not stand.
- **Play.** Riddles: plates, lamps, levers, doors. One fight in the yard. Inside the wall nothing can
  be broken or built, except where a plate or a lamp cup takes something.
- **Danger.** Two tier 1 Snarlstumps in the Count Yard. The cellar is dark and not empty, but shut.
- **Secret.** The cut stones. A player who reads only slates never learns that there are two hands.
- **Why return.** The fire bowl at the Waygate; the bench in the mason's shed; the view north.

### The Eight Stones

- **Look.** Eight standing stones on an open hillside. Nothing else.
- **Play.** A place to look closely. **Danger.** None. **Secret.** What Maren hid.

### The Delve

- **Look.** A timbered hole in a hillside, a tunnel going down to a wide hall with iron in its walls.
  No light at all. Open land: the player may dig and build here.
- **Play.** Iron, and the first dark that bites: Murklings live here while it is dark.
- **Danger.** Murklings in every unlit stretch. **Secret.** A side gallery with Maren's second camp.
- **Why return.** More iron, by a way the player has lit once and for good.

### Karn Tor

- **Look.** A bare grey peak. On the road up: dead lamp posts, the Saddle with a camp. At the foot: the
  Tor Gate. Behind it: a stair down, a room with a fire bowl, the Quiet Hall (wide, pillared, black),
  the Dusk Door, the Bar Room with a window and two levers.
- **Play.** The hardest fight outdoors, then the peak of survival: a hall crossed from one island of
  light to the next.
- **Danger.** Three tier 2 Snarlstumps at the Saddle; Murklings in the Hall.
- **Secret.** The Tor's top can be climbed from outside at any time: the widest view, and Maren's
  third camp with her last stone before she went in.

## 3. Sections of play

In likely order. Sections 2, 3, 4 and the Stone Seat can be done in any order; so can 7 and 8.
"Slate" is the Writer, "stone" is Maren. Texts are drafts in simple English.

### Texts that frame the book

- **Blurb:** "Somebody writes to you. You have never seen them."
- **Ending of the book** (both choices): "You stood at the last door and chose. Nobody told you how.
  The valley is now what you made of it. Walk it, and read what is written."

| Chapter | Title          | Introduction                                                                                                         |
| ------- | -------------- | -------------------------------------------------------------------------------------------------------------------- |
| 1       | Awake          | "Sand, a cold fire bowl, a slate with fresh words. Somebody knows you are here."                                     |
| 2       | The valley     | "The Writer cannot come to you. It asks you to come to it, when you are strong enough. Look around first."           |
| 3       | The Old Works  | "The keepers' yard. The Writer knows every plate and lamp of it. It does not know what else is written here."        |
| 4       | Eyes only      | "The vault is empty. Somebody moved the key and hid it from the Writer. Not from you."                               |
| 5       | Iron           | "A stone at the Tor Gate says: beyond this door one cut must kill. Stone will not do."                               |
| 6       | Under Karn Tor | "The gate is open. Below it is a hall where no lamp has burned for years, and a door that the Writer calls its own." |
| 7       | Two levers     | "Two voices have told you what to do. Now nobody says anything."                                                     |

### Section 1: A cold fire

- **Wants, and what for.** The sun is low (the story starts in late afternoon). The player wants to
  know who writes, and wants a fire before dark, because the slate says so.
- **In the way.** Empty hands; no wood at the bowl; the nearest trees are a few lone ones along the
  shore, the many are in the wood to the west.
- **Does.** Breaks logs by hand, puts wood into the bowl (any log on the bowl's cup: the fire
  appears), finds the boat, perhaps its locker. Rests at the fire: morning. **Instead:** walks off
  into the dusk; nothing forbids it. West, at the wood's edge, two Snarlstumps stand at night; a
  player with empty hands meets them, runs or dies, and wakes at the bowl.
- **Costs and gives.** A few minutes. Gives a healing fire, a place to wake, the first answer, and
  the Writer's wish, which is the story's goal. Afterwards: the first night can be skipped.
- **State.** Level 1, 20 health, no weapon, no food (2 cooked meat if the locker was found), no light.
- **Map.** Nothing but the player's own place. **Pace.** Calm with a shiver; an open morning follows.

Slate at the bowl, first page:

> You are awake. Good. I pulled you out of the water. Do not thank me yet. Night is near. The bowl
> beside you burns if you feed it wood. Do not go into the wood tonight.

After the fire burns:

> Warm? I feel the bowl. I do not feel you. I cannot see at all. I feel old stones, plates, doors and
> lamps, and I count. Sleep. I will write in the morning.

In the morning:

> I am far from you and under stone. I cannot come up. There is a door under Karn Tor that I cannot
> open from my side. Will you walk to it one day? Not now. You would die. First find stone: it is
> under the grass. Then climb the hill behind you and look.

After the locker was opened: "Your boat was called Lark. I felt it break on my stones. I am sorry
for the boat."

Task **Feed the fire bowl**: "The bowl at the slate is cold. It burns if it gets wood." Hints: "Any
tree gives logs. Your hands are enough." / "Hold a log and use it on the bowl."

### Section 2: The Brow

- **Wants, and what for.** To see where they are, as the slate said; to find stone for tools.
- **In the way.** Nothing but a short climb. This section is the open morning.
- **Does.** Makes planks, a bench, a wooden pickaxe, digs stone. From the top sees three things:
  two lamps on a gate, a huge oak with a glint at its foot, a thin tower. Chooses. **Instead:** hunts
  Tufthops, follows the shore, finds a cave. All of it is useful later.
- **Costs and gives.** Gives the valley as a choice of three, and level 2 on the way (22 health;
  stone tools, stone sword, furnace, cooked meat). Afterwards: every place below can be tried.
- **State.** Level 1 to 2, 22 health, tools, raw meat perhaps, no light.
- **Map.** Still nothing. **Pace.** Calm; the first hard thing follows where the player chooses it.

Slate on the Brow:

> You stand on the Brow. I count your steps on the top stone. North are the Old Works: my lamps
> still burn on the gate. West is a keepers' box at the old oak; its lid lies on my stones. Take what
> is in it. I do not feel what stands around a thing. Above ground I never do.

Task **Look over the valley**: "The Writer says: climb the hill behind Lowfire and look." Hint: "The
slate on top names what you see."

### Section 3: The box at the Old Oak

- **Wants, and what for.** The glint: a box the Writer calls a gift. The Writer says what it holds
  only afterwards; the player goes because it glints and because it was offered.
- **In the way.** Three Snarlstumps asleep round the oak. A cut stone on the path, 20 blocks before
  it, the first of its kind:

  > Three stumps sleep at the oak. Not with a stick. Not with a pick. With a point or an edge, and
  > step back when they rear.

- **Preparation.** An edge: the stone sword (level 2; two stone and a stick). Or a point: the antler
  spear, for which a Bramblebuck must be run down in the Antler Glade. Meat, cooked at the furnace if
  the player has found coal.
- **Does.** Most players try it with the pickaxe first, are beaten or run (every Snarlstump is slower
  than the player), and come back armed. **Choices:** fight now and lose food by dying; craft first;
  come at the camp from the wood side and pull one stump at a time; build a pillar and strike from it;
  leave the box for later.
- **Costs and gives.** Costs health, perhaps a death and the food carried. Gives the box: 8 torches
  (they cannot be made before level 3), 3 cooked meat, 2 coal. Three heartwood from the stumps, which
  the iron sword will need. Afterwards: light for the Lamp Walk and for a first look into a cave.
- **State.** Level 2, 22 health; stone sword or spear after the first try; 2 to 4 cooked meat.
- **Map.** Nothing. **Pace.** Tension; the walk to the Works or back to the fire is calm.

Slate at Lowfire, once the player has stood at the box: "You have the box. Fire on sticks: the lamps
of the Works need it, and so will you. Was something standing around it? I am sorry. I told you I do
not feel them."

If the player died near the oak before: "You fell at the oak. I pulled you back. I did not know.
Something was written there, was it not? I cannot read what is cut in stone."

Task **Open the keepers' box**: "A box stands at the roots of the old oak, west of the Brow." Hints:
"Read the stone on the path." / "A sword needs two stone and a stick. A spear needs an antler."

### The Stone Seat (any time)

A calm side trip of five minutes, not a task. Under the tower: a cold camp and two stones.

> M. camped here. If a slate speaks to you, it is not me. I cut stone because it cannot feel stone.

The second stone is a sketch of the valley. Reading it puts three marks on the map: Lowfire, the Old
Works, Karn Tor. Notice: "You copy the old sketch."

A player who never comes here finds the same sketch at the Waygate, on the inner side of a pillar.

### Section 4: The Old Works, the Count Yard (trial section, part 1)

- **Wants, and what for.** The Writer's works: "the key to the Tor Gate lies in the Lever House, at
  the back". The player wants the key because the gate under the Tor is the door to the Writer's door.
- **In the way.** The Count Yard: a shut door at its far side, nine plates in the floor, two
  Snarlstumps walking between them.
- **Preparation.** A weapon; the fire bowl at the Waygate to heal and to wake at; a few blocks of
  anything.
- **Does.** Reads the slate. Fights the two stumps, or draws them out through the gate and away.
  Finds what the plates want (puzzle **The morning count**). **Instead:** walks round the Works'
  wall, sees the cleft, the five chimneys, the Delve's mouth, the Tor road: all open, all told below.
- **Costs and gives.** A fight (fair with sword or spear) and a thought. The door opens for good; the
  camp does not come back. Level 3: 24 health, and torches and coal from logs can be made, just when
  the next room is dark.
- **State.** Level 2 to 3, 22 to 24 health, stone sword or spear, 2 to 4 cooked meat, torches from the
  oak or none.
- **Map.** Three marks if a sketch was read. **Pace.** Tension, then a riddle; part 2 is calmer.

Slate at the Waygate:

> The Old Works. Keepers lived here and kept the lamps. The key to the Tor Gate lies in the Lever
> House, at the back. The yard door wants the morning count. Nine stood in the yard, some stayed in
> bed. I have forgotten who. I count feet. I do not count faces.

Slate in the yard, when a plate is pressed for the first time: "A foot on a plate. Or a stone. I
cannot tell which. That is a secret; keep it."

Task **Open the yard door**: "The door of the Count Yard is shut. The Writer has forgotten the
morning count." Hints in section 4.

### Section 5: The Lamp Walk and the grate (trial section, part 2)

- **Wants, and what for.** To cross the cleft: the Lever House stands on the far side.
- **In the way.** The bridge is not there. Three dead lamp cups stand along the walk. And the walk is
  roofed and dim.
- **Preparation.** Torches: from the oak's box, or made now (level 3): a furnace, logs burned to
  coal, sticks. The mason's shed in the yard has a bench.
- **Does.** Puts fire into the first cup: a span of stone grows over the cleft. Learns that a torch
  in the hand does nothing. Lights the second. The third cup has no place for a torch (puzzle **The
  third span**). On the way looks through a grate in the floor: a black cellar, and small quick
  things in it. A torch can be dropped into a cup below the grate; the things flee from its light and
  are gone. **Instead:** walks round the cleft outside the wall to the north side; the wall there has
  no gate, but the Delve, the Eight Stones and the Tor road lie open.
- **Costs and gives.** Two or three torches and some wood. Gives the far yard, the first sight of the
  Murklings in safety, and the rule the whole end rests on: placed light and the sun count, a torch in
  the hand does not.
- **State.** Level 3, 24 health, weapon, food as before, torches.
- **Pace.** A calm section with one shiver. The trial section ends at the Lever House door.

Slate at the walk:

> The walk over the cleft sleeps. Each span wakes when its lamp has fire. Put fire in the cup. Fire
> in your hand I cannot feel.

Slate at the grate: "Under this grate it is dark. Do not put your hand through. They are not mine.
They are what I was, before I learned to count."

Stone at the grate, low on the wall: "It learned from us. Light is the only wall that holds them. It
is the only wall that holds it. M."

Task **Cross the cleft**: "The bridge to the Lever House is asleep. Its lamps are cold." Hints in
section 4.

### Section 6: The Lever House

- **Wants, and what for.** The key in the vault.
- **In the way.** The vault door and five levers.
- **Does.** Walks the far yard, looks at the five works, solves **The works tell the truth**. The
  vault opens. It is empty. **Instead:** tries all positions of the levers; that works and takes a few
  minutes of dull pulling.
- **Costs and gives.** A thought and a walk. Gives no key, and the turn of the tale: the stone in
  the vault. A small chest beside it: 2 salve moss. Level 4: 26 health, and the campfire, the player's
  own fire to carry.
- **State.** Level 3 to 4, 24 to 26 health.
- **Pace.** Calm and strange. The search that follows is calm too, but outdoors and with the eyes.

Slate at the Lever House:

> Five levers for five works: wood, clay, stone, glass, iron. The vault opens when the levers tell
> the truth about the works. A lever up says: this work is still warm.

Stone in the vault:

> The key is not here. I took it. The Writer feels plates and levers and lamps. It does not see. So I
> hid the key for eyes only. My eye is in the north wall. Do not open the door under the Tor. What is
> behind it was shut in. It writes well. M.

Chest label (a small stone): "For whoever comes after me. Not for it."

Slate in the vault, after the vault opened:

> The vault is open and I feel no key in it. She moved it. Maren. The last keeper. She shut the door
> on me and went away. I did not ask to be shut in. Did she leave words? I cannot read stone. What do
> they say?

There is no way to answer. The slate at Lowfire now reads: "You know her name now. Ask yourself who
kept you alive."

Task **Open the vault**: "Five levers, five works. The vault wants the truth." Hints in section 4.

### Section 7: Eyes only

- **Wants, and what for.** The key, and to see what Maren thought worth hiding it for.
- **In the way.** Nothing but not knowing where. No mark, no arrow, no direction in any text.
- **Does.** Solves **Maren's eye**. **Instead:** a player who wandered north before may have seen
  the Eight Stones already; then the thought comes quicker, which is fine.
- **Costs and gives.** A search of ten minutes in open land. Gives the **Tor key**, Maren's longest
  stone, and level 5: 28 health; iron can be smelted and made into tools.
- **State.** Level 4 to 5, 26 to 28 health, own campfire.
- **Map.** A mark for the Eight Stones appears only after the key is found (it marks the cellar, a safe
  hole to come back to). **Pace.** Calm. The Delve or the Tor road follows: both hard.

Stone in the cellar, beside the chest with the key:

> You have eyes, so you are not it. Here is the key. I could not break it. I ask you not to use it. If
> you must see for yourself: the Hall below the Tor is dark and they are quick. One cut must kill.
> Stone will not do. Iron is in the Delve, east of the Works, and the Delve is theirs too.

Slate at Lowfire, once the player carries the key: "You carry something of mine. I feel its weight on
the bowl's stone. You found it without me. I am glad you have eyes. I am a little afraid of them."

Task **Find the key**: "Maren hid the key to the Tor Gate 'for eyes only'." Hints in section 4.

### Section 8: The Delve

- **Wants, and what for.** Iron for a sword of which one cut kills a Murkling: Maren's stone and the
  stone at the Tor Gate both say it, and a player who went into any dark place with a stone sword has
  felt it.
- **In the way.** A tunnel 40 blocks long and a hall, all black, with Murklings in every unlit part.
  In one place the tunnel floor has fallen in: a gap of five over a drop.
- **Preparation.** Torches, a dozen or more; food; a fire set at the mouth (level 4) to heal and to
  wake at; blocks for the gap.
- **Does.** Lays a line of torches down the tunnel. Murklings cannot step into placed light, so each
  torch wins ground for good. Between two lights the player chooses: torch in the hand (seeing) or
  sword in the hand (hitting). Bridges the gap in their own way. Mines iron in the lit hall.
  **Choices:** many torches and slow, or few and fast; dig a tunnel of their own from the hillside
  straight to the hall (it is dark too, and therefore theirs too); or skip the Delve: iron lies in
  every deep cave and ravine of the valley, without Murklings but unmarked, and natural shaft chests
  hold ingots.
- **Costs and gives.** Torches, food, health; perhaps a death. Gives iron ore (first find), level 6
  (30 health) and with it the **iron sword** (two ingots, two heartwood: the oak's stumps gave three).
- **State.** Level 5 to 6, 28 to 30 health, stone sword going in, iron sword coming out, 4 or more
  cooked meat, 12 or more torches.
- **Map.** A mark for the Delve from Maren's key stone. If the map's layers can be opened one by one,
  caves and ore appear from level 5 (section 10). **Pace.** Hard. A calm stretch at home follows.

Stone at the Delve's mouth: "Dark in here is not empty. Bring fire that stands. Fire in the hand shows
them to you and does not stop them."

Stone in the side gallery (Maren's second camp): "I tried to drive it out of the Delve with lamps.
Forty lamps. It waited in the Tor. It has time. I have not."

Slate at the Delve's mouth (an old one, half sunk): "The Delve. My small ones are in it. No. Not mine.
I said that already. Take fire."

Tasks: **Reach the ore hall** ("Iron lies at the end of the Delve. The way is dark."), **Forge an iron
sword** ("One cut must kill."). Hints: "A placed torch holds ground. Lay a line of them." / "Iron ore
needs a stone pickaxe, then a furnace and coal."

### Section 9: Home and the forge

- **Wants, and what for.** To get ready for the Tor: sword, meat, torches. And a place for it all.
- **In the way.** Nothing. This is the story's breath.
- **Does.** Smelts, forges the sword, hunts and cooks, fills a chest with meat (safe from death).
  Roofs Lowfire or builds a house of their own, in any form. **Instead:** goes for the Thorn Heart
  with the new sword (section 8, "Free play"), or looks for a natural shaft.
- **Costs and gives.** Time the player chooses. Gives the supply for the last trip and a home that
  the slate notices.
- **State.** Level 6, 30 health, iron sword, 6 to 10 cooked meat, 16 or more torches.
- **Pace.** Calm. The Tor road follows.

Slate at Lowfire, when the player carries an iron sword: "You carry iron. Maren carried iron too. I
never asked you to. I am not angry. Bring it. The Hall is not kind."

Slate at Lowfire, when most of the old house's roof cells are filled: "It is darker over your bed
now. A roof? Good. I like roofs. I have had one for a long time."

### Section 10: The Tor road and the gate

- **Wants, and what for.** To use the key.
- **In the way.** The Saddle: three tier 2 Snarlstumps on the road, between two rises. A stone before
  it: "Three old ones on the Saddle. Harder than the oak. There is a way round over the east scree:
  longer, steep, and you see them see you."
- **Preparation.** Iron sword, food, a fire set before the pass.
- **Does.** Fights (fair with iron and food, hard with stone), or takes the scree. Reaches the gate,
  uses the key. Behind it: a stair down, a room with a fire bowl, a slate and a stone, and the black
  mouth of the Quiet Hall. May climb the Tor's top from outside: the view, Maren's third camp.
- **Costs and gives.** The hardest fight outdoors, or a long way. Gives the gate (level 7: 32 health),
  the last fire, and both voices side by side for the first time.
- **State.** Level 6 to 7, 30 to 32 health, iron sword, 6 or more cooked meat, 16 or more torches.
- **Map.** Karn Tor is marked since the sketch. **Pace.** Hard, then a calm room. The peak follows.

Slate at the Tor Gate (outside): "My gate. You have the key; I feel it near. Nobody has stood here
since she did."

Stone at the Tor Gate (outside): "Beyond this gate one cut must kill, or they are on you. Stone will
not do. Better: turn round. M."

Slate in the fire room:

> The Quiet Hall. Fire stands only in the cups here; the floor takes none. Go from cup to cup. Between
> the cups it is theirs. At the far end is my door. It was made for me: it does not open to light.

Stone in the fire room:

> I crossed with nine torches and lit nine cups. I took them out again behind me, so that it could not
> follow my road. You see what that means for you. I am sorry. The last door opens for the dark only.
> That is how I know what is behind it.

Stone on the Tor's top (Maren's third camp):

> Tomorrow I go in and drop the bars from inside. Then it cannot open the door, and neither can I.
> Somebody must sit with it. If the bars are down when you come, I did it. Do not look for me.

Task **Open the Tor Gate**: "The key fits the gate at the foot of Karn Tor." Hint: "The road north of
the Works climbs to it. Read the stone before the pass."

### Section 11: The Quiet Hall and the Dusk Door

- **Wants, and what for.** The door at the far end, and the answer behind it.
- **In the way.** A hall 60 long, black, with Murklings. No torch stands on its floor, only in the old
  lamp cups: islands of light with dark between them. No fire can be set. At the end, the Dusk Door.
- **Preparation.** Everything: full health from the fire room, meat, torches, the iron sword.
- **Does.** Chooses a row: the middle is short with wide dark gaps, the side aisles are longer with
  more cups. Runs or fights across each gap, sets a torch in the next cup, breathes, eats, looks
  back at a road of their own lights. May go back to the fire at any time; the lit cups stay lit. At
  the end solves **The Dusk Door**.
- **Costs and gives.** Health and food, the "is it enough?" of the story. Gives the Bar Room. The
  Dusk Door stays open once passed.
- **State.** Level 7, 32 health, iron sword, 6 or more cooked meat going in.
- **Pace.** The peak. Then no enemy any more.

Slate at the Dusk Door: "My door. You are close. I can feel your feet on the last stones. Please."

Tasks: **Cross the Quiet Hall** ("From cup to cup. Between them it is theirs."), **Pass the Dusk
Door** ("The Writer's own door. It does not open to light."). Hints in section 4.

### Section 12: Two levers

- **Wants, and what for.** To know. And then to decide.
- **In the way.** Nothing. The room is lit by old glowing stone, with a fire bowl. A window of thick
  glass shows a dark chamber: the inside of the last door, heavy bars across it, a pack on the floor,
  a cold ring of stones. Nobody is to be seen. Left and right of the window: a lever each.
- **Does.** Reads. Looks. Pulls one. The first lever pulled counts; the other goes dead.
- **Gives.** The end of the book, and one of two valleys (section 8).

Slate at the right lever:

> The right lever lifts the bars. She is in there. She has slept a long time; I kept her as I kept
> you. Lift the bars and she walks out, and so do I. I never lied to you. Count what I gave you.

Stone at the left lever:

> The left lever drops the roof on the stair. Then nothing comes out, ever. Pull it. I knew this when
> I went in. Do not look for me. M.

Task **Decide**: "Two levers. Nobody will tell you which."

- **Right lever (open).** The bars are gone, the last door stands open. In the chamber: Maren's pack
  (a chest: her iron sword, 1 iron block) and a last stone:

  > Day three in here. It talks to me. It is not cruel. It is hungry for places without light. I am no
  > longer sure I was right. If you opened: keep your lamps lit.

  A stair grows from the Bar Room up to the Tor's top. At Lowfire a second fire burns beside the
  player's, and a fresh stone stands there: "I woke. I walked out past your fire while you were under
  the hill. Thank you. I am going home. Keep your lamps lit. M." Every slate in the valley reads:
  "Thank you. I will not write again. Outside I have no need of words." From now on Murklings are in
  the valley at night wherever it is dark around the story's places.

- **Left lever (seal).** Stone fills the stair behind the Dusk Door; the window goes black. The same
  stair grows up to the Tor's top. The dead lamp posts of the Tor road and every lamp of the Works
  burn. The Quiet Hall's cups stay lit and the Delve is empty of Murklings. The slates read, once:
  "You chose her. I do not hate you. It is dark here. Sit by the slate sometimes." Later they are
  blank. At the Stone Seat, under Maren's first stone, the old line now can be read to the end: "If
  you shut it in again, you did what I could not do twice. M."

### One rule for all slates

Every slate shows its own text for its place and, below it, **the Writer's newest word** (the same
on all slates). So a player who never walks back to Lowfire misses nothing that the story needs.
The Writer knows only what the old works can feel: where the player stood on old stone, what lamp
burns, what door opened, whether it is day, one thing the player carries. It never names a
direction with a distance, and it never sets a mark on the map.

## 4. Puzzles

Each has a "Player view" (all that can be seen, read or tried, in the order met) and, apart from it,
a "Solution". Hints are the quest book's three steps; the place gives the first help, a stone the
second. No puzzle can be spoiled for good: nothing a puzzle needs can be lost, every solved state
stays, and every text can be read again.

### Puzzle 1: The morning count (Count Yard)

**Player view.**

- Entering the Works, the player walks under the Waygate: an arch three wide and three deep. Its
  floor is nine big slabs, some pale, some dark. Nothing says that this matters.
- The slate at the gate (section 3): the yard door wants the morning count; nine stood in the yard,
  some stayed in bed; the Writer has forgotten who; it counts feet, not faces.
- The yard: nine stone plates in the floor, three by three, two steps apart. At the far side a door
  without a handle. Above the door nine small stones in a square, all dark.
- Stepping on a plate: one of the nine stones above the door glows, the one in the same place of the
  square. Stepping off: it goes dark. The slate in the yard then says that a foot and a stone feel
  the same.
- A block of any kind can be put on a plate and taken off again. Anywhere else in the yard the game
  says "This place is protected".
- With all nine plates pressed the door stays shut. With none, too.
- At the yard's well, on the side away from the door, a cut stone: "For those who forget: the count
  lies where we all walked, each morning, before we stood."

**If stuck.** Hints: "A stone at the well speaks of a place everybody walked over." / "Look at the
floor under the Waygate." / the solution in one sentence. The stumps of the yard do not come back
while the player thinks.

**Solution.** The gate's floor is the count: a pale slab is a keeper who stood, a dark one stayed in
bed. Gate and yard lie on one line, so the pattern is read as walked: no turning. The player presses
exactly the five plates that match the pale slabs (blocks, or blocks and their own feet). The door
opens and stays open. Pale against dark has two readings; the wrong one costs one more try. Trying
all cases is 512 and no way round.

### Teaching step: The third span (Lamp Walk)

Not a riddle; it shows the two rules of light. **Player view.** Three lamp cups along the walk. A
torch can be put into the first: a span of stone appears over the cleft, up to the second cup. A
torch held in the hand beside a cup does nothing. The second cup the same. The third cup sits under
a dome of glass; nothing can be put in. Above it is a shaft in the roof, shut by a stone lid; beside
it a lever. Slate: "The third lamp never needed fire. It wakes with the morning, if its eye is
open." By night, with the lid open, nothing happens, and the slate adds: "Is it night above? Then
the eye sees nothing."

**Solution.** The lever opens the lid; by day the sun falls on the cup and the last span appears. At
night the player waits or rests at the Waygate bowl. Once all three spans have stood, the bridge
stays for good, also at night and without the torches.

### Puzzle 2: The works tell the truth (Lever House)

**Player view.**

- The far yard holds five small works, each of its own material, each with a chimney: a sawpit
  (planks), a kiln (bricks), a mason's bench (stone bricks), a glass oven (glass), a forge (iron
  blocks).
- From the ground one can look up into each chimney's mouth. In some there is a glow, in others
  none. The glass oven's chimney has fallen; its stump is black.
- Behind the glass oven, low, a cut stone: "This oven never went cold. We could not put it out. Look
  under, not up."
- The Lever House: five levers in a row, each standing on a different block: planks, bricks, stone
  bricks, glass, iron. All are down. A vault door. The slate (section 3): five levers for five
  works; the vault opens when the levers tell the truth; a lever up says "this work is still warm".
- Levers can be moved as often as wanted. Nothing bad happens on a wrong setting.

**If stuck.** Hints: "Walk the yard. Each work has a chimney. Look into them." / "One chimney has
fallen. Read the stone behind that oven." / the solution in one sentence.

**Solution.** Warm are the kiln and the forge (a glow in the chimney) and the glass oven (a glow in
the fire hole under it, seen only from behind). Up: clay, glass, iron. Down: wood, stone. Trying all
32 settings works too and is duller than walking; nothing breaks by it.

### Puzzle 3: Maren's eye (vault, then the Eight Stones)

**Player view.**

- The stone in the empty vault (section 3): the Writer feels and does not see; the key is hidden
  "for eyes only"; "My eye is in the north wall."
- In the vault's north wall, at eye height, is a hole one block wide through a wall three blocks
  thick. Through it the player sees a piece of hillside and on it a ring of standing stones. Nothing
  else fits into the view.
- When the vault opened, a small door in the Works' north wall opened too.
- The ring, 70 blocks away: eight standing stones, each three blocks high, no sign in front of them,
  no chest, grass in the middle. Here the player may dig and build.
- On the back of one standing stone, turned away from the Works, a small cut stone: "Seven were cut
  by masons. One I set myself, with tired hands. Under it."
- Seven of the stones are of smooth cut blocks. One is of rough stone.

**If stuck.** Hints: "Maren's eye is a hole in the vault's north wall. Look through it." / "Walk to
what you saw. Go round every stone and read." / the solution in one sentence. The slates give no
help here, on purpose: "I cannot help you look. I am sorry."

**Solution.** The player digs under the rough standing stone and falls into a small cellar: a chest
with the Tor key, and Maren's stone. Digging anywhere inside the ring finds the cellar sooner or
later; a player who dug there by chance earlier has the key early, and the story allows for it
(the Tor Gate can be opened at any level; the chapters catch up).

### Puzzle 4: The Dusk Door (end of the Quiet Hall)

**Player view.**

- Read before, in the fire room: the Writer's "my door … does not open to light", Maren's "the last
  door opens for the dark only".
- The last lamp cup of the Hall stands four steps before a door without handle or keyhole.
- In the roof above the door is a shaft. By day a pale beam of daylight falls through it onto the
  door. By night there is none.
- Beside the door, a lever. An old keepers' plate under it: "The eye of the Hall. Shut at dusk."
- With a torch in the last cup the player stands safe, and the door stays shut.

**If stuck.** Hints: "Remember what both voices said about this door in the fire room." / "Two
lights fall on the door: yours and the sun's. The lever shuts the sun out." / the solution in one
sentence. Nothing can go wrong for good: the torch can be set again at once.

**Solution.** The door opens only while no light reaches it. The player shuts the shaft with the
lever (or comes at night), then takes their own torch out of the last cup: the last island of safety.
In the dark the door opens and the Murklings come. A few steps through the door lies the lit Bar
Room. From then on the door stays open.

### The last choice is no puzzle

There is nothing to solve at the two levers and no hint. The quest book's task has no hints.

## 5. Fights

Losses are _assumed_ from today's table (catalogue section 8) and must be measured again under the
new rules. "Badly prepared" = a tool in the hand, no food. "Well prepared" = the weapon named, two or
more cooked meat, stepping back from the wind-up.

| Fight                          | Purpose                                        | Enemy                       | Badly prepared                             | Well prepared                                  | Winning opens                       |
| ------------------------------ | ---------------------------------------------- | --------------------------- | ------------------------------------------ | ---------------------------------------------- | ----------------------------------- |
| Night walkers, wood's edge     | makes the first warning true; avoidable        | 2 Snarlstumps tier 1, night | death or flight                            | not meant to be fought                         | nothing; they are gone by day       |
| The Old Oak                    | the lesson: a tool is no weapon                | 3 tier 1                    | dies, or runs at half health               | spear or stone sword: loses 6 to 12 of 22      | the box (torches), 3 heartwood      |
| The Count Yard                 | clears the place of the first riddle           | 2 tier 1                    | likely death; warned by a stone            | loses 4 to 8 of 22                             | the plates; the camp stays gone     |
| The Delve                      | light as a weapon, first test                  | Murklings, as long as dark  | no torches: bitten out within a minute     | stone sword: 3 to 9 a dark stretch; iron: less | iron, and the tunnel for good       |
| The Saddle                     | the test of the iron sword; a real "or around" | 3 tier 2                    | stone sword, no food: loses about 18 of 30 | iron and food: loses about 8 of 30             | the short road; the camp stays gone |
| The Quiet Hall                 | the peak: is the supply enough?                | Murklings                   | turns back half way; the lit cups stay     | loses 12 to 18 of 32, eats two or three times  | the Dusk Door                       |
| The Thorn Heart (off the path) | a goal of the player's own                     | 3 tier 2                    | as the Saddle                              | as the Saddle                                  | salve moss, heartwood               |

- **Every fight can be read before:** a stone names number and strength ("Three stumps … not with a
  pick", "Two walk the yard", "Three old ones … harder than the oak").
- **After a defeat** the player wakes at a fire without food. What they do then is the point: hunt
  and cook, make the better weapon, set a fire nearer, or choose the way round.
- **Murklings** (_assumed_ numbers in section 10): no single one is dangerous; the dark stretch is.
  A stone sword needs two cuts, the iron sword one. That is the reason for iron.
- **Too easy for two?** Enemies do not grow with the group. If the trial shows the yard fight to be
  nothing for two players, camps get one more enemy per further player (a designer's tool, section
  10).

## 6. Building and crafting

No task of the book counts materials. Each crafted thing answers something the player has just felt:

| Thing                | The felt problem it solves                                                          |
| -------------------- | ----------------------------------------------------------------------------------- |
| Wooden pickaxe       | "stone is under the grass" and hands give none                                      |
| Stone sword / spear  | the oak (or the yard) was lost with a pickaxe                                       |
| Furnace, cooked meat | raw meat heals 2, cooked 6; death took the food                                     |
| Torches              | the Lamp Walk's cups; the box's eight are used up; the Delve                        |
| Chest                | death takes carried food; food in a chest is safe                                   |
| Campfire             | the two old bowls are far from the Delve and the Saddle                             |
| Iron pickaxe         | optional: faster mining in the Delve                                                |
| Iron sword           | a Murkling needs two cuts of stone and one of iron                                  |
| Emberglass (level 7) | a lamp block for house walls, where a torch cannot stand; needed in the open ending |

**Building, where the player decides:**

- **Lowfire.** A roofless stone house and free land. What the player builds is theirs to choose. The
  world notices two things, without ghost blocks: wood in the bowl, and "most of the roof is closed"
  (the slate answers; a small gain of XP).
- **The Delve.** The fallen floor: any bridge, a stair down and up, a tunnel round it. The line of
  torches is the player's own road, and it stays.
- **The Quiet Hall.** Which row of cups, how many, in which order: the player lays their road of
  light. Nothing else can be built there.
- **After the open ending.** "Keep your lamps lit": every dark corner near home is a place where
  Murklings stand at night. How to light house and yard is free, and the world answers at once.
- **Ways round.** A pillar at the oak, a wall against the night walkers, a tunnel of the player's own
  into the Delve's hall: all allowed.

## 7. Progress plan

Levels use the game's table (7 levels). Health per level is _assumed_ (+2 each).

| Level | Health | Usually reached at          | Opens                                                    | Felt as                                               |
| ----- | ------ | --------------------------- | -------------------------------------------------------- | ----------------------------------------------------- |
| 1     | 20     | start                       | planks, sticks, bench, wooden tools, chest, antler spear |                                                       |
| 2     | 22     | the Brow                    | stone tools, stone sword, furnace, cooked meat           | the weapon for the oak is possible                    |
| 3     | 24     | the yard door (or the box)  | coal from logs, torches                                  | the dark walk behind the door can be lit              |
| 4     | 26     | the vault                   | campfire, glass, bricks, stone bricks                    | a fire of one's own for the search and the Delve      |
| 5     | 28     | the key                     | iron ingot, iron tools                                   | Maren's stone has just said: iron                     |
| 6     | 30     | the ore hall and first iron | iron sword                                               | forged at once; the next Murkling falls at one cut    |
| 7     | 32     | the Tor Gate                | emberglass, iron block                                   | twelve more points than at the start, before the Hall |

**Where experience comes from** (draft values; they are tuned when built, by moving values, never
by adding tasks):

- Tasks of the book, larger for the later deeds: 15 (the bowl, the Brow) up to 50 (the Hall).
- First coal ore 20, first iron ore 40, first craft of each recipe 5 (as today).
- **Deeds outside the book**, 10 to 15 each, by a trigger that gives XP (a designer's tool): the
  boat's locker, the sketch, each of Maren's three camps, the yard and the Saddle beaten, the Thorn
  Heart, the Tor's top, the roof. A player who explores is up to one level ahead of one who does
  not; nobody needs these to reach level 7 before the Hall.
- After level 7 the Hall, the Dusk Door and the choice give no growth, only the end. This is said
  openly: the last level comes right before the peak, not after it.

**Expected state along the way** (a careful player; a careless one has two meat less and dies once
or twice before the Delve):

| Section              | Level | Health | Weapon               | Food carried     | Light                 | Fights                |
| -------------------- | ----- | ------ | -------------------- | ---------------- | --------------------- | --------------------- |
| 1 A cold fire        | 1     | 20     | none                 | 0 to 2 cooked    | none                  | none (night walkers)  |
| 2 The Brow           | 1–2   | 22     | pickaxe              | raw meat         | none                  | none                  |
| 3 The Old Oak        | 2     | 22     | spear or stone sword | 2 to 4 cooked    | 8 torches after       | 3 × tier 1            |
| 4 The Count Yard     | 2–3   | 24     | spear or stone sword | 2 to 4 cooked    | torches               | 2 × tier 1            |
| 5 The Lamp Walk      | 3     | 24     | same                 | same             | makes torches         | none                  |
| 6 The Lever House    | 3–4   | 26     | same                 | + 2 salve moss   | torches               | none                  |
| 7 Eyes only          | 4–5   | 28     | same                 | 4 cooked         | torches, own fire     | none                  |
| 8 The Delve          | 5–6   | 30     | stone, then iron     | 4 or more cooked | 12 or more torches    | Murklings             |
| 9 Home and the forge | 6     | 30     | iron sword           | 6 to 10 cooked   | 16 or more torches    | none (or Thorn Heart) |
| 10 The Tor road      | 6–7   | 32     | iron sword           | 6 or more cooked | 16 or more torches    | 3 × tier 2, or around |
| 11 The Quiet Hall    | 7     | 32     | iron sword           | 6 or more cooked | about 10 torches used | Murklings             |
| 12 Two levers        | 7     | 32     | iron sword           | what is left     | lit room              | none                  |

**Food.** Tufthops near Lowfire (1 raw meat each), Bramblebucks in the Antler Glade (3 each), cooked
at a furnace with coal. Salve moss only from the vault (2) and the Thorn Heart (2): the reserve for
the Hall. Natural chests never hold food.

**Fires.** Four fixed bowls: Lowfire, the Waygate, the Tor's fire room, the Bar Room. From level 4
the player's own campfire, anywhere outside the closed places. The player wakes at the fire used last.

## 8. Free play

What a player finds who leaves the main path:

- **The boat's locker** at Lowfire, and the Writer's answer to it.
- **Maren's three camps** (the Stone Seat, the Delve's side gallery, the Tor's top). Each has one
  stone. Together they are the best evidence for the last choice; none is needed to finish.
- **The Antler Glade:** Bramblebucks; the spear before any sword.
- **The Thorn Heart:** a tier 2 camp round a chest with salve moss and heartwood. No task leads
  there; the Writer once says: "Deep in the wood something of the keepers lies on my stones. I do not
  know what stands around it. You know how that goes."
- **The land itself:** caves and ravines with coal and iron, the unguarded mine shaft near the start,
  and beyond 176 blocks natural camps and shafts with a Cragkeeper and a rich chest (iron ingots
  without mining). The story never sends the player there and never forbids it.
- **Early arrivals.** Round the Works' wall to the Delve, the Eight Stones, the Saddle and the Tor
  Gate: all can be seen and tried from the first morning. The gate needs the key; the rest needs
  only courage. Each has its stone that says what waits.

**After the end.**

- _Opened:_ the valley has nights. Murklings stand in the dark around Lowfire, the Brow and the
  Works; the player's lamps are the wall. Maren's fire burns beside the player's. The Quiet Hall can
  be walked to the end, the chamber stands open.
- _Sealed:_ the lamps of the Tor road and the Works burn, seen from the Brow as a chain. No Murkling
  anywhere. The slates are blank.

## 9. Two players

Everything works alone. What changes by two, and the solo form of each shared element:

| Element           | By two                                                        | Alone                                         |
| ----------------- | ------------------------------------------------------------- | --------------------------------------------- |
| The morning count | players may stand on plates                                   | blocks on all five plates                     |
| Fights            | one draws the stumps, one strikes; about half the loss each   | step back from the wind-up; a pillar; food    |
| Dark stretches    | one carries the torch (sight), one the sword                  | switch between torch and sword; more cups lit |
| The Dusk Door     | one takes the torch out and holds the dark, one walks through | take the torch out and walk; four steps       |
| The last choice   | the first lever pulled counts for both; they must agree first | the player's own                              |
| Death             | each loses only their own food; a friend can share meat       | food in a chest                               |

- Slates say "you" and fit one or several. Task XP goes to all; first finds and crafts to the one
  who does them.
- A solved puzzle, an opened door and a lit cup hold for everyone and for good.
- The key is used up at the gate and opens it for all. If its carrier leaves the room for good, the
  chest in the cellar holds it again (it is a story chest whose key returns while the gate is shut
  and nobody present carries it: named as a need in section 10).

## 10. New mechanics needed

### From the puzzle package (decision 5), all really used

| Part                 | What the player experiences                                      | Where                                                           |
| -------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------- |
| Pressure plate       | a plate feels a foot or a block                                  | Count Yard                                                      |
| Appearing blocks     | spans, stairs, bars, a lid, lamps and a second fire appear or go | Lamp Walk, shafts, Bar Room, both endings, the fire in the bowl |
| Light as a condition | placed fire and the sun count, a torch in the hand does not      | Lamp Walk , Dusk Door, cups of the Hall                         |
| Lever                | a switch that stays                                              | Lamp Walk lid, Lever House, Dusk Door shaft, the last choice    |
| Door                 | opens on a condition, never shuts on a player                    | yard door, vault, north door, Dusk Door                         |
| Key                  | one named item, used up at its door                              | Tor key at the Tor Gate                                         |

### The rules of Story 3 (decisions 2 and 3), as used here

Health per level; slow healing outside; fire that heals; the rule of death of section 1 (food lost,
half health); enemies that exist only while a named place is dark, also underground (the Delve, the
Works' cellar, the Quiet Hall, and after the open ending the land round three places at night).

### One further mechanic: the Murkling

- **What the player experiences.** Small, quick shapes in the dark. They never step onto a cell
  that placed light or the sun reaches. In the dark they are faster than a walking player, so
  running is no answer; light is. When a light is set, those caught in it flee and are gone.
- **Where.** The grate (shown, safe), the Delve (tested), the Quiet Hall (the peak), the Dusk Door
  (the twist: giving up light), the valley after the open ending.
- **Why the story needs it.** The Writer is "what is left when the lamps go out"; the story's last
  third is about light as the only wall. A Snarlstump that is merely absent in light would fight at
  the edge of a torch like anywhere else: slower than the player, stopped by a pillar. Only an
  enemy that light itself stops makes each placed torch a gain and each dark gap a decision.
- **Smallest version that is enough.** One creature with one behaviour and one simple look (a low
  dark shape with two pale eyes). _Assumed:_ 8 health, a bite of 3 after a short wind-up, speed 5.0
  (walk 4.3, sprint 5.6), up to six awake around a player, back 20 s after a kill while the place is
  dark, no drops. It exists only in places the story names, at light below 4. No pack tactics, no
  other attack, no second kind.

### The second further mechanic: not used

The slot stays free for what the trial section shows to be missing. Considered and dropped: figures
that speak (the slates and stones are the voices), a shield, a Cragkeeper placed by the story.

### Designer's tools the story assumes

Not new things to learn for the player; the gap list reads such tools as free. If the owner counts
them as mechanics, this list is the place to cut.

| Tool                                                   | Used for                        | Without it                                           |
| ------------------------------------------------------ | ------------------------------- | ---------------------------------------------------- |
| Protection lets named cells through for placing        | plates, lamp cups               | no puzzle in a closed place: needed                  |
| A fire bowl that is a fixed campfire in a closed place | the four bowls                  | needed                                               |
| Condition "this camp is beaten"                        | yard, oak and Saddle stay empty | camps return after 5 minutes during a riddle: needed |
| A trigger that gives XP                                | deeds outside the book          | explorers do not grow; the story still works         |
| Condition "at least n of these cells are filled"       | the roof at Lowfire             | the slate's roof line is dropped                     |
| Map: two more mark symbols; layers opened one by one   | section "The map" below         | one symbol; caves and ore come with the whole radar  |
| The rule of death as a story option                    | section 1                       | needed                                               |
| A lost key returns to its chest                        | rooms: the carrier leaves       | the Tor Gate could stay shut for a room: needed      |
| One more enemy per further player in a camp            | only if the trial shows it      | fights are easy for two                              |
| A start in the middle of the story with a given state  | the trial section               | needed for the trial only                            |

### The map, and from when

| From                                   | The map shows                                     | Earned by                          |
| -------------------------------------- | ------------------------------------------------- | ---------------------------------- |
| the start                              | the player, their fire, closed places as outlines |                                    |
| a sketch stone (Stone Seat or Waygate) | marks for Lowfire, the Old Works, Karn Tor        | finding and reading Maren's sketch |
| the box at the oak                     | enemy camps near the player (layer)               | the first fight won                |
| the key found                          | marks for the Eight Stones' cellar and the Delve  | Maren's stone names them           |
| level 5                                | caves and ore veins (layer)                       | iron is wanted now                 |
| the Tor Gate                           | nothing new: the Hall is on no map                |                                    |

No task has a direction or a mark of its own. The tracked task shows its name only. If layers
cannot be opened one by one, the whole radar comes at level 5 and the camps layer is dropped.

## 11. The trial section

**"The Old Works by day": sections 4 and 5**, from the Waygate to the door of the Lever House.
About 20 to 30 minutes. It is built and played first.

- **Start.** Morning, at the Waygate's fire bowl. Level 2, 22 health, a wooden pickaxe and a wooden
  axe, 2 cooked meat, no weapon, no torches. The land round the Works is there: trees, stone under
  the grass, Tufthops on a meadow, coal in a rock face. The oak and its box are not part of the
  trial, so the torches must be made.
- **A slate for the trial only**, in place of the first three sections: "You are awake. Good. I
  pulled you out of the water and carried you here; do not ask how. I am far away and under stone. I
  feel plates, doors and lamps. I cannot see. Behind this yard lies a key that I need you to find."
- **Exploring.** The yard, the well, the gate's floor, the mason's shed with a bench, the wall and
  the cleft from outside, the grate; and the land for wood, stone, coal and meat.
- **A fight that matters.** The two Snarlstumps of the Count Yard. With the pickaxe it is lost: the
  stone at the gate says so ("Two stumps walk the yard. Not with a pick."). The player makes a
  stone sword (level 2 allows it) and comes back. Until they win, the plates cannot be worked in
  peace.
- **Crafting with a purpose.** The sword for the yard; then a furnace, coal from logs, sticks and
  torches for the lamp cups. Meat cooked for the second try.
- **One puzzle.** The morning count; then the teaching step of the third span.
- **A level-up that is felt.** Opening the yard door gives level 3: two more points of health at
  once, and torches can be made, in front of a dim walk with cold lamps.
- **The end.** The player crosses the cleft and stands at the Lever House. The trial's last stone is
  the one at the grate ("Light is the only wall that holds them. It is the only wall that holds
  it."), so that the second hand is met before the trial ends.
- **What the trial is to show.** Whether the two voices carry in few simple words. Whether food
  matters with a healing bowl at the gate. Whether losing the food on death hurts in the right
  measure. Whether "blocks only on plates and in cups" is understood. Whether the first puzzle is a
  thought and not a search.
- **Engine it needs** (smallest set): health per level, slow healing, the healing bowl, the rule of
  death; plate, appearing blocks, light as a condition, lever, door; protection with named cells;
  "camp beaten". The Murklings behind the grate are wanted but can be left out of the trial: then
  the grate shows only dark, and the two texts stand alone.

## 12. Guideline check

| Principle (guide)                | Carried by                                                                                              |
| -------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 1 Exploring an open world        | the Brow's three sights; early arrivals round the Works; Maren's camps; section 8                       |
| 2 Goals: what, and what for      | the Writer's wish from the first morning; every task follows a text that gives its reason               |
| 3 Places and chests after fights | the box behind the oak; the far yard behind the Count Yard; the Thorn Heart; the gate behind the Saddle |
| 4 Winning fights                 | the oak (lost, then won); the Saddle (or around); stones that name strength; death costs the supply     |
| 5 Mining and building freely     | Lowfire; the Delve's gap and road of torches; the lamps after the open ending                           |
| 6 Effort without tedium          | no counted materials; effort is a lost fight, a search with the eyes, a dark gap, a choice              |
| 7 Crafting for an advantage      | the table of section 6: each thing answers a felt problem                                               |
| 8 Levelling up                   | section 7: each level at a deed, with health and a recipe needed at once; the last before the peak      |
| 9 Surviving                      | death takes food; four bowls; no fire in closed places; the Delve; the Quiet Hall                       |
| 10 Puzzles                       | section 4: each joins a slate's half and a stone's half, or two rules of light                          |
| 11 A small frame story           | section 1; the vault; the two levers; two different valleys                                             |
| 12 The map that grows            | the sketch stones; marks only from stones; layers by deeds                                              |
| 13 Everything together           | the Delve (light, fight, food, building, iron, a level); the Quiet Hall                                 |

**The weakest: principle 5, building freely.** The story gives reasons to mine and craft, but only
one building has a use that the world answers during the story (the road of torches); the home at
Lowfire is wanted for its chest and its fire, and its form does nothing until the open ending. A
player who seals the door never needs to build a wall. This is said, not hidden; the free second
mechanic could go here if the trial shows the lack.

**Second weakest: principle 4 in its variety.** There are only Snarlstumps and Murklings, and every
Snarlstump can be outrun. The fights mean something through what they guard and what a defeat
costs, not through their kinds.

**Rules of the guide.** _Any order:_ section 8, "Early arrivals", and each puzzle's solution.
_Never stuck:_ the key cannot be lost, solved states stay, torches and food can always be made
again. _Alone and by two:_ section 9. _Show, test, twist:_ plates and levers are shown at the yard
and the walk before the Lever House tests them and the last room twists them; light is shown at the
bowl and the walk, tested in the Delve, twisted at the Dusk Door; the two voices are shown as
harmless warnings, tested in the vault, twisted at the levers. _Help in steps:_ place, stone, quest
book. _Only real promises:_ the Writer knows only what a flag knows; the one thing it "does" beyond
the kit, pulling the player back, is the rule of death.

## 13. Walked through as a player who has not read it

Done once by the author before the review. Spots where the next wish was unclear, and the repair:

1. **A player who never returns to Lowfire** would miss the Writer's turn after the vault. Repair:
   every slate carries the newest word (section 3, "One rule for all slates").
2. **North first, with empty hands:** the yard's stumps had no warning. Repair: a stone at the
   Waygate names them, and the bowl there heals.
3. **A player who never reads cut stones** would meet the second hand nowhere. Repair: the vault's
   stone stands alone in an empty room on the main way, and the first puzzle's second help is a stone.
4. **After the box,** nothing said what the torches were for. Repair: the slate's line about the
   lamps of the Works.
5. **After the empty vault,** the way out to the north was missing. Repair: the small north door.
6. **After the key,** two wishes pull apart (the gate, or iron first). Kept on purpose: both are
   allowed, and the stones at the Saddle and the gate tell what each costs.
7. **In the Hall,** a player who dies loses food and may feel sent back to hunt for nothing. Repair:
   lit cups stay lit, so each try starts further in, and the fire room is the place to wake.
8. **The choice** could feel like a quiz with a right answer. Repair: Maren's last stone inside the
   chamber and the Writer's last words make clear that both were honest; both valleys can be played.

## 14. Open points for the review and the owner

- The texts carry the story. They are drafts; the trial section tests two slates and three stones.
- All fight and Hall numbers are assumed until the new rules are built and measured.
- The carried campfire may still make food unimportant outdoors; the trial watches for it.
- Whether designer's tools count against "at most two further mechanics" is the owner's call
  (gap list, open point 2). The story needs five of them (section 10).
- "Open disputes" of the review are recorded here once there are any.
