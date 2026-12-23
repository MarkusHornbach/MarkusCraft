# Language 1 – plan: splitting stacks, then German and English

Planned 2026-12-23 with the owner (interactive planning session), on `main` at `f5cc65c`. Three parts, 1a to 1c (1d was added
afterwards, section 7), each one autonomous session with one pull request into `main` (hard rule 5). Binding for them (hard rules 3 and 6).
Where something is open, choose the simplest option consistent with this plan and record it in the part's report.

## 1. Goal

- **1a:** a player moves a chosen number of items between inventory, bar and chest, or into the bin.
- **1b and 1c:** every text a player sees exists in German and English; the language is chosen in the settings of the world
  menu. Story 3 is built further only after 1c.
- From 1b on, every new player-facing text is written in both languages in the same pull request.

## 2. The owner's decisions (2026-12-23)

1. **Amount picker:** select a stack, "Split", set the amount (−, +, "1", "Half", "All"), choose the target. The same flow
   for mouse, touch and controller. The bin is a target too.
2. **First start:** the device's language: German if the browser's first language is German, else English. A choice in the
   settings wins and is remembered on the device. Test mode is English.
3. **Proper names stay English** in both languages: creatures, places, people. Materials and items are German (section 5).
4. **"du"** where a text speaks to the player. Buttons, menus and tasks use the infinitive: "Welt öffnen",
   "32 Stämme abbauen".
5. **Story 1 stays English,** marked as such in the code.
6. **The language changes in the world menu's settings only;** the page then reloads. In a running world the row is greyed out.
7. **Hidden until complete:** after 1b only `?lang=de` shows German; 1c shows the setting and turns on the device's language.
8. **Texts are reviewed after merging,** by playing. No part waits for the owner; corrections are small fix pull requests.

## 3. Changes to the original scope

| Change                                                                | Reason                                                                                                                                                             | Agreed         |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------- |
| The bin takes a chosen amount ("Throw away 5 Stone?")                 | Making room is a usual reason to split; a bin that threw away the whole stack instead would be a trap                                                              | asked          |
| Switching only in the world menu, with a reload                       | Every screen writes its texts once, when it is built. A fixed language per page keeps that, and rooms are never touched                                            | asked          |
| German stays hidden until 1c                                          | Otherwise the family's devices would show a half-German game after 1b                                                                                              | asked          |
| Names stay English, so the trial's clue texts name the creature       | "Two stumps walk the yard" works by the word in Snarlstump. "Zwei Stümpfe" would lose it                                                                           | asked          |
| A missing translation fails the **type check**, not only a unit test  | A text is one value with both languages, so leaving one out does not compile. Unit tests cover what types cannot: empty, over the limit, breaking the writing rule | with this plan |
| The German writing rule also limits **capitalized** words             | The brief expected compounds to fail today's rule. They pass it unseen: it skips capitalized words, and German nouns are capitalized                               | with this plan |
| The network test's screen is translated                               | It is on the players' settings page. The performance test, the lab, the dev tools and F3 stay English                                                              | with this plan |
| Three parts; the tests beyond the gate's cap run once by `repeat.yml` | The first draft had nine parts, cut to fit the gate. That made many sessions of a text change; running the left-out tests once makes the cut unnecessary           | asked          |

**Out of scope:** quick gestures for splitting (right click, long press, a controller shortcut), drag and drop, sorting,
splitting in Creative; other languages; developer tools, lab, performance test, F3; code, comments, repository docs;
`docs/story-3/`.

**The gate, measured** (`npm run affected -- --list --core --files …` with each part's likely files). It holds 8 shards; the
rest is deferred to the nightly: 99 tests in 1a (among them the chest by touch, controller and in rooms), 497 in 1b (most of
the suite), 69 in 1c.

**So for every part (the deferred rule):** when `CI result` is green, take the list "Deferred to the nightly" from the
`select` job's summary and run it once on the branch, before merging:
`gh api -X POST repos/{owner}/{repo}/actions/workflows/repeat.yml/dispatches -f ref=<branch> -f 'inputs[tests]=<one per line>' -f 'inputs[repeat]=1' -f 'inputs[shards]=16'`.
All green, or the part is not merged. In 1b name whole spec files instead of single tests. The report names the run. (Not `nightly.yml`: its last job writes the nightly issue.)

## 4. Part 1a: splitting stacks

**Model:** Opus (host rules, no item lost or doubled). **Read:** `src/actions/CLAUDE.md`, `docs/action-details.md`,
`docs/ui-details.md` ("The chest screen"), `docs/input-details.md`, `src/net/CLAUDE.md`, `docs/architecture.md` ("Chests in rooms").

### The rules

Three new action kinds; `moveStack`, `chestMove`, `quickMove`, `takeAll` and `discard` stay as they are, so their tests do too:

- `moveSome { from, to, item, count }`
- `chestMoveSome { x, y, z, from, fromChest, to, toChest, item, count }`
- `discardSome { slot, item, count }`

| Case                                                               | Result                                                                                |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| Creative                                                           | `mode`                                                                                |
| `count` no whole number from 1 to `STACK_SIZE`                     | refused by `decodeAction`                                                             |
| source and target are the same slot, or a slot that does not exist | `invalid`                                                                             |
| the source holds another item, nothing, or fewer than `count`      | `missing`, nothing moves                                                              |
| empty target                                                       | takes `count`                                                                         |
| same item                                                          | merges up to the stack size, the rest stays at the source; no room at all: `full`     |
| another item                                                       | `occupied`; nothing is swapped, also when the amount is the whole stack               |
| out of the chest, Story 3's food limit                             | as much as is allowed moves, the rest stays, with `foodLeft`; nothing allowed: `food` |

- An accepted action clears `record.breaking` like `moveStack`. `chestMoveSome` into the chest is a `store` event with the
  number the chest gained (`eventsOf`), so "Store 32 stone" counts it.
- **In a room** the host decides on its own state. `item` and `count` are what the screen showed; the check "at least `count`
  there" is what keeps two players at one chest from doubling or losing items. There is no new message and no change to the save format.

### The screens

- **"Split"** stands beside "Take all" in the chest's header and beside the bin in the inventory. It can be pressed while a stack of 2 or
  more is selected. It is absent in Creative.
- **The picker** (`src/ui/SplitPicker.ts`) is a small dialog over the screen, built like `TrashConfirm` (click guard, focus,
  `ui.screen` `split`): the item's name, "12 of 64", −, +, "1", "Half", "All", then "Choose slot" and "Back". It starts at half,
  rounded up. "All" is the whole stack. Holding − or + repeats with `CRAFT_HOLD_DELAY_MS` and `CRAFT_REPEAT_MS`, in simulation time.
- **After "Choose slot"** the source stays marked and carries the amount as a badge; the next slot (or the bin) is the target. Choosing
  the source again, B or Esc puts it down. Then everything is as before: one split, one target.
- **A wrong target** (another item, a full stack) is refused on the screen: the info line says why and the amount stays chosen.
- **A stack that changes** while the picker is open or an amount is chosen (another item, or another count): the picker closes, the amount
  is dropped, the info line says "The stack has changed". Nothing is sent.
- **Controller:** the D-pad reaches "Split" and every button of the picker; A presses, B is "Back"; afterwards the focus is on the source slot. X
  stays the quick move.
- Unchanged: pick and place, double activation, X, "Take all", the bin for a whole stack.

### Steps

1. Pure rules in `src/items/inventory.ts` and `src/actions/`, `eventsOf`, `pipeline.test.ts`.
2. Room tests over the memory transport.
3. The picker and both screens; layout at 640 × 360.
4. Controller, browser specs, `tests/areas.json`, a lab scenario `split` (a chest with full stacks, a nearly full inventory).
5. Docs, report `docs/language-1a-report.md`.

### Acceptance criteria

- **AC1.1** Unit tests cover every row of the table in both directions, inside the chest and inside the inventory.
- **AC1.2** Property test: 2 000 random sequences of all move actions with a fixed seed keep the sum of every item over chest and
  player (plus what was discarded), and never exceed a stack size.
- **AC1.3** Room test: two players take amounts from one stack of 64 in every order of arrival; the sum is 64 each time, the late one gets `missing`
  or its part, and both screens end equal to the host.
- **AC1.4** Food limit 6: with 4 carried, taking 5 of 8 moves 2, leaves 6 and shows the notice; with 6 carried it is refused.
- **AC1.5** Browser: the whole flow by mouse, touch and controller, chest to inventory, back, inside the inventory, and into the bin.
- **AC1.6** Browser, 640 × 360 by touch: chest screen, inventory and picker need no scrolling, every button is at least 36 px high, and
  it still fits with the German words put in ("Teilen", "Alles nehmen", "Platz wählen", "Schließen").
- **AC1.7** Browser, two pages: a stack that the other player changes while the picker is open closes the picker with the message.
- **AC1.8** No expectation of an existing test changes, except references that show the new button and lists that pin a table.
- **AC1.9** `SAVE_FORMAT_VERSION` is unchanged.

## 5. Names and words

**The rule for names:** what the English text writes with a capital in the middle of a sentence because it is a name stays English; what it
writes small is translated. "The Works" stays, "the yard" is "der Hof"; "a Light" of Story 2 stays, "a lamp" is "eine Lampe".

| Kind      | Stays, with its German article                                                                                                           |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Creatures | der Tufthop, der Bramblebuck, der Snarlstump, der Cragkeeper, der Murkling; plural with -s, genitive without ("des Snarlstump")          |
| People    | Merrin ("M."), der Writer, der Warden, der Road Council                                                                                  |
| Trial     | die Old Works (plural), das Waygate, der Count Yard, der Lamp Walk, der Undercroft, das Lever House, das Tor Gate, der Karn Tor, Lowfire |
| Story 2   | Fernhold, Wenmoor, das Meadow Light, das Ridge Light, das Far Light, der Thorn Grove, der Cleft                                          |

A compound with an English name takes a hyphen ("Tufthop-Lager"). A name the table lacks: add it to `docs/language-details.md` in the same
pull request.

**Items and blocks:**

| English                          | German                            | English                  | German                            |
| -------------------------------- | --------------------------------- | ------------------------ | --------------------------------- |
| Grass, Dirt, Stone, Sand, Clay   | Gras, Erde, Stein, Sand, Ton      | Heartwood, ~ block       | Herzholz, Herzholzblock           |
| Log, Leaves, Planks, Stick       | Stamm, Laub, Bretter, Stock       | Wardstone, ~ bricks      | Wachstein, Wachsteinziegel        |
| Bricks, Stone bricks, Glass      | Ziegel, Steinziegel, Glas         | Glowing wardstone        | Leuchtender Wachstein             |
| Coal, Coal ore                   | Kohle, Kohleerz                   | Inscribed stone          | Beschriebener Stein               |
| Iron ingot, Iron ore, Iron block | Eisenbarren, Eisenerz, Eisenblock | Sign board, Slate        | Schild, Schiefertafel             |
| Workbench, Furnace, Chest        | Werkbank, Ofen, Truhe             | Emberglass               | Glutglas                          |
| Torch, Campfire                  | Fackel, Lagerfeuer                | Stone plate              | Steinplatte                       |
| Wooden, Stone, Iron pickaxe      | Holz-, Stein-, Eisenspitzhacke    | Keepers' lamp, Burning ~ | Hüterlampe, Brennende Hüterlampe  |
| ~ axe, ~ shovel                  | ~axt, ~schaufel (Holzaxt)         | Raw meat, Cooked meat    | Rohes Fleisch, Gebratenes Fleisch |
| Stone sword, Iron sword          | Steinschwert, Eisenschwert        | Antler, Antler spear     | Geweih, Geweihspeer               |
| Salve moss                       | Heilmoos                          | Tuft, Tuft block         | Flaum, Flaumblock                 |

**Words of the game:** Adventure "Abenteuer", Creative "Kreativ", level "Stufe", XP "EP", task "Aufgabe", chapter "Kapitel", hint "Hinweis",
health "Leben", respawn point "Aufwachpunkt", camp "Lager", keeper "Hüter", stump (alone) "Snarlstump", world seed "Startwert", split "Teilen".
Directions N, NO, O, SO, S, SW, W, NW. Keys as on a German keyboard (Leertaste, Umschalt). Decimal comma.

## 6. How the texts work (built in 1b)

- **One value, both languages:** `src/text/` (pure): `interface Text { en: string; de: string }`. A text stands where it is used, both languages
  side by side: `const CLOSE: Text = { en: 'Close', de: 'Schließen' }`. Texts with numbers are pairs of functions with the same parameters, so
  each language builds its own sentence and plural. No sentence is glued from translated pieces.
- **One language per page:** `src/main.ts` calls `setLanguage` once, before anything is built; `t(text)` gives the string. `setLanguage`
  throws if `t` was used before, which catches a text fixed while a module loads. In Node the language is English unless a test sets it.
- **Only screens hold strings:** saves, actions, the room protocol, flags and `data-` attributes carry ids or `name`s, never the result of `t`. The
  protocol does so already (a story's `say` travels as the trigger's id, a sign as its variant's number).
  World and player names are the player's own text; "Meine Welt" is only the name proposed for a new world.
- **The type closes the door:** `t` returns a branded type `Shown`; `element`, `button` and the helpers that set text, title and
  `aria-label` take only `Shown`. `raw(...)` is for numbers and names a player typed, `enOnly(...)` for the developer tools, the test stories and
  Story 1. An ESLint rule forbids a string literal for `textContent`, `title` and `aria-label` in `src/ui/` and `src/game/`.
- **The transition:** data tables take `Text | string` until 1c; a string shows as it is. The last step of 1c removes `string`, so whatever was forgotten
  no longer compiles.
- **Limits:** German may be a fifth longer: sign text 336, `about` and hints 240, long texts 480, `say` 96, blurb 96; 8 lines of
  48 characters stay. The longest English texts are 277, 176, 198, 69 and 66 characters, so this holds without shortening. German sign lines are
  broken by `linesOf`, never by hand.

## 7. The language parts

**Both parts:** unit tests, the German layout test for their screens, the deferred rule (section 3), a report
`docs/language-1<x>-report.md` with all new German texts beside the English ones, one status row. **English does not change:** no existing
expectation or reference is touched, except lists that pin a table. **Reading list:** `CLAUDE.md`, sections 2, 3, 5 and 6 and the own part of this plan, and
the nested files of the directories it changes.

| Part | Content                                                                                                           | Model |
| ---- | ----------------------------------------------------------------------------------------------------------------- | ----- |
| 1b   | The foundation, then all texts of the game itself: menus, playing, rooms, screens, items, tasks, map              | Opus  |
| 1c   | The story kit, the trial (43 texts, 690 words), Story 2 (232 texts, 3 150 words); final check, German switched on | Opus  |

**1b is large, so its steps are its safety net.** Each step is a commit of its own, passes `npm run check` and `npm run build`, and leaves a working
English game; the layout test grows with each step. A fault is then found by step, not in the whole part.

### Part 1b: the game's own texts

1. **Foundation:** `src/text/`, `?lang=`, `<html lang>`, the test helpers, the setting.
2. **Menus:** start screen, "New world", Story view, settings page, "Your player", save and Pi messages.
3. **Playing:** HUD, notices, target hints, touch buttons, controller hints, pause menu, controls lists.
4. **Rooms:** join section, "Playing together", errors (`src/game/multiplayer.ts`), network test (`src/net/netTest.ts`).
5. **Screens over the game:** inventory, chest, picker, crafting, tasks, map, guide and sign panels, bin.
6. **Tables:** blocks, items, item facts, the Adventure's book, progress texts, map layers.
7. Docs, report.

**The foundation:**

- The row "Language / Sprache" (English, Deutsch) is built and tested, but shows only with `?lang=` in the address. Its label is in both languages, so a wrong
  choice can be undone. `Settings.language` is `null` until chosen and, like the later settings, only written once changed.
- `lang=de|en` works with and without `test=1` and wins over the setting; it is never stored.
- **AC2.1** A `Text` without `de` does not compile (`@ts-expect-error` test). **AC2.2** The guard for `t` before `setLanguage` is tested.
- **AC2.3** Changing the language reloads the page into the new language and the choice is kept; in a world's pause menu the row is disabled.
- **AC2.4** Without `?lang=` nothing differs from today: no row, English, no reference changed.
- **AC2.5** `e2e/german.spec.ts` with a helper `expectFits(page)`: no visible text is wider than its box or cut by an ellipsis (the tracker's label
  and names a player typed excepted). It runs for this step's screens (and every later step's) at 640 × 360 by touch and 960 × 540 by mouse.

**The texts:**

- **AC3.1** With `?lang=de` no English text of the game itself is left: a test walks the screens and compares every visible text with the
  English page; equal texts must be on a list of allowed ones (names, "Radar", numbers).
- **AC3.2** `expectFits` passes for every screen of the part. **AC3.3** Two pages in one room, one German, one English: the same finished task, refused
  action and chest show in each player's language.
- **AC3.4** A save written by a German page and one by an English page after the same actions are byte-equal, apart from times and ids.
- **AC3.5** The recipe rows keep their fixed height with the longest German names.

### Part 1c: the stories, and German switched on

1. **Story kit:** both languages in every story text, `checkStory`, the German writing rule.
2. **The trial,** with the clue table.
3. **Story 2.**
4. **Closing:** the types, every screen by eye, the setting shown.
5. Docs, report.

**The story kit and the trial:**

**The German writing rule** (`plainTextIssues(text, 'de')`): sentences of at most 15 words; at most one comma in a sentence; lower-case words
of at most 14 letters; capitalized words of at most 18 letters unless hyphenated; no "Sie", "Ihnen" or "Ihr" as an address (inside a sentence with a
capital). Every word over a limit is rewritten, not put on a list.

**Clues, one by one.** The session writes the German text, then a table in its report: English, German, the clue, and where the German text carries it. A
second look by a fresh reader (a subagent that gets only the German texts and the questions below) must find each answer.

| Text                             | What a German reader must be able to find out                                                                                                                            |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `gate-stone`                     | two **Snarlstumps** are in the yard; a **tool** (Werkzeug) is no **weapon** (Waffe), so make a sword or spear                                                            |
| `fire-stone`                     | what burns and heals is the **Herzholz** a Snarlstump drops: "Herz" must be in both; two pieces are for the sword's grip: keep them                                      |
| `gate-slate`                     | the door wants the pattern of a morning: nine plates, nine keepers, **some stayed in bed**; not everybody stood                                                          |
| `well-stone`                     | the pattern lies **on the ground** where all walked in; lit lamp = that one **stood**                                                                                    |
| `yard-slate`, the notice, hint 3 | no plate answers **while** a Snarlstump lives; a stone counts as a foot; only the plates whose lamp burns, no others                                                     |
| hint 2 of the yard               | the iron post marks the **same corner** at the gate and in the yard                                                                                                      |
| `walk-slate`                     | the fire must be **put into the cup**; fire in the hand is not enough; the keepers' other way leads **down** ("went under" also hints at their end; say both or the way) |
| `window-slate`, `stair-stone`    | what is below fears light; torches only in the cups; by day the shaft gives light, **by night not**                                                                      |
| `bunk-stone`, `bunk-slate`       | nine, then six, five beds empty; M. was the sixth; the two voices tell it differently and neither says who is right                                                      |
| `trial-slate`, newest words      | the Writer cannot see and wants something; stone lies **under the grass**; torches are needed                                                                            |
| death and dusk notices           | the food is gone; rest **at the fire by the gate**                                                                                                                       |

- **AC4.1** Every trial text has both languages, passes both writing rules and the limits; Story 1 and the test stories are `enOnly`.
- **AC4.2** The clue table is complete and the fresh reader found every clue (the report names what had to be rewritten).
- **AC4.3** Signs, notices, guide panel and quest book of the trial fit at 640 × 360 in German.
- **AC4.4** `checkStory` refuses a listed story with a missing, blank or too long German text.
- **AC4.5** The stories' `version` stays: a translation changes nothing in a saved world.
- **AC4.6** `docs/story-kit.md` has a section "Texts in two languages": how an author adds a text, the names, the limits, both writing rules, the clue table.

**Story 2:**

- The same rules and the same kind of clue table for its survival hints and secrets (what to bring, where to look). The report and the pull request
  stay free of spoilers; the side-by-side list goes to `docs/story-2-german.md`.
- Directions and distances ("north, a little east, about 160 blocks") are compared by a test: both languages name the same numbers.
- **AC5.1** as AC4.1 to AC4.3 for Story 2. **AC5.2** The story bot's run is unchanged.

**Closing:**

- `string` leaves the tables' types; `enOnly` remains only where section 6 allows it (a unit test lists the files).
- The session looks at a picture of every screen in German, 640 × 360 and 960 × 540, and mends what reads or fits badly. Six German references are committed (start
  screen, settings, inventory, chest, quest book, a slate).
- The setting shows; without a stored choice the device's language decides (`navigator.languages[0]` starts with `de`).
- **AC6.1** First start with a German, an Austrian and a French browser gives German, German, English; a stored choice wins; `test=1` is English.
- **AC6.2** `npm run typecheck` fails when any German text is removed. **AC6.3** A page with `?lang=de` shows no text of the English list on any player screen.
- **AC6.4** The rule in `CLAUDE.md` and `docs/story-kit.md` is final; `docs/language-1-for-the-owner.md` says what to look at while playing.

### Part 1d: a separate language for signs and help

Added 2026-12-23 at the owner's request, after 1c. One session, one pull request. **Model:** Opus.

**Goal:** the language of everything that guides the player during play can be set apart from the rest. The owner wants signs and help in
German with an English interface. All four combinations work.

**The owner's decision:** names of items and blocks follow the language of signs and help everywhere (inventory, recipes, chest, item facts), so a
hint and the recipe list always use the same word.

**The two groups:**

| Group          | Texts                                                                                                                                                                                                                                |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Signs and help | signs and slates with both pages, chapter pages and endings, tasks (label, description, hints, tracked line), notices during play (story, death, dusk, refused actions), hints at the crosshair, names and facts of items and blocks |
| Interface      | start screen, settings, buttons, tabs, headings, pause menu, controls lists, rooms, map labels                                                                                                                                       |

- A sentence is never mixed from both languages, except for names of items and blocks inside an interface text.
- Single cases may be put into the other group with a reason in the report.

**How:** the group is part of a text's type, chosen where the text is defined (`UiText` or `HelpText`), and each group has its own function that
shows it. The setting is `null` until chosen, which means "Same as language".

**Steps:** 1. types, the two languages of a page, every text in its group. 2. The setting and `help=`. 3. Browser tests. 4. Docs, report.

**Acceptance criteria:**

- **AC7.1** A text of one group shown by the other group's function does not compile (`@ts-expect-error` test); a text defined without a group is
  refused by the linter.
- **AC7.2** The settings of the world menu have a row "Signs and help / Schilder und Hilfe" below the language row: "Same as language" (default), English,
  Deutsch. A choice reloads the page and is kept on the device; it cannot be changed inside a world.
- **AC7.3** `help=de|en` in the address wins for that visit and is never stored; a test page without it has one language, whatever is stored.
- **AC7.4** Browser: interface English, help German, through the player screens at 640 × 360 by touch and 960 × 540 by mouse: every text is in the
  language of its group, item names inside interface texts are German, and `expectFits` passes. A short walk of the opposite combination.
- **AC7.5** A save written with split languages is byte-equal to an English one, apart from times and ids.
- **AC7.6** One room, two players with different combinations: the same finished task, refused action and chest show in each player's own languages.
- **AC7.7** With the default nothing differs: no existing expectation or reference changes, except where a picture shows the new row itself.
- **AC7.8** `docs/language-details.md` and `docs/story-kit.md` say how an author chooses the group.

**Out of scope:** changing either language inside a world; a separate language for names.

## 8. Test strategy

- **English stays the test language.** Existing specs run unchanged; that they stay green is the proof that nothing was lost.
- **German is tested by layout, not by wording:** one spec file, one page load per screen group, at most 4 test-minutes in the end. It gets a
  line in `tests/areas.json` with `src/text/**` and `src/ui/**` at rank 1. It never enters the core.
- **Completeness** is the type checker's work, **writing rules and limits** the unit tests', **clues** the table's.
- The test font (DejaVu Sans) is wide, so what fits there fits on the devices. Umlauts and ß are checked by width against a missing-glyph box, once.
- Unit tests that need German call `setLanguage('de')` through a helper that restores English.

## 9. Risks

- **Half a sentence translated:** today's code joins pieces ("Locked: " + label). Section 6 forbids it; 1b looks at every template string of `src/progress/`.
- **German grammar around inserted names** ("ein Eisenschwert", "eine Fackel"): write texts that need no article: "Hergestellt: Eisenschwert".
- **`Game.ts`** holds about 75 texts and is touched by every part: never two parts at the same time.
- **The storybook** may be revised in a parallel session (documents only). If a trial text changes there, its code change brings both languages.

## 10. Docs

- Done in planning: the root `CLAUDE.md` (rule "In-game text", this plan's lines, older status rows moved to `docs/architecture.md`) and
  `src/actions/CLAUDE.md` (its chest section moved to `docs/action-details.md`).
- 1b creates `docs/language-details.md` (sections 5 and 6 as current state) and names it in `CLAUDE.md`. Nested files get one line at most.
