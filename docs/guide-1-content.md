# Guide 1 content – what Guide 1c changes in Story 2

**This head is spoiler-free.** The part below the line "Spoilers below" names Story 2's
places, tasks, cells and texts. Only the Guide 1c session reads it, together with
`docs/story-2-content.md` and `src/story/story2/`. The plan is `docs/guide-1-plan.md`
(section 8). Reports, commits, PR texts and test names stay spoiler-free.

What this file decides, without spoilers: the fix of the blocked window and its
surroundings, the list of tasks that get new help, the binding of each map mark to its
task, the texts to write, the line on the start sign, and the lab points.

---

Spoilers below

---

## 1. B2: the blocked window

- **Cause (checked in the code):** `HOLD_WINDOWS[0]` is the local cell `[3, 2, 0]` in the
  north wall of `S2_HOLD` (`src/story/story2/templates.ts`). The bench nook's east pillar
  (`k.box([3, 1, 1], [3, 2, 1], 's')`) fills `[3, 2, 1]` right behind it, and the leaves of a
  base-terrain tree just north of the hold's footprint (outside `clearAbove`) cover it from
  outside. No face of the cell is open.
- **Fix, in this order** (stop when `checkSockets` passes and every window cell has a reachable
  face from inside and from outside):
  1. Move the first north window from `[3, 2, 0]` to `[7, 2, 0]`, so the north windows sit at
     x 5, 7, 9, 11 (evenly spaced, none behind the nook). Close `[3, 2, 0]` with wardstone
     bricks like the rest of the wall. Keep the order of `HOLD_WINDOWS` otherwise; the bot
     follows it.
  2. Clear base trees around the hold: give the hold's placement an apron of at least 3 cells on
     every side in which the base's logs and leaves above the ground are removed (for example a
     wider template whose outer ring is `keep` at and below the ground and `air` above it, with
     `clearAbove`), so no natural tree stands within 3 cells of any wall. Grass and ground stay.
  3. If a window's outside face still has no standable cell within reach (the ground outside is
     lower than the hold's floor), add a one-cell stone-brick ledge or step outside under that
     window in the template.
- Check every other socket of the hold (wall, crown, bench, hearth) with the same check; fix in
  the same way if one fails.
- Re-pin `story-2`'s terrain checksum (`TERRAIN_CHECKSUMS_KIT`) with the reason; raise the story
  version and set `resetBelow` (plan 8.1).

## 2. B3 and B4: the tasks that get new help

Write `about` (it names place, block and amount for a build) and three hints (rough, more exact,
exact place). New and changed texts follow the writing rule (`plainTextIssues`).

| Task             | Label                                 | What the text must say                                                                                                                                                                        |
| ---------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1008             | `Mend the Light's stair`              | Six stone blocks, one per broken step, from the bottom step up, on the outside of the Meadow Light's tower (north of Fernhold, about 160 blocks).                                             |
| 1019             | `Bridge the Cleft`                    | Seven planks in a row from the near edge, at the cut with the post, south-west of Fernhold.                                                                                                   |
| 1020             | `Drive off the ridge pack` (B4)       | What "drive off" means (defeat three Snarlstumps), where: at the foot of the Ridge Light's pillar, across the Cleft, south-west of Fernhold, about 300 blocks; bring a sword, food and salve. |
| 1022             | `Wall in the hold` (B4, B3)           | Twelve stone bricks, two rows of six, into the gap in Fernhold's south wall; how to make stone bricks (stone at the bench, level 4).                                                          |
| 1023             | `Hunt 2 Bramblebucks` (B4)            | That the map now points to the nearest Bramblebuck camp while the task is tracked; that Bramblebucks fight back; best blade and food.                                                         |
| 1025             | `Glaze the hold's windows` (B3)       | Six glass blocks: four window holes in the north wall, two in the east wall; can be placed from inside or outside.                                                                            |
| 1031             | `Crown the hold` (B3)                 | Five emberglass on top of the central pillar: the centre first, then the four around it.                                                                                                      |
| 1002, 1012       | the bench and the furnace in the hold | The exact spot: the bench nook in the north-west corner; the hearth niche in the east wall.                                                                                                   |
| 1010, 1021, 1033 | the three Lights                      | The cup on top of each Light, and what goes in it (a log, a torch, emberglass); the cup opens when the stair is mended or the camp is cleared.                                                |

Every other task: an `about` of one or two short sentences, and its three Polish 4b hints moved
from `HINT_TEXTS` unchanged (they stay as they are unless a row above changes them).

## 3. Chapter intros and the ending

- One `intro` per chapter (≤ 400 characters, simple English): what happened, where to go, what the
  hold needs. Base them on the ledger's chapter variants; shorten and simplify.
- The `ending` (B8), 2–4 short sentences, replaces the `road-open` trigger's `say`
  ("The ledger has a new page.") as the closing message. Proposal: "Every Light of Wenmoor burns
  again. The road is lit from end to end, and Fernhold is a home for travellers. Thank you,
  Warden. The moor is yours to roam." The `road-open` trigger keeps setting `road.open` (task 1034) but loses its `say`. The ledger's final variant stays.

## 4. The start sign

- `withHints` and the `hint.*` triggers and flags go. The ledger keeps its chapter variants; each
  ends with one new line: "Open the quest book (E, Tasks) for hints." (≤ 48 characters; check the
  touch and pad wording: "Open the quest book for hints." if the key names do not fit).
- `src/story/story2/hints.ts` keeps only `HINT_TEXTS` if they are imported into the book, or the
  texts move into `story2.ts`; `hints.test.ts` becomes a test of the task hints.

## 5. Marks bound to tasks (B5, B6)

All with `show` left at the default `'tracked'`; drop the old `reveal` where `tasks` says the same.

| Mark     | `tasks`                                                                                   |
| -------- | ----------------------------------------------------------------------------------------- |
| `meadow` | 1006, 1008, 1010                                                                          |
| `hearth` | 1012                                                                                      |
| `adit`   | 1014, 1016                                                                                |
| `cleft`  | 1019                                                                                      |
| `ridge`  | 1020, 1021                                                                                |
| `grove`  | 1026                                                                                      |
| `far`    | 1032, 1033 (B6: the Far Light flag only while one of these is tracked; never during 1029) |
| `home`   | 1034                                                                                      |

Task 1007 (Tufthops) and 1023 (Bramblebucks) get the implicit `huntCamp` target (B5); 1029 keeps its
`guardCamp`. Build tasks with a mark (1008, 1010, 1012, 1019, 1021, 1033) show the mark, the others
(1002, 1022, 1025, 1031) the implicit `buildSite` target. No camp or generator change.

## 6. Lab points

Update `story2-a` … `story2-f` where a changed task or template moves their anchor. Add
`story2-windows`: the hold, chapter 1004 open, 16 glass in the bar, standing outside the north
wall (AC2.2). The rare animal hunt's point is `story2-e` with task 1023 tracked (AC5.1); the far
flag's point is `story2-f` (AC6.1); the last point for the ending is `story2-f` with tasks up to 1033
done, or a new `story2-end` (AC7.1).
