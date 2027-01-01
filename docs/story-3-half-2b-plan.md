# Story 3, second half, part B – plan: from the Delve to both endings

Planned 2026-12-27 with the owner (interactive planning session in a project thread). **Binding** (hard rules 3 and 6). It replaces the draft of part B in
`docs/story-3-half-2-plan.md`; part A there (A1 to A6) is built.

The design is `docs/story-3/storybook.md` ("SB 13" = play section 13, "SB section 10" = a chapter of the file). Spoilers for Story 3 are allowed everywhere.

## 1. Goal

A player who has finished the first half goes on: the Delve, iron, the stores, the Gate Court, the Quiet Hall, the Dusk Door, two levers, and one of two valleys. Alone and for two from the first
package. It is built beside `story-3` as the unlisted story `story-3-full`; the last package gives the owner's worlds the full story.

**The owner has not played the first half yet.** The findings come while the chain runs. Section 5 says what they may change and where that value lives, section 6 how they enter the chain.

## 2. What was found out for this plan

- **`main` after A6 (`311298b`) is sound:** nightly run 51989328438 has 865 browser tests, coverage, brakes and perf green. GitHub calls the run failed only because `padSoak` failed, which is in quarantine.
- **A6's three limits for the Hall** (a dark area of its own per row; at most `HOSTILE_CAP` 16 creatures awake; the Dusk Door's light needs a dark area without `when`) can be met together: section 7, B5a.
- **A fourth limit, found by reading `CreatureSim.wakeCamps`** (not played): packs wake within 48 blocks measured **on the map, whatever the height**, and a camp that does not fit under the cap waits without a word. With
  the Hall's four rows always there, a player who comes to the Gate Court over the mountain wakes the Hall first, and the court stands empty. After the open ending the same would empty the Tor's foot. So the rows are
  there only while somebody is under the Tor, and a test counts every place (AC0.4).
- **The ground under the Tor holds everything.** Drawn on the grid with the real land of seed 1346: the sketch in B5a has runs of 9 and 6 dark steps, no niche breaks into another room, and 21 of the 66 rows are still free.
  The lowest land over the Hall is y 54, over the Bar Room y 58. Over the door it is y 54, **inside the reserved box** (up to y 60): the shaft's whole length lies in closed ground, and nobody can have dug into it.

**Room under the limits** (story-3 today, about what part B adds, limit): areas 27 + 25 of 64; signs 34 + 14 of 64; chests 7 + 1 of 16; placements 22 + 14 of 64; camps 5 + 1 of 16; appearing blocks 18 + 20 of 64 (at most 256 cells each); **dark areas
4 + 11 of 16: one is left.** None has to be raised. A template holds at most 64 × 48 × 64 cells and 32 markers.

## 3. Decisions

**The owner's** (the scope of 2026-12-27; not to be asked again):

1. **R14:** two cups in the aisle (3 runs of 6) against 2 runs of 9 in the middle, in both halves of the Hall. **R15:** digging stays free, the ore hall is dark ground until the player lights it. **R16:** the Gate Court stays
   as designed. **Heartwood and sleep:** nothing changes; B7 looks at what is burned.
2. The stair to the crown stands from the start behind one stone. The chamber has at most 250 cells.
3. **The swap runs by itself** as the chain's last package (asked, 2026-12-27; waiting for the owner's go was recommended).
4. **Findings:** a clear one is built before the next package starts; one that leaves a real choice becomes one question to the owner, and the chain goes on meanwhile (asked, 2026-12-27).
5. **One new sentence** at the end of chapter 10's introduction: "The gate has waited for years. It can wait until you have slept." (asked, 2026-12-27).
6. Packages merge by themselves under `chain.md`, section 4.

**For every package:**

7. **`story-3` does not change** before the swap, except by a finding on the first half (section 6). Its pin (`src/story/story3/pin.test.ts`) is touched only by such a package and by B10.
8. **No save format change** (`SAVE_FORMAT_VERSION` stays 10), no change of Story 1, Story 2, the trial or Adventure.
9. **Data before code.** Part A built the engine. A package that needs a new rule of the engine takes the smallest optional field and says so in its report; a new mechanic for the player is a stop.
10. **World and player conditions stay apart;** what must be remembered is a flag, a block or a chest. Block, item, chapter and task ids are only appended.
11. **Alone and for two.** The host decides, the guest's screen shows. Three and four must not break anything; nothing is balanced for them.
12. **Texts:** English word for word as in the storybook and in this plan. The German is written new by `docs/german-style.md`, with a clue table and three fresh readers where a text carries a riddle (B5a, B5b, B6a). The names proposed there become final with their first text.
13. **What is open** takes the simplest form that keeps the storybook's text true; record it in the report. No question to the owner.

**Docs room.** Rules go to a new `docs/story-3-details-2.md` (one heading per package; `docs/story-3-details.md` is long enough), tools for authors to `docs/story-kit.md`. The nested `CLAUDE.md` files near their target get at most a pointer line, and
for it something moves out. `docs/architecture.md`: the row "Story 3, second half" of "Status of the latest parts" changes its cells, no new row. Reports: `docs/story-3-<package>-report.md` (`-b0-`, `-b4b-`, …), each with
"Handover", decisions, feel values, "For the Pi side", and **"If the owner finds otherwise"**: which value of section 5 this package made and what else must run again after a change.

## 4. Changes to the original scope

| Change                                                                                        | Reason                                                                                                                                       | Agreed               |
| --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| Part B is planned without the playtest                                                        | the owner does not want to wait; the cost of later findings is known                                                                         | owner, 2026-12-27    |
| 13 packages instead of B1 to B8: B0 before, B5 and B6 in two, the swap alone                  | B5 and B6 had 8 steps with rooms, solvers and measurements; B8 had pictures, five legs, repairs and the swap. No session carries that safely | owner, 2026-12-27    |
| A first small look at the balance after B4 (B4b)                                              | A6 could not say what a player still has when the Hall begins; the Hall must not be built on a guess                                         | owner, 2026-12-27    |
| The swap does not wait                                                                        | the owner's choice                                                                                                                           | owner, 2026-12-27    |
| One sentence more in chapter 10's introduction                                                | a place to stop after B3; the fire room has one in the storybook already                                                                     | owner, 2026-12-27    |
| No Murklings in the Delve's shaft and tunnel, only in the gallery and the ore hall            | the fallen floor is that stretch's obstacle; it leaves one dark area of 16 for findings                                                      | shown with this plan |
| Only the half of the Hall where somebody is has Murklings; of two players the farther one's   | the cap of 16. A partner who lags behind walks a quiet first half                                                                            | shown with this plan |
| Merrin's third camp stands inside the crown's box                                             | the rest of the Tor's top is open land: the owner may have built there. It can be reached from outside at any time, as in the storybook      | shown with this plan |
| The Bar Room lies above the Hall's level, up a passage and a short stair behind the Dusk Door | there it is right beside the crown's foot, and the way there is the bend that keeps its light from the door                                  | shown with this plan |
| After the left lever two old lamps burn in the last stretch of the Hall                       | "No Murkling is left anywhere", but the door's dark area may have no condition; light empties it                                             | shown with this plan |
| `story-3-full` stays as an unlisted second name of the story after the swap                   | a world the owner tried early still opens                                                                                                    | shown with this plan |

**Out of scope:** the easier difficulty; balance for three or four players; changes to the first half without a finding of the owner; new mechanics beyond the storybook; a new save format; changes to Story 1, Story 2 or Adventure.

## 5. What a finding may change, and where it lives

**The rule: one table of values, one function.** B0 makes `src/story/story3/half2/values.ts` with one frozen object `HALF2` (the only numbers of the second half that a finding may turn) and `fullStory(values = HALF2): Story`. Places
are **drawn from** the values, as `src/testing/plainHall.ts` draws its hall; the bot, tests and measuring scripts **read** them, none repeats a number. `values.test.ts` holds

- **the turned screws:** for each value one other allowed setting, with which `checkStory` finds nothing (AC0.3), so "cheap to change" is tested and not hoped;
- **the number words:** which sentence, in English and German, names which value ("Three cups", "Six feet", "six pieces of food"). A changed value turns this test red and it names the sentences to rewrite.

Numbers of the engine stay in `src/game/config.ts`. "Pays" = who does the work if the finding comes after that package was built; before, the package simply builds it that way.

| The playtest may say                              | The value                                                                                                                                                                                 | Built in     | Pays afterwards                                                                                                                                                                                                         |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The dark is a nuisance, or too easy               | `gallery.row`, `hall.half1.middle`, `.aisle`, `hall.half2.middle`, `.aisle` (`{ runs, steps }`); `hall.half1.lit` (its cups burn from the start: one dark half, not two); `packs.<place>` | B2, B5a      | finding package: values, `scripts/hallRun.ts --real`, pictures of that place. Middle rows up to 40 steps long and aisles up to 14 longer fit the drawing; the storybook's 4 × 4 beside 2 × 9 needs the side stair moved |
| Biters should be seen earlier                     | `MURKLING_*` in `config.ts`; they hold for the Undercroft too                                                                                                                             | engine       | **first-half finding** (pin), then the tables of gallery and Hall                                                                                                                                                       |
| Unseen biters are unfair                          | nothing is prepared: a sign of the bite is a new thing on the screen                                                                                                                      | –            | a finding package of its own, for all dark places; asks the owner first (a choice)                                                                                                                                      |
| Too much or too little doubt about the two voices | texts only, one file per place: `half2/voices*.ts`; no code or test repeats a sentence                                                                                                    | B4, B5a, B6a | finding package: texts, readers, no measuring                                                                                                                                                                           |
| The court is unfair, or too easy                  | `court.count`, `court.tier`, `court.wallHeight`; the last post's stone hangs on the count                                                                                                 | B4           | finding package: values, `scripts/duelRun.ts --court`                                                                                                                                                                   |
| Sleep and heartwood carry too far                 | `sleepPart` (default: `STORY3_SLEEP_PART`), `chests.<id>`; a third instead of half for the whole story is a first-half finding                                                            | B0, B2, B6a  | finding package: values, the players' tables                                                                                                                                                                            |
| Filling a chest is work, not play                 | `stores` (6), read by `foodIn`, task, hints and the full-bag words                                                                                                                        | B3           | finding package: value, sentences                                                                                                                                                                                       |
| Nights at home are errands                        | `darkAfterOpen`: the list of places (Lowfire, Brow, gate, Eight Stones, Tor's foot), any subset, also empty                                                                               | B6a          | finding package: value, one sentence in the owner's page                                                                                                                                                                |
| The riddles are a search                          | the door's answers, notices and hints: `half2/voicesDoor.ts`; `door.lastCup` (12 steps from cup to door)                                                                                  | B5b          | finding package: texts, one new solver                                                                                                                                                                                  |
| The ways are too long                             | `road.opens` (the stores, or the Delve's bowl), `road.stops` (the list)                                                                                                                   | B3           | finding package: value; the bot's ways                                                                                                                                                                                  |
| The half is too long or too short                 | no value of its own: the rows, the stores and the road above. The two places to stop: chapter 10's introduction (B3) and the Writer's word at the open gate (B4)                          | B3, B4       | as above                                                                                                                                                                                                                |
| Texts or names do not please                      | the `voices*.ts` files and the name table of `docs/german-style.md`                                                                                                                       | each package | finding package: texts                                                                                                                                                                                                  |
| Two players find it too easy                      | `court.perPlayer` (0) is **not** built ahead; `hall.oneFlame` (true)                                                                                                                      | B5a          | one more stump per player: a finding package with a small rule of the engine                                                                                                                                            |

## 6. How the owner's findings enter the chain

**The owner** writes "Finding: …" in the project chat, in their own words, at any time. Nothing else is needed.

1. **The coordinator** passes the message on to the package thread that runs (attached, so the words are the owner's; first line "Finding for the chain"). It starts and stops nothing for it.
2. **The running package** writes it word for word into the issue "Chain status", section "### Findings", as `F<n>, <date>, new: "…"`, answers "recorded", and goes on building. **A finding never interrupts a package.** Without a running
   package the thread that is started next does it.
3. **Into the repository:** the first commit of every package carries all findings of the issue that are not there yet into `docs/story-3/playtest.md` (B0 makes the file): number, date, words, kind, what became of it.
4. **Sorting** is done by a package right after its own merge, before it hands over. Look also at the project chat for findings nobody passed on (`read_project_chat`). Findings of one kind that belong together are one package.

| Kind                                                                                                                     | What happens                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **later**: concerns a place that is not built yet                                                                        | no package. The entry names the package that must build it so; every package reads the entries that name it before step 1, and its report says what it did with them                     |
| **built**: concerns a built place of the second half                                                                     | a finding package                                                                                                                                                                        |
| **first half**                                                                                                           | a finding package of its own, never mixed with the second half                                                                                                                           |
| **choice**: the words leave a real choice open, need something new for the player, or contradict a decision of section 3 | one decision card in this thread, with a recommendation, and the chain goes on. The answer makes it one of the kinds above; the thread that gets it writes it into the issue ("Answers") |
| **none**: works as designed, or known                                                                                    | the entry says why, the owner reads it in the thread's report                                                                                                                            |

5. **The row.** The sorting package inserts `F1`, `F2`, … (model `opus`, branch `claude/story-3-half-2b-f<n>`) into the issue's table **directly before the first row that has not started**, sets it to `handed over`, and names it as "Next" in its report "merged". The
   coordinator starts it like any package. The start message (section 9) allows it.
6. **The finding package** first writes its own section "Package F<n>" into `docs/story-3/playtest.md`: the findings, the result, three to six steps, criteria with numbers. That is the plan its reviewer gets. Then it builds, by the common criteria
   of section 7. It runs again what section 5 names; after B7 also the players' table of the changed place, after B8 also one new player for that leg.
7. **A first-half package** changes only what the owner's words name. It alone may update the pin, field by field, and its report lists each changed field. `story-3-full` takes the change over by itself, because it is made from the same data (AC0.2).
   Changes of blocks, areas or flags raise `story-3`'s `version` by one; where ground goes, `resettle` moves who stands there; the four saved worlds of `src/testing/saved/` must open and lose nothing. The owner is told in the project what will be
   different in their running world.
8. **When the chain is finished,** findings are ordinary tasks again. Since the swap (B10) the first half's data stand still as version 1; a change of either half goes into `half2/full.ts`, and
   fourteen saved worlds must open: `docs/story-3-details-2.md`, "The next version", instead of point 7.

## 7. The packages

**Order:** strictly one after the other, each from `main` with all earlier ones merged. **What a package reads:** its own section, sections 1 to 6, the common criteria below, the last report whole, "Handover" and "If the owner finds otherwise" of the earlier part B
reports, `docs/story-3/playtest.md`, and its "Read" line.

| No  | Package | Section                                        | Result                                                                                         | Model | Kind     |
| --- | ------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------- | ----- | -------- |
| 1   | B0      | "### B0: The full story beside the first half" | `story-3-full` exists and plays exactly like `story-3`; one table of values; three tests cured | opus  | build    |
| 2   | B1      | "### B1: The land opens"                       | the stones are gone, shaft, tunnel and broken road can be walked                               | opus  | build    |
| 3   | B2      | "### B2: The Delve"                            | iron and the sword, through the gallery or from above                                          | opus  | build    |
| 4   | B3      | "### B3: Before the Tor"                       | full stores join the bowls; the player travels                                                 | opus  | build    |
| 5   | B4      | "### B4: The Gate Court, and a breath"         | the fight, the key, the fire room                                                              | opus  | build    |
| 6   | B4b     | "### B4b: A first look at the balance"         | what a player still has at the Hall's mouth                                                    | opus  | balance  |
| 7   | B5a     | "### B5a: The Quiet Hall"                      | both halves can be crossed to the last cup                                                     | opus  | build    |
| 8   | B5b     | "### B5b: The Dusk Door and the Bar Room"      | the door is a riddle that is solved, and behind it lies the room with two levers               | opus  | build    |
| 9   | B6a     | "### B6a: The right lever, the open valley"    | the first ending, played to its last word                                                      | opus  | build    |
| 10  | B6b     | "### B6b: The left lever, the sealed valley"   | the second ending                                                                              | opus  | build    |
| 11  | B7      | "### B7: Test players and balance"             | every kind of player reaches both endings                                                      | opus  | balance  |
| 12  | B8      | "### B8: Pictures and fresh players"           | people who know nothing get through and want to go on                                          | opus  | pictures |
| 13  | B10     | "### B10: The swap"                            | the owner's worlds go on into the second half                                                  | opus  | build    |

**B9** (large repairs) has no row. Only if B8 leaves a list of repairs it could not settle, B8 inserts the row B9 (opus) before B10, as section 6, point 5 describes, and writes its section into its own report.

**Models:** `opus` for all. Nearly every package touches host and guest state, old worlds or German texts with a riddle; in B4b, B7 and B8 a wrong conclusion looks like a result.

**Who judges has built nothing.** Every package runs in a fresh thread, so B4b, B7 and B8 start without the builders' reasons. They keep it so: first run the players and look at the pictures, write the verdict down, **then** read the reports' decisions.
The players of B8's legs and the solvers of B5b see nothing but the game (`docs/design/review-sheet.md`, "Testing the reviewers first": processes of their own, not sub-agents that inherit this plan). After a mend the leg is played by a new one.

**Common criteria (ACx.0), in every package:** `npm run check` and `npm run build` pass without warnings; the pin is green and untouched (except as decision 7 says); `SAVE_FORMAT_VERSION` is 10; the tests of Story 1, Story 2, the trial and Adventure pass unchanged;
every text a player sees is in English and German; `checkStory` finds nothing in `story-3-full`; `World.verifyLight()` is 0 at the end of every test that sets blocks; the first half's bots reach the morning in `story-3-full`; a pair plays the package's new part in
a room; each new place, fight or mechanic has a lab scenario that starts at it; new specs have a line in `tests/areas.json`; nothing a finding may turn is repeated outside `HALF2`; no third-party asset or name; the report has the headings of
section 3.

### B0: The full story beside the first half

**Result:** the lab and Developer tools offer `story-3-full`. It plays exactly like `story-3`, and from here on each package adds to it. **Report:** `docs/story-3-b0-report.md`. **Out of scope:** any new place, any new text a player sees. **Size:** 6 steps.
This package takes over the planning session's branch and brings this plan along.

**Read:** `src/story/story3/CLAUDE.md`, `story3.ts`, `pin.test.ts`; `docs/story-3-details.md` (A1, A5); `docs/story-3-a5-report.md`; `tests/quarantine.json`; `docs/test-tiers.md` ("Quarantine").
**Files:** new `src/story/story3/half2/values.ts`, `full.ts`; `src/story/story.ts`; new `docs/story-3/playtest.md`, `docs/story-3-details-2.md`; `e2e/germanWalk.ts`, `e2e/piSite.ts`, `e2e/padSoak.spec.ts`.

**Decisions.**

- `fullStory(values)` starts from `STORY_3`'s own objects and replaces entries **by id**, so a change of the first half arrives by itself. A list `REPLACED` names every id that differs, with the package that did it.
- `story-3-full` has the same seed, base, ids and flags, `listed: false`, version 1, and the name "The Second Hand (test)" / "Die zweite Handschrift (Test)", so nobody takes it for the real one.
- `HALF2` gets its first values and the two tests of section 5. A value enters it with the package that uses it.
- The three quarantined tests are cured by their entries' own words: `helpLanguage` AC7.4 waits for lock or pause after a closed screen, as the two other walks do; `piStorage` AC-B7 marks a cell of the player's own chunk; `padSoak` Part B leaves the language buttons out.
  Each leaves the list after its repeat run is green 20 of 20. One that is still red stays, with what was learned; the 30 days end on 2027-01-25.
- The storybook gets what was decided for it: R14's rows and texts' numbers in SB 13, chapter 10's sentence, the table of section 4. The comment in `pin.test.ts` points here.

**Steps.** 1 the three tests. 2 `values.ts`, `fullStory`, the story in `STORIES`. 3 the comparison with `story-3`. 4 the count of awake creatures. 5 the players of the first half in it, scenario `story-3-full`, `scripts/storyRun.ts --story`. 6 `playtest.md`, storybook, docs.

**Criteria.**

- AC0.1 (unit) `storyPin` of the two stories differs in `id`, `name`, `listed` and in nothing else.
- AC0.2 (unit) A sign, a rule, a camp and a template changed on a copy of `story-3` arrive in `fullStory`.
- AC0.3 (unit) Each value of `HALF2` has another setting in the test, and `checkStory` accepts the story made with it.
- AC0.4 (unit) **The count:** for a story, its flags by stage and day or night, no point of the land has more than `HOSTILE_CAP` hostile creatures of story camps and dark areas within `CAMP_WAKE_RADIUS`, measured on the map as the sim does. A made-up story with one pack too many turns it red. A place of the first half that has more already is named in the test and the report, not changed. It runs for `story-3-full` from
  now on in every package.
- AC0.5 (slow unit) The bot reaches the morning in `story-3-full`, 3 beginnings, alone and as a pair.
- AC0.6 The three tests are out of quarantine with 20 of 20 each, or the report says why not.

### B1: The land opens

**Result:** in `story-3-full` the stones over the Delve and in the court are gone, the shaft can be climbed down, the tunnel's fallen floor crossed, the broken road bridged; chapter 8 opens. **Report:** `docs/story-3-b1-report.md`. **Out of scope:** the gallery and what lies behind it (its mouth is a
wall with Merrin's stone), the court's fight, the fire road. **Size:** 6 steps.

**Read:** SB 10 (first two points), SB 11 ("The broken road"), SB sections 2 (The Delve), 10 ("The map, and from when") and 15; `reserved.ts`, `later.ts`; `docs/story-3-details.md` (H7, H8, A5); `docs/story-kit.md` ("Versions").
**Files:** new `half2/delve.ts`, `half2/voicesDelve.ts`; `half2/full.ts`, `half2/values.ts`; `src/testing/nextHalf.ts` (the rehearsal stays as it is).

**Decisions.**

- _The shaft_ under the wheel tower: 5 wide, a stair of keepers' steps round its wall, down to the gallery's level (floor about y 20; the gallery's box is y 10 to 44). It becomes open land with the tunnel; closed stay the tower, the bowl and its stone (their own cells). At its foot room for a campfire.
- _The tunnel_ leads towards −z, 12 to 18 long, with a gap in its floor 6 wide and 4 deep: a fall costs nothing that kills, and at one side fallen stones lead out.
- _The filling of natural caves stays,_ also where land opens, so no old cave appears in a saved world.
- _The broken road_ has been in the land since H8; only its protection goes. The bridge stumps stay.
- _The court:_ the stones go; the court is empty and its gate shut, with the first-half slate's place kept for B4's words.
- _Chapter 8_ opens after chapter 7: the first half's ending does not come in the full story. Iron recipes with task 1601, the iron layer, filled chests and the Delve's mark with the key; Merrin's cellar stone and the slates of tower and court in their full words.
- _For saved worlds:_ `resettle` for the shaft's mouth and the court with markers beside them; tested here on the four saved worlds, used in B10.

**Steps.** 1 shaft and stair. 2 tunnel and gap. 3 the bowl, slate and stone. 4 the road's and the court's opening. 5 chapter 8, map, recipes, texts in both languages. 6 saved worlds, scenario `story-3-delve`, browser, a look by day and night.

**Criteria.**

- AC1.1 (bot) From the tower to the gallery's mouth and back up, by the stair, 5 beginnings, without a block set except at the gap, no damage above 4.
- AC1.2 (unit) From every cell a player can fall to in shaft, tunnel, gap and road one can walk or climb out without a tool, or dig (open land).
- AC1.3 (unit) The four saved worlds open in the full story: chapter 8 is open for `finished` and `room`, everything of A5's table is kept, who stood on the stones or in the court stands on firm ground.
- AC1.4 (unit) Map: iron layer, filled chests and the Delve's mark appear with the key, and not one step before.
- AC1.5 (unit) Tower, bowl, posts and court are protected; one block beside the shaft's stair and in the tunnel is not.
- AC1.6 (browser, `e2e/story3Delve.spec.ts`) Chapter 8's page, the two signs in English and German, down the stair, no console message.

### B2: The Delve

**Result:** chapter 8 can be finished: through the Long Gallery or from above into the dark ore hall, iron, the sword, and back. **Report:** `docs/story-3-b2-report.md`. **Out of scope:** the Hall, the fire road. **Size:** 6 steps.

**Read:** SB 10; SB section 5 ("The Long Gallery"); R15 (section 3); `docs/story-3-a6-report.md` ("The gallery", "Handover"); `src/testing/plainHall.ts`; `docs/trial-details.md` ("The Murkling"); `docs/story-3-details.md` (H2).
**Files:** new `half2/row.ts` (draws lanes, cups and niches from a row; B5a uses it too), `half2/gallery.ts`, `half2/oreHall.ts`; `src/testing/hallRun.ts`, `scripts/hallRun.ts` (`--real`); `src/bot/`.

**Decisions.**

- _The gallery_ from `gallery.row` (3 runs of 9): cups 20 apart, niches 5 deep on the side away from the lamps, closed ground, one dark area of 6. It keeps clear of the natural shaft (x 135 to 143, z −59 to −51). The cups stay lit for good. The map narrows to its outline.
- _The ore hall_ behind it, about 20 × 20 and 6 high, becomes **open land with a dark area of its own** (6 awake, no condition): who digs down from above meets them, and light empties it for good, cell by cell. At least 12 iron ore in reach of the floor, stone for a furnace, Merrin's second camp with its stone.
- _The sword_ counts wherever the iron came from (SB, "In another order").
- _Measuring:_ `scripts/hallRun.ts --real gallery` plays the built gallery with A6's three players and starts. B4b and B7 use the same door.

**Steps.** 1 `row.ts` with tests on cup and dark steps. 2 the gallery. 3 the ore hall. 4 chapter 8's task, hints, texts, mark, second camp. 5 the bot's two ways, the pair. 6 tables, scenarios `story-3-gallery`, `story-3-ore`, browser, pictures.

**Criteria.**

- AC2.1 (unit) `row.ts` gives each run exactly the row's dark steps for 4, 6, 7 and 9, and every cup lights both its ends safely; no niche opens into another room.
- AC2.2 (bot) Chapter 8 is finished through the gallery and from above, 5 beginnings each; a pair through the gallery, 3.
- AC2.3 (measured, 40 runs a line) In with stone, 28 health and 6 food, out with iron: at most 10 % of the careful die; without food at least 60 % turn back or die. The means lie within 3 health a run of A6's gallery, or the report says why.
- AC2.4 (unit) The ore hall: dark, 6 awake within 5 s for somebody who dug down from above, also for a guest alone with the host 200 blocks away; with every cell lit none is awake.
- AC2.5 (unit) 350 points before the sword's task and 390 after it for who skips everything optional: level 6 with the sword's task.
- AC2.6 (unit) Fire stands in the gallery only in the cups; in the ore hall anywhere.
- AC2.7 (browser, `e2e/story3Gallery.spec.ts`) A cup lit, a bite in the dark, the outline on the map; pictures of gallery and hall, lit and dark, with a verdict each.

### B3: Before the Tor

**Result:** six pieces of food in one chest at home join the bowls of Lowfire, the Waygate and the Delve; the Writer and the book say that the evening may end here. **Report:** `docs/story-3-b3-report.md`. **Out of scope:** the court, the fire room's stop (B4), the road's end (B6b). **Size:** 5 steps.

**Read:** SB 11; SB section 10 ("The second further mechanic: the fire road"); SB section 6 (stage 4); `docs/story-3-details.md` (A3, A4); `docs/story-kit.md` ("Food in a chest …").
**Files:** new `half2/road.ts`, `half2/voicesRoad.ts`; `half2/values.ts`, `full.ts`; `book.ts` only through `full.ts`.

**Decisions.**

- _Home stage 4_ (task 1901): `foodIn` with `stores` on the home ground. It sets `home.stage-4`; `road.opens` names the condition that opens the road (default: that flag).
- _Stops,_ in this order: Lowfire (`known`: `bowl.fed`), the Waygate (`known`: the engine's flag of the bowl one was told of or used), the wheel tower. Names as a player calls the place. The Tor's fire room follows in B4, never the Bar Room.
- _Words:_ the newest words of SB 10 and SB 11, the notice, Merrin's stone at the tower's bowl; no lamp post burns yet.
- **A place to stop:** chapter 10's page opens at that moment, at home, with the new sentence (section 3, point 5; German new). Whoever saves here finds chapter 10 open, the bed near and nothing awake by day.
- _Emberglass and the iron block_ come with level 6 (recipes as in the book today; only their "later" goes).

**Steps.** 1 the stores and the task. 2 the road and its stops. 3 the newest words, notices, chapter 9 and 10's texts, German readers. 4 the bot and the pair, ways measured. 5 scenario `story-3-stores`, browser, German walk.

**Criteria.**

- AC3.1 (unit) The sixth piece in one chest opens the road in the same second; three and three in two chests do not. With `stores` 4 the task, hints and road follow.
- AC3.2 (bot) From each stop to each other, alone and as a pair; every way home from Delve and Waygate takes at most 20 s of player time.
- AC3.3 (unit) A world of the first half that never wrote a `road.` flag knows Lowfire and the Waygate, and the Delve only after its bowl was used.
- AC3.4 (unit) 395 points and level 6 for who skips everything optional.
- AC3.5 (unit) After the stores: saved, loaded, same place, chapter 10's page not shown twice; by day no hostile creature is awake within 48 blocks of the bowl; by night the finished home allows the sleep.
- AC3.6 (browser, `e2e/story3Road.spec.ts`) Chest filled, notice, list with three names in both languages, one journey.

### B4: The Gate Court, and a breath

**Result:** three old stumps, the grille, the key, the gate, a stair down to a fire: and from there home in one step. **Report:** `docs/story-3-b4-report.md`. **Out of scope:** the Hall (its mouth is shut by a wall with the slate beside it), the stair to the crown. **Size:** 7 steps.

**Read:** SB 12; SB section 5 ("The Gate Court", "Closed fighting grounds"); R16; section 2 (fourth limit); `docs/story-3-details.md` (A1, H8, H9 "Thorn Heart"); `docs/trial-details.md` ("closed grounds, yard duels"); `src/story/templates/CLAUDE.md`.
**Files:** new `half2/court.ts`, `half2/fireRoom.ts`, `half2/crown.ts`, `half2/voicesTor.ts`; `scripts/duelRun.ts` (`--court`).

**Decisions.**

- _The court_ (closed ground, 21 to 23 wide): `court.count` stumps of `court.tier`, old inner walls `court.wallHeight` high with three gaps a player and a stump pass; the camp keeps to its ground and is the last in the camp list. The stone at the last post counts them. No bowl here: the walk or a campfire is the price.
- _Grille, lock, gate:_ A1's pattern (`kit-lock`). The gate's appearing marker leaves the keyhole's cell to the grille. The key is used up, for everybody, for good.
- _The stair_ goes down from the court (floor y 56) to the fire room (floor about y 38) at the west end of the box: 8 × 8 with a bowl, slate, stone and light of its own.
- _The fire room is a stop_ only after its bowl was used on foot. Its slate shows the Writer's word at the open gate ("… Go home. Sleep. Fill your bag. Then come down to me."): the second place to stop.
- _The Tor's top:_ Merrin's third camp and its stone inside the crown's box, open from outside at any time.
- _Pictures:_ court from the last post, from inside, the gate, the room.

**Steps.** 1 the court and its walls. 2 the camp, duels. 3 grille, lock, gate. 4 stair and fire room, fourth stop. 5 the crown's box with the third camp. 6 texts in both languages, chapter 10's first task. 7 bot, pair, scenarios `story-3-court`, `story-3-fire-room`, browser.

**Criteria.**

- AC4.1 (measured, 80 duels a row, inner walls standing) With iron and 30 health at most 5 % of the careful die. With stone and 28 health the careless always die. The numbers of the plan of part A stand beside them.
- AC4.2 (unit) Nobody gets past the gate without fight and key: no jump, no block, no dig, no way over the wall, from inside or outside; while one stump lives the lock cannot be used.
- AC4.3 (unit) **All three stand in the court** within 5 s, for a player who comes along the road, from the Tor's top, or alone as a guest with the host at Lowfire, also in a copy of the story with all four rows of B5a's table.
- AC4.4 (unit, room) The guest unlocks with the key; the gate is open in both worlds; leaving the room before that brings the key back to its chest.
- AC4.5 (unit) The fire room is in no list before its bowl was used, and after that in both players' lists. 470 points and level 7 with the gate.
- AC4.6 (bot) From the full stores through the court to the fire room and home, 5 beginnings; a pair, 3. In the fire room, saved and loaded: same place, nothing hostile awake within 12 steps, by night "Sleep" is offered.
- AC4.7 (browser, `e2e/story3Court.spec.ts`) The shut gate's answer, the lock, the open gate; pictures with a verdict each.

### B4b: A first look at the balance

**Result:** a table of what each kind of player carries into the Hall, and a clear yes or no to building it with the planned rows. **Report:** `docs/story-3-b4b-report.md`. **Out of scope:** content, texts, the Hall, changing a rule of the engine. **Size:** 4 steps. **Kind:** balance.

**Read:** `docs/story-3-a6-report.md` ("The numbers"); `docs/story-3-details.md` (H12); `docs/story-3-h12-report.md` ("Feel values and assumptions"); only the "Handover" of B2 to B4 (their decisions after the tables stand).
**Files:** `src/bot/halfPlayer.ts` (goals from the first morning to the fire room), `src/bot/skimmer.ts`, `src/testing/halfPair.ts`, `scripts/storyRun.ts` (`--from morning --until fire-room`); `half2/values.ts`.

**Decisions.**

- The players of the first half (careful, hasty, unprepared, night, skimmer, the pair) go on from **their own** finished first halves, not from a made-up state.
- They may travel by the fire road, sleep, hunt, burn heartwood, forge, go in by the gallery or from above, as `LAND_HABITS` draws it.
- It may correct values of `HALF2` for Delve, stores and court, each with the table before and after. It builds no place and no rule.
- **A band that no value cures** is not a stop: it goes into `docs/story-3/playtest.md` as a finding of the chain, and B7 meets it again. Only a player who cannot get through at all is a stop.

**Steps.** 1 the players' new goals and facts. 2 the runs and the tables. 3 the Hall's rows (`scripts/hallRun.ts`) from the starts found. 4 corrections, report with one recommendation for B5a.

**Criteria.**

- AC4b.1 At least 18 of 20 of each kind and 9 of 10 pairs reach the fire room; median deaths from the morning on at most 3.
- AC4b.2 The table shows for each kind, at the fire room's door: health, food, heartwood, torches, minutes, deaths by place, and food left at home.
- AC4b.3 The plain hall (3 × 6 and 2 × 9) is played from the median and from the poorest quarter of these starts; the report says how many deaths each costs and whether the rows stay. They stay if the careful player has at most 1 death from the median start.
- AC4b.4 All tables print in at most 12 minutes with four processes, twice the same with the same seed.

### B5a: The Quiet Hall

**Result:** from the fire room through two dark halves to the last cup, with the rest room, its side stair and the one flame. **Report:** `docs/story-3-b5a-report.md`. **Out of scope:** the Dusk Door and its shaft (the last stretch ends at a wall; nothing answers there yet), the Bar Room. **Size:** 7 steps.

**Read:** SB 13; R14; section 2 of this plan; `docs/story-3-a6-report.md` (whole); `docs/story-3-details.md` (H2, A2, A6); B4b's report whole; `src/testing/plainHall.ts`.
**Files:** new `half2/hall.ts`, `half2/voicesHall.ts`; `half2/row.ts`, `values.ts`; `scripts/hallRun.ts` (`--real hall`).

**Decisions.**

- **The layout** (checked on the grid while planning; u = x − 285, w = z + 75, floor y 38, roof y 42, a lane is 3 wide):

  ```text
  w  5–7    u  2–19   behind the door (B5b): the passage that bends away and climbs to the Bar Room
  w  9–13             niches of aisle 2 (away from its lamps)
  w 14–16   u  7–49   aisle 2,  3 runs of 6, enters from the rest room at w 15, turns to the last cup at u 8
  w 17–19   u  2–4    … last stretch goes on to the Dusk Door at (3, 18)
  w 20–24             niches of middle 2
  w 25–27   u  2–49   middle 2, 2 runs of 9, w 26 from the rest room (u 48) to the last cup (u 8), then the last stretch
  w 35–37   u  7–49   middle 1, 2 runs of 9, w 36 from the mouth (u 8) to the rest room (u 48)
  w 38–42             niches of middle 1
  w 46–48   u  7–49   aisle 1,  3 runs of 6, from the mouth down to w 47 and along
  w 49–53             niches of aisle 1
  u  1–6    w 38–44   the fire room (B4), under the gate at w 44
  u 50–54   w 12–50   the rest room, over both halves
  w 55–59   u  1–54   free: the side stair from the rest room back to the fire room, lit
  ```

  The box is u 0 to 60, w 0 to 65, so rows of other values fit. If B4 built the fire room elsewhere, the sketch moves, its rules stay.

- **Five dark areas** meet A6's limits and the fourth one:

  | Dark area                  | Awake | There while (`when`)                             |
  | -------------------------- | ----: | ------------------------------------------------ |
  | `hall-1-middle`            |     6 | `hall.in-1` and not `hall.in-2`, not sealed      |
  | `hall-1-aisle`             |     6 | the same                                         |
  | `hall-2-middle`            |     6 | `hall.in-2`, not sealed                          |
  | `hall-2-aisle`             |     6 | the same                                         |
  | `hall-door` (last stretch) |     4 | always: **no `when`**, so a room knows its light |

  Two triggers set and clear each flag by `anyIn`: `hall.in-1` on the gate's stair, in the fire room and the first half; `hall.in-2` in the rest room, the second half and the last stretch. So 6 + 6 + 4 = 16 is the most at any moment, none are there for somebody in the court or on the Tor, and nobody pays for a row they did not take. `packs` holds the
  counts; AC0.4 guards the sum.

- _The rows_ from `hall.half1` and `hall.half2`; `hall.half1.lit` lets the first half's cups burn from the start. Cups of the first half stay lit; the second half has **one flame** with the last cup in it.
- _The rest room_ is lit and has no fire. Its lever opens the side stair for good. A death in the second half costs that half only.
- _The map_ shows the outline only. Texts: slate and stone exist since B4; new are the rest room's stone, two of chapter 10's tasks and their hints.

**Steps.** 1 the drawing from the values. 2 dark areas and flags. 3 rest room, lever, side stair. 4 the one flame. 5 texts, tasks, German readers. 6 `--real hall`: bot, players, pair. 7 scenarios `story-3-hall`, `story-3-rest`, browser, pictures.

**Criteria.**

- AC5a.1 (unit) Each row has the dark steps its value says; no cell belongs to two rows; every wall between two rooms is at least one block; the whole Hall lies in the reserved box with 5 blocks of ground over it.
- AC5a.2 (unit) **Both rows of the half one enters are filled:** 6 and 6 awake within 3 s of stepping on the stair (first half) or into the rest room (second), whichever way one came; for a guest alone within 6 s; never more than 16; after stepping back into the first half its packs are there within 3 s.
- AC5a.3 (measured, 40 runs a line, five beginnings) From 32 health with 6 food at most 5 % of the careful and the hasty die, with either row in either half; the two rows' losses for the careful lie within 5 health of each other.
- AC5a.4 (unit) With two players in different halves the second half is filled and the first empty, and nothing flickers (at most one change in 10 s) while both stand still.
- AC5a.5 (unit) The next cup lit puts the last out in both worlds, also after a reload; the first half's cups stay.
- AC5a.6 (unit) After a death in the second half the player reaches the rest room by the side stair without one dark step.
- AC5a.7 (bot) Fire room to last cup by both rows, 5 beginnings; a pair, 3; the task "Cross the Quiet Hall" done: 520 points.
- AC5a.8 (unit) The Hall with rows 2 × 7 and 3 × 4, with one half lit, and with 4 a pack is drawn, checked and crossed by the bot.
- AC5a.9 (browser, `e2e/story3Hall.spec.ts`) A cup lit, the flame that goes out, the lever, the stair; pictures from both mouths with a verdict each.

### B5b: The Dusk Door and the Bar Room

**Result:** who gives up the last light gets through, and stands before a window and two levers. **Report:** `docs/story-3-b5b-report.md`. **Out of scope:** what the levers do (they do not move yet), the stair to the crown. **Size:** 6 steps.

**Read:** SB puzzle 4; SB 14 (the room, before the choice); `docs/story-3-details.md` (A1, A2); `docs/story-kit.md` ("A door that opens in the dark"); `docs/design/review-sheet.md` (role 2); `docs/german-style.md` ("Before a text goes in").
**Files:** new `half2/duskDoor.ts`, `half2/barRoom.ts`, `half2/voicesDoor.ts`, `half2/voicesBar.ts`.

**Decisions.**

- _The door_ is `kit-dusk`'s recipe: triggers on `lightAt` and `anyIn`, a lock without a key that answers "There is still light on this door.", "passed" for good. Its `light` marker lies in `hall-door`.
- _The shaft_ goes straight up from the door (x 288, z −57, land at y 54), glazed at the bottom and at the top, all of it inside the reserved box; the slide lies under the lower glass, moved by the lever beside the last cup. By day its light alone keeps the door shut.
- _Behind the door_ a passage runs on at the Hall's level to w 5 to 7, turns, and climbs only from u 18 on (before that the land is too low over it) into the Bar Room (floor about y 46, u 20 to 34, w 6 to 24, under land at y 58 or more). Its first lamp is at least 14 steps of way from the door. A bowl (a place to wake, never a stop), old glowing stone, no enemy.
- _The window_ of glass and the chamber behind it: **at most 250 cells of air**, dark, with bars, pack (a chest, seen through the glass), bed, cold fire ring, and a bend so that it does not end in sight. The pushed-out stone under the window; slate right, stone left.
- _Solvers:_ three fresh ones who get the game's pictures, texts and keys from the fire room on, and no hint; one of them in German.

**Steps.** 1 the shaft, slide and lever. 2 the door and its answers. 3 the stair and the Bar Room. 4 window and chamber. 5 texts, tasks, clue table, German readers. 6 bot, pair, solvers, scenarios `story-3-dusk`, `story-3-bar`, browser.

**Criteria.**

- AC5b.1 (unit) A2's table of lights on the real door, by day and by night, alone, and in a room with the host at Lowfire; the shaft lights the door by day at every hour of the day.
- AC5b.2 (unit) The Bar Room's light at the door is 0 with the door open; the door does not flicker (at most one change in 10 s) with one player in the stretch and one in the Bar Room.
- AC5b.3 (unit) No way past the door or into shaft, chamber or Bar Room from the land above, also for somebody who digs down to the box from every column over it.
- AC5b.4 At least two of the three solvers open the door without the third hint; what each believed is in the report. Fewer: texts are mended and three new ones try; fewer again: stop rule 4.
- AC5b.5 (bot) From the rest room to the Bar Room by day and by night, 5 beginnings; a pair, 3; 560 points.
- AC5b.6 (measured) The stretch to the door costs the careful player 6 to 11 health on average, as in A6's table (7.7 to 8.7) or the report says why.
- AC5b.7 (browser, `e2e/story3DuskDoor.spec.ts`) The answer, the slide, torch out, open; the Bar Room and the window as pictures with a verdict each.

### B6a: The right lever, the open valley

**Result:** the bars lift, the Writer keeps its word, and the valley has nights. **Report:** `docs/story-3-b6a-report.md`. **Out of scope:** what the left lever changes (it is there and refuses to move until B6b; nobody but tests sees this state). **Size:** 7 steps.

**Read:** SB 14; SB section 8 ("After the end"); SB section 6 (stage 5); `docs/story-3-details.md` (H3, H5, H11); `docs/story-kit.md` (levers, `news`, appearing blocks).
**Files:** new `half2/choice.ts`, `half2/open.ts`, `half2/voicesEnd.ts`; `half2/crown.ts`.

**Decisions.**

- _The choice:_ chapter 11, one task (0 points, no hints). The first lever pulled counts for everybody and for good (`end.open` or `end.sealed`, never both: each trigger asks that the other is not set); the other lever's cell turns to wardstone. Two pulls in the same tick: the host's order decides.
- _The crown's stair_ is drawn whole from the start, from the Bar Room (y 46) into the crown's box (x 318 to 328, z −48 to −38) and up to the top (about y 95), in as many templates as its height needs, lit; **one stone** before it goes with either choice. From the crown nobody gets in before that.
- _Open:_ bars and last door go, the chamber can be entered (pack: 8 emberglass, 2 salve moss, a stone pickaxe); the cairn and its slate appear on the crown, never on a player; the slate's words are the newest word everywhere.
- _Nights:_ `darkAfterOpen` adds up to four dark areas (night, on foot, at most 61 × 61 × 16) to Lowfire's: Brow, Works' gate, Eight Stones, the Tor's foot. That makes 15 of 16. Their counts obey AC0.4; where two lie near each other the smaller number wins.
- _The road stays,_ the posts stay dead. The book's ending is SB section 3's; the first half's ending is never shown in the full story.
- _The jolt:_ what appears at once stays under 256 cells an entry, and its step is measured.

**Steps.** 1 the choice. 2 the crown's stair. 3 the open chamber and the cairn. 4 the four dark places. 5 chapter 11, ending, newest word, German readers. 6 bot, pair, saves. 7 scenarios `story-3-levers-end`, `story-3-open`, browser, pictures by day and night.

**Criteria.**

- AC6a.1 (bot) From the Bar Room by the right lever to the crown's slate, 5 beginnings; a pair, 3; the book's ending comes once.
- AC6a.2 (unit) A table: every sentence of SB 14 and SB section 8 about the open valley, and the test that shows it true.
- AC6a.3 (unit) Both levers pulled in one tick by two players, and one after the other: one ending, the same in both worlds and after a reload.
- AC6a.4 (unit) At night each named place has its Murklings and by day none; with `darkAfterOpen` empty only Lowfire has them; a lit place has none. AC0.4 holds everywhere.
- AC6a.5 (measured) The step in which the ending happens costs at most 50 ms here, alone and as a host.
- AC6a.6 (unit) Stair and crown: from every step one gets up and out; no fall above 4; nobody gets in from outside before the choice.
- AC6a.7 (browser, `e2e/story3Open.spec.ts`) Lever, bars, chamber, the ending's page, the cairn; pictures with a verdict each.

### B6b: The left lever, the sealed valley

**Result:** stone fills the chamber, the lamp road burns, no Murkling is left, and the player walks home. **Report:** `docs/story-3-b6b-report.md`. **Out of scope:** the open valley's content. **Size:** 6 steps.

**Read:** SB 14 ("Left lever"); SB section 8; `docs/story-3-details.md` (A3 "The end", H2, H8); B6a's report whole.
**Files:** new `half2/sealed.ts`; `half2/choice.ts`, `hall.ts`, `voicesEnd.ts`; the dark areas and lamps of the Works only through `full.ts`.

**Decisions.**

- _The chamber_ is filled by one appearing entry (at most 250 cells); behind the glass it is black.
- _Lamps:_ every post of the Tor road, the Works' lamps and Lowfire's two posts turn from the dark to the burning block. A player's own block in a lamp's cell cannot be there: the cells are closed.
- _No Murkling anywhere:_ all dark areas get "not `end.sealed`", also those of the Works and of the home, by `full.ts`; `hall-door`, which may have no condition, is emptied by two old lamps that burn in the last stretch from then on.
- _The fire road ends_ (`fireRoad.ended`) with its notice, once. Home nights are quiet: sleep at home asks nothing any more.
- _Newest word:_ the Writer's last one, on every slate.

**Steps.** 1 the chamber. 2 the lamps. 3 the empty dark. 4 the end of the road, the words, German readers. 5 bot, pair, saves, both endings from one saved world. 6 scenario `story-3-sealed`, browser, pictures.

**Criteria.**

- AC6b.1 (bot) From the Bar Room by the left lever up the stair and home on foot along burning posts, 5 beginnings; a pair, 3.
- AC6b.2 (unit) A table as AC6a.2 for the sealed valley.
- AC6b.3 (unit) At night and by day, at every dark area of the story, none is awake for 60 s, also none in the last stretch and for a guest alone; an area forgotten in the list turns the test red.
- AC6b.4 (unit) No bowl offers a journey; the first use says so once; each bowl still binds, heals with heartwood and sleeps as before.
- AC6b.5 (unit) From one saved world in the Bar Room both endings are reached, and each is still what it was after two reloads and with a guest who joins later.
- AC6b.6 (measured) As AC6a.5.
- AC6b.7 (slow unit) The bot plays `story-3-full` whole, from the first log to each ending, alone and as a pair.
- AC6b.8 (browser, `e2e/story3Sealed.spec.ts`) The black window, a burning post, the bowl's notice; pictures of the road by night with a verdict each.

### B7: Test players and balance

**Result:** every kind of player reaches an ending, and the numbers are where the storybook wants them. **Report:** `docs/story-3-b7-report.md`. **Out of scope:** new content, new rules, balance for three or four. **Size:** 6 steps. **Kind:** balance.

**Read:** SB section 5, SB section 7 ("Expected state along the way"); `docs/story-3-h12-report.md`; B4b's report; `docs/story-3/playtest.md`. The builders' decisions only after the first tables stand.
**Files:** `src/bot/halfPlayer.ts`, `skimmer.ts` (`SKIM_FACTS` for chapters 8 to 11), `halfReport.ts`, `src/testing/halfPair.ts`, `scripts/storyRun.ts`; `half2/values.ts`, words of hints.

**Decisions.**

- The players of B4b go on through Hall, door and choice; half of each kind pulls each lever. A cup row is drawn by the health one has.
- **Heartwood:** the table says how many pieces each kind won, burned, forged and kept, and where. It changes nothing by itself (the owner's decision); the report gives one recommendation.
- Corrections touch `HALF2`, chests and words of hints, one at a time, table before and after. A finding of the owner outranks a band.
- The skimmer must reach an ending: where it stops, a fact stands on one sign alone.

**Steps.** 1 goals and facts. 2 the runs. 3 the verdict, before reading. 4 corrections. 5 the pair, the skimmer. 6 slow test with two runs a kind, report.

**Criteria.**

- AC7.1 Each kind reaches an ending in at least 36 of 40 runs, the pair in 18 of 20.
- AC7.2 Median deaths of the second half at most 6; no single cause has more than half of them.
- AC7.3 Neither row of the Hall is the better one for every kind: at least one kind loses less by each, or the losses lie within 2 health.
- AC7.4 The table of heartwood, sleep, food left at home and journeys by kind.
- AC7.5 Player minutes by play section, the longest stretch without an event, and the two places to stop: how long before and after them.
- AC7.6 The whole output in at most 15 minutes with four processes, the same twice.

### B8: Pictures and fresh players

**Result:** agents who know nothing play the second half to both endings by pictures and keys, and what they stumble over is mended. **Report:** `docs/story-3-b8-report.md`. **Out of scope:** the swap, new content, the first half (a trouble there goes to `docs/story-3/playtest.md`, kind "choice"). **Size:** 7 steps. **Kind:** pictures.

**Read:** `docs/story-3-h13-report.md` (how the relay ran); `docs/trial-details.md` (`scripts/playerEyes.mjs`); `docs/design/review-sheet.md` ("Testing the reviewers first"); SB section 16 (rows 11 to 13). The builders' decisions only after the first round.
**Files:** whatever a mend needs in `half2/`; `scripts/trialViews.mjs` (views).

**Decisions.**

- **Pictures first:** every new place by day and by night, lit and dark, at 1280 × 720 and on a phone's screen, each with a verdict by the session. The Hall's dark is judged as a player sees it.
- **Seven legs** in one saved world, each a new player with the world, the diary and the book, nothing else: SB 10; 11; 12; 13 to the last cup; the Dusk Door and the Bar Room; the open ending; the sealed ending (both from the same save). One leg is played by a skimmer, one in German. One pair for SB 12 and 13.
- A mark of 1 to 5 for "I want to go on" per leg, and the place where they would stop for the day.
- **Mends** are small: words, a lamp, a step, a sight. A mended leg is played again by a new player, at most twice. What is larger goes on a list, and the list makes B9.
- If the players' usage limit cuts the round, keep the worlds and go on after it (as in H13).

**Steps.** 1 pictures and mends. 2 legs 10 to 12. 3 legs 13, door. 4 the endings. 5 the pair. 6 the second round after mends. 7 pins for what was mended (`relay2.test.ts`), report, B9 or not.

**Criteria.**

- AC8.1 Every leg was finished by a player on the mended build, with a mark of 3 or more.
- AC8.2 Every finding of the players is mended, on B9's list, or answered in the report.
- AC8.3 Nobody is stuck for more than ten minutes at the same place in the second round.
- AC8.4 At least three of the solo players name one of the two places to stop, or the report says where they would stop and why.
- AC8.5 The references of the browser tests are up to date and were looked at.
- AC8.6 After the mends B7's table is run again for the places they touched, and its bands hold.

### B10: The swap

**Result:** `story-3` is the whole story. The owner's worlds open, chapter 8 waits, nothing is lost. **Report:** `docs/story-3-b10-report.md`. **Out of scope:** any change of content. **Size:** 5 steps. It runs by itself after B8 (or B9), once all findings sorted as "built" or "first half" are merged; open questions to the owner do
not hold it up.

**Read:** `docs/story-3-a5-report.md` (whole); `docs/story-3-details.md` (A5); SB section 15; `docs/story-kit.md` ("Versions"); `docs/story-3/playtest.md`; `docs/architecture.md` ("Multiplayer and the Pi").
**Files:** `src/story/story3/story3.ts`, `half2/full.ts`, `pin.test.ts`; `src/testing/nextHalf.ts` goes; new `docs/story-3-half-2-for-the-owner.md`.

**Decisions.**

- `story-3` becomes `fullStory(HALF2)` under its own id, listed, with the next `version`, `resettle` for shaft and court, and `news` for chapter 8 and the map. `resetBelow` is never set. `story-3-full` stays as an unlisted second name of the same data.
- **Before anything is swapped,** worlds are saved with the build of `main` as it is: the four of A5 stay, new are one at each of chapters 1 to 7, one with a chest and blocks beside the reserved ground, one with much built on the Tor's slope, one played for two. They are the owner's worlds as far as tests can know them.
- _The pin_ gets new values for `story-3` in this package, once, in a commit of its own that lists each field and why it changed. From then on it guards the whole story.
- _The way back:_ today's build still opens a world the new one has saved (A5, AC5.7); the test runs with the last commit before the swap.
- _The owner's page:_ how to go on, what to watch, what is doubtful, in the form of the first half's page; the lower half tells things.
- _Docs:_ `CLAUDE.md`, "Status"; `docs/architecture.md`; `src/story/story3/CLAUDE.md`; the storybook's state.

**Steps.** 1 the saved worlds. 2 the swap, versions, pin. 3 the tables before and after. 4 browser: a saved world opens, goes on, and a new one starts; menu, blurb. 5 the owner's page, docs. After the merge: "The last package" of `chain.md`, section 6.

**Criteria.**

- AC10.1 (unit) A5's table for every saved world, alone and opened as a room: only what `resettle`, `news` and opened ground name differs; every block, chest, bag, point and flag else is the same.
- AC10.2 (unit) Nobody stands in a block, over a hole or in closed ground after the load; no block a player set is gone.
- AC10.3 (unit) A finished world shows chapter 8's page once, one map line, no old ending; one in chapter 4 shows nothing new and gets chapter 8 after its first morning.
- AC10.4 (unit) A world saved after the swap opens in the build before it, and again in this one.
- AC10.5 (slow unit) The bot goes on from the world `finished` to each ending, and plays a new `story-3` whole.
- AC10.6 (unit) A world of `story-3-full` still opens.
- AC10.7 (browser, `e2e/storyGoesOn.spec.ts`, now with the real story) The list, the load, the page, no console message.
- AC10.8 The nightly on `main` after the merge is green.

## 8. Test strategy, risks and extra stop rules

- **Per step only the affected tests;** the first half's bots and the count (AC0.4) once per package before the merge; what the gate defers runs once (`docs/test-tiers.md`).
- **Measured, not felt:** gallery and Hall by `scripts/hallRun.ts --real`, court by `scripts/duelRun.ts --court`, whole players by `scripts/storyRun.ts`. A script that takes longer than ten minutes gets fewer runs per line, never fewer kinds of player.
- **Texts:** `plainTextIssues`, the number words, the German walk; readers and solvers where decision 12 says so.

| Risk                                                        | Answer                                                                                                            |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| The playtest overturns the dark, the court or the voices    | `HALF2`, the turned screws, text files per place; section 6                                                       |
| A stream of findings starves the chain                      | findings of one kind are one package; at most two finding packages in a row, then the next waiting one goes first |
| A place stands empty because of the cap                     | AC0.4, AC4.3, AC5a.2                                                                                              |
| Four templates on top of each other under the Tor           | the sketch of B5a; levels y 38 to 42 (Hall), 46 to 52 (Bar Room); every package checks the box                    |
| A change for `story-3-full` reaches the owner's world early | the pin; `full.ts` replaces by id                                                                                 |
| The swap loses something                                    | B10 alone, saved worlds of every chapter, the way back                                                            |
| Two endings double the tests                                | one saved world before the levers; tables of sentences instead of long plays                                      |

**The chain stops,** besides `chain.md`, section 8, when

1. a package cannot reach its result without a new save format, a changed old story, or a pin that decision 7 does not allow;
2. in a room a player can be caught, bitten in the light, or see another ending than the host, and one session does not cure it;
3. B4b or B7: a kind of player cannot get through at all, and no value of `HALF2` cures it;
4. B5b: six solvers, and fewer than two of the last three open the door;
5. B10: a saved world loses anything. Then nothing is merged and `story-3` stays the first half.

**The chain does not stop** for an open question about a finding, a band missed by a little (it is named in the report), or a usage limit.

## 9. The owner's start message

```text
Start the chain of docs/story-3-half-2b-plan.md (on branch claude/project-thread-u3guzo, it is not on main yet).
Packages in this order, all with opus: B0, B1, B2, B3, B4, B4b, B5a, B5b, B6a, B6b, B7, B8, B10.
One after the other, never in parallel. The chain may insert more packages, also with opus: F1, F2, … for my findings (section 6 of the
plan) and B9 if B8 needs it. They have the same permissions; start the one the last report "merged" names as next.
When I write "Finding: …" here, pass my message on to the package thread that runs, attached, and start or stop nothing for it.
You may nudge a stopped package thread, then stop and archive it and replace it once; the second time ask me.
Package threads may push to the branch their row in "Chain status" names (B0: claude/project-thread-u3guzo), dispatch workflows,
and squash-merge their own pull request when the conditions of chain.md, section 4 are met. B10 swaps the full story into story-3
without asking me again. For a fix or a revert that chain.md asks for, they may also push a branch claude/story-3-half-2b-fix-<topic>
and squash-merge its pull request under the same conditions.
```
