# Story 3, first half – plan: "The Second Hand", from the shore to the morning after the night at home

Planned 2026-12-23 with the owner (interactive planning session). Thirteen packages, **H1 to H13**, and one more (**H14**) only if H13
needs it. Each is one autonomous session with one pull request into `main`, run as an automatic chain. Binding for them (hard rules 3
and 6). The design is `docs/story-3/storybook.md`, play sections 1 to 9 ("SB 6" below = play section 6, "SB section 10" = a chapter of the
file); its texts are used word for word in English. This plan says how it is built. Spoilers for Story 3 are allowed everywhere.

## 1. Goal

One player, or two in a room, play the first half in one world over several evenings: start at the shore with nothing, end on the morning
after the night at home, chapters 1 to 7, 250 points from tasks and about 45 from first crafts (295), level 5. SB 4 and 5 are built (Trial 1) and stay as they are.

**The owner's moment:** only after the last package. H13 (or H14) lists the story. Start: world menu, "Story", **"The Second Hand"**; for two
the host opens "Playing together" in it, on the build the Pi serves. Until then the story is reachable only with Developer tools on
("New story world") or by its lab scenarios.

## 2. What was measured for this plan

In a throwaway copy, seed 1346, software container (compare numbers with each other, never with a real device).

**The far yard.** The back wall stands at ahead 60 (x = 183). The land behind it, right −23 to 7:

| Yard grows by | Back wall at     | Ground             | Cave cells within 17 below |
| ------------- | ---------------- | ------------------ | -------------------------: |
| 9             | ahead 69         | 51 to 55           |                          0 |
| 12            | ahead 72         | 51 to 55           |                         25 |
| **15**        | ahead 75 (x 198) | 50 to 55, one tree |     192 (stone fills them) |
| 18            | ahead 78         | not needed         |                        344 |

**The Old Cut.** The place named in review 3, [237 to 241, 8 to 24], does not work: it lies on the broken road ([234, 53, 9], 9 × 31, which
stands in the first half), and the Works' wall hides it from the small door. **New place: centre [249, 52, 94]:** 26 × 26 with its rim, ground 50 to
53, no cave, no water, no shaft, 17 trees (the template clears them); from the small door 66 blocks (sight ends at 80) with a free line to
a crane 8 to 12 high.

**The Eight Stones** [243, 53, 59]: 17 × 17, ground 51 to 53, 11 trees; 45 blocks from the grown back wall. The eye's line runs along +x
at z = 59. The land dips to 49 at x 215 to 220, the eye stands at 53, so the path's template only has to keep the line free.

**The home by night.** The box x −39 to 21, y 46 to 61, z −20 to 40 has 59 536 cells, 2 774 of them standing cells.

| Work                                               | Median ms |
| -------------------------------------------------- | --------: |
| the whole grid, as today after **every** block set |  35 to 60 |
| the same by day, where no Murkling can be          |       104 |
| reading only one changed chunk again               |       3.6 |
| home cells, from the list of standing cells        |       3.6 |
| ways home                                          |       1.2 |
| flood "reachable on foot from the edge of the box" |       0.7 |

So building at home at night would drop three or four frames a block here, more on a tablet. H3 fixes it before anything rests on it.
264 standing cells are not reachable on foot (trees, roofs); without the flood they would spoil the rule of 12 steps.

**The ring of light,** on the real ground, before the house stands; cells where a Murkling can stand and that are reachable on foot:

| Lights                                     | Nearest, straight | Nearest, walked |
| ------------------------------------------ | ----------------: | --------------: |
| bowl alone                                 |               7.1 |               8 |
| four torches at radius 8                   |              12.7 |              17 |
| eight at radius 8, with or without a ninth |              15.2 |              17 |
| the same two rings with the bowl cold      |       12.7 / 15.2 |              17 |
| wall three high, 5 away, no torch          |               7.2 |          no way |

Hint 3 of SB 9 holds with room to spare. Four torches at radius 8 hold here too, also at midnight.

**Room traffic.** Four players fighting among 32 creatures: 15.5 to 17.0 of 20 kB/s (`docs/phase-9e2-report.md`). New messages are rare and small
(estimate: 40 to 400 bytes once per event: a notice, a lesson, a newest word, the blocks of a door). Murklings count within `CREATURE_CAP`
(32) like any creature. So the limit is not in danger from two players; H1 and H2 measure it.

## 3. Decisions (binding for every package)

1. **Order:** rooms first, then rules, then places, then numbers, then eyes. Every place is built and tested for two from its first day.
2. **Two players** are the design goal. Three and four must not break anything (the room's limit stays 4), nothing is balanced for them.
3. **Heartwood in a room (owner):** each player who hit the enemy gets the full amount. One piece still heals one player.
4. **Midnight (owner): gentle.** After waking 10 s in which nothing comes near, then at most 3 Murklings awake at home instead of 6, normal bites. Every
   value a constant, one switches midnight off. If the numbers of H4 miss, that session softens further by itself.
5. **Worlds go on (owner).** Story id `story-3`; flags, tasks, chapters, areas and signs are only added, never renamed. The ground of the second
   half's places is closed from the start (H7). From the package that lists the story on, `resetBelow` may never be set; before that it may.
6. **Relay (owner):** what the fresh agents find is repaired, also larger things, in H14 if H13 cannot hold it. New mechanics beyond the
   storybook stay out of scope also then. Each change that departs from the storybook is written into the storybook in the same PR.
7. **The trial** `story-3-trial` stays as it is but for: rooms (H2), half sleep (H3), lessons, the first food notice and heartwood notices (H6). It leaves the list when the full story
   enters it. Its places, texts, fights and its end in the bunkhouse do not change.
8. **Story 1, Story 2 and Adventure do not change.** Every new rule is a field of `Story` or `StoryRules` that is absent there; absent means
   today's behaviour, by the old code path.
9. **Conditions** hold when they hold for one player (the "any" rule); a new world condition (roof, block in an area) asks nothing of a player.
10. **Texts:** English word for word from the storybook, German in the same PR in simple language, by `docs/language-details.md` and `docs/story-kit.md`
    ("Texts in two languages"). "Writer", "Old Works" and the other names are treated as in the trial. A text that names something not built yet waits
    for the package that builds it.
11. **Feel values** are constants in `src/game/config.ts` under "Story 3", chosen on the careful side (easier, slower, quieter) and listed in the
    package's report. No device tests.
12. **Defaults for what is open:** the simplest form that keeps the storybook's text true; if two are equal, the one a player notices less. Record it.

**Docs room.** Root `CLAUDE.md` has about 900 bytes left. H1 adds **one** row "Story 3, first half" to the status table; later packages only
change its cells. New rules go to a new file `docs/story-3-details.md` (created by H1, one heading per package) with one line in
`src/story/story3/CLAUDE.md`. `src/creatures`, `src/story`, `src/enemies`, `src/health` and `src/net` are full: at most one line each that points there, and for it
something else moves out. Reports: `docs/story-3-h1-report.md` and so on, each with a section **"Handover"**: names of flags, areas, markers,
constants, scenarios and commands that the next packages use.

**Tests.** Unit tests for rules, simulations for losses, the bot for "can be finished", the browser once per visible thing. New specs need a line in `tests/areas.json`.
The gate's capacity never decides a package's size: whatever `select` defers runs once before the merge (`docs/test-tiers.md`, "The deferred rule").

## 4. Changes to the original scope

| Change                                                                   | Reason                                                                                                                   | Agreed                               |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------ |
| Thirteen packages instead of about seven, one more only if needed        | rooms are two separate engine jobs; tools and places were too large for one session each; midnight is a trial of its own | owner                                |
| Midnight gentler than the storybook (10 s, 3 awake)                      | nobody can test it before the owner plays                                                                                | owner                                |
| Heartwood for each player who struck                                     | the storybook left it open                                                                                               | owner                                |
| Later places closed for building from the start                          | worlds go on without the risk of a house inside the Hall                                                                 | owner                                |
| The relay's session may repair large things too                          | the owner's choice; the storybook is kept in step                                                                        | owner                                |
| The Old Cut at [249, 52, 94], 66 from the small door instead of about 50 | measured: the old place lies on the broken road and is hidden (section 2)                                                | planning finding, shown to the owner |
| The Eight Stones 45 from the back wall instead of 60                     | measured: the yard has to grow towards them; the line of sight stays                                                     | planning finding, shown to the owner |

**Out of scope:** the second half and its tools (SB section 10, "Half" = 2), an easier difficulty, new mechanics beyond the storybook, balance for three or four
players, changes to Story 2 or Adventure.

## 5. The chain

The chain runs by `.claude/skills/implement-plan/chain.md`. Where this plan says something else, the plan wins; all such places are in "Where this plan differs from chain.md" below.

### Packages

| No  | Package | Section                                                                         | Result                                                                                   | Model  | Kind     |
| --- | ------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------ | -------- |
| 1   | H1      | "### H1: Rooms, part 1: doors, words and belongings"                            | two play the yard and the walk in a room; doors, words and belongings are right for both | opus   | build    |
| 2   | H2      | "### H2: Rooms, part 2: light and dark places where only a guest stands"        | Murklings live where only a guest stands; the trial is open for two                      | opus   | build    |
| 3   | H3      | "### H3: Home, sleep and the small ones outdoors"                               | roof, home, half and full sleep, Murklings outdoors without a stutter                    | opus   | build    |
| 4   | H4      | "### H4: Midnight, as a trial"                                                  | midnight works once and is judged by numbers and two agents                              | opus   | build    |
| 5   | H5      | "### H5: Tools 1: lever, key, lamps by hand, the map by layers"                 | lever, key, lamps by hand and the map by layers work in a test story                     | opus   | build    |
| 6   | H6      | "### H6: Tools 2: lessons and notices"                                          | one lesson after a death; notices wait for each other                                    | sonnet | build    |
| 7   | H7      | "### H7: Places 1: the shore, the Brow, the Stone Seat"                         | the story exists, unlisted, from the bowl to the Brow; later land is reserved            | opus   | build    |
| 8   | H8      | "### H8: Places 2: the Old Oak and the way through the Works; the later places" | the bot plays from the shore into the bunkhouse; the later landmarks stand               | sonnet | build    |
| 9   | H9      | "### H9: Places 3: the small door, the Old Cut, the Thorn Heart, the house"     | small door, pit, Thorn Heart, roof: the inner door opens                                 | opus   | build    |
| 10  | H10     | "### H10: Places 4: the Lever House and the Eight Stones"                       | the vault, the ring and the key                                                          | opus   | build    |
| 11  | H11     | "### H11: The night at home and the ending"                                     | the night at home and the ending: the first half is complete                             | opus   | build    |
| 12  | H12     | "### H12: Test players and balance by numbers"                                  | tables of test players; constants set by them                                            | opus   | balance  |
| 13  | H13     | "### H13: Looking at it, the relay of fresh agents, the opening"                | seen and played by fresh agents, repaired, opened for the owner                          | opus   | pictures |
| 14  | H14     | "### H14: Large repairs and the opening (only if H13 handed on a list)"         | **only if H13 leaves a list:** large repairs, then the opening                           | opus   | build    |

**Models:** `opus` where engine rules meet, where a place has to be right by eye, or where a result has to be judged; `sonnet` for H6 (texts and tables along patterns that exist) and H8 (a fight like the yard's, simple buildings). The reason for each stands in its section.

**Order:** strictly one after the other, each from `main` with all earlier ones merged. H1 takes over the planning session's branch and brings this plan along.

### Where this plan differs from chain.md

1. **What a package session reads** (its section 3, step 1): besides its own section **also sections 1 to 5 of this plan**, because the binding decisions and the extra stop rules are there. Of the earlier reports it reads the last one whole and of the others the section "Handover",
   and whole those its "Read" line names: up to twelve whole reports would fill the context.
2. **H13 is the exception.** Its own reading rule wins over chain.md, section 3, step 1, and over point 1: before the first round of the relay it reads no report of an earlier package, no other part of this plan and no storybook. After that round points 1 and its "Read" line hold.
3. **H14 is conditional.** H13 hands over to it only if it leaves a list of large findings. Otherwise **H13 is the last package:** it does what chain.md asks of the last one (section 6, "The last package": nightly on `main`, state `finished`) and sets H14's row to **`not needed`**, a row state of this plan that counts as done, also when a chain is
   resumed. If H14 runs, it is the last package.
4. **The planned restart after H8.** Sessions that create each other may be nested 8 deep, so H8 cannot create H9. After its merge H8 does not try: its row `merged`, H9's row and the state `stopped`, reason "planned restart (nesting limit)", question "Please resume the chain in a new session", and it notifies the owner. This is no
   failure. The owner says "resume the chain"; H9 to H14 then fit. If the chain was resumed earlier for another reason, the depth began anew: then the session whose `get_session` shows `depth` = `limit` does this instead of H8.
5. **"Every acceptance criterion is met"** (its section 4, step 7) also holds where a criterion's own section names what to do when it is missed, and that was done and stands at the top of the report: AC4.5 and AC4.6 and AC11.2 (softer values, at last the switch), a step cut by the table below with its criteria, H12's numbers handed to H13, large findings handed from H13 to H14, known edges on
   the owner's page in H14. Never for the stop rules below.
6. **Kinds** (`docs/packages.md`): the pictures that H7 to H11 take are the builder's own check; the independent look is H13. H13 may repair more than numbers and pictures (owner, section 3, decision 6), and it may start further agents as players besides the reviewer, as may H4.

### Extra stop rules

Besides those of chain.md, section 8, the chain stops when (the stopped row is the package's own, as for its rules 1, 3 and 4):

1. H2: a Murkling can bite a guest who stands in safe light on the guest's own screen after a second of standing still, and one session does not cure it;
2. H3: a block set at home at night still costs more than its budget (AC3.6);
3. a save format change turns out to be needed (this plan needs none: flags, block states and records hold everything);
4. H12: a kind of test player fails to reach the end in more than 4 of 40 runs, for a reason that constants and texts cannot cure;
5. H13 or H14: a leg of the relay cannot be finished by any agent even after the repairs;
6. the trial's or Story 2's bot run turns red because of the package and two rounds of fixes do not cure it; if a merged package is the cause, chain.md's rule 2 applies.

Midnight never stops the chain: its last resort is the switch.

### What to cut if the chain runs long

In this order. Each stands as the **last** step of its package or behind a table entry, so that dropping it needs no
rework. A package cuts when its own work would otherwise not fit one session, and says so in its report.

| No. | Cut                                   | Where                   | Instead                                |
| --- | ------------------------------------- | ----------------------- | -------------------------------------- |
| 1   | three symbols for marks               | H5, last step           | one symbol                             |
| 2   | the map narrowed inside guided places | H5, last step but one   | ore hidden there, nothing else         |
| 3   | the skimming test player              | H12, last step          | one leg of the relay skims anyway      |
| 4   | the roof's count, 27 of 30            | H3, a number in a table | the cells over the middle of the floor |

Not to cut: the Old Cut, the roof itself, midnight, the Stone Seat.

## 6. The packages

Each section stands alone: an independent reviewer gets only it and the diff, so numbers it needs are repeated in it. H13 has a reading rule of its own. "Read" lists what comes on top of `CLAUDE.md`, sections 1 to 5 of this plan, the
earlier reports (section 5, "Where this plan differs from chain.md") and the nested `CLAUDE.md` of each touched directory.

### H1: Rooms, part 1: doors, words and belongings

**Result:** two players can play the trial's yard and walk in a room, except the dark: doors open for both, the guest reads and is told everything the host is.

**Report:** `docs/story-3-h1-report.md`. **Out of scope:** light and Murklings in rooms, balance for three or four players; the second half of the story, Adventure and Story 2.

**Model:** Opus. Host and guest state with rare races; a mistake here shows up in every later package. **Size:** 6 steps.

**Read first:** sections 1 to 5 of this plan (binding decisions, extra stop rules, where the plan differs from chain.md).
**Read:** `src/net/CLAUDE.md`, `docs/story-internals.md` ("Story rooms"), `docs/trial-details.md`, SB section 10 ("Engine work for rooms"), SB section 9.
**Files:** `src/net/HostSession.ts`, `ClientSession.ts`, `protocol.ts`, `authority.ts`; `src/actions/storyRunner.ts`, `Session.ts`; `src/creatures/CreatureSim.ts`; `src/game/multiplayer.ts`.

**What is there:** `StoryRunner.appear()` is called only by `LocalSession.settleStory`; `HostSession.settleStory` (`beginStory`, `runSettle`, `endStory`) never
calls it. A guest's `result.sign` carries only the variant's index. `Multiplayer.openRoom` refuses a story with `rooms: false`, which the trial has.

**Decisions.**

- _Appearing blocks:_ the host asks `appear()` after every settle (own actions, reads, poses, a camp beaten), sets the blocks in its world, tells its `FarReader`
  (`noteEdit`) and its own screen, and sends them as an ordinary `blocks` message. No new message. The order on the wire: `flags`, then `blocks`.
- _What a guest is told:_ one new message to one guest, `{ t: 'tell', codes: string[] }` (at most 4). A code names an entry of a table in `src/story/tells.ts`, whose
  text each screen shows in its own language. Codes now: food lost, plain waking, waking at the fire, fire fed / full / burning / refused, the fire's hint, food left in
  the chest. H3 and H6 only add codes. The local session uses the same table, so alone and in a room the same words appear.
- _The newest word:_ `result` carries `newest` (index into `Story.newest`) beside `sign`; the guest turns the page as alone.
- _Open cells and the start:_ `ClientSession.protectedAt` gets the kind of edit (`CellEdit`) and judges open cells as the host does; whether a block was placed it
  knows from its own edits. A guest who joins for the first time gets the story's start (experience, items, crafts, place) by the host's record.
- _Belongings:_ `Story.keepsakes: [{ item, chest }]`. When a member leaves the room for any reason, also a lost connection or the room's end, the host takes these items
  out of its record and puts them into the named story chest, before the record is saved. The same sweep runs over all stored guest records when a world is loaded and when a room opens, so a crash or an
  autosave in the middle loses nothing. If the chest has no free slot, one ordinary stack in it gives way: into the host's bag, else it is lost. The host's own player keeps everything.
- _Heartwood:_ `StoryRules.shareDrops: true` (in `STORY3_RULES`): of a hostile creature every player who hit it gets the full drops; on closed ground every player who hit any creature
  of the camp since the camp was last whole. Who is dead when it falls gets it too. Animals: as today, the last hit.
- _To prove it on the trial_ without offering it yet: in test mode (`test=1`) `openRoom` ignores `rooms: false`. Rooms for the trial's players come with H2.

**Steps.** 1 appearing blocks on the host. 2 `tell` and its table, the local session moved onto it. 3 newest word, open cells, start. 4 keepsakes, on a neutral test story `kit-room`
(two chests, a door, a plate, a keepers' lamp as keepsake; `rooms` allowed). 5 shared drops. 6 browser proof and traffic.

**Criteria.**

- AC1.1 (unit) Host and guest, trial: the guest presses the last plate; the door's cells are air in both worlds; a guest who joins later sees the same; saving and loading the host's
  world changes nothing.
- AC1.2 (unit) A block that is to appear where any member stands waits until that member has left.
- AC1.3 (unit) Each `tell` code reaches exactly the player concerned, once; an unknown code is ignored.
- AC1.4 (unit) Newest word, place page and open cells: for a table of ten states the guest's answer equals the host's for the same feet and flags.
- AC1.5 (unit) A guest with a keepsake leaves, is cut off, or the room closes: the item lies in its chest exactly once and in no record. After a rejoin the guest does not have it. The same after "saved while the guest is in the room, page closed, opened again alone", and with a full chest.
- AC1.6 (unit) Two strikers get the full heartwood each, a bystander none; alone and in Adventure the drops are as before.
- AC1.7 (browser, `e2e/mpTrial.spec.ts`) Two pages: the yard door opens for both, both read the newest word, no console error.
- AC1.8 (unit) The measured traffic tests still hold (at most 20 kB/s); the report names bytes per new message.
- **In every package:** `npm run check` and `npm run build` pass without warnings; Story 1, Story 2 and Adventure behave as before (their tests untouched); every text a player sees exists in English and German;
  new numbers are constants in `src/game/config.ts`; no third-party asset or name; the report has "Handover", decisions, feel values and "For the Pi side".

**Hands on:** `tell` table, `keepsakes`, `shareDrops`, `kit-room`.

### H2: Rooms, part 2: light and dark places where only a guest stands

**Result:** Murklings live in rooms, also where the host is far away. The trial can be played by two from start to end, and rooms are open for it.

**Report:** `docs/story-3-h2-report.md`. **Out of scope:** new places or creatures, balance for three or four players; the second half of the story, Adventure and Story 2.

**Model:** Opus. Light in two worlds and a performance limit. **Size:** 5 steps.

**Read first:** sections 1 to 5 of this plan (binding decisions, extra stop rules, where the plan differs from chain.md).
**Read:** `src/net/CLAUDE.md`, `docs/trial-details.md` ("The Murkling"), `src/world/CLAUDE.md` (light), `src/enemies/CLAUDE.md`, H1's report.
**Files:** `src/net/hostCreatures.ts`, a new `src/net/sideWorld.ts`, `src/net/HostSession.ts`, `src/enemies/darkPack.ts`, `src/game/Game.ts`.

**What is there:** `HostCreatureWorld` has no `lightAt` and no `changedAt`, so a `DarkPack` sleeps in every room; nobody gives the room's sim `setDarkAreas` and `setTime`. `FarReader`'s
side copies hold blocks without light. `DarkPack` already follows up to 8 players.

**Decisions.**

- _The side world:_ the host keeps one second `World` (same seed, generator, story and edits) that holds only the chunks of dark areas near a guest, with one chunk around
  them so that light is right. It starts when a guest is within 48 blocks of a dark area (horizontally) and the host's own world does not have all its chunks lit; it is dropped 20 s
  after the last such guest left. At most one chunk is generated or lit per simulation tick. Every edit of the room goes into it too.
- _One source per area:_ an area is read either wholly from the host's own world or wholly from the side world. A change of source counts as a change (`changedAt` answers with a stamp the
  pack has not seen).
- _Time_ is the room's clock. _Bites_ go through the way of all strikes on guests (`StrikeTarget.damage`); a bite lands only if the guest's latest known pose stands in the dark, so
  standing in light protects as it does alone.
- The guest runs no pack; it draws rows as for every creature.

**Steps.** 1 the side world with its brake. 2 light and stamps for the room's creature world. 3 dark areas and time in the host's sim. 4 bites on guests with delay. 5 `rooms` allowed for the trial (its
version rises by one), browser proof, traffic.

**Criteria.**

- AC2.1 (unit) `verifyLight()` of the side world is 0 after 200 random edits in the Undercroft, made by host and guest.
- AC2.2 (unit) The host stands at the gate's far side 200 blocks away, the guest in the Undercroft: Murklings wake, hunt and bite the guest; a torch the guest sets drives them off.
- AC2.3 (unit) With 0, 80 and 200 ms delay each way: a guest standing still in safe light for 60 s gets no bite; a guest who crosses four dark cells at a sprint loses at most one
  bite more than the same run alone (medians of 40 runs).
- AC2.4 (brake) At most one chunk is generated or lit by the side world per tick; without a guest near a dark area it holds no chunk.
- AC2.5 (unit) Host walks in while a guest is there: the source changes, no Murkling is doubled or lost.
- AC2.6 (unit) Traffic: two players and 6 hunting Murklings for 30 s, measured and reported; four players with the full `CREATURE_CAP`: at most 20 kB/s.
- AC2.7 (browser, `e2e/mpTrial.spec.ts`) A guest alone in the Undercroft sees eyes and loses health; the host sees the guest's cup burn.
- AC2.8 The trial played by the host's bot with a guest standing by still reaches its end.
- **In every package:** `npm run check` and `npm run build` pass without warnings; Story 1, Story 2 and Adventure behave as before (their tests untouched); every text a player sees exists in English and German;
  new numbers are constants in `src/game/config.ts`; no third-party asset or name; the report has "Handover", decisions, feel values and "For the Pi side".

**Hands on:** dark areas work for any member; the trial is open for two.

### H3: Home, sleep and the small ones outdoors

**Result:** on a neutral test ground: a ruin becomes a home, sleep there heals fully and elsewhere half, and at night Murklings stand outdoors where it is dark, without a stutter.

**Report:** `docs/story-3-h3-report.md`. **Out of scope:** midnight, the real shore, light levels as a condition; the second half of the story, Adventure and Story 2.

**Model:** Opus. A performance problem and four rules that lean on each other. **Size:** 8 steps.

**Read first:** sections 1 to 5 of this plan (binding decisions, extra stop rules, where the plan differs from chain.md).
**Read:** SB section 1 ("Fire, food and the rule of death"), SB 6, SB 9, SB section 6 ("The home in five stages"), `docs/camp-details.md`, `docs/trial-details.md`, `src/health/CLAUDE.md`, `src/enemies/CLAUDE.md`.
**Files:** `src/story/conditions.ts`, `rules.ts`, `dark.ts`; `src/actions/storyRunner.ts`; `src/health/rest.ts`; `src/enemies/darkGrid.ts`, `darkPack.ts`; both sessions.

**Decisions.**

- _Roof:_ condition `{ covered: '<marker>', atLeast: 27, up: 8 }`: of the marker's cells at least so many have a solid block among the `up` cells above them. Worked out again only after an edit in that box.
- _Things at home:_ condition `{ blockIn: '<area>', block: id }`: a block of this kind stands in the area. Counted from the world's edits only: what a player placed. What the story's templates bring (the boat's locker is a chest) never counts, and land is never scanned. The **home
  ground** is the area within 12 blocks of the bowl (a square of 25 × 25), 8 below to 24 above it.
- Both are world conditions; allowed in triggers, signs, appearing blocks, sleep rules; refused elsewhere by `checkStory`.
- _Sleep:_ `StoryRules.sleep: { part: 0.5, home?: '<area>', full?: Condition, marks?, midnight?, says }`. `STORY3_RULES` (shared with the trial) gets `part` and the notice "Sleep gives half your health back."; home, full and the notice's second sentence belong to the full story (H7) and to `kit-home`. A rest that reaches the morning adds half of full health, rounded down; at a fire in the home area with `full` true
  it fills. Each player by their own fire. By day, or when the rest is broken off: nothing. In Story 3 `full` = roof, furnace, chest. Asked anew each night.
- _Slept at home:_ `sleep.marks: [{ when, sets }]`: when a rest at a home fire reaches the morning, flags are set whose `when` holds.
- _Refused sleep:_ in a story with `sleep`, a rest at night is refused (`rest: 'dark'`, a new reason beside `danger`) if a cell where a Murkling can stand is within 12 walked steps of the fire. Walked means: by
  the grid's own steps, through light or dark; no way = never refused. While the grid is not whole yet, or the chunks round the fire are not lit, the rest is refused with the same notice (at most 15 ticks when a player stands at the fire). It asks for **places**, not for creatures, so the answer does not depend on luck. Only while the dark area is active.
- _Outdoors:_ `StoryDark` gets `when?: Condition` (world leaves), `night?: true` and `onFoot?: true`. Not active: no grid, no creature, no rebuild. `onFoot`: only cells reachable by the grid's steps from
  a standing cell at the edge of its box are used, so no roof, tree or closed room.
- _The stutter:_ for every dark area: after a change only the changed chunks' columns are read again; the work is spread over ticks with a budget of `DARK_GRID_BUDGET` (8 000) cells a tick; the old grid
  stays in use until the new one is whole, at most 15 ticks later. Whether a player stands in safe light is asked of the world's light directly, so a new torch protects at once.
- _Test story_ `kit-home`: flat ground, a ruin of 5 × 6 with a third of its roof, a bowl, a chest with stone, torches, furnace, lamp; the dark box 61 × 61 × 16 round it on the flag `home.haunted`.

**Steps.** 1 the grid by parts and by budget, on the Undercroft first (nothing may change there). 2 `when`, `night`, `onFoot`. 3 `covered` and `blockIn`. 4 half and full sleep. 5 marks and refused sleep. 6 all of it in rooms (each sleeps for themselves, all must rest, as today).
7 `kit-home`, lab scenarios `home-roof` and `home-night`, browser. 8 the trial gets half sleep (through `STORY3_RULES`), `trialRun` measured again.

**Criteria.**

- AC3.1 (unit) Roof: 26 cells no, 27 yes; block 8 above yes, 9 no; glass and leaves count as solid blocks do; taking one away turns it off.
- AC3.2 (unit) `blockIn` equals a full scan of placed blocks after 500 random edits; a template's chest alone: no; also with the area's chunks unloaded.
- AC3.3 (unit) Sleep table: fire at home / elsewhere × full / not × health 5, half, full × alone / host / guest.
- AC3.4 (unit) On `kit-home`: bowl alone refused; eight torches at 8 steps allowed; a closed wall two high without a torch allowed; the same wall with one gap refused; a torch in the gap allowed.
- AC3.5 (unit) The grid built by parts equals the grid built whole after 300 random edits by night, in `kit-home` and in the Undercroft.
- AC3.6 (brake) One block set by night in the home box: at most the changed chunks' cells are read again, no tick over budget, whole within 15 ticks. By day or without the flag: 0 cells read, 0 rebuilds. The report names ms per tick before and after (before: 35 to 60 in one).
- AC3.7 (unit) No Murkling ever stands on a roof, a tree or in a closed room in 10 simulated nights.
- AC3.8 (browser, `e2e/home.spec.ts`) Close the last roof cell, sleep, wake at full health, the notice shows; by night eyes stand in the dark and the refusal's text shows.
- AC3.9 `darkRun.ts --undercroft` and the trial's five players: losses in the dark as before: by day median 3, at most 9; the careful player never dies there by day; the yard with a sword won in at least 95 %.
- **In every package:** `npm run check` and `npm run build` pass without warnings; Story 1, Story 2 and Adventure behave as before (their tests untouched); every text a player sees exists in English and German;
  new numbers are constants in `src/game/config.ts`; no third-party asset or name; the report has "Handover", decisions, feel values and "For the Pi side".

**Hands on:** `covered`, `blockIn`, `sleep`, `StoryDark.when/night/onFoot`, `kit-home`, the notices of sleep (H1's `tell`).

### H4: Midnight, as a trial

**Result:** the first allowed sleep at home ends at midnight with a cold bowl, once; judged by numbers and by two fresh agents; its values fixed.

**Report:** `docs/story-3-h4-report.md`. **Out of scope:** the real shore, any second event at night; the second half of the story, Adventure and Story 2.

**Model:** Opus. Little code, much judgement. **Size:** 6 steps.

**Read first:** sections 1 to 5 of this plan (binding decisions, extra stop rules, where the plan differs from chain.md).
**Read:** SB 9 whole, SB section 16 (4 and 4b), H3's report, `docs/trial-details.md` ("Pictures and the player's eyes"), `scripts/playerEyes.mjs`.
**Files:** `src/story/rules.ts`, `src/health/rest.ts`, `src/actions/storyRunner.ts`, both sessions, `src/bot/`, `scripts/homeRun.ts` (new).

**Decisions.**

- _Feeding a bowl:_ new, used at midnight here and for the story's first act in H7: `Story.feeds: [{ at: '<marker>', block: <a log>, when, sets?, clears? }]`. A log placed into this open cell while `when` holds is used up, the cell stays as it was, and the flags change. The fire is a `CAMPFIRE` block that
  appears in a cell of its own beside it (`checkStory` refuses an appearing block in or under an open cell). While `when` does not hold the cell takes nothing. A host does it for a guest.
- _Rule:_ `sleep.midnight: { when: Condition }`. The first rest at a home fire that would reach the morning while `when` holds (in the story: `home.haunted`, so the small ones are really about) goes to time 0.75 instead and sets
  `midnight.done` and `midnight.cold`. All wake, wherever they rest, as from any rest. It never happens again in that world. **The clock never goes back:** a rest begun between 0.75 and 0.9 wakes at once with the bowl cold, at the time it is;
  one begun after 0.9 lasts till morning, sets no flag, not even stage 3, and midnight waits for the next night.
- _Stage 3_ is reached by a rest at a home fire till morning while `home.haunted` holds and (`midnight.done` or `MIDNIGHT_ON` is false). So the switch never locks the ending.
- _Health:_ the sleep's healing is given at midnight already, so everybody stands up with what the night was to bring.
- _The bowl:_ while `midnight.cold` holds, its fire is gone. A log put into it, a player's death (at the moment of dying, before waking), or the break of day clears the flag. A waking place bound to the bowl stays bound while it is cold.
- _Until then_ no fire on the home ground lets anybody rest ("The fire bowl is cold. Feed it first.").
- _Gentle:_ `MIDNIGHT_ON` true, `MIDNIGHT_GRACE_MS` 10 000 (no Murkling is placed within 12 blocks of a player at home and none hunts), `MIDNIGHT_AWAKE` 3 until the bowl burns, then the area's normal 6. Bites unchanged.
  `MIDNIGHT_ON` false: the first sleep lasts till morning, and every text still fits.
- _After an unfinished midnight_ (death, or daybreak) the bowl burns; the next night's sleep lasts till morning.

**How it is judged.** _By numbers,_ `scripts/homeRun.ts`, 100 runs a row, 28 health: ring of eight / four torches / a wall with a dark middle / the least light that still allowed the sleep (one torch taken from the smallest ring that passes) ×
careful (log in the bag) / unprepared (fetches wood outside the light) / slow (stands 15 s before acting). _By two fresh agents:_ each gets `kit-home` at dusk with the task's text, hints and notices, nothing else, limit 80 steps, keeps notes, and
then answers: what happened? what did you do and why? was it unfair? would you want it again, never, or once is right?

**Steps.** 1 feeding a bowl. 2 the rule alone. 3 the rule in rooms. 4 grace and number awake. 5 `homeRun` and the table. 6 lab scenario `home-midnight`, browser, the two agents, values fixed, texts final.

**Criteria.**

- AC4.1 (unit) Sleep → 0.75, bowl cold, health given; a log → bowl burns, log gone; next rest → morning and the mark of stage 3; the second night has no midnight; saved and loaded in the middle it goes on.
- AC4.2 (unit) Death and daybreak each light the bowl again without a log. With `MIDNIGHT_ON` false no flag of it is ever set and stage 3 is reached by the first night. Rests begun at 0.55, 0.75, 0.8 and 0.95 behave as decided. A player who dies in the cold wakes at the burning bowl.
- AC4.3 (unit) Two players, one resting elsewhere: both wake at 0.75; either one's log counts.
- AC4.4 (numbers) Ring of eight and closed wall: no bite for the careful and the slow. Every row: deaths at most 2 % careful, 5 % unprepared and slow; median loss at most 9 of 28; median time from waking to the next rest at most 120 s.
- AC4.5 If a row misses: first grace up to 20 s, then awake 2, then 1; the final table is in the report. If awake 1 still misses, `MIDNIGHT_ON` = false, and the report says so at its top.
- AC4.6 (agents) Both could name what to do within five steps of waking; neither calls it unfair. Otherwise the notice or hint is mended within the storybook's meaning and one new agent tries. After that the milder values are taken and the chain goes on.
- AC4.7 (browser, in `e2e/home.spec.ts`) Midnight once from sleep to sleep.
- **In every package:** `npm run check` and `npm run build` pass without warnings; Story 1, Story 2 and Adventure behave as before (their tests untouched); every text a player sees exists in English and German;
  new numbers are constants in `src/game/config.ts`; no third-party asset or name; the report has "Handover", decisions, feel values and "For the Pi side".

**Hands on:** `sleep.midnight`, `homeRun.ts`, the final values, the bowl that takes a log.

### H5: Tools 1: lever, key, lamps by hand, the map by layers

**Result:** these four work in a neutral test story, alone and in a room.

**Report:** `docs/story-3-h5-report.md`. **Out of scope:** lessons, the key's door, levers that close things again; the second half of the story, Adventure and Story 2.

**Model:** Opus. A new action, two blocks and an item touch saving, rooms and controls at once. **Size:** 7 steps; the last two may be cut.

**Read first:** sections 1 to 5 of this plan (binding decisions, extra stop rules, where the plan differs from chain.md).
**Read:** SB section 10 (tools with "Half" 1, "The map, and from when"), SB 7, `src/radar/layers/CLAUDE.md`, `docs/map-layers-details.md`, `src/actions/CLAUDE.md`, `src/items/CLAUDE.md`, `docs/story-kit.md`.
**Files:** `src/world/blocks.ts`, `src/items/items.ts`, `src/actions/`, `src/radar/layers/`, `src/story/`, `src/render/textures/tiles.ts`, `itemIcons.ts`.

**Decisions.**

- _Lever:_ blocks 34 (down) and 35 (up), not breakable, no item, own tile. Action `{ kind: 'pull', x, y, z }`, refusals `reach`, `gone`. `Story.levers: [{ at, springs?: true }]`. A staying lever changes its block; triggers read it with `blockAt`. A springing
  one goes up, back after 1 s, and the condition `{ pulled: '<marker>' }` holds for the one settle of the pull (for any player). A lever block without an entry does nothing.
- _Key:_ item 277 `TOR_KEY`, stack 1. `keepsakes` (H1) get the meaning "cannot be thrown away": discard, trash and dropping are refused (`keepsake`); a chest may hold them, also a player's own.
- _Keepers' lamp:_ `Story.handLamps: true`: a burning lamp (block 33) that a player placed, or that stands in a marker listed as open, is taken by hand at once and goes to the bag. Full bag: refused, the lamp stays.
- _Map by layers:_ `Story.mapLayers: { <layer id>: Condition }`; a layer not named follows today's rule. The notice "New on the map: …" is the existing one. `Story.outlinesSeen: true`: a closed place's outline is drawn once a player was within 24 blocks; kept as the flag `seen.<area>`; areas marked
  `secret: true` never show one.
- _No enemy camps:_ `Story.enemiesKeepOut: [area]`, as `campsKeepOut` for animals: no natural hostile camp and no shaft guard has its centre there. The story's own camps are not touched by it.
- _Recipe list:_ an unlock may be `{ later: true }`: "later in the story", never open.
- _Test story_ `kit-tools` with one of each and a lab scenario `story-tools`.

**Steps.** 1 lever. 2 key, keepsakes that stay, hand lamps. 3 map layers and outlines. 4 camps kept out, "later". 5 all in rooms, browser. 6 narrowed map: `Story.mapNarrow: [area]`: a player inside sees only that area's outline (**cut 2**). 7 three mark symbols: house, riddle, mine (**cut 1**).

**Criteria.**

- AC5.1 (unit) Lever: its state is saved, loaded, the same for a guest; a springing one fires exactly one settle; pulled by two in the same tick: one pull.
- AC5.2 (unit) A keepsake survives every action that removes items (table over all action kinds) but moving to a chest.
- AC5.3 (unit) Placing and taking a lamp 100 times loses none; the trial's fixed lamps cannot be taken.
- AC5.4 (unit) A story without `mapLayers` shows exactly today's map (the existing tests, unchanged); with it each layer appears when its condition holds.
- AC5.5 (unit) Block, item and message tables are only added to; the pinned id tests are extended, not changed.
- AC5.6 (browser, `e2e/storyTools3.spec.ts`) Pull a lever by key and by touch, take a lamp, a layer appears; in a room the guest pulls.
- **In every package:** `npm run check` and `npm run build` pass without warnings; Story 1, Story 2 and Adventure behave as before (their tests untouched); every text a player sees exists in English and German;
  new numbers are constants in `src/game/config.ts`; no third-party asset or name; the report has "Handover", decisions, feel values and "For the Pi side". A cut step is named in the report.

**Hands on:** all names above.

### H6: Tools 2: lessons and notices

**Result:** after a death a player hears one lesson, notices wait for each other, and heartwood and fires explain themselves; the trial has it too.

**Report:** `docs/story-3-h6-report.md`. **Out of scope:** new rules of damage or healing; the second half of the story, Adventure and Story 2.

**Model:** Sonnet. Texts and tables along patterns H1 and H3 have laid. **Size:** 5 steps.

**Read first:** sections 1 to 5 of this plan (binding decisions, extra stop rules, where the plan differs from chain.md).
**Read:** SB section 1 ("Fire, food and the rule of death", "After a death: one lesson", "Nothing needed to survive stands on one sign alone"), SB section 11 (table "What changes"), `src/health/CLAUDE.md`, `docs/trial-details.md` ("The body rules"), `docs/language-details.md`.
**Files:** `src/story/tells.ts`, `rules.ts`, `src/story/story3/rules.ts`, a new `lessons.ts` there, `src/actions/storyRunner.ts`, both sessions, `src/ui/`, `src/game/Game.ts`.

**Decisions.**

- _Lessons:_ `StoryRules.lessons`: a table cause → lines, walked down as SB says; each line at most twice in a world and per player's death only to that player; counters are flags (`lesson.<id>.1`, `.2`). The death's record keeps: what killed, whether a weapon was carried and held, whether it was closed
  ground and one had fallen, whether it was night. A `tell` code each.
- _Notices wait:_ one queue on the screen: a notice stays at least 2.5 s while another waits, at most 4 wait, the same text never twice in a row. For all worlds, since it only orders what exists.
- _Heartwood:_ notice at the first piece; with a piece in the hand the crosshair's hint at a fire is "Burn heartwood". Who had the first notice does not get the fire's old hint. Also: the notice at the first use of each kind of fire, and one near the Waygate's bowl while it was never used.
- _Food:_ the first loss of food in a world says "The Writer pulled you back. Carried food is lost; in a chest it is safe.", every later one the line that exists (code `food-lost-first`).
- They go into `STORY3_RULES`, so the trial has them; its version rises by one.

**Steps.** 1 the queue. 2 what a death remembers, and the lessons. 3 heartwood, fires, food. 4 in rooms. 5 browser, the trial measured again.

**Criteria.**

- AC6.1 (unit) The whole table of SB section 1 ("After a death"), each row twice, then silence; two notices after a death at most.
- AC6.2 (unit) Five notices at once: shown one after the other, each at least 2.5 s, none twice in a row, at most four wait.
- AC6.3 (unit) First food loss, later loss, no food carried: three texts. First heartwood notice given: the fire's old hint never comes.
- AC6.4 (unit) In a room each player gets only their own lesson; the counter is the world's.
- AC6.5 (browser, in `e2e/storyTools3.spec.ts`) Die, read waking and lesson one after the other; with heartwood in the hand the crosshair says "Burn heartwood" at a fire.
- AC6.6 (`trialRun.ts`, 40 runs) As in Trial 1g: careful, hasty, unprepared and night reach the end in all runs; yard with a pickaxe on the first try won by none of the unprepared; the dark by day costs a median of 3.
- **In every package:** `npm run check` and `npm run build` pass without warnings; Story 1, Story 2 and Adventure behave as before (their tests untouched); every text a player sees exists in English and German;
  new numbers are constants in `src/game/config.ts`; no third-party asset or name; the report has "Handover", decisions, feel values and "For the Pi side".

**Hands on:** lessons, queue, all notices; from here on places need no engine work.

### H7: Places 1: the shore, the Brow, the Stone Seat

**Result:** the story `story-3` exists, unlisted: from the cold bowl to the Brow and the sketch, with the Works standing in the distance; the land of the second half is reserved.

**Report:** `docs/story-3-h7-report.md`. **Out of scope:** the oak, chapter 3, the night at home, anything playable on reserved ground; the second half of the story, Adventure and Story 2.

**Model:** Opus. The frame everything later hangs on, and three places by eye on real ground. **Size:** 7 steps.

**Read first:** sections 1 to 5 of this plan (binding decisions, extra stop rules, where the plan differs from chain.md).
**Read:** SB sections 1 and 2; SB 1, 2 and "The Stone Seat"; SB section 3 ("Slates have two pages", "The book"); SB section 7; SB section 11 (table "What changes"); `src/story/story3/CLAUDE.md`, `src/story/templates/CLAUDE.md`, `docs/story-kit.md`, `docs/design/guide.md`.
**Files:** `src/story/story3/`: `story3.ts` (the story), `book.ts`, `shore.ts`, `brow.ts`, `reserved.ts`, `voicesHalf1.ts`; `src/scenarios/registry.ts`; `src/testing/terrainChecksum.ts`.

**Places** (columns, ground height; exact cells are the session's): bowl at Lowfire [-9, 51, 10] (51 = feet), Brow [55, 63, 11], Stone Seat [109, 50, -48], Old Oak [20, 66, -50], Works gate x 123, z 59. World +x is the author's north, +z right of it; every template is placed with rotation 90.

**Decisions.**

- _Story:_ id `story-3`, name "The Second Hand" / "Die zweite Hand", version 1, `listed: false`, rooms allowed, natural camps on, start time 0.3 (about five minutes to dark). The Works and the coal rock and meadow before them (`outside.ts`) come from `works.ts` unchanged; `trial.ts` is not touched but for what must be shared.
- _Lowfire:_ house of stone 5 × 6 inside, walls 3 high, doorway, two window holes, 10 of 30 roof cells present, within the home ground; bowl before it with an open cell for a log, slate, two dead lamp posts, boat, locker under the sand. Closed are only the bowl's, slate's and posts' own cells.
- _The home box_ for the night: x −39 to 21, y 46 to 61, z −20 to 40 (59 536 cells, limit 60 000). It exists from now on, on a flag nobody sets yet (H11).
- _The bowl_ is fed by H4's `feeds`: a log in its open cell, once, sets `bowl.fed`.
- _Home stage 1:_ `blockIn` bench and chest, both placed by a player.
- _Home rules:_ `story3.ts` adds home, full sleep, marks and midnight to `STORY3_RULES`; `home.haunted` is set by nobody before H11.
- _Reserved ground_ (owner: worlds go on). Closed for placing and breaking, as protected areas marked `secret` (no outline):

  | Place                       | Box                                                                 | Measured                |
  | --------------------------- | ------------------------------------------------------------------- | ----------------------- |
  | the Delve's tower and shaft | x 121 to 161, z −48 to −8, whole height                             | no cave cell            |
  | gallery and ore hall        | x 126 to 156, z −130 to −49, y 10 to 44 (the land above stays open) | 604 cave cells          |
  | the Gate Court              | x 260 to 290, z −46 to −16, whole height                            | 295 cave cells          |
  | under the Tor               | x 285 to 345, z −75 to −10, y 5 to 60 (the slope above stays open)  | 972 cave cells          |
  | the Tor's crown             | x 318 to 328, z −48 to −38, from y 61 up                            | no cave cell; top at 96 |
  | the broken road             | x 229 to 239, z −8 to 26, whole height                              | no cave cell            |

  Notice there: the ordinary "Protected area". The gallery is 60 long and runs from the shaft to −z, the ore hall lies at its end; the hall becomes open land only with the second half. If a box hits a natural chest, a camp or a place of this plan, it is moved or cut by the least amount and recorded.

- _No trap:_ caves inside a reserved box are filled with stone, by the overlay. Then nobody can fall in and be unable to dig out.
- _Newest words_ are one fixed list, the first true entry wins, in this order: bowl still cold; hill not climbed (only once the yard is open); chest or bench missing; then the events of the latest play section first: 9, 8, 7, 6, 5, 4, 3, 2, 1. Inside a section the later event of the storybook's text first. Side finds (locker, torch, the oak) stand in their own section. Each package adds its section's entries at the front of that part. The trial's own slate at the gate is absent here.
- _Enemies kept out_ of a box of 30 round each place of this half and off the straight ways between them.
- _The night walkers_ (SB section 5): a story camp of two Snarlstumps of tier 1 at the wood's edge, about 60 from the bowl, by night only. Camps follow flags, not the clock: triggers set `night.now` at time 0.5 and clear it at dawn. 1 heartwood each, every night.
- _Dusk at the Works:_ the trial's trigger `dusk` has no place and is said once, so it would be used up at the shore. The full story uses its own: the same words, only while a player stands in the Works.
- Chapters 1 and 2 with tasks and points of SB section 3's table (bowl 30, Brow 10, place for things 5, yard door 50); recipes by the table of SB section 7; iron "later in the story". Until H8 the book ends there.

**Steps.** 1 story frame, book, checksum, lab scenario `story-3` (as new). 2 reserved ground. 3 Lowfire. 4 Brow and Stone Seat with the sketch. 5 night walkers, dusk, camps kept out. 6 slates, stones, newest words, notices of SB 1 and 2. 7 bot to the Brow, pictures day and night (extend `scripts/trialViews.mjs`), browser.

**Criteria.**

- AC7.1 `checkStory` without error or warning; the trial's world is byte for byte as before (its checksum).
- AC7.2 (unit) From Lowfire a free line to the Brow; from the Brow's top to both gate lamps and to the tower (the oak: H8).
- AC7.3 (unit) In every reserved box no player can place or break, and no air cell is left below its surface; the open land above gallery and Tor can be dug.
- AC7.4 (unit) The locker's chest alone is no chest at home. A log feeds the bowl once and is used up.
- AC7.5 (unit) For a table of 10 states the newest word is the one of the order above.
- AC7.6 (unit) Night walkers stand by night, are gone by day, also after loading at night and in a room.
- AC7.7 (bot) Alone 10 seeds, pair 3 seeds: bowl, bench, chest, Brow; at least 75 points with a stone sword made, level 2.
- AC7.8 (browser, `e2e/story3Shore.spec.ts`) Feed the bowl, make bench and chest, read the slate in English and German.
- AC7.9 Pictures of each place, day and night, with a verdict each, in the report.
- **In every package:** `npm run check` and `npm run build` pass without warnings; Story 1, Story 2 and Adventure behave as before (their tests untouched); every text a player sees exists in English and German;
  new numbers are constants in `src/game/config.ts`; no third-party asset or name; the report has "Handover", decisions, feel values and "For the Pi side".

**Hands on:** story frame, names of markers and flags, `reserved.ts`, order of the newest words, the list of views.

### H8: Places 2: the Old Oak and the way through the Works; the later places

**Result:** chapters 1 to 3 can be played, alone and for two, from the shore into the bunkhouse. The second half's landmarks stand.

**Report:** `docs/story-3-h8-report.md`. **Out of scope:** the bunkhouse's doors, anything playable at the Delve, the Tor or the road; the second half of the story, Adventure and Story 2.

**Model:** Sonnet. One closed fight like the yard's, three simple buildings, and joining what is built. **Size:** 6 steps.

**Read first:** sections 1 to 5 of this plan (binding decisions, extra stop rules, where the plan differs from chain.md).
**Read:** SB 3, 4 and 5; SB section 2 (Thorn Wood, Karn Tor, the Delve); SB section 3 ("In another order"); SB section 15 (table of places); `docs/trial-details.md` ("The closed ground"), `src/story/story3/CLAUDE.md`, H7's report.
**Files:** `src/story/story3/`: `oak.ts`, `later.ts`, `story3.ts`, `book.ts`, texts; `src/bot/`.

**Decisions.**

- _The Old Oak_ at [20, 66, −50] (ground height 66), rotation 90: a paved yard as closed ground, three Snarlstumps of tier 1 bound to it, one hollow oak seen from the Brow above the wood, a lamp before it, a door of roots that opens when the camp is beaten (for good), inside a chest: 8 torches, 4 coal, 3 cooked meat, 1 salve moss. Merrin's stone on the path. Not in the book.
- _The Works_ are used unchanged, with chapter 3 and its task "Cross the cleft" (40). The full story has no larder change: the shed's chest stays.
- _Map:_ layers by progress as SB section 10 says; coal comes with the yard door, and no ore shows inside the yard.
- _The later places_ (SB section 15): the wheel tower at the Delve with stones filling the shaft's mouth, and its slate; the Tor road's lamp posts and the court's wall with stones filling the court, and its slate; the broken road's cleft, the stumps of its bridge and its stone. All inside H7's reserved boxes, but for the road's posts (own cells only). Their texts are the first half's.

**Steps.** 1 the oak. 2 chapter 3, map, newest words of SB 3 to 5. 3 the three later places. 4 bot shore to bunkhouse, in every order of SB section 3. 5 the pair in a room. 6 pictures day and night, browser.

**Criteria.**

- AC8.1 The trial's world is byte for byte as before.
- AC8.2 (unit) From the Brow's top a free line to the oak's lamp or crown.
- AC8.3 (numbers, `scripts/duelRun.ts`) The oak with a stone sword, 22 health, careful: 5 to 25 % deaths (review 3: 14 %); with a pickaxe at least 80 %.
- AC8.4 (unit) The root door stays shut while one stump lives; the camp stands again when all players have left; beaten once, it is gone for good.
- AC8.5 (bot) Alone, 10 seeds: from the shore to the bunkhouse; tasks give exactly 135 points, all together at least 180, level 3 or more. Also: yard before Brow, chest last, oak left out.
- AC8.6 (bot) A pair in a room, 3 seeds: same end; both get the tasks' points.
- AC8.7 (unit) Newest words of SB 3 to 5 for 10 states, with the order: three reminders (bowl, hill, chest), then the latest play section first.
- AC8.8 (browser, `e2e/story3Oak.spec.ts`) From a lab scenario: the last stump falls, the roots open, the chest is there.
- AC8.9 Pictures of the oak, the three later places and the way, with a verdict each.
- **In every package:** `npm run check` and `npm run build` pass without warnings; Story 1, Story 2 and Adventure behave as before (their tests untouched); every text a player sees exists in English and German;
  new numbers are constants in `src/game/config.ts`; no third-party asset or name; the report has "Handover", decisions, feel values and "For the Pi side".

**Hands on:** a playable story up to the bunkhouse; bot steps; scenario `story-3-oak`. H9 is not created by this session: after the merge the planned restart follows (section 5, "Where this plan differs from chain.md", point 4).

### H9: Places 3: the small door, the Old Cut, the Thorn Heart, the house

**Result:** chapter 4: out by the small door, down the pit, a lamp, a roof; the inner door opens.

**Report:** `docs/story-3-h9-report.md`. **Out of scope:** the far yard, levers, a new kind of enemy; the second half of the story, Adventure and Story 2.

**Model:** Opus. The pit has to be a good climb from every side. **Size:** 7 steps.

**Read first:** sections 1 to 5 of this plan (binding decisions, extra stop rules, where the plan differs from chain.md).
**Read:** SB section 2 (Old Cut, Thorn Wood), SB 6 whole, SB section 5 (Thorn Heart), `src/story/story3/CLAUDE.md`, `docs/trial-1e-report.md`, H8's report.
**Files:** `src/story/story3/`: `lampWalk.ts` (an option), `oldCut.ts`, `thornHeart.ts`, `works.ts`, texts, book.

**Decisions.**

- _The Works' template_ gets an option for the full story; without it the trial's cells are unchanged. With it: in the bunkhouse's back wall (ahead 60, right 19 to 20) the **small door**, a lamp cup beside it, Merrin's stone over the cup; a torch in the cup opens it for good. Outside the ground is one step lower: a
  threshold. The plank door in the bunkhouse's side (right 8, ahead 53 to 54) is the **inner door**, now with its stone; it opens when home stage 2 is done, for good.
- _What the inner door asks:_ roof, furnace, chest, a burning keepers' lamp on the home ground. The slate at Lowfire lists what is missing while the task is open.
- _Behind it_ stands until H10 only the far yard as the trial has it; a neutral line says nothing about that. The story is unlisted, so this is allowed.
- _The Old Cut:_ centre [249, 52, 94]; 20 wide, 14 deep, 26 × 26 with the rim; ledges so that no fall from ledge to ledge is over 4 where a player would step, coal seams (at least 20 coal), a crane 12 high, seen from the small door. A fallen wall at the bottom; behind it the lamp store: one burning lamp on the
  ground, a chest with two more and 2 cooked meat, Merrin's stone. Nothing is protected but the chest and the two stones. A player with only a pickaxe gets in and out.
- _The lamp's glow_ is seen between the stones from the pit's floor by night and from its edge by day at one place at least.
- _The Thorn Heart_ [-159, 61, 130]: six giant trees round a clearing, a chest (2 salve moss, 4 heartwood), three tier 2 stumps on **open** ground with the ordinary leash. No sign, no task.
- _Keepsakes:_ all three lamps, their chest in the store.

**Steps.** 1 small door and inner door. 2 the pit. 3 lamp store, lamps, keepsakes. 4 stage 2 with slate, notices, newest words. 5 the Thorn Heart. 6 bot: chapter 4 alone and as a pair, also "house first". 7 pictures, browser.

**Criteria.**

- AC9.1 The trial's Works are byte for byte as before.
- AC9.2 (unit) From the small door's threshold a free line to the crane's top; distance at most 80.
- AC9.3 (unit) From the pit's floor a way out exists for a player with 10 blocks of any kind, and one with only a pickaxe; the lamp store can be reached from the floor and from above; no cell of the pit traps a player who has a pickaxe.
- AC9.4 (unit) Stage 2 in every order of its four parts; before the bunkhouse was seen the other text comes; roof taken off again: the door stays open, sleep gives half.
- AC9.5 (unit) No lamp can be lost: three exist after 1 000 random actions of two players, one of whom leaves.
- AC9.6 (numbers, `scripts/duelRun.ts`) Thorn Heart, stone sword, 26 health: careful dies in 2 to 15 %, careless in at least 80 %.
- AC9.7 (bot) Alone 10 seeds, pair 3 seeds, from the bunkhouse to the open inner door.
- AC9.8 (browser, `e2e/story3Home.spec.ts`) A torch opens the small door; the lamp is taken by hand; the last roof cell opens the inner door (from a lab scenario short before).
- AC9.9 Pictures: crane from the small door, pit by day and night, Thorn Heart, with verdicts.
- **In every package:** `npm run check` and `npm run build` pass without warnings; Story 1, Story 2 and Adventure behave as before (their tests untouched); every text a player sees exists in English and German;
  new numbers are constants in `src/game/config.ts`; no third-party asset or name; the report has "Handover", decisions, feel values and "For the Pi side".

**Hands on:** lab scenarios `story-3-pit`, `story-3-house`; the inner door's flag.

### H10: Places 4: the Lever House and the Eight Stones

**Result:** chapters 5 and 6: the vault, the eye, the ring, the key.

**Report:** `docs/story-3-h10-report.md`. **Out of scope:** the night, chapter 7, iron; the second half of the story, Adventure and Story 2.

**Model:** Opus. A riddle that rests on one line of sight. **Size:** 6 steps.

**Read first:** sections 1 to 5 of this plan (binding decisions, extra stop rules, where the plan differs from chain.md).
**Read:** SB 7 and 8; SB section 4 (puzzles 2 and 3); H5's and H9's reports; `src/story/story3/CLAUDE.md`, `src/story/templates/CLAUDE.md`.
**Files:** `src/story/story3/`: `farYard.ts`, `leverHouse.ts`, `eightStones.ts`, `lampWalk.ts` (the option), `works.ts`, `book.ts`, texts.

**Decisions.** Cells `[ahead, y, right]` = world (123 + ahead, y, 59 + right).

- _The far yard_ grows backwards by 15, only right −23 to 7: from ahead 51 to a new back wall at ahead 75 (x 198); about 24 deep, 30 wide. The bunkhouse's own back wall at ahead 60 stays an outer wall. It is a second template that meets the Works'; this package extends H9's option of the Works' template so that the old back wall (ahead 60) is left out there. Foundation stone fills the
  caves below. Walls 10 high; closed as the Works are, margin 12.
- _In it:_ five small works (planks, bricks, stone bricks, glass, iron blocks) with fire mouths at eye height; kiln and forge glow to the front, the glass oven only at its back, rubble and Merrin's stone at its front; the Lever House with five levers on the five materials, slate, vault. The asking lever at the yard's
  far end, so that one try costs at least 40 steps there and back (SB: about 60; what the space gives is recorded).
- _Asking:_ right = up at bricks, glass, iron and down at planks, stone bricks. Wrong: "The vault does not answer." Right: the vault opens for good and so does the back door to the path.
- _The eye:_ a hole one block wide through three blocks at the vault's back wall, z = 59, the cell at y 53, above feet at 52. The floor blocks of path and ring lie at y 52 or lower: the natural ground at the ring reaches 53 and would fill the view. The path's template keeps the line free for its whole length and closes the ground round it 2 wide; it may consist of two templates (64 is the longest).
- _The ring_ at [243, 53, 59]: eight stones 3 high, unevenly set; seen from the hole exactly seven, with a gap between each two; the eighth behind the middle one. Closed until the vault's stone was read; then only the eighth and the slab under it can be broken. Under it a stair, the cellar, chest with key and 4 emberglass, two stones by Merrin (first-half texts).
  The eighth stone and the cellar never show on the map.
- _Key found_ = any player carried it once: the flag `key.found`, for good. Then the mark for the Eight Stones and level 5. Iron stays "later in the story". Chapter 7 waits for H11.
- _Keepsake:_ the key; its chest is the one in the cellar.

**Steps.** 1 far yard and its walls. 2 the works, levers, asking, vault. 3 path, hole, ring. 4 cellar, key, texts of SB 7 and 8, chapters 5 and 6. 5 bot from the inner door to the key, alone and as a pair. 6 pictures, browser.

**Criteria.**

- AC10.1 (unit) All 32 settings: exactly one opens the vault. From the front of each work the glow is seen or not as SB says (kiln and forge yes, sawpit and mason no); the oven's only from behind.
- AC10.2 (unit) Rays from the eye at the hole: seven stones are hit, the eighth by none; between two neighbours at least one ray passes. From three points beside the path eight can be counted.
- AC10.3 (unit) Before the vault's stone is read no cell of ring or cellar can be changed; after it only the eighth and its slab.
- AC10.4 (unit) No way into yard, vault or cellar round the doors (the way search of the trial's `worksBuilt` test, extended). The trial's world is byte for byte as before.
- AC10.5 (unit) A guest who carries the key leaves: it lies in the cellar's chest, `key.found` stays, and it can be fetched again.
- AC10.6 (bot) Alone 10 seeds, pair 3 seeds, from the inner door to the key; level 5 at 285 points or more.
- AC10.7 (browser, `e2e/story3Levers.spec.ts`) Levers, vault, the look through the hole (reference screenshot, seven stones), the key.
- AC10.8 Pictures of yard, each work, hole by day and night, ring, cellar, with a verdict each.
- **In every package:** `npm run check` and `npm run build` pass without warnings; Story 1, Story 2 and Adventure behave as before (their tests untouched); every text a player sees exists in English and German;
  new numbers are constants in `src/game/config.ts`; no third-party asset or name; the report has "Handover", decisions, feel values and "For the Pi side".

**Hands on:** scenarios `story-3-levers`, `story-3-stones`, `story-3-key` (home finished, key just found, afternoon).

### H11: The night at home and the ending

**Result:** the first half can be played from the first to the last minute.

**Report:** `docs/story-3-h11-report.md`. **Out of scope:** iron, the Delve, home stages 4 and 5; the second half of the story, Adventure and Story 2.

**Model:** Opus. Many rules meet here on real ground for the first time. **Size:** 6 steps.

**Read first:** sections 1 to 5 of this plan (binding decisions, extra stop rules, where the plan differs from chain.md).
**Read as well, binding:** the issue "Chain status" (label `chain`), section "Answers", the point for H11 (owner, 2026-12-24): measure the first dusk at home on the real ground
like midnight, soften it by constants or an earlier notice if it is harsh, and report before and after.
**Read:** SB 9; SB section 15; SB section 16 (4, 4b); the reports of H3, H4 and H10.
**Files:** `src/story/story3/`: `night.ts`, `story3.ts`, `book.ts`, texts; `scripts/homeRun.ts`; `src/bot/`.

**Decisions.**

- _When it begins:_ `home.haunted` is set at the first dusk (time 0.46 to 0.5) after `key.found`. A key found during a night: at the dusk of the next day. Notice and newest word at that moment.
- _The night:_ SB 9 on the real ground with the tools of H3 and H4: a dark box of 61 × 61 × 16 round the bowl, active by night on `home.haunted`, notices, newest words, midnight, stage 3 (`slept` at home till morning, after midnight, with the key found). Merrin's emberglass counts as light as any torch.
- _The end:_ after stage 3 the newest word of the morning and the book's own ending (SB section 15). The world stays open, nights stay haunted, midnight never returns.
- _Stage 3_ (H4's rule): a rest at a home fire till morning with `home.haunted`, after midnight, or without it if `MIDNIGHT_ON` is false.

**Steps.** 1 the haunted box, texts, chapter 7. 2 the ring's numbers and `homeRun.ts` on the real ground with a built house. 3 midnight and stage 3. 4 the ending, and the test that the second half can be added. 5 the bot plays the whole first half. 6 the German walk, pictures, browser.

**Criteria.**

- AC11.1 (unit) On the real ground with the built house: with the bowl alone a rest is refused; with eight torches in a ring eight steps from the bowl and one beside it, it is allowed (measured for the plan without a house: nearest place 8 and 17 walked steps; the limit is 12).
- AC11.2 (numbers, `homeRun.ts`, 100 runs a row, 28 health) Ring of eight and closed wall: no bite for the careful and the slow. Every row: deaths at most 2 % careful, 5 % unprepared and slow; median loss at most 9; median time from waking to the next rest at most 120 s. If missed: grace up to 20 s, then 2 awake, then 1, then the switch.
- AC11.3 (unit) Key found by day, at dusk and by night: `home.haunted` comes at the dusk decided, once.
- AC11.4 (unit) A finished world, loaded with a copy of the story that has a chapter 8 with one task more: it loads, keeps everything, the new chapter opens.
- AC11.5 (bot) The whole first half: 5 seeds alone, 2 as a pair, no give-up; tasks give exactly 250 points, all together at least 295, level 5. One seed also with `MIDNIGHT_ON` false.
- AC11.6 (brake) A block set at home by night stays within H3's budget: 8 000 cells a tick, whole within 15 ticks.
- AC11.7 (browser, `e2e/story3End.spec.ts`) From a scenario: refused, a torch, sleep, midnight, a log, sleep, morning, the ending's text. All German texts of the story fit (`e2e/germanWalk.ts`).
- **In every package:** `npm run check` and `npm run build` pass without warnings; Story 1, Story 2 and Adventure behave as before (their tests untouched); every text a player sees exists in English and German;
  new numbers are constants in `src/game/config.ts`; no third-party asset or name; the report has "Handover", decisions, feel values and "For the Pi side".

**Hands on:** a complete story; scenario `story-3-night`.

### H12: Test players and balance by numbers

**Result:** tables of what kinds of players live through in the first half, and constants set by them.

**Report:** `docs/story-3-h12-report.md`. **Out of scope:** places, riddles, order, the trial's fights; the second half of the story, Adventure and Story 2.

**Model:** Opus. A large simulation whose errors look like results. **Size:** 7 steps; the last may be cut.

**Read first:** sections 1 to 5 of this plan (binding decisions, extra stop rules, where the plan differs from chain.md).
**Read as well, binding:** the issue "Chain status" (label `chain`), section "Answers", the point for H12 (owner, 2026-12-24): measure with the pair what a short dark stretch costs
a guest against a player alone, and say whether it matters.
**Read:** SB section 15 ("How it will be tested"), section 16, section 5; `docs/trial-1g-report.md`, `docs/trial-details.md` ("The five test players"), `src/bot/CLAUDE.md`, `docs/story-3/review-3.md` ("Measured").
**Files:** `src/bot/` (from `trialPlayer.ts` a player for the full story), `scripts/storyRun.ts` (new), reports' tables.

**Decisions.**

- _Players,_ 40 seeded runs each: careful, hasty, unprepared, by night; a pair (careful with hasty, 20 runs); last the **skimmer**: knows notices, task names and each task's first sentence, reads no sign, opens a hint after ten minutes of player time without progress.
- _Measured:_ reached the end; player minutes per play section; deaths and their causes; health at the start of each guided part; when each home stage is reached and in which order; share of open and guided time; hunts after a death; torches, food and heartwood left; midnight as it really comes.
- _Runs_ are split over processes (`--jobs 4`) and into legs with fixed handover states, so that a table is ready within 10 minutes; the whole way in one piece runs for 5 seeds a player.
- _What may be changed:_ constants of Story 3, contents of chests, numbers of torches or coal, words of hints and notices. Not: places, riddles, order, the trial's fights.
- _An assumption is named as one:_ reading 15 characters a second and 2 s a sign, 20 to 60 s for a riddle, as in Trial 1g.

**Steps.** 1 legs and handover states. 2 the four players. 3 the pair. 4 tables and `scripts/storyRun.ts`. 5 the balance, each change with before and after. 6 slow tests with few runs for the nightly. 7 the skimmer (**cut 3**).

**Criteria.**

- AC12.1 Each of the four and the pair reaches the end in at least 36 of 40 (pair 18 of 20).
- AC12.2 Median player time 110 to 220 minutes; the open share at least 45 %.
- AC12.3 Median deaths at most 8; no single cause over half of them; at most one death in three is followed by a hunt once home stage 1 stands.
- AC12.4 The yard with a pickaxe and carried meat: won in at most half the runs of unprepared or skimmer. Else fewer pieces of meat before the yard, not a stronger yard.
- AC12.5 Midnight in the real runs: deaths at most 5 %, median loss at most 9 of 28.
- AC12.6 The skimmer reaches the end in at least 32 of 40; each place where it stops is named with the fact that stood on one sign alone, and that fact gets a second source.
- AC12.7 The trial (`trialRun.ts`, 40 runs): careful, hasty, unprepared and night all reach the end; the pickaxe wins no first try of the unprepared; the dark by day costs a median of 3.
- A criterion missed after the allowed changes is written at the top of the report as input for H13; AC12.1 missed for a reason that constants and texts cannot cure stops the chain.
- **In every package:** `npm run check` and `npm run build` pass without warnings; Story 1, Story 2 and Adventure behave as before (their tests untouched); every text a player sees exists in English and German;
  new numbers are constants in `src/game/config.ts`; no third-party asset or name; the report has "Handover", decisions, feel values and "For the Pi side".

**Hands on:** tables, the list of weak spots for the relay to look at.

### H13: Looking at it, the relay of fresh agents, the opening

**Result:** the first half was seen and played by agents who knew nothing, was mended, and is open for the owner.

**Report:** `docs/story-3-h13-report.md`. **Out of scope:** new mechanics, the second half of the story, Adventure and Story 2.

**Model:** Opus. Judgement by eye and by diaries. **Size:** 6 steps. The session has built nothing of H1 to H12 and reads the storybook only after the relay's first round.

**Read first only** (this wins over chain.md, section 3, step 1, and over the general reading rule: no report of an earlier package, no other part of this plan and no storybook before the first round of the relay): this section, `docs/trial-details.md` ("Pictures and the player's eyes"), `docs/trial-1h-report.md`, `e2e/CLAUDE.md`. After the first round: sections 1 to 5 of this plan, SB sections 3, 15, 16, H12's report, of the others the "Handover".
**Files:** `scripts/playerEyes.mjs`, `scripts/trialViews.mjs`; for repairs `src/story/story3/`.

**Decisions.**

- _The tool:_ `playerEyes.mjs` learns to keep and hand on a saved world (a folder with the browser's storage), to use the book and its hints, the map, a chest, and to sleep. Its log is never shown to a player.
- _The relay:_ five fresh agents one after the other, each in an empty folder with only the tool, the saved world and the diary of the one before; nothing about repository or story. Legs: SB 1 and 2; 3 and 4; 5 and 6 as far as the pit; 6 the house, and 7; 8 and 9. The fourth is told to skim. Limit 200 steps a leg. If a
  leg's end is not reached, the next starts from the prepared scenario of that place, and that is a finding.
- _Diary:_ what I want, what I believe is true, what I do not understand, what I would do next; at the end a mark from 1 to 5 for wanting to go on.
- _For two:_ one further run of two agents in a room, SB 6 to 9 from scenarios, limit 120 steps each: does either lack anything the other sees?
- _Findings_ are sorted: stuck (ten minutes or 40 steps without a next step), misunderstood, dull, ugly, broken. All are to be repaired (owner). **Small** (texts, hints, notices, light, single blocks, constants) here; **large** (a riddle, a place moved, a rule changed) here if it fits the session, else in H14.
- _After repairs_ the leg concerned is played again by a new agent, at most twice.
- _The opening:_ if no large finding is left, this package lists the story (`listed: true`), takes the trial off the list, and writes the owner's page; after its merge it is the chain's last package: nightly on `main`, state `finished`, H14's row `not needed`. If one is left, the exact list goes into the report, the story stays unlisted, and it hands over to H14, which does all that.

**Steps.** 1 the tool. 2 pictures of all places, day and night, looked at with fresh eyes, a verdict each. 3 the relay, first round. 4 the pair. 5 repairs and second round. 6 opening, or the exact list for H14; `docs/story-3-half-1-for-the-owner.md`, at most one page: how to start alone and for two, what was changed against the storybook, what to watch.

**Criteria.**

- AC13.1 Five diaries, the pair's notes and the log's numbers (steps, deaths, hints per leg) are in the report.
- AC13.2 Every finding has a line: repaired (with commit), handed to H14, or not true (with the reason).
- AC13.3 After the repairs each leg was finished by an agent. The mark for wanting to go on is 3 or more in each leg, or the leg is a large finding.
- AC13.4 The storybook says what is built, wherever a repair departed from it.
- AC13.5 After any change of rules, places or constants: `scripts/storyRun.ts` for the part concerned: each kind of player reaches the end in at least 36 of 40, median deaths of the whole at most 8.
- AC13.6 If opened: the menu lists "The Second Hand" and not the trial; saved trial worlds still open; (browser) started from the menu, the first slate can be read; `src/story/german.test.ts` and the German walk cover it.
- AC13.7 If opened: `CLAUDE.md`, "Status", says that the first half is built and what comes next; else that H14 follows.
- **In every package:** `npm run check` and `npm run build` pass without warnings; Story 1, Story 2 and Adventure behave as before (their tests untouched); every text a player sees exists in English and German;
  new numbers are constants in `src/game/config.ts`; no third-party asset or name; the report has "Handover", decisions, feel values and "For the Pi side".

**Hands on:** either the open story and the end of the chain, or H14's list.

### H14: Large repairs and the opening (only if H13 handed on a list)

**Conditional:** runs only if H13 handed over a list; else its row is `not needed`. If it runs, it is the chain's last package.

**Result:** the listed large findings are repaired, played again, and the story is open.

**Report:** `docs/story-3-h14-report.md`. **Out of scope:** whatever is not on H13's list, new mechanics; the second half of the story, Adventure and Story 2.

**Model:** Opus. Changes to riddles or places touch everything built on them. **Size:** at most 6 steps, one per finding, the most harmful first.

**Read first:** sections 1 to 5 of this plan (binding decisions, extra stop rules, where the plan differs from chain.md).
**Read:** H13's report with its list, the storybook's parts concerned, the report of the package that built the place.

**Decisions.** Only the findings on the list. No new mechanic beyond the storybook. The storybook is changed first, in words, then the build. Worlds need not go on across this package (the story is unlisted until its end). There is no H15: what does not fit goes to the owner's page as a known edge, unless it stops a player (then the chain stops).

**Criteria.** AC14.1 Each finding repaired or on the owner's page with its reason. AC14.2 Each leg concerned finished by a new agent. AC14.3 `scripts/storyRun.ts` for the part concerned: at least 36 of 40 reach the end. AC14.4 The storybook says what is built; the menu lists "The Second Hand" and not the trial; saved trial worlds still open; the owner's page exists; `CLAUDE.md`, "Status", is up to date.

- **In every package:** `npm run check` and `npm run build` pass without warnings; Story 1, Story 2 and Adventure behave as before (their tests untouched); every text a player sees exists in English and German;
  new numbers are constants in `src/game/config.ts`; no third-party asset or name; the report has "Handover", decisions, feel values and "For the Pi side".

## 7. Risks

| Risk                                                           | Answer                                                                            |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| The side world of H2 costs the host frames                     | one chunk a tick, only near a guest and a dark area; brake AC2.4                  |
| A guest is bitten in the light because its pose arrives late   | AC2.3 with delays; stop rule 1                                                    |
| The house, once built, changes the ring's numbers of section 2 | asked again on the real ground in AC11.1                                          |
| The refusal of sleep feels arbitrary                           | it asks for places, not creatures; the text names light and wall; eyes show where |
| Far yard too small for 60 steps to the asking lever            | trying all settings stays slower than looking: at least 40 steps, recorded        |
| Reserved ground annoys a player who wants to live at the Tor   | accepted by the owner; slope and land round it stay open                          |
| Bots prove "can be finished", not "is good"                    | the relay (H13), and then the owner                                               |
| `main` moves during the chain                                  | each package starts from `main`; a conflict in `CLAUDE.md` keeps both sides       |

## 8. For the second half (noted, not built)

The reserved boxes of H7 are what it has to fit into (the gallery runs from the shaft to −z); a wish beyond them needs the owner. It removes the stones, adds chapters 8 to 11 and replaces the first half's own texts
(three slates, Merrin's cellar stone, the ending) by the full ones. Open for its plan: R14 and R15 of review 3, heartwood for two swords now that each striker gets their own.
