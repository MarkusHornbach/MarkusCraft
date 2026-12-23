# Gap list: the owner's guidelines against the game

What `docs/design/guide.md` asks for, what the game can do today (`docs/design/catalogue.md`), what is
missing and the **smallest** addition that closes the gap. State: December 2026.

- **Size:** S = a few hours inside another part; M = one implementation session; L = several sessions.
  Rough, without a plan. "Story 3 only" additions are per-story options (decision 4).
- **Covered?** _Yes_ = a decision already allows it. _Kit_ = no new thing for the player, only a tool for
  the designer; this list assumes that such tools do not count against "at most two further
  mechanics". _Mechanic_ = would use one of the two.

## The most important gaps

| #   | Gap                                                                                                                               | Why first                                                                   |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| G1  | **Death costs nothing and heals fully.** With slow healing, dying becomes the cheapest cure                                       | it cancels decision 3 as soon as that is built                              |
| G2  | Health per level, slow healing and the healing campfire do not exist; every fight number changes with them                        | decisions 2 and 3 rest on them; fights must be measured again               |
| G3  | **No puzzle can be built today**: no lock, no switch, no reaction of the world except text                                        | the storybook's puzzles all wait for the puzzle package                     |
| G4  | **Darkness does nothing** (closed by Trial 1d: `Story.dark`), and story enemies stand only within 8 blocks of the natural surface | "danger in the dark" and any dungeon with enemies are impossible            |
| G5  | Protection forbids everything, also torches, fires and puzzle blocks                                                              | puzzles need closed places in which the player still places the right thing |
| G6  | Building tasks show every cell as a ghost block, build and hunt tasks always show their target                                    | the game gives away the solution                                            |
| G7  | Radar is all or nothing                                                                                                           | the map cannot grow with progress                                           |
| G8  | XP only from tasks, first finds and first crafts                                                                                  | who explores or fights off the list does not grow                           |

**After Trial 1** (December 2026): G1, G2 and G4 are closed for Story 3. G5 is closed (open cells). G3 is closed in part: plate, appearing blocks and closed
fighting grounds exist; lever, key, a door that shuts again and light as a condition do not. G6 holds for build and hunt tasks only; Story 3 uses
flag tasks. G7 and G8 are open. The text below is the state before the trial.

**New gaps from the revision of Story 3** (`docs/story-3/revision-3.md`); sizes and uses: storybook, section 10.

| #   | Gap                                                                           | Smallest addition                                                                 | Size     | Covered?                    |
| --- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | -------- | --------------------------- |
| G9  | The world does not notice a home: no roof, no "a chest stands here", no store | three conditions: covered columns, a block kind in an area, food in a chest there | S–M each | Kit                         |
| G10 | Sleep only skips the night                                                    | half of full health at any fire, all of it where a condition holds                | S        | Yes (owner, 2026-12-23)     |
| G11 | A death does not say why; two notices at once hide each other                 | a lesson by cause, notices one after the other                                    | S–M      | Yes (owner, 2026-12-23)     |
| G12 | Unbreakable blocks from a chest are lost when set wrongly                     | a set keepers' lamp can be taken up again                                         | S        | Kit                         |
| G13 | Long ways home in the last third                                              | the fire road between old bowls                                                   | M        | Mechanic: the second of two |
| G14 | No test player that skips the signs                                           | the skimmer                                                                       | M        | Kit                         |
| G15 | A dark place is there from the start and by day, also on roofs and trees      | dark places on a flag, by night only, only where one can walk to                  | M        | Kit                         |
| G16 | A sleep always lasts until morning                                            | one sleep that ends at midnight, and the bowl goes out                            | S–M      | Kit                         |
| G17 | A recipe locked by the story names a level that cannot be reached             | "later in the story"                                                              | S        | Kit                         |
| G18 | Rooms lack most of what Story 3 is made of (list: storybook, section 10)      | all of it: the first half is built for two (owner, review 3)                      | L        | Kit                         |

## Guideline by guideline

### Exploring an open, varied world

- **Today:** large worlds with hills, woods, lakes, caves, ravines, shafts; up to 64 own buildings.
- **Missing:** variety. One tree kind, no biomes, no rare material, caves without content, few things
  worth finding that the story did not place. **Sight ends at 128 blocks** (normal setting), in haze from about
  77: a far tower cannot call the player.
- **Smallest addition:** none in the engine: the storybook places small sights and secrets, about one
  a minute of walking, and the site search takes a world with contrast. Kit, S per building.
  Landmarks drawn beyond the view distance (a few story buildings as simple far shapes): Kit, M; until then
  sights lie within about 80 blocks.
- **Larger:** biomes or cave rooms need a new terrain generator: L, not covered, not proposed.

### Goals: what, and what for

- **Today:** chapters, tasks, descriptions, signs, an ending.
- **Missing:** optional goals in the book; a task that depends on a choice.
- **Smallest addition:** none needed. Optional goals can be told by signs and rewarded by chests. An
  "optional" task mark in the book would be Kit, M.

### Reaching places and chests, often after a fight

- **Today:** buildings, camps, chests with fixed contents.
- **Missing:** a locked chest; a chest that opens after a fight; enemies inside deep buildings (G4); "this
  camp is beaten" as a condition (only a hunt task that counts any enemy of the kind).
- **Smallest addition:** chest and door share the lock of the puzzle package: Yes, S on top of it. Condition
  "camp beaten": Kit, S to M.

### Winning fights

- **Today:** two enemies with two strengths, three weapons, a measured table of outcomes.
- **Missing:** variety, and a reason not to run: every enemy is slower than the player and stops at a
  pillar two blocks high. The Cragkeeper cannot be placed by a story. In the simulated fights its lunge
  almost never happens (0.0 per fight), because the player stays close.
- **Smallest addition:** let a story place a Cragkeeper in a chamber of its own: Kit, M. One new enemy kind
  (for example one of the dark, see G4): Mechanic, L.

### Mining and building freely

- **Today:** complete freedom outside protected areas.
- **Missing:** the world does not notice free building. A condition knows only exact cells with one exact
  block; "a roof over the bed place" or "any wall" cannot be asked.
- **Smallest addition:** conditions "this cell is any solid block" and "at least n of these cells are filled":
  Kit, S. With light as a condition, "make this place bright" becomes a free building goal: Yes.

### Effort

- **Today:** distance, fights, amounts.
- **Missing:** nothing in the engine beyond G1 to G4. This is a matter of the storybook.

### Gaining experience, crafting, levelling up

- **Today:** seven levels, XP by tasks, own unlock table per story, recipes at stations.
- **Missing:** health per level (G2); XP for a secret found, a camp beaten, a place reached (G8); a level table
  per story; more than three weapons.
- **Smallest addition:** health per level as a story option: Yes, M (the hearts on screen, saves, rooms, the
  fight numbers). A trigger that gives XP: Kit, S to M; it covers exploring and fights in one. Own level
  table: Kit, S; only if the storybook needs more than seven levels.

### Surviving: food, health, darkness

- **Today:** four ways to lose health, three foods, campfire as a start point, light.
- **Missing:** everything that makes a supply matter: slow healing, healing fire (G2), a price of death (G1),
  danger in the dark (G4).
- **Smallest addition:**
  - Healing options per story: slower return, fire that heals when no enemy is near: Yes, M with the
    level health.
  - Death: a new rule is needed. **The storybook sets it** (owner, 2026-12-22): it states what death costs and
    why this fits the story; the balance role reviews it. Default until then: the player wakes at the
    campfire with half health and keeps everything. S, belongs to decision 3.
  - Darkness: a story camp that is there only while its place is dark: M (at night alone it works today, by a
    flag). Read as part of decision 3
    ("dangerous for some enemies"), so not one of the two mechanics; a new creature would be.
  - Story camps at the marker's own height, so that they work in cellars and dungeons: Kit, S to M.
- **Trap:** a campfire can be carried and set anywhere. If it heals fully in seconds, food is again only
  decoration. Options: slower healing, only one lit fire, no fire in some areas. To be tried in the trial
  section.

### Puzzles

- **Today:** a socket that wants one block, signs that change, order by flags, a hidden cellar.
- **Missing:** all of the package (G3), and closed places with exceptions (G5).
- **Smallest addition:** in this order:

  | Element                                                                            | Size | Covered |
  | ---------------------------------------------------------------------------------- | ---- | ------- |
  | Blocks that appear or vanish on a condition (a door in its simplest form)          | M    | Yes     |
  | Lever                                                                              | S–M  | Yes     |
  | Door with its own look; key as an item; lock for doors and chests                  | M    | Yes     |
  | Light as a condition (placed light and sun, not the torch in the hand)             | S–M  | Yes     |
  | Pressure plate (player, creature or block)                                         | M    | Yes     |
  | Protection that lets named cells or blocks through                                 | S    | Kit     |
  | Ghost blocks and count off for a task; target off for a task                       | S    | Kit     |
  | Reset of a puzzle that was spoiled (blocks return on a flag: the appearing blocks) | S    | Yes     |

- All of it also has to work in rooms, in the save and for the story test player. That is the larger half
  of the work: plan the package as its own series, about three sessions (L).

### A small frame story

- **Today:** signs that change, chapter texts, one-line notices.
- **Missing:** nobody to meet; the world does not change by events; no sound.
- **Smallest addition:** appearing blocks also change the world for the tale (a rebuilt bridge, a lit window): Yes.
  A figure that stands somewhere and speaks: Mechanic, L; only if the tale depends on it.

### The map as an aid controlled by progress

- **Today:** one unlock for the whole radar; marks by task or flag; the marks appear on any condition of
  progress.
- **Missing:** layers one by one (G7); marks of different look; own notes; guests see the story marks only
  with their own radar rules.
- **Smallest addition:** a story decides per map layer when it appears (flag, level, task): Kit, S to M. Two or
  three more mark symbols: Kit, S.

### Playable alone and by two

- **Today:** every story works in a room; what one player does counts for all.
- **Missing:** a condition on two players at two places; enemies scaled to the group.
- **Smallest addition:** none. Two pressure plates or two sockets do it; alone a block on the plate replaces the
  second player. Scaled enemies: Kit, S, only if the trial shows fights too easy for two.

## Candidates for the two further mechanics

None is proposed yet: the storybook must need it first. In the order of what they would give:

1. **An enemy of the dark** (new look and behaviour, weak or away in light). Gives fights, darkness and light a
   common purpose.
2. **A carried shield or armour** as a craft goal against damage. Gives crafting and levels a second line beside
   weapons. Owner's decision 2 ("more damage only from better weapons") does not speak against it.
3. **A figure that speaks.** Helps the tale, not the play.

## Contradictions and open points

Found while checking the brief against the game. The first is settled in the storybook; the second
needs the owner before the engine work starts, the storybook can begin without it.

1. **Death (G1).** Decision 3 is not complete without it. The storybook must set the rule (owner, 2026-12-22).
2. **What counts as a mechanic?** This list reads it as: something new the player must learn. Designer's
   tools (marked _Kit_) are free. If the owner counts them too, two are used up at once.
3. **"Clearly shorter than planned" and "no fixed play time".** Both hold: the length is not a goal, but a
   storybook still states the expected length, so that nobody is surprised.
4. **The trial section needs its engine first.** Decision 8 puts a trial of 20 to 30 minutes before the rest.
   It needs at least G1, G2 and the first two puzzle elements. Order: storybook, review, small engine part,
   trial, rest.
5. **Reviewers cannot feel fun.** Agents find missing reasons, contradictions and tedium; whether a fight or a
   riddle is fun only the trial shows. The review lowers the risk, it does not replace the trial.
6. **More health makes fights easier.** Up to 12 more points at level 7 mean that a tier 2 camp costs a
   smaller share. Late fights need more enemies or higher strength, else levelling removes the thrill.
7. **The measured player is a machine** that never gets lost or bored, and that waits until it is healed. With
   slow healing it must learn to eat and to go to a fire; before that the pacing report says nothing about
   Story 3.
