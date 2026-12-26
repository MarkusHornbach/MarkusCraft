# Story 3, second half – plan: "The Second Hand", from the Delve to the end

Planned 2026-12-26 with the owner (interactive planning session in a project thread). Two parts:

- **Part A, technology:** six packages, **A1 to A6**, built now as one chain, before the owner's feedback on the first half. Binding (hard rules 3 and 6).
- **Part B, content:** **a draft, not to be built.** A short second planning session finalizes it after the owner's feedback; it then gets a chain of its own.

The design is `docs/story-3/storybook.md` ("SB 13" = play section 13, "SB section 10" = a chapter of the file). Spoilers for Story 3 are allowed everywhere.

## 1. Goal

**Part A:** everything the second half needs from the engine exists, works alone and for two in a room, and is proven in neutral test stories and lab
scenarios. The first half stays exactly as the owner plays it.

**Part B:** the owner's world of the first half goes on with chapters 8 to 11 and ends in one of two valleys.

## 2. What was found out for this plan

### In the code (`main` at `bd11644`)

| Needed                                      | There already                                                                                   | Missing                                                                                                                       |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Light as a condition                        | stored light; `safeLight` (block light, by day sky light); in a room the side world (H2)        | no condition reads light. In a room the light is known only where the host stands or inside a dark area                       |
| A door that shuts again                     | appearing blocks follow a condition both ways and wait while a player stands in the cell        | "a player is here" for the whole room: `inArea` holds per player, so `not inArea` is already true when **one** player is away |
| The fire road                               | using a fire binds the waking place; the move to a fire after a death                           | list, action, known bowls, screen. **Nothing records which bowls were used**, and a record per player needs a new save format |
| "n pieces of food in one chest"             | `blockIn` finds a placed chest, not what is in it                                               | the condition                                                                                                                 |
| The key's door                              | the Tor key (item 277), a keepsake: today **no** action may use it up; a grille by `campBeaten` | the lock                                                                                                                      |
| The one flame                               | the cup as an open cell                                                                         | putting out. Appearing blocks cannot do it: at each load they would set the cup back to the template and take the torch away  |
| A door that says why it is shut (SB 13)     | nothing: only signs, chests, fires and levers answer a use                                      | the answer; the same tool as the lock                                                                                         |
| A finished world goes on                    | the open chapter is found from the finished tasks; ids are only added                           | no test. Who was saved **on the stones** over the Delve's shaft would fall into it when the stones are gone                   |
| Lever, second page, map, dark by flag/night | all built in the first half                                                                     | –                                                                                                                             |

**Room under the limits** (story-3 today / limit): areas 27/64, signs 34/64, triggers 30/256, chests 7/16, placements 22/64, camps 5/16, appearing blocks 18/64 (at most 256 cells
each), dark areas 4/16, flags 62/512. None has to be raised.

### Measured

Seed 1346, existing simulators, stories' own rules, software container.

**One dark run at a sprint,** health lost on average (200 runs a cell for 4, 7 and 9 steps in the test hall; 150 for 5 and 6 with moved torches):

| Dark steps | no weapon | stone sword | iron sword |
| ---------: | --------: | ----------: | ---------: |
|          4 |       3.0 |         3.0 |        1.5 |
|          5 |       3.0 |         3.0 |        3.0 |
|          6 |       5.6 |         5.6 |        4.3 |
|          7 |       6.0 |         6.0 |        4.6 |
|          9 |       9.0 |         7.7 |        6.4 |

**The whole Hall with the Dusk Door,** iron sword, 32 health: a chain of such runs drawn at random, the player eats cooked meat on the islands. **An estimate, not a played hall:** no
fire on the way, no wrong turn, no real rooms. A6 replaces it.

| Rows, both halves                             | Dies, no food | Dies, 6 food | Eats | From 16 health, 3 food: dies |
| --------------------------------------------- | ------------: | -----------: | ---: | ---------------------------: |
| aisle as in the storybook (4 runs of 4 each)  |           0 % |          0 % |  1.7 |                          0 % |
| middle as in the storybook (2 runs of 9 each) |          40 % |          0 % |  4.2 |                         26 % |
| **aisle with two cups** (3 runs of 6 each)    |          37 % |          0 % |  4.0 |                         14 % |
| middle with nearer cups (2 runs of 7 each)    |           0 % |          0 % |  2.8 |                          0 % |

**Three or four strong stumps** (tier 2), 80 duels a row, on the Thorn Heart's ground, because the Gate Court is not built; its inner walls are not in it:

| Weapon, health  | Stumps | Careful, no food: dies / loses | Careful, 2 food: dies / loses | Careless: dies |
| --------------- | -----: | -----------------------------: | ----------------------------: | -------------: |
| stone sword, 28 |      3 |                      10 % / 16 |                      9 % / 10 |          100 % |
| stone sword, 28 |      4 |                      59 % / 28 |                     50 % / 26 |          100 % |
| iron sword, 30  |      3 |                       0 % / 10 |                       4 % / 8 |            0 % |
| iron sword, 30  |      4 |                      11 % / 18 |                     15 % / 10 |          100 % |

## 3. Decisions (binding for every package of part A)

1. **`story-3` does not change.** Same places, texts, rules, numbers, ending and `version`. A1 pins it by a test (AC1.1); a package that turns this test red has a mistake, it never updates the pin.
2. **No save format change** (`SAVE_FORMAT_VERSION` stays 10). What must be remembered is a flag, a block or a chest. So **what the fire road knows belongs to the world, not to a player:** in a room a bowl one has used is open to both, like
   every opened door (SB section 9).
3. **Only new, optional fields** of `Story` and `StoryRules`. Absent means today's behaviour by the old code path: Story 1, Story 2, the trial, `story-3` and Adventure use none of them in part A.
4. **Alone and for two** from the first day. The host decides; a guest's screen shows. Three and four must not break anything; nothing is balanced for them.
5. **World conditions and player conditions stay apart.** The new conditions `lightAt`, `anyIn` and `foodIn` are world conditions. An unknown light (chunk not loaded or not lit) makes **neither** `atMost` **nor** `atLeast` true.
6. **Neutral test stories** (`kit-…`) with neutral texts, English and German by `docs/story-kit.md`. No place, no sentence and no name of the second half is built in part A.
7. **Block ids** are only appended. A block without an item (like the levers) appears in no palette.
8. **Feel values** are constants in `src/game/config.ts` under "Story 3", chosen on the careful side and listed in the report. No device tests.
9. **What is open** takes the simplest form that keeps the storybook's text true; record it. No question to the owner.

**Docs room.** Rules go to `docs/story-3-details.md`, one heading per package, tools for authors to `docs/story-kit.md`. `src/story/CLAUDE.md`, `src/actions/CLAUDE.md`, `src/net/CLAUDE.md`,
`src/ui/CLAUDE.md` and `src/story/story3/CLAUDE.md` are near or over their working target (6 500 bytes): at most a pointer line each, and for it something moves out. A1 adds **one** row "Story 3, second half" to "Status of the latest parts" in
`docs/architecture.md`; later packages only change its cells. Reports: `docs/story-3-a1-report.md` to `-a6-report.md`, each with **"Handover"**: names of fields, conditions, actions, flags, constants, scenarios and commands.

## 4. Changes to the original scope

| Change                                                                                                   | Reason                                                                                                          | Agreed                           |
| -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Part A also proves that a finished world goes on (A5)                                                    | the owner's own world depends on it, it needs no feedback, no test covers it                                    | owner, 2026-12-26                |
| Part A also builds a plain test hall that measures the Hall's rows (A6)                                  | R14 is the largest open design point; the simulator knows only straight single runs                             | owner, 2026-12-26                |
| "A shut door says why" joins the key's door (A1)                                                         | SB 13 needs it ("There is still light on this door."), it was in no list, and it is the same tool               | planning finding, with this plan |
| The fire road is two packages: rules and rooms (A3), screen (A4)                                         | an action for rooms and a screen for mouse, touch and controller are too much for one session                   | planning finding, with this plan |
| "Food in one chest" goes with the fire road (A3)                                                         | it is small, and home stage 4 opens the road: together they are one result                                      | planning finding, with this plan |
| Known bowls belong to the world, not to each player                                                      | per player would need a new save format, which the scope forbids                                                | planning finding, with this plan |
| **Part B is built beside `story-3`** as an unlisted story `story-3-full`; its last package swaps the two | each merge reaches the game at once: otherwise half-built places would appear in the world the owner is playing | planning finding, with this plan |

**Nothing moved from A to B.** All five items of the brief are independent of how the first half feels.

**Out of scope:** building any part of B, the easier difficulty, balance for three or four players, changes to the first half, new mechanics beyond the storybook, changes to Story 1, Story 2 or Adventure.

## 5. The chain of part A

It runs in the project by `.claude/skills/implement-plan/project-chain.md` (coordinator and package threads). Where this plan says something else, the plan wins.

### Packages

| No  | Package | Section                                                 | Result                                                                              | Model | Kind  |
| --- | ------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------- | ----- | ----- |
| 1   | A1      | "### A1: The first half is pinned; the key's door"      | a key opens its door once and is used up; a shut door says why; `story-3` is pinned | opus  | build |
| 2   | A2      | "### A2: The Dusk Door and the one flame"               | a door opens in the dark only and shuts again until somebody has passed             | opus  | build |
| 3   | A3      | "### A3: Stores at home and the rules of the fire road" | six pieces of food in one chest open the road; the bot travels, alone and in a room | opus  | build |
| 4   | A4      | "### A4: The fire road on the screen"                   | a player travels with mouse, touch and controller, in both languages                | opus  | build |
| 5   | A5      | "### A5: A finished world goes on"                      | a world of the first half opens with more chapters, and nothing in it is lost       | opus  | build |
| 6   | A6      | "### A6: A plain hall that measures the rows"           | tables that say what each pair of rows costs which player                           | opus  | build |

**Models:** `opus` for all: A1 to A3 touch host and guest state, A4 three ways of input, A5 old worlds, and in A6 errors look like results.

**Order:** strictly one after the other, each from `main` with all earlier ones merged. A4 needs A3, A5 needs A1, A6 needs A2. **A1 takes over the planning session's branch** and brings this plan along.

**What a package reads:** its own section, sections 1 to 5 of this plan, the last report whole, of the earlier ones "Handover", and its "Read" line.

**The last package** is A6: it does "The last package" of `chain.md`, section 6 (nightly on `main`, state `finished`). Part B is **not** part of this chain: no row for it, and nobody starts it.

### Extra stop rules

Besides those of `chain.md`, section 8, the chain stops when

1. a package cannot reach its result without changing `story-3`'s pin, the save format or an existing story's behaviour;
2. A2: in a room the door opens although a guest's torch lights it, or a player is caught in the closing door, and one session does not cure it;
3. A3: a traveller can end inside a block, in the void or in a closed place whose bowl nobody has used, and one session does not cure it;
4. A5: something of a finished world is lost and saving it needs a new save format.

### The owner's start message

```text
Start the chain of docs/story-3-half-2-plan.md (on branch claude/project-thread-20923k, it is not on main yet).
Packages in this order, with their models: A1 opus, A2 opus, A3 opus, A4 opus, A5 opus, A6 opus.
One after the other, never in parallel. Part B of the plan is a draft: do not build or start any of it. After A6 the chain is finished.
You may nudge a stopped package thread, then stop and archive it and replace it once; the second time ask me.
Package threads may push to the branch their row in "Chain status" names (A1: claude/project-thread-20923k), dispatch workflows,
and squash-merge their own pull request when the conditions of chain.md, section 4 are met. For a fix or a revert that chain.md
asks for, they may also push a branch claude/story-3-half-2-fix-<topic> and squash-merge its pull request under the same conditions.
```

## 6. The packages of part A

**In every package** (criterion **ACx.0**): `npm run check` and `npm run build` pass without warnings; the pin of A1 is green and untouched; `SAVE_FORMAT_VERSION` is 10; the tests of Story 1, Story 2, the trial and Adventure pass unchanged; every text a
player sees is in English and German; new numbers are constants; no third-party asset or name; new specs have a line in `tests/areas.json`; `checkStory` refuses wrong data of each new field (a test per rule); the report has "Handover",
decisions, feel values and "For the Pi side".

### A1: The first half is pinned; the key's door

**Result:** in a test story the grille lifts when the camp is beaten, the key opens the gate and is gone, and a shut door tells why it is shut. `story-3` cannot change unnoticed.

**Report:** `docs/story-3-a1-report.md`. **Out of scope:** the Tor Gate itself, its texts, light. **Size:** 6 steps.

**Read:** `docs/story-3-details.md` (H1, H5), `src/actions/CLAUDE.md`, `src/net/CLAUDE.md`, `src/items/CLAUDE.md` (a new block).
**Files:** new `src/story/locks.ts`; `src/actions/actions.ts`, `apply.ts`, `keepsakes.ts`, `storyRunner.ts`; both sessions; `src/story/tells.ts`, `check.ts`; `src/game/Game.ts`; `src/bot/story.ts`.

**Decisions.**

- _The pin:_ one test holds a checksum of `story-3`'s data (areas, signs, triggers, chests, camps, appearing blocks, dark areas, rules, book, recipes, every text) and one of the blocks its templates write. The same for the trial. Written before any other change.
- _Locks:_ `Story.locks: [{ id, at, item?, sets?, when?, answers: [{ if?, say }] }]`. `at` is a marker; all its cells answer. New action `use { x, y, z }`, sent by the place input on such a cell.
- _With `item`:_ the acting player **carries** it, in hand or bag (in the first half players forgot to hold the log). While `when` holds one piece is used up and `sets` are set, for good and for everybody. The lock then answers no more. The door itself is an appearing block on that flag.
- _Without `item`, or when it is missing:_ nothing changes; the first answer whose `if` holds is told to the one who used it, every time.
- _Keepsakes:_ `keepsake` still refuses everything else that destroys one. A key used up never comes back into its chest, also after a guest leaves, a room closes or a reload.
- _The grille_ is an appearing block that goes with `campBeaten`; while it stands it covers the lock's cell, so the lock cannot be reached.
- _One new block:_ a stone with a keyhole, unbreakable, without an item, its texture made by code.
- Test story `kit-lock` (closed yard with one weak stump, chest with the Tor key as keepsake, grille, lock, door; a second door without a key that answers). Lab scenario `story-lock`.

**Steps.** 1 the pin. 2 block, data and check. 3 action, key, answers alone. 4 the room. 5 crosshair hint ("Unlock" / "Aufschließen" with the key, else none), scenario. 6 bot and browser.

**Criteria.**

- AC1.1 (unit) Changing one letter of a sign, one number of the rules or one block of a template of `story-3` turns the pin red (tried in the test on copies).
- AC1.2 (unit) With the key: door open, key gone, flag set; after save and load the same. Without it: nothing changes and the answer comes.
- AC1.3 (unit) No other action destroys the key: the existing keepsake table of actions, with `use` added.
- AC1.4 (unit, room) The guest carries the key and unlocks: the door is open in both worlds and for one who joins later; two uses in the same tick use up one key. After the guest leaves the chest holds no key.
- AC1.5 (unit) While one creature of the camp lives, the lock cannot be used, from any cell inside the yard.
- AC1.6 (bot) Plays `kit-lock` to its end, 5 seeds.
- AC1.7 (browser, `e2e/storyLock.spec.ts`) Reads the answer at the shut door, unlocks with the key in the bag; English and German.

### A2: The Dusk Door and the one flame

**Result:** in a test hall the last torch has to be taken out before the door opens; it shuts when light returns, until somebody has passed.

**Report:** `docs/story-3-a2-report.md`. **Out of scope:** the Quiet Hall, its measures and texts. **Size:** 6 steps.

**Read:** SB puzzle 4; `docs/story-3-details.md` (H1, H2, H5); `docs/trial-details.md` ("The Murkling"); `src/world/CLAUDE.md` ("Light").
**Files:** `src/story/conditions.ts`, `check.ts`, `appearing.ts`; new `src/story/flames.ts`; `src/actions/storyRunner.ts`; `src/net/sideWorld.ts`, `HostSession.ts`; `src/combat/darkRun.ts` only if the hall is shared.

**Decisions.**

- _`{ lightAt: '<marker>', atMost: n }`_ and _`{ lightAt: '<marker>', atLeast: n }`_: the brightest of the marker's cells (at most 16), block light, by day (as `isDay`) also sky light. A torch in the hand never counts.
- _In a room_ the light comes from the host's own world if the cells are lit there, else from the side world. The side world holds only dark areas, so `checkStory` asks that a `lightAt` marker lies inside the box of one, in stories with rooms.
- _`{ anyIn: '<area>' }`:_ at least one living player of the world is in the area; allowed under `not`.
- _The door_ is an appearing block on two flags: open now, passed. Triggers set "open now" while the door is dark **and** somebody is in the last stretch, and clear it when light comes back or nobody is there. "Passed" is set by a player behind the door, for good. No new door mechanism; the
  pattern goes into `docs/story-kit.md`.
- _It never shuts on a player:_ today's rule of appearing blocks, for every member of the room.
- _The one flame:_ `Story.oneFlame: [{ cups: ['<marker>', …], block }]`. A block accepted in one cup empties the others in the same step. The torch that goes out is used up. Nothing is saved for it: the cups themselves say what burns.
- Test story `kit-dusk`: three cups, of which one burns at a time, a glazed shaft with a slide moved by a lever, a dark area with Murklings, the door, a lit room round a bend. Lab scenarios `story-dusk`, `story-flame`.

**Steps.** 1 `lightAt`, `anyIn`. 2 the one flame. 3 the test hall and the door alone. 4 the room, host far away. 5 the door's answer (A1's lock without a key), notices. 6 bot and browser.

**Criteria.**

- AC2.1 (unit) A table of lights (torch in the last cup, slide open by day, slide open by night, slide shut, torch in the hand, torch in the room behind) gives the storybook's answer each time.
- AC2.2 (unit) Dark and somebody there: open within 0.5 s. Torch back: shut within 0.5 s. A player in the doorway: it waits, and nobody ends inside a block. Passed: open for good, also after a reload in the light.
- AC2.3 (unit) Unloaded or unlit chunks open nothing; an empty hall opens nothing; a world saved with the door open and loaded in the light shuts it.
- AC2.4 (unit, room) The same table with the host 200 blocks away and a guest in the hall. One guest in the stretch and one elsewhere: the door stays open without flickering (no more than one change in 10 s).
- AC2.5 (unit) Lighting cup 2 puts out cup 1 in both worlds; `World.verifyLight()` is 0 afterwards, also in the side world; after a load the burning cup still burns.
- AC2.6 (unit) The story step with these conditions costs at most 0.1 ms in the median here (existing step perf test extended).
- AC2.7 (bot) Plays `kit-dusk` to its end, by day and by night, 5 seeds each.
- AC2.8 (browser, `e2e/storyDusk.spec.ts`) Using the door in the light gives the answer; slide, torch out, door open; torch back, door shut.

### A3: Stores at home and the rules of the fire road

**Result:** in a test story six pieces of food in one chest join the fire bowls; the bot and two players in a room travel from bowl to bowl. No screen yet.

**Report:** `docs/story-3-a3-report.md`. **Out of scope:** the list on the screen (A4), the bowls of the real story. **Size:** 6 steps.

**Read:** SB 11, SB section 10 ("The second further mechanic: the fire road"); `docs/camp-details.md`; `docs/story-3-details.md` (H3, H4, H6); `src/health/CLAUDE.md`; `src/net/CLAUDE.md`.
**Files:** `src/story/places.ts`, `conditions.ts`; new `src/story/fireRoad.ts`; `src/actions/actions.ts`, `apply.ts`, `storyRunner.ts`; both sessions; `src/health/respawn.ts`; `src/bot/story.ts`.

**Decisions.**

- _`{ foodIn: '<area>', atLeast: n }`:_ one single chest in the area holds at least `n` pieces of food, all kinds together. Every chest there counts whose contents a player has changed, the story's own too: the task says "one chest near the fire bowl", and a player who uses the boat's locker is
  right. An untouched story chest never counts. Asked again only after a change of a chest or an edit in the area.
- _`Story.fireRoad: { when, ended?: { when, say }, stops: [{ id, at, name, known? }] }`._ `at` is a fixed bowl's fire cell. A stop is known when somebody used it (flag `road.<id>`, set at every accepted use, also before the road opens) or while `known` holds. `known`
  exists because worlds of the first half never wrote such a flag: there Lowfire is known by `bowl.fed`, the Waygate by the flag its near-notice already keeps.
- _The action `travel { x, y, z, to }`:_ from a burning bowl within reach to another known, burning stop. Refused: too far; road not open; target unknown or cold; danger (the test of a rest: hurt in the last 10 s, or an enemy hunts the player); no room beside the target.
- _What it does:_ the player stands beside the target as after a death there, without falling, and wakes there from now on. It heals nothing, takes nothing, brings no camp back and does not move the clock. A campfire of one's own is never a stop.
- _`rest` may only bind_ (an optional field), so that a list can be opened at night without falling asleep.
- _In a room_ each travels alone. The host checks everything and takes the new place at once; late poses from the old place are dropped until the guest has answered. The guest's screen moves itself, as after a death.
- _Ended:_ with `ended.when` a bowl is an ordinary fire again; the first use tells `say` once in a world.
- Test story `kit-road`: three bowls, one of them behind a door that opens late, a chest place, a lever that ends the road. Lab scenario `story-road`.

**Steps.** 1 `foodIn`. 2 stops, flags, known. 3 `travel` alone. 4 the room. 5 the end of the road. 6 bot, traffic.

**Criteria.**

- AC3.1 (unit) Six pieces in one chest: yes. Three and three in two chests, six in the bag, six in an untouched story chest, six in a chest one block outside: no. Also with the chest's chunk not loaded.
- AC3.2 (unit) A table of every refusal; after each the record and the place are unchanged.
- AC3.3 (unit) After a journey: feet on free ground, no fall damage, health, food, clock and camps as before, waking place at the target.
- AC3.4 (unit) A stop behind the shut door never appears before somebody used its bowl. A world whose flags are those of a finished first half knows exactly the stops named by `known`.
- AC3.5 (unit, room; 0, 80 and 200 ms delay each way) Host and guest travel apart; no bite and no strike of the old place lands afterwards; the other player sees the traveller vanish and appear, not fly.
- AC3.6 (unit) The room's traffic limit holds (at most 20 kB/s); bytes of the new messages are in the report.
- AC3.7 (bot) Fills the chest, travels to every stop and ends the road, 5 seeds alone, 3 as a pair.

### A4: The fire road on the screen

**Result:** a player uses a bowl, chooses another one and stands beside it, with mouse, touch or controller.

**Report:** `docs/story-3-a4-report.md`. **Out of scope:** rules (A3), names of real places. **Size:** 6 steps.

**Read:** SB section 10 (fire road); `src/ui/CLAUDE.md`, `src/input/CLAUDE.md`, `src/game/CLAUDE.md`, `docs/language-details.md`, `e2e/CLAUDE.md`; A3's report whole.
**Files:** new `src/ui/RoadPanel.ts`; `src/game/Game.ts`, `testApi.ts`; `src/ui/Hud.ts`, `ui.css`; `e2e/germanWalk.ts`.

**Decisions.**

- _When the list opens:_ the place input on a stop while the road is open and at least one other stop is known. Else, and at every campfire of one's own, everything is as today. **With heartwood in the hand the fire burns it, as today**, and no list opens.
- _What it shows:_ the known stops by name, the one here marked and not selectable; by night also "Sleep"; "Close". Unknown stops are not shown, not even as a gap. Opening it binds the waking place.
- _The game runs on_ under it, as under a sign. A hit, a death, moving out of reach, a pause or the other keys that close a sign close it.
- _The journey:_ the screen fades to dark, the player is moved, the picture returns when the ground round the target is loaded and drawn, at the latest after `ROAD_FADE_MAX_MS`. Input rests until then and nothing can hurt the player.
- _A refusal_ is one notice that names the reason. Names of stops follow "signs and help", buttons the interface's language.

**Steps.** 1 the panel. 2 mouse and keyboard, focus and controller, touch. 3 fade and loading. 4 "Sleep", refusals. 5 the guest's screen. 6 browser, German walk, pictures.

**Criteria.**

- AC4.1 (browser, `e2e/fireRoad.spec.ts`) Mouse, touch and controller: open, choose, arrive; the place is right in `getState()`, no console message.
- AC4.2 (browser) By night "Sleep" sleeps as today; by day it is not there. With heartwood in the hand a piece burns and no list opens.
- AC4.3 (browser, `e2e/mpFireRoad.spec.ts`) A guest travels while the host stays; both screens are right.
- AC4.4 (browser) At 640 × 360, in English and German, four stops, "Sleep" and "Close" are visible without scrolling; the German walk has a stop here.
- AC4.5 (browser) The picture never shows missing ground after a journey of 250 blocks (chunks pending 0 when the fade ends), or the fade's limit is reached and logged as a finding.
- AC4.6 The existing campfire, home and midnight specs pass unchanged.
- AC4.7 Pictures of the list (day, night, controller focus, touch) with a verdict each in the report.

### A5: A finished world goes on

**Result:** a world whose story was finished opens in a build with more chapters: the book goes on, everything the player owns is there, and nobody falls into a hole that was not there yesterday.

**Report:** `docs/story-3-a5-report.md`. **Out of scope:** the real chapters 8 to 11. No change of `story-3`, its id or its version. **Size:** 5 steps.

**Read:** `docs/story-3-half-1-plan.md` (section 3, point 5; H7), `src/save/CLAUDE.md`, `src/progress/CLAUDE.md`, `docs/story-kit.md` ("Versions"), `src/story/story3/reserved.ts`, `later.ts`, `book.ts`.
**Files:** `src/story/story.ts`, `check.ts`; loading in `src/game/Game.ts` and both sessions; new `src/testing/nextHalf.ts`; `src/progress/guide.ts` only if a test asks for it.

**Decisions.**

- _The rehearsal_ is test data only (`src/testing/`), never in `STORIES`: a copy of `story-3` with the same id, version 2, an eighth chapter with one task, iron opened by the key's task, the stones over the Delve's mouth gone, a shaft under them, and one slate with a new text. It says nothing about how part B looks.
- _The old world_ comes from the bot (`Keeper.playToMorning`) and is saved by today's code; further ones: stopped in the middle of chapter 4, midnight's bowl cold, saved in a room with a guest who has a record.
- _Who stands on ground that goes:_ `Story.resettle: [{ area, below, to }]`. A world saved with a version below `below` moves a player whose place, or waking place, lies in the area to the marker `to`, once, at the load; stored guests too. Absent: nothing happens.
- _The book:_ the next chapter opens with its introduction at the first step after the load. The ending does not come again. Points and levels stay.
- _What was "later"_ is open if its task is done already. New map layers whose condition holds already are named in **one** notice line together.
- _If something is lost_ and it can be cured without a save format change, it is cured here for all stories; else stop rule 4.

**Steps.** 1 rehearsal data and saved worlds. 2 the book. 3 `resettle`. 4 recipes, map, slates, keepsakes, rooms. 5 browser: a saved world is opened with the rehearsal story (test mode only).

**Criteria.**

- AC5.1 (unit) For each of the four worlds a table before and after the load: tasks done, points, level, bag, chests, flags, blocks set, waking place, health, day time. Only what the decisions name differs.
- AC5.2 (unit) The finished world: chapter 8 is open, its introduction comes once, the old ending not again; its task can be done and the new ending comes.
- AC5.3 (unit) A player, a guest and a waking place saved on the stones over the shaft and in the court: after the load on firm ground, no damage. A player elsewhere is not moved by one block.
- AC5.4 (unit) Iron can be made at once when the key was found; at most two notices follow the load.
- AC5.5 (unit) The key is where it was: bag, chest, or back in its chest from a guest's record. Exactly one in the world.
- AC5.6 (unit) The same table when the world is opened as a room with a guest who was there before.
- AC5.7 (unit) A world of version 2 opened again changes nothing further; opened with today's `story-3` it still loads (the player's way back to an older build).
- AC5.8 (browser, `e2e/storyGoesOn.spec.ts`) The world is in the list, opens, shows the new chapter's card and no error.

### A6: A plain hall that measures the rows

**Result:** tables that say what each pair of rows costs which player, so that the second planning session chooses from numbers. It chooses nothing itself.

**Report:** `docs/story-3-a6-report.md`. **Out of scope:** the Quiet Hall as a place, any change of Murklings, food, sleep or fire. **Size:** 5 steps.

**Read:** SB 13, SB section 5; `docs/story-3/review-3.md` ("Measured"); section 2 and section 9 of this plan; `src/combat/CLAUDE.md`; `docs/story-3-h12-report.md` ("Feel values and assumptions").
**Files:** new `src/testing/plainHall.ts`, `src/testing/hallRun.ts`, `scripts/hallRun.ts`; `src/combat/darkRun.ts`.

**Decisions.**

- _The hall_ is made by code from numbers: for each half the cups of the middle row and of the aisle, their distances, the bend, the rest room; second half with one flame; at its end the Dusk Door. Bare walls, for tests only: no story in `STORIES`, no lab entry. It fits the reserved box under the Tor (61 × 66, y 5 to 60).
- _One run_ is played in one piece through the real session, creatures and physics: lights cups, eats on islands, is hunted, takes its last torch out and passes the door. A death in the first half starts at the fire room again, in the second at the rest room, by the rules of death.
- _Players:_ careful, hasty, and one who only runs; 40 seeds each. _Starts:_ full health with 6, 3 and 0 pieces of food; half health with 6 and 0; with and without two heartwood in the fire room.
- _Rows compared:_ the four of section 2, "middle with a chest of salve moss at its cup", and each mixed (one row in each half).
- _Also:_ the gallery there with stone and back with iron; a night at the fire that gives a third instead of half (as the health at the start, no rule is changed).

**Steps.** 1 the hall. 2 the run. 3 players and starts. 4 `scripts/hallRun.ts` with tables. 5 slow test with few runs, report with one recommendation.

**Criteria.**

- AC6.1 (unit) Single stretches of 4, 7 and 9 steps cost the same as in `scripts/darkRun.ts` (means within 0.5).
- AC6.2 The tables hold for each row pair, player and start: deaths until through, health and food left, pieces eaten, heartwood burned, player seconds, torches used. All of them print in at most 10 minutes with four processes.
- AC6.3 The same seed gives the same table twice.
- AC6.4 The report says for each question of section 9 what the numbers answer, what they cannot answer, and names one recommendation.
- AC6.5 A pair (careful with hasty) passes the storybook's rows in 10 seeds, or the report says why this was not measured.

## 7. Test strategy of part A

- **Unit tests** for every rule and refusal; **rooms** with the memory transport and delays, the host far away; **the bot** plays each test story to its end; **the browser** once per visible thing; **pictures** only in A4.
- **The first half is guarded** by the pin, by its own bots (`firstHalf.slow.test.ts`, run once per package before the merge where `src/actions`, `src/story` or `src/net` changed) and by its browser specs.
- Per step only the affected tests; before the pull request `npm run affected` once; what the gate defers runs once (`docs/test-tiers.md`).

| Risk                                                            | Answer                                                                                             |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| A change for a test story reaches the owner's game              | pin (AC1.1), fields that are absent, the first half's bots                                         |
| The door flickers for two, or at dusk when the sky's light goes | `anyIn` for the whole room; AC2.4                                                                  |
| A guest is bitten during a journey, or stands in the ground     | the host takes the new place at once; AC3.5; stop rule 3                                           |
| The list at the bowl annoys who only wants to sleep             | it opens only if another stop is known; "Sleep" stands first at night; the bowls at home stay fast |
| The owner's feedback overturns a rule of part A                 | unlikely: section 10 lists what may change, and none of it is built in part A                      |

---

# Part B (draft, not to be built)

## 8. The packages of part B

Working names; the second planning session gives them steps, final criteria and models. Sizes are steps as in `docs/packages.md`.

**How it is built.** All of it goes into an unlisted story `story-3-full`: the same seed, ids and flags as `story-3`, plus the second half. The lab, bots and agents play it. The owner's worlds do not change until the last package gives the id `story-3` the full
data, with a higher version and A5's `resettle`. Until then the pin holds. **The three slates, Merrin's cellar stone and the ending of the first half** get their full form only there.

**Texts** are the storybook's in English, word for word. The German is written new in each package by `docs/german-style.md`, with a clue table and three fresh readers where a text carries a riddle (Dusk Door, Hall, levers). The names proposed there (die Stille
Halle, die Dämmertür, die Riegelkammer, die Lange Strecke) become final with their first text.

| No  | Goal                                                                                                  | Contains (storybook)                                                                                                                                                | Size | Needs      |
| --- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---: | ---------- |
| B1  | **The land opens.** The full story exists beside the first half; the shaft and the road can be walked | `story-3-full`; reserved ground opened place by place; wheel tower with bowl, shaft, tunnel with the fallen floor; broken road; map marks, iron layer, iron recipes |    7 | A1, A5     |
| B2  | **The Delve.** Iron and the sword                                                                     | Long Gallery (three cups), ore hall, Merrin's second camp; chapter 8                                                                                                |    6 | B1         |
| B3  | **Before the Tor.** The long open stretch                                                             | home stage 4, chapter 9, fire road with Lowfire, Waygate and wheel tower; newest words of SB 10 and 11; emberglass; bare lamp posts                                 |    6 | B2, A3, A4 |
| B4  | **The Gate Court, and a breath**                                                                      | court with inner walls, three stumps, grille, lock, gate, stair, fire room as fourth stop; the Tor's top with Merrin's third camp; chapter 10, first task           |    7 | B3, A1     |
| B5  | **The Quiet Hall and the Dusk Door**                                                                  | both halves, rest room with lever and side stair, one flame, last cup, shaft and slide, door; chapter 10, second and third task                                     |    8 | B4, A2, A6 |
| B6  | **Two levers, two valleys**                                                                           | Bar Room, window, chamber, levers, both endings, crown and cairn, lamps of the road, five dark places or none, end of the fire road; chapter 11, the book's ending  |    8 | B5         |
| B7  | **Test players and balance** (kind `balance`)                                                         | the players of H12 from a finished first half to both endings; a pair; the skimmer; constants, chests, words of hints                                               |    7 | B6         |
| B8  | **Pictures, the relay of fresh agents, the opening for the owner** (kind `pictures`)                  | every place by day and night; five legs: SB 10; 11; 12; 13; 14 with each ending; one pair for 12 and 13; repairs; the swap to `story-3`; the owner's page           |    7 | B7         |
| B9  | Large repairs, only if B8 leaves a list                                                               | as H14 of the first half                                                                                                                                            |    – | B8         |

**Order:** one after the other. Findings of the owner's playtest that change the **first** half are a package of their own before B1 (this plan changes nothing there); the second planning session decides on them.

### Places and ground

| Place                            | Reserved box (`reserved.ts`)            | What has to fit                                                                                                                                                                  |
| -------------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shaft and tunnel                 | x 121 to 161, z −48 to −8, whole height | becomes open land; the bowl and the tower stay closed                                                                                                                            |
| Long Gallery, ore hall           | x 126 to 156, z −130 to −49, y 10 to 44 | gallery 60 long to −z, ore hall about 20 behind it; the natural shaft with its chest at x 135 to 143, z −59 to −51 stays free. The ore hall becomes open land                    |
| Gate Court                       | x 260 to 290, z −46 to −16              | closed fighting ground 21 to 25 wide with inner walls two high                                                                                                                   |
| Stair, fire room, Hall, Bar Room | x 285 to 345, z −75 to −10, y 5 to 60   | the Hall folds at its rest room: each half about 41 long in the middle row; the aisle takes the longer way round. Each half is a dark area of its own (limit 60 000 cells a box) |
| Crown                            | x 318 to 328, z −48 to −38, from y 61   | end of the stair, cairn, slate; Merrin's third camp beside it on the open top                                                                                                    |

### Draft criteria

- **B1:** the first half in `story-3-full` is played by the same bots with the same results; a world of A5's kind opens in it; nobody is caught or falls; `story-3`'s pin untouched.
- **B2:** the bot finishes chapter 8 through the gallery and from above; there with stone, 28 health and 6 food at most 10 % die, without food at least 60 % turn back or die.
- **B3:** chapter 9 opens the road in the same minute; every way home at most 20 s; 395 points, level 6.
- **B4:** with iron and full health at most 5 % of careful players die; nobody passes the gate without key and fight; the fire room is a stop only after its bowl was used.
- **B5:** neither row is the better one for every kind of player (section 9); the door is solved by at least two of three fresh solvers without hint 3; a death costs at most the half one is in.
- **B6:** each ending from a finished Hall by the bot; after it every sentence of SB 14 and SB section 8 is true in the world; saving, loading and a second player in each valley; the frame time of an ending's changes is measured and stays under 50 ms a step here.
- **B7:** each kind of player reaches an ending in at least 36 of 40 (pair 18 of 20); median deaths at most 6; no single cause over half; heartwood burned by at least a third of the players.
- **B8:** every leg finished by an agent on a mended build, marks 3 or more; all findings settled; the owner's world opens and goes on; the owner's page.

### Ideas for part B that need the owner's yes

1. **The stair to the crown is there from the start,** behind one stone that goes, instead of "growing". It would be more than a thousand blocks at once: over the limit of an appearing block (256 cells), and a jolt in light and network. The player sees a way open; the text stays true.
2. **The ore hall is dark ground too** (section 9, R15).
3. **The chamber stays small** (at most 250 cells), so that stone can fill it in one step.

## 9. The open design points of review 3

| Point                                                        | Recommendation                                                                                                                                                                                                                                                                                                | Alternatives                                                                                                                                                                                                      | Wait for the playtest?                                                                                                        |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **R14** The side aisle is cheaper everywhere                 | **Two cups instead of three in the aisle: three runs of 6** against two runs of 9. Both cost about the same (estimate: 4.0 and 4.2 pieces of food); the aisle takes it in small bites with two islands and two torches, the middle in two large ones, faster. Then the choice hangs on the health one has now | a) nearer cups in the middle (2 × 7): the aisle stays cheaper, 1.7 against 2.8 pieces. b) a chest with salve moss at the middle's cup: greed instead of a plan. c) leave it: the aisle is the way for the careful | **Yes, for the hardness.** The rows themselves come from A6. If the dark in the Undercroft was a nuisance, c) with fewer runs |
| **R15** Who digs past the gallery never feels the iron sword | **Digging stays free, and the ore hall is dark ground** with Murklings until the player lights it, as SB section 2 says of the whole Delve. Who comes from above meets them there with stone, forges, and meets them again. At the latest the Hall shows it: everybody must cross it                          | a) close the ore hall from above: breaks "shaft, tunnel and hall are open land". b) accept it: only the Hall teaches it                                                                                           | **No**                                                                                                                        |
| **R16** A careful player wins the court with stone           | **Leave it.** About one in ten dies, the careless always; the book asks for the sword first, and who comes early and careful has earned it                                                                                                                                                                    | a) a fourth stump: with stone 50 to 59 % die, but with iron 11 to 15 % of the careful and **all** of the careless: too hard. b) more health for these three: a second kind of the same enemy                      | **Yes:** the Thorn Heart in the first half is the same fight. How it went with stone answers it                               |
| **Heartwood** is hardly needed                               | **Change nothing alone.** The rows of R14 already ask for about four of six pieces of food instead of two. Then look at what is burned (B7)                                                                                                                                                                   | a) a night gives a third instead of half: changes the first half too, so only as a rule for all of the story. b) no sleep in the fire room. c) four pieces of food instead of six                                 | **Yes:** how many pieces were left, and was one ever burned?                                                                  |

## 10. What the playtest may change

| Assumption                                                          | Asked on the owner's page  | Packages   | What would change                                                                                                                |
| ------------------------------------------------------------------- | -------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------- |
| The dark is a fright, not a nuisance                                | the way under the cleft    | B2, B5, B7 | nuisance: fewer or shorter runs, eyes seen earlier, in the Hall one half instead of two. Too easy: rows as recommended or longer |
| Unseen biters are accepted                                          | "you do not see who bites" | B2, B5, B6 | a sign of the bite (sound, side of the screen) for all dark places, before B2                                                    |
| Two voices work, and the player doubts both                         | whom do you trust          | B4, B5, B6 | more or less evidence before the levers; words of the last slates                                                                |
| Closed fights are fair and readable                                 | the first fight            | B4, B7     | court: walls, number, the stone at the last post                                                                                 |
| Strong stumps with stone are hard, but possible                     | (Thorn Heart, if visited)  | B4         | R16                                                                                                                              |
| Sleep, stores and food carry the player; heartwood is a reserve     | (food and heartwood left)  | B3, B7     | a third instead of half; stage 4 with another number; heartwood in more places                                                   |
| Building at home is play, not work                                  | the roof                   | B3, B6     | stage 4 smaller, or a stage with more to build; what stage 5 gives after the open ending                                         |
| Nights at home are clever, not errands                              | the night after the key    | B3, B6     | the open ending: five dark places, fewer, or only the road's                                                                     |
| A riddle by looking is a thought, not a search                      | ovens and hole             | B5         | how much the Dusk Door's stone and hints say                                                                                     |
| Ways are long enough to want the fire road, not so long as to annoy | length                     | B3         | the road earlier (with the Delve's bowl), or more stops                                                                          |
| The half takes two to three evenings                                | own time                   | B1 to B6   | the open stretch longer or shorter; a good place to stop after B3 and in the fire room                                           |
| Texts and names please, English and German                          | any                        | B1 to B6   | the style before the new texts are written                                                                                       |
| Playing for two works                                               | (if played for two)        | B4, B5, B7 | one more stump per player; one flame for two                                                                                     |

## 11. What the second planning session needs

1. The owner's notes along `docs/story-3-half-1-for-the-owner.md`, and from the world itself: time played, deaths, food, heartwood and torches left, home stage, nights slept.
2. The report of A6 with its tables, the handovers of A1 to A5.
3. Decisions, one at a time: the four points of section 9, the three ideas of section 8, findings that change the first half, models of B1 to B9, whether the packages may merge by themselves.
4. Then sections 8 to 10 become binding packages, and part B gets a start message of its own.
