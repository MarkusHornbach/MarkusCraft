# Element catalogue: what a designer can use

Everything a storybook can be made of, seen from the player's side. Read `docs/design/guide.md`
first (why), then this file (with what). You do not need the source code. If something is not
in here, treat it as impossible and say so in the storybook.

- **Numbers.** Tables between `table:` marks are written by `npx vite-node scripts/designTables.ts`
  from the game's own tables and checked by a test: never edit them by hand. Numbers in the text
  were read from the code or measured in December 2026.
- **Two rule sets.** The catalogue describes the game **as it is today**. Story 3 gets some rules
  of its own that are decided but **not built**; they are in section 16, and only there.
- **Units.** One unit is one block, a cube a player steps up by jumping. Height is `y`; the sea is
  at y 48, the world is 128 high. Health is in points: 4 points are one heart. "s" is seconds.
- **Directions.** North is −z, east is +x.
- **Words.** _Storybook_: the complete written design of a story, before it is built (its parts:
  `docs/design/review-sheet.md`). _Adventure_: the game's normal mode with its own task book, no story.
  _Tier_: strength of an enemy, 1 or 2. _Flag_: a fact the story remembers. _Marker_: a named cell in a
  building. _Socket_: an empty cell that waits for a certain block. _Building site_: the cells of an open
  building task. _Tracked task_: the one task shown at the top of the screen. _Wind-up_: the pause before a
  hit in which the player can react. _Seed_: the number a world grows from. _Gap list_:
  `docs/design/gaps.md`.

Contents: 1 the player · 2 terrain · 3 blocks and materials · 4 recipes and stations · 5 levels and
XP · 6 weapons · 7 creatures and camps · 8 fights: who wins · 9 health, food, death · 10 light and
night · 11 campfire · 12 caves, shafts, loot · 13 the story kit · 14 map and radar · 15 rooms ·
16 allowed for Story 3, not built · 17 what the game cannot do today

## 1. The player

<!-- table:body -->

| Rule                              | Value                                           |
| --------------------------------- | ----------------------------------------------- |
| Full health                       | 20 points (5 hearts)                            |
| Health returns by itself          | 1 point per 2 s, from 5 s after the last damage |
| Fall                              | 4 blocks free, then 1 point per block           |
| Under water                       | 20 s of breath, then 2 points per 2 s           |
| Eating one piece                  | 1.2 s of holding the button                     |
| Walk / sprint / swim              | 4.3 / 5.6 / 2.2 blocks per s                    |
| Reach for blocks and chests       | 5 blocks                                        |
| Station works within              | 5 blocks                                        |
| Inventory                         | 36 slots, 9 of them the bar                     |
| Chest                             | 27 slots                                        |
| Smelting                          | 2 s per craft                                   |
| Held torch                        | light 12                                        |
| No natural enemy camp within      | 176 blocks of the start                         |
| Tier 2 camps from                 | 304 blocks of the start                         |
| Creatures of a camp appear within | 48 blocks                                       |

<!-- /table -->

- 100 blocks are 23 s of walking or 18 s of sprinting on open ground; hills, water and woods cost
  about a third more. Sprinting costs nothing. A jump clears one block up and a
  gap of about three.
- **The player can dig and build almost everywhere**, from the first minute, with any solid block.
  So a cliff, a gap, a wall or a river is never an obstacle by itself: it is a choice between a
  way and some work. Only a protected area (section 13) stops digging and building.
- A story starts with empty hands. The inventory keeps everything through death.
- **Good for:** open problems with several solutions. **Limit:** jumping puzzles and "you cannot
  get up there" work only inside protected areas.

## 2. Terrain

A story picks one generated world (a seed) and puts its own buildings into it. The options:

| Option  | Values                                     | What the player sees                                             |
| ------- | ------------------------------------------ | ---------------------------------------------------------------- |
| Terrain | flat, balanced, hilly                      | plains only; plains with hills; half plains, half hills and rock |
| Trees   | none, few, normal, many                    | about 63 % open grass with few, 37 % with normal, none with many |
| Base    | without caves; caves; caves + shaft chests | the last one (generator 4) has everything in this file           |

Measured shares of the land (three worlds): flat 94 % plains; balanced 76 % plains, 3 % high land
(above y 68), 1 % bare rock; hilly 50 % plains, 10 % high land, 4 % bare rock. In all of them about a
third of the map is water and about 14 % beach.

**Land types that exist:** open meadow, light and dense wood (one tree kind, trunks of 4 to 6 logs),
beach, lake and sea, hill, bare rock (above about y 80 or on steep slopes), ravine (64 to 80 long, 3
to 7 wide, floor at y 14 to 24), cave entrance, mine shaft.

- **How far one sees:** 128 blocks with the normal setting, and from about 77 on things fade into the
  haze; beyond that there is nothing, also from a mountain and also a light at night. (A slider allows 32
  to 256.) Creatures show from 48 blocks. **A thing that must be seen from a place lies within about 80
  blocks of it, 100 if it is big.** Longer ways need a chain of sights, or a sign or a map mark.
- **Good for:** landmarks, by contrast: a tower on the one bare peak, a hut in a clearing, an island.
  A hill hides what lies behind it: a surprise at the top.
- **Combines with:** templates (section 13), which supply the variety the terrain lacks.
- **Limits:** no biomes, no snow, desert, swamp, lava, flowers or weather. Two woods look the same.
  A place is only special if the story builds something there. The seed is searched to fit the
  storybook: name what a place needs ("a hill above y 75 next to a lake, 150 to 250 from the
  start"), never exact coordinates. Two or three needs per place are
  usually found; ten at once are not.

## 3. Blocks and materials

| Material                                      | Where the player finds it                                            | Work                                      |
| --------------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------- |
| Log                                           | every tree                                                           | by hand from the start; 4 to 6 a tree     |
| Dirt, grass                                   | the surface                                                          | by hand; the first building block         |
| Stone                                         | 3 or 4 blocks under grass; bare on peaks and in every cave           | needs any pickaxe                         |
| Sand                                          | beaches, shallow water                                               | by hand                                   |
| Clay                                          | patches in lake beds, under at least 2 blocks of water               | by hand, holding the breath               |
| Coal ore                                      | in stone, also high in hills; often visible in cave walls            | any pickaxe; about 1 block in 80 of stone |
| Iron ore                                      | in deep stone only, below sea level; caves, ravines and deep digging | stone pickaxe; about 1 block in 170       |
| Raw meat, tuft, antler, heartwood, salve moss | dropped by creatures (section 7)                                     | hunting and fighting                      |

Veins hold 3 to 10 ore blocks. The heights:

<!-- table:ores -->

| Ore      | Lowest y | Highest y |
| -------- | -------- | --------- |
| Coal ore | 12       | 110       |
| Iron ore | 4        | 44        |

<!-- /table -->

Break times, tools and yields:

<!-- table:blocks -->

| Block           | Hand s | Tool    | Wood / stone / iron s | Yields only with         | Yields            | Light |
| --------------- | ------ | ------- | --------------------- | ------------------------ | ----------------- | ----- |
| Grass           | 0.7    | shovel  | 0.35 / 0.18 / 0.09    | nothing                  | 1 Grass           | –     |
| Dirt            | 0.6    | shovel  | 0.3 / 0.15 / 0.08     | nothing                  | 1 Dirt            | –     |
| Stone           | 3      | pickaxe | 1.5 / 0.75 / 0.38     | wooden pickaxe or better | 1 Stone           | –     |
| Sand            | 0.6    | shovel  | 0.3 / 0.15 / 0.08     | nothing                  | 1 Sand            | –     |
| Log             | 2      | axe     | 1 / 0.5 / 0.25        | nothing                  | 1 Log             | –     |
| Leaves          | 0.25   | –       | –                     | nothing                  | 1 Leaves          | –     |
| Planks          | 1.5    | axe     | 0.75 / 0.38 / 0.19    | nothing                  | 1 Planks          | –     |
| Bricks          | 3      | pickaxe | 1.5 / 0.75 / 0.38     | nothing                  | 1 Bricks          | –     |
| Glass           | 0.4    | –       | –                     | nothing                  | 1 Glass           | –     |
| Coal ore        | 3.5    | pickaxe | 1.75 / 0.88 / 0.44    | wooden pickaxe or better | 1 Coal            | –     |
| Iron ore        | 4.5    | pickaxe | 2.25 / 1.13 / 0.56    | stone pickaxe or better  | 1 Iron ore        | –     |
| Clay            | 0.8    | shovel  | 0.4 / 0.2 / 0.1       | nothing                  | 1 Clay            | –     |
| Workbench       | 1.5    | axe     | 0.75 / 0.38 / 0.19    | nothing                  | 1 Workbench       | –     |
| Furnace         | 3      | pickaxe | 1.5 / 0.75 / 0.38     | nothing                  | 1 Furnace         | –     |
| Stone bricks    | 3      | pickaxe | 1.5 / 0.75 / 0.38     | nothing                  | 1 Stone bricks    | –     |
| Iron block      | 5      | pickaxe | 2.5 / 1.25 / 0.63     | nothing                  | 1 Iron block      | –     |
| Torch           | 0      | –       | –                     | nothing                  | 1 Torch           | 14    |
| Chest           | 1.5    | axe     | 0.75 / 0.38 / 0.19    | nothing                  | 1 Chest           | –     |
| Tuft block      | 0.6    | –       | –                     | nothing                  | 1 Tuft block      | –     |
| Heartwood block | 1.5    | axe     | 0.75 / 0.38 / 0.19    | nothing                  | 1 Heartwood block | –     |
| Emberglass      | 0.4    | –       | –                     | nothing                  | 1 Emberglass      | 14    |
| Campfire        | 1.5    | –       | –                     | nothing                  | 1 Campfire        | 13    |

<!-- /table -->

Without the right tool a gated block still breaks, but gives nothing. Leaves give a leaf block.
Tools never wear out. A stack holds 99 (tools, weapons 1).

- **Coal needs no mining:** 2 logs burn to 1 coal. **Glass** needs sand and coal, **bricks** clay
  and coal, **stone bricks** only stone.
- **For decoration and orders of the story:** planks, bricks, stone bricks, glass, iron block, tuft
  block, heartwood block, emberglass.
- **Good for:** a material is a reason to go somewhere: iron means going down, sand and clay mean a
  shore, heartwood means a won fight, salve moss means the hardest fight.
- **Limits:** iron is the only valuable ore. Nothing is rare above it. Collecting more than about 20
  of one thing is work, not play (guide, principle 6).

Blocks only a story can put into the world; no player and no tool breaks them:

<!-- table:fixed-blocks -->

| Unbreakable building block | Light |
| -------------------------- | ----- |
| Wardstone                  | –     |
| Wardstone bricks           | –     |
| Glowing wardstone          | 10    |
| Inscribed stone            | –     |
| Sign board                 | –     |
| Stone plate                | –     |
| Slate                      | –     |
| Keepers' lamp              | –     |
| Burning keepers' lamp      | 12    |

<!-- /table -->

If a chest gives them to the player, the player can place them, but never take them back: a wrongly
placed one is lost for good. So never use them as the one piece a puzzle needs; take a block that can
be broken and made again.

## 4. Recipes and stations

"Station" means the block must stand within reach; several players can share it. A crafted item is
there at once; furnace crafts take 2 s each. There are no other stations.

<!-- table:recipes -->

| Id  | Makes             | From                            | Station   |
| --- | ----------------- | ------------------------------- | --------- |
| 1   | 4 Planks          | 1 Log                           | none      |
| 2   | 4 Stick           | 2 Planks                        | none      |
| 3   | 1 Workbench       | 4 Planks                        | none      |
| 4   | 1 Wooden pickaxe  | 3 Planks + 2 Stick              | workbench |
| 5   | 1 Wooden axe      | 3 Planks + 2 Stick              | workbench |
| 6   | 1 Wooden shovel   | 1 Planks + 2 Stick              | workbench |
| 7   | 1 Stone pickaxe   | 3 Stone + 2 Stick               | workbench |
| 8   | 1 Stone axe       | 3 Stone + 2 Stick               | workbench |
| 9   | 1 Stone shovel    | 1 Stone + 2 Stick               | workbench |
| 10  | 1 Furnace         | 8 Stone                         | workbench |
| 11  | 1 Coal            | 2 Log                           | furnace   |
| 12  | 1 Iron ingot      | 1 Iron ore + 1 Coal             | furnace   |
| 13  | 1 Iron pickaxe    | 3 Iron ingot + 2 Stick          | workbench |
| 14  | 1 Iron axe        | 3 Iron ingot + 2 Stick          | workbench |
| 15  | 1 Iron shovel     | 1 Iron ingot + 2 Stick          | workbench |
| 16  | 4 Stone bricks    | 4 Stone                         | workbench |
| 17  | 2 Glass           | 2 Sand + 1 Coal                 | furnace   |
| 18  | 2 Bricks          | 2 Clay + 1 Coal                 | furnace   |
| 19  | 1 Iron block      | 9 Iron ingot                    | workbench |
| 20  | 4 Torch           | 1 Stick + 1 Coal                | none      |
| 21  | 1 Chest           | 8 Planks                        | workbench |
| 22  | 1 Antler spear    | 2 Stick + 1 Antler              | workbench |
| 23  | 2 Cooked meat     | 2 Raw meat + 1 Coal             | furnace   |
| 24  | 1 Tuft block      | 4 Tuft                          | none      |
| 25  | 1 Heartwood block | 4 Heartwood                     | none      |
| 26  | 1 Stone sword     | 2 Stone + 1 Stick               | workbench |
| 27  | 1 Iron sword      | 2 Iron ingot + 2 Heartwood      | workbench |
| 28  | 4 Emberglass      | 4 Glass + 1 Iron ingot + 2 Coal | furnace   |
| 29  | 1 Campfire        | 3 Log + 3 Stone + 1 Coal        | none      |

<!-- /table -->

- A story has **its own unlock table**: each recipe opens at a level or with a story task. What it does
  not name opens at level 7.
- A better pickaxe only digs faster: no block needs the iron one. The real steps are the wooden (stone,
  coal), the stone (iron ore) and the swords.
- **Good for:** an unlock right before the place where it helps. A locked recipe shows its level in
  the recipe list, so the player can look forward to it.
- **Limits:** a story cannot add recipes or items without new code. No recipe needs a key item.

## 5. Levels and XP

<!-- table:levels -->

| Level              | 1   | 2   | 3   | 4   | 5   | 6   | 7   |
| ------------------ | --- | --- | --- | --- | --- | --- | --- |
| XP needed in total | 0   | 50  | 125 | 190 | 270 | 370 | 460 |

XP besides tasks: first Coal ore 20, first Iron ore 40, first craft of each recipe 5.

<!-- /table -->

- A **task** gives the XP the story writes for it; everyone in a room gets it. First finds and first
  crafts go to the player who does them.
- **A level-up today gives only recipes** (and the map, if the story ties it to a level). Not more
  health, not more damage.
- **Good for:** steering when better gear is possible. The story decides the pace by its task XP.
- **Limits:** no XP for fights, chests, exploring, mining or building outside of tasks. The level
  table is fixed; 460 XP is the top. A player who explores without tasks does not grow.

## 6. Weapons

<!-- table:weapons -->

| Held         | Damage | Cooldown s | Damage per s | Reach (blocks) |
| ------------ | ------ | ---------- | ------------ | -------------- |
| Hand         | 1      | 0.4        | 2.5          | 2.5            |
| Any tool     | 2      | 0.5        | 4.0          | 2.5            |
| Antler spear | 5      | 0.7        | 7.1          | 3.5            |
| Stone sword  | 6      | 0.65       | 9.2          | 3              |
| Iron sword   | 8      | 0.65       | 12.3         | 3              |

<!-- /table -->

- **Spear or sword?** The spear (one antler, two sticks) reaches farther and is weaker. It fits a
  careful player before the first sword. The stone sword needs only stone and a stick.
- **The iron sword is the last step** and needs iron and heartwood: a mining trip and a won fight.
- A tool is a poor weapon; the hand is none.
- **Limits:** no bow, no throwing, no shield, no armour, no enchanting. Weapons do not wear out.
  Only three real weapons exist: a story has at most three "I am stronger now" moments from them.

## 7. Creatures and camps

### Animals (they never fight back)

<!-- table:animals -->

| Animal      | Health | Group | Flees within | Flee speed | Drops each            | Back after min |
| ----------- | ------ | ----- | ------------ | ---------- | --------------------- | -------------- |
| Tufthop     | 4      | 3–5   | 4            | 3.6        | 1 Raw meat + 4 Tuft   | 2              |
| Bramblebuck | 10     | 2–3   | 9            | 4.8        | 3 Raw meat + 1 Antler | 3              |

<!-- /table -->

Tufthops graze on open meadows; one group always lives near the start. Bramblebucks live at the
edge of woods and run early: only a sprinting player catches them.

### Enemies

<!-- table:enemies -->

| Enemy              | Health | Group | Slam damage | Wind-up s | Lunge damage | Notices within | Chase speed | Drops each   | Back after min |
| ------------------ | ------ | ----- | ----------- | --------- | ------------ | -------------- | ----------- | ------------ | -------------- |
| Snarlstump, tier 1 | 27     | 2–3   | 2           | 0.85      | –            | 10             | 3.4         | 1 Heartwood  | 5              |
| Snarlstump, tier 2 | 40     | 2–3   | 2           | 0.85      | –            | 12             | 3.8         | 2 Heartwood  | 5              |
| Cragkeeper, tier 1 | 170    | 1–1   | 4           | 0.9       | 6            | 8              | 3           | 1 Salve moss | 10             |
| Cragkeeper, tier 2 | 200    | 1–1   | 4           | 1         | 7            | 8              | 3.3         | 2 Salve moss | 10             |

<!-- /table -->

**Snarlstump.** Lives in camps on open, flat ground. It hits only from close by: it stands still,
rears back (the wind-up), then slams. A player who steps back during the wind-up takes nothing. The
whole camp joins a fight, but the slams come one after another. It gives up 24 blocks from its camp,
or when it loses sight; then it has full health again.

**Cragkeeper.** One in the chamber at the bottom of a mine shaft (section 12), next to the chest. It
never leaves the chamber. Besides the slam it has a lunge at a player 2.5 to 5.5 blocks away: aim is
fixed at the start of the telegraph, so a step to the side avoids it; afterwards it is dazed. It is
the only boss-like enemy.

**Where natural camps are** (a story can switch all of them off together, animals and
Cragkeepers too; the shafts and their chests stay, and there is no meat but from its own camps):

- ring 0, up to 176 blocks from the start: no enemies;
- ring 1, 176 to 304: tier 1; the nearest camp is usually about 200 away;
- ring 2, from 304: tier 2; the nearest usually 305 to 330 away;
- Cragkeepers in every shaft from ring 1 on (caves + shaft chests base only).

**Story camps** (section 13) can stand anywhere, also near the start, with a chosen tier and count.

- **What all enemies do not do:** they do not break blocks, open anything, climb more than one block,
  swim or shoot. Every enemy is slower than a walking player, so running away always works. A player
  on a pillar two blocks high is out of a Snarlstump's reach and can often still hit it. Night and
  darkness change nothing about them (the Murkling, below, lives by nothing else).
- **Good for:** guarding a place the player wants; a camp on the short way with a longer safe way.
- **Murkling** (built for Story 3, Trial 1d; no table, it is no camp): in dark areas the story names, 1 to 6 awake, 8
  health, one bite of 3 every half second in the dark, none in light of 8 or more (by day also daylight). 4, 7, 9 dark
  steps at a sprint cost 3, 6, 9. Placed torches drive it off. How to use it: `docs/story-kit.md`, "Dark areas".
- **Limits:** three enemy kinds. No ranged enemy, no patrol, no attack on a base, no ambush by
  trigger except a camp that appears when a flag is set.

## 8. Fights: who wins

Each cell: **median health lost / share of fights that end in death**, from 100 simulated fights at
20 points of health and today's rules. "Attentive" steps back from the wind-ups, with a human
reaction time; "careless" only hits. Real players lie between the two, a beginner near careless.

<!-- table:fights -->

| Fight                         | Weapon       | Attentive     | Attentive, 2 cooked meat | Careless      | Seconds if won |
| ----------------------------- | ------------ | ------------- | ------------------------ | ------------- | -------------- |
| One Snarlstump, tier 1        | hand         | 40 % / 0 %    | 40 % / 0 %               | 60 % / 0 %    | 12             |
| One Snarlstump, tier 1        | any tool     | 20 % / 0 %    | 20 % / 0 %               | 40 % / 0 %    | 8              |
| One Snarlstump, tier 1        | antler spear | 10 % / 0 %    | 10 % / 0 %               | 20 % / 0 %    | 4              |
| One Snarlstump, tier 1        | stone sword  | 10 % / 0 %    | 10 % / 0 %               | 10 % / 0 %    | 3              |
| One Snarlstump, tier 1        | iron sword   | 10 % / 0 %    | 10 % / 0 %               | 10 % / 0 %    | 3              |
| Snarlstump camp (2–3), tier 1 | hand         | 100 % / 74 %  | 90 % / 45 %              | 100 % / 100 % | 28             |
| Snarlstump camp (2–3), tier 1 | any tool     | 100 % / 53 %  | 50 % / 37 %              | 100 % / 100 % | 17             |
| Snarlstump camp (2–3), tier 1 | antler spear | 40 % / 5 %    | 40 % / 0 %               | 80 % / 48 %   | 10             |
| Snarlstump camp (2–3), tier 1 | stone sword  | 30 % / 1 %    | 30 % / 0 %               | 60 % / 31 %   | 8              |
| Snarlstump camp (2–3), tier 1 | iron sword   | 20 % / 1 %    | 20 % / 0 %               | 40 % / 8 %    | 7              |
| Snarlstump camp (2–3), tier 2 | hand         | 100 % / 78 %  | 100 % / 57 %             | 100 % / 100 % | –              |
| Snarlstump camp (2–3), tier 2 | any tool     | 100 % / 79 %  | 100 % / 53 %             | 100 % / 100 % | 25             |
| Snarlstump camp (2–3), tier 2 | antler spear | 60 % / 20 %   | 40 % / 5 %               | 100 % / 61 %  | 12             |
| Snarlstump camp (2–3), tier 2 | stone sword  | 50 % / 13 %   | 40 % / 0 %               | 90 % / 48 %   | 10             |
| Snarlstump camp (2–3), tier 2 | iron sword   | 40 % / 4 %    | 40 % / 0 %               | 50 % / 27 %   | 8              |
| Cragkeeper, tier 1            | antler spear | 100 % / 90 %  | 100 % / 54 %             | 100 % / 100 % | 24             |
| Cragkeeper, tier 1            | stone sword  | 75 % / 25 %   | 50 % / 0 %               | 100 % / 100 % | 19             |
| Cragkeeper, tier 1            | iron sword   | 40 % / 1 %    | 40 % / 0 %               | 100 % / 100 % | 14             |
| Cragkeeper, tier 2            | antler spear | 100 % / 100 % | 100 % / 74 %             | 100 % / 100 % | –              |
| Cragkeeper, tier 2            | stone sword  | 100 % / 81 %  | 60 % / 6 %               | 100 % / 100 % | 22             |
| Cragkeeper, tier 2            | iron sword   | 55 % / 5 %    | 40 % / 0 %               | 100 % / 100 % | 16             |

<!-- /table -->

Read it like this:

- **Hand or tool against a camp:** deadly. Say so to the player before the fight, by a sign or by the
  enemy's look, or give a way around.
- **Tier 1 camp:** fair with spear or stone sword, comfortable with the iron sword.
- **Tier 2 camp:** hard with a stone sword, fair with an iron sword.
- **Cragkeeper:** only for the iron sword, or a stone sword with food. By hand or with a tool every fight
  ends in death.
- **One single tier 1 Snarlstump** is a good first fight with any gear.
- **Two pieces of cooked meat** are the difference between risk and safety. That is the value of food. The
  careless player of the table never eats, so for a beginner food helps only if they think of it.
- The table does not know a second player: two players roughly halve the time and the damage each.
- More health (section 16) makes every fight easier. The table must be run again once it is built. Until
  then: the loss in points stays about the same. A tier 1 camp with a stone sword costs an attentive player
  about 6 points and a careless one 12, whatever the full health is.

## 9. Health, food, death (today's rules)

<!-- table:food -->

| Food        | Heals (points) | Stack |
| ----------- | -------------- | ----- |
| Raw meat    | 2              | 99    |
| Cooked meat | 6              | 99    |
| Salve moss  | 12             | 16    |

<!-- /table -->

- Health comes back by itself: from 1 point to full in about 43 s without damage. So today nobody
  needs food outside a fight, and a damaged player only waits.
- Eating works during a fight, but the player stands almost still for it. It does not work at full
  health. There is no hunger.
- **Death costs nothing today:** the player keeps items and XP and starts again with full health at
  the bound campfire, or else at the story's start. Enemies have full health again. The only price is
  the way back.
- Falls hurt from the fifth block on; 24 blocks kill. Water under the landing place saves.
- **Good for:** a long way back makes a fight count; a campfire before the fight makes it fair.

## 10. Light and night

A day lasts 12 minutes, a night 6. A story chooses the start time; time then runs on.

| Light source                | Level | Note                                                                  |
| --------------------------- | ----- | --------------------------------------------------------------------- |
| Torch, emberglass           | 14    | light falls by 1 per block                                            |
| Campfire                    | 13    |                                                                       |
| Glowing wardstone           | 10    | unbreakable                                                           |
| Torch or emberglass in hand | 12    | only on that player's screen; nothing in the world counts it as light |

- Torch and sword cannot be used at once: only the item in the hand gives light. In a dark fight the player
  chooses, or lights the place first.
- Daylight falls into an opening and fades by 1 per block, to nothing after 15; at night none comes in.
- In a cave without light the player sees almost nothing (there is a brightness setting). Outside at
  night one can still find the way.
- **Good for:** mood, the wish for torches, a lit window that shows through the haze at night, "follow the lights".
- **Limits:** darkness is a matter of sight, but in the dark areas a story names (Murklings, section on enemies). No story condition
  can ask for light. A torch can be placed on top of a solid block only, not on walls.

## 11. Campfire

3 logs, 3 stone, 1 coal; no station. The player can take it along and put it down anywhere outside
protected areas.

- **Using it** makes it the place where the player starts again after death (only one at a time).
- **At night**, if no enemy is after the player and the last damage is 10 s ago, using it skips to
  morning. In a room everyone must rest at once.
- **It does not heal today.** A story can switch campfires off.
- **Good for:** a base before a hard place; the end of a day's trip.
- **Limits:** breaking it ends the binding. No other camp things (tent, bed) exist.

## 12. Caves, shafts, loot

- **Caves:** tunnels 3 to 5 wide, many with an open entrance in the hillside, going down to y 16 to 30;
  now and then a wider chamber; dark; coal and iron in the walls. Often one or two entrances within a
  walk of a minute or two.
- **Ravines:** about one in every second square of 256 blocks; ore in plain sight, a deadly fall.
- **Mine shafts:** a timber frame at the surface, a lit spiral stair, a stone-brick chamber (7 × 7 × 3) at
  y 10 to 14 with a chest. One near the start (24 to 128 blocks), without a guard; others about
  every 160 to 200 blocks, each with a Cragkeeper from ring 1 on.
- **Caves are empty:** no enemies, no chests, no buildings. Only a shaft has a chest.

What a natural chest holds (weights: how often an entry is drawn):

<!-- table:loot -->

| Chest                | Item         | Count | Weight |
| -------------------- | ------------ | ----- | ------ |
| starter (3–4 stacks) | Torch        | 4–8   | 1      |
| starter (3–4 stacks) | Coal         | 2–6   | 1      |
| starter (3–4 stacks) | Stick        | 1–3   | 1      |
| starter (3–4 stacks) | Planks       | 8–16  | 1      |
| rich (4–6 stacks)    | Torch        | 8–16  | 3      |
| rich (4–6 stacks)    | Coal         | 6–12  | 3      |
| rich (4–6 stacks)    | Iron ingot   | 2–5   | 2      |
| rich (4–6 stacks)    | Glass        | 4–12  | 2      |
| rich (4–6 stacks)    | Stone bricks | 8–16  | 2      |
| rich (4–6 stacks)    | Bricks       | 4–12  | 1      |
| rich (4–6 stacks)    | Iron block   | 1     | 0.5    |

<!-- /table -->

- **Good for:** a side trip with a sure reward; iron without mining (2 to 5 ingots).
- **Limits:** the story cannot change natural caves, shafts or their loot; it can only build its own
  places over them. Natural chests never hold weapons, tools or food.

## 13. The story kit

<!-- table:limits -->

| Story element                         | At most                       |
| ------------------------------------- | ----------------------------- |
| Template (building)                   | 64 × 48 high × 64             |
| Block kinds / markers in one template | 32 / 32                       |
| Placed templates                      | 64                            |
| Areas                                 | 64                            |
| Triggers                              | 256                           |
| Notice of a trigger                   | 80 characters                 |
| Signs                                 | 64                            |
| Text of one sign page                 | 8 lines of 48, 280 characters |
| Pages of one sign (one shows)         | 128                           |
| Story chests                          | 16                            |
| Story camps                           | 16                            |
| Map marks                             | 32                            |
| Chapter introduction, ending          | 400 characters                |
| Task description                      | 200 characters                |
| Task hints                            | 3, each 200 characters        |
| Ghost cubes of a building site        | 64, seen within 32 blocks     |
| Protection around a closed wall       | 5 blocks, up to the sky       |

<!-- /table -->

Also (`src/game/config.ts`): at most 64 groups of appearing blocks with 256 cells each; at most 16 dark areas, the box round each at
most 60 000 cells (61 × 61 × 16).

### Templates: buildings and dungeons

A template is a building of any blocks in section 3, designed cell by cell and placed at a chosen
spot, turned or mirrored. It can stand on the ground, be cut into a hill or lie under it. Named
cells in it (**markers**) are what signs, chests, areas and triggers point to.

- **On the ground:** its lowest layer can be filled down to the ground below, and the space above it cleared,
  so slopes and trees inside its outline are no problem. Inside a hill it replaces what is there, also a cave.
- **Outside protected areas the player can take a building apart** and keep the blocks, except the
  unbreakable ones.
- **Limits:** no water inside, no overlap, nothing that moves or changes by itself. Bigger places are
  made of several templates side by side. A dungeon is possible, but see "camps" for its enemies.
- **Ready to reuse from Story 2:** a roofless hold with yard, windows and pillar (21 × 21); a mine
  tunnel into a hill, down to an ore hall (11 × 34 high × 40); a cleft with a broken bridge and a stair at its
  end (9 × 12 × 31); three light towers (9 × 9 and 8 high with an outside stair; 9 × 9 and 9 high, a pillar on a
  platform; 11 × 11 and 14 high with a winding stair); a grove of six huge trees round a clearing (21 × 21, 16
  high); a lookout (7 × 7, 12 high); a stone ring with a cellar (9 × 9); a cairn (5 × 5); a buried boat (5 × 7);
  a hollow tree (7 × 7, 10 high).

### Areas and protection

An area is one or more boxes. The story can ask "is a player in it?". An area can be **protected while a
condition holds**: nobody can break or place anything in it, "This place is protected" appears, and
the map shows its outline.

- A closed yard or building that must not be bypassed needs protection 5 blocks around it and up to
  the sky; its floor must belong to it, or the player tunnels in from below.
- **Protection refuses placing and breaking of everything:** also torches, campfires and the block a puzzle
  asks for. Chests and signs in it still open. A
  building site or socket must lie outside the protected boxes, or the protection must end first.
- **Good for:** puzzles and gates that hold. **Limit:** protecting wide land takes away the game's best
  part. Protect puzzles and gates, not landscapes.

### Conditions, flags and triggers

A **flag** is a remembered fact ("bridge built"). A **trigger** fires when its condition becomes true; it
can set or clear flags and show one line of text. That is all a trigger can do. The conditions:

| Condition                      | Example of use                                     | Not usable for               |
| ------------------------------ | -------------------------------------------------- | ---------------------------- |
| flag is set                    | order of events                                    |                              |
| player is in an area           | "found the old mill"                               | camps                        |
| time of day                    | "come back at sunset"                              | camps                        |
| player has an item (one piece) | "carries heartwood"; counts are not possible       | camps                        |
| a cell holds a block           | socket, bridge, repaired wall; "not" = seal broken | camps, protection, map marks |
| task done, chapter reached     | after a fight, after a chapter                     |                              |
| level reached                  | rarely useful                                      | camps                        |

They combine with all, any and not. A trigger fires each time its condition becomes true, or only once if the
story says so. Its line shows for 4 s, to everyone in a room.

- **"Not usable for camps" has a way round:** a trigger sets a flag, and the camp asks for the flag. So a camp
  that is there **only at night** is possible today: one trigger sets "night" at sunset, one clears it.

- "A cell holds a block" asks for one block kind. The player must place exactly there: outlines ("ghosts")
  show the cells of an open building task. **These ghosts and a count appear by themselves**, so a
  puzzle about _what goes where_ is given away if its flag belongs to an open task. Give the task
  another flag (for example "reach the vault") and keep the socket out of the tasks.
- A won fight is known only through a **hunt task** ("defeat 3 Snarlstumps"), and it counts any
  Snarlstump, not those of one camp.

### Camps

Creatures at a chosen place: Snarlstump tier 1 or 2, Tufthop or Bramblebuck; 1 to 8 of them (2 or 3 is
fair; at most 16 enemies are awake at once). A camp can exist only while a flag condition holds.

- Killed Snarlstumps come back after 5 minutes, until the condition ends. Let the hunt task end it.
- **Kills count only while the hunt task's chapter is open.** Who clears the camp earlier must do it again.
- The player may wall a camp in or build over it. Then it stays empty until there is room.
- They stand on free ground within 8 blocks above or below the natural surface, up to 4 blocks beside the camp's point: **never in a
  deep dungeon**, and not safely inside small rooms. Darkness and a fight together work today only outdoors at
  night or at the mouth of a tunnel.
- A Cragkeeper cannot be a story camp; it exists only in natural shafts.

### Signs

A board or an inscribed stone with a title and a text. The text can change with flags (first page that
fits). Reading can set a flag. **This is the only way anyone "speaks"** besides chapter texts and
trigger lines.

- **Good for:** a voice, a clue, a warning. **Limit:** signs cannot be broken or carried. Text in the
  world must be short; English for language level A2 to B1.

### Story chests

A chest at a chosen place with fixed contents: any item of the game, also weapons, food and unbreakable
blocks. Taken things stay taken.

- It opens within 5 blocks if the player can aim at it: not through glass or a wall. Outside a protected area
  the glass can be broken, and the chest too (its contents go to the player).
- **Limits:** always open to anyone who reaches it; no lock, no refill; no condition notices that it was opened
  (ask for the item, or for the area). In a room it is one chest for all.

### Tasks and chapters

A book of chapters; one chapter is open at a time, with 1 to 6 tasks in any order. Task kinds: mine,
craft, place, store in a chest (each with a count), hunt, get below or above a height, and "flag" (anything a
trigger can notice). Mining, crafting, placing and storing done early counts for
later tasks; hunting does not; a flag set early is done at once when its chapter opens. A task has a title, a description and up to
three hints the player opens one by one. A chapter has an introduction, the book an ending.

- **Limits:** no branches (a task or chapter cannot be skipped or exclude another), no secret tasks,
  no failing, no timer. Optional things live outside the book: secrets with their own reward.

### Guidance

The top line shows the tracked task, its count, direction and distance. The map shows a mark for it if the
story gives one, else the nearest building site or matching camp. **A story decides per task how much is
shown:** without a mark and with a vague description the player has to search. Hunt tasks and
building tasks always point to their target.

## 14. Map and radar

One unlock, "radar", which the story ties to a level or task. Before it: no map help except the
story's own marks. After it, **everything below appears at once**, in the circle on screen and on the Map tab (zoom
48, 96 or 192 blocks):

coal and iron veins (up to 96 blocks), caves, shafts, filled shaft chests, natural enemy camps with their
danger zone, the start, the own campfire, ring borders. Animal camps follow from the chapter that hunts them.

Always there in a story: story marks (one symbol, a violet banner), protected areas, the target of the
tracked task (up to 512 blocks away).

- **Story chests, story camps, signs and buildings are not on the map** unless a mark or a
  tracked hunt shows them. Secrets stay secret.
- The Map tab shows the ground only of what is loaded around the player; there is no map of explored land.
- A protected area shows its outline on the map from the start: a protected secret is no secret.
- **Good for:** an unlock the player feels. A mark that appears after a clue is a reward.
- **Limits:** the parts cannot be unlocked one by one per story; no own notes or pins; one symbol.

## 15. Rooms: playing together

Up to four players at home. The host's game runs the story. Every story works in a room without changes.

- Shared: the book, flags, blocks, chests, time. Own: health, items, level, recipes, campfire.
- A trigger fires when its condition holds for **one** player. "In the area and has the item" means one
  player with both. **"Two players at two places at once" cannot be asked in one trigger**, but blocks
  can stand for people: two sockets filled by two players.
- Enemies do not get stronger with more players. Task XP goes to all, so a group levels like one player.
- **Good for:** one fights, one builds; one holds the light, one digs. **Limit:** nothing may need two
  players (guide, decision 7).

## 16. Allowed for Story 3, not built

Decided by the owner (guide, "Decisions"). A storybook may use these. How they behave is a
**working assumption** until the engine plan of Story 3 fixes it; the storybook lists each use.

**Rules of Story 3**

| Rule           | Working assumption for planning                                                                                                                                                                                                                                 |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Level-up       | +2 points (half a heart) of full health per level: 20 at level 1, 32 at level 7; the new points are filled at once, the rest is not healed. Plus unlocks. Never damage.                                                                                         |
| Health outside | returns 1 point per 2 minutes: about 5 points in a section of 10 minutes                                                                                                                                                                                        |
| Campfire       | heals about 1 point per s within 3 blocks, everyone there, only when no enemy is after the player and 10 s after the last damage; it does not burn out                                                                                                          |
| Death          | **the storybook must set what death costs** and say why (owner, 2026-12-22). Default until then: back at the campfire with half health, items kept                                                                                                              |
| Darkness       | the dark itself never hurts. In places the story names, enemies are there only while the place is dark (built: light below 8), also underground; lighting it with placed torches drives them off. A torch in the hand shows the way but does not keep them off. |

**Everything of the puzzle package can be used inside protected areas**, and the story can let named cells
through for placing (a torch, a socket; built, Trial 1a). A lever, a plate or light is a condition like those in section 13 and
can drive triggers, flags, doors and appearing blocks. **Let the solved state set a flag that stays**, or a
second player, a later pull or a fallen torch shuts someone in.

A campfire can be carried and put down anywhere. Count on it: a player with 3 logs, 3 stone and a coal
can heal before every fight. Food is then for the fight itself and for places where no fire can be made
(protected areas, for example). The first trial section must show whether that is enough; plan coal
as something the player has little of early on.

**The puzzle package**

| Element              | Working assumption                                                                                                                                                                                                                |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Door                 | one wide, two high; opens by itself when its condition holds, or by hand with its key; never shuts on someone standing in it; cannot be broken; enemies do not pass it shut                                                       |
| Key                  | an item from a story chest; opens its door for good and for everyone when used on it, and is used up. It cannot be thrown away. The story names it.                                                                               |
| Lever                | a switch the player turns on and off; its state is a condition                                                                                                                                                                    |
| Pressure plate       | **built (Trial 1a):** pressed while a player or a solid block is on it (not a creature); its state is a condition                                                                                                                 |
| Light as a condition | "this cell has at least light n"; only placed light and the sun count, not a torch in the hand                                                                                                                                    |
| Appearing blocks     | **built (Trial 1a), alone only:** a group of blocks that is there while a condition holds: a bridge, a wall, a stair. In a protected area only, so that nothing of the player is in the way; they wait while someone stands there |

**At most two further mechanics**, each justified by the story. Name what it does for the player, why
nothing in this file can do it, and the smallest version that works. Candidates: `docs/design/gaps.md`.

## 17. What the game cannot do today

Nothing of section 16 works today, and neither does anything below. A few of these could be added for
Story 3 (as one of the two further mechanics, or as a small designer's tool): the gap list says which.
Until it is decided, plan without them.

- **People and speech:** no characters, no dialogue, no trade, no companions.
- **Sound:** none at all, no music. A clue can never be a sound.
- **World:** no biomes, weather, seasons, flowing water or lava; nothing burns, falls or explodes.
  Sand does not fall. No farming, no growing trees, no taming, no riding, no boats.
- **Things:** no armour, no ranged weapon, no wear, no potions besides food, no books or notes to carry,
  no written signs by players, no item frames, no beds.
- **Enemies:** only Snarlstump, Cragkeeper and Murkling (alone only); none in natural caves, no waves, no
  attack on a base, no boss with phases, no enemy that carries a story item.
- **Story:** no locked chest, no item taken from or given to the player by a trigger, no moved player
  (teleport), no camera scene, no timer, no counting of items or enemies in a condition, no "this camp is beaten", no "this chest was opened", no task branches, no own item (but the key) or recipe, no XP outside of tasks, first finds and crafts.
- **Growing:** no skills, no level table per story, no more than 7 levels.
- **Map:** no fog, no explored map, no player notes, no partial unlock.
- **Rooms:** no enemies scaled to the group, no condition on two players at once, no chest per player.
