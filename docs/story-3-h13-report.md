# Story 3, first half, H13 report: seen, played, mended, opened

Plan: `docs/story-3-half-1-plan.md`, section 6, "H13". Branch `claude/story-3-half-1-h13`. Package 13 of 14 of the chain.

## In short

- Agents who knew nothing played the whole first half by pictures and keys: five one after the other in one saved world, one more for the night, and a pair in a room. Every place was looked at by day and by night.
- They got through and wanted to go on (marks 4 to 5 alone, 3 to 5 as a pair), but got stuck at the foot of the tower, under the eighth stone, on the roof, in the Old Cut and in the night at home.
- What they stumbled over is mended (table below), and new agents played the legs again. No large finding is left: "The Second Hand" is on the menu, the trial is off it. H14 is not needed.

## The relay, second round

New agents, new worlds from the first round's saves, the mended build. Every leg was finished in the end, nobody died.

| Leg             | Calls | Tasks finished at call  | Hints | Lowest health | Mark | What they said                                                                                                  |
| --------------- | ----- | ----------------------- | ----- | ------------- | ---- | --------------------------------------------------------------------------------------------------------------- |
| 1 shore, Brow   | 62    | 1101, 1201, 1202 by 62  | 0     | 20            | 4    | "A blind someone who counts my steps. I do not quite trust it, and I like that."                                |
| 2 oak, yard     | 84    | 1203 at 83              | 0     | 12            | 5    | "The puzzle was fair: everything needed was written or lying on the floor."                                     |
| 3 cleft, lamp   | 131   | 1301 at 80, 1401 at 130 | 0     | 14            | 5    | Two pairs of eyes "that could not come nearer"                                                                  |
| 4 house, vault  | 200   | 1402 at 123             | 1     | 11            | 4    | **Vault not reached.** More than 20 calls in the Old Cut, 15 for the last three holes, three falls into a ditch |
| 4 again (skims) | 166   | 1402 at 78, 1501 at 165 | 0     | 11            | 4    | "That is MY window." The way out of the Cut still took 20 calls; its steps run on over the ledges since         |
| 5 key           | 49    | 1601 at 49              | 0     | 28            | 5    | "I have a key that I am asked not to use"                                                                       |
| 6 night         | 140   | none                    | 3     | 13            | 4    | **Not finished**, with 18 torches set: "a fire that would not say what it wanted"                               |
| 6 again         | 181   | 1701 at 181             | 0     | 9             | 4    | Two white eyes under the crosshair, "the moment of the evening"; "errands" for the fire without an end          |

Legs 4 and 6 were played a second time after more repairs, the most the plan allows, and were finished. What these last two players still disliked was small and is mended too (findings 4, 5, 30 to 33); after that no agent played again, the tests and pictures below speak for it.

## Acceptance criteria

| Criterion | How it is met                                                                                                                                                                                                                                                                                      |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC13.1    | The two relay tables, "What they wrote", "The pair". No player of the relay died alone, the pair lost one life                                                                                                                                                                                     |
| AC13.2    | "Findings": 36 rows, each repaired, kept with its reason, or not true. None goes to H14                                                                                                                                                                                                            |
| AC13.3    | Second round: every leg finished by an agent on a mended build, legs 4 and 6 at their second try; marks 4 or 5                                                                                                                                                                                     |
| AC13.4    | Storybook changed in this pull request: tower stair, Old Cut, eighth stone, Stone Seat, slates, notices, the night. "What was changed" on the owner's page lists it                                                                                                                                |
| AC13.5    | `scripts/storyRun.ts`, the whole way: careful, hasty, unprepared, night and skimmer 40 of 40 each, the pair 20 of 20; median deaths 0, 1, 1, 1, 2 and 0, most 6; median 67 to 98 minutes, skimmer 213. The trial (`trialRun.ts`): all five players 40 of 40                                        |
| AC13.6    | `storyMenu.spec.ts` (started from the menu, the first slate is read, a saved trial world opens), `german.test.ts`, `e2e/german.ts`                                                                                                                                                                 |
| AC13.7    | `CLAUDE.md`, "Status"                                                                                                                                                                                                                                                                              |
| Always    | `npm run check` (2643 unit tests) and `npm run build` clean, 12 solo and 334 slow tests green. The browser tests found two German notices too long for 640 × 360 and one old sentence in `story3End.spec.ts`, mended. The deferred tests' run is linked in the pull request. No third-party assets |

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

| Leg            | Calls | Tasks finished at call              | Hints | Lowest health | Mark |
| -------------- | ----- | ----------------------------------- | ----- | ------------- | ---- |
| 1 shore, Brow  | 119   | 1101 at 25, 1202 at 43, 1201 at 119 | 0     | 20            | 4    |
| 2 oak, yard    | 157   | 1203 at 157                         | 0     | 14            | 5    |
| 3 cleft, lamp  | 157   | 1301 at 113, 1401 at 156            | 0     | 8             | 5    |
| 4 house, vault | 169   | 1402 at 88, 1501 at 169             | 0     | 11            | 4    |
| 5 key          | 200   | 1601 at 198                         | 3     | 13            | 5    |
| 5b night       | 110   | none                                | 3     | 6             | 4    |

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

| #   | Kind | Finding (who)                                                                                                                                     | What became of it                                                                                                                                                                                                                                  |
| --- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | S    | The foot of the tower stair: black, a ring that goes on under the stair, the way out not seen (3, 5, the pair's guest)                            | Repaired: pale steps, a slit at each turn, a pale frame. The next player still walked past it into the ring, so the ring is filled now: the stair ends at its way out                                                                              |
| 2   | S    | Under the eighth stone "protected", the way on is sideways (5)                                                                                    | Repaired: a cut stone says so, the third hint too                                                                                                                                                                                                  |
| 3   | S, D | The roof: 48 calls and no word how much is missing (4)                                                                                            | Repaired: notices at 16, 24 and 27 of 30 cells, the last says how many blocks will do, and to look from above; the first hint says how to get up                                                                                                   |
| 4   | S    | Out of the Old Cut: the terraces are too high to climb (4)                                                                                        | Repaired twice. The hint alone did not help (round 2: over 20 calls). Now steps of planks lead up (`6d80848`), and over the ledges too (`7cb7900`); a test walks out without a block laid                                                          |
| 5   | S    | "Small feet are too near": not where, not how far (5b, the pair)                                                                                  | Repaired twice. The ring sentence alone failed again (18 torches, no sleep). Now the fire names a place, "Too dark 8 steps north-east of the fire" (`6d80848`), and how many sides are still dark (`7cb7900`); a test follows its words: 7 torches |
| 6   | M    | "Needs a pickaxe" at protected stone: taken as proof for a wrong stone (pair, 4, 5)                                                               | Repaired: `quietProtected`                                                                                                                                                                                                                         |
| 7   | M    | The warm clay oven looks cold (pair, 4)                                                                                                           | Repaired: a lamp behind the glass; the hint names the colours                                                                                                                                                                                      |
| 8   | M    | The dark lamp post taken for the fire bowl (1)                                                                                                    | Repaired: slate, task and third hint say "in the ground"                                                                                                                                                                                           |
| 9   | M    | A torch at a cup's side: "protected" (3, 5b)                                                                                                      | Repaired: the first hint says "on top of each"                                                                                                                                                                                                     |
| 10  | M    | The solved count still asks; 20 calls on it (5)                                                                                                   | Repaired: both slates change with the open door                                                                                                                                                                                                    |
| 11  | M    | A wrong answer of the levers says nothing; the open vault is missed (4, 5)                                                                        | Repaired: both notices say more. How many levers are right stays unsaid: it would solve the riddle by trying                                                                                                                                       |
| 12  | M    | At the hole only the first player is told to count (pair)                                                                                         | Not repeated: a notice for each player would need a new kind of trigger. The first hint says it to everybody                                                                                                                                       |
| 13  | M    | Stumps stand whole again after a flight, "nothing said so" (2)                                                                                    | Repaired: the task says it                                                                                                                                                                                                                         |
| 14  | M    | Resting too early or in danger: no reason (1, 4, pair)                                                                                            | Repaired: both say why, each time                                                                                                                                                                                                                  |
| 15  | M    | Wood is wanted, the trees are forbidden (1)                                                                                                       | Repaired: the task names the lone trees along the shore                                                                                                                                                                                            |
| 16  | D    | Iron: "Later in the story", no word when (2, 3, 4, 5b)                                                                                            | Repaired: "In the second half of the story". Three players of round 2 say that this sentence throws them out of the world. Kept: it is honest, and nobody searches for a forge that is not there. For the owner                                    |
| 17  | D    | Nothing on the top of the Stone Seat; the camp's dirt square looks like a treasure (2)                                                            | Repaired: a small stone of Merrin's; who digs in the camp's fire finds coal                                                                                                                                                                        |
| 18  | M    | The way out of the cellar not found for seven calls (5b)                                                                                          | Repaired: pale steps                                                                                                                                                                                                                               |
| 19  | D    | Biters in the dark are not seen (3, 5b, pair)                                                                                                     | Kept: that is the rule the whole story stands on. The refusal and the hints now lead to light, not to the sword. For the owner                                                                                                                     |
| 20  | D    | Long walks between the levers and the asking lever (4)                                                                                            | Kept: storybook, the walk makes trying slower than looking                                                                                                                                                                                         |
| 21  | D    | "Protected" comes often and stays long (3, 5)                                                                                                     | Kept: the area notice is the game's in every story. For the owner                                                                                                                                                                                  |
| 22  | M    | No word of a friend's death (pair)                                                                                                                | Not true: the room has the notice (`roomDeathText`, tested in `healthNet.test.ts`); the tool collects texts only while a player acts                                                                                                               |
| 23  | B    | Plants vanish from a chest both have open (pair)                                                                                                  | Not true: the guest had them, "Take all" fills the bag's rows first                                                                                                                                                                                |
| 24  | B    | "(Player 0321)" in a notice; the guest starts with an empty bag, wakes at the start                                                               | Not true: names and states of the lab scenarios and of the tool's fresh browsers                                                                                                                                                                   |
| 25  | M    | Resting at dusk: the host is told that the point is set, the guest nothing at all (pair, part 4)                                                  | Repaired: the guest's screen gets the answer "day" and says that it is too early (`rest.ts`, `restNet.test.ts`; no change of the save format)                                                                                                      |
| 26  | M    | Hares taken for the small feet (pair)                                                                                                             | Kept: it cost two calls and made them laugh                                                                                                                                                                                                        |
| 27  | M    | The task's words gave the vault's hole away (5, second round)                                                                                     | Repaired: taken out again; the first hint says it                                                                                                                                                                                                  |
| 28  | D    | Crafting list long, cooking bar easily missed, torch like a lollipop, big name plates, no pointing, walls close to the nose, "–" in the task line | The game's screens in every mode, outside this story: in the owner's page, not changed                                                                                                                                                             |
| 29  | M    | A torch in the small lamp box in the floor of the gate does nothing (3, second round)                                                             | Kept: that lamp is part of the count's pattern, and the trial's places do not change (plan, decision 7). The slate that names the cup hangs a step further                                                                                         |
| 30  | S    | A ditch in protected ground at the foot of the back wall, three falls (4, second round)                                                           | Repaired: filled (`2d5250d`, `wallFoot.ts`); a test looks for the way out of every column there                                                                                                                                                    |
| 31  | M    | "Far away, in the Old Works, a door opens": which one? (4 again)                                                                                  | Repaired: "the one behind the beds" (`7cb7900`)                                                                                                                                                                                                    |
| 32  | M    | "Put in a log", then "This place is protected": the log was not in the hand (6 again)                                                             | Repaired: "Hold a log in your hand" (`7cb7900`, `story3Shore.spec.ts`)                                                                                                                                                                             |
| 33  | D    | The fire's errands seem endless (6 again)                                                                                                         | Repaired: "Dark sides: 3." counts down (`7cb7900`)                                                                                                                                                                                                 |
| 34  | M    | A grass step at the gate's fire bowl, walked against for five calls (2, both rounds)                                                              | Kept: the trial's ground does not change (plan, decision 7)                                                                                                                                                                                        |
| 35  | D    | A card covers the door or the vault that opens (2, 4 again)                                                                                       | Kept: the chapter card is the game's in every story. For the owner                                                                                                                                                                                 |
| 36  | M    | A plank is not set where the own foot stands, meat is lost to a window closed too early, both without a word (4 again)                            | Kept: the game's rules in every mode                                                                                                                                                                                                               |

## Decisions and deviations

- **A sixth player for the night.** Leg 5 ended with the key at call 198, so the night got a leg of its own; the plan puts both in one.
- **The pair played scenarios in four parts**, not one run: no scenario covers sections 6 to 9 in one world.
- **The trial did not change:** the tower's pale steps, slits and closed ring stand only in the full story (`lampWalk.ts`).
- **New rule fields, absent in every other story:** `StoryRules.quietProtected`, `SleepRules.says.danger` and `.day`.
- **A guest's screen now learns the answer `day`** of a rest at a campfire (`rest.ts`). Only a story with words for it shows anything; all players of a room run the same build.
- **How many levers are right stays unsaid**, and biters in the dark stay unseen: both are the design, both are on the owner's page.
- **The vault's leg and the night were played twice in round two**, as the plan allows; the last small mends were not played again.
- The players' usage limit cut round two off for some hours. The saved worlds were kept, the same players went on where they had stopped.

## Feel values and assumptions

`STORY3_ROOF_HALF` 16 and `STORY3_ROOF_NEARLY` 24 of the 30 cells of the roof. The dark counts within `SLEEP_DARK_STEPS` (12) of the fire; a ring of torches at "eight steps", as the notice and the third hint say, lights it. `SLEEP_TORCH_STEPS` 8: which dark place a refusing fire names, `SLEEP_DARK_LEVEL` 3: from where it says above or below (the nearest one wasted torches beside the fire: more than eleven and no sleep; now seven).

## The nightly at the start

Green on `main` (`f9fb8c3`) after a fix of its own, #146; run 51624619229.

## Review

An independent reviewer read the plan's section and the whole diff: no blocker, four "should fix", six notes.

| #   | Finding                                                                                    | Answer                                                                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | "In the second half of the story" throws players out of the world                          | Kept on purpose (finding 16): the words before it, "Later in the story", were the first round's complaint; the sentence is true and sends nobody searching. On the owner's page |
| 2   | After the vault's stone only the eighth stone says "Needs a pickaxe": it gives itself away | Fixed: a place the map hides (`offMap`) is silent too; `story3Levers.spec.ts`                                                                                                   |
| 3   | The checks of German and length do not see the fire's new words                            | Fixed: `storyTexts` and `checkStory` take `day`, `danger` and `darkAt` for every side and level (241 texts instead of 215)                                                      |
| 4   | A dark cellar or loft: the fire sends the player to the wrong level                        | Fixed: "Too dark below, 8 steps east of the fire. …" from three blocks on (`SLEEP_DARK_LEVEL`), "above" for a loft; `night.test.ts`                                             |
| 5   | The skimming bot's fact rests on the ring sentence, now rarely shown                       | Fixed: it rests on the sentence that names the place                                                                                                                            |
| 6   | "3 more holes" while six are open                                                          | Fixed: "3 more blocks will do. Look for holes from above."                                                                                                                      |
| 7   | "A saved trial world still opens" is tested with a world of this build                     | Kept: the trial's id, places and data did not change, and the save format did not either; a world is found by the story's id whether it is listed or not                        |
| 8   | `CLAUDE.md` lost two pointers (H5 map, H6 notices)                                         | Fixed                                                                                                                                                                           |
| 9   | Findings are left open on the owner's page                                                 | Each has its line and reason above (16, 21, 28, 35): matters of taste, or the game's screens in every mode. None is large                                                       |
| 10  | The list tests of Stories 1 and 2 changed                                                  | Only the expected list of stories in the menu: opening the story forces it                                                                                                      |

The reviewer saw the later fixes too: one "should fix" (the open meadow east of the bowl lies two blocks higher, so the fire said "above" there: the level counts from three blocks on now, and the test walks with the real heights) and an outdated line in the details; both mended.

## For the Pi side

Nothing.

## Handover

- This is the chain's last package; H14 is not needed. Next: the owner plays (`docs/story-3-half-1-for-the-owner.md`); then a plan for the second half.
- From now on "The Second Hand" is listed: saved worlds must go on (plan, decision 5), so `resetBelow` may never be set.
- `scripts/playerEyes.mjs` can run such a relay again: `docs/trial-details.md`.
