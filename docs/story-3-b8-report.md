# Story 3, second half, B8 report: Pictures and fresh players

Plan: `docs/story-3-half-2b-plan.md`, section "B8". Branch `claude/story-3-half-2b-b8`. Package 12 of the chain of part B.

## In short

- Players who know nothing get through the whole second half and want to go on: seven legs, a pair and both endings, played twice, marks 3 to 5.
- They stumbled over words that were missing or came too late, over a lever nobody saw, and over two ways out that nobody showed. All of that is mended: words, plates, lamps.
- One pair did not get past the Dusk Door. It had never seen the lever that opens the short way back. Now the room says so; the next pair passed Hall and door in 74 calls, without a death.
- **No B9:** nothing larger is left to repair. Four wishes that would be new content are listed for the owner ("Suggestions").
- B7's tables were run again: the bands hold as they did before.

## What was built

1. **Tools:** `scripts/trialViews.mjs` takes pictures at a player's own screen (`desktop`, `phone`) and of any scenario (`lab=`). `scripts/playerEyes.mjs` begins a relay with a saved world (`from=`) and gives the guest of a pair the host's bag and level.
2. **Mends** in `src/story/story3/half2/`: the table "The findings". The storybook has every changed word.
3. **Tests:** `half2/relay2.test.ts` holds each mend in place.

## Acceptance criteria

| AC    | Result | Where                                                                                                                                                                                                                                                |
| ----- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ACx.0 | met    | `npm run check`, `npm run build` without warnings; pin untouched; `SAVE_FORMAT_VERSION` 10; `checkStory` clean; every text in both languages; a pair in a room. No new place, fight or mechanic, so no new scenario                                  |
| AC8.1 | met    | "The players": every leg was finished on the mended build, marks 3, 4, 4, 4, 4, 3, 3; the pair 5 and 4                                                                                                                                               |
| AC8.2 | met    | "The findings": mended or answered                                                                                                                                                                                                                   |
| AC8.3 | met    | game time in round two: the longest stay within ten blocks before an ending is 1.9 minutes, and no leg took longer than 10.4 minutes. After the open ending one player waited 5 minutes at home for the night, on purpose                            |
| AC8.4 | met    | four solo players: "at the full chest", where chapter 10 opens (both of leg 11), and "at the bowl behind the gate", as the Writer says (both of leg 12, one of them as the second choice). The pair of round one named the gate, for the same reason |
| AC8.5 | met    | No reference of the second half exists (B5a to B6b look with `scripts/trialViews.mjs`), and none of the others changed: `npm run affected` compares them. Looked at after the mends: "The pictures"                                                  |
| AC8.6 | met    | "B7's tables again"                                                                                                                                                                                                                                  |

## The players

Each a fresh sub-agent with a script that takes keys and answers with a picture and the texts on the screen, the world, the diary of those before, the book. "Calls" are what one command does; "played" is the time that their calls let pass.

**Round one**, on the build of B7:

| Leg               | Player                   |    Calls | Played, min |  Deaths | Lowest health | Hints | Would stop                                         |    Mark |
| ----------------- | ------------------------ | -------: | ----------: | ------: | ------------: | ----: | -------------------------------------------------- | ------: |
| 10 The Delve      | careful                  |      133 |         5.4 |       0 |             6 |     1 | with the sword                                     |       4 |
| 11 Before the Tor | tempted by everything    |       63 |         2.7 |       1 |             0 |     0 | at the full chest                                  |       4 |
| 12 The Gate Court | skimmer                  |      131 |         5.9 |       0 |             4 |     2 | after a lost fight, or at the bowl behind the gate |       4 |
| 13 The Quiet Hall | prepared                 |      193 |         7.8 |       0 |             2 |     1 | at the fire, after walking in a circle             |       4 |
| The Dusk Door     | loves riddles, in German |      221 |         8.0 |       2 |             0 |     1 | after the second death                             |       4 |
| The open ending   | curious                  |      127 |        13.8 |       0 |             5 |     0 | –                                                  |       4 |
| The sealed ending | curious                  |      145 |         7.1 |       1 |             0 |     0 | –                                                  |       4 |
| 12 and 13, a pair | two                      | 133 each |             | 1 and 2 |             0 |     0 | at the open gate; before the levers                | 4 and 5 |

**Round two**, on the mended build, everybody new:

| Leg               | Player              |    Calls | Played, min | Deaths | Lowest health | Hints | Would stop                  |    Mark |
| ----------------- | ------------------- | -------: | ----------: | -----: | ------------: | ----: | --------------------------- | ------: |
| 10 The Delve      | skimmer             |       32 |         1.6 |      0 |            28 |     0 | at "Chapter done: Iron"     |       3 |
| 11 Before the Tor | careful             |       92 |         4.2 |      0 |            30 |     1 | at the full chest           |       4 |
| 12 The Gate Court | prepared, in German |      162 |         9.0 |      0 |            13 |     2 | at the bowl behind the gate |       4 |
| 13 The Quiet Hall | impatient           |      128 |         4.7 |      1 |             0 |     0 | after the death             |       4 |
| The Dusk Door     | loves riddles       |      199 |        10.4 |      2 |             0 |     0 | after the second death      |       4 |
| The open ending   | curious             |      140 |         8.6 |      0 |             5 |     0 | at the grave                |       3 |
| The sealed ending | curious             |      132 |         8.7 |      0 |             5 |     0 | on the mountain             |       3 |
| 12 and 13, a pair | two                 | 170 each |             | 7 each |             0 |     3 | after the third death       | 4 and 4 |

The pair opened the gate and crossed the Hall, and the door opened once; then the calls were used up. So, after more mends:

| Leg                                | Player  |   Calls | Deaths | Lowest health | Hints | Would stop                    |    Mark |
| ---------------------------------- | ------- | ------: | -----: | ------------: | ----: | ----------------------------- | ------: |
| 13 and the Dusk Door, a new pair   | two     | 74 each |      0 |      6 and 14 |     0 | at the bowl before the levers | 5 and 4 |
| The open ending, up to the crown   | curious |      64 |      0 |             5 |     0 | at the grave                  |       4 |
| The sealed ending, up to the crown | curious |      44 |      0 |             5 |     0 | on the mountain               |       4 |

**What they said.** Nearly all trust Merrin more, "because her stones were true each time and cost her something"; some trust the Writer's honesty and fear its counting. Loved: iron that needs one cut, the eyes at the edge of the light, one flame at a time ("having to make it dark after making light all the way"), "Stone moves, ahead of you", the step out on to the mountain. All six players of an ending
would have pulled the right lever, because of Merrin's doubt. The marks 3 stand where little is ahead: after a chapter done in 32 calls, and after the endings.

## The findings

| No. | What they stumbled over                                                                                                                                                                  | What became of it                                                                                                              |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Both of the first pair ran past the bowl under the gate; it lies in the corner behind one                                                                                                | Notice at the head of the stair. Its first words sent two players searching the stair; now it names the room                   |
| 2   | Nobody knew an unlit cup (legs 10 and 11, the pair)                                                                                                                                      | The Hall's task says what one looks like; Merrin's stone in the gallery says "in the floor"                                    |
| 3   | The middle room has four doorways alike; one player went back by one                                                                                                                     | A plate beside each                                                                                                            |
| 4   | Its lever was not seen (second pair, seven deaths, always the whole way again) or not understood (leg 13)                                                                                | Notice at the first step into the room, another at the pull, a plate beside the door in the fire room                          |
| 5   | After two deaths without food each try is weaker than the last (the pair, the door)                                                                                                      | The door's task says to go home first and come back rested; the Writer's "Fill your bag" says it too                           |
| 6   | The eye's lever said the same for shut and open                                                                                                                                          | Two notices                                                                                                                    |
| 7   | "Go home. Sleep." was still the newest word at the Dusk Door                                                                                                                             | A newest word for who has crossed the Hall                                                                                     |
| 8   | The court's slate spoke of six feet when all three were dead                                                                                                                             | Its own words once they are beaten                                                                                             |
| 9   | The way up after the levers was searched for 12 and 20 calls                                                                                                                             | Both notices name the south wall. The two after that found it, the one who read the slate again at once                        |
| 10  | The stair to the crown was groped up in the dark                                                                                                                                         | A lamp straight ahead at every turn                                                                                            |
| 11  | The grave was not known for one, the way down not found (one died of falls)                                                                                                              | Notices outside, one for each ending                                                                                           |
| 12  | The slate at the right lever still explained the lever                                                                                                                                   | It shows the Writer's last word                                                                                                |
| 13  | "Nobody told you how": four players said that two voices had                                                                                                                             | Ending and task say that nobody could choose for you                                                                           |
| 14  | One player saw only one lever; "Eine Entscheidung treffen" is office German                                                                                                              | The task is "Pull one of the two levers", one left, one right                                                                  |
| 15  | The last door's corner and one side of the Bar Room were nearly black                                                                                                                    | Two brighter lamps, away from the window, which stays dark                                                                     |
| 16  | The court at dusk: 24 health gone unseen; by day 4                                                                                                                                       | The third hint says to go by day                                                                                               |
| 17  | C1: who carries the stores home in the dark dies at the door                                                                                                                             | The task says to be home before dark. The bots do not read it, so their share stays; the player of round two was home by day   |
| 18  | Supply trips felt like work (five players)                                                                                                                                               | A hint: more than six pieces in the chest is no loss. More is a matter of numbers, and B7 found that fewer pieces cure nothing |
| 19  | The lamp posts to the gate were not noticed (three of four solo players of leg 12); its entrance was searched                                                                            | The first hint names the grey square on the map and the side one goes in by                                                    |
| 20  | The ravine cost the German player 32 calls and three falls                                                                                                                               | Answered: open land, as the storybook wants it, with a way round; the others crossed it quickly                                |
| 21  | Iron lies nine blocks from the front door, or beside the Delve, so the Delve can be skipped                                                                                              | Answered: R15, digging stays free                                                                                              |
| 22  | "Protected areas" draw the whole plan of the Hall in red                                                                                                                                 | Answered: the Hall shows its outline, storybook section 13                                                                     |
| 23  | The closing card covers what the lever does; "(test)" in its title                                                                                                                       | Answered: the title goes with B10. The card at once is the rule of every story of the game                                     |
| 24  | Waiting by the slate at night, as it asks, brings nothing; no last word of Merrin's                                                                                                      | Suggestions 1 and 2                                                                                                            |
| 25  | After the open ending three Murklings stood beside a player at the light's edge and did not bite                                                                                         | Answered: they stay out of safe light                                                                                          |
| 26  | Bites from behind, packs on every try, half health after a death, "Too dangerous right now" at the bowl                                                                                  | Answered: the Hall's own rules, measured in B4b, B5a and B7                                                                    |
| 27  | Quick clicks on "Craft" do nothing while a piece is made (five players); a hint "Needs a pickaxe" at every wall; `Player 4524` in a room of the lab; old notices of levels in a scenario | Answered: the whole game's, or the lab's. The first is suggestion 3                                                            |
| 28  | Holes at home, the bed's hours by day, no path in the wood                                                                                                                               | First half: `docs/story-3/playtest.md`, C2                                                                                     |
| 29  | On a phone (844 × 390) the name of the thing in the hand lies over the notice                                                                                                            | The whole game's; suggestion 4                                                                                                 |

**Not mended although seen in the pictures:** the second lamp post is hidden by trees when one stands at the third. It belongs to the first half (pin).

## The pictures

Looked at: every new place at 960 × 540 by day; court, Delve, Dusk Door, Bar Room and both valleys by night; all but the ore hall's back on a phone; court, Delve, fire room and gallery at 1280 × 720 as well. After the mends: stair, Bar Room, fire room, middle room, crown.

| Place                                        | Verdict                                                                                        |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Delve, stair and tunnel                      | good: the glowing plate far below leads on                                                     |
| Long Gallery, ore hall                       | good: eyes and cups are seen, the stone reads well                                             |
| Gate Court                                   | good by day; by night nearly black (finding 16)                                                |
| Fire room, the Hall's mouths                 | good; the bowl lies behind one (1)                                                             |
| Quiet Hall                                   | dark, and right so: a lit cup is seen from the next, an unlit one only by its pale pillars (2) |
| Middle room                                  | even light, four doorways alike (3): plates                                                    |
| Dusk Door, its shaft                         | the best picture of the half: pale day on a white door                                         |
| Bar Room                                     | dim; levers and window read well, the last door's corner did not (15)                          |
| Stair to the crown                           | was dark at the turns (10), now each turn is seen                                              |
| Crown, cairn, view                           | good                                                                                           |
| Open valley by night, sealed valley by night | good: white eyes; lit posts down to the shore                                                  |

## B7's tables again

After the mends of finding 1 to 11, 14 to 18 (what came later is words only). `npx vite-node scripts/storyRun.ts -- --from morning`, seed 1346; in brackets B7.

| Player     | Ending        | Deaths, median / most | Minutes since the morning | Middle / aisle, points lost a half |
| ---------- | ------------- | --------------------- | ------------------------- | ---------------------------------- |
| careful    | 40 of 40 (40) | 0 / 3 (0 / 4)         | 39 (38)                   | 12.2 / 13.1 (12.2 / 13.5)          |
| hasty      | 40 of 40 (40) | 1 / 2 (1 / 2)         | 27 (27)                   | 12.1 / 12.6 (the same)             |
| unprepared | 39 of 40 (39) | 0 / 2 (0 / 2)         | 30 (30)                   | 12.9 / 12.9 (the same)             |
| night      | 40 of 40 (40) | 1 / 3 (1 / 3)         | 45 (46)                   | 12.1 / 13.3 (12.1 / 13.2)          |
| skimmer    | 39 of 40 (39) | 1 / 2 (1 / 2)         | 58 (58)                   | 12.3 / 12.4 (the same)             |
| pair       | 19 of 20 (20) | 0 / 2 (0 / 2)         | 45 (37)                   | 6.6 / 9.6 (6.7 / 9.3)              |

- **AC7.1** holds (36 of 40, pair 18 of 20). The pair without an ending gave up a hunt for meat before the Delve: B7's known issue 2.
- **AC7.2** as before: medians 0 to 1; Murklings round the home cause 62 % of the deaths, the band that no value cures (C1). Bots read no advice.
- **AC7.3** as before: lone players within 1.2, the pair's middle row cheaper by 3.0 (2.6).
- `scripts/hallRun.ts -- --real hall`: with food everybody gets through both halves, 10 to 12 points a half (17 to 18 who only runs), no bite in safe light.

## Decisions and deviations

- **The players were sub-agents,** not processes of their own: `claude -p` is not signed in in the cloud container (as in B5b). They saw the general rules file of the repository in their context, each said so, and none knew a place or a riddle.
- **Leg 13's second player and the pair's:** the pair of round two began before the court, the last one in the fire room, because the mends after it touch only what lies behind the gate.
- **The very last words** (findings 12, 13 and 19, and those of the review) were changed after the last players. No new player has read them; tests hold them.
- **The eye's notices** touch the Dusk Door's riddle: they say what the lever did, not what to do. One solo player and two pairs solved it with them, without a hint but for the pair that opened all three.
- **English texts are no longer word for word the plan's** where a finding changed them; the storybook was changed with them.
- **The builders' decisions** were read after round one.

## Constants and feel values

None. No value of `HALF2` changed.

## Review

An independent reviewer (a sub-agent that saw only the plan's section and the diff) found no blocker. The fixes are in the commit "story: what the review of B8 found".

| No. | Severity   | Finding                                                                                  | Settled                                                                   |
| --- | ---------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| 1   | should fix | German task of the Hall: "Dazwischen" pointed at the pillars                             | Fixed: "Zwischen den Schalen"                                             |
| 2   | should fix | The last cup has no pillars, so the task's words were false there                        | Fixed: "mostly"; the test looks at every cup                              |
| 3   | should fix | Three of the new lamps shone out of the mountain and told of the shut stair              | Fixed: from there on they lie in the step; a test looks at the outer side |
| 4   | should fix | In a room of two a notice reaches both, once: "this room" was wrong for who is elsewhere | Fixed: each notice names its place                                        |
| 5   | should fix | "The bowl carries you" is not true for who never filled the stores                       | Fixed: "go home first and come back rested"                               |
| 6   | note       | A test that changes blocks did not end with the light check                              | Fixed                                                                     |
| 7   | note       | The sealed ending's notice did not say the way down                                      | Fixed: "Westward it goes down" in both, asked by the test                 |
| 8   | note       | "In der Südwand geht es hinauf" is no German                                             | Fixed: "ist ein Weg nach oben frei"                                       |
| 9   | note       | "ums Haus", "vor der Dunkelheit"                                                         | Fixed: "rund ums Haus", "bevor es dunkel wird"                            |
| 10  | note       | `playerEyes.mjs`: `from=` without `story=` stored a world without a story                | Fixed                                                                     |
| 11  | note       | No view of the plates and the brighter lamp                                              | Fixed: four views, looked at                                              |
| 12  | note       | The detail file spoke of lamps in the outer wall only                                    | Fixed                                                                     |

## The tests of this session

- `npm run check` and `npm run build`: green, no warnings.
- `npm run affected`, once: its unit part green (186 tests). In this container its browser part needs `MC_CONTAINER_GPU_STALL=1`; run again so: 49 green.
- The browser tests of the second half and `e2e/german.spec.ts`: 49 of 50; the last one looked for the right lever's words in the first of its texts. Fixed, green.
- All unit files of Story 3 with their slow walks, the players of `src/bot/` that reach the Hall and the ending, the Hall's measuring, the rooms of two (50 files, 624 tests): green. After the review the walks of the crown and the endings again.

## The nightly at the start

Dispatched on `main`'s head `1a2b6d8`: 52375217153. Suite, coverage, brakes and perf are green; red is only the job of the known quarantine. No regression of the chain.

## Known issues

1. C1 (`docs/story-3/playtest.md`): the home by night, for bots as before.
2. A pair that opens the door with little health and no food can lose many tries; it can always go home by the bowl.

## Suggestions for the owner

New content or the whole game, so not built:

1. After the sealed ending, let the slates have one or two further words for who sits by them at night.
2. A last word of Merrin's in her pack or on the crown.
3. "Craft" could show that a piece is being made.
4. On a phone, notice and item name could share the space.

## For the Pi side

Nothing to do.

## Handover

- **For B10:** the title "(test)" goes. Signs are 53 of 64, areas 61 of 64. `half2/relay2.test.ts` and the relay's saves are independent of the story's id, but for `STORY_3_FULL`.
- **Next free ids:** actions 37, blocks 42.

## If the owner finds otherwise

| Finding                              | What to turn                                                                              | What must run again                                                 |
| ------------------------------------ | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| The notices say too much             | `BOWL_BELOW`, `SHORT_WAY` (`half2/voicesHall.ts`), `CROWN_NOTICES` (`half2/voicesEnd.ts`) | `half2/relay2.test.ts`, one new player for that leg                 |
| The plates spoil the middle room     | `PLATES` (`half2/voicesHall.ts`), the marker in `restRoom` (`half2/hall.ts`)              | `half2/hall.test.ts`, `relay2.test.ts`, the pictures `story-3-rest` |
| The stair to the crown is too bright | `drawShaft` (`half2/crown.ts`)                                                            | `half2/crown.test.ts`, `relay2.test.ts`                             |
