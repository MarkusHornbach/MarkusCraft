# Story 3, review 2: The Second Hand

Second and last independent review of `docs/story-3/storybook.md` by the four roles of
`docs/design/review-sheet.md`, December 2026. Spoilers: all of it. Numbers N1 to N13 are the findings of
this review; B and M numbers are those of `docs/story-3/review-1.md`.

## Verdict

**Final verdict: approved,** by the owner's decisions of 2026-12-22 on all 13 open majors (below). The storybook
has exactly these changes and the corrections of the minors listed at the end.

**Of the four roles, before that: not approved.** All four say _revise_. No role found a blocker. Merged, **13 majors** stay open:
six are rests of old findings, seven are new or were made by the revision.

The changed passages were not reviewed again by the roles: this was the last round. Their numbers were recomputed by the one who ran
the review; whether they feel right is for the trial section to show.

| Role          | Verdict | Blocker / major / minor, as raised | Review 1    |
| ------------- | ------- | ---------------------------------- | ----------- |
| Player        | revise  | 0 / 4 / 8                          | 0 / 7 / 12  |
| Puzzle solver | revise  | 0 / 3 / 8                          | 0 / 5 / 11  |
| Balance       | revise  | 0 / 7 / 12                         | 1 / 8 / 7   |
| Feasibility   | revise  | 0 / 12 / 12                        | 2 / 10 / 11 |

## How it was done

- Each role was a separate, new process that was given only a folder with its own input. Their logs
  were checked: none read a file outside its folder. Balance and feasibility also had a copy of the code without `docs/story-3/`,
  `docs/design/` and the root `CLAUDE.md`.
- Nobody was told of a first review: the lines of the storybook that name it were taken out of every copy.
- **Player:** without solutions, sections 5, 10, 12, 13 and 14, the note "What is true" and the sums of points. "The tale in
  short" lay in a second file, to be read last.
- **Puzzle solver:** only the player views and the texts read before. Taken out as well: the hints, and the line of puzzle 3
  that the rough stone can now be broken (it is the solution). Added: which fronts glow in puzzle 2, since the player
  view does not say it, and the rules of light a player has learned by then.
- The one who ran the review checked the main claims against the code and measured the disputed fights with
  the duel simulation at 22 and 30 health (200 fights each; below, "Measured").
- Nobody played anything. All numbers about Murklings, fire and death are still assumed.

## The findings of review 1

| No. | State                 | Judgement                                                                                                                                                      |
| --- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1  | **solved in part**    | The rule of light and the cup distances are right (recomputed: 20 apart = 9 dark steps, 15 apart = 4). The Murkling's bite is not: see N1. No longer a blocker |
| B2  | solved                | The cleft has a stair; feasibility found no place that shuts anyone in                                                                                         |
| M1  | solved                | The bunkhouse is on the main way; the player's desire there is 5 of 5                                                                                          |
| M2  | solved                | The last choice is at 5 of 5 (after review 1 the right lever stood at 2)                                                                                       |
| M3  | **open in part**      | The rejection (the fire stays at the entrance) is convincing. But the court gives six heartwood just before it, so the paid heal costs nothing: N3             |
| M4  | solved                | The Undercroft breaks the calm stretch and is one of the player's two high points                                                                              |
| M5  | **open in part**      | The fed fire works, balance praises it. Dying is still a cure for a badly hurt player: N4                                                                      |
| M6  | **open in part**      | The rejection (running stays) is convincing. But the closed grounds can be emptied one stump at a time from outside: N6                                        |
| M7  | solved                | The sums for the player who skips everything are right. One line about the player without mined ore is wrong; the explorer has a new problem: N7               |
| M8  | solved                | One gap: who never feeds the bowl gets no torches at the yard door (minor)                                                                                     |
| M9  | solved                | The rejection (no second prize in the Works) is convincing: no role missed one, and the empty vault is felt as the turn                                        |
| M10 | solved                | The sword's need is named in time. That heartwood heals stands only in section 13, not among the texts (minor)                                                 |
| M11 | solved in the numbers | Light 2 at the door, seven dark steps: right. What is missing is an answer from the door: N9                                                                   |
| M12 | solved                | The solver was 90 % sure, by thought                                                                                                                           |
| M13 | **open in part**      | A lever that stays asks only once: N10                                                                                                                         |
| M14 | **open in part**      | Most sights are right now. Two are not: Brow to gate, and the Tor's crown to the road: N11                                                                     |
| M15 | solved                | Ring, path and hole are in line                                                                                                                                |
| M16 | solved                | Every sign text is within 280 characters (recounted)                                                                                                           |
| M17 | **open in part**      | Four named needs are findable, but others are hidden in the text: N11                                                                                          |
| M18 | solved                | All appearing blocks stand in closed cells. The returning key could exist twice (minor)                                                                        |

- **Rejected minor** (level 7 opens nothing for the Hall): convincing, and said openly.
- **New problems made by the revision:** the six heartwood of the court (N3), the way to empty a closed ground (N6), the odd stone that gives
  the ring away (N8), the asking lever that stays (N10), the window too high above the Undercroft (N11).

## Open majors

| No. | Section                        | Problem                                                                                                                                                                                                                                                                                                                                  | What happens to the player                                                                                                                         | Raised by                    |
| --- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| N1  | 5, 10: Murkling numbers        | First bite after 1 s, but four dark steps take 0.7 to 0.9 s: they cost 0, not 1 to 3. Nine steps cost at most 6, not 9. Murklings wait at the edge of the light, where a sword (reach 3) kills them from safety                                                                                                                          | The Undercroft by day and the Hall's side aisle are free; the choice of row is none; the dark can be emptied with patience                         | Balance, feasibility         |
| N2  | 11 Quiet Hall                  | The peak repeats the Undercroft and the Delve: from cup to cup, for the third time. New are only the lever and the door at the end                                                                                                                                                                                                       | The desire is 3 where it should be highest; "one half could be cut without loss"                                                                   | Player                       |
| N3  | 7, 10, 11: supplies            | The court gives six heartwood in front of a fire; cooked meat stacks to 99. About 90 points of health and food plus six full heals stand against a loss of 15 to 30                                                                                                                                                                      | "Is it enough?" is never a question at the peak. Food is a chore for one player and no topic for the other                                         | Balance                      |
| N4  | 1 Rule of death                | "Dying is never the cheapest cure" is untrue: with 4 of 32 health and no food, death gives 16 health and the way to the fire                                                                                                                                                                                                             | Whoever is badly hurt jumps off a rock                                                                                                             | Balance, feasibility         |
| N5  | 6, 9: building                 | Nearly every important place is closed. Nothing on the main way needs anything of the player's own design; before the end, home answers with one line                                                                                                                                                                                    | In a block-building game the player can finish without having built anything they care for. Section 9 is the low point of desire (2)               | Player                       |
| N6  | 4, 10, 5: closed fight grounds | The stumps follow up to 24 blocks out of the gate. Outside, one dies in 2.6 s, before the 4-second rule works, and stays dead for 5 minutes. It is not said whether the others heal, nor whether the lock opens while they are outside                                                                                                   | The fight "that cannot be walked round" is won one by one at the gate. A player who tries to lure them gets no clear answer                        | Player, feasibility; balance |
| N7  | 7: points                      | Optional deeds give about 145 points. Who does them has level 7 with the first ingot, before the sword                                                                                                                                                                                                                                   | The keenest explorer has no growth in the whole last third                                                                                         | Balance                      |
| N8  | 4, puzzle 3                    | One stone of eight is visibly rough, and a text beside it says why: nothing is left to think. And the ring has taught "protected"; nothing says that this has changed                                                                                                                                                                    | The right stone is found at once, but perhaps never hit                                                                                            | Solver; player (minor)       |
| N9  | 4, puzzle 4                    | The right act happens twelve steps from the door, in the dark, under attack, and nothing tells that it worked. Read to the letter, the Bar Room's light can shut the door again                                                                                                                                                          | The player puts the torch back and drops the right idea                                                                                            | Solver; balance (minor)      |
| N10 | 4, puzzle 2                    | The asking lever is a switch that stays. Once pulled, it asks for ever                                                                                                                                                                                                                                                                   | After one walk the player tries all settings on the spot, in a minute                                                                              | Feasibility; solver (minor)  |
| N11 | 1, 2, 5, 12: the land          | (a) Start to Tor Gate is 320 to 360, not "within about 300". (b) The Hall is over 92 long; its end lies too far from the lamp road for the view from the crown. (c) Trees hide the gate lamps from the Brow. (d) The window is 16 above the Undercroft, safe light reaches 6. (e) "No natural camp within 40" fits about 3 worlds in 100 | The slate names lights that cannot be seen, the first lesson about light fails, the sealed ending hides its reward, and the world may not be found | Feasibility                  |
| N12 | 9, 10: rooms                   | The host has no light for places where only a guest stands (`src/net/authority.ts`)                                                                                                                                                                                                                                                      | A guest alone meets Murklings in lit cells or none at all, and lamp cups do not answer                                                             | Feasibility                  |
| N13 | Names                          | Story 1 already has a keeper Maren Ashwick, who left stones to read (`src/story/story1/story1.ts`)                                                                                                                                                                                                                                       | Who knows Story 1 looks for a link that does not exist                                                                                             | Feasibility                  |

**Majors lowered by the check:**

- _The Gate Court tests little_ (balance). Measured at 30 health, three of tier 2: with iron a careful player loses 27 % and a careless one 67 %,
  no deaths; with stone 47 % (2 % deaths) and 100 % (64 % deaths). So iron is felt, and the storybook's row is about
  right. Four enemies would kill 96 % of the careless even with iron. The number stays at three; the open rules are N6. Minor.
- _No text says that heartwood heals_ (player). Section 13 has such a notice; the player's copy did not contain it. It belongs into section 3. Minor.

**Measured for the trial:** two of tier 1 against a stone pickaxe at 22 health: a careless player always dies; a careful one
loses 64 % and dies in 9 of 100 fights, with two cooked meat in 1 of 100. So the lesson "a tool is no weapon" can fail for
a skilled player.

## Decisions of the owner

Each was put to the owner alone, with options and a recommendation. In 12 of 13 the owner took the
recommendation; in N5 more than it.

| No. | Decision                                                                                                                                                                                                      | Where in the storybook   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| N1  | New numbers: first bite after 0.5 s, then one every 0.5 s, 3 each, two Murklings by turns. They keep 4 blocks away from safe light and never bite into it. Runs of 4 / 7 / 9 steps cost 3 / 6 / 9 at a sprint | 5, 10                    |
| N2  | In the Hall's second half only one cup burns at a time                                                                                                                                                        | 3 section 11; 4 puzzle 4 |
| N3  | At most 6 pieces of food carried; the Gate Court gives 2 heartwood in all                                                                                                                                     | 1, 3, 7, 10              |
| N4  | Waking with half health or the health of 60 s before death, the lower, at least 6                                                                                                                             | 1, 10                    |
| N5  | **Both:** Murklings at Lowfire by night once the Works' back door is open, and a broken stretch of the Tor road on open land                                                                                  | 2, 3 section 9, 6        |
| N6  | Stumps never leave a closed ground; with no player inside the living heal and the dead return; the prize is shut until all are dead at once. Inner walls in the Gate Court                                    | 3 sections 3, 4, 10; 5   |
| N7  | Optional deeds give loot, not points; the court's 15 points go into the gate's task (85)                                                                                                                      | 3 "The book"; 7          |
| N8  | Eight equal stones, seven seen through the eye: the hidden one is looked for. A text says that it may be broken                                                                                               | 4 puzzle 3               |
| N9  | The Dusk Door answers with notices and stands open only while it is dark, until somebody has gone through                                                                                                     | 4 puzzle 4               |
| N10 | The asking lever springs back                                                                                                                                                                                 | 3 section 6; 4 puzzle 2  |
| N11 | The Tor stays where it is (about 360); the Hall folds back; gate lamps 12 high; a ledge 5 below the window; natural camps near the story are taken out                                                        | 1, 3 section 5, 10       |
| N12 | Light on the host is listed as engine work, needed before the story is played by two                                                                                                                          | 9, 10                    |
| N13 | The keeper is called **Merrin**                                                                                                                                                                               | everywhere               |
| –   | The small errors of text, number and list are corrected as well                                                                                                                                               | "Minors" below           |

**What the changes mean for each other.** A bowl's own light keeps Murklings 9 steps away, so rest at Lowfire needs none within 12. The Hall costs 24 (aisles) to 36 (middle rows) of 32 health and 6 at the door, against 32 health, six pieces of food and two to four heals.
The aisle is cheaper everywhere; what speaks for the middle row is the way back in the second half.

## Minors

**Corrected in the storybook:** nine keepers against six beds; how the Writer saved the player; the stone at the left lever ("as I go in"); "for the
dark only" said twice; the waking notices; sentences over 15 words among the signs, hints and stones that were found; the stone and the notice about heartwood; the level of a player
who mines no ore (5 at the sword); "dead in the second half"; 3 to 7 torches in the Hall; the iron corner stone above the yard door; plates that wait for the
beaten camp; which fire mouths glow; a notice for the Hall's lever; the reminder for the unfed bowl; the Tor's height (above y 85); protection under the Tor as a
shell; the walled-up gap; the appearing slate at the cairn; the tools missing in section 10.

**Left as they are, for the engine plan or the trial:**

- The glass lever of puzzle 2 can still be guessed: four of five works are read at a glance.
- The gallery can be passed by digging; then the sword is not felt on the way out.
- Cooking before the yard needs coal ore, the locker or the oak. After a defeat at the court the next game is far away.
- In the trial a skilled player may win the yard with the pickaxe (section 11 names it as a question).
- The lost key could exist twice when a guest returns. Whether one heartwood heals two players, and whether two biting Murklings count per
  player, is not settled.
- "Below 8" is the number a well-known game used for its monsters. It is a rule and no name or look, but worth knowing.

## The puzzles: solution against solution

| Puzzle          | Result                                    | Compared with the storybook                                                                   |
| --------------- | ----------------------------------------- | --------------------------------------------------------------------------------------------- |
| 1 Morning count | **solved** by thought, sure to 90 %       | Same solution. In review 1 the last step was a guess                                          |
| 2 The works     | **solved**, four levers read, one thought | Same solution, with the back of the oven expected before it was seen. One guess does the same |
| 3 Maren's eye   | **solved**, but seen, not thought         | Right stone to 95 %, breaking it only to 70 % (N8)                                            |
| 4 The Dusk Door | **solved** by thought, sure to 90 %       | Same solution, and the night way too. "The best of the four"                                  |

## The three weakest spots of each role

- **Player:** the Quiet Hall; heartwood without a word; building.
- **Puzzle solver:** the odd stone; the ring that said "protected"; the Dusk Door's silence.
- **Balance:** the dark that does not bite; riches at the peak; the Gate Court.
- **Feasibility:** the dark that does not bite; the Tor's distances; three gates with a cheap way round.

Desire by section (0 to 5): 4, 4, 4 (Stone Seat 3), 4, 5, 5, 4, 4, 2, 3, 3, 5. In review 1: 4, 3, 4 (3), 4, 3, 4, 3, 5, 3, 3, 4, 4.
The middle has gained most; the stretch from home to the Hall is now the weak one.

## What works and must be kept

The two voices; the five empty beds; the window seen before the dark; the oak lost and won; the morning count; the fed fire; the exact two
heartwood of the player who skips everything; stones that name an enemy's strength; no counted materials; taking one's own
last torch away, again the moment the player would tell a friend about.
