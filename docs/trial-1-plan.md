# Trial 1 – plan: the trial section of Story 3, "The Old Works by day"

Planned 2026-12-22 with the owner (interactive planning session). Eight parts, 1a to 1h, each one
autonomous session with one pull request into `main` (hard rule 5). Binding for them (hard rules 3
and 6). Where something is open, choose the simplest option consistent with this plan and record it in
the part's report. The design is `docs/story-3/storybook.md` (approved); this plan says how it is
built. Spoilers for Story 3 are allowed everywhere.

## 1. Goal

The owner plays storybook section 11 alone, 20 to 30 minutes, started from the world menu ("Story") or
by the link `?lab=trial`. What the trial has to show is listed there ("What the trial is to show").

**Two moments for the owner before that:** after 1b the rough Count Yard (fight and puzzle) at
`?lab=trial-yard`; after 1f the complete trial, not yet balanced. Neither blocks the next part.

## 2. The world

**Seed 1346**, generator 4, hilly, trees normal, `naturalCamps: true`. Found with
`npx vite-node scripts/story3Site.ts` (it searches the four fixed needs of storybook section 1 within
720 blocks of each world's spawn, in all four directions, then measures the free places).

| Searched: worlds 1 to 2800                               | Worlds |
| -------------------------------------------------------- | -----: |
| flat ground for the Works                                |   1871 |
| and a peak behind it                                     |    702 |
| and a rise before it                                     |    394 |
| and a shore: **all four needs fit**                      | **57** |
| and every place reached on foot                          |     45 |
| and both gate lamps, tower and oak in view from the Brow |     10 |

So nothing had to be given up; the Brow keeps its rise. The best three:

| Measure                                      |      1346 |      1616 |      1740 |
| -------------------------------------------- | --------: | --------: | --------: |
| Brow above Lowfire (needs 8)                 |        12 |        12 |         9 |
| Lowfire to Brow / Brow to gate (60 / 80)     |   64 / 83 |   57 / 86 |   59 / 82 |
| Works: height difference (at most 4)         |         4 |         4 |         4 |
| cave cells under the Works (top 18)          |        13 |       129 |       329 |
| ring behind the back door: height difference |         2 |         3 |         5 |
| Tor court behind the Works (120 to 160)      |       129 |       159 |       144 |
| Tor top (above 85), above the Works          |    96, 42 |    92, 35 |    99, 46 |
| Lowfire to the Tor (at most 360)             |       287 |       354 |       310 |
| unguarded mine shaft from Lowfire            |        24 |       577 |       592 |
| steps on foot: gate / court                  | 180 / 346 | 147 / 397 | 192 / 372 |

1346 wins: hardly any caves below the Works, the shortest ways, and the only one with "the unguarded
mine shaft near the start" of storybook section 8. Seen in the running game: shore, bare hill, wood,
peaks behind the Works.

**Places** (columns; heights are the ground): Lowfire [-9, 51, 10] · Brow [55, 63, 11] · Works centre
[153, 50–54, 59], gate side x = 123, back side x = 183 · Eight Stones [243, 53, 59] · Tor court
[275, 52, -31], top [323, 96, -43] · Stone Seat [109, 50, -48] · Old Oak [20, 66, -50] · Delve
[141, 53, -28] · Thorn Heart [-159, 61, 130] · broken road [234, 53, 9]. Only the Works are built now.

- **Turned and mirrored.** The author's north is +x here and the author's east is −z. Every template is drawn
  with the gate in the south and placed with rotation 90; keep one orientation for all.
- **Tower and oak lie on the same side** of the Brow, 89 apart, since the other side is water. The storybook
  allows it: no text names a direction. The ridge north of the Brow is higher than the Brow; both places
  were chosen so that a roof 14 high is seen past it.
- **No open coal near the gate** (the nearest is 72 away). The trial brings a small rock face (1e).
- The trial starts at the gate, so natural enemy camps begin 176 from there: "no natural camps in named
  boxes" is not needed yet.

## 3. Decisions (binding)

1. **An entry of its own:** story id `story-3-trial`, name "The Old Works (trial)". Reason: saved worlds
   name a story id for ever, and the full story starts elsewhere with another book. Everything that
   stays lives in shared modules of `src/story/story3/`: `site.ts` (seed, base, places), `works.ts` (templates,
   placements, areas, camps, triggers of the Works), `rules.ts` (the body rules), `voices.ts` (texts). `trial.ts`
   holds only the start, the trial's slate and the small book. The later `story-3` imports the same modules;
   the trial then becomes unlisted, like Story 1, and stays as a test.
2. **Story rules are data:** `Story.rules?: StoryRules`. Every field absent = today's behaviour. The Adventure,
   Story 1 and Story 2 set none; **their tests stay unchanged**, and that is an acceptance
   criterion of every part (`git diff` touches no expectation of an existing test, except lists that pin a table's
   length or the format number, and says so in the report).
3. **Every number is a constant** in `src/game/config.ts` under "Story 3" or a field of `rules.ts`, so 1g can
   change it without touching logic.
4. **Alone only, for now.** The entry has `rooms: false`: "Playing together" is not offered. Each part writes
   into its report what a room will need; nothing is built in a way that excludes rooms: decisions belong
   into the session, conditions about "a player" read a list of players.
5. **The bot grows with each part.** A part that adds a tool teaches `runStoryBot` to use it, so that 1g
   starts with a test player that can finish the trial.
6. **Texts** are the storybook's drafts, word for word, cut only where a limit demands it.
7. **Resting** at night costs nothing and does not heal; it only skips to the morning. (The storybook says
   "rest is free"; a rest that healed would make heartwood worthless.)

## 4. Changes to the original scope

All agreed by the owner on 2026-12-22.

| Change                                                                                            | Reason                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Eight sessions, the yard first (order B, A, C, D, E; B, D and E split, B's slate page goes to 1f) | The Count Yard shows first whether the approach is fun. A, B, D and E were each too big for one session; screenshots fill a context, so E is split into numbers (1g) and eyes (1h)                                                                                          |
| **Tools hit Snarlstumps for 1, not 2**, in Story 3 only                                           | Measured with 22 health, no food, two stumps, 120 fights each: a careful player with a pickaxe died in 9 of 100, now in 94 (73 with two cooked meat). Stone sword (loses 18 %) and spear (27 %) are unchanged. Three stumps would kill a careless sword player in 34 of 100 |
| **The seventh piece of food is lost, with a notice**                                              | The storybook lets it lie on the ground; the game has no items on the ground. From a chest the rest stays in the chest                                                                                                                                                      |
| **Left out: light as a condition**                                                                | In the trial it only asks "does this cup hold a torch", which `blockAt` can. Needed for the Dusk Door. Murklings read real light                                                                                                                                            |
| **Left out: the door as a mechanic**                                                              | The yard door opens once for good: blocks that vanish. A door that shuts again is needed for the Dusk Door                                                                                                                                                                  |
| Night falls during the trial                                                                      | A day has 12 minutes, the trial 20 to 30. As in the storybook, the bowl lets the player rest; a notice at dusk is added. 1g measures how often players are caught                                                                                                           |

**Out of scope:** lever, key, every other place of the story, rooms, the light of places where only a guest
stands, map layers one by one, new mark symbols, a second Murkling behaviour, sounds.

## 5. How the new tools work

- **Named cells** (`StoryArea.open?: { at, blocks: 'any' | number[] }[]`): cells of a protected area where the
  listed blocks may be placed and what was placed may be taken again. Everything else still answers `protected`.
- **Appearing blocks** (`Story.appearing?: { id, at, block, when }[]`; `at` a cell, box or marker): while `when`
  holds the cells hold `block`, else what the template has. World leaves only. The session
  changes the cells when flags or plates change; on load they are brought in line once. Cells in unloaded chunks are
  written into the edit map, so distance never matters. A solid block never appears in a cell a player stands
  in: it waits. `checkStory`: only in protected areas, no overlap.
- **Plate:** a new full block in the floor (id 30, unbreakable). Condition `{ pressed: '<marker>' }`: a solid
  block stands in the cell above, or a player's feet are in it on the ground. It is a **world** leaf (over all
  players), so `not` is allowed.
- **Closed ground** (`StoryCamp.ground?: '<area>'`): its creatures never enter a cell outside the area and give up on a target
  outside; when no player is inside, the living heal and the dead stand again at once. When all are dead
  at the same time the flag `camp.<id>.beaten` is set, once, for good. Leaf `{ campBeaten: '<id>' }`.
- **A camp's own height** (`StoryCamp.height: 'marker'`): the search for standing cells starts at the marker, not at
  the terrain.
- **Safe light:** block light, or by day (time below 0.5) sky light, of 8 or more. One function,
  `safeLight`, used by the Murkling and nothing else.

**Found while planning, for 1d and 1e:** the sun's shaft reaches further than a torch (light 15, not 14), so the
"15 apart leaves 4 dark steps" of the storybook does not hold next to it. Place cups and shaft by the
**measured light**: each run by day has exactly 4 dark cells. And "Murklings keep 4 blocks from the light"
leaves no room for one inside a run of 4. So the Undercroft needs dark side niches beside each run, from where
one reaches the runner in time.

## 6. The parts

Every part also delivers: unit tests, the bot's new skill where one is named, a report
`docs/trial-1<x>-report.md`, one row in the status table. **Reading list:** `CLAUDE.md` (loaded anyway), sections
3 to 5 and the own part of this plan, and what the part names. No other plan, report or story text.

### 1a: The yard, rough: plates, appearing blocks, named cells

**Model:** Opus. It touches the session, the world's edits and the load path, where a quiet mistake costs
later parts most. **Size:** full session. **Read:** `docs/story-kit.md` (Conditions to Templates);
`src/story/CLAUDE.md`, `src/story/templates/CLAUDE.md`, `src/world/CLAUDE.md`; storybook section 4, puzzle 1.

1. **The nightly:** `e2e/mpFigure.spec.ts` AC12.4 timed out on 2026-12-22 (246 of 240 s, a docs-only commit; it was
   already under "Too long"). Quarantine it with that cause. **Docs room:** move the
   status rows Guide 1a to Menu 1b to `docs/architecture.md`; create `src/story/story3/CLAUDE.md`.
2. Named cells. 3. The plate block with its tile, and `pressed`. 4. Appearing blocks.
3. `Story.rules` with its first field `regenIntervalMs` (Story 3: 120 000), so that waiting does not heal in the yard.
4. The rough yard: `site.ts`, a first `works.ts` with the gate's floor (nine lamps, five glow, an iron post), the walled
   yard (nine plates three by three, two steps apart, the iron post, the door, nine small stones above it), the
   well with its stone. Two Snarlstumps as an ordinary story camp. The bot solves the plates.

**Criteria.** AC1.1 In the closed yard a block goes onto a plate and off again; every other cell answers
`protected`. AC1.2 The stone above the door glows while its plate is pressed, by foot and by block, within 100 ms of
simulation time. AC1.3 Of all 512 patterns exactly one opens the door (unit test over the conditions); it
stays open after stepping off, saving and loading. AC1.4 Appearing blocks: `verifyLight()` is 0 after every change, also in
a chunk that was unloaded at the time; none appears in a player. AC1.5 A story without the
new fields generates the same checksums and saves the same bytes. AC1.6 The bot opens the door.
**Lab:** `plates` (a neutral test story), `trial-yard`.

### 1b: The closed fighting ground

**Model:** Opus: the brain of the hostile creatures is shared with the Adventure and rooms. **Read:** `src/enemies/CLAUDE.md`,
`src/creatures/CLAUDE.md`, `src/combat/CLAUDE.md`; storybook section 5 with "Closed fighting grounds".

1. `ground`, healing and return, `campBeaten`; plates and door wait for it. 2. The camp's own height.
2. `rules.toolDamage` (1). 4. In open land a stump that cannot reach its target for 4 s goes back and is whole
   (`rules.stuckMs`; today 5 s). 5. The duel simulator plays **on the real yard**: spec field `site: 'yard'`, health
   and rules as parameters; `scripts/duelRun.ts --yard` prints the table. 6. The bot beats the camp.

**Criteria.** AC2.1 In 200 seeded fights with a player who runs in and out, no stump is ever outside the ground.
AC2.2 One killed, player out: both stand whole within 1 s of simulation time, the plates stay dead. AC2.3 Both dead:
the flag is set, survives a reload, the camp never returns, 2 heartwood were given. AC2.4 Yard, 22 health, 200 fights a
row: careful with a pickaxe dies in at least 80 of 100; stone sword and spear at most 5. AC2.5 No blow from outside
the gate hits a stump that cannot answer (it backs off). AC2.6 `bands.slow.test.ts` and the Adventure's fights unchanged.
**Lab:** `closed-ground`, `trial-yard` brought up to date (start: stone, wood and a pickaxe in the bar). **After the merge the owner can play the yard;** the
report says in five lines what is still rough (death is still mild, no texts).

### 1c: The body rules

**Model:** Opus: wide rather than deep (record, save format, HUD, sessions), with a save migration. **Read:**
`src/health/CLAUDE.md`, `src/hunting/CLAUDE.md`, `src/save/CLAUDE.md`, `docs/camp-details.md`; storybook section 1,
"Fire, food and the rule of death".

1. `maxHealthOf(record, rules)`: 20 + 2 a level, filled at a level-up, replaces every use of `HEALTH_MAX` as "full". Up to eight
   hearts on screen; eating, frames and test tools follow. 2. Save format 10: health up to 32; formats 1 to 9 load.
2. The fed fire: heartwood in the hand used on any campfire block is spent and heals to full in 15 s, stops at a
   hit, refused at full health or with an enemy near. A fixed bowl is a campfire block in a closed cell. Without heartwood in the hand: rest, as
   today. Use of a fire binds the waking place. 4. Death: food gone, half health or that of
   60 s before, the lower, at least 6; the three notices. The history of health lives in the vitals, not in the
   save. 5. Six pieces of food over every way in: loot, chest, craft, `give`; the notice. 6. `rooms: false`, and with it `mpMenus`
   AC7.14 (the room panel): find the cause and take it out of quarantine after 10 of 10, else leave it there and say why.
3. The bot eats, feeds a fire, and no longer waits for its health in such a story.

**Criteria.** AC3.1 Table tests: health at waking for (health at death, health 60 s before, level), all corners. AC3.2 No way
in gives a seventh piece (a test over every action that adds items). AC3.3 One heartwood: spent once, full within 15 s; 10 s
after a hit it gives nothing more. AC3.4 Every existing save fixture loads; a format 9 world is written back as 10.
AC3.5 The Adventure's health tests and references unchanged. AC3.6 Level 3 in the browser: 24 health, six
hearts, one reference. **Lab:** `fed-fire`, `story-death`, `food-limit`.

### 1d: The Murkling

**Model:** Opus: a new creature against exact timing, hardest to get right. **Read:** `src/creatures/CLAUDE.md`,
`src/enemies/CLAUDE.md`, `src/render/CLAUDE.md`; storybook sections 1 "One rule of light", 5 "Murklings", 10 "One further mechanic".

1. `safeLight`. 2. Species 5, Murkling: small, dark, pale eyes, own model and texture. 3. Its behaviour, the storybook's numbers as
   constants: only in named dark areas (`Story.dark?: { id, area, count }[]`), only in cells below 8, six awake, two
   bite by turns, first bite 0.5 s after the step into the dark, then one each 0.5 s, 3 points; 4 blocks away
   while the player is safe; flees a new light; back 20 s after a kill; no drops. 4. A neutral dark hall as test world,
   with side niches (section 5). 5. `scripts/darkRun.ts`: runs a player from light to light and prints bites and health
   lost by length, gait and weapon. 6. The bot crosses from light to light.

**Criteria.** AC4.1 200 runs each, at a sprint: 4, 7, 9 dark steps cost 3, 6, 9 as the median, never more than one bite above.
AC4.2 Over 10 minutes of simulation with lights set and taken, no Murkling stands in a cell of 8 or more for longer than one
think step. AC4.3 No bite reaches a player in safe light. AC4.4 No strike from safe light reaches one. AC4.5 Between two lights
without room for the distance there is none. AC4.6 The tick stays within 0.2 ms and allocates nothing; no Murkling exists in
any world without `dark`. AC4.7 One reference: pale eyes in the dark. **Lab:** `murklings`, `murkling-window`.

If AC4.1 cannot hold for 4 steps, first widen the niches, then report; do not raise damage or speed.

### 1e: The Old Works, built

**Model:** Opus: building in text layers, by light and by view. **Read:** `docs/story-kit.md` (Templates, margin rule);
`src/story/story3/CLAUDE.md`, `src/story/templates/CLAUDE.md`; storybook sections 2 "The Old Works" and 3, sections 4 to 6. Look at screenshots one
at a time and small (480 × 270).

1. The Works' wall and ground, the Waygate with two lamps 12 high and its fire bowl, the final yard, the shed with a bench.
2. The cleft (12 deep, stair back up into the yard), the Lamp Walk with two cups and two spans that appear, the window. 3. The
   Undercroft: two cups, the glazed shaft, niches, the stair up. 4. The bunkhouse: six beds, a table,
   a dead lamp. The far yard is bare ground inside the wall, not reachable, its door shut. 5. Outside: the rock face with coal, a
   Tufthop meadow. 6. Notice at dusk. 7. The bot walks the whole way.

**Criteria.** AC5.1 From the start the bot reaches every place in order, by day, with torches it made. AC5.2 By day each
run below has exactly 4 dark cells on the straight way; by night the middle is one long run. AC5.3 The torch in the cup at the
window gives 8 on the ledge below. AC5.4 Nothing shuts a player in: from every standing cell inside, a way on foot leads out
(cleft, Undercroft, yard, all door states). AC5.5 No way round the yard door or the spans without breaking a block, also from
the top of any tree or pillar beyond the margin. AC5.6 A fall into the cleft costs 8. AC5.7 One screenshot per place by day, and of the
Undercroft by night, looked at. **Lab:** `trial-walk`, `trial-undercroft` (day), `trial-under-night`.

### 1f: The two voices, the book, the entry

**Model:** Sonnet: mostly data after fixed patterns; the slate's page is one small, well-bounded panel change. **Read:** `docs/story-kit.md`
(Signs, Guiding the player, Publishing); storybook section 3 up to section 6 "bunkhouse", section 4 hints, section 11.

1. The slate: an own block (id 31, dark, pale writing), so the two voices look different; the stone stays Merrin's. 2. The second
   page "The newest word", one list for all slates; using it again turns the page. 3. All texts of
   the places in the trial, the trial's slate, Merrin's sketch at the Waygate with its three marks. 4. The book: "Open the yard door", "Cross the cleft",
   intros, hints, the ending; recipes with the task before. 5. The start: `Story.start` gets
   `xp`, `items` and the crafts already made (70 XP; wooden pickaxe and axe, 2 cooked meat). 6. The entry: listed, blurb, `?lab=trial`.
2. The whole trial once in a browser test.

**Criteria.** AC6.1 Every text passes `plainTextIssues` and the 280 characters. AC6.2 No text names a direction, a distance or an effect that
is not built. AC6.3 The second page can be opened by mouse, touch and controller. AC6.4 The yard door brings level 3 in the plain
order of play. AC6.5 The bot finishes the book without a death, by day. AC6.6 Menu and link lead to the same start. AC6.7
"Playing together" is not offered. **Lab:** `trial`, `slate-pages`.

### 1g: Test by numbers, first balance

A session that built none of 1a to 1f. **Model:** Opus: it judges and decides. **Read:** storybook sections 5, 11 and 14; the "Known issues" of the
reports 1a to 1f; `docs/design/guide.md`. Long outputs go into files; print only the table.

1. `scripts/trialRun.ts` plays the trial with five players: **careful**, **hasty** (no cooking, runs, never dodges), **badly
   prepared** (pickaxe, no food, changes its plan only after a defeat), **by night**, and **skilled with a pickaxe**; 40 runs each,
   seeded (ways, reactions, food found).
2. Per fight and dark run: wins, health lost, deaths, against storybook section 5, with today's pickaxe problem as its own row.
3. Time and ways: per minute, whether the player walks, waits, gathers, fights, reads or solves. Every
   stretch over 90 s without anything new; the way back after a death; the share caught by night.
4. Change numbers and small layout details, **food first, bites last**. Each change: before, after, reason.

**Criteria.** AC7.1 All five finish or fail for a named reason. AC7.2 Yard: badly prepared dies at first, with a sword wins at least 95 of 100. AC7.3
Undercroft by day: 3 to 6 of 24 lost, no death in the careful runs. AC7.4 Way back after any death under 60 s; if not, the
reason. AC7.5 Median time of the careful player × 1.4 to 2.5 meets 20 to 30 minutes, or the report says why not. These are a safety net: a
number that fails while the section is good stays, with its reason.

### 1h: Test by eye, the fresh player, the report

A session of its own that built none of the parts before. **Model:** Opus: reading pictures against a text. **Read:** storybook sections 2 to 4
("The Old Works", sections 4 to 6, puzzle 1) and 11; the report of 1g.

1. Every place from the player's eyes, by day and by night, 960 × 540, against the storybook: what should be seen, what is. One subagent
   per place group looks at the pictures and returns ten lines.
2. **The fresh player.** `scripts/playerEyes.mjs` lets an agent play in the browser: it gets a screenshot, on-screen texts and a list of
   controls, sends key presses and looks; game time stands still while it thinks. One new agent, given only this tool in an empty folder,
   told nothing about story or repository. At each step it notes what it wants and what it does not understand. **Limit:** 150
   steps, one run. If the tool still does not work after two attempts to repair it: write down why and go on.
3. Repair what 1 and 2 show, within the right of 1g; run 1g's table again after any change.
4. The owner's page `docs/trial-1-for-the-owner.md`, at most one page: what was changed, what still feels doubtful, what to watch while playing.

**Criteria.** AC8.1 A table place × day/night with a verdict. AC8.2 The fresh player's notes, or the reason there are none. AC8.3 The page
exists. AC8.4 The numbers of 1g still hold.

## 7. Test strategy

- **Unit tests** for each rule, over tables; **simulations** (`duelRun`, `darkRun`, `trialRun`) for everything about losses; the **bot** for
  "can be finished"; the **browser** once per visible thing. New specs: `e2e/plates.spec.ts` (1a), `e2e/bodyRules.spec.ts` (1c), `e2e/murkling.spec.ts`
  (1d), `e2e/trial.spec.ts` (1f), each with a line in `tests/areas.json` and under 120 s at most.
- **Nothing else changes:** decision 2 of section 3; the bot's Story 1, Story 2 and Adventure runs stay green in the nightly.
- **Long outputs** go to a file and are read shortened (`tail`, `grep`), or by a subagent that answers in ten lines.

## 8. Docs room

`CLAUDE.md` stands at 24 062 of 25 000 bytes. 1a moves nine rows (Guide 1a to Menu 1b, about 1 000 bytes) to `docs/architecture.md`, "Status of earlier
parts". Eight new rows cost about 900. Rules of Story 3 go into `src/story/story3/CLAUDE.md`, details beyond its 8 000
bytes into `docs/trial-details.md`; `src/creatures`, `src/enemies`, `src/health` and `src/story` get one line each that points there, and
where a nested file is full a paragraph moves to that same file's details first.

## 9. Risks

| Risk                                                                              | Answer                                                                      |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| A dark run of 4 costs nothing: there is no room for a Murkling between two lights | niches (section 5), AC4.1 before anything is built on it; 1e measures again |
| Appearing blocks and saves: a block lost or doubled after a reload                | brought in line on load, AC1.3 and AC1.4 with unloaded chunks               |
| Most players reach the Undercroft at dusk                                         | dusk notice, stone at the stair, bowl near; 1g counts them                  |
| Save format 10: a world saved by the new build cannot be opened by an older one   | as with every format; the older build says "newer", it destroys nothing     |
| The closed ground feels like a trick (stumps stop at the gate)                    | the owner plays it after 1b, before the buildings exist                     |
| Tools at 1: the first try with a pickaxe is long and dull (up to 27 hits a stump) | 1g measures how long the first defeat takes                                 |
| The fresh player cannot steer                                                     | limit of 1h; the trial does not wait for it                                 |

## 10. What the rest of the story will need (noted, not built)

Light as a condition and a door that shuts again (Dusk Door); lever; key; a cup the story puts out; for rooms: the body rules on the host,
`pressed` over all members, the closed ground with several players, one heartwood for one or two players, the light where only a guest stands.
