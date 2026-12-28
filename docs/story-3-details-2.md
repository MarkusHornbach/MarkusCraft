# Story 3, second half, part B: how it works

One heading per package of `docs/story-3-half-2b-plan.md`. The first half and the engine of part A: `docs/story-3-details.md`.

## The full story beside the first half (B0)

**`story-3-full`** (`src/story/story3/half2/full.ts`): `fullStory(values = HALF2, first = STORY_3)` makes the story from the first half's own data, so a change there arrives by itself. Never listed; the developer switch and the lab scenario
`story-3-full` start it. It keeps its own id: a world of `story-3` does not become one.

- **A new entry** (sign, camp, chest, area, …) goes into `fullStory` through `swapById(first.signs, HALF2_SIGNS)`: a known id takes that entry's place, a new one goes to the end. The order of the first half's entries never changes, because camps, dark areas and
  triggers count by their index.
- **An entry that replaces or drops one of the first half** gets a line in `REPLACED` (`what`: field and id as `src/testing/storyDiff.ts` prints them, `by`: the package). `full.test.ts` compares the list with the two stories: a forgotten line and
  a line that is no longer true are both red. New entries need no line. Entries without an id are
  named by their marker (`levers`, `feeds`), or by their place in the first half's list (`newest #3`). They cannot go through `swapById`: write the list out (`[...NEW, ...first.newest]`; of the newest words the first that holds is shown).
- **The pin of `story-3` stays closed** (`pin.test.ts`). `full.test.ts` also says that today only `id`, `name` and `listed` differ; the package that adds the first content takes that test's list along.

- **The version is the first half's.** A finding package that raises it, with `resettle` and `news`, needs nothing here.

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
- **The most today is 11 of 16:** the yard, the Undercroft and the window while the yard stands; the night walkers, the oak and the home's dark after midnight.
- **What the count leaves out:** a pack stays awake until `CAMP_SLEEP_RADIUS` (64), so somebody who comes from a far pack may still hold its places; `crowds(…, HOSTILE_CAP, CAMP_SLEEP_RADIUS)` answers that too (11 today). Two players apart wake what
  each has near. Natural camps are not counted (`calm.ts` keeps hostile ones away).

**The players:** `runHalf`, `runPair` (`src/testing/halfPair.ts`), `playedAsPair` (`src/testing/keeperPair.ts`) and `HalfPlayer` take the story; `scripts/storyRun.ts --story story-3-full` prints the tables for it. They play up to the first half's last morning
(every task of `HALF1_BOOK` done), whatever chapter opens after it. Tests: `src/bot/fullStory.slow.test.ts`.

## The land opens (B1)

**The places** are drawings beside the first half's: `wheelTower(false)` and `gateCourt(false)` (`src/story/story3/later.ts`) leave the stones out, `half2/delve.ts` adds `shaft` and `delve-bowl`. By default both still draw the closed first half.

- **The Delve goes down from y 54 to y 20** (`DELVE_FLOOR`, the gallery's level): 32 plank steps in two turns round the wall, from a gap in the rim on the slate's side. The old lift hangs halfway (y 36), so the longest fall is 18 blocks: 14 damage of 20.
- **The tunnel** runs from the shaft towards −z, 3 × 3, whole floor, then the gap (`HALF2.delve`: 6 wide, 4 deep), then the far floor and a wall of two in the gallery's mouth with Merrin's stone. The fallen stones in the gap rise in steps on the near side only: who falls
  in comes out where it came from. Four blocks down cost nothing (`FALL_FREE_BLOCKS`).
- **What stays closed** (`DELVE_AREAS`): the tower, the bowl, its stone, the mouth's wall. Shaft, tunnel and gap may be dug and built in: natural iron lies near them, behind the walls.
- **`kept-delve` and `kept-broken-road` keep id and boxes but lose their protection** (`half2/opening.ts`): the areas still fill caves and keep natural camps out. Do not drop them; that would change the ground of saved worlds.
- **The court** is empty, its ground, walls and gate stay closed (`kept-gate-court`). **The broken road** is open; only Merrin's stone and the block under it are protected.

**Chapter 8** (`half2/book.ts`): `CHAPTER_2.iron` with its first task, `TASK_2.sword`. The first half's ending is gone from the full book, and there is none until B6a. What the first half opens `later` opens with its last task, so the iron recipes are there at once.
**The map:** the iron layer, the filled chests and the Delve's mark all wait for `KEY_FOUND`.

**Saved worlds of the first half** (`half2/savedWorlds.test.ts`): who was saved on the stones, in the court or where the bowl stands now is set on firm ground, once, and bound to no fire there. The full story is at its first version and may take nothing away, so
these lines are functions of a version: `openingResettle(version)`, `openingNews(version)`. **B10 puts them into `story-3`;** `FULL_AS_NEXT` (`src/testing/fullAsNext.ts`) is that build ahead of time, and every package tests its places with it. A test that uses it calls
`rehearse(FULL_AS_NEXT)` before it makes a world.

- **A new block on open land needs a look at who could be saved there:** a `resettle` area over it, or it stands in ground that was closed.

**The players:** `walkDelve(seed)`, `walkDelvePair(seed)` and `DelveWalker` (`src/testing/delveRun.ts`) go from the tower to the mouth and back; `bridgeCells()` are the stones they lay. `landMarker(name, story)` and `landWorld(from, story)` take the story. Lab scenario
`story-3-delve`; its pictures: the group `story-3-delve` of `scripts/trialViews.mjs`.
