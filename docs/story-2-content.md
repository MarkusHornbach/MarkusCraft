# Story 2 content – SPOILERS

**Spoilers.** This file is the whole content of the chapter `story-2`. The owner plays it
without knowing it: read this file only in the content parts Story 2b and Story 2c. The plan
(spoiler-free) is `docs/story-2-plan.md`; its section 12 says where content may appear.

Everything here is original: names, places and texts were invented for this game. The
species names (Tufthop, Bramblebuck, Snarlstump, Cragkeeper) and item names are the game's
own.

## 1. The tale in short

**Wenmoor** is a wide upland once crossed by a road of signal fires, **the Lights**. The
fires went out years ago, the road was abandoned and its wardens' hold, **Fernhold**, fell to
ruin. The **Road Council** sends the player as the new warden, with nothing but the ledger
waiting in the hold. The player makes Fernhold fit to work in, kindles the **Meadow Light**
with wood, finds iron in an **old adit**, bridges **the Cleft**, drives a pack off the
**Ridge Light** and kindles it with a torch, takes heartwood from the guarded **Thorn
Grove**, forges a warden's sword, defeats a **Cragkeeper** and kindles the **Far Light** on
the high crag with emberglass. Fernhold grows along the way: a bench, a hearth, a wall,
windows and at last a crown of emberglass. At the end the ledger thanks the warden; the
moor stays open to roam.

The fuels rise with the player: a log, a torch, emberglass. Mood: wide, calm, a little
lonely; quiet satisfaction as the hold and the road come back to life.

## 2. Identity and world

| Field          | Value                                                                           |
| -------------- | ------------------------------------------------------------------------------- |
| `id`           | `story-2`                                                                       |
| `name`         | `The Lights of Wenmoor` (21)                                                    |
| `blurb`        | `A long tale for one player: about two hours of exploring.` (57)                |
| `listed`       | `false` in 2b, `true` in 2c                                                     |
| `version`      | 1                                                                               |
| `base`         | generator 4, terrain "Balanced" (or "Hilly" if the site needs it), trees Normal |
| `naturalCamps` | `true`                                                                          |
| `time`         | 0.02 (sunrise)                                                                  |
| `start`        | marker `hold.start` (inside Fernhold, facing the ledger)                        |
| `recipes`      | the chapter's own table (section 10)                                            |

## 3. Site criteria (2b step 1: choose the seed)

`scripts/story2Site.ts` (from `scripts/story1Site.ts`) searches seeds on the base generator
(`heightAt`, water, trees, caves, `CampPlanner` for natural camps, the guard grid of 2a). All
distances are horizontal, from the start column C. A seed fits when:

1. **C:** grass, a 15 × 15 patch of slope ≤ 1 for the hold, no cave cell within 8 below.
2. **Meadow Light:** a grass patch 7 × 7 of slope ≤ 1, 140–200 from C.
3. **Adit:** a hillside 180–240 from C rising ≥ 10 within 12 blocks (the adit's mouth at the
   foot), in another quadrant than the Meadow Light.
4. **Cleft and Ridge Light:** a ridge top 300–380 from C, ≥ 18 above C, with a 7 × 7 top of
   slope ≤ 1 and a walkable way up; the Cleft placed across that way 40–80 before the top.
5. **Thorn Grove:** ≥ 10 trunks within 10 of a point 340–420 from C; a water edge with sand
   within 80 of it (glass).
6. **Far Light:** a summit 480–600 from C, ≥ 25 above C, 7 × 7 top of slope ≤ 1, a
   walkable way up.
7. **Cragkeeper:** a natural guard camp of tier 1 (ring 1) whose shaft lies within 150 of
   the way from C to the Far Light, not under a placement.
8. **Spread:** the five places in at least 4 quadrants around C; the book-order tour
   (section 12) at least 4 000 blocks.
9. **Camps:** no natural hostile camp centre within 40 of any main-path place, the hold or
   a secret (story camps excepted); no natural camp of any kind on the hold's patch.
10. **Caves:** no cave or shaft cell within 6 below or inside any placement's footprint
    (except the adit, which brings its own tunnel and is allowed to meet a cave below its
    hall: then it is shifted).
11. Every place reachable on foot over land from C on the bare base (`walkTo`), the Far
    Light's summit included.

**Take the first fit** in seed order (never the shortest tour). Relax in this order if no
seed within 3 000 fits: the Far Light's rise to 18; the quadrant rule to 3; the grove's
trunks to 6 (the template brings its own big trees); terrain "Hilly". Record the seed, the
places and the measured numbers in 2b's report, spoiler section.

## 4. Places (templates)

Existing blocks plus Emberglass (2a) only. Structures that must stay are wardstone
(unbreakable) or protected. Sizes are maxima; the session shapes them, looks at them by day
and night, and gives every built-on cell ("socket") a solid neighbour the bot can place
against. `blockAt` reads one cell (a marker's lowest): a socket box below means one marker
per cell (`wall-1` …; Fernhold then has 28 of the 32 markers a template may hold), or the
story file derives the cells from one box marker with a helper; the session's choice. `<placement>.<marker>` names below are used by the data.

| Placement | Template (≤ size)             | What it is                                                                                                                                                                                                                                                                                                                                                          | Markers                                                                                                                                                             |
| --------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hold`    | `S2_HOLD` (15 × 9 × 15)       | Fernhold: a ruined hall on a plank floor, its frame of wardstone bricks (corner posts, the north and east walls with four-plus-two window holes, a doorway west), the south wall missing over 6 × 2 cells, a bench nook, a hearth niche, a central wardstone pillar 4 high with a crown socket on top and four around it, the ledger on a post, two torches.        | `start`, `ledger`, `yard` (inner box), `bench`, `hearth`, `wall` (box, 12 cells), `windows` (6 cells: a box per wall, the session's choice), `crown` (box, 5 cells) |
| `meadow`  | `S2_MEADOW_LIGHT` (9 × 8 × 9) | A squat round tower of stone bricks and wardstone, 5 high, its outside stair of six steps broken away (the six step cells are sockets), a hearth-stone on top with the `cup` above it, a reading stone at the foot.                                                                                                                                                 | `stair` (6 cells), `cup`, `top` (box), `ring` (box around the tower, the arrival area), `stone`                                                                     |
| `adit`    | `S2_ADIT` (11 × 34 × 40)      | The old adit: a timbered mouth (logs, planks) at a hillside's foot, a sloping tunnel 3 wide, 3 high, down about 26 blocks to a hall 9 × 4 × 9 with rusted gear (stone bricks, planks), eight iron ore and six coal ore cells in its walls, a miner's slate, and a side drift sealed by three stone cells with the secret S3 behind. Dark: no light inside.          | `mouth`, `hall` (inner box), `note`, `drift` (box of the 3 stone cells), `s3` (chest)                                                                               |
| `cleft`   | `S2_CLEFT` (9 × 12 × 31)      | A deep cut across the ridge path: two wardstone-brick abutments 7 apart, the cut 8 deep with a dirt floor (falls at most 8: the session checks the damage with `FALL_FREE_BLOCKS` and makes the floor water-free and survivable, or shallower), a stone stair up the far end of the cut, a marker post at the near abutment, the secret S6 in a nook at the bottom. | `span` (7 cells, the bridge line from abutment to abutment), `post`, `s6`                                                                                           |
| `ridge`   | `S2_RIDGE_LIGHT` (9 × 9 × 9)  | A platform of stone bricks, a pillar 3 high with steps, the `cup` on top ringed by wardstone, four short wardstone posts, a reading stone.                                                                                                                                                                                                                          | `cup`, `top`, `foot` (camp centre), `stone`                                                                                                                         |
| `grove`   | `S2_GROVE` (21 × 16 × 21)     | A ring of six big old trees (3 × 3 trunks of logs, wide crowns) around a mossy clearing (tuft blocks, grass), the heart-tree in the middle with a hollow (1 × 2 opening) holding the secret S7, a reading stone at the ring's edge.                                                                                                                                 | `heart` (camp centre, the clearing), `stone`, `s7`                                                                                                                  |
| `far`     | `S2_FAR_LIGHT` (11 × 14 × 11) | A tall tower of wardstone bricks on the summit, an intact stone-brick stair winding up its outside to a top with the `cup` ringed by wardstone; beneath it an undercroft whose only way in is a 1 × 2 gap in the summit's flank filled with stone bricks (the secret S8). A reading stone at the tower's foot.                                                      | `cup`, `top`, `foot` (camp centre, 8 below the summit on the way up), `stone`, `s8`, `gap`                                                                          |
| `tree`    | `S2_LONE_TREE` (7 × 10 × 7)   | Secret S1: a lone broad tree on the meadow 20–40 from the Meadow Light, a chest in a root hollow open on one side.                                                                                                                                                                                                                                                  | `s1`                                                                                                                                                                |
| `cairn`   | `S2_CAIRN` (5 × 3 × 5)        | Secret S2: a cairn of stone around a chest on the highest summit within 200 of C (rise ≥ 15).                                                                                                                                                                                                                                                                       | `s2`                                                                                                                                                                |
| `skiff`   | `S2_SKIFF` (5 × 3 × 7)        | Secret S4: a buried boat (planks, a log keel) at the grove's water edge, its chest under two sand cells. No `clearAbove`.                                                                                                                                                                                                                                           | `s4`                                                                                                                                                                |
| `lookout` | `S2_LOOKOUT` (7 × 12 × 7)     | Secret S5: a ranger's lookout tower of wardstone bricks 20–45 from the Cleft, its inner stair stops 3 cells short of the top room: the player must build up (any block) to reach the chest.                                                                                                                                                                         | `s5`                                                                                                                                                                |
| `ring`    | `S2_STONE_RING` (9 × 4 × 9)   | Secret S9: seven standing wardstones in a ring 20–45 from the adit's mouth, a reading stone, and 3 cells below the ring's centre (dirt and stone) a cellar with a chest.                                                                                                                                                                                            | `stone`, `s9`                                                                                                                                                       |

`clearAbove` for all but `skiff` and `ring`. `adit` is placed with `onSurface` and a negative
y so its hall lies about 26 below the mouth; its tunnel is part of the template (air).

## 5. Areas

| Area          | Boxes                           | `protect`                            | Purpose                                |
| ------------- | ------------------------------- | ------------------------------------ | -------------------------------------- |
| `hold-yard`   | marker `hold.yard`, up to y + 6 | –                                    | the return at the end                  |
| `meadow-ring` | marker `meadow.ring`            | –                                    | arriving at the Meadow Light           |
| `meadow-cup`  | marker `meadow.cup`             | `{ not: { flag: 'meadow.stair' } }`  | the hearth before the stair is mended  |
| `adit-hall`   | marker `adit.hall`              | –                                    | finding the adit                       |
| `ridge-cup`   | marker `ridge.cup`              | `{ not: { flag: 'ridge.cleared' } }` | no torch under the pack's noses        |
| `far-cup`     | marker `far.cup`                | `{ not: { flag: 'far.cleared' } }`   | no emberglass before the road is clear |

No closed marker (no walled yard: the margin rule is idle). Fernhold's sockets are not
protected: the player may build more around the hold as they like.

## 6. Flags, triggers and notices

In table order.

| Trigger        | When                                                               | Sets            | `once` | `say`                                      |
| -------------- | ------------------------------------------------------------------ | --------------- | ------ | ------------------------------------------ |
| `bench`        | `blockAt: 'hold.bench', block: WORKBENCH`                          | `hold.bench`    | yes    | `Fernhold has a working bench again.`      |
| `meadow-found` | `inArea: meadow-ring`                                              | `meadow.found`  | yes    | `The Meadow Light stands cold and broken.` |
| `meadow-stair` | `all` of `blockAt` STONE on the six `meadow.stair` cells           | `meadow.stair`  | yes    | `The stair holds. The hearth-stone waits.` |
| `meadow-lit`   | `all`: flag `meadow.stair`, `blockAt: 'meadow.cup', block: LOG`    | `meadow.lit`    | yes    | `The Meadow Light burns. One of three.`    |
| `hearth`       | `blockAt: 'hold.hearth', block: FURNACE`                           | `hold.hearth`   | yes    | `Warmth returns to Fernhold's hearth.`     |
| `adit-found`   | `inArea: adit-hall`                                                | `adit.found`    | yes    | `Old picks lie rusting beside the ore.`    |
| `cleft-bridge` | `all` of `blockAt` PLANKS on the seven `cleft.span` cells          | `cleft.bridged` | yes    | `The planks hold. The ridge path is open.` |
| `ridge-clear`  | `taskDone: 1020`                                                   | `ridge.cleared` | yes    | `The ridge falls quiet.`                   |
| `ridge-lit`    | `all`: flag `ridge.cleared`, `blockAt: 'ridge.cup', block: TORCH`  | `ridge.lit`     | yes    | `The Ridge Light burns. Two of three.`     |
| `wall`         | `all` of `blockAt` STONE_BRICKS on the twelve `hold.wall` cells    | `hold.wall`     | yes    | `Fernhold's south wall stands again.`      |
| `windows`      | `all` of `blockAt` GLASS on the six `hold.windows` cells           | `hold.windows`  | yes    | `Light falls through Fernhold's windows.`  |
| `grove-clear`  | `taskDone: 1026`                                                   | `grove.cleared` | yes    | `The Thorn Grove is still at last.`        |
| `far-clear`    | `taskDone: 1032`                                                   | `far.cleared`   | yes    | `The road to the Far Light is clear.`      |
| `crown`        | `all` of `blockAt` EMBERGLASS on the five `hold.crown` cells       | `hold.crown`    | yes    | `Fernhold's crown glows over the moor.`    |
| `far-lit`      | `all`: flag `far.cleared`, `blockAt: 'far.cup', block: EMBERGLASS` | `far.lit`       | yes    | `The Far Light burns. The road is lit.`    |
| `road-open`    | `all`: flag `far.lit`, `inArea: hold-yard`                         | `road.open`     | yes    | `The ledger has a new page.`               |

The ledger sets `ledger.read`. A multi-cell `blockAt` is one leaf per cell under `all`, in
the order the bot should build (from the supported end: the bridge from the near abutment
out, the stair from the bottom up, the crown's centre first). `story.step` stays below
0.05 ms with these 41 `blockAt` leaves (perf tier; fallback in plan section 13).

## 7. Signs (texts)

Every text ≤ 8 lines of ≤ 48 characters and ≤ 280 characters (`checkStory` and the text
test). The first variant whose `if` holds shows.

**`ledger`** at `hold.ledger`, title `Warden's ledger`, sets `ledger.read`:

- if `road.open`:
  ```
  Every Light of Wenmoor burns again,
  and the road runs lit from end to end.
  Travellers will rest at Fernhold tonight.
  The Road Council thanks you, Warden.
  The moor is yours to roam as you like.
  ```
- if `chapterReached: 1005`:
  ```
  Last, the Far Light on the high crag.
  It will burn only with emberglass.
  A Cragkeeper sits in a shaft near the road;
  your map knows where. Crown Fernhold with
  emberglass, then kindle the Far Light.
  ```
- if `chapterReached: 1004`:
  ```
  Glass for the windows: sand lies by water.
  Bramblebucks roam the edges of the woods.
  The Thorn Grove hides heartwood, but its
  wardens are old and strong. Heartwood and
  iron make a warden's sword.
  ```
- if `chapterReached: 1003`:
  ```
  The Ridge Light stands past the Cleft.
  Lay planks across it; the old bridge fell.
  A pack holds the ridge: go armed.
  Iron tools first, and wall in the hold's
  south side while you are at it.
  ```
- if `chapterReached: 1002`:
  ```
  A Light wants fire, and fire a furnace.
  Set one in the hold's hearth, then make
  coal and torches. The old adit in the hills
  still holds iron, if you dare the dark.
  ```
- if `chapterReached: 1001`:
  ```
  The Meadow Light needs its stair mended
  and a log laid on its hearth-stone.
  Tufthops graze the meadow. A shepherd once
  hid his things in the roots of a lone tree
  not far from the Light.
  ```
- (no condition):
  ```
  Warden, Fernhold is yours, such as it is.
  The Lights of Wenmoor have been cold for
  years, and the old road with them.
  Make the hold fit to work in: a bench first.
  Then go out to the Meadow Light; your map
  shows where it stands. - The Road Council
  ```

**`meadow-stone`** at `meadow.stone`, title `The Meadow Light`:

- if `meadow.lit`: `The Meadow Light burns. One of three.`
- if `meadow.stair`: `Lay a log on the hearth-stone above.`
- (no condition):
  ```
  Here the road began, and here the first
  Light was lit. Its stair has fallen:
  mend it with stone, then lay a log on
  the hearth-stone at the top.
  ```

**`adit-note`** at `adit.note`, title `Miner's slate`:

```
Good iron in these walls. Mind the side
drift: it fell in on us. Our coal and a
spear are still behind it. Dig, if you
have the light.
```

**`cleft-post`** at `cleft.post`, title `Cleft marker`:

- if `cleft.bridged`: `The bridge holds. The Ridge Light is near.`
- (no condition):
  ```
  The old bridge fell into the Cleft.
  Seven planks will span it again.
  A stair climbs out at the far end,
  and the fallen left things at the bottom.
  ```

**`ridge-stone`** at `ridge.stone`, title `The Ridge Light`:

- if `ridge.lit`: `Two Lights burn. The Far Light remains.`
- if `ridge.cleared`: `Set a torch in the cup on the pillar.`
- (no condition):
  ```
  The pack will not let fire burn here.
  Drive them off, then set a torch in the cup.
  ```

**`grove-stone`** at `grove.stone`, title `Thorn Grove`:

- if `grove.cleared`:
  ```
  The wardens are gone. The heart-tree's
  hollow keeps what they guarded.
  ```
- (no condition):
  ```
  The old wardens keep this grove.
  Come with a good blade and a full belly.
  ```

**`far-stone`** at `far.stone`, title `The Far Light`:

- if `far.lit`: `Go home, Warden. The road is lit.`
- if `far.cleared`: `Emberglass in the cup, and it will burn.`
- (no condition):
  ```
  The road's last Light. A pack still roams
  its slopes; the cup stays cold till they go.
  Under this crag the wardens kept a store.
  ```

**`ring-stone`** at `ring.stone`, title `Standing stones`:

```
We buried the road's toll beneath the ring.
- the old roadmen
```

## 8. Chests

Main path: none needed (the player starts empty-handed; everything of the book can be
mined, crafted or hunted). Secrets (no mark, ever):

| Secret | At           | Gate (why not at level 1)                     | Items (slot order)              |
| ------ | ------------ | --------------------------------------------- | ------------------------------- |
| S1     | `tree.s1`    | none (hinted by the ledger, chapter 2)        | Torch × 16, Cooked meat × 4     |
| S2     | `cairn.s2`   | a long climb to the highest summit            | Iron ingot × 4, Salve moss × 1  |
| S3     | `adit.s3`    | dark, behind stone: a torch and a pickaxe     | Coal × 12, Antler spear × 1     |
| S4     | `skiff.s4`   | buried: a shovel helps, the hands do too      | Glass × 8, Salve moss × 2       |
| S5     | `lookout.s5` | building three blocks up                      | Heartwood × 2, Cooked meat × 4  |
| S6     | `cleft.s6`   | the bottom of the Cleft (a fall or the stair) | Cooked meat × 6, Torch × 12     |
| S7     | `grove.s7`   | guarded by the tier-2 wardens                 | Salve moss × 4, Cooked meat × 8 |
| S8     | `far.s8`     | behind stone bricks in the crag's flank       | Emberglass × 4, Salve moss × 2  |
| S9     | `ring.s9`    | three cells of digging under the ring         | Iron ingot × 9, Coal × 4        |

At least three need a later unlock or strength (S3 light, S5 building, S7 a fight that
needs good gear): plan P9. Rewards speed the player up (iron early, heartwood before the
grove, emberglass before the crown) but never open a recipe: unlocks stay level-bound.

## 9. Camps

| Camp            | Species        | Count | Tier | At            | `while`                    |
| --------------- | -------------- | ----- | ---- | ------------- | -------------------------- |
| `ridge-pack`    | Snarlstump (3) | 3     | 1    | `ridge.foot`  | `not` flag `ridge.cleared` |
| `grove-wardens` | Snarlstump (3) | 2     | 2    | `grove.heart` | `not` flag `grove.cleared` |
| `far-pack`      | Snarlstump (3) | 2     | 2    | `far.foot`    | `not` flag `far.cleared`   |

The camps guard their places from the start (a player who comes early meets them; they
respawn while their `while` holds) and leave for good when their task is done. The
Cragkeeper is the base's natural guard camp chosen by the site (2a). Natural animal and
hostile camps live in the world as in the adventure. Fallbacks (plan section 13): one enemy
fewer, more food in S6/S7 or a cooked-meat task earlier; never a lower tier.

## 10. The unlock table (`recipes: { unlocks, features }`)

| Level | Recipes                                                                        |
| ----- | ------------------------------------------------------------------------------ |
| 1     | 1 planks, 2 sticks, 3 workbench, 4 wooden pickaxe, 5 wooden axe, 24 tuft block |
| 2     | 6 wooden shovel, 7 stone pickaxe, 8 stone axe, 26 stone sword, 21 chest        |
| 3     | 9 stone shovel, 10 furnace, 11 coal, 20 torch, 23 cooked meat, 22 antler spear |
| 4     | 16 stone bricks, 17 glass, 18 bricks                                           |
| 5     | 12 iron ingot, 13 iron pickaxe                                                 |
| 6     | 14 iron axe, 15 iron shovel, 27 iron sword, 25 heartwood block                 |
| 7     | 19 iron block, 28 emberglass                                                   |

Feature `radar` (the map): level 1. Six recipes at the start (P3: at most 8); every level
opens at least two.

## 11. The book

Chapters: 1000 `Fernhold`, 1001 `Meadow Light`, 1002 `Fire and iron`, 1003 `Ridge Light`,
1004 `Thorn Grove`, 1005 `The Far Light`. Labels ≤ 25 characters (the adventure's longest),
chapter titles ≤ 14 (Story 2b: "The" dropped where a title was longer). Story 2c raised the XP of 1011–1016 by 5 each (17 for 1016: level 5 must be reached by the end of 1002, report). Story 2b tuned
1001, 1004, 1013, 1016 (counts), 1006 and 1008 (XP) and added 1035 (section 12, steps 2–3). XP: the starting values below; the session tunes them against P2
(top level after 70 % and before 95 % of B) together with first-craft XP overrides if needed
(plan section 13).

| Task | Ch.  | Label                       | Type    | Target / flag        | Count | XP  | Kind  |
| ---- | ---- | --------------------------- | ------- | -------------------- | ----- | --- | ----- |
| 1000 | 1000 | `Read the warden's ledger`  | `flag`  | `ledger.read`        | 1     | 5   | read  |
| 1001 | 1000 | `Mine 32 logs`              | `mine`  | Log (5)              | 32    | 5   | mine  |
| 1002 | 1000 | `Set a bench in the hold`   | `flag`  | `hold.bench`         | 1     | 10  | build |
| 1003 | 1000 | `Make a wooden pickaxe`     | `craft` | Wooden pickaxe (259) | 1     | 5   | craft |
| 1004 | 1000 | `Mine 48 stone`             | `mine`  | Stone (3)            | 48    | 10  | mine  |
| 1035 | 1000 | `Store 16 stone`            | `store` | Stone (3)            | 16    | 5   | store |
| 1005 | 1001 | `Make a stone pickaxe`      | `craft` | Stone pickaxe (262)  | 1     | 8   | craft |
| 1006 | 1001 | `Find the Meadow Light`     | `flag`  | `meadow.found`       | 1     | 12  | reach |
| 1007 | 1001 | `Hunt 3 Tufthops`           | `hunt`  | Tufthop (1)          | 3     | 8   | hunt  |
| 1008 | 1001 | `Mend the Light's stair`    | `flag`  | `meadow.stair`       | 1     | 14  | build |
| 1009 | 1001 | `Make a stone sword`        | `craft` | Stone sword (274)    | 1     | 8   | craft |
| 1010 | 1001 | `Kindle the Meadow Light`   | `flag`  | `meadow.lit`         | 1     | 12  | build |
| 1011 | 1002 | `Make a furnace`            | `craft` | Furnace (16)         | 1     | 15  | craft |
| 1012 | 1002 | `Set a furnace in the hold` | `flag`  | `hold.hearth`        | 1     | 15  | build |
| 1013 | 1002 | `Make 16 coal`              | `craft` | Coal (256)           | 16    | 15  | craft |
| 1014 | 1002 | `Find the old adit`         | `flag`  | `adit.found`         | 1     | 15  | reach |
| 1015 | 1002 | `Make 24 torches`           | `craft` | Torch (19)           | 24    | 15  | craft |
| 1016 | 1002 | `Mine 20 iron ore`          | `mine`  | Iron ore (13)        | 20    | 17  | mine  |
| 1017 | 1003 | `Make 12 iron ingots`       | `craft` | Iron ingot (258)     | 12    | 10  | craft |
| 1018 | 1003 | `Make an iron pickaxe`      | `craft` | Iron pickaxe (265)   | 1     | 10  | craft |
| 1019 | 1003 | `Bridge the Cleft`          | `flag`  | `cleft.bridged`      | 1     | 12  | build |
| 1020 | 1003 | `Drive off the ridge pack`  | `hunt`  | Snarlstump (3)       | 3     | 15  | hunt  |
| 1021 | 1003 | `Kindle the Ridge Light`    | `flag`  | `ridge.lit`          | 1     | 12  | build |
| 1022 | 1003 | `Wall in the hold`          | `flag`  | `hold.wall`          | 1     | 12  | build |
| 1023 | 1004 | `Hunt 2 Bramblebucks`       | `hunt`  | Bramblebuck (2)      | 2     | 10  | hunt  |
| 1024 | 1004 | `Make 16 glass`             | `craft` | Glass (9)            | 16    | 10  | craft |
| 1025 | 1004 | `Glaze the hold's windows`  | `flag`  | `hold.windows`       | 1     | 12  | build |
| 1026 | 1004 | `Clear the Thorn Grove`     | `hunt`  | Snarlstump (3)       | 2     | 20  | hunt  |
| 1027 | 1004 | `Make an iron sword`        | `craft` | Iron sword (275)     | 1     | 12  | craft |
| 1028 | 1004 | `Store 6 cooked meat`       | `store` | Cooked meat (269)    | 6     | 10  | store |
| 1029 | 1005 | `Defeat a Cragkeeper`       | `hunt`  | Cragkeeper (4)       | 1     | 25  | hunt  |
| 1030 | 1005 | `Make 8 emberglass`         | `craft` | Emberglass (28)      | 8     | 12  | craft |
| 1031 | 1005 | `Crown the hold`            | `flag`  | `hold.crown`         | 1     | 15  | build |
| 1032 | 1005 | `Clear the Far Light road`  | `hunt`  | Snarlstump (3)       | 2     | 20  | hunt  |
| 1033 | 1005 | `Kindle the Far Light`      | `flag`  | `far.lit`            | 1     | 20  | build |
| 1034 | 1005 | `Return to Fernhold`        | `flag`  | `road.open`          | 1     | 10  | reach |

Task 1029 carries `mapTarget: { kind: 'guardCamp' }` (2a). The kinds give 7 of plan 6.3.1
(read, mine, build, craft, reach, hunt, store; P6). Building: 1 + 6 + 1 + 1 + 7 + 1 + 12 + 6 + 5 + 1 = 41 cells in 10
tasks over all 6 chapters; the hold in chapters 1000, 1002, 1003, 1004, 1005 (P7).

Expected final flags (the bot test asserts at least these): every flag of section 6 but
none of the sign-only flags other than `ledger.read`, and the `once.<id>` flag of every
trigger.

## 12. The tour and the expected time (planning estimate, to be measured)

Book order: C → (logs, stone near C) → Meadow Light (Tufthops nearby) → C (hearth) → adit →
C (ingots, wall) → Cleft → Ridge Light → C → grove and its water (sand, Bramblebucks) → C
(windows, store) → Cragkeeper's shaft → Far Light → C (crown, home). With the ranges of
section 3 that is about 3 300–4 200 blocks of straight lines plus the hunts' and mines'
detours (P8: ≥ 4 000). Walking about 20 bot minutes; the work (the adventure's chapters 1–8
in bot time are 28 minutes, this book's work is a little larger plus building and three
story fights) about 35–45; **expected B about 55–70 bot minutes**, so P1 (64.3–76) may need
the tuning order below. **2b's interim range:** chapters 1000–1002 within 1 400–2 300 s
of bot time.

**Tuning order** (plan section 13; record each step taken):

1. Distances within the site ranges (move the Ridge Light, grove and Far Light outward).
2. Counts, never above 1.5 × the adventure's count for the same type: logs 24 → 32,
   stone 32 → 48, coal 12 → 16, iron ore 16 → 20, ingots 12 → 18, glass 16 → 24.
3. A sixth task in chapter 1000: `Make a chest` (craft, kind craft) or `Store 16 stone`
   (store), whichever keeps P6.
4. A seventh chapter 1006 `The old quarry` between 1004 and 1005: a side hub (an abandoned
   quarry template with stone bricks to take back, a `Place 32 stone bricks` task on a
   marked terrace of the hold, a `Reach depth 20` task in the quarry's pit, a story chest on
   the main path with food), labels and texts in this file first.

Too long: the same order backwards. Never: a waiting task, or a task that alone breaks P4.

## 13. How the bot solves it (expected)

1000 reads the ledger (sign). 1001 and 1004 mine (1004 after the pickaxe it makes through
`obtain`). 1002 `blockAt`: a workbench made and placed in the nook (`putBlock`). 1006
`inArea` on foot. 1007 the natural meadow camp's Tufthops (hunt skill). 1008 the six stair
cells bottom-up, then 1010 a log on the cup (protected until `meadow.stair`). 1012 a
furnace into the hearth. 1014 `inArea adit-hall` on foot down the tunnel (torches from 1015
are not needed for the bot; a dark walk is fine for it, its break times in the dark follow
`docs/bot-details.md`). 1016 mines the hall's ore first, then the world's. 1019 the seven
span cells from the near abutment out (the bot stands on what it placed; a solver extension
may be needed, plan section 13). 1020 fights the `ridge-pack` (the story camp, nearest).
1021 a torch into the cup. 1022 twelve stone bricks. 1023 natural Bramblebucks. 1024 sand
at the water. 1026 the `grove-wardens` (tier 2) with the stone sword or spear: the risky
fight (P10: lowest health ≥ 8; fallbacks in section 9). 1027 needs heartwood from 1026's
drops (tier-2 Snarlstumps drop 2 each). 1028 smelts the Bramblebucks' meat and stores it.
1029 the guard fight (2a) at the site's shaft. 1030 emberglass at a furnace. 1031 the crown
centre first. 1032 `far-pack`. 1033 emberglass into the cup at the tower's top (the
stair is intact). 1034 home on foot. The bot never visits a secret; the reachability test
does (plan AC2.3, AC3.3).

## 14. Lab scenarios (2b: a–c, 2c: d–f)

Names `Story 2 · point A` … `Story 2 · point F`, lines neutral ("Starts the second story
at its first point" …). Each has `book: { openChapter }` and the inventory a player would
plausibly have there:

| Scenario   | Anchor        | `openChapter` | Inventory (bar first)                                                |
| ---------- | ------------- | ------------- | -------------------------------------------------------------------- |
| `story2-a` | `hold.start`  | 1000          | –                                                                    |
| `story2-b` | `meadow.ring` | 1001          | stone pickaxe, wooden axe, 16 stone, 8 logs                          |
| `story2-c` | `adit.mouth`  | 1002          | stone pickaxe, stone sword, 16 torches, 6 cooked meat                |
| `story2-d` | `cleft.post`  | 1003          | iron pickaxe, stone sword, 16 planks, 8 torches, 6 cooked meat       |
| `story2-e` | `grove.stone` | 1004          | iron pickaxe, stone sword, antler spear, 8 cooked meat, 2 salve moss |
| `story2-f` | `far.stone`   | 1005          | iron pickaxe, iron sword, 4 emberglass, 8 cooked meat, 2 salve moss  |

The playthrough spec (plan AC3.5) may teleport between places with the test API but must
do one build (the bench), one read, one fight (or the test API's hit loop), one `blockAt`
with a protected cell lifting (a Light's cup) and the final return with real actions.

## 15. Design notes for the sessions

- **The hub feeling** comes from the ledger: each chapter's variant names all of its goals
  at once, so the player picks an order. Keep the ledger's variants in step with the book.
- **Night:** two hours are six in-game days. Glowing wardstone in each Light's template
  and Fernhold's torches keep the places findable at night; nothing depends on the time.
- **Fernhold must look better each chapter:** look at it after each building task by day
  and night (2c reference `story2-a.png` shows it finished).
- **No softlocks:** every pit has a way out (the Cleft's stair), every sealed thing is
  breakable or opens by a flag, a death respawns at the hold with the book kept.
- **Secrets are rewarded, not required**: a player who finds none still finishes; one who
  finds many is faster, which is the reward.

## 16. Rooms (owner, 2026-12-15)

Story 2 is played alone or in a room (plan section 5a). The content follows the room rules
of the Story rooms plan; until that plan exists, these hold:

- Nothing may assume exactly one player: an "arrive" or "return" area (`meadow-ring`,
  `adit-hall`, `hold-yard`) is reached when any player stands in it; a build may be shared
  (one player places some sockets, another the rest).
- The fights stay as written (no scaling by player count); a group's easier fights and
  shorter time are accepted.
- Secrets belong to whoever opens them first; no secret is needed by the book.
- The ledger speaks to "Warden" (one or many readers both work).
- AC3.9's room spec uses `story2-d` (the bridge) as its point: a guest places the last plank.
