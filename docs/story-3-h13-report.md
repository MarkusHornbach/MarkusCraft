# Story 3, first half, H13 report: seen, played, mended, opened

Plan: `docs/story-3-half-1-plan.md`, section 6, "H13". Branch `claude/story-3-half-1-h13`. Package 13 of 14 of the chain.

## In short

- Agents who knew nothing played the whole first half by pictures and keys: five one after the other in one saved world, one more for the night, and a pair in a room. Every place was looked at by day and by night.
- They got through and wanted to go on (marks 4 to 5 alone, 3 to 5 as a pair), but got stuck at the foot of the tower, under the eighth stone, on the roof and in the Old Cut.
- What they stumbled over is mended (table below), and new agents played the legs again. No large finding is left: "The Second Hand" is on the menu, the trial is off it. H14 is not needed.

@@R2@@

## Acceptance criteria

@@AC@@

## The tool (step 1)

`scripts/playerEyes.mjs` serves a game to an agent: commands in, a picture and the texts on the screen out; time stands still between calls. New: a world kept in a folder and handed from player to player (`leg`), a room for two (`pair=1`), an end
by flags or tasks (`until=`), a log the players never see. The URL parameter `view=<2..16>` (chunks) shows far places. Use: `docs/trial-details.md`; `view`: `docs/testing.md`.

## All places, seen (step 2)

127 places by `scripts/trialViews.mjs`, each by day and by night. Groups with their verdict:

| Places                                               | Day                                                                              | Night                                                               |
| ---------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Trial: gate, lamps in the floor, yard, plates, panel | good                                                                             | gate, fire and shed good; the yard nearly black without a torch     |
| Trial: walk, cups, bridge, cleft                     | good                                                                             | lit bridge and cups good; cleft floor and window slate nearly black |
| Tower stair, its foot, Undercroft                    | **bad:** black at the foot, only eyes; mended (pale steps, windows, one way out) | black, as meant: the lesson "cross by day"                          |
| Bunkhouse and its two doors                          | good                                                                             | nearly black without a torch                                        |
| Shore: bowl, slate, boat, old house                  | good; the bowl is flush with the ground (texts say so now)                       | good, by the fire                                                   |
| The Brow, the Stone Seat                             | good; the Seat's top was empty (a stone stands there now)                        | dark, the way lamps show                                            |
| The Old Oak, the Thorn Heart                         | good                                                                             | the oak's lamp shows; the clearing dark                             |
| The Old Cut                                          | good; the glow between the stones is seen                                        | the glow is seen better                                             |
| Far yard: five works, asking lever                   | **warm clay oven as brown as a cold one;** mended (lamp behind the glass)        | glows good, ground dark                                             |
| Lever House, vault, hole                             | good                                                                             | lever slate dark; the hole shows nothing at night, as meant         |
| The Eight Stones, the cellar                         | good; the way out of the cellar was missed (pale steps now)                      | ring dark; cellar good by its glass                                 |
| Later places: Delve, court, broken road, lamp posts  | good; four are weak camera views, not weak places                                | dark                                                                |

The nights are as dark as in the whole game; every fire and lamp shows, and the story sends the player to bed.

## The relay, first round (step 3)

@@T1@@

"Calls" are single answers of the tool, each a few keys. No player died alone; the pair lost one life in parts 1 to 3 (the guest, in the dark below).

### What they wrote, in their words

- **Leg 1:** put the first log on the dark lamp post, "because it looked much more like a bowl than the bowl did". Best: a lit stair under a small wooden roof in the wood; the way stones into the sunrise. "The Writer is a good voice: blind, dry, a little sad."
- **Leg 2:** M.'s stone "is the best sentence so far; it turned my picture of the friendly Writer over in one second". Solved the count without a hint. Cross about iron: "Later in the story" and no word when. Dug for treasure in the camp's brown square; nothing on the tower's top.
- **Leg 3:** 18 calls in the ring at the foot of the tower, "the dullest part". "Two pairs of eyes at the edge of the daylight, that is the picture I shall remember." Six beds and two voices were the best of the evening.
- **Leg 4 (skims every text):** 11 calls to get out of the Old Cut, 48 for the roof ("nothing told me how much was missing"), then "a real joy". Found the warm ovens by their windows, without a hint, after pulling all five levers up.
- **Leg 5:** jumped a wall into the cleft, puzzled 20 calls over the solved count, gave the tower up as a dead end after 35 ("in real life I would have stopped"), found the eighth stone by looking and stood in an empty hole: "the way on is sideways".
  The key at call 198 of 200 with three hints; mark 2 at call 120, 5 at the end.
- **Leg 5b, the night:** "Small feet are too near", but "the sentence never says which side" nor how far; the third hint had the numbers. Attacked on the dark beach and fell from 21 to 6. Best: a torch at the feet of two white eyes "and it was gone". No sleep within 110 calls.

### The pair (step 4)

Host and guest in a real room, four parts (15, 50, 20 and 35 calls each, from lab scenarios). They split the ovens between them, pulled the lever on "3, 2, 1" and called the ring the best part for two. Marks: 4/4, 4/3, 5/4, 4/5.
In part 4 they hunted the small feet round their own house from two sides, "the best use of two in all four parts", but did not get their night: the fire refused to the end (finding 5), and the usage limit closed the game one call early.
What only a pair shows: the notice at the hole comes to the one who stands there first; a guest was not told why the fire refused at dusk (mended); the tool misses notices while the other one waits; there is no way to point at a thing.

## Findings and what became of them (AC13.2)

Kinds: **S** stuck, **M** misunderstood, **D** dull, **U** ugly, **B** broken. "Repaired" without a commit id is in `6d63cc4` ("mend what the first players stumbled over").

| #   | Kind | Finding (who)                                                                                                            | What became of it                                                                                                                                                     |
| --- | ---- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | S    | The foot of the tower stair: black, a ring that goes on under the stair, the way out not seen (3, 5, the pair's guest)   | Repaired: pale steps, a slit at each turn, a pale frame. The next player still walked past it into the ring, so the ring is filled now: the stair ends at its way out |
| 2   | S    | Under the eighth stone "protected", the way on is sideways (5)                                                           | Repaired: a cut stone says so, the third hint too                                                                                                                     |
| 3   | S, D | The roof: 48 calls and no word how much is missing (4)                                                                   | Repaired: notices at 16, 24 and 27 of 30 cells; the first hint says how to get up there                                                                               |
| 4   | S    | Out of the Old Cut: the terraces are too high to climb (4)                                                               | Repaired: the hint says that one needs the steps to come up again. The terraces stay: digging is the point of the place                                               |
| 5   | S    | "Small feet are too near": not where, not how far (5b, the pair)                                                         | Repaired: "Light a ring of torches, eight steps round the fire."                                                                                                      |
| 6   | M    | "Needs a pickaxe" at protected stone: taken as proof for a wrong stone (pair, 4, 5)                                      | Repaired: `quietProtected`                                                                                                                                            |
| 7   | M    | The warm clay oven looks cold (pair, 4)                                                                                  | Repaired: a lamp behind the glass; the hint names the colours                                                                                                         |
| 8   | M    | The dark lamp post taken for the fire bowl (1)                                                                           | Repaired: slate, task and third hint say "in the ground"                                                                                                              |
| 9   | M    | A torch at a cup's side: "protected" (3, 5b)                                                                             | Repaired: the first hint says "on top of each"                                                                                                                        |
| 10  | M    | The solved count still asks; 20 calls on it (5)                                                                          | Repaired: both slates change with the open door                                                                                                                       |
| 11  | M    | A wrong answer of the levers says nothing; the open vault is missed (4, 5)                                               | Repaired: both notices say more. How many levers are right stays unsaid: it would solve the riddle by trying                                                          |
| 12  | M    | At the hole only the first player is told to count (pair)                                                                | Not repeated: a notice for each player would need a new kind of trigger. The first hint says it to everybody                                                          |
| 13  | M    | Stumps stand whole again after a flight, "nothing said so" (2)                                                           | Repaired: the task says it                                                                                                                                            |
| 14  | M    | Resting too early or in danger: no reason (1, 4, pair)                                                                   | Repaired: both say why, each time                                                                                                                                     |
| 15  | M    | Wood is wanted, the trees are forbidden (1)                                                                              | Repaired: the task names the lone trees along the shore                                                                                                               |
| 16  | D    | Iron: "Later in the story", no word when (2, 3, 4, 5b)                                                                   | Repaired: "In the second half of the story"                                                                                                                           |
| 17  | D    | Nothing on the top of the Stone Seat; the camp's dirt square looks like a treasure (2)                                   | Repaired: a small stone of Merrin's; who digs in the camp's fire finds coal                                                                                           |
| 18  | M    | The way out of the cellar not found for seven calls (5b)                                                                 | Repaired: pale steps                                                                                                                                                  |
| 19  | D    | Biters in the dark are not seen (3, 5b, pair)                                                                            | Kept: that is the rule the whole story stands on. The refusal and the hints now lead to light, not to the sword. For the owner                                        |
| 20  | D    | Long walks between the levers and the asking lever (4)                                                                   | Kept: storybook, the walk makes trying slower than looking                                                                                                            |
| 21  | D    | "Protected" comes often and stays long (3, 5)                                                                            | Kept: the area notice is the game's in every story. For the owner                                                                                                     |
| 22  | M    | No word of a friend's death (pair)                                                                                       | Not true: the room has the notice (`roomDeathText`, tested in `healthNet.test.ts`); the tool collects texts only while a player acts                                  |
| 23  | B    | Plants vanish from a chest both have open (pair)                                                                         | Not true: the guest had them, "Take all" fills the bag's rows first                                                                                                   |
| 24  | B    | "(Player 0321)" in a notice; the guest starts with an empty bag, wakes at the start                                      | Not true: names and states of the lab scenarios and of the tool's fresh browsers                                                                                      |
| 25  | M    | Resting at dusk: the host is told that the point is set, the guest nothing at all (pair, part 4)                         | Repaired: the guest's screen gets the answer "day" and says that it is too early (`rest.ts`, `restNet.test.ts`; no change of the save format)                         |
| 26  | M    | Hares taken for the small feet (pair)                                                                                    | Kept: it cost two calls and made them laugh                                                                                                                           |
| 27  | M    | The task's words gave the vault's hole away (5, second round)                                                            | Repaired: taken out again; the first hint says it                                                                                                                     |
| 28  | D    | Crafting list long, cooking bar easily missed, torch like a lollipop, big name plates, no pointing, "–" in the task line | The game's screens in every mode, outside this story: in the owner's page, not changed                                                                                |
| 29  | M    | A torch in the small lamp box in the floor of the gate does nothing (3, second round)                                    | Kept: that lamp is part of the count's pattern, and the trial's places do not change (plan, decision 7). The slate that names the cup hangs a step further            |

## Decisions and deviations

- **A sixth player for the night.** Leg 5 ended with the key at call 198, so the night got a leg of its own; the plan puts both in one.
- **The pair played scenarios in four parts**, not one run: no scenario covers sections 6 to 9 in one world.
- **The trial did not change:** the tower's pale steps, slits and closed ring stand only in the full story (`lampWalk.ts`).
- **New rule fields, absent in every other story:** `StoryRules.quietProtected`, `SleepRules.says.danger` and `.day`.
- **A guest's screen now learns the answer `day`** of a rest at a campfire (`rest.ts`). Only a story with words for it shows anything; all players of a room run the same build.
- **How many levers are right stays unsaid**, and biters in the dark stay unseen: both are the design, both are on the owner's page.
- The players' usage limit cut round two off for some hours. The saved worlds were kept, the same players went on where they had stopped.

## Feel values and assumptions

`STORY3_ROOF_HALF` 16 and `STORY3_ROOF_NEARLY` 24 of the 30 cells of the roof. The dark counts within `SLEEP_DARK_STEPS` (12) of the fire; a ring of torches at "eight steps", as the notice and the third hint say, lights it. `SLEEP_TORCH_STEPS` 8: which dark place a refusing fire names.

## The nightly at the start

Green on `main` (`f9fb8c3`) after a fix of its own, #146; run 51624619229.

## Review

@@REVIEW@@

## For the Pi side

Nothing.

## Handover

- This is the chain's last package; H14 is not needed. Next: the owner plays (`docs/story-3-half-1-for-the-owner.md`); then a plan for the second half.
- From now on "The Second Hand" is listed: saved worlds must go on (plan, decision 5), so `resetBelow` may never be set.
- `scripts/playerEyes.mjs` can run such a relay again: `docs/trial-details.md`.
