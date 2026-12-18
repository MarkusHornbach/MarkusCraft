# Story 1 content – SPOILERS

**Spoilers.** This file is the whole content of the chapter `story-1`. The owner plays it
without knowing it: read this file only in the implementation session of Story 1b. The plan
(spoiler-free) is `docs/story-1-plan.md`; its rules (section 11) say where content may appear.

Everything here is original: names, places and texts were invented for this game.

## 1. The tale in short

A quiet valley, **Hollin Vale**, once guided travellers with a fire on its highest hill, the
**Greyhorn beacon**, tended by a keeper named **Maren Ashwick**. She is long gone, the
beacon is dark and a pair of thorn-backed beasts (the game's Snarlstumps) roam where its
light used to keep them away. The player arrives at an old **waystation** whose board asks
the reader to relight the beacon. Maren left three **keeper's stones** in the vale (by the
water, in the old wood, on the ridge); reading all three opens her **barrow**, where her
blade, provisions and torches wait. Taking them wakes the beasts on the hill. The player
drives them off, sets a torch in the **beacon's cup** and returns to the waystation, whose
board now tells the end. An optional **hollow oak** holds a small gift hinted at by one stone.

Mood: calm, a little melancholy, warm at the end. No jump scares, no time pressure.

## 2. Identity and world

| Field          | Value                                                                                          |
| -------------- | ---------------------------------------------------------------------------------------------- |
| `id`           | `story-1`                                                                                      |
| `name`         | `Beacon of Hollin Vale` (21; Story 1b: a world's name holds at most 24)                        |
| `blurb`        | `A short tale for one player, about half an hour to an hour.` (59)                             |
| `listed`       | `true`                                                                                         |
| `version`      | 1                                                                                              |
| `base`         | generator 2, options with trees "Normal", terrain "Balanced" (or "Hilly" if the site needs it) |
| `naturalCamps` | `false`                                                                                        |
| `time`         | 0.04 (just after sunrise)                                                                      |
| `start`        | marker `station.start` (inside the waystation, facing its board)                               |
| `recipes`      | `'all'`                                                                                        |

## 3. Site criteria (step 1 of 1b: choose the seed)

Search seeds with a `vite-node` script on the base generator (`heightAt`, water, trees). A
seed fits when, measured from a start column C on grass near the origin:

1. **Beacon hill:** a summit 60–95 blocks from C, at least 12 blocks above C's surface, with
   a 5 × 5 patch of slope ≤ 1 on top, and a walkable way up (no step over 1 block).
2. **Shore stone site:** a water edge (water surface cell beside a dry standing cell) 30–60
   from C.
3. **Wood stone site:** at least 6 trunks within 8 blocks of a point 30–60 from C.
4. **Ridge stone site:** a point 30–60 from C at least 6 above C.
5. **Barrow site:** a slope (height rising ≥ 5 within 8 blocks) 40–70 from C, so the barrow
   can sit in a hillside with its door at the foot.
6. **Spread:** the three stones at least 40 apart from each other and in different
   directions from C (angles at least 70° apart); the barrow and the hill in other
   directions than the nearest stone, so the tour is a loop, not a back and forth.
7. Everything above reachable on foot over land from C (`walkTo` over the bare base).

Relax in this order if no seed within 2 000 fits: the hill's height to 8; the spread angle
to 50°; the barrow's slope (then the barrow is a mound: its template builds its own hill
with `foundation` and an earthen cover of grass and dirt); trees "Many". Record the seed and
the measured values in the report's spoiler section.

## 4. Places (templates)

All templates use existing blocks only; structures that must stay are wardstone (unbreakable)
or protected. Sizes are maxima; the session shapes them to look good and checks them by eye.
Markers named here are used by the data below (`<placement>.<marker>`).

| Placement | Template                       | What it is                                                                                                                                                                                                                                                                                                                                                                                          | Markers                                                                                                                         |
| --------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `station` | `S1_WAYSTATION` (≤ 11 × 7 × 9) | A small roofless ruin of stone bricks and planks on the start meadow: low walls, a doorway, a bench of planks, the board (Sign board) on a post facing the start, two torches.                                                                                                                                                                                                                      | `start` (feet cell), `board` (sign), `yard` (inner box)                                                                         |
| `shore`   | `S1_STONE` (3 × 3 × 3)         | A keeper's stone: an Inscribed stone on a 3 × 3 plinth of wardstone bricks, a Glowing wardstone at one corner so it shows at night. Placed at the water edge.                                                                                                                                                                                                                                       | `stone` (sign), `around` (box around it, 7 × 7 × 4 with margin)                                                                 |
| `wood`    | `S1_STONE`                     | The same, in the wood.                                                                                                                                                                                                                                                                                                                                                                              | as above                                                                                                                        |
| `ridge`   | `S1_STONE`                     | The same, on the ridge.                                                                                                                                                                                                                                                                                                                                                                             | as above                                                                                                                        |
| `barrow`  | `S1_BARROW` (≤ 13 × 8 × 15)    | A burial hall carved into the hillside: an entrance cut (air) in front, a doorway sealed by a 2 × 3 wall of **planks** (the seal), behind it a hall of wardstone bricks 5 wide, 4 high, 9 deep, lit by four Glowing wardstones in the walls, a chest at the far end on a plinth, an Inscribed stone beside it (Maren's note). Walls, floor and roof: wardstone bricks (unbreakable), `keep` around. | `seal` (box of the plank cells), `door` (cell in front of the seal), `hall` (inner box), `chest`, `note`                        |
| `beacon`  | `S1_BEACON` (≤ 9 × 7 × 9)      | On the hill's top: a 7 × 7 platform of stone bricks, a ring of four short wardstone pillars, in the middle a 3-high pillar of wardstone bricks with steps of stone bricks up to a standing cell beside its top; on the pillar's top the **cup**: an empty (air) cell on the pillar, ringed by wardstone on two sides so it reads as a bowl. An Inscribed stone at the platform's edge.              | `cup` (the air cell where the torch goes), `top` (box: platform and pillar), `foot` (camp centre, the platform's edge), `stone` |
| `oak`     | `S1_OAK` (≤ 7 × 12 × 7)        | The optional find: a big old tree of logs and leaves built by the template, its trunk 3 × 3 and hollow at the bottom with a 1 × 2 opening, a small chest inside. 15–30 blocks from the wood stone, hinted by its text.                                                                                                                                                                              | `chest`, `inside`                                                                                                               |

Each template passes the Kit 1b round trip. `clearAbove` for station, stones, beacon, oak;
not for the barrow (it is buried: placed with `onSurface` and a negative y so its roof lies
under the hillside's surface; its entrance cut opens the hillside down to the door).

## 5. Areas

| Area          | Boxes                              | `protect`                           | Purpose                              |
| ------------- | ---------------------------------- | ----------------------------------- | ------------------------------------ |
| `station`     | marker `station.yard`, up to y + 4 | –                                   | the return at the end                |
| `seal`        | marker `barrow.seal`               | `{ not: { flag: 'barrow.open' } }`  | the seal cannot be broken before     |
| `barrow-hall` | marker `barrow.hall`               | –                                   | entering the hall                    |
| `beacon-cup`  | marker `beacon.cup`                | `{ not: { flag: 'hill.cleared' } }` | no torch in the cup before the fight |

No closed marker (the barrow has a roof and unbreakable walls, so the margin rule does not
apply; the seal is the only way in). Stones, beacon and barrow shell are wardstone and need no
protection.

## 6. Flags, triggers and notices

Order in the table as listed (a later trigger sees what an earlier one set).

| Trigger        | When                                                                            | Sets             | `once` | `say` (notice)                               |
| -------------- | ------------------------------------------------------------------------------- | ---------------- | ------ | -------------------------------------------- |
| `stones-all`   | `all` of flags `stone.shore`, `stone.wood`, `stone.ridge`                       | `stones.read`    | yes    | `Far off in the vale, old stone cracks.`     |
| `open-barrow`  | flag `stones.read`                                                              | `barrow.open`    | yes    | –                                            |
| `enter-barrow` | `all`: flag `barrow.open`, `inArea: barrow-hall`                                | `barrow.entered` | yes    | `The air in the barrow is still and cold.`   |
| `take-blade`   | `all`: flag `barrow.entered`, `inArea: barrow-hall`, `hasItem` Iron sword (275) | `blade.taken`    | yes    | `A harsh cry rolls down from Greyhorn Hill.` |
| `hill-cleared` | `taskDone: 1004`                                                                | `hill.cleared`   | yes    | `Greyhorn Hill falls quiet. The cup waits.`  |
| `light-beacon` | `all`: flag `hill.cleared`, `blockAt: 'beacon.cup', block: 19` (Torch)          | `beacon.lit`     | yes    | `The Greyhorn beacon burns again.`           |
| `homecoming`   | `all`: flag `beacon.lit`, `inArea: station`                                     | `tale.ended`     | yes    | `The waystation board has changed.`          |

Sign flags (set by reading): the board sets `board.read`; the three stones set
`stone.shore`, `stone.wood`, `stone.ridge`; Maren's note sets `note.read`; the beacon stone
sets `beacon.stone.read`. `note.read` and `beacon.stone.read` are read by sign variants
(below), so `checkStory` sees them used. The oak's chest sets nothing.

## 7. Signs (texts)

Every text ≤ 8 lines of ≤ 48 characters, ≤ 280 characters; checked by `checkStory` and a
unit test. The first variant whose `if` holds shows.

**`board`** at `station.board`, title `Waystation board`, sets `board.read`:

- if `tale.ended`:
  ```
  Someone has lit the Greyhorn beacon again.
  Tonight the road through Hollin Vale is safe,
  and the vale remembers Maren's name.
  Rest here as long as you like, traveller.
  Thank you.
  ```
- if `blade.taken`:
  ```
  The beacon still waits on Greyhorn Hill.
  Mind the thornbacks on its slopes.
  ```
- (no condition):
  ```
  Traveller, the beacon on Greyhorn Hill is dark.
  Keeper Maren Ashwick left three stones in the
  vale: by the water, in the old wood and high
  on the ridge. Read them all, and her barrow
  will open to you. Your map knows the way.
  ```

**`shore`** at `shore.stone`, title `Keeper's stone`, sets `stone.shore`:

- (no condition):
  ```
  I counted the boats home by the beacon's glow.
  Where the light failed, the water kept them.
  One stone of three. - M.A.
  ```

**`wood`** at `wood.stone`, title `Keeper's stone`, sets `stone.wood`:

- (no condition):
  ```
  The oldest oak of this wood is hollow.
  I left a small comfort in its heart
  for whoever comes after me.
  One stone of three. - M.A.
  ```

**`ridge`** at `ridge.stone`, title `Keeper's stone`, sets `stone.ridge`:

- if `stones.read`:
  ```
  Three stones, one name. My door is open.
  - M.A.
  ```
- (no condition):
  ```
  From here I watched the fire for forty years.
  Three stones, one name. Read them all.
  One stone of three. - M.A.
  ```

**`note`** at `barrow.note`, title `Maren's note`, sets `note.read`:

- if `note.read`:
  ```
  Take the blade. Set fire in the cup.
  ```
- (no condition):
  ```
  My blade and my last torches are yours.
  When the fire died, the thornbacks came back
  to the hill. Drive them off, then set a torch
  in the beacon's cup, and the vale will see it.
  ```

**`beacon-stone`** at `beacon.stone`, title `The Greyhorn beacon`, sets `beacon.stone.read`:

- if `beacon.lit`:
  ```
  The fire burns. Go back to the waystation.
  ```
- if `hill.cleared`:
  ```
  Set a torch in the cup on the pillar.
  ```
- if `beacon.stone.read`:
  ```
  The cup is empty while the beasts remain.
  ```
- (no condition):
  ```
  Here burned the Greyhorn beacon.
  The cup is empty while the beasts remain.
  ```

## 8. Chests

| Chest      | At             | Items (slot order)                                                                |
| ---------- | -------------- | --------------------------------------------------------------------------------- |
| `cache`    | `barrow.chest` | Iron sword (275) × 1, Cooked meat (269) × 6, Salve moss (276) × 2, Torch (19) × 4 |
| `oak-gift` | `oak.chest`    | Salve moss (276) × 3, Cooked meat (269) × 3                                       |

## 9. The camp

| Camp         | Species        | Count | Tier | At            | `while`                                              |
| ------------ | -------------- | ----- | ---- | ------------- | ---------------------------------------------------- |
| `thornbacks` | Snarlstump (3) | 2     | 1    | `beacon.foot` | `all`: flag `blade.taken`, `not` flag `hill.cleared` |

The beasts appear only after the player holds the blade and food, and leave for good when
the hill is cleared (the camp's `while` ends, so no respawn). Fallbacks (plan section 12): count
1, then more food in `cache`; never tier 2.

## 10. Map marks

| Mark     | At              | `reveal`           |
| -------- | --------------- | ------------------ |
| `shore`  | `shore.stone`   | flag `board.read`  |
| `wood`   | `wood.stone`    | flag `board.read`  |
| `ridge`  | `ridge.stone`   | flag `board.read`  |
| `barrow` | `barrow.door`   | flag `stones.read` |
| `beacon` | `beacon.cup`    | flag `blade.taken` |
| `home`   | `station.board` | flag `beacon.lit`  |

## 11. The book

Chapters: 1000 `Hollin Vale` (tasks 1000–1003), 1001 `Greyhorn Hill` (tasks 1004–1006).
XP 10 per flag task, 20 for the fight (the adventure's values for its levels; the chapter
does not need levels, recipes are `'all'`).

| Task | Chapter | Label                                                                                                          | Type   | Target / flag    | Count |
| ---- | ------- | -------------------------------------------------------------------------------------------------------------- | ------ | ---------------- | ----- |
| 1000 | 1000    | `Read the waystation board`                                                                                    | `flag` | `board.read`     | 1     |
| 1001 | 1000    | `Read Maren's three stones`                                                                                    | `flag` | `stones.read`    | 1     |
| 1002 | 1000    | `Enter Maren's barrow`                                                                                         | `flag` | `barrow.entered` | 1     |
| 1003 | 1000    | `Take the keeper's blade`                                                                                      | `flag` | `blade.taken`    | 1     |
| 1004 | 1001    | `Drive off the thornbacks` (24; Story 1b: within the adventure's longest label, the tracker beside the notice) | `hunt` | Snarlstump (3)   | 2     |
| 1005 | 1001    | `Light the Greyhorn beacon`                                                                                    | `flag` | `beacon.lit`     | 1     |
| 1006 | 1001    | `Return to the waystation`                                                                                     | `flag` | `tale.ended`     | 1     |

Expected final flags (the bot test asserts at least these): `barrow.entered`,
`barrow.open`, `beacon.lit`, `blade.taken`, `board.read`, `hill.cleared`, `stone.ridge`,
`stone.shore`, `stone.wood`, `stones.read`, `tale.ended` and the `once.<id>` flag of every
trigger above. `note.read` and `beacon.stone.read` are not required (the bot need not read
the note or the beacon stone).

## 12. How the bot solves it (expected)

1000 reads the board (sign skill). 1001: `stones.read` ← `stones-all` ← three flags only
signs set → three reads on foot. 1002: `barrow.entered` ← `barrow.open` (already set by
`open-barrow`) and `inArea barrow-hall`: `walkOn` fails at the seal, so it digs from the
nearest standing cell through the planks (no longer protected). 1003: `hasItem` 275 → the
story chest `cache` (5.3) while in the hall. 1004: `hunt` → `fightOne` against the story camp
(5.4). 1005: `blockAt` → a torch from its inventory (from the cache) placed in the cup (5.2).
1006: `inArea station` on foot. The playthrough spec (AC2.8) may teleport between places
(`__mc` teleport) but must break the seal, open the chest, fight (or kill through the test
API's hit loop) and place the torch with real actions.

## 13. Design notes for the session

- The **seal** is planks so the player can break it by hand in seconds once open; before
  that, "This place is protected" tells the player it is not yet time. The notice of
  `stones-all` says something happened; the barrow mark shows where.
- The **cup** is protected until the hill is cleared, so a player cannot light the beacon
  under the beasts' noses and skip the fight; the beacon stone explains why.
- The **night**: the chapter starts at sunrise; a player of 30–60 minutes sees dusk around
  minute 9 and night after it (`DAY_LENGTH_SECONDS` 20 min; since Polish 4a day 12 min and night 6 min, the fractions keep their meaning). Glowing wardstones on the
  stones, in the barrow and the waystation's torches keep the way findable; the cache gives
  torches. Nothing depends on the time.
- The **optional oak** is a reward for reading carefully; it is not on the map.
- Look at every place by day and by night (AC2.10) and fix what reads badly before the bot
  proof is pinned; any change of text or layout raises nothing (version 1 until merged).
